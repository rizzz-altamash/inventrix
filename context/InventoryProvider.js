'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { usePathname, useRouter } from 'next/navigation';
import { destination } from '@/lib/authNavigation';
import { SearchProvider } from './SearchContext';
import { InventoryProvider as Provider } from './InventoryContext';
import useInventory from '../hooks/useInventory';

function Workspace({ user, children }) {
  const inventoryData = useInventory(Boolean(user.organizationAccount));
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
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);

  useEffect(() => {
    if (!publicPage && status !== 'loading' && target !== '/dashboard') router.replace(target);
  }, [publicPage, status, target, router]);

  if (publicPage) return children;
  if (status !== 'authenticated' || target !== '/dashboard') return <p role="status">Checking access...</p>;
  const key = [user.id, user.selectionId, user.organizationId, user.role, user.permissions].join(':');
  return <Workspace key={key} user={user}>{children}</Workspace>;
}
