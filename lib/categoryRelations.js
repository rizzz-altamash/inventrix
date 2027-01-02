import mongoose from 'mongoose';
import Category from '../models/Category.js';
import Product from '../models/Product.js';
import { reserveInventoryKey } from './inventoryKeys.js';

// A transaction alone allows write skew. Touch the referenced rows so deletion,
// reparenting and assignment contend on the same documents before commit.
export async function lockCategory(scope, id, session) {
  const result = await Category.updateOne({ ...scope.match, _id: id },
    { $inc: { __v: 1 } }, { session });
  if (!result.matchedCount) throw new Error('Category no longer available');
}

export function saveCategory(scope, body, id) {
  return mongoose.connection.transaction(async session => {
    await reserveInventoryKey(scope, session, 'name', body.name, id);
    const seen = new Set(id ? [id.toLowerCase()] : []);
    let parent = body.parentCategory;
    while (parent != null) {
      const key = String(parent).toLowerCase();
      if (seen.has(key)) throw new Error('Circular category');
      seen.add(key);
      await lockCategory(scope, parent, session);
      const row = await Category.findOne({ ...scope.match, _id: parent })
        .select('parentCategory').session(session).lean();
      parent = row.parentCategory;
    }
    if (!id) return scope.create(Category, body).save({ session });
    return Category.findOneAndUpdate({ ...scope.match, _id: id },
      { ...body, updatedAt: new Date() }, { session, new: true, runValidators: true });
  });
}

export function deleteCategory(scope, id) {
  return mongoose.connection.transaction(async session => {
    if (await Category.exists({ ...scope.match, parentCategory: id }).session(session))
      return { error: 'Reparent child categories before deleting this category.' };
    if (await Product.exists({ ...scope.match, category: id }).session(session))
      return { error: 'This category still has active or archived products.' };
    const removed = await Category.findOneAndDelete({ ...scope.match, _id: id }, { session });
    return { removed };
  });
}
