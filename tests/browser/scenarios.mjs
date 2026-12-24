import Dexie, { liveQuery } from 'dexie';
import { openInventory } from '../../lib/db.js';
import { rememberTab, readTab, invalidateTabs } from '../../lib/offlineSession.js';

function check(ok, message) { if (!ok) throw new Error(message); }
const key = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
const keys = { cache: key(), queue: key() };
const user = { id: 'user', organizationAccount: true, organizationId: 'A', role: 'admin', name: 'Admin' };
const session = { user, expires: new Date(Date.now() + 60000).toISOString() };
rememberTab(session, keys);
check(readTab(user).keys.cache === keys.cache, 'same-tab unlock');
check(!readTab({ ...user, role: 'staff' }), 'role mismatch');
invalidateTabs();
check(!readTab(), 'logout lock');
rememberTab({ user, expires: new Date(0).toISOString() }, keys);
check(!readTab(), 'expired unlock');

const legacy = new Dexie('inventoryDB');
legacy.version(1).stores({ syncQueue: '++id' });
await legacy.syncQueue.add({ old: true });
const signal = AbortSignal.timeout(30000);
let stock = 10, mode = 'online';
const deliveries = new Map();
const request = async (url, options) => {
  if (mode === 'offline') throw new TypeError('offline');
  if (options.method === 'POST') {
    check(url === '/api/inventory/movement', 'unexpected queue URL');
    if (mode === 'denied') return Response.json({}, { status: 403 });
    if (mode === 'conflict') return Response.json({ message: 'Stock changed' }, { status: 409 });
    const id = options.headers['Idempotency-Key'];
    if (!deliveries.has(id)) {
      const body = JSON.parse(options.body);
      stock += body.type === 'in' ? body.quantity : -body.quantity;
      deliveries.set(id, { operationId: id, newStock: stock });
    }
    if (mode === 'lost') throw new TypeError('response lost');
    return Response.json(deliveries.get(id));
  }
  return Response.json(url.includes('products')
    ? { products: [{ _id: 'p', name: 'Private inventory', currentStock: stock, costPrice: 55 }] }
    : { movements: [] });
};
let a = await openInventory(user, keys);
await a.sync(request, signal);
const body = { type: 'out', quantity: 2, productId: 'p' };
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
a = await openInventory(user, keys);
check((await a.read()).pending === 2, 'persisted offline writes');
for (const change of [{ organizationId: 'B' }, { id: 'other' }, { organizationAccount: false }]) {
  const other = await openInventory({ ...user, ...change }, keys);
  const state = await other.read();
  check(!state.syncedAt && !state.pending, 'workspace isolation');
  other.close();
}
const staff = await openInventory({ ...user, role: 'staff', permissions: ['view_inventory'] }, { cache: key() });
check(!(await staff.read()).products && !(await staff.read()).pending, 'no admin snapshot or queue for reader');
await staff.exportData().then(() => { throw new Error('unauthorized export'); }, () => {});
staff.close();
const raw = new Dexie('inventrix.v2:user:A');
await raw.open();
check((await raw.table('queue').toArray()).every(r => r.ciphertext && !r.body), 'queue encryption');
check((await raw.table('snapshots').toArray()).every(r => r.ciphertext && !r.products), 'snapshot encryption');
raw.close();
for (mode of ['offline', 'denied', 'lost']) {
  await a.sync(request, signal).then(() => { throw new Error('sync should stop'); }, () => {});
  check((await a.read()).pending === 2, 'preserve pending on ' + mode);
}
mode = 'online';
const tab = await openInventory(user, keys);
await Promise.all([a.sync(request, signal), tab.sync(request, signal)]);
check(deliveries.size === 2 && stock === 6 && (await a.read()).pending === 0, 'idempotent sync');
check((await a.exportData(true)).products[0].currentStock === 10, 'daily backup preserved');
await a.enqueue({ type: 'adjustment', productId: 'p', quantity: 4 });
mode = 'conflict';
await a.sync(request, signal);
const { issue } = await a.read();
check(issue.body.expectedStock === 6 && issue.issue, 'adjustment review');
await a.archive(issue.id);
check((await a.exportData()).archived.length === 1 && (await a.read()).pending === 0, 'recoverable rejection');
check(await legacy.syncQueue.count() === 1, 'legacy queue retained');
tab.close();
a.close();
legacy.close();
