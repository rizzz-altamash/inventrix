import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { financialReport, withPendingStock } from '../../lib/financialReport.js';
import { activitiesCsv, dashboardCsv } from '../../lib/dashboardCsv.js';
import { alertChange } from '../../lib/stockAlerter.js';
import { stockValue, stockState, isLow } from '../../lib/stockRules.js';

const start = new Date('2026-10-01Z'), end = new Date('2026-10-31Z');
const product = { _id: 'a', name: 'Cable', status: 'active', price: 10, costPrice: 4,
  currentStock: 7, minimumStock: 7, createdAt: new Date(0), valuationSince: new Date(0) };
const sale = { timestamp: start, type: 'out', reason: 'sale', productId: 'a',
  quantity: 3, previousStock: 10, newStock: 7, cost: { unitPrice: 10, unitCost: 4, currency: 'INR' } };
const metrics = (products, rows) => financialReport(products, rows, 'INR', start, end).keyMetrics;

test('period revenue and multiples reconcile, excluding non-sales and the exclusive endpoint', () => {
  const result = metrics([product], [{ ...sale, timestamp: end }, sale, { ...sale, timestamp: new Date(0) }]);
  assert.deepEqual(result, {
    totalValue: 70, inventoryCost: 28, potentialProfit: 42, lowStockCount: 1, outOfStock: 0,
    revenue: 30, cogs: 12, grossProfit: 18, grossMargin: 60, returnedUnits: 0,
    averageCost: 34, gmroi: 18 / 34, turnover: 12 / 34
  });
  for (const reason of ['damaged', 'expired', 'lost']) {
    assert.equal(metrics([product], [{ ...sale, reason }]).revenue, null);
  }
  assert.equal(metrics([{ ...product, price: 25 }], [sale]).revenue, 30);
});

test('unproven history, currency mismatch, returns and archives never produce invented ratios', () => {
  for (const cost of [null, { currency: 'INR', unitCost: 4 }, { ...sale.cost, currency: 'USD' }]) {
    const result = metrics([product], [{ ...sale, cost }]);
    assert.equal(result.revenue, null);
    assert.equal(result.gmroi, null);
  }
  for (const diff of [{ valuationSince: null }, { valuationSince: start }, { currentStock: 3 }]) {
    assert.equal(metrics([{ ...product, ...diff }], [sale]).averageCost, null);
  }
  const archived = metrics([{ ...product, status: 'archived', valuationSince: start }], [sale]);
  assert.equal(archived.revenue, 30);
  assert.equal(archived.totalValue, 0);
  assert.equal(archived.gmroi, null);
  const returned = metrics([{ ...product, currentStock: 10 }], [
    { ...sale, type: 'in', reason: 'return', previousStock: 7, newStock: 10 }, sale]);
  assert.equal(returned.revenue, 30);
  assert.equal(returned.returnedUnits, 3);
  assert.equal(returned.turnover, null);
  assert.equal(financialReport([product], [sale], undefined, start, end).keyMetrics.totalValue, null);
});

test('low stock includes zero and the threshold, with zero as a subset', () => {
  const products = [0, 7, 8].map(currentStock => ({ ...product, currentStock }));
  assert.deepEqual(products.map(isLow), [true, true, false]);
  assert.equal(stockState(0, 0), 'out');
  const result = metrics(products, []);
  assert.equal(result.lowStockCount, 2);
  assert.equal(result.outOfStock, 1);
  const dashboard = ['page.js', 'summary.js', 'Overview.jsx']
    .map(file => readFileSync(new URL('../../app/dashboard/' + file, import.meta.url), 'utf8')).join('\n');
  assert.match(dashboard, /products.filter\(isLow\)/);
  assert.doesNotMatch(dashboard, /change=|trend=|Best sellers|Revenue|product.sales/);
  const csv = dashboardCsv({ stats: { lowStockItems: 2, outOfStock: 1 }, recentActivity: [],
    lowStockItems: products.filter(isLow), topProducts: [], categoryDistribution: [] }, {});
  assert.match(csv, /"Low stock including out of stock","2"/);
  assert.match(csv, /"Out of stock \(subset\)","1"/);
});

