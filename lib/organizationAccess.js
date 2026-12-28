import mongoose from 'mongoose';
import User from '../models/User.js';
import Membership from '../models/Membership.js';
import Organization from '../models/Organization.js';
import { hashJoinCode } from './organizationCode.js';
import { staffPermissions, validStaffPermissions } from './membershipPolicy.js';

const resolvedScopes = new WeakSet();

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
  const org = await Organization.findOne({ _id: organizationId, status: 'active' }).select('name publicDemo currency').lean();
  if (!org) return null;

  const scope = Object.freeze({
    organizationId: organizationId.toHexString(), userId: userId.toHexString(), role: membership.role,
    ...(org.publicDemo ? { publicDemo: true } : {}),
    currency: org.currency, expires, organizationName: org.name, membershipId: String(membership._id),
    department: membership.department, preferences: membership.notificationPreferences,
    permissions: Object.freeze([...membership.permissions])
  });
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
  return Organization.exists({ joinCodeHash, status: 'active', 'settings.allowJoinRequests': true });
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
