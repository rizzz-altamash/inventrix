import mongoose from 'mongoose';

const CategorySchema = new mongoose.Schema({
  organizationId: {
    type: mongoose.Schema.Types.ObjectId, ref: 'Organization', immutable: true,
    required() { return this.$locals?.legacyInventory !== true; }
  },
  name: {
    type: String,
    required: [true, 'Category name is required'],
    trim: true,
    maxlength: [50, 'Category name cannot exceed 50 characters']
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  parentCategory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    default: null
  },
  image: String,
  color: {
    type: String,
    default: '#3B82F6',
    match: [/^#[0-9A-F]{6}$/i, 'Color must be a valid hex code']
  },
  icon: String,
  isActive: { type: Boolean, default: true },
  sortOrder: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
}, { autoIndex: false });

CategorySchema.index({ organizationId: 1, name: 1 }, {
  unique: true, collation: { locale: 'en', strength: 2 }
});
CategorySchema.index({ organizationId: 1, parentCategory: 1 });

export default mongoose.models.Category || mongoose.model('Category', CategorySchema);