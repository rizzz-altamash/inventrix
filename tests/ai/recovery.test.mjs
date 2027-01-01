import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import { readFileSync } from 'node:fs';
import { probeUntilReady, connectionMessage } from '../../components/assistant/recovery.js';

const response = (status, hint) => new Response(null, {
  status, headers: hint ? { 'Retry-After': hint } : {}
});

function fixture(t, send) {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 });
  const controller = new AbortController();
  const attempts = [];
  const starts = [];
  const result = probeUntilReady((url, options) => {
    assert.equal(url, '/api/ai/ready');
    assert.equal(options.body, undefined);
    assert.equal(options.cache, 'no-store');
    starts.push(Date.now());
    return send(starts.length, options.signal);
  }, controller.signal, i => attempts.push(i));
  const tick = async ms => {
    t.mock.timers.tick(ms);
    await setImmediate();
  };
  return { result, attempts, starts, controller, tick };
}

const seconds = [0, 3, 7, 12, 18, 25, 33, 45, 60, 78, 85];
for (const ready of [60, 78, 79, 85, 95]) {
  test('cold start at ' + ready + 's with probe latency', async t => {
    let active = false;
    const { result, starts, tick } = fixture(t, () => {
      assert.equal(active, false);
      active = true;
      const available = Date.now() >= ready * 1000;
      return new Promise(resolve => setTimeout(() => {
        active = false;
        resolve(response(available ? 204 : 503));
      }, 500));
    });
    for (let i = 0; i < 180; i++) await tick(500);
    assert.equal((await result)?.status, ready <= 85 ? 204 : undefined);
    assert.equal(starts.at(-1), (ready <= 78 ? ready : 85) * 1000);
    assert.ok(starts.length <= 11);
  });
}

test('final probe exhausts deadline and cannot accept late success', async t => {
  const { result, starts, tick } = fixture(t, n => n < 11 ? response(503) :
    new Promise(resolve => setTimeout(() => resolve(response(204)), 5000)));
  await setImmediate();
  for (let i = 1; i <= 90; i++) await tick(1000);
  assert.equal(await result, null);
  assert.equal(starts.length, 11);
});

test('cancellation aborts an active probe without replay', async t => {
  const { result, controller, starts } = fixture(t, (_, signal) => new Promise((_, reject) =>
    signal.addEventListener('abort', () => reject(signal.reason))));
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
  assert.deepEqual(starts, [0]);
});
for (const success of [1, 2, 5, 7, 10, 11, null]) {
  test('readiness success at probe ' + (success ?? 'never'), async t => {
    const { result, starts, attempts, tick } = fixture(t, n =>
      response(n === success ? 204 : [502, 503, 504, 408][n % 4]));
    await setImmediate();
    const count = success ?? 11;
    for (let i = 1; i < count; i++) {
      await tick((seconds[i] - seconds[i - 1]) * 1000 - 1);
      assert.equal(starts.length, i);
      await tick(1);
    }
    assert.equal((await result)?.status, success ? 204 : undefined);
    const indices = Array.from({ length: count }, (_, i) => i);
    assert.deepEqual(attempts, count === 1 ? [] : indices);
    assert.deepEqual(starts, indices.map(i => seconds[i] * 1000));
    await tick(100000);
    assert.equal(starts.length, count);
  });
}

test('authentication, validation, quota and configuration errors stop immediately', async t => {
  for (const status of [400, 401, 403, 404, 409, 410, 422, 424, 429, 500]) {
    const { result, starts, attempts } = fixture(t, () => response(status, '60'));
    assert.deepEqual(attempts, []);
    const res = await result;
    assert.equal(res.status, status);
    assert.equal(res.headers.get('retry-after'), '60');
    assert.deepEqual(starts, [0]);
    t.mock.timers.reset();
  }
});

test('network failure and a timed-out probe recover without overlapping attempts', async t => {
  const { result, starts, tick } = fixture(t, (n, signal) => {
    if (n === 1) throw new TypeError('connection refused');
    if (n === 2) return new Promise((resolve, reject) =>
      signal.addEventListener('abort', () => reject(signal.reason)));
    return response(204);
  });
  await tick(3000);
  await tick(5000);
  await tick(3000);
  assert.equal((await result).status, 204);
  assert.deepEqual(starts, [0, 3000, 11000]);
});

test('Retry-After can extend the delay but cannot extend the recovery deadline', async t => {
  const { result, starts, tick } = fixture(t, n => response(503, n === 1 ? '6' : '85'));
  await setImmediate();
  await tick(5999);
  assert.equal(starts.length, 1);
  await tick(1);
  assert.equal(await result, null);
  assert.deepEqual(starts, [0, 6000]);
});

test('resume after sleep cannot start a late probe', async t => {
  const { result, starts, tick } = fixture(t, () => response(503));
  await setImmediate();
  await tick(90001);
  assert.equal(await result, null);
  assert.deepEqual(starts, [0]);
});

test('cancellation clears scheduled retry', async t => {
  const { result, starts, controller, tick } = fixture(t, () => response(503));
  await setImmediate();
  controller.abort();
  await assert.rejects(result, { name: 'AbortError' });
  await tick(10000);
  assert.deepEqual(starts, [0]);
});

test('retry copy and Vercel route budgets', () => {
  assert.equal(connectionMessage(10), 'Making a final effort to connect...');
  for (const [route, seconds] of [['ready', 10], ['chat', 60]]) {
    const file = readFileSync(new URL('../../app/api/ai/' + route + '/route.js', import.meta.url), 'utf8');
    assert.ok(file.includes('export const maxDuration = ' + seconds + ';'));
  }
});
