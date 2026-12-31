import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inventoryExport } from '../../lib/inventoryExport.js';

const admin = { id: 'a', organizationId: 'shop', role: 'admin' };
const staff = { ...admin, role: 'staff', permissions: ['view_inventory', 'export_data'] };
const empty = { owner: 'a:shop', complete: true, products: [], movements: [] };

test('empty snapshots and incomplete legacy coverage retain their actual state', () => {
  const file = inventoryExport(empty, admin);
  assert.deepEqual(file.products, []);
  assert.deepEqual(file.movements, []);
  assert.equal(file.complete, true);
  assert.equal(file.coverage, 'full-at-last-sync');
  assert.equal(inventoryExport({ ...empty, complete: false }, admin).coverage, 'incomplete');
  assert.equal(inventoryExport({ ...empty, complete: false }, admin).complete, false);
});

test('role, owner and record scope are checked before export', () => {
  assert.throws(() => inventoryExport(empty, { ...staff, permissions: [] }));
  assert.throws(() => inventoryExport(empty, { ...admin, id: 'b' }));
  assert.throws(() => inventoryExport(empty, { ...admin, organizationId: 'other' }));
  for (const key of ['products', 'movements']) {
    assert.throws(() => inventoryExport({ ...empty, [key]: [{ organizationId: 'other' }] }, admin));
  }
});

test('pending edits stay separate and internal metadata stays out of files', () => {
  const snapshot = { ...empty, keys: 'private', report: 'private',
    products: [{ currentStock: 4, costPrice: 1.25, stockAlert: 'private', __v: 1 }],
    movements: [{ newStock: 4, cost: { unitCost: 1.25 }, metadata: { ipAddress: 'private' } }],
    pending: [{ body: { type: 'out', quantity: 1 } }], archived: [{ issue: 'Reviewed' }] };
  for (const profile of [admin, staff]) {
    const file = inventoryExport(snapshot, profile);
    assert.doesNotMatch(JSON.stringify(file), /private|__v/);
    assert.equal(file.products[0].currentStock, 4);
    assert.deepEqual(file.pending, snapshot.pending);
    assert.deepEqual(file.archived, snapshot.archived);
    assert.equal(file.products[0].costPrice, profile === admin ? 1.25 : undefined);
    assert.equal(file.movements[0].cost?.unitCost, profile === admin ? 1.25 : undefined);
  }
});
