import mongoose from 'mongoose';
import Membership from '../models/Membership.js';
import Category from '../models/Category.js';
import { organizationFilter } from './organizationAccess.js';

export function inventoryScope(access) {
  const match = organizationFilter(access);
  let memberIds;

  return {
    match, currency: access.currency, publicDemo: access.publicDemo,
    create(Model, fields) {
      return new Model({ ...fields, ...match });
    },
    reference(path, select) {
      return { path, select, match: { ...match } };
    },
    async userReference(path) {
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
