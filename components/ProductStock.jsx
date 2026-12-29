import { StatusBadge } from './ui/Surface';
import { productStock } from './stockPresentation';
import { count } from '@/lib/stockRules';
import { formatStockMoney } from '@/lib/utils';

const states = {
  healthy: ['In stock', 'success', 'bg-success'],
  low: ['Low stock', 'warning', 'bg-warning'],
  out: ['Out of stock', 'danger', 'bg-danger'],
  unknown: ['Status unavailable', 'neutral', 'bg-muted'],
};

export function StockLabel({ product }) {
  const [label, tone] = states[productStock(product).state];
  return <StatusBadge tone={tone}>{label}</StatusBadge>;
}

export function StockLevel({ product }) {
  const { state, percent } = productStock(product);
  const { currentStock, minimumStock, maximumStock } = product;
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="numeric text-lg font-semibold text-heading">
        {count(currentStock) ? <>{currentStock.toLocaleString()} <span className="text-xs font-normal text-secondary">{currentStock === 1 ? 'unit' : 'units'}</span></> : 'Stock unavailable'}
      </p>
      <StockLabel product={product} />
    </div>
    {percent !== null && <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-edge">
      <div className={'h-full rounded-full ' + states[state][2]} style={{ width: percent + '%' }} />
    </div>}
    <div className="numeric flex flex-wrap justify-between gap-1 text-xs text-secondary">
      <span>Min {count(minimumStock) ? minimumStock.toLocaleString() : 'unavailable'}</span>
      <span>Max {count(maximumStock) ? maximumStock.toLocaleString() : 'unavailable'}</span>
    </div>
  </div>;
}

export function Prices({ product, currency }) {
  const value = count(product.currentStock) && Number.isFinite(product.price) ? product.currentStock * product.price : null;
  return <dl className="grid grid-cols-[2fr_3fr] gap-2 text-xs text-secondary">
    <div><dt>Selling price</dt>
      <dd className="numeric mt-1 text-base font-semibold text-heading">{formatStockMoney(product.price, currency)}</dd>
    </div>
    <div className="text-right"><dt>Stock at selling price</dt>
      <dd className="numeric mt-1 text-base font-semibold text-heading">{formatStockMoney(value, currency)}</dd>
    </div>
  </dl>;
}
