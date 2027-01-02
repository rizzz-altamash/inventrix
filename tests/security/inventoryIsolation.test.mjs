import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import Category from '../../models/Category.js';
import Movement from '../../models/InventoryMovement.js';
import User from '../../models/User.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';

// Use the actual handlers, authorization and Mongoose casting. Stub the session
// boundary and collection operations so no Atlas client or SMTP service is needed.
const root = new URL('../../', import.meta.url);
const hooks = registerHooks({
  resolve(name, ctx, next) {
    if (!['app/', 'lib/'].some(dir => ctx.parentURL?.startsWith(new URL(dir, root).href))) {
      return next(name, ctx);
    }
    if (name === 'next/server') return next('next/server.js', ctx);
    if (name === 'next-auth/next' || name === './auth') {
      const source = name === './auth' ? 'export const authOptions = {}' :
        'export async function getServerSession() { return globalThis.fixtureSession; }';
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
    }
    if (name.startsWith('.') || name.startsWith('@/')) {
      const url = name.startsWith('@/') ? new URL(name.slice(2), root) : new URL(name, ctx.parentURL);
      return { shortCircuit: true, url: url.href + (name.endsWith('.js') ? '' : '.js') };
    }
    return next(name, ctx);
  }
});
const routes = {};
for (const name of ['products', 'products/[id]', 'categories', 'categories/[id]', 'dashboard',
  'inventory/movement', 'reports', 'search', 'user-preferences']) {
  routes[name] = await import('../../app/api/' + name + '/route.js');
}
hooks.deregister();

const id = () => new mongoose.Types.ObjectId();
const a = id(), b = id(), user = id(), other = id(), legacy = id();
const pa = id(), pb = id(), old = id(), ca = id(), cb = id();
const products = routes['products/[id]'], categories = routes['categories/[id]'];
const ctx = key => ({ params: Promise.resolve({ id: String(key) }) });
const req = (body, query = '') => ({ url: 'https://example.invalid/' + query, json: async () => body });
let tables, writes, pipelines;

function matches(row, filter) {
  return Object.entries(filter).every(([key, value]) => {
    if (key === '$and') return value.every(part => matches(row, part));
    if (key === '$or') return value.some(part => matches(row, part));
    if (key === '$expr') return row.currentStock <= row.minimumStock;
    if (value instanceof RegExp) return value.test(row[key]);
    if (value instanceof mongoose.Types.ObjectId) return value.equals(row[key]);
    if (value?.$in) return value.$in.some(item => String(item) === String(row[key]));
    if (value?.$ne !== undefined) return String(row[key]) !== String(value.$ne);
    if (value?.$exists !== undefined) return Object.hasOwn(row, key) === value.$exists;
    if (value?.$gte) return row[key] >= value.$gte;
    return row[key] === value;
  });
}

