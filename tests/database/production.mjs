// Run only in an isolated production build with no application environment files.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import next from 'next';
import { startReplica } from './replica.mjs';

const stop = await startReplica();
const server = createServer();
let app;
try {
  const { db, port, client } = mongoose.connection;
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  process.env.NEXTAUTH_URL = origin;
  process.env.NEXTAUTH_SECRET = randomUUID();
  process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';
  process.env.MONGODB_URI = 'mongodb://127.0.0.1:' + port + '/' + db.databaseName + '?directConnection=true&replicaSet=' + client.options.replicaSet;
  const email = 'fixture@example.invalid';
  const password = randomUUID().slice(0, 9);
  const { insertedId: userId } = await db.collection('users').insertOne({
    email, name: 'Fixture', password: await bcrypt.hash(password, 4),
    organizationAccount: true, isActive: true, emailVerified: true
  });
  const { insertedId: organizationId } = await db.collection('organizations').insertOne({
    name: 'Fixture', status: 'active', currency: 'INR', publicDemo: true
  });
  await db.collection('memberships').insertOne({ userId, organizationId, role: 'admin', permissions: [], status: 'approved' });
  app = next({ dir: process.cwd(), dev: false });
  await app.prepare();
  server.on('request', app.getRequestHandler());
  const cookies = new Map();
  async function request(path, options = {}) {
    const cookie = Array.from(cookies, ([k, v]) => k + '=' + v).join('; ');
    const response = await fetch(origin + path, { ...options, redirect: 'manual',
      signal: AbortSignal.timeout(20000), headers: { cookie, origin } });
    for (const line of response.headers.getSetCookie()) {
      const [key, value] = line.split(';')[0].split('=');
      cookies.set(key, value);
    }
    if (response.status === 401) {
      const { url } = await response.json();
      const reason = new URL(url, origin).searchParams.get('error') || '';
      const label = ['Invalid email or password', 'Email verification required', 'Onboarding unavailable',
        'Email and password are required'].find(value => reason === value);
      console.error(label || (reason.includes('openUri') ? 'Fixture client already open' : 'Unexpected credentials failure'));
    }
    assert.equal(response.status, 200, path);
    return response;
  }
  const { csrfToken } = await (await request('/api/auth/csrf')).json();
  await request('/api/auth/callback/credentials', { method: 'POST',
    body: new URLSearchParams({ csrfToken, email, password, json: 'true' }) });
  const { user } = await (await request('/api/auth/session')).json();
  assert.equal(user?.organizationId, String(organizationId));
  const inventory = await request('/api/inventory/movement');
  assert.match(inventory.headers.get('cache-control'), /no-store/);
  assert.equal((await inventory.json()).pagination.total, 0);
  console.log('Production credentials, legacy password, workspace and private inventory passed.');
} catch (error) {
  console.error(error.name, error.message);
  process.exitCode = 1;
} finally {
  server.close();
  server.closeAllConnections();
  await app?.close();
  await stop();
}
process.exit(process.exitCode || 0);
