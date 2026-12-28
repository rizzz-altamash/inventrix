import Dexie, { liveQuery } from 'dexie';
import { stockAfter } from '../../lib/stockRules.js';
import { openInventory } from '../../lib/db.js';
import { rememberTab, readTab, invalidateTabs } from '../../lib/offlineSession.js';

function check(ok, message) { if (!ok) throw new Error(message); }
const key = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
const keys = { cache: key(), queue: key() };
const user = { id: '1'.repeat(24), organizationAccount: true, organizationId: 'a'.repeat(24), role: 'admin', name: 'Admin' };
const session = { user, expires: new Date(Date.now() + 60000).toISOString() };
const active = rememberTab(session, keys);
check(active(), 'initial workspace active');
check(readTab(user).keys.cache === keys.cache, 'same-tab unlock');
check(!readTab({ ...user, role: 'staff' }), 'role mismatch');
invalidateTabs();
check(!active() && !readTab(), 'running tab loses access on logout');
rememberTab({ user, expires: new Date(0).toISOString() }, keys);
check(!readTab(), 'expired unlock');

const legacy = new Dexie('inventoryDB');
legacy.version(1).stores({ syncQueue: '++id' });
await legacy.syncQueue.add({ old: true });
const unowned = new Dexie('inventrix.v2:' + user.id + ':legacy');
unowned.version(1).stores({ queue: '++sequence' });
await unowned.queue.add({ preserved: true });
for (const change of [{ organizationAccount: false }, { organizationId: null }, { organizationId: 'legacy' },
  { role: 'staff', permissions: [] }]) {
  const unsupported = { ...user, ...change };
  sessionStorage.setItem('inventrix.tab.v2', JSON.stringify({
    ...session, user: unsupported, epoch: localStorage.getItem('inventrix.epoch'), keys
  }));
  check(!readTab(), 'unsupported offline session rejected');
  await openInventory(unsupported, keys).then(() => { throw new Error('unexpected database access'); },
    error => check(error.message.includes('workspace'), 'reject before opening IndexedDB'));
}
const signal = AbortSignal.timeout(30000);
let stock = 10, mode = 'online';
const deliveries = new Map();
const request = async (url, options) => {
  if (mode === 'offline') throw new TypeError('offline');
  if (options.method === 'POST') {
    check(url === '/api/inventory/movement', 'unexpected queue URL');
    if (mode === 'denied') return Response.json({}, { status: 403 });
    if (mode === 'archived') return Response.json({ message: 'Product archived' }, { status: 404 });
    if (mode === 'conflict') return Response.json({ message: 'Stock changed' }, { status: 409 });
    const id = options.headers['Idempotency-Key'];
    if (!deliveries.has(id)) {
      const body = JSON.parse(options.body);
      stock = stockAfter(stock, body);
      deliveries.set(id, { operationId: id, newStock: stock });
    }
    if (mode === 'missing') return Response.json({ newStock: stock });
    if (mode === 'lost') throw new TypeError('response lost');
    return Response.json(deliveries.get(id));
  }
  return Response.json(url.includes('products')
    ? { products: [{ _id: 'p', name: 'Private inventory', currentStock: stock, costPrice: 55 }] }
    : { movements: [] });
};
let a = await openInventory(user, keys);
await a.sync(request, signal);
const body = { type: 'out', reason: 'sale', quantity: 2, productId: 'p' };
const observed = new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('No live inventory update')), 5000);
  const subscription = liveQuery(a.read).subscribe({
    next: value => {
      if (value.pending === 2 && value.products[0].currentStock === 6) {
        clearTimeout(timeout);
        subscription.unsubscribe();
        resolve();
      }
    },
    error: reject
  });
});
await a.enqueue(body);
await a.enqueue(body);
await observed;
check((await a.read()).products[0].currentStock === 6, 'optimistic quantity');
let rejected = false;
try { await a.enqueue({ ...body, quantity: 8 }); } catch { rejected = true; }
check(rejected, 'offline overdraft');
a.close();
const priorLogin = rememberTab(session, keys);
invalidateTabs();
check(!priorLogin() && !readTab(user), 'reset invalidates tab with pending movements');
sessionStorage.setItem('inventrix.tab.v1', JSON.stringify({
  ...session, keys, epoch: localStorage.getItem('inventrix.epoch')
}));
check(!readTab(user), 'old rolling tab cannot restore');
rememberTab(session, keys);
a = await openInventory(user, readTab(user).keys);
check((await a.read()).pending === 2, 'persisted offline writes');
for (const change of [{ organizationId: 'b'.repeat(24) }, { id: '2'.repeat(24) }]) {
  const other = await openInventory({ ...user, ...change }, keys);
  const state = await other.read();
  check(!state.syncedAt && !state.pending, 'workspace isolation');
  other.close();
}
const staff = await openInventory({ ...user, role: 'staff', permissions: ['view_inventory'] }, { cache: key() });
check(!(await staff.read()).products && !(await staff.read()).pending, 'no admin snapshot or queue for reader');
await staff.exportData().then(() => { throw new Error('unauthorized export'); }, () => {});
staff.close();
const raw = new Dexie('inventrix.v2:' + user.id + ':' + user.organizationId);
await raw.open();
check((await raw.table('queue').toArray()).every(r => r.ciphertext && !r.body), 'queue encryption');
check((await raw.table('snapshots').toArray()).every(r => r.ciphertext && !r.products), 'snapshot encryption');
raw.close();
for (mode of ['offline', 'denied', 'lost', 'missing']) {
  await a.sync(request, signal).then(() => { throw new Error('sync should stop'); }, () => {});
  check((await a.read()).pending === 2, 'preserve pending on ' + mode);
}
mode = 'online';
for (const invalid of [{ quantity: 0 }, { quantity: 1.1 }, { reason: 'purchase' }, { type: 'transfer' },
  { type: 'adjustment', reason: 'count_adjustment', expectedStock: 5 }, { reference: 'x'.repeat(101) },
  { userId: 'unexpected' }, { notes: 'x'.repeat(501) }, { location: { other: 'X' } }, { location: { shelf: 'x'.repeat(101) } }]) {
  await a.enqueue({ ...body, ...invalid }).then(() => check(false, 'invalid edit accepted'), () => {});
}
check((await a.read()).pending === 2, 'invalid rows never persisted');
const tab = await openInventory(user, keys);
await Promise.all([a.sync(request, signal), tab.sync(request, signal)]);
check(deliveries.size === 2 && stock === 6 && (await a.read()).pending === 0, 'idempotent sync');
check((await a.exportData(true)).products[0].currentStock === 10, 'daily backup preserved');
await a.enqueue({ type: 'adjustment', reason: 'count_adjustment', productId: 'p', quantity: 4 });
mode = 'conflict';
await a.sync(request, signal);
const { issue } = await a.read();
check(issue.body.expectedStock === 6 && issue.issue, 'adjustment review');
await a.archive(issue.id);
check((await a.exportData()).archived.length === 1 && (await a.read()).pending === 0, 'recoverable rejection');
check(await legacy.syncQueue.count() === 1, 'legacy queue retained');
// Fail at the actual IndexedDB insertion boundary. A failed save must never
// change the optimistic stock or remove the preceding committed edit.
mode = 'online';
await a.enqueue(body);
const add = IDBObjectStore.prototype.add;
IDBObjectStore.prototype.add = function (...args) {
  if (this.name === 'queue') throw new DOMException('Full', 'QuotaExceededError');
  return add.apply(this, args);
};
try {
  await a.enqueue(body).then(() => check(false, 'quota failure expected'), error =>
    check(error.name === 'QuotaExceededError', 'quota error reported'));
} finally { IDBObjectStore.prototype.add = add; }
check((await a.read()).pending === 1 && (await a.read()).products[0].currentStock === 4, 'atomic save');

