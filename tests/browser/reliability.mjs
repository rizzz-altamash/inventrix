import next from 'next';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve, join } from 'node:path';
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { MongoClient } from 'mongodb';

import { registerHooks } from 'node:module';
import mongoose from 'mongoose';
import { startReplica } from '../database/replica.mjs';
import User from '../../models/User.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import Movement from '../../models/InventoryMovement.js';

const stop = await startReplica();
try {
  await verify();
} finally { await stop(); }
process.exit(process.exitCode || 0);

async function verify() {
  const id = () => new mongoose.Types.ObjectId();
  const organizationId = id(), userId = id(), membershipId = id(), category = id();
  const user = { id: String(userId), organizationId: String(organizationId), membershipId: String(membershipId),
    organizationAccount: true, selectionId: 'fixture', role: 'admin', permissions: ['view_inventory', 'export_data'],
    currency: 'INR', name: 'Fixture Admin', organizationName: 'Test Workspace' };
  globalThis.readFixtureSession = () => ({ user, expires: new Date(Date.now() + 600000) });
  await User.collection.insertOne({ _id: userId, name: user.name, email: 'admin@example.invalid',
    organizationAccount: true, emailVerified: true, isActive: true });
  await Membership.collection.insertOne({ _id: membershipId, organizationId, userId, role: user.role,
    permissions: user.permissions, status: 'approved' });
  await Organization.collection.insertOne({ _id: organizationId, name: user.organizationName, status: 'active', currency: 'INR', publicDemo: true });
  await Category.collection.insertOne({ _id: category, organizationId, name: 'Cable Tools', description: 'Wiring equipment', isActive: true });
  const products = Array.from({length: 1050}, (_, i) => ({
    _id: id(), organizationId, name: 'Product ' + i, sku: 'SKU-' + i, category, currentStock: 7, minimumStock: 8,
    maximumStock: 100, price: 10.25, costPrice: 4.25, status: 'active', createdAt: new Date(1700000000000 + i)
  }));
  const special = 'Cable [A]+, "Tea" ' + String.fromCodePoint(0x91a,0x93e,0x92f);
  products[0].name = products[1].name = special;
  await Product.collection.insertMany([...products, { ...products[0], _id: id(), status: 'archived', name: 'Archived marker', sku: 'OLD' },
    { ...products[0], _id: id(), organizationId: id(), name: 'Foreign marker' }]);
  const movements = products.map((p,i) => ({ _id: id(), organizationId, userId, productId: p._id, type: 'in',
    quantity: 2, previousStock: 5, newStock: 7, reason: 'purchase', reference: i ? 'REF-' + i : '=SUM(1,2)\nline',
    notes: 'Note ' + i, timestamp: new Date(1700000000000 + i), metadata: { ipAddress: 'PRIVATE' },
    cost: { unitCost: 4.25, currency: 'INR' } }));
  await Movement.collection.insertMany([...movements, { ...movements[0], _id: id(), organizationId: id(), reference: 'Foreign marker' }]);
  const root = new URL('../../', import.meta.url);
  const hooks = registerHooks({
    resolve(name, ctx, next) {
      if (!['app/', 'lib/'].some(dir => ctx.parentURL?.startsWith(new URL(dir, root).href))) return next(name, ctx);
      if (name === 'next/server') return next('next/server.js', ctx);
      if (name === 'next-auth/next' || /^\.\/auth(\.js)?$/.test(name)) {
        const source = name === 'next-auth/next'
          ? 'export const getServerSession = () => globalThis.readFixtureSession()'
          : 'export const authOptions = {}';
        return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
      }
      if (name.startsWith('.') || name.startsWith('@/')) {
        const url = name.startsWith('@/') ? new URL(name.slice(2), root) : new URL(name, ctx.parentURL);
        return { shortCircuit: true, url: url.href + (name.endsWith('.js') ? '' : '.js') };
      }
      return next(name, ctx);
    }
  });
  // Isolate public rendering from any database outside the disposable fixture.
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/fixture';
  mock.method(MongoClient.prototype, 'connect', async function () { return this; });
  const dir = resolve(process.argv[2]);
  const app = next({ dir, dev: false });
  await app.prepare();
  const handle = app.getRequestHandler();
  const queries = [];
  let dashboardExports = 0;
  const routes = {};
  for (const route of ['inventory/snapshot', 'dashboard', 'categories', 'search', 'reports', 'products']) {
    routes[route] = await import('../../app/api/' + route + '/route.js');
  }
  hooks.deregister();
  const server = createServer(async (req, res) => {
    if (!req.url.startsWith('/api/')) return handle(req, res);
    const path = req.url.split('?')[0].slice(5);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    const json = value => res.end(JSON.stringify(value));
    if (path === 'auth/session') return json(globalThis.readFixtureSession());
    if (path === 'organizations/current') return json(user);
    if (path === 'inventory/offline-key') return json({cache: Buffer.alloc(32, user.role === 'admin' ? 1 : 2).toString('base64')});
    if (path === 'search') {
      queries.push(req.url);
      if (req.url.includes('Slow')) await wait(1200);
    }
    if (path === 'dashboard' && req.url.includes('export=1')) dashboardExports++;
    if (!routes[path]) return json({});
    const response = await routes[path].GET(new Request(base + req.url, {headers:req.headers}));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;

  const profile = mkdtempSync(join(dir, 'profile-'));
  const chrome = spawn(process.env.INVENTRIX_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new', '--disable-background-networking', '--remote-debugging-port=0',
      '--user-data-dir=' + profile, '--no-first-run', 'about:blank'], { windowsHide: true });
  const timeout = setTimeout(() => { chrome.kill(); process.exit(1); }, 240000);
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
      for (let i = 0; i < 120; i++) {
        try { if (await js('Boolean(' + expression + ')')) return; } catch { /* navigation */ }
        await wait(100);
      }
      throw Error(expression + ' ' + await js('document.body.innerText.slice(-700)') + errors.join());
    }
    const network = offline => send('Network.emulateNetworkConditions', {
      offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1
    });
    await send('Page.addScriptToEvaluateOnNewDocument', {source: `
      const create = URL.createObjectURL;
      URL.createObjectURL = function(blob) { window.lastMime = blob.type; return create.call(URL,blob); };
    `});
    const downloads = mkdtempSync(join(dir, 'files-'));

    async function visit(path, text) {
      await js('window.beforeVisit=true');
      await send('Page.navigate', {url: base + path});
      await until("!window.beforeVisit && document.body.innerText.includes(" + JSON.stringify(text) + ")");
    }
    async function download(text, pattern) {
      const folder = mkdtempSync(join(downloads,'export-'));
      await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
      const button = "Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes(" + JSON.stringify(text) + ") && !b.disabled)";
      await until(button);
      await js('(() => { const b=' + button + '; b.click(); b.click(); })()');
      for (let i=0;i<100;i++) {
        await wait(100);
        const added = readdirSync(folder).filter(f=>pattern.test(f));
        if (added.length) {
          assert.equal(added.length,1);
          assert.equal(await js('window.lastMime'), added[0].endsWith('.csv') ? 'text/csv;charset=utf-8;' : 'application/json');
          const data = readFileSync(join(folder,added[0]),'utf8');
          assert.doesNotMatch(data,/Foreign marker|PRIVATE|stockAlert|password|ciphertext|token/i);
          return data;
        }
      }
      throw Error('Missing download ' + text + await js('document.body.innerText.slice(-350)'));
    }
    await visit('/settings/backup','Export current snapshot');
    assert.equal(await js("document.querySelector('link[rel=manifest]').getAttribute('href')"), '/manifest.webmanifest');
    const manifest = await (await fetch(base + '/manifest.webmanifest')).json();
    assert.equal(manifest.start_url, '/dashboard');
    assert.equal(manifest.display, 'standalone');
    assert.equal(await js("document.querySelector('meta[name=theme-color]').content"), manifest.theme_color);
    for (const size of [192, 512]) {
      const icon = manifest.icons.find(item => item.sizes === size + 'x' + size);
      const png = Buffer.from(await (await fetch(base + icon.src)).arrayBuffer());
      assert.equal(png.readUInt32BE(16), size);
      assert.equal(png.readUInt32BE(20), size);
    }
    const local = /_local_\d+\.json$/;
    const daily = /_daily_\d+\.json$/;
    function checkFile(text, admin) {
      const data = JSON.parse(text);
      assert.ok(data.complete);
      assert.equal(data.products.length,1050);
      assert.equal(data.movements.length,1050);
      const rows = new Map(data.movements.map(row=>[row._id,row]));
      const catalog = new Map(data.products.map(row=>[row._id,row]));
      for (const [i,p] of products.entries()) {
        const row = catalog.get(String(p._id));
        for (const key of ['name','sku','price','minimumStock','currentStock']) assert.equal(row[key],p[key]);
        assert.equal(row.category.name,'Cable Tools');
        assert.equal(row.costPrice,admin ? 4.25 : undefined);
        const m = rows.get(String(movements[i]._id));
        assert.equal(m.productId._id,row._id);
        assert.equal(m.cost?.unitCost,admin ? 4.25 : undefined);
        for (const key of ['type','quantity','previousStock','newStock','notes','reference']) assert.equal(m[key],movements[i][key]);
        assert.equal(m.timestamp,movements[i].timestamp.toISOString());
      }
    }
    checkFile(await download('Export current',local),true);
    await network(true);
    checkFile(await download('Download daily',daily),true);
    checkFile(await download('Export current',local),true);
    await network(false);
    await wait(1200);
    await visit('/dashboard','Dashboard');
    const dash = await download('Export',/^dashboard_report_.*\.csv$/);
    assert.equal(dashboardExports,1);
    assert.ok(dash.startsWith('\uFEFF'));
    assert.match(dash,/"Active products","1050"/);
    assert.match(dash,/"Stock value at selling price","75337.5"/);
    await visit('/activities','Export CSV');
    const csv = await download('Export CSV',/^inventory_activities_.*\.csv$/);
    assert.ok(csv.startsWith('\uFEFF'));
    assert.equal(csv.split('\r\n').length,1051);
    assert.ok(csv.includes(special.replaceAll('"','""')));
    assert.ok(csv.includes("'=SUM(1,2)\nline"));
    for (const p of products) assert.ok(csv.includes('"'+p.sku+'"'));
    console.log('Admin JSON and both CSV downloads passed',downloads);
    const productInput = 'input[aria-label="Search products"]';
    const activityInput = 'input[aria-label="Search activities"]';
    const modalInput = '[role="dialog"] input';
    const results = '[data-search-result]';
    const has = text => 'document.body.innerText.includes(' + JSON.stringify(text) + ')';
    const find = selector => 'document.querySelector(' + JSON.stringify(selector) + ')';
    async function type(selector, text) {
      await until(find(selector));
      await js(`(() => {
        const field = ${find(selector)};
        field.focus();
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,${JSON.stringify(text)});
        field.dispatchEvent(new Event('input',{bubbles:true}));
      })()`);
    }
    async function key(key,modifiers=0) {
      for (const type of ['keyDown','keyUp']) await send('Input.dispatchKeyEvent',{type,key,modifiers, text: key === 'Enter' && type === 'keyDown' ? '\r' : '',
        windowsVirtualKeyCode: {k:75,Escape:27,Enter:13,ArrowDown:40}[key]});
    }
    await js("Array.from(document.querySelectorAll('button')).find(b=>b.innerText.includes('Filters')).click()");
    await type('[role="dialog"] input[type="date"]','2023-11-15');
    await js("Array.from(document.querySelectorAll('[role=dialog] button')).find(b=>b.innerText.includes('Apply')).click()");
    await type(activityInput,'  nOtE 1049 ');
    await until(has('Product 1049') + ' && !' + has('Product 1048'));
    const subset = await download('Export CSV',/^inventory_activities_.*\.csv$/);
    assert.equal(subset.split('\r\n').length,2);
    assert.ok(subset.includes('"SKU-1049"'));
    await type(activityInput,'  REF-777 ');
    await until(has('Product 777'));
    await network(true);
    await type(activityInput,'SKU-1049');
    await until(has('Product 1049'));
    await network(false);
    await wait(800);
    await visit('/products','SKU-1049');
    await js(find('button[aria-label="Next page"]')+'.click()');
    await until(has('SKU-1037'));
    await type(productInput,'  cable [a]+ ');
    await until(has('2 products'));
    await type(productInput,'No record');
    await until(has('No matching products'));
    await type(productInput,'');
    await until(has('SKU-1049'));
    await network(true);
    await type(productInput,special.slice(-3));
    await until(has('2 products'));
    await network(false);
    await wait(1000);
    await visit('/inventory','SKU-1049');
    await network(true);
    await type(productInput,'  sku-777 ');
    await until(has('1 of 1050'));
    await network(false);
    await wait(1000);
    await visit('/categories','Cable Tools');
    await network(true);
    await js(find('#workspace-search-trigger')+'.click()');
    await type(modalInput,'Cable Tools');
    await until(has('Connect to search the workspace'));
    await network(false);
    await wait(1000);
    await visit('/dashboard','Dashboard');
    const trigger = find('#workspace-search-trigger');
    await until(trigger);
    await js(trigger+'.focus()');
    await key('k',2);
    await until(find(modalInput)+' === document.activeElement');
    await type(modalInput,'Slow response');
    await wait(420);
    await type(modalInput,'SKU-1049');
    await until(find(results)+"?.innerText.includes('Product 1049')");
    await wait(1050);
    assert.ok(await js(find(results)+"?.innerText.includes('Product 1049')"));
    await type(modalInput,'Foreign marker');
    await until(has('No results found'));
    await key('Escape');
    await until(trigger+' === document.activeElement');
    await key('k',4);
    await type(modalInput,'Archived marker');
    await until(has('No results found'));
    const calls = queries.length;
    for (const value of ['Pro','Product 9',' sku-1049 ']) await type(modalInput,value);
    await until(find(results)+"?.innerText.includes('Product 1049')");
    assert.equal(queries.length, calls+1);
    await key('ArrowDown');
    await until(find(results)+' === document.activeElement');
    await key('Enter');

    await until("location.pathname === '/products' && "+has('SKU-1049')+" && !"+has('SKU-1048'));
    console.log('Page search, shortcuts, focus, debounce and product selection passed');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,mobile:true,deviceScaleFactor:1});
    await visit('/search?q=Cable%20Tools','Search workspace');
    await until(find(results)+"?.innerText.includes('Cable Tools')");
    await js("document.documentElement.dataset.theme='dark'");
    assert.ok(await js('document.documentElement.scrollWidth<=innerWidth'));
    await js(find(results)+'.click()');
    await until("location.pathname==='/products' && document.querySelector('select[aria-label=\"Filter by category\"]')?.value === '"+category+"'");
    await type(productInput,'SKU-1049');
    await until(has('1 product'));
    await js(trigger+'.click()');
    await type(modalInput,'Fixture Admin');
    await until(find(results)+"?.innerText.includes('admin@example.invalid')");
    user.role='staff';
    await Membership.collection.updateOne({_id:membershipId},{$set:{role:'staff'}});
    await visit('/settings/backup','Export current snapshot');
    checkFile(await download('Export current',local),false);
    await js(trigger+'.click()');
    await type(modalInput,'Fixture Admin');
    await until(has('No results found'));
    await key('Escape');
    user.permissions=['view_inventory'];
    await Membership.collection.updateOne({_id:membershipId},{$set:{permissions:user.permissions}});
    await visit('/settings/backup','Your administrator must enable');
    assert.ok(await js("Array.from(document.querySelectorAll('button')).filter(b=>/Export current|Download daily/.test(b.innerText)).every(b=>b.disabled)"));
    assert.equal((await fetch(base+'/api/dashboard?export=1')).status,403);
    const page = await (await fetch(base+'/api/products?search='+encodeURIComponent(' [A]+ ')+'&limit=1&page=2')).json();
    assert.equal(page.pagination.total,2);
    assert.equal(page.products.length,1);
    assert.ok(!('costPrice' in page.products[0]));
    assert.equal((await fetch(base+'/api/search?q='+'a'.repeat(201))).status,400);
    console.log('Literal product API pagination and query bounds passed');
    const denied = await fetch(base+'/api/search?q=fixture', {headers:{'X-Inventrix-Workspace':'other'}});
    assert.equal(denied.status,409);
    const literal = await (await fetch(base+'/api/search?q='+encodeURIComponent(' [A]+ '))).json();
    assert.equal(literal.results.length,2);
    assert.ok(literal.results.every(result=>!('costPrice' in result)));
    assert.deepEqual(errors,[]);
    console.log('Mobile category navigation, staff redaction and denied export passed');
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    clearTimeout(timeout);
    chrome.kill();
    server.close();
    await app.close();
  }
}
