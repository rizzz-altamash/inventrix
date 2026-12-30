'use client';

import AccessScreen from '@/components/auth/AccessScreen';
import { usePathname } from 'next/navigation';
import { SessionProvider, signOut, useSession } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { epoch, forgetTab, invalidateTabs, logoutPending, readTab } from '@/lib/offlineSession';

export function lockAndSignOut() {
  forgetTab();
  try {
    localStorage.setItem(logoutPending, '1');
    invalidateTabs();
    window.dispatchEvent(new Event('inventrix-lock'));
  } catch {
    signOut({ callbackUrl: '/auth/signin' });
  }
}

function Lifetime({ children }) {
  const { data, status, update } = useSession();
  useEffect(() => {
    if (status === 'unauthenticated') forgetTab();
    if (!data?.expires) return;
    const remaining = Date.parse(data.expires) - Date.now();
    const expire = () => {
      forgetTab();
      window.location.reload();
    };
    const timer = setTimeout(expire, Math.max(0, remaining));
    const refresh = event => {
      if (Date.parse(data.expires) <= Date.now()) return expire();
      if (navigator.onLine && !document.hidden) {
        if (data.offline) window.location.reload();
        // NextAuth handles visibility in the background. Explicit update()
        // sets status to loading and would unmount the entire workspace.
        else if (event.type === 'online') {
          void update().then(session => {
            if (!session?.user || session.user.selectionId !== data.user.selectionId) expire();
          }).catch(expire);
        }
      }
    };
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('online', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [data, status, update]);
  return children;
}

export default function AuthSessionProvider({ children, landing }) {
  const home = usePathname() === '/';
  const [initial, setInitial] = useState(null);
  const [locked, setLocked] = useState(false);
  const [online, setOnline] = useState(false);
  useEffect(() => {
    // NextAuth v4's refetchWhenOffline only controls polling, not focus.
    const connectivity = () => setOnline(navigator.onLine);
    connectivity();
    window.addEventListener('online', connectivity);
    window.addEventListener('offline', connectivity);
    // next-pwa's Pages Router entry does not run in the App Router.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        console.warn('Offline page reload is unavailable.');
      });
    }
    const lock = () => { forgetTab(); setLocked(true); };
    const changed = event => {
      if (event.key === logoutPending && event.newValue) lock();
      if ((event.key === epoch && event.oldValue) || event.key === null) {
        forgetTab();
        if (!localStorage.getItem(logoutPending)) window.location.reload();
      }
    };
    window.addEventListener('inventrix-lock', lock);
    window.addEventListener('storage', changed);
    try {
      if (localStorage.getItem(logoutPending)) lock();
    } catch { /* Online sessions can operate without offline unlock. */ }
    const tab = !navigator.onLine && readTab();
    setInitial({ session: tab ? { user: tab.user, expires: tab.expires, offline: true } : undefined });
    return () => {
      window.removeEventListener('online', connectivity);
      window.removeEventListener('offline', connectivity);
      window.removeEventListener('inventrix-lock', lock);
      window.removeEventListener('storage', changed);
    };
  }, []);

  useEffect(() => {
    if (!locked) return;
    let disposed = false;
    let running = false;
    async function finish() {
      if (!navigator.onLine || running) return;
      running = true;
      try {
        if (localStorage.getItem(logoutPending)) {
          const result = await signOut({ redirect: false, callbackUrl: '/auth/signin' });
          if (!result?.url || disposed) return;
          localStorage.removeItem(logoutPending);
        }
        if (!disposed) window.location.replace('/auth/signin');
      } catch { /* Remain locked until the server is reachable. */ }
      finally { running = false; }
    }
    finish();
    window.addEventListener('online', finish);
    const retry = setInterval(finish, 15000);
    return () => { disposed = true; clearInterval(retry); window.removeEventListener('online', finish); };
  }, [locked]);

  if (locked) return <main className="p-8 text-center">Inventory locked. Sign-out will finish when connected.</main>;
  // Keep the public page mounted while session and offline state resolve.
  return (
    <>
      {home && landing}
      {initial ? (
        <SessionProvider session={initial.session} refetchOnWindowFocus={online && !initial.session?.offline} refetchWhenOffline={false}>
          <Lifetime>{children}</Lifetime>
        </SessionProvider>
      ) : !home && <AccessScreen />}
    </>
  );
}
