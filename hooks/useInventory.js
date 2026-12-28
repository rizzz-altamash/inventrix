import { useEffect, useState, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { liveQuery } from 'dexie';
import { refreshClock, refreshInterval, syncFailure } from '@/lib/workspace';
import { openInventory } from '@/lib/db';
import { readTab, rememberTab, forgetTab } from '@/lib/offlineSession';
import useWorkspaceFetch from './useWorkspaceFetch';

export default function useInventory() {
  const { data } = useSession();
  const request = useWorkspaceFetch();
  const latest = useRef(data);
  latest.current = data;
  const [state, setState] = useState({ loading: true });
  const [attempt, setAttempt] = useState(0);
  const runner = useRef(null);
  const refetch = useCallback(() => {
    if (runner.current) return runner.current.sync();
    setAttempt(n => n + 1);
  }, []);

  useEffect(() => {
    const session = latest.current;
    const user = session.user;
    const controller = new AbortController();
    const { signal } = controller;
    let store, subscription, timer, running, rerun, last, blocked, starting;
    const interval = refreshInterval(process.env.NEXT_PUBLIC_INVENTORY_REFRESH_SECONDS);
    const clock = refreshClock(interval);
    const visible = () => !document.hidden && navigator.onLine && !session.offline;
    const storage = () => {
      blocked = true;
      runner.current = null;
      patch({ storageError: true, stale: true, loading: false, failed: !last?.syncedAt });
    };
    const patch = values => {
      if (!signal.aborted) setState(old => ({ ...old, ...values }));
    };
    let active = () => true;
    const assertActive = () => {
      if (signal.aborted || !active() || Date.parse(latest.current.expires) <= Date.now()) {
        throw Object.assign(new Error('Workspace changed or expired. Reopen inventory.'), { workspaceChanged: true });
      }
    };
    const offline = () => patch({ offline: true, stale: true, loading: false, failed: !last?.syncedAt });
    function deny(status) {
      forgetTab();
      setState({ failed: true, loading: false });
      controller.abort();
      runner.current = null;
      const target = status === 401 ? '/auth/signin' : '/unauthorized';
      if (location.pathname !== target) location.replace(target);
    }
    function failure(error) {
      if (signal.aborted) return;
      const reason = syncFailure(error);
      if (reason === 'authentication' || reason === 'permission') return deny(error.status);
      if (reason === 'workspace') return deny(409);
      if (reason === 'storage') return storage();
      if (reason === 'capacity') clock.success();
      else clock.retry();
      patch({ offline: !navigator.onLine, problem: reason, stale: true,
        failed: !last?.syncedAt, loading: false });
    }
    async function sync() {
      if (signal.aborted || blocked || !store) return;
      if (running) { rerun = true; return; }
      if (!navigator.onLine || session.offline) return offline();
      if (document.hidden) return;
      running = true;
      patch({ syncing: true });
      try {
        const done = await store.sync((...args) => {
          assertActive();
          return request(...args);
        }, AbortSignal.any([signal, AbortSignal.timeout(45000)]));
        if (!done) { clock.retry(); patch({ stale: true }); return; }
        clock.success();
        patch({ offline: !navigator.onLine, failed: false, stale: !navigator.onLine, problem: null });
      } catch (error) {
        failure(error);
      } finally {
        running = false;
        patch({ syncing: false });
        if (rerun) { rerun = false; void sync(); }
      }
    }

    async function start() {
      let keys = readTab(user)?.keys;
      if (!keys) {
        if (!navigator.onLine || session.offline) return offline();
        if (document.hidden) return;
        const response = await request('/api/inventory/offline-key', { method: 'POST', signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) });
        if (signal.aborted) return;
        if ([401, 403].includes(response.status)) return deny(response.status);
        if (!response.ok) throw new Error('Cannot unlock inventory');
        keys = await response.json();
      }
      if (signal.aborted) return;
      let tabOnly = false;
      try { active = rememberTab(session, keys); } catch { tabOnly = true; }
      try {
        store = await openInventory(user, keys);
      } catch {
        return storage();
      }
      if (signal.aborted) return store.close();
      const receive = value => {
        last = value;
        patch({ ...value, loading: !value.syncedAt && navigator.onLine && !session.offline,
          failed: !value.syncedAt && (!navigator.onLine || session.offline) });
      };
      try { receive(await store.read()); }
      catch {
        // Never discard unreadable pending edits or silently reset the database.
        return storage();
      }
      if (signal.aborted) return;
      patch({ storageError: false });
      subscription = liveQuery(store.read).subscribe({
        next: receive, error: storage
      });
      runner.current = { sync };
      patch({
        tabOnly, offline: !navigator.onLine || Boolean(session.offline),
        saveMovement: async body => {
          assertActive();
          try { await store.enqueue(body); }
          catch (error) {
            if (syncFailure(error) === 'storage') storage();
            throw error;
          }
          void sync();
        },
        archive: async id => { assertActive(); await store.archive(id); void sync(); },
        exportData: async daily => {
          assertActive();
          const snapshot = await store.exportData(daily);
          assertActive();
          return snapshot;
        }
      });
      if (visible()) await sync();
    }
    async function tick(event) {
      if (signal.aborted || blocked || starting || running) return;
      if (last?.syncedAt && Date.now() - last.syncedAt > interval) patch({ stale: true });
      if (!visible() || (!event && !clock.due())) return;
      if (store) return sync();
      starting = true;
      try { await start(); } catch (error) { failure(error); }
      finally { starting = false; }
    }
    window.addEventListener('online', tick);
    window.addEventListener('offline', offline);
    document.addEventListener('visibilitychange', tick);
    timer = setInterval(tick, 5000);
    starting = true;
    start().catch(failure).finally(() => { starting = false; });
    return () => {
      controller.abort();
      runner.current = null;
      clearInterval(timer);
      window.removeEventListener('online', tick);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('offline', offline);
      subscription?.unsubscribe();
      store?.close();
    };
  }, [request, attempt]);

  return { ...state, refetch };
}
