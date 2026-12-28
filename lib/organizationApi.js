import { workspaceChanged } from './workspace.js';
import { getServerSession } from 'next-auth/next';
import { z } from 'zod';
import { authOptions } from './auth.js';
import { approvedOrganizations, switchOrganization } from './membershipSession.js';
import { requestMembership } from './organizationOnboarding.js';
import Organization from '../models/Organization.js';
import { listStaff, changeStaff, notifyReviewers, teamAction } from './team.js';
import { deriveJoinCode, generateJoinCode, hashJoinCode } from './organizationCode.js';
import { takeAttempt } from './authRateLimit.js';

const schemas = {
  code: z.strictObject({}),
  rotate: z.strictObject({ confirm: z.literal(true) }),
  review: teamAction,
  join: z.strictObject({ joinCode: z.string().max(64), department: z.string().trim().max(100).optional() }),
  switch: z.strictObject({ organizationId: z.string().regex(/^[a-f0-9]{24}$/i) })
};

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

export async function handleOrganization(action, request) {
  try {
    const session = await getServerSession(authOptions);
    const user = session?.user;
    if (!user?.organizationAccount || !user.selectionId) return reply({ message: 'Sign in required.' }, 401);
    if (workspaceChanged(request, user)) {
      const response = reply({ message: 'Workspace changed. Refresh and try again.' }, 409);
      response.headers.set('X-Inventrix-Refresh', '1');
      return response;
    }
    if (user.publicDemo && ['join', 'rotate', 'review', 'code'].includes(action)) {
      return reply({ message: 'Team access is fixed for public demo accounts.' }, 403);
    }
    if (action === 'mine') return reply({ organizations: await approvedOrganizations(user.id, user.publicDemo ? user.organizationId : undefined) });
    if (action === 'current') {
      if (!user.organizationId) return reply({ message: 'Select an organization.' }, 409);
      const { organizationId, organizationName, membershipId, role, permissions } = user;
      return reply({ organizationId, organizationName, membershipId, role, permissions });
    }

    if (['team', 'review', 'rotate', 'code'].includes(action) &&
        (user.role !== 'admin' || !user.organizationId || !user.membershipId)) {
      return reply({ message: 'Access denied.' }, 403);
    }
    if (action === 'team') {
      const page = await listStaff(user, request.url);
      return page ? reply(page) : reply({ message: 'Invalid list options.' }, 400);
    }
    if (request.headers.get('origin') !== new URL(process.env.NEXTAUTH_URL).origin ||
        request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply({ message: 'Invalid request origin or format.' }, 403);
    }
    const parsed = schemas[action].safeParse(await request.json().catch(() => null));
    if (!parsed.success) return reply({ message: 'Invalid request.' }, 400);
    if (action === 'review') {
      const changed = await changeStaff(user, parsed.data);
      return changed ? reply(changed) : reply({ message: 'Request unavailable or changed.' }, 409);
    }
    if (action === 'rotate') {
      if (!await takeAttempt('rotate', user.id, 10)) return reply({ message: 'Try again later.' }, 429);
      const joinCodeSeed = generateJoinCode();
      const joinCode = deriveJoinCode(user.organizationId, joinCodeSeed);
      const updated = await Organization.updateOne({
        _id: user.organizationId, status: 'active', 'settings.allowJoinRequests': true
      }, { $set: { joinCodeSeed, joinCodeHash: hashJoinCode(joinCode) } }, { runValidators: true });
      if (!updated.matchedCount) return reply({ message: 'Joining code unavailable.' }, 409);
      return reply({ organizationId: user.organizationId, joinCode });
    }
    if (action === 'code') {
      const org = await Organization.findOne({
        _id: user.organizationId, status: 'active', 'settings.allowJoinRequests': true
      }).select('+joinCodeSeed +joinCodeHash').lean();
      const joinCode = org?.joinCodeSeed && deriveJoinCode(user.organizationId, org.joinCodeSeed);
      if (!joinCode || hashJoinCode(joinCode) !== org.joinCodeHash) {
        return reply({ message: 'Joining code unavailable.' }, 409);
      }
      return reply({ organizationId: user.organizationId, joinCode });
    }
    if (action === 'switch') {
      if (user.publicDemo && parsed.data.organizationId !== user.organizationId)
        return reply({ message: 'Access denied.' }, 403);
      const switched = await switchOrganization(user, parsed.data.organizationId);
      return switched ? reply({ status: 'selected' }) : reply({ message: 'Access denied.' }, 403);
    }
    if (!await takeAttempt('join', user.id, 10)) return reply({ message: 'Try again later.' }, 429);
    const result = await requestMembership(user.id, hashJoinCode(parsed.data.joinCode), parsed.data.department);
    if (!result) return reply({ message: 'Invalid or unavailable joining code.' }, 400);
    if (result.status === 'cooldown') return reply({ code: 'REAPPLY_COOLDOWN' }, 409);
    if (result.status === 'exists') return reply({ message: 'Membership already exists.' }, 409);
    await notifyReviewers(result.reviewOrganization);
    return reply({ status: 'pending' }, 201);
  } catch (error) {
    if (error.code === 11000) return reply({ message: 'Membership already exists.' }, 409);
    console.error('Organization operation failed', action);
    return reply({ message: 'Unable to process the request.' }, 503);
  }
}
