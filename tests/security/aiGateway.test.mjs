import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import { workspaceKey } from '../../lib/workspace.js';
import { handleAccess, handleChat, handleReady, issueToolGrant } from '../../lib/aiGateway.js';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const origin = 'https://web.invalid';
const user = {
  id: '1'.repeat(24), organizationId: '2'.repeat(24), membershipId: '3'.repeat(24),
  selectionId: 'selection', organizationAccount: true, role: 'staff', permissions: ['view_inventory']
};

function request(headers = {}, body) {
  return new Request(origin + '/api/ai/access', {
    method: 'POST', body, headers: { origin, 'X-Inventrix-Workspace': workspaceKey(user), ...headers }
  });
}

let config, calls, active, approved, enabled, grants;
beforeEach(t => {
  calls = [];
  active = approved = enabled = true;
  grants = user.permissions;
  t.mock.method(User.collection, 'findOne', async q => active && q.isActive && q.emailVerified ? user : null);
  t.mock.method(Membership.collection, 'findOne', async q =>
    approved && q.status === 'approved' && String(q.organizationId) === user.organizationId &&
      String(q.userId) === user.id ? { _id: user.membershipId, role: user.role, permissions: grants } : null);
  t.mock.method(Organization.collection, 'findOne', async q => enabled && q.status === 'active' ? {} : null);
  config = {
    origin, service: 'https://ai.invalid', production: true,
    signingKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    session: async () => ({ user }), limit: async () => true,
    send: async (url, opts) => { calls.push([url, opts]); return new Response(null, { status: 204 }); }
  };
});

test('readiness sends one anonymous GET and rechecks the login before returning', async () => {
  const options = { ...config, enabled: true, mode: 'workspace', send: async (url, opts) => {
    calls.push(url.pathname);
    assert.equal(opts.method, 'GET');
    assert.equal(opts.body, undefined);
    assert.equal(opts.headers, undefined);
    return Response.json({ status: 'ready' });
  } };
  const result = await handleReady(request(), options);
  assert.equal(result.status, 204);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(calls, ['/ready']);
  let first = true;
  options.session = async () => {
    const selectionId = first ? user.selectionId : 'changed';
    first = false;
    return { user: { ...user, selectionId } };
  };
  assert.equal((await handleReady(request(), options)).status, 409);
});

test('readiness rejects untrusted requests and stale chat scopes without probing', async () => {
  const options = { ...config, enabled: true, mode: 'workspace' };
  for (const [input, status] of [
    [request({ origin: 'https://other.invalid' }), 403], [request({}, 'prompt'), 400],
    [request({ 'X-Inventrix-Workspace': 'old' }), 409], [request({ 'X-Inventrix-Chat-Scope': 'old' }), 409]
  ]) assert.equal((await handleReady(input, options)).status, status);
  assert.equal((await handleReady(request(), { ...options, limit: async () => false })).status, 429);
  const scoped = request({ 'X-Inventrix-Chat-Scope': JSON.stringify([user.membershipId, user.selectionId]) });
  grants = ['view_inventory', 'export_data'];
  assert.equal((await handleReady(scoped, options)).status, 409);
  grants = user.permissions;
  approved = false;
  assert.equal((await handleReady(request(), options)).status, 403);
  assert.equal(calls.length, 0);
});

test('readiness distinguishes transient failures, login errors and a hosting splash page', async () => {
  for (const [upstream, expected] of [[424, 424], [502, 502], [503, 503], [504, 504], [401, 424], [403, 424],
    [429, 429], [200, 503]]) {
    const result = await handleReady(request(), { ...config, enabled: true, mode: 'workspace',
      send: async () => new Response('loading', { status: upstream, headers: { 'Retry-After': '9' } }) });
    assert.equal(result.status, expected);
    if ([429, 502, 503, 504].includes(upstream)) assert.equal(result.headers.get('Retry-After'), '9');
  }
});

test('tool grant binds normalized arguments and checks membership on every call', async () => {
  const call = { tool: 'get_product_stock', sku: ' abc-2 ' };
  const { token } = await issueToolGrant(request(), config, call);
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  assert.deepEqual(claims.call, { tool: call.tool, sku: 'ABC-2' });
  assert.equal(claims.exp - claims.iat, 5);
  assert.equal(claims.role, 'staff');
  assert.equal(claims.org, user.organizationId);
  approved = false;
  assert.equal((await issueToolGrant(request(), config, call)).denied, 403);
});

