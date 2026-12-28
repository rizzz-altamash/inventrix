"use client";

import AccessScreen from '@/components/auth/AccessScreen';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import {
  ComposedChart, Bar, Line, Dot, LineChart, BarChart, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, PieChart, Pie
} from 'recharts';
import { motion, AnimatePresence } from 'framer-motion';
import { ChartColumn, TrendingUp, AlertTriangle, Percent, LoaderCircle, RotateCcw, XCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';

const COLORS = ['#3b82f6', '#82ca9d', '#facc15', '#fb923c', '#8884d8', '#2dd4bf', '#ef4444', '#a855f7', '#14b8a6', '#64748b'];

const currencyFormat = (value, currency) => value == null || !currency ? 'Unavailable' :
  new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(value);

const getStockColor = (current, min) => {
  if (current === undefined || min === undefined) return '#64748b';
  if (current === 0) return '#ef4444';
  if (current <= min) return '#facc15';
  return '#82ca9d';
};

const StatCard = ({ icon, title, value, unit, onIconClick }) => (
  <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
    className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
    <div className="flex items-center gap-4">
        <div className={`p-3 rounded-lg cursor-pointer ${title === 'Low stock' && value > 0 ? 'bg-red-100 text-red-600 border border-red-200 animate-pulse' : 'bg-blue-100 text-blue-600'}`}
         onClick={onIconClick} role="button">
         {icon}
      </div>
      <div>
        <p className="text-sm text-gray-500 truncate">{title}</p>
        <p className="text-xl font-bold text-gray-800 truncate">
          {value}<span className="text-md font-medium text-gray-500">{unit}</span>
        </p>
      </div>
    </div>
  </motion.div>
);

const MarginTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    const productList = data.productList || [];
    
    return (
      <div className="p-3 bg-white border border-gray-200 rounded-lg text-sm text-gray-800 shadow-xl max-w-xs">
        <p className="font-semibold text-blue-600 mb-2">{`Margin: ${label}`}</p>
        <div className="flex items-center text-sm space-x-2 mb-2">
          <div className="w-2 h-2 rounded-full" style={{ backgroundColor: payload[0].color }}></div>
          <span>Products:</span>
          <span className="font-medium">{payload[0].value}</span>
        </div>
        
        {productList.length > 0 && (
          <div className="border-t pt-2 mt-2">
            <p className="font-medium text-xs text-gray-600 mb-1">Products in this range:</p>
            <ul className="list-disc list-inside max-h-28 overflow-y-auto text-xs text-gray-500 space-y-1">
              {productList.map((productName, index) => (
                <li key={index} className="truncate">{productName}</li>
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
      <div className="p-3 bg-white border border-gray-200 rounded-lg text-sm text-gray-800 shadow-xl">
        <p className="font-semibold text-blue-600 mb-2">{label || payload[0].name}</p>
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
  return <Dot cx={cx} cy={cy} r={5} fill={color} stroke="#fff" strokeWidth={2} />;
};

export default function ReportsClient() {
  const { data: session, status } = useSession();
  if (status === 'loading') return <AccessScreen message="Checking report access..." />;
  if (!session) return <p role="alert">Sign in to access reports.</p>;
  if (session.user.role !== 'admin') {
    return <p role="alert">Financial reports are available to administrators only.</p>;
  }
  return <FinancialReports key={session.user.id + session.user.organizationId} />;
}

function FinancialReports() {
  const workspaceFetch = useWorkspaceFetch();
  const [accessError, setAccessError] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showLowStockPopup, setShowLowStockPopup] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setAccessError('');
      setData(null);
      const res = await workspaceFetch('/api/reports', { cache: 'no-store' });
      if (res.status === 401 || res.status === 403) {
        setAccessError(res.status === 401
          ? 'Sign in to access reports.'
          : 'Financial reports are available to administrators only.');
        return;
      }
      if (!res.ok) throw new Error(`API Error: ${res.status}`);
      const result = await res.json();
      setData(result);
    } catch (error) {
      console.error("Failed to fetch report data:", error);
      toast.error("Could not load report data.");
    } finally {
      setLoading(false);
    }
  }, [workspaceFetch]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <LoaderCircle className="w-12 h-12 animate-spin text-blue-500" />
      </div>
    );
  }

  if (accessError) {
    return <div role="alert" className="text-center text-red-500">{accessError}</div>;
  }

  if (!data) {
    return <div className="text-center text-red-500">Could not load report data. Please try again.</div>;
  }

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
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Inventory Reports</h1>
        <p className="text-gray-600 mt-1">
          Active stock at current prices · {data.currency || 'Currency unconfirmed'}. Low stock includes zero.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <StatCard icon={<ChartColumn />} title="Stock at selling price" value={amount(keyMetrics.totalValue)} />
        <StatCard icon={<ChartColumn />} title="Inventory cost" value={amount(keyMetrics.inventoryCost)} />
        <StatCard icon={<TrendingUp />} title="Potential gross profit" value={amount(keyMetrics.potentialProfit)} />
        <StatCard icon={<AlertTriangle />} title="Low stock" value={keyMetrics.lowStockCount}
          unit={` · ${keyMetrics.outOfStock} out of stock`} onIconClick={() => setShowLowStockPopup(true)} />
      </div>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Recorded sales · trailing 30 days</h2>
        <p className="text-sm text-slate-600">{new Date(data.start).toLocaleString()} to {new Date(data.end).toLocaleString()} (exclusive).
          Includes archived products sold during this period. Sales use the selling price and unit cost recorded at the time.
          Returns ({keyMetrics.returnedUnits} units) restore stock. Amounts exclude refunds.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[
            ['Sales revenue', amount(keyMetrics.revenue)], ['Cost of goods sold', amount(keyMetrics.cogs)],
            ['Gross profit', amount(keyMetrics.grossProfit)], ['Gross margin', ratio(keyMetrics.grossMargin, '%')],
            ['Average inventory cost', amount(keyMetrics.averageCost)], ['Inventory turnover', ratio(keyMetrics.turnover)],
            ['GMROI', ratio(keyMetrics.gmroi)]
          ].map(([title, value]) => <StatCard key={title} icon={title === 'Gross margin' ? <Percent /> : <RotateCcw />}
            title={title} value={value} />)}
        </div>
        <p className="text-sm text-slate-600">Average cost uses opening and closing inventory. Turnover and GMROI are period multiples.
          Missing or incompatible facts, no recorded sales, unpriced returns or a zero denominator can make a metric unavailable.</p>
      </section>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div className="p-4 bg-white rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Stock value and potential gross profit · top 10 by potential profit</h2>
          <ResponsiveContainer width="100%" height={280}>
            <ComposedChart data={profitabilityByProduct} margin={{ top: 5, right: 5, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="#e5e7eb"/>
              <XAxis dataKey="name" stroke="#6b7280" fontSize={10} tick={{ angle: -25, textAnchor: 'end' }} height={50} />
              <YAxis 
                yAxisId="left" 
                stroke="#6b7280" 
                fontSize={10} 
                tickFormatter={value => Intl.NumberFormat('en-IN', { notation: 'compact' }).format(value)}
                domain={yAxisDomain}
              />
              <Tooltip content={<CustomTooltip currency={data.currency} />} />
              <Legend wrapperStyle={{fontSize: "12px"}}/>
              <Bar yAxisId="left" dataKey="totalValue" name="Stock at selling price">
                {profitabilityByProduct.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={getStockColor(entry.currentStock, entry.minimumStock)} />
                ))}
              </Bar>
              <Line yAxisId="left" dataKey="totalProfit" stroke={COLORS[1]} name="Potential gross profit" strokeWidth={2} dot={{r: 3}} activeDot={{r: 5}} />
            </ComposedChart>
          </ResponsiveContainer>
        </motion.div>
        <motion.div className="p-4 bg-white rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Stock levels · top 10 by potential profit</h2>
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={profitabilityByProduct} margin={{ top: 5, right: 5, left: -10, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="#e5e7eb"/>
                  <XAxis dataKey="name" stroke="#6b7280" fontSize={10} tick={{ angle: -25, textAnchor: 'end' }} height={50} />
                  <YAxis fontSize={10} stroke="#6b7280" />
                  <Tooltip content={<CustomTooltip currency={data.currency} />} />
                  <Legend wrapperStyle={{fontSize: "12px"}}/>
                  <Line dataKey="currentStock" name="Current Stock" stroke={COLORS[4]} strokeWidth={2} dot={<CustomizedStockDot />} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div className="p-4 bg-white rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4 text-center">Stock at selling price by product</h2>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={productValueDistribution} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} labelLine={false}>
                {productValueDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} /> )}
              </Pie>
              <Tooltip content={<CustomTooltip currency={data.currency} />} />
              <Legend wrapperStyle={{fontSize: "12px"}} formatter={(value) => value.length > 20 ? `${value.substring(0, 20)}...` : value} />
            </PieChart>
          </ResponsiveContainer>
        </motion.div>
        
        <motion.div className="p-4 bg-white rounded-xl shadow-sm border border-gray-100">
          <h2 className="text-lg font-semibold text-gray-800 mb-4">Potential margin by product · positive prices only</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={profitMarginDistribution} margin={{ top: 5, right: 20, left: 15, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.4} stroke="#e5e7eb" />
              <XAxis dataKey="name" fontSize={10} stroke="#6b7280" />
              <YAxis label={{ value: 'No. of Products', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#6b7280' }} fontSize={10} stroke="#6b7280" allowDecimals={false} />
              <Tooltip content={<MarginTooltip />} cursor={{fill: 'rgba(243, 244, 246, 0.5)'}} />
              <Bar dataKey="Products" radius={[4, 4, 0, 0]}>
                 {profitMarginDistribution.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>

      <AnimatePresence>
        {showLowStockPopup && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 backdrop-blur-sm bg-black/20 flex justify-center items-center p-4"
            onClick={() => setShowLowStockPopup(false)}>
            <motion.div initial={{ scale: 0.95, y: -20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: -20 }}
              className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 relative"
              onClick={(e) => e.stopPropagation()}>
              <button onClick={() => setShowLowStockPopup(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                <XCircle size={24} />
              </button>
              <h2 className="text-xl font-bold text-gray-800 mb-4">Low stock · showing {lowStockProducts.length} of {keyMetrics.lowStockCount}</h2>
              <div className="space-y-3 max-h-[40vh] overflow-y-auto pr-2">
                {lowStockProducts.map((item, idx) => (
                  <div key={idx} className="flex justify-between items-center text-sm text-gray-700 border-b pb-2">
                    <span className="font-medium">{item.name}</span>
                    <span className="text-xs font-mono bg-red-100 text-red-700 px-2 py-1 rounded">
                      {item.currentStock === 0 ? 'Out of stock' : item.currentStock + ' units'} (Min: {item.minimumStock})
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}