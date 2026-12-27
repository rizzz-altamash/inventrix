import mongoose from 'mongoose';

const { Schema } = mongoose;
const timeZones = new Set(['UTC', 'Asia/Kolkata', ...Intl.supportedValuesOf('timeZone')]);
const currencies = new Set(Intl.supportedValuesOf('currency'));

const OrganizationSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  slug: {
    type: String, required: true, unique: true, trim: true, lowercase: true,
    maxlength: 80, match: /^[a-z0-9]+(-[a-z0-9]+)*$/
  },
  publicDemo: { type: Boolean, immutable: true },
  ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  businessEmail: {
    type: String, required: true, trim: true, lowercase: true,
    maxlength: 254, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  joinCodeSeed: { type: String, select: false },
  joinCodeHash: {
    type: String, required: true, unique: true, select: false, match: /^[a-f0-9]{64}$/
  },
  currency: { type: String, required: true, uppercase: true, default: 'INR', validate: value => currencies.has(value) },
  timezone: { type: String, required: true, default: 'Asia/Kolkata', validate: value => timeZones.has(value) },
  status: { type: String, required: true, enum: ['active', 'suspended', 'archived'], default: 'active' },
  settings: {
    allowJoinRequests: { type: Boolean, default: true },
    notifyAdminOnJoinRequest: { type: Boolean, default: true }
  }
}, {
  timestamps: true,
  toJSON: { transform(_, data) { delete data.joinCodeHash; delete data.joinCodeSeed; } }
});

export default mongoose.models.Organization || mongoose.model('Organization', OrganizationSchema);
