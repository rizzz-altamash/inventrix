import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { startReplica } from '../database/replica.mjs';
import { handleChat, issueToolGrant } from '../../lib/aiGateway.js';
import { workspaceKey } from '../../lib/workspace.js';
import Product from '../../models/Product.js';
import Movement from '../../models/InventoryMovement.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import User from '../../models/User.js';

const id = () => new mongoose.Types.ObjectId();

const mode = process.env.INVENTRIX_TEST_AGENT;
if (mode === '1') throw Error('Choose gemini-fixture or gemini-live explicitly.');
const gemini = ['gemini-live', 'gemini-fixture'].includes(mode);
const agent = gemini;
test(agent ? 'agent joins signed reads and PDF evidence (' + mode + ')' :
  'signed operations use the owned disposable replica only', { timeout: gemini ? 600000 : agent ? 180000 : 60000 }, async t => {
  const stop = await startReplica();
  t.after(stop);
  const fixtureId = n => new mongoose.Types.ObjectId(n.toString(16).padStart(24, '0'));
  const organizationId = agent ? fixtureId(1) : id(), other = id(), userId = id(), membershipId = id();
  const productId = agent ? fixtureId(201) : id();
  await User.collection.insertOne({ _id: userId, organizationAccount: true, emailVerified: true, isActive: true });
  await Organization.collection.insertOne({ _id: organizationId, status: 'active' });
  await Membership.collection.insertOne({
    _id: membershipId, organizationId, userId, status: 'approved', role: 'admin', permissions: []
  });
  const base = {
    organizationId, status: 'active', minimumStock: 8, maximumStock: 100,
    price: 25, costPrice: 12, supplier: { contactEmail: 'private@example.invalid' }
  };
  await Product.collection.insertMany([
    ...(agent ? [
      { ...base, _id: productId, name: 'Alpha', sku: 'A', currentStock: 5, minimumStock: 10 },
      { ...base, _id: fixtureId(202), name: 'Beta', sku: 'B', currentStock: 8 },
      { ...base, _id: fixtureId(203), name: 'Gamma', sku: 'C', currentStock: 4, minimumStock: 12 }
    ] : [
      { ...base, _id: productId, name: 'Alpha', sku: 'A', currentStock: 8, brand: 'Example' },
      { ...base, name: 'Beta', sku: 'B', currentStock: 0 },
      { ...base, name: 'Gamma', sku: 'C', currentStock: 11 },
    ]),
    { ...base, name: 'Archived', sku: 'ARCHIVED', currentStock: 0, status: 'archived' },
    { ...base, name: 'Retired', sku: 'D', currentStock: 0, status: 'inactive' },
    { ...base, organizationId: other, name: 'Foreign', sku: 'A', currentStock: 99 },
    { ...base, organizationId: other, name: 'Foreign', sku: 'F', currentStock: 1 },
    { ...base, organizationId: [organizationId, other], name: 'Mixed', sku: 'M', currentStock: 1 },
    { ...base, status: ['active'], name: 'Malformed', sku: 'N', currentStock: 1 },
    { sku: 'LEGACY', status: 'active', currentStock: 0, minimumStock: 8 }
  ]);
  const movement = {
    organizationId, productId, timestamp: new Date(Date.now() - 60000),
    type: 'out', quantity: 3, previousStock: 11, newStock: 8,
    cost: { totalCost: 36 }, notes: 'private', userId
  };
  await Movement.collection.insertMany([
    movement, { ...movement, _id: id(), organizationId: other, quantity: 90 },
    { ...movement, _id: id(), timestamp: new Date(Date.now() - 9 * 86400000) },
    { ...movement, _id: id(), productId: id() }
  ]);

  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const user = {
    id: String(userId), organizationAccount: true, organizationId: String(organizationId),
    selectionId: 'fixture', membershipId: String(membershipId), role: 'admin', permissions: []
  };
  const origin = 'https://fixture.invalid';
  const request = new Request(origin, { headers: { origin, 'X-Inventrix-Workspace': workspaceKey(user) } });
  const config = {
    origin, session: async () => ({ user }), limit: async () => true,
    signingKey: privateKey.export({ type: 'pkcs8', format: 'pem' })
  };
  const cwd = fileURLToPath(new URL('../../ai-backend/', import.meta.url));
  const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
  const env = { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT };
  if (mode === 'gemini-live') {
    for (const key of ['GEMINI_API_KEY', 'QDRANT_URL', 'QDRANT_READ_API_KEY']) {
      if (!process.env[key]) throw Error('Missing ' + key);
      env[key] = process.env[key];
    }
  }
  const entry = gemini ? ['evaluation.gemini_replica', mode] :
    ['tests.inventory_replica'];
  const child = spawn(cwd + python, ['-m', ...entry], {
    cwd, windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'],
    env
  });
  t.after(() => { if (child.exitCode === null) child.kill(); });
  const closed = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  const send = value => child.stdin.write(JSON.stringify(value) + '\n');
  send({
    port: mongoose.connection.port, replica: mongoose.connection.client.options.replicaSet,
    publicKey: publicKey.export({ type: 'spki', format: 'pem' })
  });
  let count = 0;
  for await (const line of createInterface({ input: child.stdout })) {
    const call = JSON.parse(line);
    if (call.tool === 'match_document_stock') {
      const tenant = id(), membership = id();
      await Organization.collection.insertOne({ _id: tenant, status: 'active' });
      await Membership.collection.insertOne({ _id: membership, organizationId: tenant, userId,
        status: 'approved', role: 'staff', permissions: ['view_inventory'] });
      const local = { ...base, organizationId: tenant };
      await Product.collection.insertMany([
        ...Array.from({ length: 1500 }, (_, i) => ({ ...local, sku: 'AA-' + i, name: 'Other ' + i, currentStock: 1 })),
        { ...local, sku: 'BAD-1', name: 'Invalid', currentStock: -1 },
        { ...local, sku: 'SKU-100', name: 'Blue Pen', currentStock: 7 },
        { ...local, sku: 'EMPTY-2', name: 'Black Pen', currentStock: 0 },
        { ...local, sku: 'OLD-1', name: 'Archived Pen', currentStock: 15, status: 'archived' },
        { ...base, organizationId: other, sku: 'SKU-100', name: 'Blue Pen', currentStock: 999 },
        { ...base, organizationId: other, sku: 'ONLY-7', name: 'Foreign Only', currentStock: 60 },
        { ...local, organizationId: [tenant, other], sku: 'MIX-1', name: 'Mixed', currentStock: 57 }
      ]);
      const staff = { ...user, organizationId: String(tenant), membershipId: String(membership),
        role: 'staff', permissions: ['view_inventory'] };
      let token;
      await handleChat(new Request(origin + '/api/ai/chat', {
        method: 'POST', headers: { origin, 'Content-Type': 'application/json',
          'X-Inventrix-Workspace': workspaceKey(staff) },
        body: JSON.stringify({ documents: ['1'.repeat(32)], question: 'Are PDF items in stock?' })
      }), { ...config, enabled: true, mode: 'workspace', service: 'http://127.0.0.1:8000',
        session: async () => ({ user: staff }), send: async (url, options) => {
          assert.equal(url.pathname, '/v1/documents');
          token = JSON.parse(options.body).grant;
          return new Response(null, { status: 503 });
        } });
      assert.ok(token);
      send(token);
      count++;
      continue;
    }
    const grant = await issueToolGrant(request, config, call);
    assert.ok(grant.token, 'Expected authorized fixture');
    send(grant.token);
    count++;
  }
  assert.equal(await closed, 0);
  assert.equal(count, agent ? 2 : 11);
  if (!agent) {
    const { port, name, client } = mongoose.connection;
    const replica = client.options.replicaSet;
    assert.match(replica, /^inventrix_[a-f0-9]{32}$/);
    const worker = spawn(cwd + python, ['-m', 'uvicorn', 'app.chat:create_chat', '--factory',
      '--host', '127.0.0.1', '--port', '0', '--no-access-log'], {
      cwd, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
      env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT,
        INVENTRIX_AI_ENVIRONMENT: 'test', INVENTRIX_AI_CHAT_MODE: 'inventory',
        INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
        MONGODB_READONLY_URI: `mongodb://127.0.0.1:${port}/${name}?directConnection=true&replicaSet=${replica}` }
    });
    const closedWorker = new Promise(resolve => worker.once('close', resolve));
    try {
      const service = await new Promise((done, fail) => {
        const lines = createInterface({ input: worker.stderr });
        lines.on('line', line => {
          const endpoint = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
          if (endpoint) done(endpoint);
        });
        worker.once('error', fail);
        lines.once('close', () => fail(new Error('Inventory chat worker stopped')));
      });
      async function ask(question) {
        const response = await handleChat(new Request(origin + '/api/ai/chat', {
          method: 'POST', headers: { origin, 'Content-Type': 'application/json',
            'X-Inventrix-Workspace': workspaceKey(user) }, body: JSON.stringify({ question })
        }), { ...config, enabled: true, mode: 'inventory', production: false, service, send: fetch });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'private, no-store');
        return response.json();
      }
      const stock = await ask('Stock for SKU A');
      assert.equal(stock.products[0].currentStock, 8);
      assert.equal(stock.products.length, 1);
      assert.doesNotMatch(JSON.stringify(stock), /private|costPrice|Foreign/);
      assert.equal((await ask('Stock for SKU F')).status, 'not_found');
      assert.deepEqual((await ask('List low stock products')).products.map(p => p.sku), ['A', 'B']);
      assert.match((await ask('Show inventory summary')).text, /19 units across 3 active products/);
    } finally {
      worker.kill();
      await closedWorker;
    }
  }
});
