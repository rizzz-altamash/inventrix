import { useState } from 'react';
import { Modal } from '@/components/ui/Overlays';
import Link from 'next/link';
import {
  ArrowDownLeft, ArrowRight, ArrowRightLeft, ArrowUpRight, ArrowUpDown,
  Boxes, ChartNoAxesColumn, CheckCircle2, ChevronRight, CircleAlert,
  CircleOff, History, Package, SlidersHorizontal, TriangleAlert, Wallet,
} from 'lucide-react';
import { cn, formatStockMoney } from '@/lib/utils';
import { signedChange } from '@/lib/stockRules';
import { Badge, Card, SectionHeader } from '@/components/ui/Surface';

const linkStyle = 'ui-focus inline-flex min-h-control items-center gap-1 rounded-control text-sm font-medium text-accent hover:underline';
const blue = 'bg-selected text-accent';
const amber = 'bg-warning-soft text-warning';
const red = 'bg-danger-soft text-danger';

function Metric({ label, value, icon: Icon, tone = blue, wide }) {
  return <Card as="div" flush className={cn('flex flex-col gap-2 p-3 xl:p-4 2xl:p-5', wide && 'col-span-2 md:col-span-1')}>
    <dt className="flex items-center justify-between gap-1.5 text-xs font-medium text-secondary xl:text-sm">
      <span className="min-w-0 flex-1">{label}</span>
      <span className={cn('grid size-7 shrink-0 place-items-center rounded-control xl:size-9', tone)}>
        <Icon size={17} aria-hidden />
      </span>
    </dt>
    <dd className="numeric mt-auto text-xl font-semibold tracking-tight text-heading sm:text-2xl xl:text-3xl">{value}</dd>
  </Card>;
}

export function Metrics({ summary, products, movements, currency }) {
  return <dl aria-label="Inventory overview" className="grid grid-cols-2 gap-3 md:grid-cols-5 xl:gap-4">
    <Metric label="Products" value={products.toLocaleString()} icon={Package} />
    <Metric label="Stock at selling price" value={formatStockMoney(summary.total, currency)} icon={Wallet} />
    <Metric label="Low stock incl. zero" value={summary.low.length.toLocaleString()} icon={TriangleAlert} tone={amber} />
    <Metric label="Out of stock" value={summary.empty.length.toLocaleString()} icon={CircleOff} tone={red} />
    <Metric label="Loaded movements" value={movements.toLocaleString()} icon={ArrowRightLeft} wide />
  </dl>;
}

function AlertGroup({ title, items, tone, icon: Icon }) {
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return <>
    <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
      className="ui-focus flex min-h-control min-w-0 cursor-pointer items-center gap-2 rounded-control bg-surface-secondary p-3 text-left hover:bg-selected md:min-h-16 xl:min-h-12">
      <Icon size={18} aria-hidden className={cn('shrink-0', tone)} />
      <span className="flex-1 text-sm font-medium text-heading">{title}</span>
      <span className="numeric font-semibold text-heading">{items.length.toLocaleString()}</span>
      <ChevronRight aria-hidden size={16} className="shrink-0 text-muted" />
    </button>
    <Modal open={open} onClose={() => setOpen(false)} title={title}>
      <ul className="divide-y divide-divider text-sm [overflow-wrap:anywhere]">
        {items.slice(0, 5).map(product => <li key={product._id} className="flex items-center justify-between gap-3 py-2">
          <span>{product.name}<span className="block text-xs text-secondary">{product.sku}</span></span>
          <span className="numeric shrink-0 text-xs text-secondary">{product.currentStock} on hand</span>
        </li>)}
      </ul>
      {items.length > 5 && <p className="pt-3 text-xs text-secondary">Showing 5 of {items.length.toLocaleString()} products</p>}
    </Modal>
  </>;
}

