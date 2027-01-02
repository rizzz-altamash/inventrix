import { test } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import nodemailer from 'nodemailer';
import { startReplica } from './replica.mjs';
import { provisionInventoryIndexes } from '../../scripts/provision-inventory-indexes.mjs';
import { reviewInventoryIndexes } from '../../scripts/inventory-index-review.mjs';
import User from '../../models/User.js';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import Movement from '../../models/InventoryMovement.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';
import { handleRegistration } from '../../lib/registration.js';
import { membershipSession, startSelection } from '../../lib/membershipSession.js';

process.env.NEXTAUTH_URL = 'https://fixture.invalid';
process.env.NEXTAUTH_SECRET = randomUUID();
process.env.ORGANIZATION_ONBOARDING_ENABLED = 'true';

// Resolve the Next.js aliases in Node. Replace only the HTTP session boundary
// and eager auth bootstrap. All model reads, writes and aggregations use MongoDB.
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
const { loadInventory } = await import('../../lib/workspace.js');
const snapshot = () => loadInventory(() => get('inventory/snapshot'), new AbortController().signal);
const routes = {};
for (const name of ['products', 'products/[id]', 'categories', 'categories/[id]', 'inventory/movement', 'inventory/offline-key', 'inventory/snapshot', 'reports',
  'dashboard', 'search', 'organizations/team', 'organizations/join-code/rotate', 'organizations/switch', 'organizations/join']) {
  routes[name] = await import('../../app/api/' + name + '/route.js');
}
hooks.deregister();