test('tool grants reject unsupported arguments, role escalation and stale workspaces', async () => {
  const call = { tool: 'get_low_stock_products' };
  for (const bad of [{ ...call, limit: 51 }, { ...call, role: 'admin' },
    { ...call, organizationId: user.organizationId }, { tool: 'delete_product' },
    { tool: 'get_product_stock', sku: { $ne: null } }]) {
    assert.equal((await issueToolGrant(request(), config, bad)).denied, 400);
  }
  const summary = { tool: 'get_inventory_summary' };
  assert.equal((await issueToolGrant(request(), config, summary)).denied, 403);
  assert.equal((await issueToolGrant(request({ 'X-Inventrix-Workspace': 'old' }), config, call)).denied, 409);
  config.limit = async () => false;
  assert.equal((await issueToolGrant(request(), config, call)).denied, 429);
});

test('gateway signs only the verified access check and strips credentials', async () => {
  const res = await handleAccess(request({ Cookie: 'private', Authorization: 'Bearer client' }), config);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  const [[url, opts]] = calls;
  assert.equal(url.href, 'https://ai.invalid/v1/access');
  assert.equal(opts.redirect, 'error');
  assert.deepEqual(Object.keys(opts.headers), ['Authorization']);
  const [header, payload, signature] = opts.headers.Authorization.slice(7).split('.');
  assert.ok(verify('RSA-SHA256', Buffer.from(header + '.' + payload), publicKey, Buffer.from(signature, 'base64url')));
  const claims = JSON.parse(Buffer.from(payload, 'base64url'));
  assert.equal(claims.org, user.organizationId);
  assert.equal(claims.scope, 'access:check');
  assert.equal(claims.exp - claims.iat, 30);
  assert.equal(claims.selectionId, undefined);
});

test('rejects invalid browser context and configuration before forwarding', async () => {
  for (const [req, changes, status] of [
    [request(), { session: async () => null }, 401],
    [request(), { session: async () => ({ user: { id: user.id } }) }, 403],
    [request({ origin: 'https://other.invalid' }), {}, 403],
    [request({ 'X-Inventrix-Workspace': 'wrong' }), {}, 409],
    [request({}, '{"role":"admin"}'), {}, 400],
    [request(), { limit: async () => false }, 429],
    [request(), { service: 'http://localhost:8000' }, 503],
    [request(), { signingKey: '' }, 503]
  ]) assert.equal((await handleAccess(req, { ...config, ...changes })).status, status);
  assert.equal(calls.length, 0);
});

test('AI grants cannot outlive the authenticated workspace', async () => {
  const expires = new Date(Date.now() + 12000).toISOString();
  config.session = async () => ({ user: { ...user, expires } });
  assert.equal((await handleAccess(request(), config)).status, 204);
  const token = calls[0][1].headers.Authorization.split('.')[1];
  assert.equal(JSON.parse(Buffer.from(token, 'base64url')).exp, Math.floor(Date.parse(expires) / 1000));
  config.session = async () => ({ user, expires: new Date(0).toISOString() });
  assert.equal((await handleAccess(request(), config)).status, 401);
  assert.equal(calls.length, 1);
});

test('unsupported organization identity never reaches AI, even with an old selection', async () => {
  const session = async () => ({ user: { ...user, organizationAccount: false } });
  const input = request({}, JSON.stringify({ question: 'Stock for SKU A' }));
  assert.equal((await handleChat(input, { ...config, session, enabled: true, mode: 'workspace' })).status, 403);
  assert.equal(calls.length, 0);
});

test('inactive account, suspended staff, disabled organization and lost grants deny access', async () => {
  for (const update of [
    () => { active = false; }, () => { approved = false; },
    () => { enabled = false; }, () => { grants = []; }
  ]) {
    active = approved = enabled = true;
    update();
    assert.equal((await handleAccess(request(), config)).status, 403);
  }
  assert.equal(calls.length, 0);
});

test('revocation during the request discards the upstream success', async () => {
  config.send = async () => { approved = false; return new Response(null, { status: 204 }); };
  assert.equal((await handleAccess(request(), config)).status, 403);
});

test('connection failures and upstream denials return no service details', async () => {
  for (const send of [async () => { throw Error('private'); }, async () => new Response('private', { status: 401 })]) {
    const res = await handleAccess(request(), { ...config, send });
    assert.equal(res.status, 503);
    assert.equal(await res.text(), '');
  }
});

