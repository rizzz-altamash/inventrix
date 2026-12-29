import { createHash, createPrivateKey, randomUUID, sign } from 'node:crypto';
import { z } from 'zod';
import { resolveOrganizationAccess, canAccess, demoProductIds } from './organizationAccess.js';
import { workspaceKey } from './workspace.js';
import { answer, chatInput, demoAnswer, excerpt, pdfAnswer, prepared, preview, uploaded, uploadInput, workspaceInput } from './chatContract.js';

function reply(status, retryAfter) {
  const headers = { 'Cache-Control': 'private, no-store' };
  if (status === 429 && /^[1-9]\d{0,4}$/.test(retryAfter) && Number(retryAfter) <= 86400)
    headers['Retry-After'] = retryAfter;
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

function assertion(scope, pem, call, chatBody, path = '/v1/chat') {
  const key = createPrivateKey(pem.replaceAll('\\n', '\n'));
  if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails.modulusLength < 2048) {
    throw new Error('Invalid signing key');
  }
  const now = Math.floor(Date.now() / 1000);
  const expiry = scope.expires ? Math.floor(Date.parse(scope.expires) / 1000) : Infinity;
  if (!(expiry > now)) throw new Error('Session expired');
  const target = path === '/v1/chat' ? 'gemini' : 'workspace';
  const typ = chatBody ? 'inventrix-' + target + '+jwt' : call ? 'inventrix-tool+jwt' : 'inventrix-access+jwt';
  const header = encode({ alg: 'RS256', typ });
  const grant = chatBody ? {
    scope: target + ':chat', role: scope.role, action: 'POST ' + path,
    ...(target === 'workspace' && scope.publicDemo ? { publicDemo: true } : {}),
    digest: createHash('sha256').update(chatBody).digest('hex')
  } : call
    ? { scope: 'inventory:read', role: scope.role, call }
    : { scope: 'access:check', action: 'POST /v1/access' };
  const payload = encode({
    iss: 'inventrix-web', aud: 'inventrix-ai', sub: scope.userId,
    org: scope.organizationId, membership: scope.membershipId,
    ...grant, iat: now, exp: Math.min(expiry, now + (call ? 5 : 30)), jti: randomUUID()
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
  const current = await session();
  const user = current?.user;
  const expires = user?.expires ?? current?.expires;
  if (expires && !(Date.parse(expires) > Date.now())) return { denied: 401 };
  if (!user?.id) return { denied: 401 };
  if (!user.organizationAccount || !user.selectionId) return { denied: 403 };
  const expected = request.headers.get('X-Inventrix-Chat-Scope');
  if (expected !== null && expected !== JSON.stringify([user.membershipId, user.selectionId]))
    return { denied: 409 };
  if (!user.organizationId || !user.membershipId ||
      request.headers.get('X-Inventrix-Workspace') !== workspaceKey(user)) return { denied: 409 };
  const scope = await resolveOrganizationAccess(user.id, user.organizationId, expires);
  if (!scope || scope.membershipId !== user.membershipId ||
      !canAccess(scope, 'view_inventory')) return { denied: 403 };
  if (expected !== null && (scope.role !== user.role ||
      scope.permissions.join() !== (user.permissions || []).join())) return { denied: 409 };
  return { scope, login: createHash('sha256').update('pdf-login:' + user.selectionId).digest('hex') };
}

// One authorized, body-free probe. Only the browser owns the retry budget.
export async function handleReady(request, config) {
  try {
    const workspace = config.mode === 'workspace';
    if (!config.enabled || !config.origin || !config.signingKey || !config.service ||
        (!workspace && (config.production || !['gemini', 'inventory'].includes(config.mode)))) return reply(424);
    if (request.method !== 'POST' || new URL(request.url).search) return reply(400);
    // Next.js may expose an empty POST as a stream even with Content-Length: 0.
    if (request.body && !(await request.body.getReader().read()).done) return reply(400);
    if (request.headers.get('origin') !== new URL(config.origin).origin) return reply(403);
    const endpoint = new URL('/ready', serviceEndpoint(config.service, config.production));
    if (!workspace && endpoint.hostname !== '127.0.0.1') return reply(424);
    const access = await currentAccess(request, config.session);
    if (access.denied) return reply(access.denied);
    if (!await config.limit(access.scope.userId)) return reply(429);
    let result;
    try {
      result = await config.send(endpoint, {
        method: 'GET', cache: 'no-store', redirect: 'manual',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(4000)])
      });
    } catch {
      return reply(503);
    }
    if (result.status === 429) return reply(429, result.headers.get('retry-after'));
    if ([502, 503, 504, 408].includes(result.status)) {
      const response = reply(result.status);
      const hint = result.headers.get('retry-after');
      if (hint && (/^\d{1,10}$/.test(hint) || (hint.length <= 40 && hint.endsWith('GMT') &&
          Number.isFinite(Date.parse(hint))))) response.headers.set('Retry-After', hint);
      return response;
    }
    // A hosting splash page is not proof of readiness.
    if (result.status !== 200) return reply(424);
    if ((await boundedJSON(result, 256))?.status !== 'ready') return reply(503);
    const latest = await currentAccess(request, config.session);
    if (latest.denied) return reply(latest.denied);
    if (latest.login !== access.login || latest.scope.membershipId !== access.scope.membershipId ||
        latest.scope.role !== access.scope.role ||
        latest.scope.permissions.join() !== access.scope.permissions.join()) return reply(409);
    return reply(204);
  } catch {
    return reply(500);
  }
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

const planSchema = z.strictObject({
  action: z.enum(['stock', 'low_stock', 'summary', 'delivery', 'returns', 'warranty',
    'payment', 'hybrid', 'help', 'clarify', 'refuse']),
  call: toolCall.nullable()
});

// Files stay attached across stock questions. A document may never request a tool.
function attachmentRoute(question) {
  const text = question.normalize('NFKC').toLowerCase();
  const files = /\b(pdfs?|files?|documents?|attachments?|uploaded|attached)\b/.test(text);
  const items = /\b(items?|products?|skus?|samaan|maal)\b/.test(text);
  const reference = /\b(this|that|it|these|those|mentioned|listed|inme|inke|ye|yeh|iska|in sab)\b/.test(text);
  const stock = /\b(inventory|stocks?|warehouse|uplabdh|bacha|bache|low|quantity|quantities|qty)\b/.test(text);
  const available = /\b(available|availability)\b/.test(text);
  const units = /\bunits?\b/.test(text);
  const terms = /\b(delivery|shipping|warranty|returns?|payment|cancellation|refund|lead time)\b/.test(text);
  const summary = /\b(summari[sz]\w*|summar(?:y|ies)|overview|main points?|highlights?|saar|brief|gist)\b/.test(text);
  if (/\b(upload|attach)\b.*\b(kaise|help)\b|\b(help|how to|how do i|how can i|kaise)\b.*\b(upload|attach)\b/.test(text)) return 'pdf';
  if (summary && (files || terms || !stock)) return 'pdf';
  if (/\bfulfil(?:l)?\w*\b|\b(?:fill|meet|complete)\b.*\border\b/.test(text)) return 'compare';
  if (terms && !stock) return 'pdf';
  if ((files || reference) && (stock || ((items || reference) && (available || units)))) return 'compare';
  if (!files && (stock || units || available || /\b(help|how to|how do i|kaise)\b/.test(text)))
    return 'workspace';
  return 'pdf';
}

async function workspaceChat(request, config, scope, input, base) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(35000)]);
  function send(path, data) {
    const body = JSON.stringify(data);
    return config.send(new URL(path, base), {
      method: 'POST', body, cache: 'no-store', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + assertion(scope, config.signingKey, null, body, path) }
    });
  }
  if ('pdf' in input) return send('/v1/upload', input);
  if ('documents' in input || 'revoke' in input) return send('/v1/documents', input);
  if ('demo' in input) return send('/v1/recruiter', input);
  if ('chunk' in input) return send('/v1/assistant', input);
  const result = await send('/v1/plan', input);
  if (result.status !== 200) return result;
  const { action, call } = planSchema.parse(await boundedJSON(result, 2048));
  const expected = { stock: 'get_product_stock', summary: 'get_inventory_summary',
    low_stock: 'get_low_stock_products', hybrid: 'get_low_stock_products' }[action];
  if (call?.tool !== expected || (expected === 'get_low_stock_products' && call.limit !== 20)) return reply(503);
  if (action === 'stock') {
    const codes = [...input.question.matchAll(/\bSKU\s+([A-Z0-9-]{1,64})(?=$|[\s,.?!])/gi)];
    if (codes.length !== 1 || codes[0][1].toUpperCase() !== call.sku) return reply(503);
  }
  if (scope.role !== 'admin' && !['stock', 'low_stock', 'clarify', 'refuse', 'help'].includes(action))
    return reply(403);
  const latest = await currentAccess(request, config.session);
  if (latest.denied) return reply(latest.denied);
  if (['organizationId', 'membershipId', 'userId', 'role'].some(k => scope[k] !== latest.scope[k]))
    return reply(409);
  const grant = call ? assertion(latest.scope, config.signingKey, call) : null;
  return send('/v1/assistant', { ...input, action, grant });
}

