import mongoose from 'mongoose';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createRequire, registerHooks } from 'node:module';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
process.env.NEXTAUTH_URL = 'http://localhost:3000';
const { getServerSession } = require('next-auth/next');
const { encode } = require('next-auth/jwt');
const secret = randomUUID();
const id = '0123456789abcdef01234567';
const productId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
let deferred;
let account, cookie, reads, changes, deliveries, alertRows, failMail;

// Exercise NextAuth's real cookie decoding and callbacks against isolated accounts.
async function readSession(options) {
  const cookies = cookie ? { 'next-auth.session-token': cookie } : {};
  const res = { setHeader() {}, getHeader() {} };
  return getServerSession({ cookies, headers: {} }, res, {
    ...options, secret, useSecureCookies: false, providers: []
  });
}

const User = {
  async updateOne(filter) { return { matchedCount: Number(filter.password === account.password) }; },
  async exists(query) {
    assert.equal(query.organizationAccount, true);
    return account?.organizationAccount && account.emailVerified && account.isActive;
  },
  findOne(filter) {
    assert.equal(filter.isActive, true);
    if (filter.email) return account;
    assert.equal(filter._id, id);
    return { select: () => ({ lean: () => account?.isActive ? account : null }) };
  },
  find(filter) {
    assert.equal(filter.organizationAccount, true);
    assert.equal(filter.isActive, true);
    assert.equal(filter.emailVerified, true);
    assert.deepEqual(filter._id.$in, [id]);
    return { select: () => ({ limit: () => ({ lean: () => [{ _id: id, email: 'staff@example.invalid' }] }) }) };
  }
};

const Membership = {
  findOne(filter) {
    assert.equal(String(filter.organizationId), id);
    assert.equal(filter.status, 'approved');
    return { select: () => ({ lean: () => ({
      _id: productId, role: account.role, permissions: account.permissions
    }) }) };
  },
  distinct(field, filter) {
    assert.equal(field, 'userId');
    assert.equal(String(filter.organizationId), id);
    assert.equal(filter.status, 'approved');
    if (filter.$or) {
      assert.equal(filter['notificationPreferences.receiveLowStockAlerts'], true);
      assert.deepEqual(filter.$or, [{ role: 'admin' }, { role: 'staff', permissions: 'view_inventory' }]);
      return [id];
    }
    return { exec: async () => [id] };
  },
  async updateOne(filter, update) {
    changes.push({ key: filter.userId, organizationId: String(filter.organizationId), update });
    return { matchedCount: 1 };
  }
};

const Product = {
  find(filter) {
    assert.equal(String(filter.organizationId), id);
    reads++;
    return { select() { return this; }, session() { return this; }, lean: () => [], populate() { return this; } };
  },
  exists(filter) {
    assert.equal(String(filter.organizationId), id);
    assert.equal(filter._id, productId);
    return true;
  },
  findOne(filter) {
    this.exists(filter);
    return {
      currentStock: 5, minimumStock: alertRows.length ? 3 : 1, maximumStock: 20,
      set(values) { Object.assign(this, values); },
      async validate() { assert.ok(this.minimumStock < this.maximumStock); },
      select(fields) {
        const row = { sku: 'A', ...(fields === '-costPrice' ? {} : { costPrice: 42 }) };
        return { populate() { return this; }, then(resolve) { resolve(row); } };
      }
    };
  },
  async updateOne(filter) { this.exists(filter); },
  findOneAndUpdate(key, update) {
    if (key['stockAlert.due']) {
      this.exists(key);
      assert.equal(changes[0].update.stockAlert.state, 'low');
      return { select: () => ({ lean: () => ({
        ...alertRows[0], _id: productId, stockAlert: { state: 'low', attempts: 0 }
      }) }) };
    }
    changes.push({ key, update });
    const { currentStock, ...filter } = key;
    if (currentStock !== undefined) assert.equal(currentStock, 5);
    return this.findOne(filter);
  }
};

