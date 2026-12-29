import { test } from 'node:test';
import assert from 'node:assert/strict';
import { productStock } from '../../components/stockPresentation.js';

const stock = (currentStock, maximumStock, minimumStock = 10) =>
  productStock({ currentStock, minimumStock, maximumStock });

test('product cards and details agree at zero and the inclusive low threshold', () => {
  assert.deepEqual(stock(0, 100), { state: 'out', percent: 0 });
  assert.deepEqual(stock(10, 100), { state: 'low', percent: 10 });
  assert.deepEqual(stock(25, 100), { state: 'healthy', percent: 25 });
});

test('stock bar caps only the displayed ratio and suppresses invalid denominators', () => {
  assert.equal(stock(120, 100).percent, 100);
  for (const max of [undefined, null, 0, -1, NaN, Infinity]) {
    assert.deepEqual(stock(10, max), { state: 'low', percent: null });
  }
});

test('missing quantities and thresholds never imply healthy stock', () => {
  assert.deepEqual(stock(null, 50), { state: 'unknown', percent: null });
  assert.equal(stock(2, 50, null).state, 'unknown');
  assert.equal(stock(0, 50, null).state, 'out');
});
