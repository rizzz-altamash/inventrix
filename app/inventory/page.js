'use client';

import { count, reasons, signedChange, stockAfter, stockValue } from '@/lib/stockRules';

import LoadError from '@/components/LoadError';
import { useState } from 'react';
import { useSession } from 'next-auth/react';
import { useInventoryContext } from '../../context/InventoryContext';
import { ArrowDownLeft, ArrowUpRight, ArrowRightLeft, SlidersHorizontal, Boxes, History, TriangleAlert, Wallet } from 'lucide-react';
import { Modal } from '@/components/ui/Overlays';
import { StockLabel } from '@/components/ProductStock.jsx';
import Layout from '../../components/Layout/Layout';
import Button from '../../components/ui/Button';
import Input, { SearchInput, Select, Textarea } from '../../components/ui/Input';
import { DataTable } from '@/components/ui/Data';
import { Card, PageHeader, SectionHeader, Badge } from '@/components/ui/Surface';
import { LoadingState } from '@/components/ui/Feedback';
import { formatDate, formatStockMoney } from '../../lib/utils';
import { toast } from 'react-hot-toast';

const types = {
  in: ['Stock in', ArrowDownLeft, 'bg-success-soft text-success'],
  out: ['Stock out', ArrowUpRight, 'bg-danger-soft text-danger'],
  adjustment: ['Adjustment', SlidersHorizontal, 'bg-selected text-accent'],
  transfer: ['Transfer', ArrowRightLeft, 'bg-info-soft text-info'],
};

function Metric({ icon: Icon, label, value, warning }) {
  return <Card as="div" flush className="flex flex-col justify-between gap-2 p-3 sm:p-4">
    <dt className="flex items-center justify-between gap-1 text-xs font-medium text-secondary xl:text-sm">
      {label}
      <span className={'grid size-7 shrink-0 place-items-center rounded-control sm:size-8 ' +
        (warning ? 'bg-warning-soft text-warning' : 'bg-selected text-accent')}>
        <Icon size={17} aria-hidden />
      </span>
    </dt>
    <dd className="numeric text-xl font-semibold tracking-tight text-heading sm:text-2xl xl:text-3xl">{value}</dd>
  </Card>;
}

const StockUpdateModal = ({ product, onClose }) => {
  const { saveMovement } = useInventoryContext();
  const [formData, setFormData] = useState({
    type: 'in',
    quantity: '',
    reason: '',
    reference: '',
    notes: '',
    location: ''
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);

    const movementData = {
      productId: product._id,
      ...formData,
      quantity: formData.quantity === '' ? NaN : Number(formData.quantity),
      ...(formData.type === 'adjustment' && { expectedStock: product.currentStock }),
    };

    try {
      await saveMovement(movementData);
      toast.success('Saved on this device. Check sync status for confirmation.');
      onClose();
    } catch (error) {
      toast.error(error.name === 'QuotaExceededError'
        ? 'Device storage full. The update was not saved.'
        : error.message || 'Could not save this update.');
    } finally {
      setLoading(false);
    }
  };

  const calculateNewStock = () => {
    if (formData.quantity === '' || !formData.reason) return '—';
    try { return stockAfter(product.currentStock, { ...formData, quantity: Number(formData.quantity) }); }
    catch { return 'Invalid quantity'; }
  };

  return <Modal open onClose={onClose} busy={loading} title="Update stock"
    description={product.name + ' / ' + product.sku}>
    <form onSubmit={handleSubmit} className="space-y-4">
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Movement type</legend>
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(types).map(([key, [label, Icon]]) => (
            <Button key={key} type="button" aria-pressed={formData.type === key}
              variant="outline" className="gap-1.5 px-1 text-sm aria-pressed:border-focus aria-pressed:bg-selected aria-pressed:text-accent"
              onClick={() => setFormData({ ...formData, type: key, reason: key === 'adjustment' ? 'count_adjustment' : '' })}>
              <Icon size={16} aria-hidden />{label}
            </Button>
          ))}
        </div>
      </fieldset>
      {formData.type === 'transfer' && <p className="text-sm text-secondary">
        Records one direction here. The other warehouse is not updated automatically.
      </p>}
      {formData.type === 'adjustment' && <p className="text-sm text-secondary">
        Enter the counted total, including zero. This replaces the current balance.
      </p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <Input type="number" label={formData.type === 'adjustment' ? 'New stock count' : 'Quantity'}
          min={formData.type === 'adjustment' ? 0 : 1} step="1" required value={formData.quantity}
          onChange={e => setFormData({ ...formData, quantity: e.target.value })} />
        <Select label="Reason" required value={formData.reason}
          onChange={e => setFormData({ ...formData, reason: e.target.value })}>
          <option value="">Select a reason</option>
          {reasons[formData.type].map(reason => <option key={reason} value={reason}>
            {reason.replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())}
          </option>)}
        </Select>
      </div>
      <div className="numeric grid grid-cols-2 gap-3 rounded-control bg-surface-secondary p-3 text-sm text-secondary [overflow-wrap:anywhere]">
        <div>Current stock<strong className="block text-lg text-heading">{product.currentStock}</strong></div>
        <div>New stock<output className="block text-lg font-semibold text-accent">{calculateNewStock()}</output></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Input label="Warehouse (optional)" maxLength={100} value={formData.location}
          onChange={e => setFormData({ ...formData, location: e.target.value })} />
        <Input label="Reference" placeholder="PO or invoice number" maxLength={100} value={formData.reference}
          onChange={e => setFormData({ ...formData, reference: e.target.value })} />
      </div>
      <Textarea label="Notes" maxLength={500} rows={2} value={formData.notes}
        onChange={e => setFormData({ ...formData, notes: e.target.value })} />
      <div className="sticky bottom-0 flex gap-2 border-t border-divider bg-elevated pt-3 after:absolute after:inset-x-0 after:top-full after:h-panel after:bg-elevated">
        <Button type="button" variant="outline" disabled={loading} onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={loading} className="flex-1 text-sm">{loading ? 'Updating...' : 'Update stock'}</Button>
      </div>
    </form>
  </Modal>;
};