const request = (body, query = '') => new Request('https://fixture.invalid/' + query, body ? {
  method: 'POST', headers: { origin: process.env.NEXTAUTH_URL, 'content-type': 'application/json' },
  body: JSON.stringify(body)
} : {});
const call = (action, body) => handleRegistration(action, request(body), async () => {});
const post = (path, body) => routes[path].POST(request(body));
const get = (path, query) => routes[path].GET(request(null, query));
const as = (account, selection) => {
  globalThis.readFixtureSession = async () => ({ user: await membershipSession(account, selection) });
};
const mails = [];
const password = randomUUID();
async function register(name, joinCode) {
  const email = name + '@example.invalid';
  const intent = joinCode ? { mode: 'join_organization', joinCode } :
    { mode: 'create_organization', organizationName: name, businessEmail: email };
  assert.equal((await call('register', { name, email, password, ...intent })).status, 202);
  const token = mails.find(m => m.to.address === email).html.match(/#token=([0-9a-f]{64})/)[1];
  return { token, email };
}
async function verify({ token, email }) {
  const response = await call('verify', { token, password });
  assert.equal(response.status, 200);
  const account = await User.findOne({ email }).lean();
  assert.equal(account.emailVerified, true);
  return { account, ...await response.json() };
}

test('isolated MongoDB replica set', { timeout: 150000 }, async t => {
  const stop = await startReplica();
  t.after(stop);
  let onSend;
  t.mock.method(nodemailer, 'createTransport', () => ({ async sendMail(mail) {
    await onSend?.(mail);
    mails.push(mail);
    return { accepted: [mail.to.address] };
  } }));
  const db = mongoose.connection.db;
  for (const model of Object.values(mongoose.models)) {
    await model.createCollection();
    if (![Product, Category].includes(model)) await model.createIndexes();
  }

  await t.test('provisioning previews, builds missing indexes once and rejects collisions', async () => {
    const target = mongoose.connection.getClient().db('provision_fixture');
    assert.equal((await provisionInventoryIndexes(target)).ready, false);
    assert.deepEqual(await target.listCollections().toArray(), []);
    assert.equal((await provisionInventoryIndexes(target, true)).ready, true);
    assert.equal((await provisionInventoryIndexes(target, true)).ready, true);
    for (const [collection, field] of [['products', 'sku'], ['categories', 'name']]) {
      const organizationId = new mongoose.Types.ObjectId();
      const insert = (value, org = organizationId) => target.collection(collection).insertOne({ organizationId: org, [field]: value });
      const results = await Promise.allSettled([insert('KEY'), insert(field === 'name' ? 'key' : 'KEY')]);
      assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
      assert.equal(results.find(r => r.status === 'rejected').reason.code, 11000);
      await insert('KEY', new mongoose.Types.ObjectId());
    }
  });

  await t.test('duplicate data blocks both builds and preserves records', async () => {
    const target = mongoose.connection.getClient().db('blocked_fixture');
    const organizationId = new mongoose.Types.ObjectId();
    await target.collection('categories').insertMany(['Alpha', 'alpha'].map(name => ({ name, organizationId })));
    const result = await provisionInventoryIndexes(target, true);
    assert.equal(result.blocked, true);
    assert.equal(result.report.categories.scopedDuplicates, 1);
    assert.equal(await target.collection('categories').countDocuments(), 2);
    assert.equal((await target.listCollections({ name: 'products' }).toArray()).length, 0);
  });

  await t.test('legacy global indexes block reuse until scoped replacements are built', async () => {
    for (const [model, field] of [[Product, 'sku'], [Category, 'name']]) {
      const key = { [field]: 1 };
      const name = 'fixture_global_' + field;
      await model.collection.createIndex(key, { unique: true, name });
      await model.collection.insertOne({ [field]: 'LEGACY', status: 'active' });
      await model.createIndexes();
      const summary = (await reviewInventoryIndexes(db))[model.collection.name];
      assert.deepEqual(summary.globalUnique, [name]);
      assert.equal(summary.scopedUnique, true);
      assert.equal(summary.legacyRows, 1);
      const item = { [field]: 'LEGACY', organizationId: new mongoose.Types.ObjectId() };
      await assert.rejects(model.collection.insertOne(item), { code: 11000 });
      // All index operations in this file target only this process's disposable replica.
      await model.collection.dropIndex(name);
      await model.collection.createIndex(key, { unique: true, name });
      await model.collection.dropIndex(name);
      await model.collection.insertOne(item);
      await assert.rejects(model.collection.insertOne({ [field]: 'LEGACY' }), { code: 11000 });
      await assert.rejects(model.collection.createIndex(key, { unique: true, name }), { code: 11000 });
    }
    for (const summary of Object.values(await reviewInventoryIndexes(db))) {
      assert.deepEqual(summary.globalUnique, []);
      assert.equal(summary.scopedDuplicates, 0);
      assert.equal(summary.globalDuplicates, 1);
    }
  });

  await t.test('preflight flags malformed ownership, conflicting indexes and duplicate groups', async () => {
    const scratch = db.client.db('inventrix_preflight_fixture');
    const categories = scratch.collection('categories');
    await categories.insertMany([{ name: 'Tea' }, { name: 'tea' }, { name: ' ', organizationId: null }]);
    await categories.createIndex({ organizationId: 1, name: 1 }, { unique: true });
    await scratch.collection('products').insertMany([
      { sku: 'ONE' }, { sku: 'ONE' }, { sku: 'invalid', organizationId: 'untyped' }
    ]);
    const report = await reviewInventoryIndexes(scratch);
    assert.equal(report.categories.scopedUnique, false);
    assert.equal(report.categories.conflictingDefinitions.length, 1);
    for (const collection of Object.values(report)) {
      assert.equal(collection.invalidOwnership, 1);
      assert.equal(collection.invalidKeys, 1);
      assert.equal(collection.scopedDuplicates, 1);
    }
  });

  await t.test('identity, membership, selection, rate limit and movement indexes exist', async () => {
    const indexes = async model => model.collection.indexes();
    for (const [model, key] of [[User, { email: 1 }], [Membership, { organizationId: 1, userId: 1 }],
      [Organization, { joinCodeHash: 1 }], [Organization, { slug: 1 }]]) {
      assert.ok((await indexes(model)).some(i => i.unique && JSON.stringify(i.key) === JSON.stringify(key)));
    }
    for (const model of [mongoose.models.OrganizationSelection, mongoose.models.AuthBucket]) {
      assert.ok((await indexes(model)).some(i => i.key.expiresAt === 1 && i.expireAfterSeconds === 0));
    }
    assert.ok((await indexes(Movement)).some(i => i.key.organizationId === 1 && i.key.timestamp === -1));
  });

  const first = await register('north');
  const a = await verify(first);
  const b = await verify(await register('south'));
  const selectA = await startSelection(a.account);
  const selectB = await startSelection(b.account);
  const product = (category, name) => ({
    category, sku: 'shared-01', name, price: 10, costPrice: 4, minimumStock: 0, currentStock: 10
  });
  async function seed(owner, selection, label) {
    as(owner.account, selection);
    const category = await post('categories', { name: label === 'North' ? 'Tea' : 'tea' });
    assert.equal(category.status, 201);
    const categoryId = (await category.json())._id;
    const created = await post('products', product(categoryId, label));
    assert.equal(created.status, 201);
    return { categoryId, productId: (await created.json())._id };
  }
  const north = await seed(a, selectA, 'North');
  const south = await seed(b, selectB, 'South');
  as(a.account, selectA);

  const unlock = async (expected, origin = process.env.NEXTAUTH_URL) => {
    const { workspaceKey } = await import('../../lib/workspace.js');
    const req = request({});
    req.headers.set('X-Inventrix-Workspace', expected ?? workspaceKey((await globalThis.readFixtureSession()).user));
    req.headers.set('Origin', origin);
    return routes['inventory/offline-key'].POST(req);
  };
  await t.test('offline keys are private, stable across logins and isolated by workspace', async () => {
    const first = await unlock();
    assert.equal(first.status, 200);
    assert.match(first.headers.get('cache-control'), /no-store/);
    const keys = await first.json();
    assert.equal(Buffer.from(keys.cache, 'base64').length, 32);
    assert.notEqual(keys.cache, keys.queue);
    as(a.account, await startSelection(a.account));
    assert.deepEqual(await (await unlock()).json(), keys);
    assert.equal((await unlock('stale')).status, 409);
    assert.equal((await unlock(undefined, 'https://other.invalid')).status, 403);
    as(b.account, selectB);
    const other = await (await unlock()).json();
    assert.notEqual(other.queue, keys.queue);
    assert.notEqual(other.cache, keys.cache);
    as(a.account, selectA);
  });

  await t.test('exact category survives the candidate limit with an accurate total', async () => {
    const rows = ['A Bright Red', 'A Bright Blue', 'Bright'].map(name => ({
      _id: new mongoose.Types.ObjectId(), organizationId: new mongoose.Types.ObjectId(a.organizationId), name, isActive: true
    }));
    await Category.collection.insertMany(rows);
    try {
      const result = await (await get('search', '?q=bRiGhT&limit=1')).json();
      assert.deepEqual(result.results.map(r => r.title), ['Bright']);
      assert.equal(result.total, 3);
    } finally {
      await Category.collection.deleteMany({ _id: { $in: rows.map(r => r._id) } });
    }
  });

  await t.test('two tenants share a SKU and category name but local duplicates fail', async () => {
    assert.equal((await call('verify', { token: first.token, password })).status, 400);
    await assert.rejects(Category.create({ organizationId: a.organizationId, name: 'TEA' }), { code: 11000 });
    await assert.rejects(Product.create({ ...product(north.categoryId, 'Duplicate'), organizationId: a.organizationId }),
      { code: 11000 });
    assert.equal((await post('products', { ...product(south.categoryId, 'Foreign'), sku: 'OTHER' })).status, 404);
    assert.equal((await routes['products/[id]'].GET(request(), { params: { id: south.productId } })).status, 404);
    assert.equal((await post('inventory/movement', { productId: south.productId, type: 'out', quantity: 1 })).status, 404);
  });

  await t.test('list, search, populated references, dashboard and reports exclude other tenants', async () => {
    const products = await (await get('products')).json();
    assert.equal(products.pagination.total, 1);
    assert.equal(products.products[0].category.name, 'Tea');
    assert.equal((await (await get('search', '?q=South')).json()).results.length, 0);
    const dashboard = await (await get('dashboard')).json();
    assert.equal(dashboard.stats.totalValue, 100);
    assert.equal(dashboard.categoryDistribution[0].name, 'Tea');
    assert.equal((await (await get('reports')).json()).keyMetrics.totalValue, 100);
  });

  await t.test('product pages break ties, reject malformed bounds and rank exact scoped searches', async () => {
    for (const query of ['page=0', 'page=-1', 'page=1.5', 'limit=1001', 'limit=1x', 'limit=',
      'page=1&page=2', 'limit=1&limit=2', 'page=100002&limit=1', 'page=9007199254740993'])
      assert.equal((await get('products', '?' + query)).status, 400, query);
    const createdAt = new Date();
    const rows = Array.from({ length: 15 }, (_, i) => ({
      ...product(new mongoose.Types.ObjectId(north.categoryId), i === 13 ? 'Needle' : 'Needle partial ' + i),
      sku: i === 12 ? 'NEEDLE' : 'TEST-' + i, createdAt, organizationId: new mongoose.Types.ObjectId(a.organizationId),
      status: i === 14 ? 'archived' : 'active'
    }));
    rows.push({ ...rows[12], organizationId: new mongoose.Types.ObjectId(b.organizationId),
      category: new mongoose.Types.ObjectId(south.categoryId) });
    const inserted = await Product.collection.insertMany(rows);
    const ids = Object.values(inserted.insertedIds);
    try {
      const seen = [];
      for (let page = 1; page <= 3; page++) {
        const result = await (await get('products', '?search=Needle&limit=5&page=' + page)).json();
        assert.equal(result.pagination.total, 14);
        seen.push(...result.products.map(item => item._id));
      }
      assert.deepEqual(seen, ids.slice(0, 14).map(String).sort().reverse());
      const archived = await (await get('products', '?search=Needle&status=archived')).json();
      assert.deepEqual(archived.products.map(item => item._id), [String(ids[14])]);
      const exact = await (await get('search', '?q=needle&limit=2')).json();
      assert.deepEqual(exact.results.map(item => item.id), ids.slice(12, 14).map(String));
      assert.equal(exact.results[0].category, 'Tea');
    } finally {
      await Product.collection.deleteMany({ _id: { $in: ids } });
    }
  });

  await t.test('legacy inventory stays unassigned and cannot link to scoped resources', async () => {
    const legacyUser = await User.create({ name: 'Legacy', email: 'legacy@example.invalid', password: randomUUID(), role: 'admin' });
    globalThis.readFixtureSession = () => ({ user: { id: String(legacyUser._id), role: 'admin' } });
    try {
      assert.equal((await get('products')).status, 403);
      assert.equal((await post('inventory/movement', { productId: north.productId, type: 'in', quantity: 1 })).status, 403);
      assert.equal((await post('categories', { name: 'Tea' })).status, 403);
      assert.equal((await post('products', product(north.categoryId, 'Legacy item'))).status, 403);
      assert.equal(await Movement.countDocuments({ organizationId: { $exists: false } }), 0);
      assert.equal(await Product.countDocuments({ organizationId: { $exists: false }, sku: 'LEGACY' }), 1);
      assert.equal((await User.findById(legacyUser._id)).organizationAccount, false);
    } finally { as(a.account, selectA); }
    assert.equal((await (await get('products')).json()).pagination.total, 1);
    assert.equal((await (await get('inventory/movement')).json()).pagination.total, 1);
  });

  await t.test('X1-006 mutations require same-origin JSON before database writes', async () => {
    for (const [origin, type, status] of [[null, 'application/json', 403], ['https://other.invalid', 'application/json', 403],
      [process.env.NEXTAUTH_URL, 'text/plain', 415]]) {
      const req = request({ name: 'Denied' });
      if (origin) req.headers.set('origin', origin);
      else req.headers.delete('origin');
      req.headers.set('content-type', type);
      assert.equal((await routes.categories.POST(req)).status, status);
    }
    assert.equal(await Category.countDocuments({ name: 'Denied' }), 0);
  });

  await t.test('X1-004 movement pagination rejects ambiguous and excessive requests', async () => {
    for (const query of ['page=0', 'page=-1', 'page=1.5', 'limit=101', 'limit=1x', 'limit=', 'limit=1&limit=2', 'page=99999999'])
      assert.equal((await get('inventory/movement', '?' + query)).status, 400, query);
    const { pagination } = await (await get('inventory/movement')).json();
    assert.equal(pagination.limit, 50);
    assert.equal(pagination.page, 1);
  });

  await t.test('X1-003/X1-010 category hierarchy, scoped counts and concurrent changes', async () => {
    const api = routes['categories/[id]'];
    const add = async (name, parentCategory) => (await (await post('categories', { name, parentCategory })).json())._id;
    const put = (id, name, parentCategory) => api.PUT(request({ name, parentCategory }), { params: { id } });
    const remove = id => api.DELETE(request(), { params: { id } });
    const first = await add('Primary'), second = await add('Secondary', first), third = await add('Third', second);
    assert.equal((await put(first, 'Primary', first)).status, 409);
    assert.equal((await put(first, 'Primary', third)).status, 409);
    assert.equal((await put(first, 'Primary', south.categoryId)).status, 404);
    assert.equal((await remove(first)).status, 400);
    const counts = await (await get('categories')).json();
    assert.equal(counts.find(c => c._id === north.categoryId).productCount, 1);
    assert.equal(counts.find(c => c._id === first).productCount, 0);
    assert.ok(!counts.some(c => c._id === south.categoryId));
    assert.equal((await put(second, 'Secondary', null)).status, 200);
    const race = await Promise.all([put(first, 'Primary', second), put(second, 'Secondary', first)]);
    assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
    const dest = await add('Target');
    const assign = category => routes['products/[id]'].PUT(request({ category }), { params: { id: north.productId } });
    const [changed, deleted] = await Promise.all([assign(dest), remove(dest)]);
    assert.equal([changed, deleted].filter(r => r.ok).length, 1);
    if (changed.ok) assert.equal((await assign(north.categoryId)).status, 200);
    const current = await Product.findById(north.productId);
    assert.equal(String(current.category), north.categoryId);
  });

  const move = quantity => post('inventory/movement', { productId: north.productId, type: 'out', reason: 'sale', quantity });
  await t.test('concurrent and delayed offline retries apply once and reject stale absolute counts', async () => {
    const { workspaceKey } = await import('../../lib/workspace.js');
    const key = workspaceKey((await globalThis.readFixtureSession()).user);
    const operation = randomUUID();
    const send = (id, quantity, type = 'in', expectedStock) => {
      const req = request({ productId: north.productId, type, quantity, expectedStock,
        reason: type === 'in' ? 'purchase' : 'count_adjustment' });
      req.headers.set('X-Inventrix-Workspace', key);
      req.headers.set('Idempotency-Key', id);
      return routes['inventory/movement'].POST(req);
    };
    const results = await Promise.all([send(operation, 3), send(operation, 3)]);
    assert.deepEqual(results.map(r => r.status), [200, 200]);
    const replay = await (await send(operation, 3)).json();
    assert.equal(replay.replayed, true);
    assert.equal(replay.movement._id, replay.movementId);
    assert.equal(replay.movement.newStock, 13);
    assert.equal(replay.movement.productId._id, north.productId);
    assert.equal((await send(operation, 5)).status, 409);
    assert.equal((await send(randomUUID(), 10, 'adjustment', 10)).status, 409);
    assert.equal((await Product.findById(north.productId)).currentStock, 13);
    assert.equal(await Movement.countDocuments({ productId: north.productId }), 2);
    assert.equal((await send(randomUUID(), 10, 'adjustment', 13)).status, 200);
  });

  await t.test('competing sales serialize and overselling never commits', async () => {
    const sales = await Promise.all([move(2), move(2), move(2)]);
    assert.deepEqual(sales.map(r => r.status), [200, 200, 200]);
    const last = await Promise.all([move(3), move(3)]);
    assert.deepEqual(last.map(r => r.status).sort(), [200, 400]);
    const item = await Product.findById(north.productId);
    assert.equal(item.currentStock, 1);
    assert.equal(item.totalSold, 9);
    const { keyMetrics, currency } = await (await get('reports')).json();
    assert.equal(currency, 'INR');
    assert.equal(keyMetrics.revenue, 90);
    assert.equal(keyMetrics.cogs, 36);
    assert.equal(keyMetrics.averageCost, 2);
    assert.equal(keyMetrics.turnover, 18);
    assert.equal(keyMetrics.gmroi, 27);
    const history = await Movement.find({ productId: north.productId, type: 'out' }).sort({ previousStock: -1 });
    assert.deepEqual(history.map(m => [m.previousStock, m.newStock]), [[10, 8], [8, 6], [6, 4], [4, 1]]);
    assert.equal((await Product.findById(south.productId)).currentStock, 10);
  });

  await t.test('a database rejection after history insertion rolls back the movement', async t => {
    const client = mongoose.connection.getClient();
    const events = [];
    const succeeded = event => {
      if (['insert', 'abortTransaction'].includes(event.commandName)) events.push(event.commandName);
    };
    const failed = event => {
      if (event.commandName === 'findAndModify') events.push(event.failure.code);
      // The validation failure may already have ended the server transaction.
      if (event.commandName === 'abortTransaction' && event.failure.code === 251) {
        events.push('abortTransaction');
      }
    };
    client.on('commandSucceeded', succeeded);
    client.on('commandFailed', failed);
    const log = t.mock.method(console, 'error', () => {});
    const before = await Movement.countDocuments();
    await db.command({ collMod: Product.collection.name, validator: { currentStock: { $gt: 0 } } });
    try {
      const response = await move(1);
      assert.equal(response.status, 500);
      assert.deepEqual(events, ['insert', 121, 'abortTransaction']);
      assert.equal(log.mock.callCount(), 1);
      assert.equal(await Movement.countDocuments(), before);
      assert.equal((await Product.findById(north.productId)).currentStock, 1);
    } finally {
      client.off('commandSucceeded', succeeded);
      client.off('commandFailed', failed);
      await db.command({ collMod: Product.collection.name, validator: {} });
    }
  });

  await t.test('audited counts, directional transfers, gross sales and archive lifecycle', async () => {
    const fields = { ...product(north.categoryId, 'Counter'), currentStock: 100, sku: 'x'.repeat(64) };
    const created = await post('products', fields);
    assert.equal(created.status, 201);
    const item = await created.json();
    assert.equal(item.sku, fields.sku.toUpperCase());
    const productId = item._id;
    const ctx = { params: { id: productId } };
    const api = routes['products/[id]'];
    const update = body => api.PUT(request(body), ctx);
    const send = (type, reason, quantity, expectedStock) =>
      post('inventory/movement', { productId, type, reason, quantity, expectedStock });
    const adjust = (before, after) => send('adjustment', 'count_adjustment', after, before);
    const opening = await Movement.findOne({ productId });
    assert.deepEqual([opening.previousStock, opening.newStock, String(opening.userId)], [0, 100, String(a.account._id)]);
    assert.equal((await update({ currentStock: 60, expectedStock: 100 })).status, 400);
    assert.equal((await adjust(100, 60)).status, 200);
    assert.ok(await Movement.exists({ productId, previousStock: 100, newStock: 60, type: 'adjustment' }));
    assert.equal((await adjust(100, 40)).status, 409);
    assert.equal((await adjust(60, 10)).status, 200);
    assert.equal((await (await adjust(10, 0)).json()).newStock, 0);
    assert.equal((await send('out', 'sale', 1)).status, 400);
    assert.equal((await adjust(0, 50)).status, 200);
    assert.equal((await (await send('transfer', 'transfer_in', 10)).json()).newStock, 60);
    assert.equal((await adjust(60, 50)).status, 200);
    assert.equal((await (await send('transfer', 'transfer_out', 10)).json()).newStock, 40);
    assert.equal((await send('out', 'sale', 10)).status, 200);
    const sale = await Product.findById(productId);
    assert.ok(sale.lastSold);
    assert.equal((await send('out', 'damaged', 5)).status, 200);
    assert.equal((await send('out', 'expired', 3)).status, 200);
    assert.equal((await Product.findById(productId)).currentStock, 22);
    assert.equal((await send('in', 'return', 2)).status, 200);
    const returned = await Product.findById(productId);
    assert.equal(returned.currentStock, 24);
    assert.equal(returned.totalSold, 10);
    assert.deepEqual(returned.lastSold, sale.lastSold);
    for (const args of [['in', 'sale', 1], ['transfer', 'other', 2], ['out', 'sale', 1.5],
      ['in', 'purchase', 0], ['adjustment', 'count_adjustment', 1]]) {
      assert.equal((await send(...args)).status, 400);
    }
    assert.equal((await update({ maximumStock: 30 })).status, 200);
    for (const patch of [{ minimumStock: 30 }, { minimumStock: 1.2 }, { maximumStock: 0 },
      { price: -1 }, { costPrice: 'Infinity' }, { sku: 'Y'.repeat(65) }, { sku: 'A_B' }, { totalSold: 500 }]) {
      assert.equal((await update(patch)).status, 400);
    }
    // Either concurrent patch is valid against 0..30, but their combination is invalid.
    const patches = await Promise.all([update({ minimumStock: 20 }), update({ maximumStock: 10 })]);
    assert.equal(patches.filter(r => r.status === 200).length, 1);
    assert.ok(patches.some(r => [400, 409].includes(r.status)));
    const latest = await Product.findById(productId);
    assert.ok(latest.minimumStock < latest.maximumStock);
    const before = await Movement.countDocuments({ productId });
    assert.equal((await api.DELETE(request(), ctx)).status, 200);
    assert.equal((await send('in', 'purchase', 1)).status, 404);
    const offline = request({ productId, type: 'out', reason: 'sale', quantity: 1 });
    const { workspaceKey } = await import('../../lib/workspace.js');
    offline.headers.set('X-Inventrix-Workspace', workspaceKey((await globalThis.readFixtureSession()).user));
    offline.headers.set('Idempotency-Key', randomUUID());
    assert.equal((await routes['inventory/movement'].POST(offline)).status, 404);
    assert.equal((await update({ name: 'Edited' })).status, 404);
    assert.equal((await post('products', fields)).status, 400);
    assert.equal((await (await get('products')).json()).pagination.total, 1);
    assert.equal((await (await get('products', '?status=archived')).json()).products[0]._id, productId);
    const history = await (await get('inventory/movement', '?productId=' + productId)).json();
    assert.equal(history.pagination.total, before);
    assert.equal(history.movements[0].productId.sku, item.sku);
    const restore = () => api.PATCH(request({ action: 'restore' }), ctx);
    as(b.account, selectB);
    assert.equal((await restore()).status, 404);
    as(a.account, selectA);
    assert.equal((await restore()).status, 200);
    assert.equal((await Product.findById(productId)).currentStock, 24);
    assert.equal((await api.DELETE(request(), ctx)).status, 200);
  });

  await t.test('invalid products and failed opening history never leave a product behind', async t => {
    const body = { ...product(north.categoryId, 'Opening'), sku: 'OPENING' };
    for (const patch of [{ currentStock: 0.5 }, { minimumStock: 99, maximumStock: 99 },
      { sku: 'A'.repeat(65) }, { price: -1 }, { costPrice: null }]) {
      assert.equal((await post('products', { ...body, ...patch })).status, 400);
    }
    t.mock.method(console, 'error', () => {});
    await db.command({ collMod: Movement.collection.name, validator: { newStock: { $gt: 50 } } });
    try {
      assert.equal((await post('products', body)).status, 400);
      assert.equal(await Product.countDocuments({ sku: body.sku }), 0);
    } finally { await db.command({ collMod: Movement.collection.name, validator: {} }); }
  });

  await t.test('verified staff need approval, lose access on suspension and can switch after approval', async () => {
    const applicant = await verify(await register('employee', a.joinCode));
    assert.equal(applicant.status, 'pending');
    await assert.rejects(startSelection(applicant.account), /Awaiting/);
    assert.ok(mails.some(m => m.to.address === a.account.email && m.html.includes('/team')));
    const [entry] = (await (await get('organizations/team')).json()).members;
    const review = (action, version, extra = {}) => post('organizations/team',
      { membershipId: entry.membershipId, version, action, ...extra });
    const decisions = await Promise.all([review('approve', 0, { permissions: ['view_inventory'] }),
      review('approve', 0, { permissions: ['view_inventory'] })]);
    assert.deepEqual(decisions.map(r => r.status).sort(), [200, 409]);
    const selection = await startSelection(applicant.account);
    as(applicant.account, selection);
    const products = await (await get('products')).json();
    assert.equal(products.products[0].costPrice, undefined);
    const readerKeys = await (await unlock()).json();
    assert.equal(readerKeys.queue, null);
    assert.ok(readerKeys.cache);
    assert.equal((await move(1)).status, 403);
    assert.equal((await get('reports')).status, 403);
    const fresh = await snapshot();
    assert.ok(fresh.products.length && fresh.movements.length);
    assert.ok(fresh.products.every(p => !('costPrice' in p) && !('stockAlert' in p)));
    assert.ok(fresh.movements.every(m => !('cost' in m)));
    as(a.account, selectA);
    assert.equal((await review('suspend', 1)).status, 200);
    assert.equal(await membershipSession(applicant.account, selection), null);
    as(applicant.account, selection);
    assert.equal((await unlock('stale')).status, 401);
    as(a.account, selectA);
    assert.equal((await review('reactivate', 2)).status, 200);
    assert.equal((await membershipSession(applicant.account, selection)).organizationId, a.organizationId);
    const other = { userId: applicant.account._id, organizationId: b.organizationId, status: 'approved' };
    await Membership.create(other);
    await assert.rejects(Membership.create(other), { code: 11000 });
    as(applicant.account, await startSelection(applicant.account));
    assert.equal((await get('products')).status, 403);
    assert.equal((await post('organizations/switch', { organizationId: b.organizationId })).status, 200);
    assert.equal((await (await get('products')).json()).products[0].name, 'South');
    as(a.account, selectA);
  });

  await t.test('concurrent verification claims create only one business and administrator', async () => {
    const pending = await register('race');
    const claim = () => call('verify', { token: pending.token, password });
    const responses = await Promise.all([claim(), claim()]);
    assert.deepEqual(responses.map(r => r.status).sort(), [200, 400]);
    const user = await User.findOne({ email: pending.email });
    assert.equal(await Organization.countDocuments({ ownerId: user._id }), 1);
    assert.equal(await Membership.countDocuments({ userId: user._id, status: 'approved', role: 'admin' }), 1);
  });

  await t.test('rejected staff retry once, without workspace or suspension bypass', async () => {
    const { account } = await verify(await register('reapply', a.joinCode));
    const query = { userId: account._id, organizationId: a.organizationId };
    const member = await Membership.findOne(query);
    const review = (action, version, extra = {}) => post('organizations/team',
      { membershipId: String(member._id), version, action, ...extra });
    assert.equal((await review('reject', 0)).status, 200);
    const selection = await startSelection(account);
    as(account, selection);
    const join = (joinCode = a.joinCode) => post('organizations/join', { joinCode });
    assert.equal((await get('products')).status, 403);
    assert.equal((await get('organizations/team')).status, 403);
    assert.equal((await post('organizations/switch', { organizationId: a.organizationId })).status, 403);
    assert.equal((await (await join()).json()).code, 'REAPPLY_COOLDOWN');
    assert.equal((await join(b.joinCode)).status, 201);
    await Membership.updateOne(query, { $set: { reviewedAt: new Date(0) } });
    const before = mails.length;
    assert.deepEqual((await Promise.all([join(), join()])).map(r => r.status).sort(), [201, 409]);
    assert.equal(mails.length, before + 1);
    assert.equal(await Membership.countDocuments(query), 1);
    const retry = await Membership.findById(member._id);
    assert.equal(retry.status, 'pending');
    assert.equal(retry.reviewedBy, undefined);
    assert.equal(retry.__v, 2);
    assert.equal((await get('products')).status, 403);
    as(a.account, selectA);
    const grants = { permissions: ['view_inventory'] };
    assert.equal((await review('approve', 0, grants)).status, 409);
    assert.equal((await review('approve', 2, grants)).status, 200);
    as(account, selection);
    assert.equal((await post('organizations/switch', { organizationId: a.organizationId })).status, 200);
    assert.equal((await get('products')).status, 200);
    await Membership.updateOne({ userId: account._id, organizationId: b.organizationId },
      { $set: { status: 'suspended' } });
    assert.equal((await join(b.joinCode)).status, 409);
    assert.equal((await membershipSession(account, selection)).organizationId, a.organizationId);
    as(a.account, selectA);
  });

  await t.test('SMTP failure preserves old link and concurrent resends promote one replacement', async () => {
    const { email, token } = await register('delivery');
    const ready = () => User.updateOne({ email }, { $set: { 'onboarding.sentAt': new Date(0) } });
    const read = () => User.findOne({ email }).select('+onboarding');
    const old = (await read()).onboarding;
    await ready();
    onSend = () => { throw new Error('fixture'); };
    assert.equal((await call('resend', { email })).status, 202);
    onSend = null;
    const retained = (await read()).onboarding;
    assert.equal(retained.tokenHash, old.tokenHash);
    assert.deepEqual(retained.expiresAt, old.expiresAt);
    assert.equal(retained.resendHash, undefined);
    const before = mails.length;
    await call('resend', { email });
    assert.equal(mails.length, before);
    await ready();
    await Promise.all([call('resend', { email }), call('resend', { email })]);
    assert.equal(mails.length, before + 1);
    const fresh = mails.at(-1).html.match(/#token=([0-9a-f]{64})/)[1];
    assert.equal((await call('verify', { token, password })).status, 400);
    assert.equal((await call('verify', { token: fresh, password })).status, 200);
    assert.equal((await call('verify', { token: fresh, password })).status, 400);
  });

  await t.test('verification during SMTP wins over late resend completion', async () => {
    const { email, token } = await register('inflight');
    await User.updateOne({ email }, { $set: { 'onboarding.sentAt': new Date(0) } });
    const started = Promise.withResolvers(), finish = Promise.withResolvers();
    onSend = () => { started.resolve(); return finish.promise; };
    const sending = call('resend', { email });
    await started.promise;
    try {
      assert.equal((await call('verify', { token, password })).status, 200);
    } finally { onSend = null; finish.resolve(); }
    assert.equal((await sending).status, 202);
    const user = await User.findOne({ email }).select('+onboarding');
    assert.equal(user.emailVerified, true);
    assert.equal(user.onboarding, undefined);
    assert.equal(await Membership.countDocuments({ userId: user._id }), 1);
  });

  await t.test('code rotation invalidates an unverified registration without consuming its claim', async () => {
    const waiting = await register('waiting', a.joinCode);
    const response = await post('organizations/join-code/rotate', { confirm: true });
    assert.equal(response.status, 200);
    const fresh = (await response.json()).joinCode;
    assert.notEqual(fresh, a.joinCode);
    const retry = joinCode => call('verify', { token: waiting.token, password, joinCode });
    assert.equal((await (await retry(a.joinCode)).json()).code, 'FRESH_CODE_REQUIRED');
    assert.equal((await retry(b.joinCode)).status, 400);
    assert.equal((await call('verify', { token: waiting.token, password })).status, 400);
    const account = await User.findOne({ email: waiting.email }).select('+onboarding');
    assert.equal(account.emailVerified, false);
    assert.ok(account.onboarding.tokenHash);
    assert.equal(await Membership.countDocuments({ userId: account._id }), 0);
    assert.equal((await retry(fresh)).status, 200);
    assert.equal((await retry(fresh)).status, 400);
    assert.equal(await Membership.countDocuments({ userId: account._id, organizationId: a.organizationId,
      status: 'pending', role: 'staff' }), 1);
  });

  await t.test('transition jobs survive retries, deduplicate claims and reset after recovery', async () => {
    const { deliverStockAlert } = await import('../../lib/stockAlerter.js');
    const { workspaceKey } = await import('../../lib/workspace.js');
    const scope = { match: { organizationId: new mongoose.Types.ObjectId(a.organizationId) } };
    await Membership.updateMany(scope.match, { $set: { 'notificationPreferences.receiveLowStockAlerts': false } });
    await Membership.updateOne({ ...scope.match, userId: a.account._id },
      { $set: { 'notificationPreferences.receiveLowStockAlerts': true } });
    const item = await (await post('products', {
      ...product(north.categoryId, 'Alert'), sku: 'ALERT', minimumStock: 3
    })).json();
    const productId = item._id;
    const send = async (quantity, key = randomUUID(), type = 'out') => {
      const req = request({ productId, type, quantity, reason: type === 'out' ? 'damaged' : 'purchase' });
      req.headers.set('X-Inventrix-Workspace', workspaceKey((await globalThis.readFixtureSession()).user));
      req.headers.set('Idempotency-Key', key);
      const response = await routes['inventory/movement'].POST(req);
      assert.equal(response.status, 200);
      return response.json();
    };
    const work = () => deliverStockAlert(scope, productId);
    const before = mails.length;
    const key = randomUUID();
    await send(7, key);
    assert.equal(mails.length, before);
    assert.equal(JSON.stringify(await (await get('products')).json()).includes('stockAlert'), false);
    assert.equal(JSON.stringify(await (await get('dashboard')).json()).includes('stockAlert'), false);
    await Promise.all([work(), work()]);
    assert.equal(mails.length, before + 1);
    assert.equal(mails.at(-1).to.address, a.account.email);
    assert.equal((await send(7, key)).replayed, true);
    await send(1);
    await work();
    assert.equal(mails.length, before + 1);
    await send(2);
    onSend = () => { throw new Error('fixture'); };
    try { await work(); } finally { onSend = null; }
    const pending = await Product.findById(productId).select('+stockAlert');
    assert.equal(pending.stockAlert.attempts, 1);
    assert.ok(pending.stockAlert.due > new Date());
    await Product.updateOne({ _id: productId }, { $set: { 'stockAlert.due': new Date(0) } });
    await work();
    assert.match(mails.at(-1).subject, /Out of Stock/);
    await send(5, randomUUID(), 'in');
    await send(2);
    await work();
    assert.equal(mails.length, before + 3);
    await send(3);
    await send(5, randomUUID(), 'in');
    await work();
    assert.equal(mails.length, before + 3);
  });

  await t.test('oversized movement history stops the snapshot before product loading', async t => {
    as(b.account, selectB);
    t.mock.method(Movement.collection, 'countDocuments', async () => 20001);
    const find = t.mock.method(Product.collection, 'find');
    const response = await get('inventory/snapshot');
    assert.deepEqual(JSON.parse(await response.text()), { error: 'capacity' });
    assert.equal(find.mock.callCount(), 0);
  });

  await t.test('snapshot spans 1500 products and 1500 movements, even during a concurrent change', async t => {
    as(b.account, selectB);
    const organizationId = new mongoose.Types.ObjectId(b.organizationId);
    const items = Array.from({ length: 1499 }, (_, n) => ({
      _id: new mongoose.Types.ObjectId(), organizationId, status: 'active', sku: 'BIG-' + n,
      name: 'Sample', category: new mongoose.Types.ObjectId(south.categoryId), createdBy: b.account._id,
      price: 2, costPrice: 1, currentStock: 10, minimumStock: 5, createdAt: new Date(0)
    }));
    await Product.collection.insertMany(items);
    await Movement.collection.insertMany(items.map(p => ({ organizationId, productId: p._id,
      userId: b.account._id, timestamp: new Date(0), previousStock: 0, newStock: 10,
      quantity: 10, type: 'adjustment', reason: 'count_adjustment' })));
    const populate = Product.populate.bind(Product);
    let changed = false;
    t.mock.method(Product, 'populate', async (...args) => {
      if (!changed) {
        changed = true;
        await Product.updateOne({ _id: items[0]._id }, { $set: { currentStock: 9 } });
      }
      return populate(...args);
    });
    const data = await snapshot();
    assert.equal(data.products.length, 1500);
    assert.equal(data.movements.length, 1500);
    for (const rows of Object.values(data)) {
      assert.equal(new Set(rows.map(row => row._id)).size, 1500);
      assert.ok(rows.every(row => row.organizationId === String(organizationId)));
    }
    assert.equal(data.products.find(p => p.sku === 'BIG-0').currentStock, 10);
    assert.equal((await snapshot()).products.find(p => p.sku === 'BIG-0').currentStock, 9);
    as(a.account, selectA);
    assert.ok(!(await snapshot()).products.some(p => p.sku === 'BIG-0'));
  });

  await t.test('demo restoration rotates inventory IDs and rejects an old queued movement', async () => {
    const { restoreDemo } = await import('../../scripts/04-restore-demo.mjs');
    const { createAccounts } = await import('../../scripts/02-create-demo-accounts.mjs');
    const { seedInventory } = await import('../../scripts/03-seed-demo-inventory.mjs');
    const { workspaceKey } = await import('../../lib/workspace.js');
    await createAccounts(db, true);
    await seedInventory(db, true);
    const slug = 'demo-juniper-retail';
    const run = randomUUID();
    const org = await Organization.findOne({ slug });
    const account = await User.findById(org.ownerId);
    const query = { organizationId: org._id, sku: 'SCN-10' };
    const previous = await Product.findOne(query);
    const other = { organizationId: { $ne: org._id } };
    const otherIds = await Product.distinct('_id', other);
    const membershipIds = await Membership.distinct('_id');
    const users = await User.distinct('_id');
    await Product.updateOne(query, { $set: { currentStock: 19 } });
    const selection = await startSelection(account);
    assert.equal((await restoreDemo(db, false, slug, run)).sessions, 1);
    await assert.rejects(restoreDemo(db, true, slug, run), /Unexpired/);
    await assert.rejects(restoreDemo(db, true, 'normal-workspace', run), /demo slug/);
    await db.collection('organizationselections').updateOne({ _id: selection }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await restoreDemo(db, false, slug, run)).status, 'preview');
    assert.equal((await Product.findOne(query)).currentStock, 19);
    const failure = t.mock.method(Movement, 'insertMany', async () => { throw Error('fixture rollback'); });
    try {
      await assert.rejects(restoreDemo(db, true, slug, run), /fixture rollback/);
    } finally {
      failure.mock.restore();
    }
    assert.equal((await Product.findById(previous._id)).currentStock, 19);
    assert.equal((await restoreDemo(db, true, slug, run)).status, 'restored');
    const fresh = await Product.findOne(query);
    assert.ok(!fresh._id.equals(previous._id));
    assert.equal(fresh.currentStock, 4);
    assert.equal((await restoreDemo(db, true, slug, run)).status, 'already restored');
    assert.deepEqual(await Product.distinct('_id', other), otherIds);
    assert.deepEqual(await Membership.distinct('_id'), membershipIds);
    assert.deepEqual(await User.distinct('_id'), users);
    as(account, await startSelection(account));
    const req = request({ productId: String(previous._id), type: 'in', quantity: 5, reason: 'purchase' });
    req.headers.set('X-Inventrix-Workspace', workspaceKey((await globalThis.readFixtureSession()).user));
    req.headers.set('Idempotency-Key', randomUUID());
    assert.equal((await routes['inventory/movement'].POST(req)).status, 404);
    assert.equal((await Product.findById(fresh._id)).currentStock, 4);
    assert.equal(await Movement.countDocuments({ organizationId: org._id }), 264);
    assert.equal(await Product.countDocuments({ organizationId: org._id }), 24);
    assert.equal(await Category.countDocuments({ organizationId: org._id }), 6);
  });

  await t.test('concurrent API creation protects keys even before provisioning', async () => {
    // Last case on this disposable replica. Remove only the fixture indexes.
    as(a.account, selectA);
    for (const [model, field] of [[Product, 'sku'], [Category, 'name']]) {
      const index = (await model.collection.indexes()).find(i =>
        i.unique && i.key.organizationId === 1 && i.key[field] === 1);
      await model.collection.dropIndex(index.name);
    }
    for (const path of ['categories', 'products']) {
      const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => post(path,
        path === 'categories' ? { name: i % 2 ? 'Race' : 'RACE' } :
          { ...product(north.categoryId, 'Race'), sku: i % 2 ? 'race' : 'RACE' })));
      assert.deepEqual(responses.map(r => r.status).sort(), [201, 400, 400, 400, 400, 400, 400, 400]);
    }
    const report = await reviewInventoryIndexes(db);
    for (const row of Object.values(report)) {
      assert.equal(row.scopedUnique, false);
      assert.equal(row.scopedDuplicates, 0);
    }
  });
});
