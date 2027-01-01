import next from 'next';
import webpack from 'webpack';
import { financialReport } from '../../lib/financialReport.js';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve, join } from 'node:path';
import { mkdtempSync, readFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { MongoClient } from 'mongodb';

// Isolate public rendering from any database outside the disposable fixture.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/fixture';
mock.method(MongoClient.prototype, 'connect', async function () { return this; });
const dir = resolve(process.argv[2]);
const app = next({ dir, dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const user = { id: '1'.repeat(24), organizationAccount: true, organizationId: '2'.repeat(24),
  role: 'admin', name: 'Fixture', organizationName: 'Test', currency: 'INR', permissions: ['view_inventory'] };
const product = { _id: '3'.repeat(24), status: 'active', name: 'Fixture cable', sku: 'SKU',
  price: 10, costPrice: 4, minimumStock: 7, currentStock: 7 };
let reports = 0, delivered = 0;
const bundle = mkdtempSync(join(dir, 'queue-fixture-'));
await new Promise((done, fail) => webpack({
  mode: 'development', devtool: false, entry: resolve('lib/db.js'),
  output: { path: bundle, filename: 'queue.js', library: { type: 'window', name: 'queueFixture' } }
}, (error, stats) => error || stats.hasErrors() ? fail(error || Error(stats.toString())) : done()));
let disconnected = false;
const server = createServer((req, res) => {
  if (disconnected) return res.destroy();
  if (!req.url.startsWith('/api/')) return handle(req, res);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  const json = value => res.end(JSON.stringify(value));
  if (req.url.startsWith('/api/auth/session')) return json({ user, expires: new Date(Date.now() + 600000) });
  if (req.url === '/api/inventory/offline-key') return json({
    cache: Buffer.alloc(32, user.role === 'admin' ? 1 : 2).toString('base64'), queue: Buffer.alloc(32, 3).toString('base64')
  });
  if (req.url === '/api/inventory/snapshot') return res.end(JSON.stringify({
    key: 'products', offset: 0, rows: [product]
  }) + '\n{"complete":{"products":1,"movements":0}}\n');
  if (req.url === '/api/inventory/movement') {
    delivered++;
    if (delivered > 1) return res.writeHead(409).end(JSON.stringify({ message: 'Stock changed' }));
    product.currentStock++;
    const operationId = req.headers['idempotency-key'];
    return json({ operationId, movementId: operationId, newStock: product.currentStock,
      movement: { _id: operationId, previousStock: product.currentStock - 1, newStock: product.currentStock } });
  }
  if (req.url === '/api/reports') {
    reports++;
    if (user.role !== 'admin') return res.writeHead(403).end();
    return json(financialReport([product], [], 'INR', new Date(Date.now() - 30 * 86400000), new Date()));
  }
  return json({});
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;

const profile = mkdtempSync(join(dir, 'profile-'));
const chrome = spawn(process.env.INVENTRIX_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-background-networking', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--no-first-run', 'about:blank'], { windowsHide: true });
const timeout = setTimeout(() => { chrome.kill(); process.exit(1); }, 150000);
try {
  const port = await new Promise(done => chrome.stderr.on('data', data => {
    const match = data.toString().match(/127.0.0.1:(\d+)/);
    if (match) done(match[1]);
  }));
  const tab = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws, 'open');
  const pending = new Map();
  const errors = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.id) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };
  async function send(method, params = {}) {
    const message = await new Promise(done => {
      pending.set(++id, done);
      ws.send(JSON.stringify({ method, params, id }));
    });
    if (message.error) throw Error(message.error.message);
    return message.result;
  }
  async function js(expression) {
    const reply = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description);
    return reply.result.value;
  }
  for (const domain of ['Runtime', 'Page', 'Network', 'Performance']) await send(domain + '.enable');
  async function until(expression) {
    for (let i = 0; i < 160; i++) {
      try { if (await js(expression)) return; } catch { /* navigation */ }
      await wait(100);
    }
    throw Error(expression + ' ' + await js('document.body.innerText.slice(0,700)') + errors.join());
  }
  const network = offline => send('Network.emulateNetworkConditions', {
    offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1
  });
  const visit = () => send('Page.navigate', { url: base + '/reports' });
  await visit();
  await until("document.body.innerText.includes('70.00') && document.querySelectorAll('.recharts-surface').length >= 4");
  await until('navigator.serviceWorker.controller && !document.body.innerText.includes("Refreshing")');
  console.log('Online report and charts passed');
  await network(true);
  await until("document.body.innerText.includes('Offline')");
  const initial = reports;
  assert.equal(await js(`(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      if ((await cache.keys()).some(request => new URL(request.url).pathname.startsWith('/api/'))) return false;
    }
    return true;
  })()`), true, 'authenticated API requests must stay out of Cache Storage');
  await js('window.beforeReload = true');
  await send('Page.reload');
  await until("!window.beforeReload && document.body.innerText.includes('70.00') && document.body.innerText.includes('Offline')");
  assert.equal(reports, initial);
  for (const width of [390, 1280]) {
    await send('Emulation.setDeviceMetricsOverride', { width, height: 850, mobile: false, deviceScaleFactor: 1 });
    const theme = width === 390 ? 'dark' : 'light';
    await js("document.documentElement.dataset.theme = '" + theme + "'");
    assert.equal(await js('document.documentElement.dataset.theme'), theme);
    await wait(500);
    assert.ok(await js('document.documentElement.scrollWidth <= innerWidth'));
    assert.ok(await js("document.querySelectorAll('.recharts-surface').length >= 4"));
  }
  console.log('Offline reload and viewport checks passed');
  // Use the real encrypted queue without depending on the movement dialog.
  await js(readFileSync(join(bundle, 'queue.js'), 'utf8'));
  await js(`(async () => {
    const {user, keys} = JSON.parse(sessionStorage.getItem('inventrix.tab.v2'));
    const store = await queueFixture.openInventory(user, keys);
    for (const quantity of [1, 2]) {
      await store.enqueue({ type: 'in', reason: 'purchase', quantity, productId: '${product._id}' });
    }
    store.close();
  })()`);
  await until("document.body.innerText.includes('Provisional stock') && document.body.innerText.includes('100.00')");
  await network(false);
  await until("document.body.innerText.includes('80.00')");
  await until("document.body.innerText.includes('Pending changes excluded')");
  assert.equal(delivered, 2);
  assert.ok(reports > initial);
  console.log('Provisional stock, successful replay and conflict passed');
  const count = reports;
  user.role = 'staff';
  await visit();
  await until("document.body.innerText.includes('Access restricted')");
  assert.equal(reports, count);
  assert.ok(!await js("document.body.innerText.includes('80.00')"));
  await network(true);
  await js("window.dispatchEvent(new Event('inventrix-lock'))");
  await until("document.body.innerText.includes('Inventory locked')");
  assert.equal(await js("sessionStorage.getItem('inventrix.tab.v2')"), null);
  assert.deepEqual(errors, []);
  console.log('Reconnect refresh and staff denial passed');
  // Page-target CDP emulation can leave the worker's own network online.
  disconnected = true;
  await js('window.beforeDashboard = true');
  await send('Page.navigate', { url: base + '/dashboard' });
  await until("!window.beforeDashboard && location.pathname === '/dashboard' && document.body.innerText.includes('Inventory locked')");
  assert.equal(await js("document.body.innerText.includes('Fixture')"), false);
  console.log('Offline launch URL stays locked without a tab unlock');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  chrome.kill();
  server.close();
  await app.close();
  process.exit(process.exitCode || 0);
}