function MovementCard({ movement }) {
  const [label, Icon, tone] = types[movement.type] ?? ['Movement', History, 'bg-surface-secondary text-secondary'];
  return <li className="flex gap-3 py-4 text-sm">
    <span className={'grid size-8 shrink-0 place-items-center rounded-full ' + tone}><Icon size={17} aria-hidden /></span>
    <div className="min-w-0 flex-1 space-y-1">
      <div className="flex items-start justify-between gap-2 font-semibold text-heading">
        <span>{movement.productId?.name || 'Unknown product'}</span>
        <span className="numeric max-w-[45%]">{signedChange(movement)}</span>
      </div>
      <div className="flex flex-wrap justify-between gap-1 text-xs text-secondary">
        <span className="font-mono">{movement.productId?.sku || 'N/A'}</span>
        <span className="numeric">{movement.previousStock} &rarr; {movement.newStock}</span>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-secondary">
        <span className="font-medium text-heading">{label}</span>
        {movement.reason && <span className="capitalize">&middot; {movement.reason.replaceAll('_', ' ')}</span>}
        {movement.pending && <Badge tone="warning">Pending sync</Badge>}
      </div>
      {movement.reference && <p className="text-xs text-secondary">Reference: {movement.reference}</p>}
      {movement.notes && <p className="whitespace-pre-wrap text-xs text-secondary">{movement.notes}</p>}
      <div className="flex flex-wrap justify-between gap-1 pt-1 text-xs text-muted">
        <span>{movement.userId?.name || 'Unknown'}</span>
        <span>{formatDate(movement.timestamp)}</span>
      </div>
    </div>
  </li>;
}