const wrong = await openInventory(user, { ...keys, queue: key() });
await wrong.sync(request, signal).then(() => check(false, 'wrong key accepted'), error =>
  check(error.name === 'OperationError', 'unreadable edit blocks replay'));
wrong.close();
check((await a.read()).pending === 1, 'unreadable edit retained');

// Simulate a closed tab leaving its lease behind on a browser without Web Locks.
Object.defineProperty(navigator, 'locks', { configurable: true, value: undefined });
await raw.open();
try {
  await raw.table('meta').put({ id: 'sync', until: Date.now() + 60000, token: 'old' });
  await a.sync(request, signal);
  check((await a.read()).pending === 1, 'live lease respected');
  await raw.table('meta').update('sync', { until: 0 });
  await Promise.all([tab.sync(request, signal), a.sync(request, signal)]);
  check((await a.read()).pending === 0 && stock === 4, 'expired lease recovered once');
} finally {
  raw.close();
  delete navigator.locks;
}
await a.enqueue({ ...body, type: 'transfer', reason: 'transfer_in' });
check((await a.read()).products[0].currentStock === 6, 'optimistic transfer in');
const secondId = await a.enqueue({ ...body, type: 'transfer', reason: 'transfer_out' });
check((await a.read()).products[0].currentStock === 4, 'optimistic transfer out');
await a.enqueue({ ...body, type: 'adjustment', reason: 'count_adjustment', quantity: 0 });
check((await a.read()).products[0].currentStock === 0, 'optimistic absolute zero');
mode = 'archived';
await a.sync(request, signal);
const blocked = await a.read();
check(blocked.pending === 3 && blocked.issue.issue.includes('archived'), 'archived product stops FIFO');
await a.archive(blocked.issue.id);
check((await a.read()).pending === 2 && (await a.exportData()).archived.length === 2, 'explicit review only');
check((await a.exportData()).pending[0].id === secondId, 'FIFO order after review');
tab.close();
a.close();
check((await unowned.queue.get(1)).preserved && await unowned.queue.count() === 1, 'unowned queue retained');
unowned.close();
legacy.close();
