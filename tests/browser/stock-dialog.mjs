// Run after next build in a disposable copy without application environment files.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempDisposableSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import next from 'next';
import { startReplica } from '../database/replica.mjs';

async function chromium(t) {
  const profile = mkdtempDisposableSync(join(tmpdir(), 'inventrix-dialog-'));
  const child = spawn(process.env.INVENTRIX_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    ['--headless=new', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0',
      '--user-data-dir=' + profile.path, 'about:blank'], { windowsHide: true });
  const closed = once(child, 'close');
  let socket;
  t.after(async () => {
    socket?.close();
    child.kill();
    await closed;
    profile.remove();
  });
  const port = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.stderr.on('data', data => {
      const match = data.toString().match(/127\.0\.0\.1:(\d+)/);
      if (match) resolve(match[1]);
    });
  });
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await once(socket, 'open');
  let id = 0;
  // Each step waits for its own evaluation before issuing the next command.
  return async expression => {
    const message = new Promise(resolve => {
      socket.onmessage = event => {
        const response = JSON.parse(event.data);
        if (response.id === id) resolve(response);
      };
    });
    socket.send(JSON.stringify({ id: ++id, method: 'Runtime.evaluate',
      params: { expression, awaitPromise: true, returnByValue: true } }));
    const response = await message;
    if (response.error || response.result.exceptionDetails) throw Error('Browser evaluation failed');
    return response.result.result.value;
  };
}

