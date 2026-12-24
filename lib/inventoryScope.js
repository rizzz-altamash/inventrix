import mongoose from 'mongoose';
import Membership from '../models/Membership.js';
import Category from '../models/Category.js';
import { organizationFilter } from './organizationAccess.js';

// Only authorization can select the legacy namespace. Null is never a fallback.
export function inventoryScope(access) {
  const legacy = access === 'legacy';
  const match = legacy ? { organizationId: { $exists: false } } : organizationFilter(access);
  const owner = legacy ? {} : match;
  let memberIds;

  return {
    legacy, match, owner,
    create(Model, fields) {
      const record = new Model({ ...fields, ...owner });
      if (legacy) record.$locals.legacyInventory = true;
      return record;
    },
    reference(path, select) {
      return { path, select, match: { ...match } };
    },
    async userReference(path) {
      if (legacy) return { path, select: 'name', match: { organizationAccount: { $ne: true } } };
      memberIds ??= Membership.distinct('userId', { ...match, status: 'approved' }).exec();
      // Keep this condition separate from populate's own list of referenced IDs.
      return { path, select: 'name', match: {
        organizationAccount: true, $and: [{ _id: { $in: await memberIds } }]
      } };
    },
    async hasCategory(id) {
      return validId(id) && Boolean(await Category.exists({ ...match, _id: id }));
    }
  };
}

export function validId(value) {
  return typeof value === 'string' && mongoose.isObjectIdOrHexString(value);
}

export function validFields(body) {
  return body && typeof body === 'object' && !Array.isArray(body) &&
    Object.keys(body).every(key => !key.startsWith('$') && !key.includes('.') &&
      !['organizationId', '_id', 'createdBy', 'updatedBy', 'userId', 'approvedBy',
        '__proto__', 'constructor', 'prototype'].includes(key));
}

export function literalSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
