import { loadInventory } from '@/lib/workspace';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { toast } from 'react-hot-toast';
import { useCallback, useEffect, useRef, useState } from 'react';

export default function useInventory(organization) {
  const workspaceFetch = useWorkspaceFetch();
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState({ products: [], movements: [] });
  const current = useRef(null);
  const products = useLiveQuery(() => organization ? undefined : db.products.toArray(), [organization]);
  const movements = useLiveQuery(() => organization ? undefined : db.movements.toArray(), [organization]);

  const syncData = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const { products, movements } = await loadInventory(workspaceFetch, controller.signal);
      if (controller.signal.aborted) return;
      if (organization) {
        setOnline({ products, movements });
        return;
      }
      await db.transaction('rw', db.products, db.movements, async () => {
        await db.products.clear();
        await db.movements.clear();
        await db.products.bulkPut(products);
        await db.movements.bulkPut(movements);
      });
    } catch {
      if (controller.signal.aborted) return;
      if (organization) setFailed(true);
      else toast.error('Could not sync with server. Displaying local data.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [organization, workspaceFetch]);

  useEffect(() => {
    syncData();
    return () => current.current?.abort();
  }, [syncData]);

  return { ...(organization ? online : { products, movements }), loading, failed, refetch: syncData };
}
