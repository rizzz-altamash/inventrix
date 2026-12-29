'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  PlusIcon,
  PencilIcon,
  TrashIcon,
  SwatchIcon,
  TagIcon,
  ChartBarIcon,
  ExclamationTriangleIcon
} from '@heroicons/react/24/outline';
import Layout from '../../components/Layout/Layout';
import Button from '../../components/ui/Button';
import Input, { Checkbox, Textarea } from '../../components/ui/Input';
import { LoadingState, EmptyState } from '@/components/ui/Feedback';
import { MetricCard } from '@/components/ui/Surface';
import { Modal } from '@/components/ui/Overlays';
import { toast } from 'react-hot-toast';
import { cn } from '../../lib/utils';

const CategoryCard = ({ category, onEdit, onDelete }) => {
  return (
    <motion.div
      whileHover={{ y: -4, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 hover:shadow-xl transition-all duration-300 cursor-pointer group"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center">
          <div 
            className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-xl font-bold shadow-md"
            style={{ backgroundColor: category.color }}
          >
            {category.icon || '📦'}
          </div>
          <div className="ml-4">
            <h3 className="text-xl font-bold text-gray-900 group-hover:text-gray-800 transition-colors">
              {category.name}
            </h3>
            <p className="text-sm text-gray-600 group-hover:text-gray-700 transition-colors">
              {category.description || 'No description'}
            </p>
          </div>
        </div>
        <div className="flex space-x-2">
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onEdit(category)}
            className="p-2 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
          >
            <PencilIcon className="h-5 w-5" />
          </motion.button>
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => onDelete(category)}
            className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <TrashIcon className="h-5 w-5" />
          </motion.button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="flex items-center mb-1">
            <TagIcon className="h-4 w-4 text-gray-500 mr-1" />
            <span className="text-xs text-gray-500">Products</span>
          </div>
          <p className="text-lg font-bold text-gray-900">
            {category.productCount || 0}
          </p>
        </div>
        <div className="bg-gray-50 rounded-lg p-3">
          <div className="flex items-center mb-1">
            <ChartBarIcon className="h-4 w-4 text-gray-500 mr-1" />
            <span className="text-xs text-gray-500">Status</span>
          </div>
          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
            category.isActive 
              ? 'bg-green-100 text-green-800' 
              : 'bg-red-100 text-red-800'
          }`}>
            {category.isActive ? 'Active' : 'Inactive'}
          </span>
        </div>
      </div>
    </motion.div>
  );
};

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
    <Modal open={isOpen} onClose={onClose} title={category ? 'Edit Category' : 'Add New Category'}>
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
  const { session } = useAuth(['manage_categories']); // Categories manage करने के लिए permission
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchCategories = useCallback(async () => {
    try {
      const response = await workspaceFetch('/api/categories');
      if (response.ok) {
        const data = await response.json();
        setCategories(data);
      } else {
        toast.error('Failed to fetch categories');
      }
      setLoading(false);
    } catch (error) {
      toast.error('Error loading categories');
      setLoading(false);
    }
  }, [workspaceFetch]);

  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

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

  if (loading) {
    return (
      <Layout>
        <LoadingState label="Loading categories" />
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Categories</h1>
            <p className="text-gray-600 mt-1">
              Organize your products into meaningful categories
            </p>
          </div>
          <Button onClick={handleAddCategory} className="mt-4 lg:mt-0">
            <PlusIcon className="h-5 w-5 mr-2" />
            Add Category
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard label="Total Categories" value={categories.length} />
          <MetricCard label="Active Categories" value={categories.filter(cat => cat.isActive).length} />
          <MetricCard label="Total Products" value={categories.reduce((sum, cat) => sum + (cat.productCount || 0), 0)} />
        </div>

        {/* Categories Grid */}
        {categories.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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
          <EmptyState icon={SwatchIcon} title="No categories found"
            description="Start organizing your products by creating your first category">
            <Button onClick={handleAddCategory}>
              <PlusIcon className="h-5 w-5 mr-2" />
              Create Your First Category
            </Button>
          </EmptyState>
        )}

        {/* Category Modal */}
        <AnimatePresence>
          <CategoryModal
            category={selectedCategory}
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
            onSave={fetchCategories}
          />
        </AnimatePresence>
      </div>
    </Layout>
  );
}