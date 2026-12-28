import mongoose from 'mongoose';

const UserSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: [true, 'Name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters']
  },
  email: { 
    type: String, 
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters']
  },
  role: { 
    type: String, 
    enum: ['admin', 'staff'], 
    default: 'staff' 
  },
  permissions: [{
    type: String,
    enum: [
      'view_inventory', 
      'manage_inventory', 
      'view_reports', 
      'manage_users', 
      'system_settings',
      'export_data',
      'manage_categories',
      'view_analytics'
    ]
  }],
  avatar: String,
  department: String,
  phoneNumber: String,
  isActive: { type: Boolean, default: true },
  lastLogin: Date,
  loginAttempts: { type: Number, default: 0 },
  lockUntil: Date,
  credentialVersion: { type: Number, default: 0 },
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: Date,
  emailVerified: { type: Boolean, default: false },
  // Missing for the original test accounts. Never infer organization rights from global roles.
  organizationAccount: { type: Boolean, default: false },
  demoOrganizationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Organization', immutable: true },
  onboarding: {
    type: new mongoose.Schema({
      mode: { type: String, enum: ['create_organization', 'join_organization'], required: true },
      organizationName: String,
      businessEmail: String,
      joinCodeHash: String,
      organizationId: mongoose.Schema.Types.ObjectId,
      resendHash: String,
      tokenHash: { type: String, required: true },
      expiresAt: { type: Date, required: true },
      sentAt: { type: Date, required: true }
    }, { _id: false }),
    select: false
  },
  preferences: {
    receiveLowStockAlerts: { type: Boolean, default: true },
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

// Indexes for performance
UserSchema.index({ role: 1 });
UserSchema.index({ isActive: 1 });
UserSchema.index({ 'onboarding.tokenHash': 1 }, { sparse: true });

export default mongoose.models.User || mongoose.model('User', UserSchema);
