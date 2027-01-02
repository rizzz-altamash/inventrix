import Dexie, { liveQuery } from 'dexie';
import { stockAfter } from '../../lib/stockRules.js';
import { openInventory } from '../../lib/db.js';
import { rememberTab, readTab, forgetTab, invalidateTabs } from '../../lib/offlineSession.js';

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

const longSession = { user, expires: new Date(Date.now() + 48 * 3600000).toISOString() };
const realNow = Date.now;
try {
  const initial = realNow();
  Date.now = () => initial;
  const forgotten = rememberTab(longSession, keys);
  forgetTab();
  check(!forgotten(), 'removed unlock invalidates the running tab');
  const valid = rememberTab(longSession, keys, 1);
  Date.now = () => initial - 1;
  check(!valid() && !readTab(), 'clock before verification blocks offline access');
  Date.now = () => initial + 3600001;
  check(!valid() && !readTab(), 'offline deadline enforced independently of session');
} finally { Date.now = realNow; }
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
      const previousStock = stock;
      stock = stockAfter(stock, body);
      deliveries.set(id, { operationId: id, newStock: stock, movementId: id,
        movement: { ...body, _id: id, previousStock, newStock: stock } });
    }
    if (mode === 'missing') return Response.json({ newStock: stock });
    if (mode === 'lost') throw new TypeError('response lost');
    return Response.json(deliveries.get(id));
  }
  check(url === '/api/inventory/snapshot', 'snapshot request');
  return new Response(JSON.stringify({ key: 'products', offset: 0,
    rows: [{ _id: 'p', name: 'Private inventory', currentStock: stock, costPrice: 55 }] }) +
    '\n{"complete":{"products":1,"movements":0}}\n');
};
let a = await openInventory(user, keys);
check(!await a.readReport(), 'no initial report');
await a.saveReport({ end: '2026-10-31T00:00:00Z', revenue: 123 });
await a.saveReport({ end: '2026-10-30T00:00:00Z', revenue: 456 });
check((await a.readReport()).revenue === 123, 'older response cannot overwrite report');
await a.sync(request, signal);
const original = await a.read();
const frames = [];
for (const [key, count] of [['products', 1500], ['movements', 1100]]) {
  for (let offset = 0; offset < count; offset += 250) {
    const rows = Array.from({ length: Math.min(250, count - offset) }, (_, i) => ({
      _id: String(9999 - offset - i), currentStock: 10, name: 'Fixture'
    }));
    frames.push(JSON.stringify({ key, offset, rows }));
  }
}
const pages = async () => new Response(frames.join('\n') + '\n');
await a.sync(pages, signal).then(() => check(false, 'accepted truncated pages'), () => {});
check((await a.read()).syncedAt === original.syncedAt, 'failed refresh preserves previous snapshot');
frames.push(JSON.stringify({ complete: { products: 1500, movements: 1100 } }));
await a.sync(pages, signal);
const big = await a.read();
check(big.products.length === 1500 && big.movements.length === 1100 && big.complete, 'large snapshot');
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
check((await a.readReport()).revenue === 123, 'encrypted report survives reopen');
check((await a.read()).pending === 2, 'persisted offline writes');
for (const change of [{ organizationId: 'b'.repeat(24) }, { id: '2'.repeat(24) }]) {
  const other = await openInventory({ ...user, ...change }, keys);
  const state = await other.read();
  check(!state.syncedAt && !state.pending, 'workspace isolation');
  check(!await other.readReport(), 'report isolation');
  other.close();
}
const staff = await openInventory({ ...user, role: 'staff', permissions: ['view_inventory'] }, { cache: key() });
check(!(await staff.read()).products && !(await staff.read()).pending, 'no admin snapshot or queue for reader');
await staff.exportData().then(() => { throw new Error('unauthorized export'); }, () => {});
check(!staff.readReport && !staff.saveReport, 'no staff report access');
staff.close();
const raw = new Dexie('inventrix.v2:' + user.id + ':' + user.organizationId);
await raw.open();
check((await raw.table('queue').toArray()).every(r => r.ciphertext && !r.body), 'queue encryption');
check((await raw.table('snapshots').toArray()).every(r => r.ciphertext && !r.products && !r.revenue), 'snapshot encryption');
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
await a.sync((url, opts) => opts.method === 'POST' ? request(url, opts) : new Response('{"error":"capacity"}\n'), signal)
  .then(() => check(false, 'capacity accepted'), error => check(error.capacity, 'capacity classified'));
