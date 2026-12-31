'use client';

import { reasons, signedChange } from '@/lib/stockRules';

import LoadError from '@/components/LoadError';
import { useInventoryContext } from '@/context/InventoryContext';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, SlidersHorizontal, Clock, Download, ListFilter, ChevronRight } from 'lucide-react';
import { Modal } from '@/components/ui/Overlays';
import { Badge, Card, PageHeader } from '@/components/ui/Surface';
import Layout from '../../components/Layout/Layout';
import Button from '../../components/ui/Button';
import Input, { SearchInput, Select } from '../../components/ui/Input';
import { Pagination } from '@/components/ui/Data';
import { MetricCard } from '@/components/ui/Surface';
import { Drawer } from '@/components/ui/Overlays';
import { EmptyState, LoadingState } from '@/components/ui/Feedback';
import { toast } from 'react-hot-toast';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { activitiesCsv } from '../../lib/dashboardCsv';
import { formatDate } from '../../lib/utils';

const types = {
  in: ['Stock in', ArrowDownLeft, 'bg-success-soft text-success'],
  out: ['Stock out', ArrowUpRight, 'bg-danger-soft text-danger'],
  adjustment: ['Adjustment', SlidersHorizontal, 'bg-selected text-accent'],
  transfer: ['Transfer', ArrowRightLeft, 'bg-info-soft text-info'],
};

function ActivityCard({ activity, onClick }) {
  const [title, Icon, tone] = types[activity.type] ?? ['Movement', Clock, 'bg-surface-secondary'];
  return <button type="button" onClick={() => onClick(activity)} aria-haspopup="dialog"
    className="ui-focus flex w-full items-center gap-3 p-4 text-left text-sm hover:bg-surface-secondary">
    <span className={'grid size-9 shrink-0 place-items-center rounded-control ' + tone}><Icon size={18} aria-hidden /></span>
    <span className="min-w-0 flex-1 space-y-1 [overflow-wrap:anywhere]">
      <span className="flex flex-wrap items-center gap-2 font-semibold text-heading">
        {activity.productId?.name || 'Unknown product'}
        {activity.pending && <Badge tone="warning">Pending sync</Badge>}
      </span>
      <span className="block text-xs text-secondary">{activity.productId?.sku || 'N/A'} &middot; {title} &middot; {signedChange(activity)} units</span>
      <span className="block text-xs text-secondary">{activity.userId?.name || 'System'} &middot; {formatDate(activity.timestamp)}</span>
      {activity.notes && <span className="block text-xs text-secondary">{activity.notes}</span>}
      <span className="numeric block text-heading sm:hidden">{activity.previousStock} &rarr; {activity.newStock} {activity.reason?.replaceAll('_', ' ')}</span>
    </span>
    <span className="numeric hidden max-w-[35%] text-right font-semibold text-heading sm:block">
      {activity.previousStock} &rarr; {activity.newStock}
      <span className="block text-xs font-normal capitalize text-secondary">{activity.reason?.replaceAll('_', ' ')}</span>
    </span>
    <ChevronRight size={16} aria-hidden className="shrink-0 text-muted" />
  </button>;
}

function ActivityDetailModal({ activity, isOpen, onClose }) {
  if (!activity) return null;
  const rows = [
    ['Product', activity.productId?.name || 'Unknown product'], ['SKU', activity.productId?.sku || 'N/A'],
    ['Change', signedChange(activity) + ' units'], ['Previous stock', activity.previousStock],
    ['New stock', activity.newStock], ['Reason', activity.reason?.replaceAll('_', ' ')],
    ['Reference', activity.reference], ['Notes', activity.notes],
    ['Performed by', activity.userId?.name || 'System'], ['Date and time', formatDate(activity.timestamp)]
  ];
  return <Modal open={isOpen} onClose={onClose} title={types[activity.type]?.[0] || 'Movement'}>
    {activity.pending && <Badge tone="warning">Pending sync</Badge>}
    <dl className="divide-y divide-divider text-sm">
      {rows.map(([label, value]) => value != null && value !== '' && <div key={label} className="flex justify-between gap-3 py-3">
        <dt className="text-secondary">{label}</dt>
        <dd className="max-w-[65%] whitespace-pre-wrap text-right font-medium text-heading [overflow-wrap:anywhere]">{value}</dd>
      </div>)}
    </dl>
  </Modal>;
}