export default function InventoryPage() {
  const { data } = useSession();
  const canManage = data?.user?.role === 'admin' || data?.user?.permissions?.includes('manage_inventory');
  const { products, movements, loading, failed, refetch } = useInventoryContext();
  const [selection, setSelection] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const selectedProduct = selection && products?.find(p => p._id === selection.id);
  // Discard the draft before rendering a changed balance, even if sync later restores it.
  if (selection && (!canManage || !selectedProduct || selectedProduct.stockUncertain ||
      !count(selectedProduct.currentStock) || selectedProduct.currentStock !== selection.reviewedStock)) {
    setSelection(null);
  }

  const query = searchTerm.trim().toLowerCase();
  const filteredProducts = products?.filter(product =>
    product.name.toLowerCase().includes(query) ||
    product.sku.toLowerCase().includes(query)
  ) || [];

  const totalProductsCount = products?.length || 0;
  const uncertain = products?.some(p => p.stockUncertain);
  const lowStockProductsCount = products?.filter(p => p.currentStock <= p.minimumStock).length || 0;
  const totalValue = stockValue(products ?? []);

  const sortedMovements = movements?.slice().sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp)) || [];

  if (failed) return <Layout><LoadError retry={refetch} /></Layout>;

  if (loading) {
    return (
      <Layout>
        <LoadingState label="Loading inventory" />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="relative space-y-4 xl:space-y-5">
        <PageHeader title="Inventory" description="Stock levels include pending changes until sync confirms them." />
        <dl aria-label="Inventory overview" className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:gap-4">
          <Metric icon={Boxes} label="Total products" value={totalProductsCount.toLocaleString()} />
          <Metric icon={TriangleAlert} warning label="Low stock incl. zero" value={uncertain ? 'Unavailable' : lowStockProductsCount.toLocaleString()} />
          <Metric icon={History} label="Loaded movements" value={sortedMovements.length.toLocaleString()} />
          <Metric icon={Wallet} label="Stock at selling price" value={formatStockMoney(totalValue, data?.user?.currency)} />
        </dl>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-5">
          <Card flush className="[&_[role=region]]:relative [&_[role=region]]:max-h-[60dvh] sm:[&_thead]:sticky sm:[&_thead]:top-0 sm:[&_th]:px-3 sm:[&_td]:px-3 sm:[&_th]:whitespace-nowrap">
            <div className="space-y-3 p-panel">
              <SectionHeader title="Stock levels">
                <span role="status" className="numeric text-xs text-secondary">{filteredProducts.length} of {totalProductsCount}</span>
              </SectionHeader>
              <SearchInput aria-label="Search products" placeholder="Search by name or SKU"
                value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
            </div>
            <DataTable caption="Stock levels by product" compact>
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  <th scope="col" className="text-right">Stock</th>
                  <th scope="col">Status</th>
                  {canManage && <th scope="col" className="text-right">Action</th>}
                </tr>
              </thead>
              <tbody>
                {filteredProducts.map(product => (
                  <tr key={product._id}>
                    <td className="sm:min-w-32">
                      <div className="font-semibold text-heading">{product.name}</div>
                      <div className="mt-1 font-mono text-xs text-secondary">{product.sku}</div>
                    </td>
                    <td className="numeric sm:min-w-20">
                      <div className="text-right font-semibold text-heading"><span className="sr-only sm:hidden">Stock </span>{product.stockUncertain ? 'Refresh required' : product.currentStock}</div>
                      <div className="mt-1 text-right text-xs text-secondary">Min {product.minimumStock}</div>
                    </td>
                    <td className="whitespace-nowrap"><StockLabel product={product} /></td>
                    {canManage && <td>
                      <div className="flex justify-end">
                        <Button disabled={product.stockUncertain || !count(product.currentStock)} aria-label={'Update stock for ' + product.name} aria-haspopup="dialog"
                          variant="secondary" size="sm" className="shrink-0 whitespace-nowrap text-sm"
                          onClick={() => setSelection({ id: product._id, reviewedStock: product.currentStock })}>
                          Update
                        </Button>
                      </div>
                    </td>}
                  </tr>
                ))}
                {!filteredProducts.length && <tr>
                  <td colSpan={canManage ? 4 : 3}>
                    <div className="py-6 text-center text-secondary">
                      {searchTerm ? 'No matching products' : 'No products loaded'}
                      {searchTerm && <Button variant="ghost" className="mx-auto block text-sm text-accent" onClick={() => setSearchTerm('')}>Clear search</Button>}
                    </div>
                  </td>
                </tr>}
              </tbody>
            </DataTable>
          </Card>
          <Card flush>
            <div className="border-b border-divider p-panel">
              <SectionHeader title="Movement history" />
              <p className="mt-1 text-sm text-secondary">Latest changes to loaded stock</p>
            </div>
            {sortedMovements.length ? (
              <ol aria-label="Stock movements" tabIndex={0}
                className="ui-focus max-h-[60dvh] divide-y divide-divider overflow-y-auto px-panel focus-visible:-outline-offset-2">
                {sortedMovements.map(movement => <MovementCard key={movement._id} movement={movement} />)}
              </ol>
            ) : <p className="p-panel text-center text-sm text-secondary">No stock movements loaded yet.</p>}
          </Card>
        </div>

        {/* Stock Update Modal */}
        {selectedProduct && (
          <StockUpdateModal
            product={selectedProduct}
            onClose={() => setSelection(current => current === selection ? null : current)}
          />
        )}
      </div>
    </Layout>
  );
}
