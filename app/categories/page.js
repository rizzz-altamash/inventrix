'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { Pencil, Trash2, Plus, Palette } from 'lucide-react';
import { Card, StatusBadge } from '@/components/ui/Surface';
import LoadError from '@/components/LoadError';
import Layout from '../../components/Layout/Layout';
import Button from '../../components/ui/Button';
import Input, { Checkbox, Textarea } from '../../components/ui/Input';
import { LoadingState, EmptyState } from '@/components/ui/Feedback';
import { MetricCard } from '@/components/ui/Surface';
import { Modal } from '@/components/ui/Overlays';
import { toast } from 'react-hot-toast';
import { cn } from '../../lib/utils';

function CategoryCard({ category, onEdit, onDelete }) {
  return <Card as="article" className="flex flex-col gap-3">
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-control text-xl" style={{ backgroundColor: category.color }}>
        {category.icon || <Palette size={18} aria-hidden />}
      </span>
      <div className="min-w-0">
        <h2 className="font-semibold text-heading">{category.name}</h2>
        <p className="numeric text-xs text-secondary">{category.productCount || 0} products</p>
      </div>
    </div>
    <p className="flex-1 text-sm text-secondary">{category.description || 'No description'}</p>
    <div className="flex flex-wrap items-center justify-between border-t border-divider pt-2">
      <StatusBadge tone={category.isActive ? 'success' : 'neutral'}>{category.isActive ? 'Active' : 'Inactive'}</StatusBadge>
      <div className="flex">
        <Button variant="ghost" className="px-3" aria-label={'Edit ' + category.name} onClick={() => onEdit(category)}><Pencil size={16} /></Button>
        <Button variant="ghost" className="px-3 text-danger enabled:hover:bg-danger-soft" aria-label={'Delete ' + category.name} onClick={() => onDelete(category)}><Trash2 size={16} /></Button>
      </div>
    </div>
  </Card>;
}

