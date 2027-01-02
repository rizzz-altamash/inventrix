import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkedMongoUri } from '../../lib/mongoPolicy.js';
import { dependencyDrift } from '../../scripts/check-locked-dependencies.mjs';
import { MovementLedger, financialReport } from '../../lib/financialReport.js';

test('connection policy rejects client timeouts and supports explicit seed enforcement', () => {
  const direct = 'mongodb://127.0.0.1/fixture?tls=true';
  const srv = 'mongodb+srv://fixture.invalid/fixture';
  assert.equal(checkedMongoUri(direct, true), direct);
  assert.equal(checkedMongoUri(srv, false), srv);
  assert.throws(() => checkedMongoUri(srv, true), /explicit/);
  assert.throws(() => checkedMongoUri(direct + '&TimeoutMS=5'), /timeoutMS/);
  assert.throws(() => checkedMongoUri(direct + '&%74imeoutMS=5'), /timeoutMS/);
});

test('direct dependency check catches missing and stale packages', () => {
  const manifest = { dependencies: { a: '*' }, devDependencies: { b: '*' } };
  const lock = { packages: { 'node_modules/a': { version: '1' }, 'node_modules/b': { version: '2' } } };
  assert.deepEqual(dependencyDrift(manifest, lock, name => ({ a: '1', b: '2' })[name]), []);
  assert.deepEqual(dependencyDrift(manifest, lock, name => ({ a: '2' })[name]).map(d => d.name), ['a', 'b']);
});

test('streaming history retains one chain per product and detects gaps and unsafe sales', () => {
  const ledger = new MovementLedger('INR', 1, 5);
  const sale = { productId: 'p', timestamp: 1, type: 'out', reason: 'sale', quantity: 1,
    cost: { currency: 'INR', unitCost: 0.5, unitPrice: 1.01 } };
  const product = { _id: 'p', status: 'active', currentStock: 0, costPrice: 0.5,
    price: 1.01, valuationSince: -1, createdAt: -1 };
  const metrics = () => financialReport([product], ledger, 'INR', 1, 5).keyMetrics;
  ledger.add({ ...sale, timestamp: 5 });
  for (let i = 0; i < 20001; i++) ledger.add({ ...sale, previousStock: i + 1, newStock: i });
  assert.equal(ledger.byProduct.size, 1);
  assert.equal(metrics().revenue, 20201.01);
  assert.equal(metrics().cogs, 10000.5);
  assert.equal(metrics().averageCost, 5000.25);
  ledger.add({ ...sale, previousStock: 2, newStock: 1 });
  assert.equal(metrics().averageCost, null);
  ledger.add({ ...sale, previousStock: Number.MAX_SAFE_INTEGER, quantity: Number.MAX_SAFE_INTEGER, newStock: 0 });
  assert.equal(metrics().revenue, null);
  assert.equal(metrics().cogs, null);
});
