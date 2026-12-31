import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { maxRows, pageSize, refreshClock, refreshInterval, syncFailure, workspaceKey, workspaceChanged, loadInventory } from '../../lib/workspace.js';
import { dashboardCsv } from '../../lib/dashboardCsv.js';

test('foreground refresh and temporary recovery use capped backoff and reset on success', () => {
  let now = 0;
  const clock = refreshClock(refreshInterval('60'), () => now);
  assert.equal(refreshInterval(undefined), 300000);
  assert.equal(refreshInterval('1'), 60000);
  assert.equal(clock.due(), true);
  for (const delay of [5000, 10000, 20000, 40000, 60000, 60000]) {
    assert.equal(clock.retry(), delay);
    now += delay - 1;
    assert.equal(clock.due(), false);
    now++;
    assert.equal(clock.due(), true);
  }
  clock.success();
  assert.equal(clock.due(), false);
  assert.equal(clock.retry(), 5000);
  assert.deepEqual([{ status: 503 }, { status: 401 }, { status: 403 }, { workspaceChanged: true },
    { name: 'QuotaExceededError' }, { capacity: true }].map(syncFailure),
  ['temporary', 'authentication', 'permission', 'workspace', 'storage', 'capacity']);
});

test('stale tabs detect account, organization and permission changes', () => {
  const member = { id: 'one', organizationAccount: true, organizationId: 'A',
    role: 'staff', permissions: ['view_inventory'] };
  const request = { headers: new Headers({ 'X-Inventrix-Workspace': workspaceKey(member) }) };
  assert.equal(workspaceChanged(request, member), false);
  for (const change of [{ id: 'two' }, { organizationId: 'B' }, { organizationId: null },
    { organizationAccount: false }, { role: 'admin' }, { permissions: [] }]) {
    assert.equal(workspaceChanged(request, { ...member, ...change }), true);
  }
});

test('partial failures and malformed responses do not masquerade as empty inventory', async () => {
  const signal = new AbortController().signal;
  let history = new Response(null, { status: 503 });
  const request = async (url, options) => {
    assert.equal(options.signal, signal);
    assert.equal(url, '/api/inventory/snapshot');
    return history;
  };
  await assert.rejects(loadInventory(request, signal), /request failed/);
  const page = JSON.stringify({ key: 'products', offset: 0, rows: [{ _id: 'p', name: 'Fixture' }] }) + '\n';
  for (const bad of ['{}', page, page + page.replace('"offset":0', '"offset":1'),
    page + '{"complete":{"products":2,"movements":0}}\n']) {
    history = new Response(bad);
    await assert.rejects(loadInventory(request, signal), /Invalid inventory/);
  }
  history = new Response(page + '{"complete":{"products":1,"movements":0}}\n');
  assert.deepEqual(await loadInventory(request, signal), { products: [{ _id: 'p', name: 'Fixture' }], movements: [] });
});

test('dashboard CSV uses scoped API fields, quotes cells and neutralizes formula prefixes', () => {
  const csv = dashboardCsv({
    stats: { totalValue: 1200 }, categoryDistribution: [], lowStockItems: [],
    recentActivity: [{ type: 'in', productId: { name: 'Tea, "large" box' }, quantity: 3 }],
    topProducts: [{ name: '=fixture', currentStock: 3, totalValue: 1200, costPrice: 'private' }]
  }, { name: 'Test', organizationName: 'Fixture tenant' });
  assert.ok(csv.includes('"Dashboard summary","Fixture tenant"'));
  assert.ok(csv.includes('"Tea, ""large"" box"'));
  assert.ok(csv.includes("'=fixture"));
  assert.ok(csv.includes('"3","1200"'));
  assert.doesNotMatch(csv, /private|undefined/);
});

test('worker upgrade retires only the legacy API cache', async () => {
  const source = file => readFileSync(new URL('../../public/' + file, import.meta.url), 'utf8');
  let activation, completed;
  const deleted = [];
  runInNewContext(source('retire-api-cache.js'), {
    self: { addEventListener(name, listener) { assert.equal(name, 'activate'); activation = listener; } },
    caches: { async delete(key) { deleted.push(key); } }
  });
  activation({ waitUntil(promise) { completed = promise; } });
  await completed;
  assert.deepEqual(deleted, ['apis']);
  assert.match(source('sw.js'), /retire-api-cache\.js/);
  assert.doesNotMatch(source('sw.js'), /cacheName:\s*["']apis["']/);
});

test('X1-013 full row boundary is accepted, overflow is a capacity failure', async () => {
  const signal = new AbortController().signal;
  const frames = [];
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    const rows = Array.from({ length: Math.min(pageSize, maxRows - offset) }, (_, i) =>
      ({ _id: String(maxRows - offset - i).padStart(6, '0') }));
    frames.push(JSON.stringify({ key: 'products', offset, rows }));
  }
  const request = end => () => new Response([...frames, JSON.stringify(end)].join('\n') + '\n');
  const all = await loadInventory(request({ complete: { products: maxRows, movements: 0 } }), signal);
  assert.equal(all.products.length, maxRows);
  await assert.rejects(loadInventory(request({ key: 'products', offset: maxRows, rows: [{ _id: '000000' }] }), signal),
    error => syncFailure(error) === 'capacity');
});