class Movement {
  static find(filter) {
    assert.equal(String(filter.organizationId), id);
    assert.ok(filter.timestamp.$lt > filter.timestamp.$gte);
    return { select() { return this; }, sort() { return this; }, session() { return this; }, lean: () => [] };
  }
  constructor(fields) { this.$locals = {}; Object.assign(this, fields); }
  async save() {}
  $session() {}
  async populate() {}
  toObject() { return { ...this, cost: { unitCost: 42 } }; }
}

// Only intercept imports of the application under test. Never initialize real clients.
const root = new URL('../../', import.meta.url);
let connections = 0;
const connectFixture = async () => {
  if (++connections === 1) throw Error('Unavailable');
  return {};
};

const mocks = {
  'next/server': { after: callback => { deferred = callback; } },
  'next-auth/next': { getServerSession: readSession },
  'next-auth/providers/credentials': { default: require('next-auth/providers/credentials').default },
  '@next-auth/mongodb-adapter': { MongoDBAdapter: client => ({ getUser: () => client }) },
  mongodb: { MongoClient: class { connect() { return connectFixture(); } } },
  'lib/mongodb': { default: async () => {} },
  'models/User': { default: User },
  'models/Membership': { default: Membership },
  'lib/membershipSession': {
    startSelection: async () => 'selected',
    membershipSession: async (profile, selectionId) => selectionId === 'selected' ? {
      id, selectionId, expires: new Date(Date.now() + 60000).toISOString(), organizationId: id, membershipId: productId, organizationAccount: true,
      role: profile.role, permissions: profile.permissions
    } : null,
    approvedOrganizations: async () => [],
    switchOrganization: async () => false
  },
  'models/Product': { default: Product },
  'models/Category': { default: {} },
  'models/InventoryMovement': { default: Movement },
  nodemailer: { default: { createTransport: () => ({
    async sendMail(message) {
      if (failMail) throw new Error('private SMTP diagnostic');
      deliveries.push(message);
      return { accepted: [message.to.address] };
    }
  }) } }
};
globalThis.securityFixtures = mocks;
const hooks = registerHooks({
  resolve(name, context, next) {
    const parent = context.parentURL ?? '';
    if (![new URL('lib/', root), new URL('app/', root)].some(url => parent.startsWith(url.href))) {
      return next(name, context);
    }
    if (name === 'next/server') return next('next/server.js', context);
    let key = name;
    if (name.startsWith('@/')) key = name.slice(2);
    if (name.startsWith('.')) key = new URL(name, parent).href.slice(root.href.length);
    key = key.replace(/\.js$/, '');
    if (Object.hasOwn(mocks, key)) {
      const source = Object.keys(mocks[key]).map(field => {
        const prefix = field === 'default' ? 'export default ' : 'export const ' + field + ' = ';
        return prefix + 'globalThis.securityFixtures[' + JSON.stringify(key) + '].' + field + ';';
      }).join('\n');
      return { shortCircuit: true, url: 'data:text/javascript,' + encodeURIComponent(source) };
    }
    if (key.startsWith('lib/')) return { shortCircuit: true, url: new URL(key + '.js', root).href };
    return next(name, context);
  },
  load(url, context, next) {
    if (['app/', 'lib/'].some(path => url.startsWith(new URL(path, root).href))) {
      return { shortCircuit: true, format: 'module', source: readFileSync(new URL(url), 'utf8') };
    }
    return next(url, context);
  }
});
const { authOptions } = await import('../../lib/auth.js');
const { authorize } = await import('../../lib/authorization.js');
const { handleOrganization } = await import('../../lib/organizationApi.js');
const routes = {};
for (const name of ['reports', 'products', 'products/[id]', 'categories',
  'categories/[id]', 'dashboard', 'search', 'inventory/movement', 'user-preferences']) {
  routes[name] = await import('../../app/api/' + name + '/route.js');
}
hooks.deregister();
delete globalThis.securityFixtures;
test('X1-008 adapter connects lazily and shares a retry after failed initialization', async () => {
  assert.equal(connections, 0);
  await assert.rejects(authOptions.adapter.getUser(id), /Unavailable/);
  const [a, b] = await Promise.all([authOptions.adapter.getUser(id), authOptions.adapter.getUser(id)]);
  assert.equal(a, b);
  assert.equal(connections, 2);
});