const FilterPanel = ({ isOpen, onClose, filters, onFiltersChange }) => {
  const [localFilters, setLocalFilters] = useState(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleApply = () => {
    onFiltersChange(localFilters);
    onClose();
  };

  const handleReset = () => {
    const resetFilters = {
      type: '',
      reason: '',
      userId: '',
      dateFrom: '',
      dateTo: ''
    };
    setLocalFilters(resetFilters);
  };

  return (
    <Drawer open={isOpen} onClose={onClose} title="Filter Activities">
      <div className="space-y-4">
        <Select label="Movement Type"
          value={localFilters.type}
          onChange={(e) => setLocalFilters({ ...localFilters, type: e.target.value })}
        >
          <option value="">All Types</option>
          <option value="in">Stock In</option>
          <option value="out">Stock Out</option>
          <option value="adjustment">Stock Adjustment</option>
          <option value="transfer">Stock Transfer</option>
        </Select>
        <Select label="Reason"
          value={localFilters.reason}
          onChange={(e) => setLocalFilters({ ...localFilters, reason: e.target.value })}
        >
          <option value="">All Reasons</option>
          {[...new Set(Object.values(reasons).flat())].map(reason => <option key={reason} value={reason}>
            {reason.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </option>)}
        </Select>
        <div className="grid gap-4 min-[440px]:grid-cols-2">
          <Input label="From Date" type="date" value={localFilters.dateFrom}
            onChange={(e) => setLocalFilters({ ...localFilters, dateFrom: e.target.value })} />
          <Input label="To Date" type="date" value={localFilters.dateTo}
            onChange={(e) => setLocalFilters({ ...localFilters, dateTo: e.target.value })} />
        </div>
      </div>
      <div className="mt-6 flex gap-3 border-t border-divider pt-4">
        <Button type="button" onClick={handleReset} variant="outline" className="flex-1">Reset</Button>
        <Button type="button" onClick={handleApply} className="flex-1">Apply Filters</Button>
      </div>
    </Drawer>
  );
};

export default function ActivitiesPage() {
  const workspaceFetch = useWorkspaceFetch();
  const { session } = useAuth(['view_inventory']);
  const { movements: activities, loading, failed, refetch, complete, problem } = useInventoryContext();
  const downloadRequest = useRef(null);
  useEffect(() => () => downloadRequest.current?.abort(), []);
  const [exporting, setExporting] = useState(false);
  const [filteredActivities, setFilteredActivities] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedActivity, setSelectedActivity] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [filters, setFilters] = useState({
    type: '',
    reason: '',
    userId: '',
    dateFrom: '',
    dateTo: ''
  });

  const applyFilters = useCallback(() => {
    let filtered = [...(activities || [])];

    // Search filter
    const query = searchTerm.trim().toLowerCase();
    if (query) {
      filtered = filtered.filter(row => [
        row.productId?.name, row.productId?.sku, row.userId?.name, row.reference, row.type, row.notes
      ].some(value => value?.toLowerCase().includes(query)));
    }

    // Type filter
    if (filters.type) {
      filtered = filtered.filter(activity => activity.type === filters.type);
    }

    // Reason filter
    if (filters.reason) {
      filtered = filtered.filter(activity => activity.reason === filters.reason);
    }

    // Date range filter
    if (filters.dateFrom) {
      const fromDate = new Date(filters.dateFrom + 'T00:00:00+05:30');
      filtered = filtered.filter(activity => new Date(activity.timestamp) >= fromDate);
    }

    if (filters.dateTo) {
      const toDate = new Date(filters.dateTo + 'T23:59:59.999+05:30');
      filtered = filtered.filter(activity => new Date(activity.timestamp) <= toDate);
    }

    setFilteredActivities(filtered);
  }, [activities, searchTerm, filters]);

  useEffect(() => {
    setCurrentPage(1);
    applyFilters();
  }, [applyFilters]);

  const handleViewActivity = (activity) => {
    setSelectedActivity(activity);
    setIsDetailModalOpen(true);
  };

  const handleExport = async () => {
    if (downloadRequest.current) return;
    if (!complete || problem === 'capacity') return toast.error('Refresh a complete inventory before exporting activity history.');
    if (!navigator.onLine) return toast.error('Connect to verify export permission.');
    const controller = new AbortController();
    downloadRequest.current = controller;
    setExporting(true);
    try {
      const response = await workspaceFetch('/api/organizations/current', { signal: controller.signal });
      if (!response.ok) throw new Error();
      const current = await response.json();
      if (current.organizationId !== session.user.organizationId ||
          current.membershipId !== session.user.membershipId ||
          !(current.role === 'admin' || current.permissions?.includes('export_data'))) throw new Error();
      if (controller.signal.aborted) return;
      const confirmed = filteredActivities.filter(row => !row.pending);
      if (!confirmed.length) return toast.error('No confirmed activities match these filters.');
      const csv = activitiesCsv(confirmed, formatDate);
      const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'inventory_activities_' + new Date().toISOString().split('T')[0] + '.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Confirmed activities CSV download started.');
    } catch (error) {
      if (controller.signal.aborted) return;
      toast.error('Connect to the internet and check your export permission.');
    } finally {
      downloadRequest.current = null;
      setExporting(false);
    }
  };

  const getActiveFiltersCount = () => {
    return Object.values(filters).filter(value => value !== '').length;
  };

  if (failed) return <Layout><LoadError label="activities" retry={refetch} /></Layout>;

  if (loading) {
    return (
      <Layout>
        <LoadingState label="Loading activities" />
      </Layout>
    );
  }

  const paginatedActivities = filteredActivities.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  return (
    <Layout>
      <div className="relative space-y-4">
        <PageHeader title="Recent activities" description="Loaded movements. CSV requires internet and excludes pending edits. Dates use IST.">
            {(session?.user?.role === 'admin' ||
              session?.user?.permissions?.includes('export_data')) && <Button loading={exporting} onClick={handleExport} variant="outline" className="shrink-0">
              <Download className="h-5 w-5 mr-2" />
              Export CSV
            </Button>}
        </PageHeader>
        {/* Stats Overview */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          <MetricCard label="Total Activities" value={activities.length} />
          <MetricCard label="Stock In" value={activities.filter(a => a.type === 'in').length} />
          <MetricCard label="Stock Out" value={activities.filter(a => a.type === 'out').length} />
          <MetricCard label="Adjustments" value={activities.filter(a => a.type === 'adjustment').length} />
        </div>

        {/* Search and Filters */}
        <div className="rounded-panel border border-edge bg-surface p-3">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="min-w-0 flex-1">
              <SearchInput aria-label="Search activities" placeholder="Product, SKU, user, reference, type or notes"
                value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <div className="flex space-x-3">
              <Button
                onClick={() => setIsFilterPanelOpen(true)}
                variant="outline"
                className="relative"
              >
                <ListFilter className="h-5 w-5 mr-2" />
                Filters
                {getActiveFiltersCount() > 0 && (
                  <span className="absolute -top-2 -right-2 bg-brand text-on-brand text-xs rounded-full h-5 w-5 flex items-center justify-center">
                    {getActiveFiltersCount()}
                  </span>
                )}
              </Button>
            </div>
          </div>

          {getActiveFiltersCount() > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {filters.type && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-selected text-accent">
                  Type: {filters.type}
                  <button
                    onClick={() => setFilters({ ...filters, type: '' })}
                    aria-label="Remove type filter" className="ui-focus ml-1 size-8 rounded-full text-accent"
                  >
                    ×
                  </button>
                </span>
              )}
              {filters.reason && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-selected text-accent">
                  Reason: {filters.reason}
                  <button
                    onClick={() => setFilters({ ...filters, reason: '' })}
                    aria-label="Remove reason filter" className="ui-focus ml-1 size-8 rounded-full text-accent"
                  >
                    ×
                  </button>
                </span>
              )}
              {(filters.dateFrom || filters.dateTo) && (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm bg-selected text-accent">
                  Date Range
                  <button
                    onClick={() => setFilters({ ...filters, dateFrom: '', dateTo: '' })}
                    aria-label="Remove date filter" className="ui-focus ml-1 size-8 rounded-full text-accent"
                  >
                    ×
                  </button>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Activities List */}
        <div className="space-y-4">
          {paginatedActivities.length > 0 ? (
            <>
              <div className="flex items-center justify-between">
                <p className="text-sm text-secondary">
                  Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredActivities.length)} of {filteredActivities.length} activities
                </p>
              </div>

              <Card flush className="divide-y divide-divider">
                {paginatedActivities.map((activity) => (
                  <ActivityCard
                    key={activity._id}
                    activity={activity}
                    onClick={handleViewActivity}
                  />
                ))}
              </Card>

              <Pagination page={currentPage} pages={Math.ceil(filteredActivities.length / itemsPerPage)}
                onChange={setCurrentPage} />
            </>
          ) : (
            <EmptyState icon={Clock} title="No activities found"
              description={searchTerm || getActiveFiltersCount() > 0
                ? 'Try adjusting your search or filter criteria'
                : 'Inventory movements will appear here when they occur'} />
          )}
        </div>

        {/* Activity Detail Modal */}
          <ActivityDetailModal
            activity={selectedActivity}
            isOpen={isDetailModalOpen}
            onClose={() => setIsDetailModalOpen(false)}
          />

        {/* Filter Panel */}
          <FilterPanel
            isOpen={isFilterPanelOpen}
            onClose={() => setIsFilterPanelOpen(false)}
            filters={filters}
            onFiltersChange={setFilters}
          />
      </div>
    </Layout>
  );
}