beforeEach(t => {
  // The stubbed driver is already available, including for query cursors.
  t.mock.method(Movement.collection, '_shouldBufferCommands', () => false);
  t.mock.method(mongoose.connection, 'transaction', fn => fn({}));
  globalThis.fixtureSession = { user: {
    id: String(user), organizationId: String(a), organizationAccount: true, role: 'admin'
  } };
  const membershipId = id();
  Object.assign(globalThis.fixtureSession.user, { membershipId: String(membershipId), selectionId: 'session' });
  const item = { price: 10, costPrice: 4, currentStock: 2, minimumStock: 3, maximumStock: 1000, totalSold: 0, status: 'active' };
  const active = { isActive: true, organizationAccount: true, emailVerified: true };
  const member = { status: 'approved', role: 'admin', permissions: [] };
  tables = {
    Organization: [{ _id: a, currency: 'INR', status: 'active' }, { _id: b, status: 'active' }],
    Membership: [
      { ...member, _id: membershipId, userId: user, organizationId: a },
      { ...member, _id: id(), userId: other, organizationId: b }
    ],
    User: [
      { ...active, _id: user, name: 'Test A', role: 'staff' },
      { ...active, _id: other, name: 'Test B' },
      { _id: legacy, name: 'Test Legacy', isActive: true }
    ],
    Product: [
      { ...item, _id: pa, name: 'Test A', sku: 'A', organizationId: a, category: ca, createdBy: user },
      { ...item, _id: pb, name: 'Test B', sku: 'B', organizationId: b, category: cb },
      { ...item, _id: old, name: 'Test Legacy', sku: 'C' }
    ],
    Category: [{ _id: ca, name: 'Test A', organizationId: a, isActive: true },
      { _id: cb, name: 'Test B', organizationId: b, isActive: true }],
    InventoryMovement: [{ _id: id(), organizationId: a, productId: pa, userId: user },
      { _id: id(), organizationId: b, productId: pb, userId: other }]
  };
  writes = [];
  pipelines = [];
  for (const Model of [User, Membership, Organization, Product, Category, Movement]) {
    const rows = tables[Model.modelName];
    const stub = (name, fn) => t.mock.method(Model.collection, name, fn);
    const find = filter => rows.filter(row => matches(row, filter)).map(row => ({ ...row }));
    stub('findOne', async filter => find(filter)[0] ?? null);
    stub('find', filter => {
      const rows = find(filter);
      return { toArray: async () => rows, next: async () => rows.shift() ?? null, close: async () => {} };
    });
    stub('countDocuments', async filter => find(filter).length);
    stub('distinct', async (field, filter) => find(filter).map(row => row[field]));
    stub('insertOne', async row => {
      writes.push(row);
      return { insertedId: row._id };
    });
    for (const op of ['findOneAndUpdate', 'findOneAndDelete', 'deleteMany', 'updateOne']) {
      stub(op, async (filter, update, options) => {
        if (Model === Organization && op === 'updateOne') {
          assert.ok(filter._id.equals(a));
          assert.equal(filter.status, 'active');
          assert.ok(options.session);
          assert.deepEqual(update, { $inc: { __v: 1 } });
          return { matchedCount: find(filter).length };
        }
        writes.push({ op, filter, update });
        if (op === 'updateOne') return { matchedCount: find(filter).length, modifiedCount: find(filter).length };
        return find(filter)[0] ?? null;
      });
    }
  }
  t.mock.method(Category.collection, 'aggregate', pipeline => {
    assert.ok(pipeline[0].$match.organizationId.equals(a));
    return { toArray: async () => tables.Category.filter(c => matches(c, pipeline[0].$match)) };
  });
  t.mock.method(Product.collection, 'aggregate', pipeline => {
    pipelines.push(pipeline);
    if (pipeline[1]?.$project?.skuMatch) {
      return { toArray: async () => tables.Product.filter(p => matches(p, pipeline[0].$match))
        .map(p => ({ ...p })) };
    }
    if (pipeline[1]?.$group?._id === '$category' && pipeline[1].$group.count) {
      const counts = new Map();
      for (const p of tables.Product.filter(p => matches(p, pipeline[0].$match)))
        counts.set(p.category, (counts.get(p.category) || 0) + 1);
      return { toArray: async () => Array.from(counts, ([_id, count]) => ({ _id, count })) };
    }
    return { toArray: async () => [] };
  });
});

test('product, category and movement results and counts exclude other businesses', async () => {
  const result = await (await routes.products.GET(req())).json();
  assert.equal(result.pagination.total, 1);
  assert.equal(result.products[0].createdBy.name, 'Test A');
  assert.equal(result.products[0].category.name, 'Test A');
  const list = await (await routes.categories.GET(req())).json();
  assert.equal(list.length, 1);
  assert.equal(list[0].productCount, 1);
  const movements = await (await routes['inventory/movement'].GET(req())).json();
  assert.equal(movements.pagination.total, 1);
  assert.equal(movements.movements[0].productId.name, 'Test A');
});

test('foreign and unassigned products cannot be read, updated, deleted or moved', async () => {
  for (const key of [pb, old]) {
    assert.equal((await products.GET(req(), ctx(key))).status, 404);
    assert.equal((await products.PUT(req({ name: 'Changed' }), ctx(key))).status, 404);
    assert.equal((await products.DELETE(req(), ctx(key))).status, 404);
    assert.equal((await routes['inventory/movement'].POST(req({
      productId: String(key), type: 'in', quantity: 1
    }))).status, 404);
    assert.equal((await routes['inventory/movement'].GET(req(null, '?productId=' + key))).status, 404);
  }
  assert.equal((await categories.DELETE(req(), ctx(cb))).status, 404);
  assert.equal((await categories.PUT(req({ name: 'New' }), ctx(cb))).status, 404);
  assert.deepEqual(writes, []);
});

test('foreign category links and client-supplied ownership cannot be written', async () => {
  assert.equal((await routes.products.POST(req({ category: String(cb), sku: 'X' }))).status, 404);
  assert.equal((await products.PUT(req({ category: String(cb) }), ctx(pa))).status, 404);
  assert.equal((await routes.categories.POST(req({ name: 'X', parentCategory: String(cb) }))).status, 404);
  assert.equal((await categories.PUT(req({ name: 'X', parentCategory: String(cb) }), ctx(ca))).status, 404);
  assert.equal((await products.PUT(req({ organizationId: String(b) }), ctx(pa))).status, 400);
  assert.equal((await routes.categories.POST(req({ organizationId: String(b), name: 'X' }))).status, 400);
  assert.deepEqual(writes, []);
});

