'use client';

import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useInventoryContext } from '@/context/InventoryContext';
import Layout from '@/components/Layout/Layout';
import Button from '@/components/ui/Button';
import toast from 'react-hot-toast';

export default function BackupSettingsPage() {
  const { data } = useSession();
  const { exportData, complete, backupAt, syncedAt, pending, loading } = useInventoryContext();
  const [busy, setBusy] = useState(false);
  const user = data?.user;
  const allowed = user?.role === 'admin' || user?.permissions?.includes('export_data');

  async function download(daily) {
    if (!allowed || !exportData || busy) return;
    setBusy(true);
    try {
      const snapshot = await exportData(daily);
      if (!snapshot) throw new Error('Snapshot unavailable');
      if (!snapshot.complete && !window.confirm('This older backup may be incomplete. Download anyway?')) return;
      const blob = new Blob([JSON.stringify({ ...snapshot, exportedAt: new Date().toISOString() }, null, 2)],
        { type: 'application/json' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = `inventrix_${user.organizationId}_${daily ? 'daily' : 'local'}_${Date.now()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Unable to export this inventory snapshot.'); }
    finally { setBusy(false); }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl space-y-5 text-slate-700">
        <h1 className="text-2xl font-bold text-slate-900">Backup &amp; export</h1>
        <p className="break-words">{user?.organizationName} / {user?.name}</p>
        <p>New snapshots on this device are encrypted. Downloaded JSON files are readable. Store them privately.</p>
        <p>Older shared backups and unsent edits stay separate because their owner cannot be verified.
          Keep browser data intact until any older edits have been reconciled.</p>
        {!allowed && <p role="alert">Your administrator must enable export access to download backups.</p>}
        <section className="space-y-3 rounded-2xl border bg-white p-6">
          <h2 className="text-lg font-semibold">Current device inventory</h2>
          <p>Includes the last local snapshot, plus separate pending and archived edits. Pending: {pending ?? 0}.</p>
          <p>{complete ? 'Includes all active products and movement history at the last successful refresh.' :
            'Coverage unverified. Earlier snapshots may include only 1,000 products and 1,000 movements.'}</p>
          <p>Refresh stops above 20,000 records per list or 32 MiB. The prior copy is retained.</p>
          <Button disabled={!allowed || !syncedAt || loading || busy} onClick={() => download(false)}>Export current snapshot</Button>
        </section>
        <section className="space-y-3 rounded-2xl border bg-white p-6">
          <h2 className="text-lg font-semibold">Daily snapshot</h2>
          <p>Saved after a successful inventory refresh at most once every 24 hours. Excludes unsynced edits.</p>
          <p>Last backup: {backupAt ? new Date(backupAt).toLocaleString() : 'Not yet available'}</p>
          <Button disabled={!allowed || !backupAt || busy} onClick={() => download(true)}>Download daily snapshot</Button>
        </section>
      </div>
    </Layout>
  );
}
