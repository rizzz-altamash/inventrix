import mongoose from 'mongoose';
import Organization from '../models/Organization.js';
import Membership from '../models/Membership.js';
import { deriveJoinCode, generateJoinCode, hashJoinCode } from './organizationCode.js';

export async function requestMembership(userId, joinCodeHash, department, session = null, targetId = null) {
  if (!joinCodeHash) return null;
  const filter = {
    ...(targetId && { _id: targetId }), joinCodeHash, publicDemo: { $ne: true }, status: 'active', 'settings.allowJoinRequests': true
  };
  // Serialize verification with a concurrent code rotation on this organization.
  const lookup = session
    ? Organization.findOneAndUpdate(filter, { $currentDate: { updatedAt: true } }, { session, timestamps: false })
    : Organization.findOne(filter);
  const org = await lookup.select('name settings.notifyAdminOnJoinRequest');
  if (!org) return null;
  if (!session) {
    // Signed-in retry. Unique (organization, user) also protects the insert path.
    const previous = await Membership.findOne({ organizationId: org._id, userId })
      .select('status role reviewedAt __v').lean();
    if (previous) {
      if (previous.role !== 'staff' || previous.status !== 'rejected') return { status: 'exists' };
      if (previous.reviewedAt && Date.now() - previous.reviewedAt.getTime() < 86_400_000)
        return { status: 'cooldown' };
      const changed = await Membership.updateOne({
        _id: previous._id, organizationId: org._id, userId, role: 'staff',
        status: 'rejected', __v: previous.__v
      }, {
        $set: { status: 'pending', department: department ?? '', requestedAt: new Date() },
        $unset: { rejectionReason: 1, reviewedAt: 1, reviewedBy: 1 }, $inc: { __v: 1 }
      }, { runValidators: true });
      if (!changed.modifiedCount) return { status: 'exists' };
      return { status: 'pending', reviewOrganization: org };
    }
  }
  const member = new Membership({
    userId, organizationId: org._id, department, role: 'staff', status: 'pending'
  });
  await member.save({ session });
  return { status: 'pending', reviewOrganization: org };
}

export async function provision(user, session, replacementCode) {
  const data = user.onboarding;
  if (data.mode === 'join_organization') {
    const digest = replacementCode === undefined ? data.joinCodeHash : hashJoinCode(replacementCode);
    return requestMembership(user._id, digest, user.department, session, data.organizationId);
  }
  if (replacementCode !== undefined || data.mode !== 'create_organization') return null;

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
