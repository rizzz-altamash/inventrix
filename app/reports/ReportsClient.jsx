"use client";

import AccessScreen from '@/components/auth/AccessScreen';
import { useInventoryContext } from '@/context/InventoryContext';
import { withPendingStock } from '@/lib/financialReport';
import { useSession } from 'next-auth/react';
import { useState } from 'react';
import {
  ComposedChart, Bar, Line, Dot, LineChart, BarChart, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie
} from 'recharts';
import { Modal } from '@/components/ui/Overlays';
import { PageHeader, Card } from '@/components/ui/Surface';
import { LoadingState, ErrorState } from '@/components/ui/Feedback';
import { ChartColumn, TrendingUp, AlertTriangle, Percent, RotateCcw, ChevronRight } from 'lucide-react';

const COLORS = ['#3b82f6', '#82ca9d', '#facc15', '#fb923c', '#8884d8', '#2dd4bf', '#ef4444', '#a855f7', '#14b8a6', '#64748b'];

const currencyFormat = (value, currency) => value == null || !currency ? 'Unavailable' :
  new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(value);

const getStockColor = (current, min) => {
  if (current === undefined || min === undefined) return '#64748b';
  if (current === 0) return '#ef4444';
  if (current <= min) return '#facc15';
  return '#82ca9d';
};

function StatCard({ icon, title, value, unit, onIconClick }) {
  const Element = onIconClick ? 'button' : 'div';
  return <Card as={Element} onClick={onIconClick} aria-haspopup={onIconClick ? 'dialog' : undefined}
    className={'flex flex-col justify-between gap-2 p-4 text-left ' + (onIconClick ? 'ui-focus hover:border-focus' : '')}>
    <span className="flex w-full items-center justify-between gap-2 text-sm font-medium text-secondary">
      {title}
      <span className={'grid size-8 shrink-0 place-items-center rounded-control [&_svg]:size-4 ' +
        (onIconClick ? 'bg-warning-soft text-warning' : 'bg-selected text-accent')}>{icon}</span>
    </span>
    <span className="numeric flex w-full flex-wrap items-center gap-1 text-xl font-semibold tracking-tight text-heading">
      {value}{unit && <span className="text-xs font-medium text-secondary">{unit}</span>}
      {onIconClick && <ChevronRight size={16} className="ml-auto text-accent" aria-hidden />}
    </span>
  </Card>;
}

const MarginTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const productList = data.productList || [];
    
    return (
      <div className="p-3 bg-elevated border border-edge rounded-control text-sm text-heading shadow-popover max-w-[65vw] [overflow-wrap:anywhere]">
        <p className="font-semibold text-accent mb-2">{`Margin: ${label}`}</p>
        <div className="flex items-center text-sm space-x-2 mb-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: payload[0].color }}></div>
          <span>Products:</span>
          <span className="font-medium">{payload[0].value}</span>
        </div>
        
        {productList.length > 0 && (
          <div className="border-t pt-2 mt-2">
            <p className="font-medium text-xs text-secondary mb-1">Products in this range:</p>
            <ul className="list-disc list-inside max-h-28 overflow-y-auto text-xs text-secondary space-y-1">
              {productList.map((productName, index) => (
                <li key={index} className="[overflow-wrap:anywhere]">{productName}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }
  return null;
};


const CustomTooltip = ({ active, payload, label, currency }) => {
  if (active && payload && payload.length) {
    return (
      <div className="p-3 bg-elevated border border-edge rounded-control text-sm text-heading shadow-popover max-w-[65vw] [overflow-wrap:anywhere]">
        <p className="font-semibold text-accent mb-2">{label || payload[0].name}</p>
        {payload.map((p, i) => (
          <div key={i} className="flex items-center text-sm space-x-2">
            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: p.color || p.payload.fill }}></div>
            <span>{p.name}:</span>
            <span className="font-medium">
              {['totalValue', 'totalProfit', 'value'].includes(p.dataKey) ? currencyFormat(p.value, currency) : p.value}
            </span>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const CustomizedStockDot = (props) => {
  const { cx, cy, payload } = props;
  const { currentStock, minimumStock } = payload;
  const color = getStockColor(currentStock, minimumStock);
  return <Dot cx={cx} cy={cy} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />;
};

export default function ReportsClient() {
  const { data: session, status } = useSession();
  if (status === 'loading') return <AccessScreen message="Checking report access..." />;
  if (!session) return <ErrorState title="Sign in required" description="Sign in to access reports." />;
  if (session.user.role !== 'admin') {
    return <ErrorState title="Access restricted" description="Financial reports are available to administrators only." />;
  }
  return <FinancialReports key={session.user.id + session.user.organizationId} />;
}

function FinancialReports() {
  const inventory = useInventoryContext();
  const [showLowStockPopup, setShowLowStockPopup] = useState(false);
  const { report, offline, reportFailed, reportLoading, syncing, pending, reportSaved } = inventory;
  const data = withPendingStock(report, inventory);
  if (!data && (inventory.loading || syncing || reportLoading || (inventory.reportReady && !offline && !reportFailed))) return <LoadingState label="Loading reports" />;
  if (!data) return <ErrorState title={offline ? 'No offline report available' : 'Could not load reports'}
    description="Connect and sync this workspace as an administrator to load reports." retry={inventory.refetch} />;

  const {
    keyMetrics,
    productValueDistribution = [], profitabilityByProduct = [], lowStockProducts = [], 
    profitMarginDistribution = []
  } = data;

  const amount = n => currencyFormat(n, data.currency);
  const ratio = (n, unit = '×') => n == null ? 'Unavailable' : n.toFixed(2) + unit;
  const allChartValues = profitabilityByProduct.length > 0
    ? profitabilityByProduct.flatMap(p => [p.totalValue, p.totalProfit])
    : [0];
  const yAxisMin = Math.min(0, ...allChartValues);
  const yAxisMax = Math.max(0, ...allChartValues);
  const yAxisDomain = [yAxisMin, yAxisMax * 1.1];

  return (
    <div className="space-y-6">
      <PageHeader title="Inventory reports"
        description={'Active stock at current prices / ' + (data.currency || 'Currency unconfirmed') + '. Low stock includes zero.'} />

      <div role="status" className="text-sm text-secondary space-y-1">
        <p>{offline ? 'Offline' : syncing || reportLoading ? 'Refreshing' : reportFailed || inventory.stale ? 'Stale data' : 'Server report'}
          {' | Last synced '}{new Date(report.end).toLocaleString()}</p>
        {!reportSaved && !reportLoading && <p>This report is not saved for offline use.</p>}
        {inventory.syncedAt && !inventory.complete && <p>Local inventory history is incomplete. These server figures exclude unreconciled changes.</p>}
        {data.provisional && <p>Provisional stock and charts include {pending} pending movement(s). Recorded sales and ratios are unchanged.</p>}
        {!!pending && !data.provisional && <p>Pending changes excluded. Review inventory sync before relying on these figures.</p>}
        {data.activeCount === 0 && <p>No active products in this workspace.</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={<ChartColumn />} title="Stock at selling price" value={amount(keyMetrics.totalValue)} />
        <StatCard icon={<ChartColumn />} title="Inventory cost" value={amount(keyMetrics.inventoryCost)} />
        <StatCard icon={<TrendingUp />} title="Potential gross profit" value={amount(keyMetrics.potentialProfit)} />
        <StatCard icon={<AlertTriangle />} title="Low stock" value={keyMetrics.lowStockCount}
          unit={` · ${keyMetrics.outOfStock} out of stock`} onIconClick={() => setShowLowStockPopup(true)} />
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recorded sales · trailing 30 days</h2>
        <p className="text-sm text-secondary">{new Date(data.start).toLocaleString()} to {new Date(data.end).toLocaleString()} (exclusive).
          Includes archived products sold during this period. Sales use the selling price and unit cost recorded at the time.
          Returns ({keyMetrics.returnedUnits} units) restore stock. Amounts exclude refunds.</p>
        {data.saleCount === 0 ? <p>No recorded sales in this period.</p> :
          keyMetrics.revenue == null && <p>Sale prices, costs or currency could not be verified for this period.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            ['Sales revenue', amount(keyMetrics.revenue)], ['Cost of goods sold', amount(keyMetrics.cogs)],
            ['Gross profit', amount(keyMetrics.grossProfit)], ['Gross margin', ratio(keyMetrics.grossMargin, '%')],
            ['Average inventory cost', amount(keyMetrics.averageCost)], ['Inventory turnover', ratio(keyMetrics.turnover)],
            ['GMROI', ratio(keyMetrics.gmroi)]
          ].map(([title, value]) => <StatCard key={title} icon={title === 'Gross margin' ? <Percent /> : <RotateCcw />}
            title={title} value={value} />)}
        </div>
        <p className="text-sm text-secondary">Average cost uses opening and closing inventory. Turnover and GMROI are period multiples.
          Missing or incompatible facts, no recorded sales, unpriced returns or a zero denominator can make a metric unavailable.</p>
      </section>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-4">
          <h2 className="text-lg font-semibold text-heading mb-4">Stock value and potential gross profit · top 10 by potential profit</h2>
          {profitabilityByProduct.length ? <div className="overflow-x-auto"><ResponsiveContainer width="100%" minWidth={440} height={280}>
            <ComposedChart data={profitabilityByProduct} margin={{ top: 5, right: 5, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="var(--edge)"/>
              <XAxis tickFormatter={value => value.length > 14 ? value.slice(0, 13) + "..." : value} dataKey="name" stroke="var(--secondary)" fontSize={10} tick={{ angle: -25, textAnchor: 'end' }} height={50} />
              <YAxis 
                yAxisId="left" 
                stroke="var(--secondary)"
                fontSize={10} 
                tickFormatter={value => Intl.NumberFormat('en-IN', { notation: 'compact' }).format(value)}
                domain={yAxisDomain}
              />
              <Tooltip content={<CustomTooltip currency={data.currency} />} />
              <Legend wrapperStyle={{fontSize: "12px"}}/>
              <Bar isAnimationActive={false} yAxisId="left" dataKey="totalValue" name="Stock at selling price">
                {profitabilityByProduct.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getStockColor(entry.currentStock, entry.minimumStock)} />
                ))}
              </Bar>
              <Line isAnimationActive={false} yAxisId="left" dataKey="totalProfit" stroke="var(--accent)" name="Potential gross profit" strokeWidth={2} dot={{r: 3}} activeDot={{r: 5}} />
            </ComposedChart>
          </ResponsiveContainer></div> : <p className="text-secondary">No eligible product values to display.</p>}
        </Card>
        <Card className="p-4">
          <h2 className="text-lg font-semibold text-heading mb-4">Stock levels · top 10 by potential profit</h2>
            {profitabilityByProduct.length ? <div className="overflow-x-auto"><ResponsiveContainer width="100%" minWidth={440} height={280}>
              <LineChart data={profitabilityByProduct} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="var(--edge)"/>
                  <XAxis tickFormatter={value => value.length > 14 ? value.slice(0, 13) + "..." : value} dataKey="name" stroke="var(--secondary)" fontSize={10} tick={{ angle: -25, textAnchor: 'end' }} height={50} />
                  <YAxis fontSize={10} stroke="var(--secondary)" />
                  <Tooltip content={<CustomTooltip currency={data.currency} />} />
                  <Legend wrapperStyle={{fontSize: "12px"}}/>
                  <Line isAnimationActive={false} dataKey="currentStock" name="Current Stock" stroke="var(--accent)" strokeWidth={2} dot={<CustomizedStockDot />} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer></div> : <p className="text-secondary">No eligible product values to display.</p>}
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        <Card className="p-4">
          <h2 className="text-lg font-semibold text-heading mb-4 text-center">Stock at selling price by product</h2>
          {keyMetrics.totalValue > 0 ? <div className="overflow-x-auto"><ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie isAnimationActive={false} data={productValueDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} labelLine={false}>
                {productValueDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} /> )}
              </Pie>
              <Tooltip content={<CustomTooltip currency={data.currency} />} />
              <Legend wrapperStyle={{fontSize: "12px"}} formatter={(value) => value.length > 20 ? `${value.substring(0, 20)}...` : value} />
            </PieChart>
          </ResponsiveContainer></div> : <p className="text-secondary">No eligible product values to display.</p>}
        </Card>
        
        <Card className="p-4">
          <h2 className="text-lg font-semibold text-heading mb-4">Potential margin by product · positive prices only</h2>
          {profitMarginDistribution.some(bucket => bucket.Products) ? <div className="overflow-x-auto"><ResponsiveContainer width="100%" height={250}>
            <BarChart data={profitMarginDistribution} margin={{ top: 5, right: 20, left: 15, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="var(--edge)" />
              <XAxis tickFormatter={value => value.length > 14 ? value.slice(0, 13) + "..." : value} dataKey="name" fontSize={10} stroke="var(--secondary)" />
              <YAxis label={{ value: 'No. of Products', angle: -90, position: 'insideLeft', fontSize: 10, fill: 'var(--secondary)' }} fontSize={10} stroke="var(--secondary)" allowDecimals={false} />
              <Tooltip content={<MarginTooltip />} cursor={{fill: 'rgba(243, 244, 246, 0.5)'}} />
              <Bar isAnimationActive={false} dataKey="Products" radius={[4, 4, 0, 0]}>
                 {profitMarginDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer></div> : <p className="text-secondary">No eligible product values to display.</p>}
        </Card>
      </div>

      <Modal open={showLowStockPopup} onClose={() => setShowLowStockPopup(false)}
        title="Low stock" description={'Showing ' + lowStockProducts.length + ' of ' + keyMetrics.lowStockCount + ' products'}>
        {!lowStockProducts.length && <p>No low-stock products.</p>}
        <ul className="divide-y divide-divider text-sm">
          {lowStockProducts.map((item, idx) => <li key={idx} className="flex flex-wrap items-center justify-between gap-2 py-3 [overflow-wrap:anywhere]">
            <span className="font-medium">{item.name}</span>
            <span className={'numeric rounded-control px-2 py-1 text-xs ' + (item.currentStock === 0 ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning')}>
              {item.currentStock === 0 ? 'Out of stock' : item.currentStock + ' units'} (Min: {item.minimumStock})
            </span>
          </li>)}
        </ul>
      </Modal>

    </div>
  );
}