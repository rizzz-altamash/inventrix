import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import Membership from '../models/Membership.js';
import Organization from '../models/Organization.js';
import { resolveOrganizationAccess } from './organizationAccess.js';

// A separate selector per login avoids changing another device's active business.
const selectionSchema = new mongoose.Schema({
  _id: String,
  recovery: Boolean,
  credentialVersion: Number,
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  organizationId: mongoose.Schema.Types.ObjectId,
  expiresAt: { type: Date, required: true, expires: 0 }
});
const Selection = mongoose.models.OrganizationSelection ||
  mongoose.model('OrganizationSelection', selectionSchema);

export async function approvedOrganizations(userId, demoOrganizationId) {
  const memberships = await Membership.find({ userId, status: 'approved',
    ...(demoOrganizationId ? { organizationId: demoOrganizationId } : {}) })
    .select('organizationId').lean();
  return Organization.find({
    _id: { $in: memberships.map(member => member.organizationId) }, status: 'active'
  }).select('name slug').sort({ name: 1 }).lean();
}

export async function startSelection(user, deadline = Date.now() + 86_400_000) {
  if (process.env.ORGANIZATION_ONBOARDING_ENABLED !== 'true') throw new Error('Onboarding unavailable');
  if (!user.emailVerified) throw new Error('Email verification required');
  const organizations = await approvedOrganizations(user._id, user.demoOrganizationId);
  let recovery = false;
  if (!organizations.length) {
    const membership = await Membership.findOne({ userId: user._id }).sort({ requestedAt: -1 })
      .select('status').lean();
    recovery = !user.demoOrganizationId && (!membership ||
      Boolean(await Membership.exists({ userId: user._id, status: 'rejected', role: 'staff' })));
    const message = {
      pending: 'Awaiting administrator approval',
      rejected: 'Membership request rejected',
      suspended: 'Membership suspended'
    }[membership?.status];
    if (!recovery) throw new Error(message ?? 'No active organization available');
  }
  const selectionId = randomUUID();
  await Selection.create({
    _id: selectionId, userId: user._id, recovery,
    organizationId: organizations.length === 1 ? organizations[0]._id : null,
    credentialVersion: user.credentialVersion ?? 0,
    expiresAt: new Date(deadline)
  });
  return selectionId;
}

function selectionFilter(userId, selectionId) {
  return { _id: selectionId, userId, expiresAt: { $gt: new Date() } };
}

export async function membershipSession(account, selectionId) {
  if (process.env.ORGANIZATION_ONBOARDING_ENABLED !== 'true' ||
      !account.emailVerified || typeof selectionId !== 'string') return null;
  const selection = await Selection.findOne(selectionFilter(account._id, selectionId)).lean();
  if (!selection || (selection.credentialVersion ?? 0) !== (account.credentialVersion ?? 0)) return null;
  if (account.demoOrganizationId && String(selection.organizationId) !== String(account.demoOrganizationId)) return null;
  const identity = {
    id: String(account._id), name: account.name, email: account.email, avatar: account.avatar,
    organizationAccount: true, selectionId, expires: selection.expiresAt.toISOString()
  };
  const scope = await resolveOrganizationAccess(account._id, selection.organizationId);
  if (account.demoOrganizationId && !scope?.publicDemo) return null;
  if (!scope) {
    // Recovery never restores an expired or suspended workspace selection.
    if (!(selection.recovery && !selection.organizationId) &&
        !(await approvedOrganizations(account._id, account.demoOrganizationId)).length) return null;
    return { ...identity, organizationId: null, role: null, permissions: [] };
  }
  return {
    ...identity, ...(scope.publicDemo ? { publicDemo: true } : {}), organizationId: scope.organizationId, organizationName: scope.organizationName, currency: scope.currency,
    membershipId: scope.membershipId, role: scope.role, permissions: scope.permissions,
    department: scope.department, preferences: scope.preferences
  };
}

export async function switchOrganization(user, organizationId) {
  const scope = await resolveOrganizationAccess(user.id, organizationId);
  if (!scope) return false;
  const result = await Selection.updateOne(selectionFilter(user.id, user.selectionId),
    { $set: { organizationId: scope.organizationId, recovery: false } });
  return result.matchedCount === 1;
}
