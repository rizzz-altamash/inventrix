'use client';

import AccessScreen from '@/components/auth/AccessScreen';
import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import { destination } from '@/lib/authNavigation';
import { SearchProvider } from './SearchContext';
import { InventoryProvider as Provider } from './InventoryContext';
import useInventory from '../hooks/useInventory';
import { ChatHistory } from '@/components/assistant/ChatHistory';

function Workspace({ children }) {
  const inventoryData = useInventory();
  return <SearchProvider><Provider value={inventoryData}>{children}</Provider></SearchProvider>;
}

export default function InventoryProvider({ children }) {
  const { data, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const user = data?.user;
  const publicPage = pathname === '/' || pathname.startsWith('/auth/');
  const target = destination(user);

  useEffect(() => {
    // NextAuth already refreshes other tabs on getSession(). Also discard
    // suspended pages and open forms restored from the back/forward cache.
    const restore = event => { if (event.persisted) window.location.reload(); };
    const navigate = event => {
      if (navigator.onLine || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.('a[href]');
      if (!link || link.origin !== location.origin) return;
      if (!['/dashboard', '/inventory', '/products', '/activities', '/reports', '/settings/backup'].includes(link.pathname)) return;
      // A full navigation can use the worker's precached shell without an RSC request.
      event.preventDefault();
      event.stopPropagation();
      location.assign(link.pathname);
    };
    window.addEventListener('pageshow', restore);
    document.addEventListener('click', navigate, true);
    return () => {
      window.removeEventListener('pageshow', restore);
      document.removeEventListener('click', navigate, true);
    };
  }, []);

  useEffect(() => {
    if (pathname === '/' && status !== 'loading' && data) router.replace(target);
    if (!publicPage && navigator.onLine && status !== 'loading' && target !== '/dashboard') router.replace(target);
  }, [pathname, data, publicPage, status, target, router]);

  // The root layout already renders the landing page outside the session gate.
  if (pathname === '/') return null;
  if (publicPage) return children;
  if (status !== 'loading' && target !== '/dashboard' && !navigator.onLine) {
    return <main className="p-8 text-center">Inventory locked. Reconnect and sign in to unlock this workspace.
      <button className="block mx-auto mt-4 text-indigo-700" onClick={() => location.reload()}>Retry</button>
    </main>;
  }
  if (!user || target !== '/dashboard') return <AccessScreen />;
  const key = [user.id, user.selectionId, user.organizationId, user.role, user.permissions].join(':');
  const content = status === 'authenticated' ? <Workspace key={key}>{children}</Workspace> : <AccessScreen />;
  if (user.organizationAccount && (process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE === 'workspace' ||
      (process.env.NODE_ENV !== 'production' && ['gemini', 'inventory'].includes(process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE)))) {
    return <ChatHistory user={user}>{content}</ChatHistory>;
  }
  return content;
}
