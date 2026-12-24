import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import Membership from '../models/Membership.js';
import { deriveJoinCode, generateJoinCode, hashJoinCode } from './organizationCode.js';

export async function requestMembership(userId, joinCodeHash, department, session = null) {
  if (!joinCodeHash) return null;
  const org = await Organization.findOne({
    joinCodeHash, status: 'active', 'settings.allowJoinRequests': true
  }).select('name settings.notifyAdminOnJoinRequest').session(session);
  if (!org) return null;
  const member = new Membership({
    userId, organizationId: org._id, department, role: 'staff', status: 'pending'
  });
  await member.save({ session });
  return { status: 'pending', reviewOrganization: org };
}

export async function provision(user, session) {
  const data = user.onboarding;
  if (data.mode === 'join_organization') {
    return requestMembership(user._id, data.joinCodeHash, user.department, session);
  }
  if (data.mode !== 'create_organization') return null;

  const joinCodeSeed = generateJoinCode();
  const _id = new mongoose.Types.ObjectId();
  const joinCode = deriveJoinCode(_id, joinCodeSeed);
  const prefix = data.organizationName.toLowerCase().replace(/[^a-z0-9]+/g, '-')
    .slice(0, 50).replace(/^-|-$/g, '') || 'org';
  const organization = new Organization({
    _id, ownerId: user._id, name: data.organizationName, slug: `${prefix}-${_id}`,
    businessEmail: data.businessEmail, joinCodeSeed, joinCodeHash: hashJoinCode(joinCode)
  });
  await organization.save({ session });
  await new Membership({
    userId: user._id, organizationId: _id, role: 'admin', status: 'approved', permissions: []
  }).save({ session });
  return { status: 'approved', organizationId: String(_id), joinCode };
}
