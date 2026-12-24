import mongoose from 'mongoose';
import { validStaffPermissions } from '../lib/membershipPolicy.js';

const { Schema } = mongoose;
const MembershipSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, immutable: true },
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  role: { type: String, required: true, enum: ['admin', 'staff'], default: 'staff' },
  // Admin access is derived from the role. Explicit grants are limited to staff capabilities.
  permissions: {
    type: [String], required: true, default: () => ['view_inventory', 'manage_inventory'],
    validate: validStaffPermissions
  },
  department: { type: String, trim: true, maxlength: 100 },
  status: {
    type: String, required: true, enum: ['pending', 'approved', 'rejected', 'suspended'],
    default: 'pending'
  },
  requestedAt: { type: Date, default: Date.now },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: Date,
  rejectionReason: { type: String, trim: true, maxlength: 500 },
  notificationPreferences: {
    receiveLowStockAlerts: { type: Boolean, default: true },
    receiveJoinRequests: { type: Boolean, default: true }
  }
}, { timestamps: true });

MembershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
MembershipSchema.index({ userId: 1, status: 1 });
MembershipSchema.index({ organizationId: 1, status: 1, requestedAt: -1 });

export default mongoose.models.Membership || mongoose.model('Membership', MembershipSchema);