const chatRequest = (payload = { question: 'Stock for SKU A?' }, headers = {}) =>
  request({ 'Content-Type': 'application/json', ...headers }, JSON.stringify(payload));
const sample = { text: 'Sample', products: [], retrieved: null, status: 'ok', sources: [] };
function demo() {
  return { ...config, mode: 'gemini', enabled: true, production: false, service: 'http://127.0.0.1:8000',
    send: async (url, options) => {
      calls.push([url, options]);
      return Response.json(sample);
    } };
}

test('Gemini mode uses a separate body-bound assertion', async () => {
  const response = await handleChat(chatRequest(), { ...demo(), mode: 'gemini' });
  assert.equal(response.status, 200);
  const [[url, options]] = calls;
  assert.equal(url.pathname, '/v1/chat');
  const [header, claims] = options.headers.Authorization.slice(7).split('.').slice(0, 2)
    .map(value => JSON.parse(Buffer.from(value, 'base64url')));
  assert.equal(header.typ, 'inventrix-gemini+jwt');
  assert.equal(claims.scope, 'gemini:chat');
  assert.equal(claims.digest.length, 64);
  assert.equal(claims.role, 'staff');
  assert.equal((await handleChat(chatRequest(), { ...demo(), mode: 'gemini', production: true })).status, 503);
});

test('inventory mode permits only explicit authorized reads and forwards no prompt', async () => {
  const settings = { ...demo(), mode: 'inventory' };
  for (const question of ['Show inventory summary', 'Delete SKU A', 'Stock for SKU A and B', 'Delivery for SKU A?']) {
    const response = await handleChat(chatRequest({ question }), settings);
    if (question.includes('summary')) assert.equal(response.status, 403);
    else assert.equal((await response.json()).status, 'clarify');
  }
  assert.equal((await handleChat(chatRequest({ sku: 'A', chunk: 'a'.repeat(64) }), settings)).status, 403);
  assert.equal(calls.length, 0);
  await handleChat(chatRequest({ question: 'Stock for SKU abc-42?' }), settings);
  await handleChat(chatRequest({ question: 'List low stock products' }), settings);
  for (const [i, [url, options]] of calls.entries()) {
    assert.equal(url.pathname, '/v1/chat/inventory');
    assert.equal(options.body, undefined);
    const claims = JSON.parse(Buffer.from(options.headers.Authorization.split('.')[1], 'base64url'));
    assert.equal(claims.scope, 'inventory:read');
    assert.equal(claims.exp - claims.iat, 5);
    assert.deepEqual(claims.call, i ? { tool: 'get_low_stock_products', limit: 20 }
      : { tool: 'get_product_stock', sku: 'ABC-42' });
  }
  assert.equal(calls.length, 2);
});

test('chat signs the exact request and never forwards browser credentials', async () => {
  const response = await handleChat(chatRequest(undefined, { Cookie: 'private' }), demo());
  assert.deepEqual(await response.json(), sample);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  const [[url, options]] = calls;
  assert.equal(url.pathname, '/v1/chat');
  assert.equal(options.redirect, 'error');
  assert.equal(options.headers.Cookie, undefined);
  const claims = JSON.parse(Buffer.from(options.headers.Authorization.split('.')[1], 'base64url'));
  assert.equal(claims.scope, 'gemini:chat');
  assert.equal(claims.role, 'staff');
  assert.equal(claims.digest.length, 64);
});

test('demo rejects disabled, remote, stale, anonymous, oversized and unauthorized requests', async () => {
  for (const overrides of [{ mode: 'demo' }, { mode: undefined }, { production: true }, { enabled: false }, { service: 'https://example.invalid' }]) {
    assert.equal((await handleChat(chatRequest(), { ...demo(), ...overrides })).status, 503);
  }
  for (const input of [{ question: 'a'.repeat(501) }, { question: 'stock', role: 'admin' },
    { question: 'a'.repeat(4097) }, { question: ' ' }]) {
    assert.equal((await handleChat(chatRequest(input), demo())).status, 400);
  }
  assert.equal((await handleChat(chatRequest({ sku: 'A', chunk: 'a'.repeat(64) }), demo())).status, 403);
  assert.equal((await handleChat(chatRequest(undefined, { origin: 'https://other.invalid' }), demo())).status, 403);
  assert.equal((await handleChat(chatRequest(undefined, { 'X-Inventrix-Workspace': 'old' }), demo())).status, 409);
  assert.equal((await handleChat(chatRequest(), { ...demo(), session: async () => null })).status, 401);
  assert.equal((await handleChat(chatRequest(), { ...demo(), limit: async () => false })).status, 429);
  assert.equal(calls.length, 0);
});

