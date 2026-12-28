'use client';

import { useState } from 'react';
import { useInventoryContext } from '@/context/InventoryContext';
import { CloudIcon, CloudArrowUpIcon, ExclamationCircleIcon, NoSymbolIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

export function InventoryNotice() {
  const { stale, syncedAt, complete, offline, problem, storageError } = useInventoryContext();
  if (!syncedAt || (complete && !stale && !offline && !storageError)) return null;
  return <div role="status" className="mb-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-950">
    {storageError ? 'Device storage unavailable. Keep site data intact.' :
      offline ? 'Offline.' : problem === 'capacity' ? 'Inventory exceeds the device sync limit.' :
        problem === 'temporary' ? 'Refresh failed. Retrying automatically.' : 'Refresh pending.'}
    {' '}{complete ? 'Showing the last saved inventory.' : 'Older snapshot may omit products or movements.'}
    {' '}Last refresh {new Date(syncedAt).toLocaleString()}.
  </div>;
}

export default function SyncManager() {
  const { pending = 0, stale, complete, problem, syncing, offline, syncedAt, issue, failed, refetch, archive, tabOnly, storageError } = useInventoryContext();
  const [show, setShow] = useState(false);
  const Icon = issue || failed ? ExclamationCircleIcon : offline ? NoSymbolIcon : pending || syncing ? CloudArrowUpIcon : CloudIcon;
  const status = issue ? 'Review required' : failed ? 'Unavailable' : offline ? 'Offline' :
    syncing ? 'Syncing' : stale || (syncedAt && !complete) ? 'Stale' : pending ? 'Saved locally' : syncedAt ? 'Synced' : 'Loading';
  const color = issue || failed ? 'bg-rose-700' : offline || stale || pending ? 'bg-amber-800' : 'bg-indigo-700';

  async function acknowledge() {
    if (!window.confirm('Archive this rejected update without applying it? Review current stock before submitting a replacement.')) return;
    try { await archive(issue.id); }
    catch { toast.error('The blocked update is still on this device.'); }
  }

  return (
    <aside className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2 text-sm">
      {show && (
        <section className="max-h-[65vh] w-80 max-w-[90vw] space-y-3 overflow-auto rounded-2xl border border-slate-200 bg-white p-4 text-slate-800 shadow-xl">
          <h2 className="font-semibold">Inventory sync</h2>
          <p>Last refresh: {syncedAt ? new Date(syncedAt).toLocaleString() : 'Not yet available'}</p>
          {problem === 'capacity' && <p role="alert">Snapshot exceeds 20,000 records per list or 32 MiB. Refresh stopped without truncation.</p>}
          {problem === 'temporary' && <p>Service unavailable. Automatic retry is enabled.</p>}
          {pending > 0 && <p>Local changes are estimates until confirmed. Return to this account and organization to sync.</p>}
          {storageError && <p role="alert">Cannot open or decrypt local inventory. Check device storage and browser permissions. Keep site data intact to protect unsent edits.</p>}
          {tabOnly && <p>Tab storage unavailable. Keep this page open while offline.</p>}
          {issue && <div className="space-y-2 break-words rounded-xl bg-rose-50 p-3 text-rose-900">
            <p className="font-semibold">{issue.product} / {issue.body.type} / {issue.body.quantity}</p>
            <p className="whitespace-pre-wrap">{JSON.stringify(issue.body, null, 2)}</p>
            <p>{issue.issue} Later updates are paused for review.</p>
            <button className="font-semibold underline" onClick={acknowledge}>Archive rejected update</button>
          </div>}
          <div className="flex justify-between">
            <button className="font-semibold text-indigo-700" disabled={syncing} onClick={() => refetch()}>Refresh &amp; sync</button>
            <button onClick={() => setShow(false)}>Close</button>
          </div>
        </section>
      )}
      <button aria-expanded={show} onClick={() => setShow(!show)}
        className={`flex items-center gap-2 rounded-full px-4 py-2 font-medium text-white shadow-lg ${color}`}>
        <Icon className="size-5" />
        <span role="status">{status}{pending > 0 && ` / ${pending} pending`}</span>
      </button>
    </aside>
  );
}
