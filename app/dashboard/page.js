'use client';

import { isLow, signedChange, stockValue } from '@/lib/stockRules';

import { dashboardCsv } from '@/lib/dashboardCsv';
import LoadError from '@/components/LoadError';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useState, useEffect } from 'react';
import { useInventoryContext } from '../../context/InventoryContext';
import JoiningCode from '@/components/organizations/JoiningCode';
import { useAuth } from '../../hooks/useAuth';
import { motion } from 'framer-motion';
import { 
  CubeIcon,
  ChartBarIcon,
  ExclamationTriangleIcon,
  ArrowTrendingUpIcon,
  EyeIcon,
  BellIcon,
  ClockIcon,
  ChevronRightIcon
} from '@heroicons/react/24/outline';
import Layout from '../../components/Layout/Layout';
import { formatDate, formatStockMoney } from '../../lib/utils';
import { toast } from 'react-hot-toast';

const MobileStatCard = ({ title, value, icon: Icon, color = 'blue' }) => {
  const colorClasses = {
    blue: 'from-blue-500 to-blue-600',
    green: 'from-green-500 to-green-600',
    red: 'from-red-500 to-red-600',
    purple: 'from-purple-500 to-purple-600',
    orange: 'from-orange-500 to-orange-600'
  };

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 hover:shadow-md transition-all duration-200"
    >
      <div className="flex items-center justify-between gap-1">
        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
          <p className="text-xs font-medium text-gray-600 mb-1">
            {title}
          </p>
          <p className="numeric text-base min-[420px]:text-xl xl:text-2xl font-bold text-gray-900">
            {value}
          </p>
        </div>
        <div className={`hidden min-[480px]:block lg:hidden 2xl:block p-2 lg:p-3 rounded-lg bg-gradient-to-r ${colorClasses[color]}`}>
          <Icon className="h-5 w-5 lg:h-6 lg:w-6 text-white" />
        </div>
      </div>
    </motion.div>
  );
};

const MobileAlertCard = ({ type, title, message, count, color }) => (
  <motion.div
    whileTap={{ scale: 0.98 }}
    className={`bg-white rounded-lg border-l-4 p-3 shadow-sm border-${color}-500`}
  >
    <div className="flex items-center justify-between">
      <div className="flex min-w-0 items-center flex-1 pr-2">
        <div className={`p-1.5 rounded-lg bg-${color}-100`}>
          <ExclamationTriangleIcon className={`h-4 w-4 text-${color}-600`} />
        </div>
        <div className="ml-3 flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-gray-900">
            {title}
          </h4>
          <p className="text-xs text-gray-600">
            {message}
          </p>
        </div>
      </div>
      <div className={`px-2 py-1 rounded-full bg-${color}-100 text-${color}-800 text-xs font-medium`}>
        {count}
      </div>
    </div>
  </motion.div>
);

const MobileActivityCard = ({ activity }) => {
  const type = activity.type;
  const action =
    type === 'in'
      ? 'Stock In'
      : type === 'out'
      ? 'Stock Out'
      : type === 'transfer'
      ? 'Transfer'
      : type === 'adjustment'
      ? 'Adjustment'
      : 'Activity';
  const product = activity.productId?.name || 'Unknown Product';
  const quantity = signedChange(activity);
  const time = new Date(activity.timestamp).toLocaleString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: 'short',
  });
  
  return(
    <motion.div
      whileTap={{ scale: 0.98 }}
      className="flex items-center justify-between p-3 bg-white rounded-lg border border-gray-100 hover:shadow-sm transition-shadow"
    >
      <div className="flex items-center flex-1 min-w-0">
        <div className={`w-2 h-2 rounded-full mr-3 flex-shrink-0 ${
          type === 'in' ? 'bg-green-500' :
          type === 'out' ? 'bg-red-500' :
          type === 'transfer' ? 'bg-yellow-500' :
          'bg-blue-500'
        }`}></div>
        <div className="min-w-0 flex-1">
          <p className="font-medium text-gray-900 text-sm truncate">
            {action}
          </p>
          <p className="text-xs text-gray-600 truncate">
            {product}
          </p>
        </div>
      </div>
      <div className="text-right flex-shrink-0 ml-2">
        <p className={`font-medium text-sm ${
          type === 'in' ? 'text-green-600' :
          type === 'out' ? 'text-red-600' :
          'text-blue-600'
        }`}>
          {quantity}
        </p>
        <p className="text-xs text-gray-500">
          {time}
        </p>
      </div>
    </motion.div>
  )
};