test('chat discards malformed responses and revoked access', async () => {
  for (const data of [{ ...sample, private: true }, { ...sample, text: 'x'.repeat(65537) }]) {
    const res = await handleChat(chatRequest(), { ...demo(), send: async () => Response.json(data) });
    assert.equal(res.status, 503);
    assert.equal(await res.text(), '');
  }
  const result = await handleChat(chatRequest(), { ...demo(), send: async () => {
    approved = false;
    return Response.json(sample);
  } });
  assert.equal(result.status, 403);
  assert.equal(await result.text(), '');
});

// Opt in so the normal Next.js test suite stays independent of Python.
if (process.env.INVENTRIX_TEST_AI === '1') {
  test('signed gateway request reaches FastAPI once over loopback', { timeout: 20000 }, async t => {
    const cwd = fileURLToPath(new URL('../../ai-backend/', import.meta.url));
    const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
    const child = spawn(cwd + python, [
      '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '0', '--no-access-log'
    ], {
      cwd, stdio: ['ignore', 'ignore', 'pipe'],
      env: {
        PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT,
        INVENTRIX_AI_ENVIRONMENT: 'test',
        INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' })
      }
    });
    t.after(() => child.kill());
    const lines = createInterface({ input: child.stderr });
    child.on('error', () => lines.close());
    let endpoint;
    for await (const line of lines) {
      endpoint = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (endpoint) break;
    }
    assert.ok(endpoint, 'Local FastAPI service failed to start');
    config.service = endpoint;
    config.production = false;
    let replay;
    config.send = async (url, options) => {
      const result = await fetch(url, options);
      replay = await fetch(url, options);
      return result;
    };
    assert.equal((await handleAccess(request(), config)).status, 204);
    assert.equal(replay.status, 401);
  });
}

test('workspace signs each stage, binds the SKU and rechecks membership before granting', async () => {
  config.enabled = true;
  config.mode = 'workspace';
  const plan = { action: 'stock', call: { tool: 'get_product_stock', sku: 'A' } };
  const stages = [];
  const decode = token => JSON.parse(Buffer.from(token.split('.')[1], 'base64url'));
  config.send = async (url, options) => {
    const token = decode(options.headers.Authorization);
    stages.push([url.pathname, token, JSON.parse(options.body)]);
    return Response.json(url.pathname === '/v1/plan' ? plan : sample);
  };
  assert.equal((await handleChat(chatRequest(), config)).status, 200);
  assert.deepEqual(stages.map(s => s[0]), ['/v1/plan', '/v1/assistant']);
  assert.equal(stages[0][1].scope, 'workspace:chat');
  assert.equal(stages[1][1].action, 'POST /v1/assistant');
  assert.deepEqual(decode(stages[1][2].grant).call, plan.call);
  plan.call.sku = 'B';
  assert.equal((await handleChat(chatRequest(), config)).status, 503);
  plan.call.sku = 'A';
  config.send = async () => { approved = false; return Response.json(plan); };
  assert.equal((await handleChat(chatRequest(), config)).status, 403);
  assert.equal(stages.length, 3);
  config.service = 'http://127.0.0.1:8000';
  assert.equal((await handleChat(chatRequest(), config)).status, 503);
});

test('recruiter requests are signed only for the demo and subject to current workspace access', async () => {
  config.mode = 'workspace';
  config.enabled = true;
  const demo = ['SCN-10'];
  const payload = { demo, prepare: true };
  const send = body => handleChat(chatRequest(body), config);
  for (const invalid of [{ ...payload, grant: 'fake' }, { ...payload, demo: [] },
    { ...payload, demo: [...demo, ...demo] }, { ...payload, question: 'stock' },
    { ...payload, demo: ['../other.pdf'] }]) {
    assert.equal((await send(invalid)).status, 400);
  }
  assert.equal(calls.length, 0);
  config.send = async (url, options) => {
    calls.push([url, options]);
    return Response.json({ ready: demo, chunks: 5 });
  };
  const res = await send(payload);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  const [[url, options]] = calls;
  assert.equal(url.pathname, '/v1/recruiter');
  const claims = JSON.parse(Buffer.from(options.headers.Authorization.split('.')[1], 'base64url'));
  assert.equal(claims.action, 'POST /v1/recruiter');
  assert.equal(claims.role, 'staff');
  assert.deepEqual(JSON.parse(options.body), payload);
  config.send = async () => new Response(null, { status: 424 });
  assert.equal((await send(payload)).status, 424);
  config.send = async () => {
    approved = false;
    return Response.json({ ready: demo, chunks: 5 });
  };
  assert.equal((await send(payload)).status, 403);
  config.session = async () => null;
  assert.equal((await send(payload)).status, 401);
});

