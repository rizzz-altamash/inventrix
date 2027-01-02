import Organization from '../models/Organization.js';
import Product from '../models/Product.js';
import Category from '../models/Category.js';

// Concurrent inserts into different documents do not conflict under snapshot
// isolation. Serialize key changes on the tenant version and repeat the lookup
// inside the retried transaction, even before the unique indexes are provisioned.
export async function reserveInventoryKey(scope, session, field, value, exclude) {
  const lock = await Organization.updateOne(
    { _id: scope.match.organizationId, status: 'active' },
    { $inc: { __v: 1 } }, { session, timestamps: false }
  );
  if (lock.matchedCount !== 1) throw new Error('Workspace unavailable');
  const filter = { ...scope.match, ...(exclude && { _id: { $ne: exclude } }) };
  const existing = field === 'sku'
    ? Product.exists({ ...filter, sku: value })
    : Category.exists({ ...filter, name: value.trim() }).collation({ locale: 'en', strength: 2 });
  if (await existing.session(session)) {
    throw Object.assign(new Error('Inventory key already in use'), { code: 11000 });
  }
}
