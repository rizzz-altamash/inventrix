import { z } from 'zod';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { staffPermissions, validStaffPermissions } from './membershipPolicy.js';
import { sendTeamEmail } from './mailer.js';

const activeAccount = { organizationAccount: true, emailVerified: true, isActive: true };
const target = {
  membershipId: z.string().regex(/^[a-f0-9]{24}$/i),
  version: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)
};
const grants = z.array(z.enum(staffPermissions)).max(staffPermissions.length)
  .refine(values => validStaffPermissions(values) && values.includes('view_inventory'));

export const teamAction = z.discriminatedUnion('action', [
  z.strictObject({ ...target, action: z.literal('approve'), permissions: grants }),
  z.strictObject({ ...target, action: z.literal('reject'), reason: z.string().trim().max(300).optional() }),
  z.strictObject({ ...target, action: z.literal('permissions'), permissions: grants }),
  z.strictObject({ ...target, action: z.literal('suspend') }),
  z.strictObject({ ...target, action: z.literal('reactivate') })
]);

const pageQuery = z.strictObject({
  status: z.enum(['pending', 'approved', 'suspended', 'rejected']).default('pending'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  summary: z.literal('count').optional()
});

export async function listStaff(user, url) {
  const query = pageQuery.safeParse(Object.fromEntries(new URL(url).searchParams));
  if (!query.success) return null;
  const { status, page } = query.data;
  const filter = { organizationId: user.organizationId, role: 'staff', status };
  if (query.data.summary === 'count') return { total: await Membership.countDocuments(filter) };
  const limit = 20;
  const [rows, total] = await Promise.all([
    Membership.find(filter).select('userId department permissions requestedAt reviewedAt rejectionReason __v')
      .sort({ requestedAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
      .populate({ path: 'userId', select: 'name email', match: activeAccount }).lean(),
    Membership.countDocuments(filter)
  ]);
  return {
    total, page, pages: Math.ceil(total / limit),
    members: rows.map(row => ({
      membershipId: String(row._id), version: row.__v ?? 0, name: row.userId?.name,
      email: row.userId?.email, department: row.department, permissions: row.permissions,
      requestedAt: row.requestedAt, reviewedAt: row.reviewedAt, reason: row.rejectionReason
    }))
  };
}

const transitions = {
  approve: ['pending', 'approved'], reject: ['pending', 'rejected'],
  suspend: ['approved', 'suspended'], reactivate: ['suspended', 'approved'],
  permissions: ['approved', 'approved']
};

// The caller supplies the freshly resolved administrator. A stale version or
// a competing decision cannot apply twice, even after a suspend/reactivate cycle.
export async function changeStaff(user, input) {
  const { action, membershipId, version, permissions, reason } = input;
  const [status, next] = transitions[action];
  const filter = {
    _id: membershipId, organizationId: user.organizationId, role: 'staff',
    userId: { $ne: user.id }, status, __v: version
  };
  const fields = { status: next, reviewedAt: new Date(), reviewedBy: user.id };
  if (permissions) fields.permissions = permissions;
  if (action === 'reject') fields.rejectionReason = reason || '';
  const member = await Membership.findOneAndUpdate(filter,
    { $set: fields, $inc: { __v: 1 } }, { new: true, runValidators: true })
    .select('userId').lean();
  if (!member) return null;
  const result = { status: next };
  if (action === 'approve' || action === 'reject') {
    try {
      const account = await User.findOne({ _id: member.userId, ...activeAccount }).select('email').lean();
      if (account) await sendTeamEmail(account.email, next, user.organizationName, reason);
      result.notified = Boolean(account);
    } catch {
      console.error('Membership decision email failed');
      result.notified = false;
    }
  }
  return result;
}

// Deliver only after the pending membership has committed. Never return the
// recipient list, join code, or internal organization fields to the applicant.
export async function notifyReviewers(org) {
  if (org.settings?.notifyAdminOnJoinRequest === false) return;
  try {
    const ids = await Membership.distinct('userId', {
      organizationId: org._id, role: 'admin', status: 'approved',
      'notificationPreferences.receiveJoinRequests': { $ne: false }
    });
    const admins = await User.find({ _id: { $in: ids }, ...activeAccount }).select('email').lean();
    for (const admin of admins) {
      try { await sendTeamEmail(admin.email, 'pending', org.name); }
      catch { console.error('Membership request email failed'); }
    }
  } catch {
    console.error('Could not resolve membership reviewers');
  }
}