test('stock dialog requires fresh review after a concurrent balance change', { timeout: 150000 }, async t => {
  const stop = await startReplica();
  const { db, port, client } = mongoose.connection;
  const server = createServer();
  let app;
  t.after(async () => {
    server.close();
    server.closeAllConnections();
    await app?.close();
    await stop();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  process.env.NEXTAUTH_URL = origin;
  process.env.NEXTAUTH_SECRET = randomUUID();
  process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:' + port + '/' + db.databaseName +
    '?directConnection=true&replicaSet=' + client.options.replicaSet;
  const { insertedId: organizationId } = await db.collection('organizations').insertOne({
    name: 'Dialog fixture', currency: 'INR', status: 'active', publicDemo: true
  });
  const { insertedId: productId } = await db.collection('products').insertOne({
    organizationId, name: 'Scanner', sku: 'SCAN', currentStock: 4, minimumStock: 1, maximumStock: 100,
    status: 'active', price: 10, costPrice: 5, createdAt: new Date()
  });
  app = next({ dev: false, dir: process.cwd() });
  await app.prepare();
  const handle = app.getRequestHandler();
  let pauseReplay = false, pauseSnapshot = false;
  server.on('request', (req, res) => {
    if ((pauseReplay && req.url === '/api/inventory/movement' && req.headers['idempotency-key']) ||
        (pauseSnapshot && req.url === '/api/inventory/snapshot')) return res.writeHead(503).end();
    return handle(req, res);
  });

  const js = await chromium(t);
  async function until(condition) {
    for (let i = 0; i < 200; i++) {
      if (await js('Boolean(' + condition + ')').catch(() => false)) return;
      await wait(100);
    }
    assert.fail('Timed out waiting for ' + condition);
  }
  async function login(role) {
    const email = role + '@example.invalid', password = randomUUID();
    const { insertedId: userId } = await db.collection('users').insertOne({
      name: role, email, password: await bcrypt.hash(password, 4), isActive: true,
      organizationAccount: true, emailVerified: true
    });
    await db.collection('memberships').insertOne({ organizationId, userId, role, status: 'approved',
      permissions: role === 'admin' ? [] : ['view_inventory', 'manage_inventory'] });
    const jar = new Map();
    async function request(path, body) {
      const headers = { origin, cookie: Array.from(jar, ([k, v]) => k + '=' + v).join('; ') };
      if (typeof body === 'string') headers['Content-Type'] = 'application/json';
      const response = await fetch(origin + path, { headers, method: body ? 'POST' : 'GET', body });
      for (const line of response.headers.getSetCookie()) {
        const [key, value] = line.split(';')[0].split('=');
        jar.set(key, value);
      }
      assert.equal(response.status, 200, path);
      return response.json();
    }
    if (role === 'admin') {
      await js(`location.href = '${origin}/auth/signin'; true`);
      await until("location.pathname === '/auth/signin' && document.readyState === 'complete'");
      const signedIn = await js(`(async () => {
        const { csrfToken } = await (await fetch('/api/auth/csrf')).json();
        await fetch('/api/auth/callback/credentials', { method: 'POST',
          body: new URLSearchParams({ csrfToken, ...${JSON.stringify({ email, password })}, json: 'true' }) });
        return (await (await fetch('/api/auth/session')).json()).user?.role;
      })()`);
      assert.equal(signedIn, role);
    } else {
      const { csrfToken } = await request('/api/auth/csrf');
      await request('/api/auth/callback/credentials', new URLSearchParams({ csrfToken, email, password, json: 'true' }));
      assert.equal((await request('/api/auth/session')).user.role, role);
    }
    return request;
  }

  await login('admin');
  const staff = await login('staff');
  const receive = async quantity => (await staff('/api/inventory/movement',
    JSON.stringify({ productId, type: 'in', reason: 'purchase', quantity }))).newStock;
  const button = `document.querySelector('[aria-label="Update stock for Scanner"]')`;
  const dialog = "document.querySelector('[role=dialog]')";
  const synced = `document.querySelector('[aria-label="Inventory sync: Synced"]')`;
  const refresh = () => js("document.dispatchEvent(new Event('visibilitychange'))");
  const submit = () => js(dialog + ".querySelector('button[type=submit]').click()");
  async function draft(balance, quantity) {
    await js(button + '.click()');
    await until(dialog + "?.querySelector('input[type=number]')");
    assert.equal(await js(dialog + ".querySelector('strong').textContent"), String(balance));
    assert.equal(await js(dialog + ".querySelector('input[type=number]').value"), '');
    await js(`(() => {
      const modal = ${dialog};
      const input = modal.querySelector('input[type=number]');
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '${quantity}');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      const reason = modal.querySelector('select');
      reason.value = 'purchase';
      reason.dispatchEvent(new Event('change', { bubbles: true }));
    })()`);
    await until(dialog + ".querySelector('output').textContent === '" + (balance + quantity) + "'");
  }

  await js("location.href = '/inventory'; true");
  await until(button + ' && ' + synced);
  pauseReplay = true;
  await draft(4, 2);
  await submit();
  await until("document.body.innerText.includes('Refresh failed') && !" + dialog);
  await draft(6, 1);
  assert.equal(await receive(5), 9);

  // Let the queued receipt through but interrupt the following full refresh.
  pauseSnapshot = true;
  pauseReplay = false;
  await refresh();
  await until(button + ".disabled && document.body.innerText.includes('Refresh required')");
  assert.equal(await js('!!' + dialog), false);
  pauseSnapshot = false;
  await refresh();
  await until(synced + ' && !' + button + '.disabled');
  assert.equal(await js('!!' + dialog), false, 'Recovery reopened the stale draft');
  await draft(11, 1);
  await submit();
  await until(synced + ' && !' + dialog + ' && ' + button + ".closest('tr').cells[1].innerText.startsWith('12')");
  assert.equal((await db.collection('products').findOne({ _id: productId })).currentStock, 12);
  assert.equal(await db.collection('movementreceipts').countDocuments(), 2);

  // A normal background refresh must also invalidate an open preview.
  await draft(12, 2);
  assert.equal(await receive(3), 15);
  await refresh();
  await until(button + ".closest('tr').cells[1].innerText.startsWith('15')");
  assert.equal(await js('!!' + dialog), false, 'Changed stock kept the old preview');
  await draft(15, 2);
});
