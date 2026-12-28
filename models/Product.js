import { count, validPrice } from '../lib/stockRules.js';
import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Organization', immutable: true,
    required: true
  },
  name: { 
    type: String, 
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [100, 'Product name cannot exceed 100 characters']
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  sku: { 
    type: String, 
    required: [true, 'SKU is required'],
    uppercase: true, trim: true, maxlength: 64,
    match: [/^[A-Z0-9-]+$/, 'SKU can only contain letters, numbers, and hyphens']
  },
  barcode: { type: String, maxlength: 100 },
  category: { 
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: [true, 'Category is required']
  },
  subCategory: { type: String, maxlength: 100 },
  brand: { type: String, maxlength: 200 },
  price: {
    type: Number, validate: validPrice,
    required: [true, 'Price is required'],
    min: [0, 'Price cannot be negative']
  },
  costPrice: {
    type: Number, validate: validPrice,
    required: [true, 'Cost price is required'],
    min: [0, 'Cost price cannot be negative']
  },
  currentStock: {
    type: Number, required: true, validate: count,
    default: 0,
    min: [0, 'Stock cannot be negative']
  },
  minimumStock: {
    type: Number, required: true, validate: count,
    default: 10,
    min: [0, 'Minimum stock cannot be negative']
  },
  maximumStock: {
    type: Number, required: true, validate: count,
    default: 1000,
    min: [1, 'Maximum stock must be at least 1']
  },
  reorderPoint: Number,
  reorderQuantity: Number,
  supplier: {
    name: { type: String, maxlength: 200 },
    contactEmail: { type: String, maxlength: 254 },
    contactPhone: { type: String, maxlength: 50 },
    address: { type: String, maxlength: 500 }
  },
  location: {
    warehouse: { type: String, maxlength: 100 },
    zone: { type: String, maxlength: 100 },
    shelf: { type: String, maxlength: 100 },
    bin: { type: String, maxlength: 100 }
  },
  dimensions: {
    length: Number,
    width: Number,
    height: Number,
    weight: Number,
    unit: { type: String, default: 'cm' }
  },
  images: [String],
  tags: [String],
  status: { 
    type: String, 
    enum: ['active', 'inactive', 'discontinued', 'archived'],
    default: 'active' 
  },
  taxRate: { type: Number, default: 0 },
  isPerishable: { type: Boolean, default: false },
  expiryDate: Date,
  batchNumber: String,
  serialNumbers: [String],
  valuationSince: Date,
  stockAlert: {
    type: new mongoose.Schema({
      state: String, due: Date, lease: String, sent: [mongoose.Schema.Types.ObjectId], deferred: [mongoose.Schema.Types.ObjectId],
      attempts: { type: Number, default: 0 }
    }), select: false
  },
  lastRestocked: Date,
  lastSold: Date,
  totalSold: { type: Number, default: 0, validate: count },
  averageMonthlySales: { type: Number, default: 0 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { autoIndex: false });

ProductSchema.index({ organizationId: 1, 'stockAlert.due': 1 }, {
  partialFilterExpression: { 'stockAlert.due': { $exists: true } }
});

// Compound indexes for efficient queries
ProductSchema.index({ organizationId: 1, sku: 1 }, { unique: true });
ProductSchema.index({ organizationId: 1, category: 1, status: 1 });
ProductSchema.index({ organizationId: 1, currentStock: 1, minimumStock: 1 });
ProductSchema.index({ name: 'text', description: 'text', sku: 'text' });

// Validation
ProductSchema.pre('validate', function() {
  if (this.minimumStock >= this.maximumStock)
    this.invalidate('maximumStock', 'Minimum stock must be less than maximum stock');
});

ProductSchema.pre('save', function() {
  this.updatedAt = new Date();
});

export default mongoose.models.Product || mongoose.model('Product', ProductSchema);