export function StockAlerts({ summary, hasProducts }) {
  return <Card flush className="px-panel pb-4 pt-2">
    <SectionHeader title="Stock alerts">
      <Link href="/inventory" className={linkStyle}>Inventory <ArrowRight size={15} aria-hidden /></Link>
    </SectionHeader>
    {summary.low.length ? <>
      <p className="mb-3 text-xs text-secondary">Low stock includes zero. A product can appear in more than one group.</p>
      <div className="grid items-start gap-2 md:grid-flow-col md:auto-cols-fr xl:gap-4">
        <AlertGroup title="Out of stock" icon={CircleOff} items={summary.empty} tone="text-danger" />
        <AlertGroup title="At or below minimum" icon={TriangleAlert} items={summary.low} tone="text-warning" />
        <AlertGroup title="At or below half minimum" icon={CircleAlert} items={summary.half} tone="text-info" />
      </div>
    </> : <p className="flex items-center gap-2 text-sm text-secondary">
      {hasProducts && <CheckCircle2 size={17} aria-hidden className="text-success" />}
      {hasProducts ? 'All loaded products are above minimum stock.' : 'No products loaded to check for alerts.'}
    </p>}
  </Card>;
}

function Panel({ title, icon: Icon, href, action, children }) {
  return <Card flush className="px-panel pb-2 pt-3">
    <SectionHeader title={<span className="flex items-center gap-2"><Icon size={19} aria-hidden className="text-accent" />{title}</span>}>
      <Link className={linkStyle} href={href}>{action} <ArrowRight size={15} aria-hidden /></Link>
    </SectionHeader>
    {children}
  </Card>;
}

const directions = {
  in: ['Stock in', ArrowDownLeft, 'bg-success-soft text-success'],
  out: ['Stock out', ArrowUpRight, red],
  adjustment: ['Adjustment', SlidersHorizontal, blue],
  transfer: ['Transfer', ArrowRightLeft, 'bg-info-soft text-info'],
};

function Movement({ movement }) {
  const [action, Icon, tone] = directions[movement.type] ?? ['Activity', ArrowUpDown, blue];
  const date = new Date(movement.timestamp);
  return <li className="flex items-center gap-3 py-3 text-sm">
    <span className={cn('grid size-8 shrink-0 place-items-center rounded-full', tone)}><Icon size={17} aria-hidden /></span>
    <div className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2 font-semibold text-heading">
        <span>{movement.productId?.name || 'Unknown product'}</span>
        <span className="numeric max-w-[45%]">{signedChange(movement)}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs text-secondary">
        <span>{action}{movement.userId?.name && <> · {movement.userId.name}</>}</span>
        {movement.pending && <Badge tone="warning">Pending</Badge>}
        {movement.timestamp != null && Number.isFinite(date.getTime()) ?
          <time dateTime={date.toISOString()}>{date.toLocaleString('en-IN', {
            hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short',
          })}</time> : <span>Time unavailable</span>}
      </div>
    </div>
  </li>;
}

export function RecentActivity({ movements }) {
  return <Panel title="Recent activity" icon={History} href="/activities" action="All activity">
    {movements.length ? <>
      <p className="text-xs text-secondary">Latest movements and changes in units</p>
      <ul className="divide-y divide-divider">
        {movements.slice(0, 4).map(row => <Movement key={row._id || row.id} movement={row} />)}
      </ul>
    </> : <p className="py-6 text-sm text-secondary">No stock movements loaded yet.</p>}
  </Panel>;
}

export function TopProducts({ products, currency }) {
  return <Panel title="Top products" icon={ChartNoAxesColumn} href="/products" action="Products">
    {products.length ? <>
      <p className="text-xs text-secondary">Ranked by stock value at selling price</p>
      <ol className="divide-y divide-divider">
        {products.map((product, index) => <li key={product.id} className="flex items-center gap-3 py-3 text-sm">
          <span aria-hidden className="numeric grid size-8 shrink-0 place-items-center rounded-control bg-selected font-semibold text-accent">{index + 1}</span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-heading">{product.name}</p>
            <p className="numeric mt-1 text-xs text-secondary">{product.units?.toLocaleString() ?? 'Unavailable'} {product.units === 1 ? 'unit' : 'units'} on hand</p>
          </div>
          <span className="numeric max-w-[45%] text-right font-semibold text-heading">{formatStockMoney(product.value, currency)}</span>
        </li>)}
      </ol>
    </> : <p className="flex items-center gap-2 py-6 text-sm text-secondary"><Boxes aria-hidden size={17} />No products loaded to rank.</p>}
  </Panel>;
}