const context = { params: Promise.resolve({ id: productId }) };
const request = body => ({ json: async () => body });
const move = () => routes['inventory/movement'].POST(request({ productId, type: 'out', reason: 'damaged', quantity: 2 }));

beforeEach(async t => {
  t.mock.method(mongoose.connection, 'transaction', fn => fn({}));
  const { default: Organization } = await import('../../models/Organization.js');
  t.mock.method(Organization.collection, 'findOne', async filter => (
    String(filter._id) === id && filter.status === 'active' ? { name: 'Fixture' } : null
  ));
  account = { _id: id, organizationAccount: true, emailVerified: true, role: 'staff', permissions: ['view_inventory', 'manage_inventory'], isActive: true };
  cookie = await authOptions.jwt.encode({ secret, token: { sub: id, selectionId: 'selected' } });
  reads = 0;
  changes = [];
  deliveries = [];
  deferred = null;
  alertRows = [];
  failMail = false;
});

test('all protected handlers reject anonymous access before business reads or writes', async () => {
  cookie = null;
  for (const [path, handlers] of Object.entries(routes)) {
    for (const [method, handler] of Object.entries(handlers)) {
      assert.equal((await handler({}, context)).status, 401, path + ' ' + method);
    }
  }
  assert.equal(reads, 0);
  assert.deepEqual(changes, []);
});

test('credentials sign-in and update cannot inject identity, roles or permissions', async () => {
  account.password = await require('bcryptjs').hash('fixture', 4);
  account.save = async () => {};
  const provider = authOptions.providers[0].options;
  const user = await provider.authorize({ email: 'test@example.invalid', password: 'fixture' });
  const token = await authOptions.callbacks.jwt({ user });
  const update = await authOptions.callbacks.jwt({
    token, trigger: 'update', session: { sub: 'other', role: 'admin', permissions: ['manage_users'] }
  });
  assert.deepEqual(update, { sub: id, selectionId: 'selected', deadline: user.deadline });
  assert.ok(user.deadline > Date.now() + 86390000);
  const refreshed = await authOptions.callbacks.jwt({ token, trigger: 'update', session: { deadline: user.deadline + 9999999 } });
  const jwt = await authOptions.jwt.encode({ secret, token: refreshed });
  assert.equal((await authOptions.jwt.decode({ secret, token: jwt })).exp, Math.floor(user.deadline / 1000));
  const session = await readSession(authOptions);
  assert.equal(session.user.role, 'staff');
  assert.equal(session.user.password, undefined);
});

test('pre-fix cookies are rejected', async t => {
  const log = t.mock.method(console, 'error', () => {});
  cookie = await encode({ secret, token: { sub: id } });
  assert.equal((await routes.reports.GET()).status, 401);
  assert.deepEqual(log.mock.calls[0].arguments, ['Authentication error', 'JWT_SESSION_ERROR']);
});

test('unsupported credentials and previous account cookies cannot access any protected endpoint', async () => {
  account.organizationAccount = false;
  account.password = await require('bcryptjs').hash('fixture', 4);
  await assert.rejects(authOptions.providers[0].options.authorize({
    email: 'old@example.invalid', password: 'fixture'
  }), /Invalid email or password/);
  for (const selectionId of [undefined, 'selected']) {
    cookie = await authOptions.jwt.encode({ secret, token: { sub: id, selectionId } });
    for (const handlers of Object.values(routes)) {
      for (const handler of Object.values(handlers)) assert.equal((await handler({}, context)).status, 401);
    }
  }
  assert.equal(reads, 0);
  assert.deepEqual(changes, []);
});

test('legacy sessions cannot call organization endpoints', async () => {
  account.organizationAccount = false;
  for (const action of ['mine', 'current', 'join', 'switch', 'code', 'review', 'team', 'rotate']) {
    assert.equal((await handleOrganization(action, {})).status, 401);
  }
});

