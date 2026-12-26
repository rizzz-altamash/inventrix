import { createHash, createPrivateKey, randomUUID, sign } from 'node:crypto';
import { z } from 'zod';
import { resolveOrganizationAccess, canAccess } from './organizationAccess.js';
import { workspaceKey } from './workspace.js';
import { answer, chatInput, excerpt } from './chatContract.js';

function reply(status) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (status === 409) headers['X-Inventrix-Refresh'] = '1';
  return new Response(null, { status, headers });
}

function serviceEndpoint(base, production) {
  const url = new URL(base);
  const local = !production && url.protocol === 'http:' &&
    ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((!local && url.protocol !== 'https:') || url.username || url.password ||
      url.pathname !== '/' || url.search || url.hash) throw new Error('Invalid AI origin');
  return new URL('/v1/access', url);
}

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

function assertion(scope, pem, call, demoBody, mode = 'demo') {
  const key = createPrivateKey(pem.replaceAll('\\n', '\n'));
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048) {
    throw new Error('Invalid signing key');
  }
  const now = Math.floor(Date.now() / 1000);
  const typ = demoBody ? 'inventrix-' + mode + '+jwt' : call ? 'inventrix-tool+jwt' : 'inventrix-access+jwt';
  const header = encode({ alg: 'RS256', typ });
  const grant = demoBody ? {
    scope: mode + ':chat', role: scope.role, action: 'POST /v1/chat',
    digest: createHash('sha256').update(demoBody).digest('hex')
  } : call
    ? { scope: 'inventory:read', role: scope.role, call }
    : { scope: 'access:check', action: 'POST /v1/access' };
  const payload = encode({
    iss: 'inventrix-web', aud: 'inventrix-ai', sub: scope.userId,
    org: scope.organizationId, membership: scope.membershipId,
    ...grant, iat: now, exp: now + (call ? 5 : 30), jti: randomUUID()
  });
  const input = header + '.' + payload;
  return input + '.' + sign('RSA-SHA256', Buffer.from(input), key).toString('base64url');
}

const sku = z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{1,64}$/);
const limit = z.number().int().min(1).max(50).optional();
const toolCall = z.discriminatedUnion('tool', [
  z.strictObject({ tool: z.literal('get_product_stock'), sku }),
  z.strictObject({ tool: z.literal('get_low_stock_products'), limit }),
  z.strictObject({ tool: z.literal('get_product_details'), sku }),
  z.strictObject({ tool: z.literal('get_inventory_summary') }),
  z.strictObject({ tool: z.literal('get_inventory_movements'), sku, limit,
    days: z.number().int().min(1).max(31) })
]);

// Server-side only. Never return this assertion to a browser or model.
export async function issueToolGrant(request, config, input) {
  const parsed = toolCall.safeParse(input);
  if (!parsed.success) return { denied: 400 };
  try {
    if (!config.signingKey || !config.origin) return { denied: 503 };
    if (request.headers.get('origin') !== new URL(config.origin).origin) return { denied: 403 };
    const access = await currentAccess(request, config.session);
    if (access.denied) return access;
    const staffTool = ['get_product_stock', 'get_low_stock_products'].includes(parsed.data.tool);
    if (!staffTool && !canAccess(access.scope, 'admin')) return { denied: 403 };
    if (!await config.limit(access.scope.userId)) return { denied: 429 };
    return { token: assertion(access.scope, config.signingKey, parsed.data) };
  } catch {
    return { denied: 503 };
  }
}

// The session callback reloads the active account and its per-login selection.
async function currentAccess(request, session) {
  const user = (await session())?.user;
  if (!user?.id) return { denied: 401 };
  if (!user.organizationAccount || !user.selectionId) return { denied: 403 };
  if (!user.organizationId || !user.membershipId ||
      request.headers.get('X-Inventrix-Workspace') !== workspaceKey(user)) return { denied: 409 };
  const scope = await resolveOrganizationAccess(user.id, user.organizationId);
  if (!scope || scope.membershipId !== user.membershipId ||
      !canAccess(scope, 'view_inventory')) return { denied: 403 };
  return { scope };
}

