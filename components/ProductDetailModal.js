'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { formatStockMoney, formatDate } from '../lib/utils';
import Button from './ui/Button';
import { Modal } from './ui/Overlays';
import { Badge } from './ui/Surface';
import { Tabs } from './ui/Data';
import { Prices, StockLabel, StockLevel } from './ProductStock.jsx';
import { productStock } from './stockPresentation';

const tabs = [
  { id: 'overview', name: 'Overview' },
  { id: 'stock', name: 'Stock' },
  { id: 'supplier', name: 'Supplier' },
];

function Detail({ label, children }) {
  return <div className="flex justify-between gap-3 py-3">
    <dt className="text-secondary">{label}</dt>
    <dd className="min-w-0 text-right font-medium text-heading">{children}</dd>
  </div>;
}

function Supplier({ product }) {
  const supplier = product.supplier;
  return <>
    <h3 className="font-semibold text-heading">Supplier information</h3>
    {supplier?.name || supplier?.contactPhone || supplier?.contactEmail || supplier?.address ?
      <dl className="divide-y divide-divider">
        {supplier.name && <Detail label="Name">{supplier.name}</Detail>}
        {supplier.contactEmail && <Detail label="Email">
          <a className="ui-focus text-accent hover:underline" href={'mailto:' + supplier.contactEmail}>{supplier.contactEmail}</a>
        </Detail>}
        {supplier.contactPhone && <Detail label="Phone">
          <a className="ui-focus text-accent hover:underline" href={'tel:' + supplier.contactPhone}>{supplier.contactPhone}</a>
        </Detail>}
        {supplier.address && <Detail label="Address">{supplier.address}</Detail>}
      </dl> : <p className="mt-2 text-secondary">No supplier information available.</p>}
    {(product.reorderPoint != null || product.reorderQuantity != null) && <>
      <h3 className="mt-4 font-semibold text-heading">Reorder settings</h3>
      <dl className="divide-y divide-divider">
        {product.reorderPoint != null && <Detail label="Reorder point">{product.reorderPoint} units</Detail>}
        {product.reorderQuantity != null && <Detail label="Reorder quantity">{product.reorderQuantity} units</Detail>}
      </dl>
    </>}
  </>;
}

export default function ProductDetailModal({ product, isOpen, onClose, onEdit }) {
  const { data: session } = useSession();
  const [activeTab, setActiveTab] = useState('overview');
  if (!isOpen || !product) return null;
  const currency = session?.user?.currency;
  const showCosts = session?.user?.role === 'admin' && product.costPrice != null;
  const messages = {
    out: 'Out of stock. Immediate restocking required.',
    low: 'Stock is at or below the minimum level.',
    healthy: 'Stock is above the minimum level.',
    unknown: 'Stock status unavailable.',
  };

  return <Modal open={isOpen} onClose={onClose} title={product.name} description={'SKU ' + product.sku}>
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <StockLabel product={product} />
      {onEdit && <Button variant="outline" className="gap-2 text-sm" onClick={() => onEdit(product)}>
        <Pencil size={15} aria-hidden />Edit
      </Button>}
    </div>
    <div className="max-[400px]:[&_button]:px-1 max-[400px]:[&_[role=tablist]]:px-0">
      <Tabs id="product-info" label="Product details" items={tabs} value={activeTab} onChange={setActiveTab} />
    </div>
    <div id="product-info" role="tabpanel" aria-labelledby={'product-info-' + activeTab}
      tabIndex={0} className="ui-focus mt-4 text-sm [overflow-wrap:anywhere]">
      {activeTab === 'overview' && <>
        <div className="rounded-control bg-surface-secondary p-3"><Prices product={product} currency={currency} /></div>
        <dl className="divide-y divide-divider">
          <Detail label="Current stock">{product.currentStock?.toLocaleString() ?? 'Unavailable'}</Detail>
          <Detail label="Category">{product.category?.name || 'Uncategorized'}</Detail>
          <Detail label="Brand">{product.brand || 'N/A'}</Detail>
          {showCosts && <>
            <Detail label="Cost price">{formatStockMoney(product.costPrice, currency)}</Detail>
            <Detail label="Potential gross margin">{product.price > 0
              ? (((product.price - product.costPrice) / product.price) * 100).toFixed(1) + '%' : 'N/A'}</Detail>
          </>}
          <Detail label="Status">{product.status || 'Unavailable'}</Detail>
          {product.createdAt && <Detail label="Created">{formatDate(product.createdAt)}</Detail>}
        </dl>
        <h3 className="mt-3 font-semibold text-heading">Description</h3>
        <p className="mt-1 whitespace-pre-wrap text-secondary">{product.description || 'No description available.'}</p>
        {!!product.tags?.length && <div className="mt-3 flex flex-wrap gap-2">
          {product.tags.map((tag, index) => <Badge key={index}>{tag}</Badge>)}
        </div>}
      </>}
      {activeTab === 'stock' && <>
        <StockLevel product={product} />
        <p className="my-4 rounded-control bg-surface-secondary p-3">{messages[productStock(product).state]}</p>
        <dl className="divide-y divide-divider">
          {product.lastRestocked && <Detail label="Last restocked">{formatDate(product.lastRestocked)}</Detail>}
          {product.updatedAt && <Detail label="Last updated">{formatDate(product.updatedAt)}</Detail>}
        </dl>
      </>}
      {activeTab === 'supplier' && <Supplier product={product} />}
    </div>
  </Modal>;
}
