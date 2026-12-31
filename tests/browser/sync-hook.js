import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import useInventory from '../../hooks/useInventory.js';

window.verifySync = async function(session, keys) {
  window.syncSession = session;
  const original = window.fetch;
  let calls = 0, state;
  window.fetch = async (url, options) => {
    if (url === '/api/inventory/offline-key') return Response.json(keys);
    if (url !== '/api/inventory/snapshot' || !options.headers.has('X-Inventrix-Workspace')) {
      throw new Error('Unexpected request');
    }
    calls++;
    if (calls === 2) return new Response(null, { status: 503 });
    return new Response(JSON.stringify({ key: 'products', offset: 0,
      rows: [{ _id: 'p', currentStock: calls }] }) + '\n{"complete":{"products":1,"movements":0}}\n');
  };
  function Inventory() {
    state = useInventory();
    return null;
  }
  async function until(predicate, label) {
    for (let i = 0; i < 350; i++) {
      if (predicate()) return;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw Error(label + ' calls=' + calls + ' problem=' + state?.problem);
  }
  const root = createRoot(document.createElement('div'));
  try {
    root.render(createElement(Inventory));
    await until(() => state?.products?.[0]?.currentStock === 1 && !state.syncing, 'initial sync');
    await state.refetch();
    await until(() => state.stale && state.problem === 'temporary', 'temporary failure');
    if (state.offline || state.failed || state.products[0].currentStock !== 1) throw Error('lost healthy snapshot');
    await until(() => state.products[0].currentStock === 3 && !state.stale, 'automatic retry');
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await state.refetch();
    if (calls !== 3) throw Error('request while hidden');
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
    await until(() => state.products[0].currentStock === 4 && !state.syncing, 'foreground');
    window.dispatchEvent(new Event('online'));
    await until(() => state.products[0].currentStock === 5, 'reconnect');
  } finally {
    root.unmount();
    window.fetch = original;
    delete window.syncSession;
  }
};
