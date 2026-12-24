import { useEffect, useState, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { liveQuery } from 'dexie';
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
    let store, subscription, timer, running, rerun, last;
    const patch = values => {
      if (!signal.aborted) setState(old => ({ ...old, ...values }));
    };
    let active = () => true;
    const assertActive = () => {
      if (signal.aborted || !active() || Date.parse(latest.current.expires) <= Date.now()) {
        throw new Error('Workspace changed or expired. Reopen inventory.');
      }
    };
    const offline = () => patch({ offline: true, loading: false, failed: !last?.syncedAt });
    function deny(status) {
      forgetTab();
      setState({ failed: true, loading: false });
      controller.abort();
      runner.current = null;
      const target = status === 401 ? '/auth/signin' : '/unauthorized';
      if (location.pathname !== target) location.replace(target);
    }
    async function sync() {
      if (signal.aborted || !store) return;
      if (running) { rerun = true; return; }
      if (!navigator.onLine || session.offline) return offline();
      running = true;
      patch({ syncing: true });
      try {
        await store.sync((...args) => {
          assertActive();
          return request(...args);
        }, AbortSignal.any([signal, AbortSignal.timeout(45000)]));
        patch({ offline: false, failed: false });
      } catch (error) {
        if (signal.aborted) return;
        if ([401, 403].includes(error.status)) return deny(error.status);
        patch({ offline: true, failed: !last?.syncedAt, loading: false });
      } finally {
        running = false;
        patch({ syncing: false });
        if (rerun) { rerun = false; void sync(); }
      }
    }

    async function start() {
      let keys = readTab(user)?.keys;
      if (!keys) {
        if (session.offline) throw new Error('Offline access expired');
        const response = await request('/api/inventory/offline-key', { method: 'POST', signal });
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
        return patch({ failed: true, loading: false, storageError: true });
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
        return patch({ failed: true, loading: false, storageError: true });
      }
      if (signal.aborted) return;
      patch({ storageError: false });
      subscription = liveQuery(store.read).subscribe({
        next: receive, error: () => patch({ failed: true, loading: false })
      });
      runner.current = { sync };
      patch({
        tabOnly, offline: !navigator.onLine || Boolean(session.offline),
        saveMovement: async body => {
          assertActive();
          await store.enqueue(body);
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
      window.addEventListener('online', sync);
      window.addEventListener('offline', offline);
      timer = setInterval(() => {
        if (navigator.onLine && !running && (!last?.syncedAt || (last.pending && !last.issue))) void sync();
      }, 15000);
      await sync();
    }
    start().catch(() => patch({ failed: true, loading: false }));
    return () => {
      controller.abort();
      runner.current = null;
      clearInterval(timer);
      window.removeEventListener('online', sync);
      window.removeEventListener('offline', offline);
      subscription?.unsubscribe();
      store?.close();
    };
  }, [request, attempt]);

  return { ...state, refetch };
}