test('organization POST handlers reject foreign origins and unexpected authority fields', async t => {
  const user = { id, organizationAccount: true, selectionId: 'fixture', membershipId: id, organizationId: id, role: 'admin' };
  t.mock.method(authOptions.callbacks, 'session', async () => ({ user }));
  const post = origin => new Request('http://localhost:3000', {
    method: 'POST', headers: { origin, 'content-type': 'application/json' },
    body: JSON.stringify({ organizationId: id, joinCode: 'code', role: 'admin' })
  });
  for (const action of ['switch', 'join', 'code', 'review', 'rotate']) {
    assert.equal((await handleOrganization(action, post('https://other.invalid'))).status, 403);
    assert.equal((await handleOrganization(action, post('http://localhost:3000'))).status, 400);
  }
  user.organizationId = null;
  assert.equal((await handleOrganization('current', {})).status, 409);
});

test('joining code is private to the current active administrator', async t => {
  const { default: Organization } = await import('../../models/Organization.js');
  const { deriveJoinCode, hashJoinCode } = await import('../../lib/organizationCode.js');
  process.env.NEXTAUTH_SECRET = secret;
  const user = { id, organizationAccount: true, selectionId: 'fixture', membershipId: productId,
    organizationId: id, role: 'staff' };
  t.mock.method(authOptions.callbacks, 'session', async () => ({ user }));
  const read = () => handleOrganization('code', new Request('http://localhost:3000', {
    method: 'POST', headers: { origin: 'http://localhost:3000', 'content-type': 'application/json' },
    body: '{}'
  }));
  const joinCodeSeed = randomUUID();
  const joinCode = deriveJoinCode(id, joinCodeSeed);
  const row = { joinCodeSeed, joinCodeHash: hashJoinCode(joinCode) };
  const lookup = t.mock.method(Organization, 'findOne', filter => {
    assert.deepEqual(filter, { _id: id, status: 'active', 'settings.allowJoinRequests': true });
    return { select: () => ({ lean: async () => row }) };
  });
  assert.equal((await read()).status, 403);
  assert.equal(lookup.mock.callCount(), 0);
  user.role = 'admin';
  const result = await read();
  assert.match(result.headers.get('cache-control'), /no-store/);
  assert.deepEqual(await result.json(), { organizationId: id, joinCode });
  assert.notEqual(deriveJoinCode(productId, joinCodeSeed), joinCode);
  row.joinCodeSeed = randomUUID();
  assert.equal((await read()).status, 409);
  delete row.joinCodeSeed;
  assert.equal((await read()).status, 409);
});

test('NextAuth refresh ignores client-provided selection, organization and role', async () => {
  const token = { sub: id, selectionId: 'server-issued' };
  assert.deepEqual(await authOptions.callbacks.jwt({
    token, trigger: 'update',
    session: { selectionId: 'other', organizationId: id, role: 'admin' }
  }), token);
});

test('organization admins with no selected organization cannot fall back to legacy data', async t => {
  t.mock.method(authOptions.callbacks, 'session', async () => ({
    user: { id, organizationAccount: true, role: 'admin' }
  }));
  for (const permission of ['admin', 'manage_inventory', 'view_inventory', 'own_preferences']) {
    assert.equal((await authorize(permission)).denied.status, 403);
  }
  assert.equal(reads, 0);
});

test('dashboard export checks the export grant before business reads', async () => {
  assert.equal((await routes.dashboard.GET(new Request('https://fixture.invalid/?export=1'))).status, 403);
  assert.equal(reads, 0);
});

test('financial reports require an active admin, even with a stale staff grant', async () => {
  account.permissions.push('view_reports');
  assert.equal((await routes.reports.GET()).status, 403);
  assert.equal(reads, 0);
  account.role = 'admin';
  account.permissions = [];
  assert.equal((await routes.reports.GET()).status, 200);
  account.isActive = false;
  assert.equal((await routes.reports.GET()).status, 401);
  account = null;
  assert.equal((await routes.reports.GET()).status, 401);
  assert.equal(reads, 1);
});