const CategoryModal = ({ category, isOpen, onClose, onSave }) => {
  const workspaceFetch = useWorkspaceFetch();
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    color: '#3B82F6',
    icon: '📦',
    isActive: true
  });
  const [loading, setLoading] = useState(false);

  const colorOptions = [
    { name: 'Blue', value: '#3B82F6' },
    { name: 'Green', value: '#10B981' },
    { name: 'Yellow', value: '#F59E0B' },
    { name: 'Red', value: '#EF4444' },
    { name: 'Purple', value: '#8B5CF6' },
    { name: 'Pink', value: '#EC4899' },
    { name: 'Indigo', value: '#6366F1' },
    { name: 'Gray', value: '#6B7280' }
  ];

  const iconOptions = ['📦', '🪑', '💻', '☎', '📸', '🎒', '📝', '📚', '🔧', '🎨'];

  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name || '',
        description: category.description || '',
        color: category.color || '#3B82F6',
        icon: category.icon || '📦',
        isActive: category.isActive !== false
      });
    } else {
      setFormData({
        name: '',
        description: '',
        color: '#3B82F6',
        icon: '📦',
        isActive: true
      });
    }
  }, [category]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const method = category ? 'PUT' : 'POST';
      const url = category ? `/api/categories/${category._id}` : '/api/categories';
      
      const response = await workspaceFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        toast.success(category ? 'Category updated successfully' : 'Category created successfully');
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
    <Modal busy={loading} open={isOpen} onClose={onClose} title={category ? 'Edit Category' : 'Add New Category'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          label="Category Name"
          value={formData.name}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          placeholder="Enter category name"
          required
        />

        <Textarea label="Description" value={formData.description}
          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
          placeholder="Enter category description" />

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Color</legend>
          <div className="grid grid-cols-4 gap-2">
            {colorOptions.map((color) => (
              <button
                key={color.value}
                aria-label={color.name}
                aria-pressed={formData.color === color.value}
                type="button"
                onClick={() => setFormData({ ...formData, color: color.value })}
                className={cn(
                  'ui-focus h-11 w-full rounded-control border-2',
                  formData.color === color.value
                    ? 'border-surface ring-2 ring-focus'
                    : 'border-transparent hover:border-heading'
                )}
                style={{ backgroundColor: color.value }}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="mb-2 text-sm font-medium">Icon</legend>
          <div className="grid grid-cols-4 gap-2 min-[370px]:grid-cols-5">
            {iconOptions.map((icon) => (
              <button
                key={icon}
                aria-pressed={formData.icon === icon}
                type="button"
                onClick={() => setFormData({ ...formData, icon })}
                className={cn(
                  'ui-focus h-11 w-full rounded-control border flex items-center justify-center text-xl',
                  formData.icon === icon
                    ? 'border-focus bg-selected ring-1 ring-focus'
                    : 'border-edge-strong hover:bg-selected'
                )}
              >
                {icon}
              </button>
            ))}
          </div>
        </fieldset>

        <Checkbox id="isActive" label="Active Category" checked={formData.isActive}
          onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })} />
        <div className="flex flex-col-reverse gap-3 border-t border-divider pt-4 sm:flex-row">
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
            loading={loading}
            className="flex-1"
          >
            {loading ? 'Saving...' : (category ? 'Update Category' : 'Create Category')}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default function CategoriesPage() {
  const workspaceFetch = useWorkspaceFetch();
  const { session } = useAuth(['manage_categories']);
  const canManage = session?.user?.role === 'admin' || session?.user?.permissions?.includes('manage_categories');
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [failed, setFailed] = useState(false);
  const fetchCategories = useCallback(async () => {
    setFailed(false);
    setLoading(true);
    try {
      const response = await workspaceFetch('/api/categories');
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      } else {
        setFailed(true);
      }
      setLoading(false);
    } catch (error) {
      setFailed(true);
      setLoading(false);
    }
  }, [workspaceFetch]);

  useEffect(() => {
    if (canManage) fetchCategories();
  }, [canManage, fetchCategories]);

  const handleAddCategory = () => {
    setSelectedCategory(null);
    setIsModalOpen(true);
  };

  const handleEditCategory = (category) => {
    setSelectedCategory(category);
    setIsModalOpen(true);
  };

  const handleDeleteCategory = async (category) => {
    if (!confirm(`Are you sure you want to delete "${category.name}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await workspaceFetch(`/api/categories/${category._id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast.success('Category deleted successfully');
        fetchCategories();
      } else {
        const data = await response.json();
        toast.error(data.message || 'Failed to delete category');
      }
    } catch (error) {
      toast.error('Error deleting category');
    }
  };

  if (failed) return <Layout><LoadError label="categories" retry={fetchCategories} /></Layout>;
  if (!canManage || loading) {
    return (
      <Layout>
        <LoadingState label="Loading categories" />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-page font-semibold tracking-tight text-heading">Categories</h1>
          <Button onClick={handleAddCategory} className="gap-1 px-2 text-sm">
            <Plus size={16} aria-hidden />Add category
          </Button>
        </header>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 max-sm:[&>div:last-child]:col-span-2">
          <MetricCard label="Total Categories" value={categories.length} />
          <MetricCard label="Active Categories" value={categories.filter(cat => cat.isActive).length} />
          <MetricCard label="Total Products" value={categories.reduce((sum, cat) => sum + (cat.productCount || 0), 0)} />
        </div>

        {/* Categories Grid */}
        {categories.length > 0 ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {categories.map((category) => (
              <CategoryCard
                key={category._id}
                category={category}
                onEdit={handleEditCategory}
                onDelete={handleDeleteCategory}
              />
            ))}
          </div>
        ) : (
          <EmptyState icon={Palette} title="No categories found"
            description="Start organizing your products by creating your first category">
            <Button onClick={handleAddCategory}>
              <Plus className="h-5 w-5 mr-2" />
              Create Your First Category
            </Button>
          </EmptyState>
        )}

        {/* Category Modal */}
        {isModalOpen && (
          <CategoryModal
            category={selectedCategory}
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSave={fetchCategories}
          />
        )}
      </div>
    </Layout>
  );
}