a.close();
a = await openInventory(user, keys);
const interrupted = await a.exportData();
check(!interrupted.complete && !interrupted.pending.length && interrupted.movements.length === 2 &&
  interrupted.products[0].currentStock === 6, 'replayed history persisted with incomplete coverage');
check((await a.exportData(true)).complete, 'capacity failure preserves daily coverage');
const tab = await openInventory(user, keys);
await Promise.all([a.sync(request, signal), tab.sync(request, signal)]);
check(deliveries.size === 2 && stock === 6 && (await a.read()).pending === 0, 'idempotent sync');
check((await a.exportData(true)).products[0].currentStock === 10, 'daily backup preserved');
await a.enqueue({ type: 'adjustment', reason: 'count_adjustment', productId: 'p', quantity: 4 });
await a.enqueue({ ...body, type: 'adjustment', reason: 'count_adjustment', quantity: 3 });
mode = 'conflict';
await a.sync(request, signal);
check((await tab.read()).blocked === 1, 'later movement blocked across tabs');
const { issue } = await a.read();
check(issue.body.expectedStock === 6 && issue.issue, 'adjustment review');
await a.archive(issue.id);
check((await tab.read()).blocked === 1 && (await a.read()).applied === 0, 'stale dependent count visible');
await a.enqueue(body).then(() => check(false, 'queued behind blocked count'), () => {});
await a.sync(request, signal);
await a.archive((await a.read()).issue.id);
check((await a.exportData()).archived.length === 2 && (await a.read()).pending === 0, 'recoverable rejection');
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
check((await a.read()).pending === 2 && (await a.exportData()).archived.length === 3, 'explicit review only');
check((await a.exportData()).pending[0].id === secondId, 'FIFO order after review');
tab.close();
a.close();
check((await unowned.queue.get(1)).preserved && await unowned.queue.count() === 1, 'unowned queue retained');
unowned.close();
legacy.close();
// A delayed receipt may describe an older stock transition already present in history.
const delayed = await openInventory({ ...user, id: '6'.repeat(24) }, keys);
const oldMovement = { _id: 'old', previousStock: 10, newStock: 8, productId: 'p' };
const newerSnapshot = () => new Response([
  { key: 'products', offset: 0, rows: [{ _id: 'p', name: 'Newer', currentStock: 15 }] },
  { key: 'movements', offset: 0, rows: [oldMovement] },
  { complete: { products: 1, movements: 1 } }
].map(row => JSON.stringify(row)).join('\n') + '\n');
await delayed.sync(newerSnapshot, signal);
const operationId = await delayed.enqueue(body);
const receipt = { operationId, replayed: true, movementId: 'old', newStock: 8 };
await delayed.sync(() => Response.json(receipt), signal)
  .then(() => check(false, 'missing movement accepted'), () => {});
check((await delayed.read()).pending === 1, 'missing evidence retains the pending operation');
await delayed.sync((url, opts) => opts.method === 'POST'
  ? Response.json({ ...receipt, movement: oldMovement }) : new Response(''), signal)
  .then(() => check(false, 'empty snapshot accepted'), () => {});
const newer = await delayed.exportData();
check(newer.products[0].currentStock === 15 && newer.movements.length === 1 && !newer.pending.length,
  'old replay preserves the more recent balance and never duplicates history');
await delayed.sync(newerSnapshot, signal);
check((await delayed.read()).complete, 'complete recovery after a delayed receipt');
delayed.close();

