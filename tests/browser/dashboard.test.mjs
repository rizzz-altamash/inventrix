import test from 'node:test';
import assert from 'node:assert/strict';
import { dashboardSummary } from '../../app/dashboard/summary.js';

const product = (currentStock, price = 1) => ({
  _id: String(currentStock), name: 'Item ' + currentStock, currentStock, minimumStock: 6, price,
});

test('alert groups include equality at both thresholds and overlap at zero', () => {
  const rows = [0, 3, 4, 6, 7].map(n => product(n));
  const { low, empty, half } = dashboardSummary(rows);
  assert.deepEqual(low, rows.slice(0, 4));
  assert.deepEqual(empty, rows.slice(0, 1));
  assert.deepEqual(half, rows.slice(0, 2));
});

test('selling price ranks four products without mutating provider order or exposing costs', () => {
  const rows = Object.freeze([product(1), product(2, 10.25), product(3), product(4), product(5)]);
  rows[0].costPrice = 999;
  const { top, total } = dashboardSummary(rows);
  assert.equal(total, 33.50);
  assert.deepEqual(top.map(p => p.id), ['2', '5', '4', '3']);
  assert.deepEqual(top[0], { id: '2', name: 'Item 2', value: 20.50, units: 2 });
});

test('empty inventory is distinct from an unavailable valuation', () => {
  assert.deepEqual(dashboardSummary([]), { total: 0, low: [], empty: [], half: [], top: [] });
  const invalid = dashboardSummary([product(5, null)]);
  assert.equal(invalid.total, null);
  assert.equal(invalid.top[0].value, null);
});
