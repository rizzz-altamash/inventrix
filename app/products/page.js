'use client';

import { productCreate, productPatch } from '@/lib/productRules';
import LoadError from '@/components/LoadError';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useSession } from 'next-auth/react';
import { useState, useEffect, useCallback } from 'react';
import { useInventoryContext } from '../../context/InventoryContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  PlusIcon,
  MagnifyingGlassIcon,
  FunnelIcon,
  CubeIcon,
  EyeIcon,
  PencilIcon,
  ArchiveBoxIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import Layout from '../../components/Layout/Layout';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import ProductDetailModal from '../../components/ProductDetailModal';
import { formatStockMoney, cn } from '../../lib/utils';
import { toast } from 'react-hot-toast';

const ProductCard = ({ product, onEdit, onArchive, onView }) => {
  const { data: session } = useSession();
  const getStockStatus = () => {
    if (product.currentStock === 0) return 'out-of-stock';
    if (product.currentStock <= product.minimumStock) return 'low-stock';
    return 'good';
  };

  const getStockColor = () => {
    switch (getStockStatus()) {
      case 'out-of-stock': return 'text-red-600 bg-red-100';
      case 'low-stock': return 'text-yellow-600 bg-yellow-100';
      default: return 'text-green-600 bg-green-100';
    }
  };

  const getStockPercentage = () => {
    return Math.min((product.currentStock / product.maximumStock) * 100, 100);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all duration-300"
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-gray-900 mb-1 line-clamp-2">
            {product.name}
          </h3>
          <p className="text-sm text-gray-500">SKU: {product.sku}</p>
          <div className="flex items-center mt-2">
            <span 
              className="inline-block w-3 h-3 rounded-full mr-2"
              style={{ backgroundColor: product.category?.color || '#3B82F6' }}
            />
            <span className="text-sm text-gray-600">{product.category?.name}</span>
          </div>
        </div>
        {getStockStatus() === 'out-of-stock' && (
          <ExclamationTriangleIcon className="h-6 w-6 text-red-500" />
        )}
      </div>

      {/* Stock Level */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm text-gray-600">Stock Level</span>
          <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStockColor()}`}>
            {product.currentStock} units
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div 
            className={`h-2 rounded-full transition-all duration-300 ${
              getStockStatus() === 'out-of-stock' ? 'bg-red-500' :
              getStockStatus() === 'low-stock' ? 'bg-yellow-500' : 'bg-green-500'
            }`}
            style={{ width: `${getStockPercentage()}%` }}
          />
        </div>
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>Min: {product.minimumStock}</span>
          <span>Max: {product.maximumStock}</span>
        </div>
      </div>

      {/* Price Info */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div>
          <p className="text-xs text-gray-500">Selling Price</p>
          <p className="font-semibold text-gray-900">{formatStockMoney(product.price, session?.user?.currency)}</p>
        </div>
        <div>
          <p className="text-xs text-gray-500">Stock at selling price</p>
          <p className="font-semibold text-gray-900">
            {formatStockMoney(product.currentStock * product.price, session?.user?.currency)}
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="flex space-x-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onView(product)}
          className="flex-1"
        >
          <EyeIcon className="h-4 w-4 mr-1" />
          View
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={!onEdit}
          onClick={() => onEdit(product)}
          className="flex-1"
        >
          <PencilIcon className="h-4 w-4 mr-1" />
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          title="Archive product" aria-label={`Archive ${product.name}`}
          disabled={!onArchive}
          onClick={() => onArchive(product)}
          className="text-red-600 hover:text-red-700 hover:bg-red-50"
        >
          <ArchiveBoxIcon className="h-4 w-4" />
        </Button>
      </div>
    </motion.div>
  );
};

const ProductModal = ({ product, isOpen, onClose, onSave, categories }) => {
  const workspaceFetch = useWorkspaceFetch();
  const { data: session } = useSession();
  const canEditCost = !product || session?.user?.role === 'admin';
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    sku: '',
    category: '',
    price: '',
    costPrice: '',
    currentStock: '',
    minimumStock: '',
    maximumStock: '',
    supplier: {
      name: '',
      contactEmail: '',
      contactPhone: ''
    }
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (product) {
      setFormData({
        name: product.name || '',
        description: product.description || '',
        sku: product.sku || '',
        category: product.category?._id || '',
        price: product.price ?? '',
        costPrice: product.costPrice ?? '',
        currentStock: product.currentStock ?? '',
        minimumStock: product.minimumStock ?? '',
        maximumStock: product.maximumStock || '',
        supplier: {
          name: product.supplier?.name || '',
          contactEmail: product.supplier?.contactEmail || '',
          contactPhone: product.supplier?.contactPhone || ''
        }
      });
    } else {
      setFormData({
        name: '',
        description: '',
        sku: '',
        category: '',
        price: '',
        costPrice: '',
        currentStock: '',
        minimumStock: '10',
        maximumStock: '500',
        supplier: {
          name: '',
          contactEmail: '',
          contactPhone: ''
        }
      });
    }
  }, [product]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const method = product ? 'PUT' : 'POST';
      const url = product ? `/api/products/${product._id}` : '/api/products';
      
      const payload = { ...formData };
      if (product) delete payload.currentStock;
      if (!canEditCost) delete payload.costPrice;
      const checked = (product ? productPatch : productCreate).safeParse(payload);
      if (Number(payload.minimumStock) >= Number(payload.maximumStock))
        return toast.error('Minimum stock must be below maximum stock.');
      if (!checked.success) return toast.error('Check ' + (checked.error.issues[0].path.join(' ') || 'product details') + '.');
      const response = await workspaceFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(checked.data)
      });

      if (response.ok) {
        toast.success(product ? 'Product updated successfully' : 'Product created successfully');
        onSave();
        onClose();
      } else {
        const data = await response.json();
        toast.error(data.message || 'Operation failed');
      }
    } catch (error) {
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 backdrop-blur-sm bg-opacity-50 flex items-center justify-center z-50 p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-900">
            {product ? 'Edit Product' : 'Add New Product'}
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Product Name" maxLength={100}
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
            />
            <Input
              label="SKU" maxLength={64} pattern="(?:[A-Za-z0-9]|-){1,64}" title="Use letters, numbers and hyphens"
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description} maxLength={1000}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              required
              className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">Select Category</option>
              {categories.map(category => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Selling Price"
              type="number"
              step="0.01"
              min="0"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: e.target.value })}
              required
            />
            {canEditCost && (
              <Input
                label="Cost Price"
                type="number"
                step="0.01"
                min="0"
                value={formData.costPrice}
                onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })}
                required
              />
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {product ? <p className="text-sm text-slate-600">
              Current stock · {product.currentStock} units<br />Use Inventory → Update Stock to adjust the balance.
            </p> : <Input
              label="Opening Stock"
              type="number"
              min="0"
              value={formData.currentStock}
              onChange={(e) => setFormData({ ...formData, currentStock: e.target.value })}
              required
            />}
            <Input
              label="Minimum Stock"
              type="number"
              min="0"
              value={formData.minimumStock}
              onChange={(e) => setFormData({ ...formData, minimumStock: e.target.value })}
              required
            />
            <Input
              label="Maximum Stock"
              type="number"
              min="1"
              value={formData.maximumStock}
              onChange={(e) => setFormData({ ...formData, maximumStock: e.target.value })}
              required
            />
          </div>

          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Supplier Information</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Supplier Name"
                value={formData.supplier.name}
                onChange={(e) => setFormData({
                  ...formData,
                  supplier: { ...formData.supplier, name: e.target.value }
                })}
              />
              <Input
                label="Contact Email"
                type="email"
                value={formData.supplier.contactEmail}
                onChange={(e) => setFormData({
                  ...formData,
                  supplier: { ...formData.supplier, contactEmail: e.target.value }
                })}
              />
            </div>
            <div className="mt-4">
              <Input
                label="Contact Phone"
                value={formData.supplier.contactPhone}
                onChange={(e) => setFormData({
                  ...formData,
                  supplier: { ...formData.supplier, contactPhone: e.target.value }
                })}
              />
            </div>
          </div>

          <div className="flex space-x-4 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="flex-1"
            >
              {loading ? 'Saving...' : (product ? 'Update Product' : 'Create Product')}
            </Button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

export default function ProductsPage() {
  const { data } = useSession();
  const canManage = data?.user?.role === 'admin' || data?.user?.permissions?.includes('manage_inventory');
  const workspaceFetch = useWorkspaceFetch();
  const { products, loading, failed, refetch } = useInventoryContext();
  const [archive, setArchive] = useState(null);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [productToView, setProductToView] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [productsPerPage] = useState(12);

  const filteredProducts = products?.filter(product => {
    const searchTermLower = searchTerm.toLowerCase();
    const nameMatch = product.name.toLowerCase().includes(searchTermLower);
    const skuMatch = product.sku.toLowerCase().includes(searchTermLower);
    const categoryMatch = !selectedCategory || product.category?._id === selectedCategory;
    return (nameMatch || skuMatch) && categoryMatch;
  }) || [];

  const indexOfLastProduct = currentPage * productsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct);
  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await workspaceFetch('/api/categories');
      if (!response.ok) throw new Error('Categories unavailable');
      const data = await response.json();
      if (Array.isArray(data)) setCategories(data);
    } catch (error) {
      console.error('Failed to fetch categories');
    }
  }, [workspaceFetch]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const handleAddProduct = () => {
    setSelectedProduct(null);
    setIsModalOpen(true);
  };

  const handleEditProduct = (product) => {
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  async function viewArchive(page = 1) {
    try {
      const res = await workspaceFetch('/api/products?status=archived&page=' + page);
      if (!res.ok) throw new Error();
      setArchive(await res.json());
    } catch { toast.error('Connect to load archived products.'); }
  }

  async function restore(product) {
    try {
      const res = await workspaceFetch('/api/products/' + product._id, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore' })
      });
      if (!res.ok) return toast.error((await res.json()).message);
      toast.success('Product restored');
      setArchive(null);
      refetch();
    } catch { toast.error('Refresh to confirm the product status.'); }
  }

  const handleArchiveProduct = async (product) => {
    if (!confirm('Archive this product? Its SKU stays reserved and its history is preserved. Pending movements may need review.')) return;

    try {
      const response = await workspaceFetch(`/api/products/${product._id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast.success('Product archived successfully');
        refetch();
      } else {
        toast.error('Failed to archive product');
      }
    } catch (error) {
      toast.error('An error occurred');
    }
  };

  const handleViewProduct = (product) => {
    console.log('View product:', product);
    setProductToView(product);
    setIsDetailModalOpen(true);
  };

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
    setProductToView(null);
  };
  
  const handleEditFromDetail = (product) => {
    setIsDetailModalOpen(false);
    setSelectedProduct(product);
    setIsModalOpen(true);
  };

  if (failed) return <Layout><LoadError retry={refetch} /></Layout>;

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-500"></div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Products</h1>
            <p className="text-gray-600 mt-1">
              Manage your inventory products and stock levels
            </p>
          </div>
          <Button disabled={!canManage} onClick={handleAddProduct} className="mt-4 lg:mt-0">
            <PlusIcon className="h-5 w-5 mr-2" />
            Add Product
          </Button>
        </div>

        {canManage && <div className="space-y-2">
          <button className="text-sm font-semibold text-indigo-700" aria-expanded={!!archive}
            onClick={() => archive ? setArchive(null) : viewArchive()}>
            {archive ? 'Hide archived products' : 'View archived products'}
          </button>
          {archive && <div className="rounded-xl border border-gray-200 bg-white p-4 text-sm">
            {!archive.products.length && <p>No archived products.</p>}
            {archive.products.map(p => <div key={p._id} className="flex items-center justify-between gap-3 py-2">
              <span className="break-all">{p.name} · {p.sku} · {p.currentStock} units</span>
              <button className="font-semibold text-indigo-700" onClick={() => restore(p)}>Restore</button>
            </div>)}
            {archive.pagination.page > 1 && <button className="mr-4" onClick={() => viewArchive(archive.pagination.page - 1)}>Previous</button>}
            {archive.pagination.page < archive.pagination.pages && <button onClick={() => viewArchive(archive.pagination.page + 1)}>Next</button>}
          </div>}
        </div>}
        {/* Filters */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <MagnifyingGlassIcon className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search products by name, SKU, or description..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10 pr-4 py-3 w-full border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <div className="lg:w-64">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full border border-gray-300 rounded-xl px-4 py-3 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">All Categories</option>
                {categories.map(category => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Products Grid */}
        {filteredProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {currentProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  onEdit={canManage ? handleEditProduct : null}
                  onArchive={canManage ? handleArchiveProduct : null}
                  onView={handleViewProduct}
                />
              ))}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex justify-center items-center space-x-2">
                <Button
                  variant="outline"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  Previous
                </Button>
                
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <Button
                    key={page}
                    variant={currentPage === page ? 'default' : 'outline'}
                    onClick={() => setCurrentPage(page)}
                    className="w-10 h-10"
                  >
                    {page}
                  </Button>
                ))}
                
                <Button
                  variant="outline"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-12">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gray-100 rounded-full mb-4">
              <CubeIcon className="h-8 w-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-600 mb-6">
              {searchTerm || selectedCategory 
                ? 'Try adjusting your search or filter criteria'
                : 'Get started by adding your first product'}
            </p>
            <Button disabled={!canManage} onClick={handleAddProduct}>
              <PlusIcon className="h-5 w-5 mr-2" />
              Add Your First Product
            </Button>
          </div>
        )}

        {/* Product Modal */}
        <AnimatePresence>
          <ProductModal
            product={selectedProduct}
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSave={refetch}
            categories={categories}
          />
        </AnimatePresence>

        {/* Product Detail Modal */}
        <AnimatePresence>
          <ProductDetailModal
            product={productToView}
            isOpen={isDetailModalOpen}
            onClose={handleCloseDetailModal}
            onEdit={canManage ? handleEditFromDetail : null}
          />
        </AnimatePresence>
      </div>
    </Layout>
  );
}
