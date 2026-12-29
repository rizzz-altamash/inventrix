import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groups, canNavigate, readCollapsed, sidebarKey } from '../../components/Layout/navigation.js';
import { themeKey } from '../../components/theme/theme.js';
import { syncStatus } from '../../components/syncStatus.js';

const routes = user => groups.flatMap(group => group.links)
  .filter(([, , permission]) => canNavigate(user, permission)).map(([, path]) => path);

test('navigation limits team and reports to eligible administrators', () => {
  assert.deepEqual(routes(null), []);
  assert.deepEqual(routes({ role: 'staff', permissions: ['view_inventory', 'view_reports'] }),
    ['/dashboard', '/products', '/inventory', '/activities', '/settings/backup', '/settings/notifications']);
  assert.deepEqual(routes({ role: 'staff', permissions: ['manage_categories'] }), ['/categories']);
  assert.ok(!routes({ role: 'admin' }).includes('/team'));
  assert.ok(routes({ role: 'admin' }).includes('/reports'));
  assert.equal(routes({ role: 'admin', organizationAccount: true }).length, 9);
});

test('sidebar preference is independent and tolerates unavailable storage', t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  });
  const prefs = new Map([[themeKey, 'dark']]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: key => prefs.get(key) } });
  assert.equal(readCollapsed(), false);
  prefs.set(sidebarKey, '1');
  assert.equal(readCollapsed(), true);
  assert.equal(prefs.get(themeKey), 'dark');
  Object.defineProperty(globalThis, 'localStorage', { get() { throw Error('blocked'); } });
  assert.equal(readCollapsed(), false);
});

test('pending, stale, incomplete and failed snapshots never appear confirmed', () => {
  const ready = { syncedAt: 1, complete: true };
  assert.equal(syncStatus({}), 'Loading');
  assert.equal(syncStatus(ready), 'Synced');
  for (const [state, label] of [
    [{ issue: {}, pending: 2, offline: true }, 'Review required'],
    [{ failed: true }, 'Unavailable'], [{ storageError: true }, 'Unavailable'],
    [{ problem: 'temporary' }, 'Refresh failed'], [{ problem: 'capacity' }, 'Refresh failed'],
    [{ offline: true, pending: 1 }, 'Offline'], [{ syncing: true, pending: 1 }, 'Syncing'],
    [{ pending: 1 }, 'Saved locally'], [{ stale: true }, 'Stale'], [{ complete: false }, 'Stale']
  ]) assert.equal(syncStatus({ ...ready, ...state }), label);
});