test('populated foreign references are suppressed even for a malformed local record', async () => {
  Object.assign(tables.Product[0], { category: cb, createdBy: other });
  const item = await (await products.GET(req(), ctx(pa))).json();
  assert.equal(item.category, null);
  assert.equal(item.createdBy, null);
});

test('all inventory models require ownership even with the obsolete local marker', async () => {
  for (const Model of [Category, Product, Movement]) {
    const record = new Model();
    record.$locals.legacyInventory = true;
    await assert.rejects(record.validate(), error => error.errors.organizationId?.kind === 'required');
  }
});

test('unowned and stale identities cannot read or write inventory', async () => {
  const current = globalThis.fixtureSession.user;
  for (const unsupported of [{ id: String(legacy), role: 'admin' }, { ...current, organizationId: null },
    { ...current, membershipId: String(id()) }, { ...current, selectionId: undefined }]) {
    globalThis.fixtureSession.user = unsupported;
    assert.equal((await routes.products.GET(req())).status, 403);
    assert.equal((await products.DELETE(req(), ctx(pa))).status, 403);
    assert.equal((await routes.categories.POST(req({ name: 'New' }))).status, 403);
  }
  assert.deepEqual(writes, []);
});

test('dashboard scopes all aggregate inputs and joins, reports sum only local value', async () => {
  const dashboard = await (await routes.dashboard.GET(req())).json();
  assert.equal(dashboard.stats.totalProducts, 1);
  assert.equal(dashboard.lowStockItems.length, 1);
  assert.equal(dashboard.recentActivity.length, 1);
  assert.equal(pipelines.length, 3);
  for (const pipeline of pipelines) assert.ok(a.equals(pipeline[0].$match.organizationId));
  const lookups = pipelines.flat().filter(stage => stage.$lookup);
  assert.equal(lookups.length, 2);
  for (const { $lookup } of lookups) assert.ok(a.equals($lookup.pipeline[0].$match.organizationId));
  const report = await (await routes.reports.GET(req())).json();
  assert.equal(report.keyMetrics.totalValue, 20);
});

test('search restricts products, categories and the member directory to the active business', async () => {
  const result = await (await routes.search.GET(req(null, '?q=Test'))).json();
  assert.ok(a.equals(pipelines[0][0].$match.organizationId));
  assert.equal(pipelines[0][0].$match.status, 'active');
  assert.deepEqual(pipelines[0].slice(-2), [{ $sort: { skuMatch: -1, nameMatch: -1, _id: 1 } }, { $limit: 10 }]);
  assert.equal(result.total, 3);
  assert.ok(result.results.every(row => row.title === 'Test A'));
  assert.equal(result.results.find(row => row.type === 'user').role, 'admin');
});

test('ownership is server-assigned and uniqueness checks allow another tenantâ€™s SKU', async () => {
  const body = { sku: 'B', name: 'Local product', price: 2, costPrice: 1, category: String(ca) };
  assert.equal((await routes.products.POST(req(body))).status, 201);
  assert.ok(writes[0].filter.organizationId.equals(a));
  assert.ok(writes[0].filter._id.equals(ca));
  writes.shift();
  assert.ok(writes[0].organizationId.equals(a));
  assert.equal((await routes.products.POST(req({ ...body, sku: 'A' }))).status, 400);
  assert.equal((await routes.categories.POST(req({ name: 'Test B' }))).status, 201);
  assert.ok(writes[1].organizationId.equals(a));
  assert.equal(writes[1].newStock, 0);
  assert.ok(writes[2].organizationId.equals(a));
  assert.equal((await new Product(body).validate().catch(error => error)).errors.organizationId.kind, 'required');
  for (const [model, key] of [[Product, 'sku'], [Category, 'name']]) {
    assert.ok(model.schema.indexes().some(([fields, options]) =>
      fields.organizationId === 1 && fields[key] === 1 && options.unique));
  }
});

test('updates, archival and preference changes include the ownership predicate', async () => {
  assert.equal((await products.PUT(req({ name: 'Updated' }), ctx(pa))).status, 200);
  assert.equal((await products.DELETE(req(), ctx(pa))).status, 200);
  assert.equal((await routes['user-preferences'].POST(req({ receiveLowStockAlerts: false }))).status, 200);
  assert.deepEqual(writes.map(row => row.op), ['findOneAndUpdate', 'updateOne', 'updateOne']);
  for (const { filter } of writes) assert.ok(filter.organizationId.equals(a));
  assert.ok(writes[2].filter.userId.equals(user));
  assert.equal(writes[2].update.$set['notificationPreferences.receiveLowStockAlerts'], false);
});

