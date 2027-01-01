'use client';

import { productCreate, productPatch } from '@/lib/productRules';
import LoadError from '@/components/LoadError';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useSession } from 'next-auth/react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState, useEffect, useCallback } from 'react';
import { useInventoryContext } from '../../context/InventoryContext';
import { Archive, ArchiveRestore, Eye, Package, Pencil, Plus } from 'lucide-react';
import { Prices, StockLevel } from '@/components/ProductStock.jsx';
import Layout from '../../components/Layout/Layout';
import Button, { IconButton } from '../../components/ui/Button';
import Input, { SearchInput, Select, Textarea } from '../../components/ui/Input';
import { Pagination } from '@/components/ui/Data';
import { EmptyState, LoadingState } from '@/components/ui/Feedback';
import { Modal, Tooltip } from '@/components/ui/Overlays';
import { Card } from '@/components/ui/Surface';
import ProductDetailModal from '../../components/ProductDetailModal';
import { toast } from 'react-hot-toast';

const ProductCard = ({ product, onEdit, onArchive, onView }) => {
  const { data: session } = useSession();
  return <Card as="article" flush className="flex flex-col p-4 xl:p-5">
    <div className="mb-4 flex-1">
      <h2 className="text-base font-semibold leading-snug tracking-tight text-heading">{product.name}</h2>
      <p className="mt-1 font-mono text-xs text-secondary">SKU {product.sku}</p>
      <p className="mt-3 flex items-center gap-2 text-xs font-medium text-secondary">
        <span aria-hidden className="size-2 shrink-0 rounded-full bg-muted" style={{ backgroundColor: product.category?.color }} />
        {product.category?.name || 'Uncategorized'}
      </p>
    </div>
    <div className="space-y-4 border-y border-divider py-4">
      <StockLevel product={product} />
      <Prices product={product} currency={session?.user?.currency} />
    </div>
    <div className="mt-3 flex items-center gap-1">
      <Button variant="secondary" className="flex-1 gap-2 px-2" onClick={() => onView(product)}>
        <Eye size={16} aria-hidden />View
      </Button>
      {onEdit && <Button variant="ghost" className="flex-1 gap-2 px-2" onClick={() => onEdit(product)}>
        <Pencil size={15} aria-hidden />Edit
      </Button>}
      {onArchive && <Tooltip text="Archive product">
        {id => <IconButton label={'Archive ' + product.name} aria-describedby={id} onClick={() => onArchive(product)}
          className="text-danger enabled:hover:bg-danger-soft enabled:hover:text-danger">
          <Archive size={17} aria-hidden />
        </IconButton>}
      </Tooltip>}
    </div>
  </Card>;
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
        maximumStock: product.maximumStock ?? '',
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

  return (
    <Modal open={isOpen} onClose={onClose} busy={loading} title={product ? 'Edit product' : 'Add product'}>
      <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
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

          <Textarea label="Description" rows={2} value={formData.description} maxLength={1000}
            onChange={e => setFormData({ ...formData, description: e.target.value })} />
          <Select label="Category" value={formData.category} required
            onChange={e => setFormData({ ...formData, category: e.target.value })}>
              <option value="">Select Category</option>
              {categories.map(category => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
          </Select>

          <h3 className="border-t border-divider pt-4 font-semibold text-heading">Pricing and stock</h3>
          <div className="grid gap-4 sm:grid-cols-2">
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 [&>*:first-child]:col-span-2 sm:[&>*:first-child]:col-span-1">
            {product ? <p className="text-xs leading-5 text-secondary">
              Current stock · {product.stockUncertain ? 'Refresh required' : product.currentStock + ' units'}<br />Use Inventory → Update Stock to adjust the balance.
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

          <div className="border-t border-divider pt-4">
            <h3 className="font-semibold text-heading mb-3">Supplier Information</h3>
            <div className="grid gap-4 sm:grid-cols-2">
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

          <div className="sticky bottom-0 flex gap-2 border-t border-divider bg-elevated pt-3 after:absolute after:inset-x-0 after:top-full after:h-panel after:bg-elevated">
            <Button type="button" variant="outline" disabled={loading} onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={loading} className="flex-1">
              {loading ? 'Saving...' : (product ? 'Update product' : 'Create product')}
            </Button>
          </div>
      </form>
    </Modal>
  );
};

export default function ProductsPage() {
  return <Suspense fallback={<LoadingState label="Loading products" />}><ProductResults /></Suspense>;
}

function ProductResults() {
  const params = useSearchParams();
  return <Catalog key={params.toString()} highlight={params.get('highlight')} category={params.get('category')} />;
}

function Catalog({ highlight, category }) {
  const [focusedId, setFocusedId] = useState(highlight);
  const { data } = useSession();
  const canManage = data?.user?.role === 'admin' || data?.user?.permissions?.includes('manage_inventory');
  const workspaceFetch = useWorkspaceFetch();
  const { products, loading, failed, refetch } = useInventoryContext();
  const [archive, setArchive] = useState(null);
  const [categories, setCategories] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(category || '');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [productToView, setProductToView] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 12;
  const filtering = Boolean(focusedId || searchTerm.trim() || selectedCategory);
  function resetFilters() {
    setFocusedId(null);
    setSearchTerm('');
    setSelectedCategory('');
    setCurrentPage(1);
  }

  const searchTermLower = searchTerm.trim().toLowerCase();
  const filteredProducts = (products ?? []).filter(product => {
    if (focusedId && product._id !== focusedId) return false;
    const nameMatch = product.name.toLowerCase().includes(searchTermLower);
    const skuMatch = product.sku.toLowerCase().includes(searchTermLower);
    const categoryMatch = !selectedCategory || product.category?._id === selectedCategory;
    return (nameMatch || skuMatch || product.category?.name?.toLowerCase().includes(searchTermLower)) && categoryMatch;
  }) || [];

  const totalPages = Math.ceil(filteredProducts.length / productsPerPage);
  const visiblePage = Math.min(currentPage, totalPages || 1);
  const indexOfLastProduct = visiblePage * productsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
  const currentProducts = filteredProducts.slice(indexOfFirstProduct, indexOfLastProduct);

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
    if (navigator.onLine) fetchCategories();
    window.addEventListener('online', fetchCategories);
    return () => window.removeEventListener('online', fetchCategories);
  }, [fetchCategories]);

  const filterCategories = categories.length ? categories : [...new Map((products ?? [])
    .filter(p => p.category?._id).map(p => [p.category._id, p.category])).values()];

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
        <LoadingState label="Loading products" />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="relative space-y-3">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-page font-semibold tracking-tight text-heading">Products</h1>
          {canManage && <Button className="gap-2 px-3 text-sm" onClick={handleAddProduct}>
            <Plus size={17} aria-hidden />Add product
          </Button>}
        </header>
        <div className="flex flex-col gap-3 sm:flex-row">
          <SearchInput aria-label="Search products" placeholder="Search name, SKU or category"
            value={searchTerm} onChange={e => { setFocusedId(null); setSearchTerm(e.target.value); setCurrentPage(1); }} />
          <div className="sm:w-52 sm:shrink-0 xl:w-64">
            <Select aria-label="Filter by category" value={selectedCategory}
              onChange={e => { setFocusedId(null); setSelectedCategory(e.target.value); setCurrentPage(1); }}>
              <option value="">All categories</option>
              {filterCategories.map(category => (
                <option key={category._id} value={category._id}>{category.name}</option>
              ))}
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
          <p role="status" className="numeric text-secondary">{filteredProducts.length.toLocaleString()} {filteredProducts.length === 1 ? 'product' : 'products'}</p>
          {filtering && <Button variant="ghost" className="px-1 text-sm text-accent" onClick={resetFilters}>Clear filters</Button>}
          {canManage && <Button variant="ghost" className="gap-2 px-1 text-sm" aria-haspopup="dialog" onClick={() => viewArchive()}>
            <Archive size={16} aria-hidden />Archived products
          </Button>}
        </div>
        {canManage && archive && <Modal open onClose={() => setArchive(null)} title="Archived products">
          {!archive.products.length && <p className="text-sm text-secondary">No archived products.</p>}
          <ul className="divide-y divide-divider">
            {archive.products.map(p => <li key={p._id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                <p className="font-semibold text-heading">{p.name}</p>
                <p className="mt-1 text-xs text-secondary">{p.sku} &middot; {p.stockUncertain ? 'Refresh required' : p.currentStock + ' units'}</p>
              </div>
              <Button variant="secondary" className="gap-2 px-3" onClick={() => restore(p)}>
                <ArchiveRestore size={16} aria-hidden />Restore
              </Button>
            </li>)}
          </ul>
          <div className="flex justify-between gap-2">
            {archive.pagination.page > 1 && <Button variant="outline" onClick={() => viewArchive(archive.pagination.page - 1)}>Previous</Button>}
            {archive.pagination.page < archive.pagination.pages && <Button variant="outline" onClick={() => viewArchive(archive.pagination.page + 1)}>Next</Button>}
          </div>
        </Modal>}
        {filteredProducts.length > 0 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 min-[72rem]:grid-cols-3 min-[90rem]:grid-cols-4 xl:gap-5">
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

            <Pagination page={visiblePage} pages={totalPages} onChange={setCurrentPage} />
          </>
        ) : (
          <EmptyState icon={Package} title={filtering ? 'No matching products' : 'No products yet'}
            description={filtering ? 'Try another name, SKU or category.' : 'Active products will appear here.'}>
            {!filtering && canManage && <Button onClick={handleAddProduct}>Add product</Button>}
          </EmptyState>
        )}

        {canManage && isModalOpen && (
          <ProductModal
            product={selectedProduct}
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSave={refetch}
            categories={categories}
          />
        )}

        {isDetailModalOpen && (
          <ProductDetailModal
            product={productToView}
            isOpen={isDetailModalOpen}
            onClose={handleCloseDetailModal}
            onEdit={canManage ? handleEditFromDetail : null}
          />
        )}
      </div>
    </Layout>
  );
}
