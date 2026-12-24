import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../lib/db';
import { toast } from 'react-hot-toast';
import { useCallback, useEffect, useRef, useState } from 'react';

export default function useInventory(organization) {
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState({ products: [], movements: [] });
  const current = useRef(null);
  const products = useLiveQuery(() => organization ? undefined : db.products.toArray(), [organization]);
  const movements = useLiveQuery(() => organization ? undefined : db.movements.toArray(), [organization]);

  const syncData = useCallback(async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const options = { signal: controller.signal, cache: 'no-store' };
    setLoading(true);
    try {
      const responses = await Promise.all([
        fetch('/api/products?limit=1000', options),
        fetch('/api/inventory/movement?limit=1000', options)
      ]);
      if (responses.some(response => !response.ok)) throw new Error('Sync failed');
      const [items, history] = await Promise.all(responses.map(response => response.json()));
      if (controller.signal.aborted) return;
      if (organization) {
        setOnline({ products: items.products, movements: history.movements });
        return;
      }
      await db.transaction('rw', db.products, db.movements, async () => {
        await db.products.clear();
        await db.movements.clear();
        await db.products.bulkPut(items.products);
        await db.movements.bulkPut(history.movements);
      });
    } catch {
      if (!controller.signal.aborted) toast.error(organization
        ? 'Could not load organization inventory. Check your connection.'
        : 'Could not sync with server. Displaying local data.');
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [organization]);

  useEffect(() => {
    syncData();
    return () => current.current?.abort();
  }, [syncData]);

  return { ...(organization ? online : { products, movements }), loading, refetch: syncData };
}