export async function handleAccess(request, config) {
  try {
    if (!config.service || !config.signingKey || !config.origin) return reply(503);
    if (request.headers.get('origin') !== new URL(config.origin).origin) return reply(403);
    if (request.body !== null || new URL(request.url).search) return reply(400);
    const endpoint = serviceEndpoint(config.service, config.production);
    const access = await currentAccess(request, config.session);
    if (access.denied) return reply(access.denied);
    if (!await config.limit(access.scope.userId)) return reply(429);

    const result = await config.send(endpoint, {
      method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(5000),
      headers: { Authorization: 'Bearer ' + assertion(access.scope, config.signingKey) }
    });
    if (result.status !== 204) return reply(503);

    // Discard a successful check if the workspace or membership changed in flight.
    const latest = await currentAccess(request, config.session);
    if (latest.denied) return reply(latest.denied);
    if (latest.scope.membershipId !== access.scope.membershipId ||
        latest.scope.organizationId !== access.scope.organizationId ||
        latest.scope.userId !== access.scope.userId) return reply(409);
    return reply(204);
  } catch {
    return reply(503);
  }
}

async function boundedJSON(message, max) {
  if (message.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
      Number(message.headers.get('content-length')) > max || !message.body) return null;
  const reader = message.body.getReader();
  const parts = [];
  let bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > max) {
        await reader.cancel();
        return null;
      }
      parts.push(value);
    }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)));
  } catch {
    return null;
  }
}

// Only complete, explicit inventory questions may produce a signed MongoDB call.
function inventoryIntent(question) {
  const text = question.replace(/\s+/g, ' ').replace(/[?.]$/, '');
  const stock = /^(?:stock for|current stock for|how much stock is left for) sku ([a-z0-9-]{1,64})$/i.exec(text);
  if (stock) return toolCall.parse({ tool: 'get_product_stock', sku: stock[1] });
  if (/^(?:list low[- ]stock products|what is low on stock)$/i.test(text))
    return { tool: 'get_low_stock_products', limit: 20 };
  if (/^(?:show )?inventory summary$/i.test(text)) return { tool: 'get_inventory_summary' };
  return null;
}

export async function handleChat(request, config) {
  try {
    const mode = config.mode ?? 'demo';
    if (!['demo', 'gemini', 'inventory'].includes(mode)) return reply(503);
    if (!config.enabled || config.production || !config.signingKey || !config.origin || !config.service)
      return reply(503);
    if (request.headers.get('origin') !== new URL(config.origin).origin) return reply(403);
    if (request.method !== 'POST' || new URL(request.url).search) return reply(400);
    const inventory = mode === 'inventory';
    const endpoint = new URL(inventory ? '/v1/chat/inventory' : '/v1/chat', serviceEndpoint(config.service, false));
    if (endpoint.hostname !== '127.0.0.1') return reply(503);
    const input = chatInput.safeParse(await boundedJSON(request, 4096));
    if (!input.success) return reply(400);
    const access = await currentAccess(request, config.session);
    if (access.denied) return reply(access.denied);
    const source = 'chunk' in input.data;
    if (source && (inventory || !canAccess(access.scope, 'admin'))) return reply(403);
    const call = inventory ? inventoryIntent(input.data.question) : null;
    if (call?.tool === 'get_inventory_summary' && !canAccess(access.scope, 'admin')) return reply(403);
    if (!await config.limit(access.scope.userId)) return reply(429);
    if (inventory && !call) return Response.json({
      status: 'clarify', text: 'Try “Stock for SKU ABC” or “List low stock products”.',
      products: [], sources: [], retrieved: null
    }, { headers: { 'Cache-Control': 'private, no-store' } });
    const body = inventory ? undefined : JSON.stringify(input.data);
    const result = await config.send(endpoint, {
      method: 'POST', body, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
      headers: { 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + assertion(access.scope, config.signingKey, call, body, mode) }
    });
    if (result.status !== 200) return reply([404, 429].includes(result.status) ? result.status : 503);
    const parsed = (source ? excerpt : answer).safeParse(await boundedJSON(result, 65536));
    if (!parsed.success || (!source && parsed.data.sources.length && (inventory || access.scope.role !== 'admin')))
      return reply(503);
    const latest = await currentAccess(request, config.session);
    if (latest.denied) return reply(latest.denied);
    if (['organizationId', 'membershipId', 'userId', 'role'].some(k => latest.scope[k] !== access.scope[k]))
      return reply(409);
    return Response.json(parsed.data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return reply(503);
  }
}
