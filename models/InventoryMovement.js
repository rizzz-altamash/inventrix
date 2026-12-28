import { count, stockAfter } from '../lib/stockRules.js';
import mongoose from 'mongoose';

const InventoryMovementSchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Organization', immutable: true,
    required: true
  },
  productId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: [true, 'Product ID is required']
  },
  type: {
    type: String,
    enum: ['in', 'out', 'transfer', 'adjustment'],
    required: [true, 'Movement type is required']
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    validate: count
  },
  previousStock: {
    type: Number,
    required: true,
    validate: count, min: [0, 'Previous stock cannot be negative']
  },
  newStock: {
    type: Number,
    required: true,
    validate: count, min: [0, 'New stock cannot be negative']
  },
  reason: {
    type: String, required: true,
    enum: [
      'purchase',
      'sale',
      'return',
      'damaged',
      'expired',
      'theft', 'lost',
      'count_adjustment',
      'transfer_in',
      'transfer_out',
      'production',
      'consumption',
      'other'
    ]
  },
  reference: {
    type: String,
    trim: true,
    maxlength: [100, 'Reference cannot exceed 100 characters']
  },
  notes: {
    type: String,
    maxlength: [500, 'Notes cannot exceed 500 characters']
  },
  location: {
    from: { type: String, maxlength: 100 },
    to: { type: String, maxlength: 100 },
    warehouse: { type: String, maxlength: 100 },
    zone: { type: String, maxlength: 100 },
    shelf: { type: String, maxlength: 100 }
  },
  batchNumber: String,
  serialNumbers: [String],
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  cost: {
    unitCost: Number,
    totalCost: Number,
    currency: { type: String, default: 'USD' }
  },
  metadata: {
    ipAddress: String,
    userAgent: String,
    source: { type: String, default: 'web' }
  }
}, { autoIndex: false });

// Indexes for efficient queries
InventoryMovementSchema.index({ organizationId: 1, productId: 1, timestamp: -1 });
InventoryMovementSchema.index({ organizationId: 1, userId: 1, timestamp: -1 });
InventoryMovementSchema.index({ organizationId: 1, type: 1, timestamp: -1 });
InventoryMovementSchema.index({ organizationId: 1, timestamp: -1 });

InventoryMovementSchema.pre('validate', function() {
  try {
    if (stockAfter(this.previousStock, this) !== this.newStock)
      this.invalidate('newStock', 'Movement balance does not match.');
  } catch (error) {
    this.invalidate('quantity', error.message);
  }
});

// Calculate total cost before saving
InventoryMovementSchema.pre('save', function(next) {
  if (this.cost && this.cost.unitCost) {
    this.cost.totalCost = this.cost.unitCost * this.quantity;
  }
  next();
});

export default mongoose.models.InventoryMovement || 
  mongoose.model('InventoryMovement', InventoryMovementSchema);