test('only published Juniper mappings reach the signed service and eight selected citations fit', async () => {
  config.mode = 'workspace';
  config.enabled = true;
  const demo = Array.from({ length: 8 }, (_, i) => 'SKU-' + i);
  const ids = demo.map(() => new mongoose.Types.ObjectId());
  const payload = { demo, question: 'Which products are low?' };
  const send = body => handleChat(chatRequest(body), config);
  assert.equal((await send({ ...payload, linkedIds: ids })).status, 400);
  let slug = 'demo-juniper-retail';
  Organization.collection.findOne.mock.mockImplementation(async () => ({
    publicDemo: true, slug, demoInventoryVersion: 1, demoAgreementIds: ids
  }));
  let forwarded;
  config.send = async (_, options) => {
    forwarded = JSON.parse(options.body);
    return Response.json({ ...sample, route: 'HYBRID', sources: demo.map(sku => ({
      sku, supplier: 'Example', chunk: 'a'.repeat(64), quote: 'Delivery clause', version: 1, page: 2, comparison: 'over'
    })) });
  };
  const linked = await (await send(payload)).json();
  assert.deepEqual(forwarded.linkedIds, ids.map(String));
  assert.equal(linked.inventorySource, 'linked');
  assert.equal(linked.linkedIds, undefined);
  assert.equal(linked.sources.length, 8);
  assert.equal((await send({ ...payload, demo: demo.slice(1) })).status, 503);
  slug = 'demo-harborline-supply';
  assert.equal((await (await send(payload)).json()).inventorySource, 'fixed');
  assert.equal(forwarded.linkedIds, undefined);
});

test('temporary removal binds one document to the signed login and forwards only safe retry hints', async () => {
  config.mode = 'workspace';
  config.enabled = true;
  const revoke = 'a'.repeat(32);
  const send = body => handleChat(chatRequest(body), config);
  for (const bad of [{ revoke, login: 'other' }, { revoke, demo: ['SKU'] }, { revoke, question: 'test' },
    { revoke: [revoke] }, { revoke: 'other' }]) assert.equal((await send(bad)).status, 400);
  config.send = async (url, options) => {
    assert.equal(url.pathname, '/v1/documents');
    const data = JSON.parse(options.body);
    assert.equal(data.revoke, revoke);
    assert.match(data.login, /^[a-f0-9]{64}$/);
    return Response.json({ revoked: true, deleted: false });
  };
  assert.deepEqual(await (await send({ revoke })).json(), { revoked: true, deleted: false });
  for (const [value, expected] of [['12', '12'], ['0', null], ['86401', null], ['private', null]]) {
    config.send = async () => new Response(null, { status: 429, headers: { 'Retry-After': value } });
    const result = await send({ revoke });
    assert.equal(result.status, 429);
    assert.equal(result.headers.get('Retry-After'), expected);
  }
});