test('staff cannot read or overwrite existing costs', async () => {
  const product = routes['products/[id]'];
  assert.deepEqual(await (await product.GET({}, context)).json(), { sku: 'A' });
  assert.equal((await product.PUT(request({ costPrice: 9 }), context)).status, 403);
  assert.equal((await product.PUT(request({ $set: { costPrice: 9 } }), context)).status, 400);
  account.role = 'admin';
  assert.equal((await (await product.GET({}, context)).json()).costPrice, 42);
});

test('staff can edit nonfinancial fields without overwriting or receiving saved costs', async () => {
  const response = await routes['products/[id]'].PUT(request({ name: 'Cable' }), context);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).costPrice, undefined);
  assert.equal(changes[0].update.name, 'Cable');
  assert.equal(changes[0].update.updatedBy, id);
  assert.equal(Object.hasOwn(changes[0].update, 'costPrice'), false);
});

test('invalid credentials and locked accounts cannot sign in', async () => {
  const provider = authOptions.providers[0].options;
  await assert.rejects(provider.authorize({ email: {}, password: 'fixture' }), /required/);
  account.lockUntil = new Date(Date.now() + 60000);
  await assert.rejects(provider.authorize({ email: 'test@example.invalid', password: 'fixture' }), /locked/);
});

test('permission revocation takes effect on the next request', async () => {
  account.permissions = [];
  assert.equal((await move()).status, 403);
  assert.equal((await routes.products.GET({})).status, 403);
  assert.equal((await routes.categories.POST({})).status, 403);
  assert.deepEqual(changes, []);
});

test('null and malformed preferences return client errors without writes', async () => {
  const { POST } = routes['user-preferences'];
  for (const body of ['null', '{', '[]', 'false', '']) {
    const input = request({});
    input.json = async () => JSON.parse(body);
    assert.equal((await POST(input)).status, 400);
  }
  assert.deepEqual(changes, []);
});

test('preference writes use the authenticated ID and require booleans', async () => {
  const { POST } = routes['user-preferences'];
  assert.equal((await POST(request({ receiveLowStockAlerts: 'true' }))).status, 400);
  assert.equal((await POST(request({ id: 'other', receiveLowStockAlerts: false }))).status, 200);
  assert.deepEqual(changes, [{ key: id, organizationId: id, update: { $set: { 'notificationPreferences.receiveLowStockAlerts': false } } }]);
});

test('movement callers cannot choose the alert recipient, subject or HTML', async () => {
  alertRows = [{ name: 'Cable', sku: 'A', currentStock: 3, minimumStock: 3 }];
  const response = await routes['inventory/movement'].POST(request({
    productId, type: 'out', reason: 'damaged', quantity: 2,
    to: 'other@example.invalid', subject: 'untrusted', html: '<b>untrusted</b>'
  }));
  assert.equal(response.status, 200);
  assert.equal(deliveries.length, 0);
  await deferred();
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].to.address, 'staff@example.invalid');
  assert.equal(deliveries[0].subject, 'Low Stock Alert: Cable | Inventrix');
  assert.doesNotMatch(deliveries[0].html, /untrusted/);
});

test('authorized movement sends an internal escaped stock alert and omits costs', async () => {
  alertRows = [{ name: '<Cable>', sku: 'A', currentStock: 3, minimumStock: 3 }];
  const result = await (await move()).json();
  assert.equal(result.newStock, 3);
  assert.equal(result.movement.userId, id);
  assert.equal(result.movement.cost, undefined);
  assert.equal(changes[0].update.currentStock, 3);
  assert.equal(deliveries.length, 0);
  await deferred();
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].to.address, 'staff@example.invalid');
  assert.match(deliveries[0].html, /&lt;Cable&gt;/);
});

test('SMTP errors remain private and do not fail an applied movement', async t => {
  const log = t.mock.method(console, 'error', () => {});
  failMail = true;
  alertRows = [{ name: 'Cable', sku: 'A', currentStock: 3, minimumStock: 3 }];
  const response = await move();
  assert.equal(response.status, 200);
  await deferred();
  assert.equal(log.mock.callCount(), 1);
  assert.doesNotMatch(JSON.stringify(log.mock.calls[0].arguments) + await response.text(), /private SMTP/);
});