export default function Dashboard() {
  const workspaceFetch = useWorkspaceFetch();
  const { session } = useAuth();
  const { products, movements, loading, failed, refetch } = useInventoryContext();
  const [dashboardData, setDashboardData] = useState({
    stats: {
      totalProducts: 0,
      totalValue: 0,
      lowStockItems: 0,
      outOfStock: 0,
      recentMovements: 0
    },
    recentActivity: [],
    alerts: [],
    topProducts: []
  });
  const [exportLoading, setExportLoading] = useState(false);

  const handleExportReport = async () => {
    try {
      setExportLoading(true);
      toast.loading('Preparing dashboard report...', { id: 'export-toast' });

      const response = await workspaceFetch('/api/dashboard?export=1');

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const exportData = await response.json();

      // Generate CSV content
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
      URL.revokeObjectURL(url);

      toast.success('Dashboard report exported successfully!', { id: 'export-toast' });
    } catch (error) {
      console.error('Export error:', error);
      toast.error('Export failed. Please try again.', { id: 'export-toast' });
    } finally {
      setExportLoading(false);
    }
  };

  useEffect(() => {
    if (products && movements) {
      const totalValue = stockValue(products);
      const lowStockProducts = products.filter(isLow);
      const outOfStockProducts = products.filter(p => p.currentStock === 0);
      const reorderRequiredProducts = lowStockProducts.filter(p => p.currentStock <= p.minimumStock / 2);

      const newAlerts = [
        {
          type: 'critical',
          title: 'Out of stock (subset)',
          message: `${outOfStockProducts.length} products are completely out of stock`,
          count: outOfStockProducts.length,
          color: 'red'
        },
        {
          type: 'warning',
          title: 'Low stock incl. zero',
          message: `${lowStockProducts.length} products at or below minimum, including zero`,
          count: lowStockProducts.length,
          color: 'yellow'
        },
        {
          type: 'info',
          title: 'At or below half minimum',
          message: `${reorderRequiredProducts.length} products at or below half their minimum`,
          count: reorderRequiredProducts.length,
          color: 'blue'
        }
      ];

      const topProducts = [...products]
        .sort((a, b) => (b.currentStock * b.price) - (a.currentStock * a.price))
        .slice(0, 4)
        .map(p => ({
          name: p.name,
          units: p.currentStock,
          stockValue: stockValue([p])
        }));

      setDashboardData({
        stats: {
          totalProducts: products.length,
          totalValue,
          lowStockItems: lowStockProducts.length,
          outOfStock: outOfStockProducts.length,
          recentMovements: movements.length,
        },
        recentActivity: movements,
        alerts: newAlerts,
        topProducts: topProducts,
      });
    }
  }, [products, movements]);

  if (failed) return <Layout><LoadError retry={refetch} /></Layout>;

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-4 lg:space-y-6">
        <JoiningCode user={session?.user} />
        {/* Mobile Header */}
        <div className="flex flex-col space-y-3 lg:flex-row lg:items-center lg:justify-between lg:space-y-0">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">
              Welcome back!
            </h1>
            <p className="text-sm lg:text-base text-gray-600 mt-1">
              Loaded inventory includes pending edits. Exports use synced records.
            </p>
          </div>
          {(session.user.role === 'admin' || session.user.permissions?.includes('export_data')) && (
            <div className="flex space-x-2 lg:space-x-3">
              <motion.button
                whileTap={{ scale: 0.95 }}
                onClick={handleExportReport}
                disabled={exportLoading}
                className="flex-1 lg:flex-none bg-white border border-gray-300 text-gray-700 hover:bg-gradient-to-r from-blue-600 to-purple-600 hover:text-white px-4 py-2 rounded-lg font-medium text-sm shadow-lg hover:shadow-xl hover:scale-105 transition-all duration-200"
              >
                {exportLoading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 lg:h-5 lg:w-5 border-b-2 border-white mr-2"></div>
                    Exporting...
                  </>
                ) : (
                  'Export Report'
                )}
              </motion.button>
            </div>
          )}
        </div>

        {/* Mobile Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 lg:gap-6">
          <MobileStatCard
            title="Products"
            value={dashboardData.stats.totalProducts.toLocaleString()}
            icon={CubeIcon}
            color="blue"
          />
          <MobileStatCard
            title="Stock at selling price"
            value={formatStockMoney(dashboardData.stats.totalValue, session.user.currency)}
            icon={ChartBarIcon}
            color="green"
          />
          <MobileStatCard
            title="Low stock incl. zero"
            value={dashboardData.stats.lowStockItems}
            icon={ExclamationTriangleIcon}
            color="orange"
          />
          <MobileStatCard
            title="Out of stock (subset)"
            value={dashboardData.stats.outOfStock}
            icon={ExclamationTriangleIcon}
            color="red"
          />
          <div className="col-span-2 lg:col-span-1">
            <MobileStatCard
              title="Loaded movements"
              value={dashboardData.stats.recentMovements}
              icon={ArrowTrendingUpIcon}
              color="purple"
            />
          </div>
        </div>

        {/* Mobile Alerts */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <div className="p-2 bg-red-100 rounded-lg mr-3">
                <ExclamationTriangleIcon className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <h2 className="text-lg lg:text-xl font-bold text-gray-900">
                  Active Alerts
                </h2>
                <p className="text-xs lg:text-sm text-gray-600">
                  Critical notifications
                </p>
              </div>
            </div>
            <ChevronRightIcon className="h-5 w-5 text-gray-400" />
          </div>
          
          <div className="space-y-3">
            {dashboardData.alerts && dashboardData.alerts.map((alert, index) => (
              <MobileAlertCard key={index} {...alert} />
            ))}
          </div>
        </div>

        {/* Mobile Bottom Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-6">
          {/* Recent Activity */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="p-2 bg-blue-100 rounded-lg mr-3">
                  <ClockIcon className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-lg lg:text-xl font-bold text-gray-900">
                    Recent Activity
                  </h2>
                  <p className="text-xs lg:text-sm text-gray-600">
                    Latest movements
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-2">
              {dashboardData.recentActivity.slice(0, 4).map((activity, index) => (
                <MobileActivityCard key={activity._id || activity.id || index} activity={activity} />
              ))}
            </div>
          </div>

          {/* Top Products */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 lg:p-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <div className="p-2 bg-green-100 rounded-lg mr-3">
                  <ChartBarIcon className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <h2 className="text-lg lg:text-xl font-bold text-gray-900">
                    Top Products
                  </h2>
                  <p className="text-xs lg:text-sm text-gray-600">
                    Ranked by stock value at selling price
                  </p>
                </div>
              </div>
            </div>
            
            <div className="space-y-2">
              {dashboardData.topProducts && dashboardData.topProducts.map((product, index) => (
                <motion.div
                  key={`top-product-${index}`}
                  whileTap={{ scale: 0.98 }}
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors"
                >
                  <div className="flex items-center flex-1 min-w-0">
                    <div className="w-6 h-6 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg flex items-center justify-center text-white font-bold text-xs mr-3 flex-shrink-0">
                      {index + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-gray-900 text-sm truncate">
                        {product.name}
                      </p>
                      <p className="text-xs text-gray-600">
                        {product.units} units on hand
                      </p>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0 ml-2">
                    <p className="font-medium text-gray-900 text-sm">
                      {formatStockMoney(product.stockValue, session.user.currency)}
                    </p>
                    <p className="text-xs text-green-600">
                      Stock value
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