test('membership suspension and lost grants override stale session roles', async () => {
  Object.assign(tables.Membership[0], { role: 'staff', permissions: ['view_inventory'] });
  assert.equal((await routes.reports.GET(req())).status, 403);
  assert.equal((await products.DELETE(req(), ctx(pa))).status, 403);
  tables.Membership[0].status = 'suspended';
  assert.equal((await routes.products.GET(req())).status, 403);
});

test('legacy queued movements cannot replay in an organization session', async () => {
  const request = req({ productId: String(pa), type: 'in', quantity: 2 });
  request.headers = new Headers({ 'X-Legacy-Queue': '1' });
  assert.equal((await routes['inventory/movement'].POST(request)).status, 409);
});

test('a staff movement records ownership and updates only the scoped product', async () => {
  Object.assign(tables.Membership[0], { role: 'staff', permissions: ['view_inventory', 'manage_inventory'] });
  tables.Product[0].minimumStock = 0;
  const response = await routes['inventory/movement'].POST(req({
    productId: String(pa), type: 'in', quantity: 2, location: '', reason: 'purchase'
  }));
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.newStock, 4);
  assert.equal(result.movement.cost, undefined);
  assert.ok(writes[0].organizationId.equals(a));
  assert.ok(writes[0].userId.equals(user));
  assert.ok(writes[1].filter.organizationId.equals(a));
  assert.ok(writes[1].filter._id.equals(pa));
});

test('an old workspace header rejects reads and writes before operations', async () => {
  const request = req({ productId: String(pa), type: 'out', reason: 'sale', quantity: 1 });
  request.headers = new Headers({ 'X-Inventrix-Workspace': 'stale' });
  for (const handler of [routes.products.GET, routes['inventory/movement'].POST]) {
    const result = await handler(request);
    assert.equal(result.status, 409);
    assert.equal(result.headers.get('X-Inventrix-Refresh'), '1');
  }
  assert.deepEqual(writes, []);
});

test('invalid quantities, overdraws and oversized transfers never write stock', async () => {
  for (const [type, quantity] of [['in', -1], ['in', 0], ['out', 1.5], ['in', '3x'],
    ['transfer', 3], ['out', 3], ['in', Number.MAX_SAFE_INTEGER]]) {
    const response = await routes['inventory/movement'].POST(req({ productId: String(pa), type, quantity, reason: type === 'in' ? 'purchase' : type === 'transfer' ? 'transfer_out' : 'sale' }));
    assert.equal(response.status, 400);
  }
  assert.deepEqual(writes, []);
});

test('stock read, movement and conditional stock update share the transaction and abort on conflict', async () => {
  // Mongoose clones plain option objects. Real ClientSession objects retain identity.
  class FixtureSession {}
  const session = new FixtureSession();
  let aborted = false;
  mongoose.connection.transaction.mock.mockImplementation(async fn => {
    try { return await fn(session); }
    catch (error) { aborted = true; throw error; }
  });
  const sessions = [];
  Product.collection.findOne.mock.mockImplementation(async (filter, options) => {
    sessions.push(options.session);
    return tables.Product[0];
  });
  Movement.collection.insertOne.mock.mockImplementation(async (row, options) => {
    sessions.push(options.session);
    assert.equal(row.previousStock, 2);
    assert.equal(row.newStock, 1);
    return { insertedId: row._id };
  });
  Product.collection.findOneAndUpdate.mock.mockImplementation(async (filter, update, options) => {
    sessions.push(options.session);
    assert.equal(filter.currentStock, 2);
    assert.equal(update.$set.totalSold, 1);
    return null;
  });
  const response = await routes['inventory/movement'].POST(req({ productId: String(pa), type: 'out', reason: 'sale', quantity: 1 }));
  assert.equal(response.status, 409);
  assert.equal(aborted, true);
  assert.equal(sessions.length, 3);
  for (const actual of sessions) assert.equal(actual, session);
});

test('editing a product cannot overwrite a newer stock count', async () => {
  const response = await products.PUT(req({ currentStock: 20, expectedStock: 1 }), ctx(pa));
  assert.equal(response.status, 400);
  assert.equal((await products.PUT(req({ currentStock: 20 }), ctx(pa))).status, 400);
  assert.deepEqual(writes, []);
});
