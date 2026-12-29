import mongoose from 'mongoose';
import User from '../models/User.js';
import Membership from '../models/Membership.js';
import Organization from '../models/Organization.js';
import { hashJoinCode } from './organizationCode.js';
import { staffPermissions, validStaffPermissions } from './membershipPolicy.js';

const resolvedScopes = new WeakSet();
const agreementIds = new WeakMap();

// Server-only product identities from the demo publication transaction.
export function demoProductIds(scope) {
  return agreementIds.get(scope);
}

function objectId(value) {
  if (!mongoose.isObjectIdOrHexString(value)) return null;
  return new mongoose.Types.ObjectId(value);
}

// The caller must connect to MongoDB and supply the authenticated server-side subject.
// The requested organization is only a selector, including during a switch.
export async function resolveOrganizationAccess(authenticatedUserId, requestedOrganizationId, expires) {
  const userId = objectId(authenticatedUserId);
  const organizationId = objectId(requestedOrganizationId);
  if (!userId || !organizationId) return null;

  const account = await User.exists({ _id: userId, organizationAccount: true, isActive: true, emailVerified: true });
  if (!account) return null;
  const membership = await Membership.findOne({ userId, organizationId, status: 'approved' })
    .select('role permissions department notificationPreferences').lean();
  if (!membership || !['staff', 'admin'].includes(membership.role) ||
      !validStaffPermissions(membership.permissions)) return null;
  const org = await Organization.findOne({ _id: organizationId, status: 'active' }).select('name publicDemo currency slug demoInventoryVersion demoAgreementIds').lean();
  if (!org) return null;

  const scope = Object.freeze({
    organizationId: organizationId.toHexString(), userId: userId.toHexString(), role: membership.role,
    ...(org.publicDemo ? { publicDemo: true } : {}),
    currency: org.currency, expires, organizationName: org.name, membershipId: String(membership._id),
    department: membership.department, preferences: membership.notificationPreferences,
    permissions: Object.freeze([...membership.permissions])
  });
  if (org.publicDemo === true && org.slug === 'demo-juniper-retail' && org.demoInventoryVersion === 1 &&
      Array.isArray(org.demoAgreementIds) && org.demoAgreementIds.length === 8 &&
      org.demoAgreementIds.every(id => id instanceof mongoose.Types.ObjectId)) {
    const ids = org.demoAgreementIds.map(String);
    if (new Set(ids).size === 8) agreementIds.set(scope, Object.freeze(ids));
  }
  resolvedScopes.add(scope);
  return scope;
}

export function canAccess(scope, permission) {
  if (!resolvedScopes.has(scope)) return false;
  if (permission === 'admin') return scope.role === 'admin';
  return staffPermissions.includes(permission) &&
    (scope.role === 'admin' || scope.permissions.includes(permission));
}

// Only a pending request may be created from this lookup. A code never grants access.
export async function findJoinableOrganization(code) {
  const joinCodeHash = hashJoinCode(code);
  if (!joinCodeHash) return null;
  return Organization.exists({ joinCodeHash, publicDemo: { $ne: true }, status: 'active', 'settings.allowJoinRequests': true });
}

// Use BSON IDs so this works in aggregation pipelines as well as Mongoose queries.
export function organizationFilter(scope, resourceId) {
  if (!resolvedScopes.has(scope)) throw new TypeError('Missing verified organization scope');
  const organizationId = objectId(scope.organizationId);
  if (arguments.length === 1) return { organizationId };
  const _id = objectId(resourceId);
  if (!_id) throw new TypeError('Invalid resource ID');
  return { organizationId, _id };
}