test('alert eligibility distinguishes escalation, recovery, suppression and unchanged states', () => {
  assert.equal(alertChange('healthy', 7, 7).stockAlert.state, 'low');
  assert.equal(alertChange('healthy', 0, 0).stockAlert.state, 'out');
  assert.equal(alertChange('low', 0, 7).stockAlert.state, 'out');
  assert.deepEqual(alertChange('low', 5, 7), {});
  assert.deepEqual(alertChange('out', 0, 7), {});
  assert.deepEqual(alertChange('healthy', 1, 7, true), {});
  assert.equal(alertChange('out', 1, 7).stockAlert, null);
  assert.equal(alertChange('low', 8, 7).stockAlert, null);
});

test('fractional cents suppress legacy valuations and valid cents reconcile', () => {
  assert.equal(metrics([{ ...product, price: 1.005 }], []).totalValue, null);
  const result = metrics([{ ...product, price: 0.29, costPrice: 0.09 }], []);
  assert.equal(result.totalValue, 2.03);
  assert.equal(stockValue([{ currentStock: 7, price: 0.29 }]), result.totalValue);
  assert.equal(stockValue([{ currentStock: 1, price: 1.005 }]), null);
  assert.equal(result.potentialProfit, 1.4);
});

test('both exports distinguish the signed adjustment from its target', () => {
  const row = { type: 'adjustment', previousStock: 100, newStock: 60, quantity: 60 };
  assert.match(activitiesCsv([row], String), /"-40","60","100","60"/);
  assert.match(dashboardCsv({ stats: {}, recentActivity: [row], lowStockItems: [], topProducts: [],
    categoryDistribution: [] }, {}), /"-40","60"/);
});

test('activity CSV has eleven quoted fields, preserves dates and Unicode and excludes financial data', () => {
  const row = { timestamp: new Date(), type: 'out', productId: { name: 'चाय, "Tea"\nLarge', sku: 'T1' },
    quantity: 2, previousStock: 2, newStock: 0, reason: null, reference: '  =1+2',
    userId: { name: '@test' }, cost: { unitCost: 12345 } };
  const csv = activitiesCsv([row], () => '28 Dec, 12:00');
  assert.equal(csv.split('\r\n')[1], `"28 Dec, 12:00","out","चाय, ""Tea""\nLarge","T1","-2","","2","0","","'  =1+2","'@test"`);
  for (const prefix of ['+', '-', '=', '@', '\t', '\r']) {
    assert.ok(activitiesCsv([{ reference: prefix + 'x' }], String).includes('"' + "'" + prefix + 'x"'));
  }
});

test('exact margin boundaries and empty reporting evidence', () => {
  const result = financialReport([{ ...product, price: 0.30, costPrice: 0.27 }], [], 'INR', start, end);
  assert.equal(result.profitMarginDistribution[2].Products, 1);
  assert.equal(result.saleCount, 0);
  const empty = financialReport([], [], 'INR', start, end);
  assert.equal(empty.activeCount, 0);
  assert.deepEqual(empty.productValueDistribution, []);
  assert.deepEqual(empty.profitabilityByProduct, []);
});

test('pending changes replace stock only and blocked or reconciled edits never stack', () => {
  const report = financialReport([product], [sale], 'INR', start, end);
  const local = { complete: true, products: [{ ...product, currentStock: 5 }], pending: 1, applied: 1 };
  const next = withPendingStock(report, local);
  assert.equal(next.keyMetrics.totalValue, 50);
  assert.equal(next.productValueDistribution[0].value, 50);
  assert.equal(next.profitabilityByProduct[0].totalProfit, 30);
  assert.equal(next.lowStockProducts[0].currentStock, 5);
  for (const key of ['grossProfit', 'revenue', 'cogs', 'averageCost', 'gmroi', 'turnover']) {
    assert.equal(next.keyMetrics[key], report.keyMetrics[key]);
  }
  for (const change of [{ complete: false }, { pending: 0 }, { issue: {} }, { applied: 0 }]) {
    assert.equal(withPendingStock(report, { ...local, ...change }), report);
  }
});
