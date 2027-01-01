import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Product from '../../models/Product.js';
import InventoryMovement from '../../models/InventoryMovement.js';
import { productCreate, productPatch } from '../../lib/productRules.js';
import { signedChange, stockAfter, validateMovement } from '../../lib/stockRules.js';

const id = () => new mongoose.Types.ObjectId();
const organizationId = id();
const base = { category: String(id()), sku: ' abc-123 ', name: 'Item', price: 0, costPrice: 0 };

test('form and model accept zero counts, normalize SKU and reject invalid quantities and money', async () => {
  const valid = productCreate.parse({ ...base, minimumStock: '0', currentStock: '0' });
  assert.equal(valid.sku, 'ABC-123');
  assert.equal(valid.currentStock, 0);
  await new Product({ ...valid, organizationId }).validate();
  for (const values of [{ currentStock: -1 }, { minimumStock: 0.3 }, { maximumStock: 10 },
    { minimumStock: Number.MAX_SAFE_INTEGER + 1 }, { price: 1.005 }, { costPrice: 0.004 }, { price: Infinity }, { price: -1 },
    { costPrice: NaN }, { sku: 'A'.repeat(65) }, { sku: 'A/B' }, { name: 'X'.repeat(101) }]) {
    assert.equal(productCreate.safeParse({ ...base, ...values }).success, false);
    await assert.rejects(new Product({ ...base, ...values, organizationId }).validate());
  }
  for (const field of ['totalSold', 'lastSold', 'status', 'currentStock', 'updatedBy'])
    assert.equal(productPatch.safeParse({ [field]: 1 }).success, false);
});

test('movement balances and labels agree across previews and persistence', async () => {
  for (const [type, reason, quantity, newStock, label] of [
    ['in', 'return', 10, 60, '+10'], ['out', 'lost', 10, 40, '-10'],
    ['transfer', 'transfer_in', 10, 60, '+10'], ['transfer', 'transfer_out', 10, 40, '-10'],
    ['adjustment', 'count_adjustment', 0, 0, '-50']
  ]) {
    const row = { type, reason, quantity, newStock, previousStock: 50, organizationId, userId: id(), productId: id() };
    assert.equal(stockAfter(50, row), newStock);
    assert.equal(signedChange(row), label);
    await new InventoryMovement(row).validate();
    await assert.rejects(new InventoryMovement({ ...row, newStock: 99 }).validate());
  }
});

test('2,300 stock transitions match independent arithmetic and reject negative balances', () => {
  const cases = [['in', 'purchase', 1], ['out', 'sale', -1], ['transfer', 'transfer_in', 1],
    ['transfer', 'transfer_out', -1], ['adjustment', 'count_adjustment', 0]];
  for (let stock = 0; stock < 23; stock++) {
    for (let quantity = 0; quantity < 20; quantity++) {
      for (const [type, reason, direction] of cases) {
        const expected = direction ? stock + direction * quantity : quantity;
        const apply = () => stockAfter(stock, { type, reason, quantity });
        if (expected < 0 || (direction && !quantity)) assert.throws(apply);
        else assert.equal(apply(), expected);
      }
    }
  }
});

test('reference, notes, location and expected balance limits are explicit', () => {
  const body = { type: 'adjustment', expectedStock: 0, notes: 'n'.repeat(500), reference: 'r'.repeat(100),
    location: { warehouse: 'W', from: 'A', to: 'B', zone: 'Z', shelf: 'S'.repeat(100) } };
  validateMovement(body);
  for (const patch of [{ notes: body.notes + 'x' }, { reference: body.reference + 'x' },
    { location: { from: 4 } }, { location: { city: 'X' } }, { expectedStock: 1.5 }, { expectedStock: -1 }])
    assert.throws(() => validateMovement({ ...body, ...patch }));
});
