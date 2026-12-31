'use client';

import { inventoryExport } from '@/lib/inventoryExport';
import { useState, useRef, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { useInventoryContext } from '@/context/InventoryContext';
import Layout from '@/components/Layout/Layout';
import { Card, PageHeader, SectionHeader } from '@/components/ui/Surface';
import Button from '@/components/ui/Button';
import { Download, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';

export default function BackupSettingsPage() {
  const { data } = useSession();
  const { exportData, complete, backupAt, syncedAt, pending, loading } = useInventoryContext();
  const downloadRequest = useRef(null);
  useEffect(() => () => downloadRequest.current?.abort(), []);
  const [busy, setBusy] = useState(false);
  const user = data?.user;
  const allowed = user?.role === 'admin' || user?.permissions?.includes('export_data');

  async function download(daily) {
    if (!allowed || !exportData || downloadRequest.current) return;
    const controller = new AbortController();
    downloadRequest.current = controller;
    setBusy(true);
    try {
      const snapshot = await exportData(daily);
      if (controller.signal.aborted) return;
      if (!snapshot) throw new Error('Snapshot unavailable');
      if (!snapshot.complete && !window.confirm('Stock or movement history may be incomplete. Download this unverified snapshot anyway?')) return;
      const blob = new Blob([JSON.stringify(inventoryExport(snapshot, user), null, 2)],
        { type: 'application/json' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.href = url;
      link.download = `inventrix_${user.organizationId}_${daily ? 'daily' : 'local'}_${Date.now()}.json`;
      link.click();
      toast.success('Snapshot download started.');
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch { toast.error('Unable to export this inventory snapshot.'); }
    finally {
      downloadRequest.current = null;
      setBusy(false);
    }
  }

  return (
    <Layout>
      <div className="mx-auto max-w-5xl space-y-5 text-sm leading-6 text-secondary">
        <PageHeader title="Backup & export" description={[user?.organizationName, user?.name].filter(Boolean).join(' / ')} />
        <div className="space-y-1 rounded-panel bg-warning-soft p-panel text-warning">
          <h2 className="flex items-center gap-2 font-semibold"><ShieldAlert size={18} aria-hidden />Protect your backups</h2>
        <p>New snapshots on this device are encrypted. Downloaded JSON files are readable inventory exports, not full system backups. There is no restore action. Store them privately.</p>
        <p>Older shared backups and unsent edits stay separate because their owner cannot be verified.
          Keep browser data intact until any older edits have been reconciled.</p>
        </div>
        {!allowed && <p role="alert" className="text-danger">Your administrator must enable export access to download backups.</p>}
        <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <SectionHeader title="Current device inventory" />
          <p>Last sync: {syncedAt ? new Date(syncedAt).toLocaleString() : 'Not yet available'}. Pending and archived edits are separate when you have movement access. Pending: {pending ?? 0}.</p>
          <p>{complete ? 'Includes all active products and movement history at the last successful refresh.' :
            'Stock or movement history may be incomplete. Refresh before using this export for reconciliation.'}</p>
          <p>Refresh stops above 20,000 records per list or 32 MiB. The prior copy is retained.</p>
          <Button className="mt-auto gap-2 text-sm" disabled={!allowed || !syncedAt || loading || busy} onClick={() => download(false)}><Download size={16} aria-hidden />Export current snapshot</Button>
        </Card>
        <Card className="flex flex-col gap-3">
          <SectionHeader title="Daily snapshot" />
          <p>Saved after a successful inventory refresh at most once every 24 hours. Excludes unsynced edits.</p>
          <p>Last backup: {backupAt ? new Date(backupAt).toLocaleString() : 'Not yet available'}</p>
          <Button className="mt-auto gap-2 text-sm" disabled={!allowed || !backupAt || busy} onClick={() => download(true)}><Download size={16} aria-hidden />Download daily snapshot</Button>
        </Card>
        </div>
      </div>
    </Layout>
  );
}