test('PDF requests bind the current login and reject forged scopes and unselected evidence', async () => {
  config.mode = 'workspace';
  config.enabled = true;
  const upload = { filename: 'Terms.pdf', pdf: 'JVBERi0=' };
  const header = { 'X-Inventrix-Upload': 'pdf' };
  const document = 'a'.repeat(32);
  const question = { documents: [document], question: 'Payment terms?' };
  const send = (body, headers) => handleChat(chatRequest(body, headers), config);
  for (const invalid of [upload, { ...question, login: 'forged' }, { ...question, demo: ['SKU'] },
    { ...question, documents: [] }, { ...question, grant: 'fake' }]) {
    assert.equal((await send(invalid)).status, 400);
  }
  assert.equal((await send({ ...upload, login: 'fake' }, header)).status, 400);
  assert.equal((await send({ ...upload, filename: '../terms.pdf' }, header)).status, 400);
  assert.equal(calls.length, 0);
  const source = { document, filename: upload.filename, page: 1, quote: 'Due in 30 days', chunk: 'f'.repeat(64) };
  config.send = async (url, options) => {
    calls.push([url.pathname, JSON.parse(options.body),
      JSON.parse(Buffer.from(options.headers.Authorization.split('.')[1], 'base64url'))]);
    return Response.json(url.pathname === '/v1/upload'
      ? { document, filename: upload.filename, expires: 1234, pages: 1, chunks: 1 }
      : { ...sample, sources: [source] });
  };
  const result = await send(upload, header);
  assert.equal(result.status, 200);
  assert.equal((await result.json()).login, undefined);
  assert.equal((await send(question)).status, 200);
  assert.equal(calls[0][2].action, 'POST /v1/upload');
  assert.equal(calls[1][2].action, 'POST /v1/documents');
  assert.match(calls[0][1].login, /^[a-f0-9]{64}$/);
  assert.equal(calls[0][1].login, calls[1][1].login);
  source.document = 'b'.repeat(32);
  assert.equal((await send(question)).status, 503);
  source.document = document;
  let count = 0;
  config.session = async () => ({ user: { ...user, selectionId: String(count++) } });
  assert.equal((await send(question)).status, 409);
});

test('attached questions only authorize stock for explicit comparisons or workspace requests', async () => {
  config.mode = 'workspace';
  config.enabled = true;
  const documents = ['1'.repeat(32), '2'.repeat(32)];
  const send = question => handleChat(chatRequest({ documents, question }), config);
  const row = { sku: 'SCAN-12', name: 'Scanner', currentStock: 5, minimumStock: 2 };
  const source = { document: documents[0], filename: 'List.pdf', page: 1, quote: 'Scanner', chunk: 'f'.repeat(64) };
  const response = { ...sample, products: [row], retrieved: new Date().toISOString(), sources: [source] };
  config.send = async (url, options) => {
    const data = JSON.parse(options.body);
    calls.push([url.pathname, data]);
    if (url.pathname === '/v1/plan') return Response.json({ action: 'stock', call: { tool: 'get_product_stock', sku: 'A' } });
    return Response.json(url.pathname === '/v1/assistant' ? sample : response);
  };
  for (const question of ['How many PDFs are uploaded?', 'Summarize the pdf info.', 'How many PDFs are available?',
    'PDF ke hisaab se delivery kitne din mein hogi?', 'PDF mein kya likha hai?',
    'Kitne PDFs uploaded hain?', 'Is document mein kitne items hain?', 'How do I upload a PDF?',
    'Summarize only the payment terms and cancellation conditions.', 'What is the delivery time for this item?',
    'What warranty applies?', 'Summarize the inventory PDF']) {
    assert.equal((await send(question)).status, 503, 'a plain document response cannot include products');
    const [route, data] = calls.at(-1);
    assert.equal(route, '/v1/documents');
    assert.equal(data.grant, undefined);
  }
  for (const question of ['Are the items mention in the pdf available in my inventory?',
    'Which products mentioned in this document are low?', 'In sab products ka current quantity batao.',
    'Is this available?', 'Can we fulfil this order?', 'Are the items in these PDFs available?',
    'PDF ke products mere stock mein hain?', 'Are these items available?']) {
    assert.equal((await send(question)).status, 200);
    const [route, data] = calls.at(-1);
    assert.equal(route, '/v1/documents');
    assert.deepEqual(data.documents, documents);
    const claims = JSON.parse(Buffer.from(data.grant.split('.')[1], 'base64url'));
    assert.equal(claims.call.tool, 'match_document_stock');
    assert.equal(claims.exp - claims.iat, 5);
    assert.equal(claims.org, user.organizationId);
  }
  for (const question of ['How many units do we have?', 'Kitna stock bacha hai?', 'Kitne products available hain?',
    'What does low stock mean?']) {
    // This fixture always proposes SKU A. The gateway must reject that unrequested SKU.
    assert.equal((await send(question)).status, 503);
    assert.deepEqual(calls.at(-1), ['/v1/plan', { question }]);
  }
  assert.equal((await send('Stock for SKU A?')).status, 200);
  assert.deepEqual(calls.at(-2), ['/v1/plan', { question: 'Stock for SKU A?' }]);
  assert.equal(calls.at(-1)[0], '/v1/assistant');
  assert.equal(calls.at(-1)[1].documents, undefined);
});