{
  const interruptedUser = { ...user, id: '7'.repeat(24) };
  const fixtureKeys = { cache: btoa('c'.repeat(32)), queue: btoa('q'.repeat(32)) };
  const interrupted = await openInventory(interruptedUser, fixtureKeys);
  const catalog = stock => new Response([
    { key: 'products', offset: 0, rows: [{ _id: 'p', name: 'Concurrent', currentStock: stock },
      { _id: 'b', name: 'Other', currentStock: 10 }] },
    { complete: { products: 2, movements: 0 } }
  ].map(row => JSON.stringify(row)).join('\n') + '\n');
  await interrupted.sync(() => catalog(15), signal);
  const committed = await interrupted.enqueue(body);
  await interrupted.sync((url, opts) => opts.method === 'POST'
    ? Response.json({ ...receipt, operationId: committed, replayed: false, movement: oldMovement })
    : new Response(''), signal).then(() => check(false, 'accepted interrupted stream'), () => {});
  const peerStore = await openInventory(interruptedUser, fixtureKeys);
  interrupted.close();
  const stale = await peerStore.read();
  check(!stale.pending && stale.products[0].stockUncertain, 'unmarked stock ' + stale.products[0].currentStock + ' after commit at 8 with pending ' + stale.pending);
  check(stale.products[0].currentStock === null && !stale.complete, 'hide uncertain balance');
  for (const edit of [body, { ...body, type: 'adjustment', reason: 'count_adjustment' }]) {
    await peerStore.enqueue(edit).then(() => check(false, 'used uncertain stock'),
      error => check(error.message.includes('confirm'), 'expected reconciliation warning'));
  }
  await peerStore.sync(() => new Response(''), signal).catch(() => {});
  check((await peerStore.exportData()).products[0].stockUncertain, 'failed retry retained uncertainty');
  // Keep a separate interrupted workspace for the next Chromium process.
  const restart = await openInventory({ ...user, id: '8'.repeat(24) }, fixtureKeys);
  await restart.sync(() => catalog(15), signal);
  const id = await restart.enqueue(body);
  await restart.sync((url, opts) => opts.method === 'POST'
    ? Response.json({ ...receipt, operationId: id, movement: oldMovement })
    : new Response(''), signal).catch(() => {});
  await restart.enqueue({ ...body, productId: 'b' });
  restart.close();
  const independent = await peerStore.enqueue({ ...body, productId: 'b' });
  check((await peerStore.read()).products[1].currentStock === 8, 'other product usable');
  let posts = 0;
  await peerStore.sync((url, opts) => {
    if (opts.method !== 'POST') return catalog(9);
    posts++;
    check(opts.headers['Idempotency-Key'] === independent, 'committed receipt replayed');
    return Response.json({ operationId: independent, movementId: 'other', newStock: 8,
      movement: { ...oldMovement, productId: 'b', _id: 'other' } });
  }, signal);
  const recovered = await peerStore.read();
  check(posts === 1 && recovered.complete && !recovered.products[0].stockUncertain &&
    recovered.products[0].currentStock === 9, 'authoritative reconciliation');
  await peerStore.enqueue(body);
  peerStore.close();
}
await import('/sync.js');
await window.verifySync({ ...session, user: { ...user, id: '4'.repeat(24) } }, keys);

// A second same-origin browser window owns a separate Dexie connection and tab unlock.
const peerUser = { ...user, id: '5'.repeat(24) };
const peerSession = { user: peerUser, expires: new Date(Date.now() + 60000).toISOString() };
window.peerFixture = { session: peerSession, keys };
const main = await openInventory(peerUser, keys);
mode = 'online';
stock = 10;
const deadline = AbortSignal.timeout(20000);
await main.sync(request, deadline);
await main.enqueue(body);
const nextEvent = () => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(Error('second window timeout')), 6000);
  window.peerEvent = value => { clearTimeout(timer); resolve(value); };
});
let event = nextEvent();
const peer = window.open('/peer', '_blank');
check(peer, 'second window');
try {
  check(await event === 1, 'second window sees pending edit');
  event = nextEvent();
  peer.location.reload();
  check(await event === 1, 'offline profile restores queue after window reload');
  const before = deliveries.size;
  await Promise.all([main.sync(request, deadline), peer.peerStore.sync(request, deadline)]);
  check(deliveries.size === before + 1 && stock === 8, 'two windows commit once');
  event = nextEvent();
  invalidateTabs();
  check(await event === 'locked', 'second window received logout epoch');
} finally {
  peer.close();
  main.close();
}
