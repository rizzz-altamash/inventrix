'use client';

import { useMemo, useState, useRef, useEffect } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { useInventoryContext } from '@/context/InventoryContext';
import { useAuth } from '@/hooks/useAuth';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { dashboardCsv } from '@/lib/dashboardCsv';
import Layout from '@/components/Layout/Layout';
import JoiningCode from '@/components/organizations/JoiningCode';
import LoadError from '@/components/LoadError';
import Button from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/Feedback';
import { dashboardSummary } from './summary';
import { Metrics, StockAlerts, RecentActivity, TopProducts } from './Overview';

export default function Dashboard() {
  const workspaceFetch = useWorkspaceFetch();
  const { session } = useAuth();
  const { products, movements, loading, failed, refetch } = useInventoryContext();
  const summary = useMemo(() => products?.some(p => p.stockUncertain)
    ? null : dashboardSummary(products ?? []), [products]);
  const user = session?.user;
  const canExport = user?.role === 'admin' || user?.permissions?.includes('export_data');
  const downloadRequest = useRef(null);
  useEffect(() => () => downloadRequest.current?.abort(), []);
  const [exportLoading, setExportLoading] = useState(false);

  const handleExportReport = async () => {
    if (downloadRequest.current) return;
    if (!navigator.onLine) return toast.error('Connect to download a server report.');
    const controller = new AbortController();
    downloadRequest.current = controller;
    setExportLoading(true);
    try {
      toast.loading('Preparing dashboard report...', { id: 'export-toast' });

      const response = await workspaceFetch('/api/dashboard?export=1', { signal: controller.signal });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const exportData = await response.json();

      // Generate CSV content
      if (controller.signal.aborted) return;
      const csvContent = dashboardCsv(exportData, session.user);

      // Create and download file
      const blob = new Blob(['\uFEFF', csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      
      link.setAttribute('href', url);
      link.setAttribute('download', `dashboard_report_${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      toast.success('Dashboard CSV download started.', { id: 'export-toast' });
    } catch (error) {
      if (controller.signal.aborted) return toast.dismiss('export-toast');
      toast.error('Check your connection and export access.', { id: 'export-toast' });
    } finally {
      downloadRequest.current = null;
      setExportLoading(false);
    }
  };

  if (failed) return <Layout><LoadError label="dashboard" retry={refetch} /></Layout>;
  if (loading || !user || !products || !movements) {
    return <Layout><LoadingState label="Loading dashboard" /></Layout>;
  }

  return (
    <Layout>
      <div className="space-y-4 xl:space-y-5">
        <header className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
          <h1 className="text-page font-semibold leading-tight tracking-tight text-heading">Dashboard</h1>
          <p className="col-span-2 row-start-2 text-sm text-secondary">
            {canExport ? 'Loaded inventory includes pending edits. Online exports use synced records.'
              : 'Loaded inventory includes pending edits.'}
          </p>
          {canExport && <Button loading={exportLoading} onClick={handleExportReport}
            className="col-start-2 row-start-1 min-h-8! gap-1 px-2.5 py-1 text-xs sm:min-h-control! sm:gap-2 sm:px-4 sm:py-2 sm:text-base">
            {!exportLoading && <Download size={17} aria-hidden />}
            {exportLoading ? (
              'Exporting...'
            ) : (
              <span>
                Export<span className="hidden sm:inline"> report</span>
              </span>
            )}
          </Button>}
        </header>
        <JoiningCode user={user} />
        {!summary ? <p role="status">Refresh inventory to confirm stock totals.</p> : <>
          <Metrics summary={summary} products={products.length} movements={movements.length} currency={user.currency} />
          <StockAlerts summary={summary} hasProducts={products.length > 0} />
        </>}
        <div className="grid gap-4 min-[900px]:grid-cols-2 xl:gap-5">
          <RecentActivity movements={movements} />
          {summary && <TopProducts products={summary.top} currency={user.currency} />}
        </div>
      </div>
    </Layout>
  );
}
