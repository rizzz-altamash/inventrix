'use client';

import { useState } from 'react';
import { useInventoryContext } from '@/context/InventoryContext';
import { CloudCheck, CloudOff, CloudUpload, RefreshCw, TriangleAlert, Clock } from 'lucide-react';
import { Modal } from './ui/Overlays';
import Button from './ui/Button';
import { syncStatus } from './syncStatus';
import toast from 'react-hot-toast';

export function InventoryNotice() {
  const { stale, syncedAt, complete, offline, problem, storageError } = useInventoryContext();
  if (!syncedAt || (complete && !stale && !offline && !storageError)) return null;
  return <div role="status" className="mb-3 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning">
    {storageError ? 'Device storage unavailable. Keep site data intact.' :
      offline ? 'Offline.' : problem === 'capacity' ? 'Inventory exceeds the device sync limit.' :
        problem === 'temporary' ? 'Refresh failed. Retrying automatically.' : 'Refresh pending.'}
    {' '}{complete ? 'Showing the last saved inventory.' : 'Older snapshot may omit products or movements.'}
    {' '}Last refresh {new Date(syncedAt).toLocaleString()}.
  </div>;
}

const states = {
  'Review required': [TriangleAlert, 'text-danger'],
  Unavailable: [TriangleAlert, 'text-danger'],
  'Refresh failed': [TriangleAlert, 'text-danger'],
  Offline: [CloudOff, 'text-warning'],
  Syncing: [RefreshCw, 'text-accent motion-safe:animate-spin'],
  Stale: [Clock, 'text-warning'],
  'Saved locally': [CloudUpload, 'text-warning'],
  Synced: [CloudCheck, 'text-success'],
  Loading: [Clock, 'text-secondary'],
};

export default function SyncManager() {
  const inventory = useInventoryContext();
  const { pending = 0, problem, syncing, offline, syncedAt, issue, refetch, archive, tabOnly, storageError } = inventory;
  const [show, setShow] = useState(false);
  const status = syncStatus(inventory);
  const [Icon, color] = states[status];
  const label = [status, offline && status !== 'Offline' && 'Offline', pending > 0 && (pending + ' pending')].filter(Boolean).join(' / ');

  async function acknowledge() {
    if (!window.confirm('Archive this rejected update without applying it? Review current stock before submitting a replacement.')) return;
    try { await archive(issue.id); }
    catch { toast.error('The blocked update is still on this device.'); }
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-expanded={show} onClick={() => setShow(true)}
        title={'Inventory sync: ' + label} aria-label={'Inventory sync: ' + label}
        className="ui-focus relative flex size-control items-center justify-center gap-2 rounded-control text-sm font-medium text-secondary hover:bg-selected xl:w-auto xl:px-2">
        <Icon aria-hidden size={19} className={color} />
        <span className="hidden xl:inline">{status}</span>
        {pending > 0 && <span className="absolute right-0 top-0 rounded-full bg-warning-soft px-1 text-xs text-warning xl:static">{pending}</span>}
      </button>
      <span role="status" className="sr-only">Inventory sync: {label}</span>
      <Modal open={show} title="Inventory sync" onClose={() => setShow(false)}>
        <div className="space-y-3 text-sm text-secondary">
          <p className="flex items-center gap-2 font-semibold text-heading"><Icon size={18} aria-hidden className={color} />{label}</p>
          <p>Last refresh: {syncedAt ? new Date(syncedAt).toLocaleString() : 'Not yet available'}</p>
          {problem === 'capacity' && <p role="alert">Snapshot exceeds 20,000 records per list or 32 MiB. Refresh stopped without truncation.</p>}
          {problem === 'temporary' && <p>Service unavailable. Automatic retry is enabled.</p>}
          {pending > 0 && <p>Local changes are estimates until confirmed. Return to this account and organization to sync.</p>}
          {storageError && <p role="alert">Cannot open or decrypt local inventory. Check device storage and browser permissions. Keep site data intact to protect unsent edits.</p>}
          {tabOnly && <p>Tab storage unavailable. Keep this page open while offline.</p>}
          {inventory.blocked > 0 && <p role="alert">{inventory.blocked} queued update(s) starting with {inventory.blockedProduct} are blocked and excluded from displayed stock. {issue ? 'Review the rejected update first.' : 'Reconnect to check these updates before adding more.'}</p>}
          {issue && <div className="space-y-2 break-words rounded-xl bg-danger-soft p-3 text-danger">
            <p className="font-semibold">{issue.product} / {issue.body.type} / {issue.body.quantity}</p>
            <p className="whitespace-pre-wrap">{JSON.stringify(issue.body, null, 2)}</p>
            <p>{issue.issue} Later updates are paused for review.</p>
            <button className="ui-focus min-h-control font-semibold underline" onClick={acknowledge}>Archive rejected update</button>
          </div>}
          <Button disabled={syncing} onClick={() => refetch()}>Refresh &amp; sync</Button>
        </div>
      </Modal>
    </>
  );
}
