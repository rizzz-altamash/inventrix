// Isolate the two Next routes and sign in to a disposable organization.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { cpSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { startReplica } from '../database/replica.mjs';
import { startWorker } from '../../scripts/ai-chat-dev.mjs';
import { workspaceKey } from '../../lib/workspace.js';

function workspaceWorker(base, uri) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const backend = spawn(resolve('ai-backend/.venv', process.platform === 'win32' ?
    'Scripts/python.exe' : 'bin/python'), ['-m', 'tests.workspace_server'], {
    cwd: resolve('ai-backend'), windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...base, INVENTRIX_AI_ENABLED: 'true', INVENTRIX_AI_ENVIRONMENT: 'production',
      INVENTRIX_AI_DATA_APPROVED: 'true', GEMINI_API_KEY: 'dummy', MONGODB_READONLY_URI: uri,
      INVENTRIX_AI_STATE_URI: uri.replace(/\/[^/]+\?/, '/isolated_security?'),
      INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }) }
  });
  const ready = Promise.race([
    once(backend.stdout, 'data', { signal: AbortSignal.timeout(90000) }).then(([data]) => {
      const port = Number(data.toString().trim());
      assert.ok(port > 0 && port <= 65535);
      return { ...base, NEXT_PUBLIC_INVENTRIX_AI_MODE: 'workspace', INVENTRIX_AI_ENABLED: 'true',
        INVENTRIX_AI_URL: 'http://127.0.0.1:' + port,
        INVENTRIX_AI_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
    }),
    once(backend, 'exit').then(() => { throw Error('Workspace worker stopped'); })
  ]);
  return { backend, ready };
}

for (const workspace of [false, true]) test('NextAuth through the chat route, workspace=' + workspace, { timeout: 150000 }, async () => {
  const root = mkdtempDisposableSync(resolve('tests/ai/next-fixture-'));
  const children = [];
  const track = child => {
    children.push([child, once(child, 'close')]);
    return child;
  };
  let stop;
  try {
    stop = await startReplica();
    const { db, port, name, client } = mongoose.connection;
    const replica = client.options.replicaSet;
    assert.match(replica, /^inventrix_[a-f0-9]{32}$/);
    const uri = `mongodb://127.0.0.1:${port}/${name}?directConnection=true&replicaSet=${replica}`;
    const email = 'chat@example.invalid', password = randomUUID();
    const { insertedId: userId } = await db.collection('users').insertOne({
      name: 'Chat Fixture', email, password: await bcrypt.hash(password, 6),
      organizationAccount: true, isActive: true, emailVerified: true
    });
    const { insertedId: organizationId } = await db.collection('organizations').insertOne({
      name: 'Sample organization', status: 'active'
    });
    await db.collection('memberships').insertOne({
      userId, organizationId, role: 'staff', status: 'approved', permissions: ['view_inventory']
    });
    await db.collection('products').insertOne({
      organizationId, sku: 'ABC', name: 'Sample', status: 'active', currentStock: 12, minimumStock: 4
    });
    for (const entry of ['app/api/auth/[...nextauth]', 'app/api/ai/chat', 'models', 'lib',
      'jsconfig.json', 'package.json']) {
      cpSync(entry, resolve(root.path, entry), { recursive: true });
    }
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      /^(path|systemroot|windir|temp|tmp|userprofile|home|localappdata|appdata|comspec|pathext)$/i.test(key)));
    const { backend, ready } = workspace ? workspaceWorker(base, uri) : startWorker('inventory', { ...base, MONGODB_READONLY_URI: uri });
    track(backend);
    const env = await ready;
    assert.equal(env.MONGODB_READONLY_URI, undefined);
    // Forked Next.js workers would inherit a node -e script via execArgv.
    writeFileSync(resolve(root.path, 'server.cjs'), `
      const server = require('node:http').createServer();
      server.listen(0, '127.0.0.1', async () => {
        const port = server.address().port;
        process.env.NEXTAUTH_URL = 'http://127.0.0.1:' + port;
        const app = require('next')({ dev: true, hostname: '127.0.0.1', port });
        await app.prepare();
        server.on('request', app.getRequestHandler());
        process.send(port);
      });
    `);
    const web = track(spawn(process.execPath, ['server.cjs'], {
      cwd: root.path, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
      env: { ...env, MONGODB_URI: uri, NEXTAUTH_SECRET: randomUUID(), NODE_ENV: 'development',
        NEXT_TELEMETRY_DISABLED: '1', ORGANIZATION_ONBOARDING_ENABLED: 'true' }
    }));
    const [webPort] = await Promise.race([once(web, 'message', { signal: AbortSignal.timeout(90000) }),
      once(web, 'exit').then(() => { throw Error('Fixture Next server stopped'); })]);
    assert.ok(Number.isInteger(webPort));
    const origin = 'http://127.0.0.1:' + webPort;
    const cookies = new Map();
    async function request(path, options = {}) {
      const cookie = [...cookies].map(([k, v]) => k + '=' + v).join('; ');
      const res = await fetch(origin + path, { ...options, redirect: 'manual', signal: AbortSignal.timeout(45000),
        headers: { cookie, origin, ...options.headers } });
      for (const line of res.headers.getSetCookie()) {
        const [key, value] = line.split(';')[0].split('=');
        cookies.set(key, value);
      }
      return res;
    }
    const { csrfToken } = await (await request('/api/auth/csrf')).json();
    assert.ok(csrfToken);
    const login = await request('/api/auth/callback/credentials', {
      method: 'POST', body: new URLSearchParams({ csrfToken, email, password, json: 'true' })
    });
    assert.equal(login.status, 200);
    const { user } = await (await request('/api/auth/session')).json();
    assert.equal(user?.role, 'staff');
    const ask = question => request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Inventrix-Workspace': workspaceKey(user) },
      body: JSON.stringify({ question })
    });
    const stock = await ask('Stock for SKU ABC');
    assert.equal(stock.status, 200);
    assert.equal((await stock.json()).products[0].currentStock, 12);
    if (workspace) {
      assert.equal((await (await ask('SKU ABC delivery time?')).json()).status, 'denied');
      assert.equal((await (await ask('Delete SKU ABC')).json()).status, 'denied');
      assert.ok(await client.db('isolated_security').collection('ai_security').countDocuments() >= 3);
    } else {
      assert.equal((await ask('Show inventory summary')).status, 403);
    }
    await db.collection('memberships').updateOne({ userId }, { $set: { status: 'suspended' } });
    assert.ok([401, 403, 409].includes((await ask('Stock for SKU ABC')).status));
  } finally {
    for (const [child, closed] of children.reverse()) {
      if (child.exitCode === null) child.kill();
      await closed;
    }
    if (stop) await stop();
    root.remove();
  }
});
