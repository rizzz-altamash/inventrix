import { stockAfter, validateMovement } from './stockRules.js';
import Dexie from 'dexie';
import { isInventoryProfile, loadInventory, maxRows } from './workspace.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const day = 86400000;

async function importKey(value) {
  const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  return crypto.subtle.importKey('raw', bytes, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

async function seal(key, label, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt({
    name: 'AES-GCM', iv, additionalData: encoder.encode(label)
  }, key, encoder.encode(JSON.stringify(data)));
  return { iv, ciphertext };
}

async function open(key, label, record) {
  if (!record) return null;
  const bytes = await crypto.subtle.decrypt({
    name: 'AES-GCM', iv: record.iv, additionalData: encoder.encode(label)
  }, key, record.ciphertext);
  return JSON.parse(decoder.decode(bytes));
}

export { stockAfter };

// Never open or infer ownership of the pre-tenancy inventoryDB.
export async function openInventory(user, keys) {
  if (!isInventoryProfile(user)) throw new Error('Select a workspace.');
  const owner = user.id + ':' + user.organizationId;
  const role = user.role;
  const cacheKey = await importKey(keys.cache);
  const queueKey = keys.queue ? await importKey(keys.queue) : null;
  const db = new Dexie('inventrix.v2:' + owner);
  db.version(1).stores({ snapshots: 'id', queue: '++sequence,&id', archived: 'id', meta: 'id' });
  await db.open();
  const cacheId = 'current:' + role;
  const backupId = 'daily:' + role;
  const label = id => owner + ':' + id;
  const snapshot = async id => open(cacheKey, label(id), await db.snapshots.get(id));
  const decode = record => open(queueKey, label(record.id), record);
  const writeSnapshot = async (id, value) => {
    const encrypted = await Dexie.waitFor(seal(cacheKey, label(id), value));
    await db.snapshots.put({ id, ...encrypted });
  };

  const reportId = 'reports:admin';
  async function saveReport(report) {
    await db.transaction('rw', db.snapshots, async () => {
      const previous = await Dexie.waitFor(snapshot(reportId).catch(() => null));
      if (!previous || Date.parse(previous.end) <= Date.parse(report.end)) {
        await writeSnapshot(reportId, report);
      }
    });
  }

  async function read() {
    const [cached, queued] = await db.transaction('r', db.snapshots, db.queue, () => Promise.all([
      db.snapshots.get(cacheId), queueKey ? db.queue.toArray() : []
    ]));
    const data = await open(cacheKey, label(cacheId), cached);
    const edits = await Promise.all(queued.map(decode));
    const pending = [];
    if (data) {
      const products = new Map(data.products.map(product => [product._id, product]));
      for (const edit of edits) {
        const product = products.get(edit.body.productId);
        if (edit.issue || !product || product.stockUncertain) break;
        const previousStock = product.currentStock;
        try {
          validateMovement(edit.body);
          if (edit.body.type === 'adjustment' && previousStock !== edit.body.expectedStock) break;
          product.currentStock = stockAfter(previousStock, edit.body);
        } catch { break; }
        pending.push({ ...edit.body, _id: edit.id, pending: true, timestamp: edit.createdAt,
          previousStock, newStock: product.currentStock, productId: { name: product.name, sku: product.sku },
          userId: { name: user.name } });
      }
      data.movements = [...pending.reverse(), ...data.movements];
    }
    const issue = edits[0]?.issue ? edits[0] : null;
    const blocked = edits.length - pending.length - Number(Boolean(issue));
    return { ...data, applied: pending.length, pending: edits.length, issue, blocked,
      blockedProduct: blocked ? edits[pending.length + Number(Boolean(issue))].product : null };
  }

  async function enqueue(body) {
    if (!queueKey) throw new Error('Stock management access required.');
    return db.transaction('rw', db.queue, db.snapshots, async () => {
      const allowed = ['productId', 'type', 'reason', 'quantity', 'expectedStock', 'notes', 'reference', 'location'];
      if (!body || Object.keys(body).some(key => !allowed.includes(key)))
        throw new Error('Unexpected movement fields.');
      const data = await Dexie.waitFor(read());
      if (data.blocked || data.issue) throw new Error('Review the blocked update before adding more.');
      const product = data.products?.find(item => item._id === body.productId);
      if (!product) throw new Error('Refresh inventory before editing.');
      if (product.stockUncertain) throw new Error('Refresh inventory to confirm this stock balance.');
      if (body.type === 'adjustment' && body.expectedStock !== undefined && body.expectedStock !== product.currentStock)
        throw new Error('Stock changed. Review the count before adjusting.');
      stockAfter(product.currentStock, body);
      const edit = {
        id: crypto.randomUUID(), createdAt: new Date().toISOString(), product: product.name,
        body: body.type === 'adjustment' ? { ...body, expectedStock: product.currentStock } : body
      };
      validateMovement(edit.body);
      const encrypted = await Dexie.waitFor(seal(queueKey, label(edit.id), edit));
      await db.queue.add({ id: edit.id, ...encrypted });
      return edit.id;
    });
  }

  async function acknowledge(record, edit, result) {
    await db.transaction('rw', db.snapshots, db.queue, async () => {
      if (!await db.queue.get(record.sequence)) return;
      const data = await Dexie.waitFor(snapshot(cacheId));
      if (data) {
        const product = data.products.find(p => p._id === edit.body.productId);
        if (!data.movements.some(m => m._id === result.movementId)) {
          // The receipt describes a historical transition, not a new full snapshot.
          if (product && product.currentStock === result.movement.previousStock) {
            product.currentStock = result.newStock;
          } else if (product) {
            // Only a complete inventory stream can establish the current balance.
            product.stockUncertain = true;
            product.currentStock = null;
          }
          // At capacity retain the last history instead of growing it on every retry.
          if (data.movements.length < maxRows) data.movements.unshift(result.movement);
          data.complete = false;
          await writeSnapshot(cacheId, data);
        }
      }
      await db.queue.delete(record.sequence);
    });
  }

  async function archive(id) {
    if (!queueKey) return;
    await db.transaction('rw', db.queue, db.archived, async () => {
      const record = await db.queue.where('id').equals(id).first();
      if (!record || !(await Dexie.waitFor(decode(record))).issue) return;
      await db.archived.put(record);
      await db.queue.delete(record.sequence);
    });
  }

  async function exportData(daily = false) {
    if (role !== 'admin' && !user.permissions?.includes('export_data')) throw new Error('Export access required.');
    if (daily) return snapshot(backupId);
    const [data, queued, archived] = await db.transaction('r', db.snapshots, db.queue, db.archived, () =>
      Promise.all([db.snapshots.get(cacheId), queueKey ? db.queue.toArray() : [], queueKey ? db.archived.toArray() : []]));
    const base = await open(cacheKey, label(cacheId), data);
    if (!base) throw new Error('Inventory unavailable.');
    return { ...base, pending: await Promise.all(queued.map(decode)), archived: await Promise.all(archived.map(decode)) };
  }

  async function drain(request, signal) {
    while (queueKey) {
      signal.throwIfAborted();
      const record = await db.queue.orderBy('sequence').first();
      if (!record) break;
      const edit = await decode(record);
      if (edit.issue) break;
      const response = await request('/api/inventory/movement', {
        method: 'POST', signal, headers: { 'Content-Type': 'application/json', 'Idempotency-Key': edit.id },
        body: JSON.stringify(edit.body)
      });
      signal.throwIfAborted();
      if ([400, 404, 409].includes(response.status)) {
        const issue = (await response.json()).message || 'Review this movement.';
        const encrypted = await seal(queueKey, label(edit.id), { ...edit, issue });
        await db.queue.update(record.sequence, encrypted);
        break;
      }
      if (!response.ok) throw Object.assign(new Error('Sync paused'), { status: response.status });
      const result = await response.json();
      if (result.operationId !== edit.id || !Number.isSafeInteger(result.newStock) ||
          !result.movementId || result.movement?._id !== result.movementId ||
          result.movement.newStock !== result.newStock || !Number.isSafeInteger(result.movement.previousStock)) {
        throw new Error('Missing server acknowledgement');
      }
      await acknowledge(record, edit, result);
    }
    const fresh = await loadInventory(request, signal);
    signal.throwIfAborted();
    const now = Date.now();
    const daily = await snapshot(backupId);
    const saveDaily = !daily?.complete || now - daily.syncedAt >= day;
    const value = { ...fresh, complete: true, owner, syncedAt: now, backupAt: saveDaily ? now : daily.syncedAt };
    signal.throwIfAborted();
    await db.transaction('rw', db.snapshots, async () => {
      await writeSnapshot(cacheId, value);
      if (saveDaily) await writeSnapshot(backupId, value);
      signal.throwIfAborted();
    });
  }

  async function sync(request, signal) {
    // Browser-wide locking keeps each workspace FIFO across tabs. A persisted
    // lease covers browsers without Web Locks. MongoDB receipts guard retries.
    const started = Date.now();
    async function run() {
      signal.throwIfAborted();
      const current = await snapshot(cacheId);
      if (current?.complete && current.syncedAt > started && (!queueKey || !await db.queue.count())) return true;
      await drain(request, signal);
      return true;
    }
    if (navigator.locks) {
      return navigator.locks.request(db.name, { signal }, run);
    }
    const token = crypto.randomUUID();
    const lock = await db.transaction('rw', db.meta, async () => {
      const current = await db.meta.get('sync');
      if (current?.until > Date.now()) return false;
      await db.meta.put({ id: 'sync', until: Date.now() + 60000, token });
      return true;
    });
    if (!lock) return false;
    try { return await run(); }
    finally {
      await db.transaction('rw', db.meta, async () => {
        if ((await db.meta.get('sync'))?.token === token) await db.meta.delete('sync');
      });
    }
  }

  return { read, ...(role === 'admin' && {
    saveReport, readReport: () => snapshot(reportId)
  }), enqueue, sync, archive, exportData, close: () => db.close() };
}