export async function handleChat(request, config) {
  try {
    const mode = config.mode;
    const workspace = mode === 'workspace';
    if (!workspace && !['gemini', 'inventory'].includes(mode)) return reply(503);
    if (!config.enabled || (config.production && !workspace) || !config.signingKey || !config.origin || !config.service)
      return reply(503);
    if (request.headers.get('origin') !== new URL(config.origin).origin) return reply(403);
    if (request.method !== 'POST' || new URL(request.url).search) return reply(400);
    const inventory = mode === 'inventory';
    const endpoint = new URL(inventory ? '/v1/chat/inventory' : '/v1/chat', serviceEndpoint(config.service, config.production));
    if (!workspace && endpoint.hostname !== '127.0.0.1') return reply(503);
    const access = await currentAccess(request, config.session);
    if (access.denied) return reply(access.denied);
    const upload = workspace && request.headers.get('X-Inventrix-Upload') === 'pdf';
    const contract = upload ? uploadInput : workspace ? workspaceInput : chatInput;
    const input = contract.safeParse(await boundedJSON(request, upload ? 2801000 : 4096));
    if (!input.success) return reply(400);
    const route = 'documents' in input.data ? (input.data.verify ? 'pdf' : attachmentRoute(input.data.question)) : null;
    const revoke = 'revoke' in input.data;
    const documents = revoke || route === 'pdf' || route === 'compare';
    const source = 'chunk' in input.data;
    const demo = 'demo' in input.data;
    if (source && !demo && (inventory || !canAccess(access.scope, 'admin'))) return reply(403);
    const call = inventory ? inventoryIntent(input.data.question) : null;
    if (call?.tool === 'get_inventory_summary' && !canAccess(access.scope, 'admin')) return reply(403);
    if (!await config.limit(access.scope.userId, input.data, access.scope.publicDemo)) return reply(429);
    if (inventory && !call) return Response.json({
      status: 'clarify', text: 'Try “Stock for SKU ABC” or “List low stock products”.',
      products: [], sources: [], retrieved: null
    }, { headers: { 'Cache-Control': 'private, no-store' } });
    const data = route === 'workspace' ? { question: input.data.question }
      : upload || documents ? { ...input.data, login: access.login } : input.data;
    const linkedIds = demo && !data.preview && !source ? demoProductIds(access.scope) : undefined;
    if (linkedIds) data.linkedIds = linkedIds;
    if (route === 'compare') {
      const digest = createHash('sha256').update([access.login, data.documents.join(','), data.question].join(':')).digest('hex');
      data.grant = assertion(access.scope, config.signingKey, { tool: 'match_document_stock', digest });
    }
    const body = workspace || inventory ? undefined : JSON.stringify(input.data);
    const result = workspace ? await workspaceChat(request, config, access.scope, data, endpoint) :
      await config.send(endpoint, {
      method: 'POST', body, cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(35000)]),
      headers: { 'Content-Type': 'application/json',
        Authorization: 'Bearer ' + assertion(access.scope, config.signingKey, call, body) }
    });
    if ((upload || documents) && [410, 422, 424].includes(result.status)) return reply(result.status);
    if (demo && input.data.prepare && result.status === 424) return reply(424);
    if (result.status === 429) return reply(429, result.headers.get('Retry-After'));
    if (result.status !== 200) return reply([403, 404, 409].includes(result.status) ? result.status : 503);
    const verify = documents && data.verify;
    const schema = revoke ? z.strictObject({ revoked: z.literal(true), deleted: z.boolean() })
      : verify ? z.strictObject({ verified: z.literal(true) }) : upload ? uploaded : documents ? pdfAnswer : source ? excerpt : !demo ? answer :
      input.data.prepare ? prepared : input.data.preview ? preview : demoAnswer;
    const parsed = schema.safeParse(await boundedJSON(result, 65536));
    if (!parsed.success ||
        (demo && parsed.data.sources?.some(row => !data.demo.includes(row.sku))) ||
        (demo && data.prepare && parsed.data.ready.join() !== data.demo.join()) ||
        (documents && !verify && !revoke && (parsed.data.sources.some(row => !data.documents.includes(row.document)) ||
          (route !== 'compare' && (parsed.data.products.length || parsed.data.retrieved)) ||
          (parsed.data.products.length && (!parsed.data.sources.length || !parsed.data.retrieved)))) ||
        (!upload && !documents && !demo && !source && parsed.data.sources.length &&
          (inventory || access.scope.role !== 'admin')))
      return reply(503);
    const latest = await currentAccess(request, config.session);
    if (latest.denied) return reply(latest.denied);
    if (latest.login !== access.login || latest.scope.permissions.join() !== access.scope.permissions.join() ||
        ['organizationId', 'membershipId', 'userId', 'role'].some(k => latest.scope[k] !== access.scope[k]))
      return reply(409);
    if (demo && !data.preview && !source) {
      if (linkedIds?.join() !== demoProductIds(latest.scope)?.join()) return reply(409);
      parsed.data.inventorySource = linkedIds ? 'linked' : 'fixed';
    }
    return Response.json(parsed.data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return reply(503);
  }
}
