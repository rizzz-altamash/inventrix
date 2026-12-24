import { workspaceChanged } from './workspace.js';
import { getServerSession } from 'next-auth/next';
import { z } from 'zod';
import { authOptions } from './auth.js';
import { approvedOrganizations, switchOrganization } from './membershipSession.js';
import { requestMembership } from './organizationOnboarding.js';
import Organization from '../models/Organization.js';
import { deriveJoinCode, hashJoinCode } from './organizationCode.js';
import { takeAttempt } from './authRateLimit.js';

const schemas = {
  code: z.strictObject({}),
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
    if (action === 'mine') return reply({ organizations: await approvedOrganizations(user.id) });
    if (action === 'current') {
      if (!user.organizationId) return reply({ message: 'Select an organization.' }, 409);
      const { organizationId, organizationName, membershipId, role, permissions } = user;
      return reply({ organizationId, organizationName, membershipId, role, permissions });
    }

    if (request.headers.get('origin') !== new URL(process.env.NEXTAUTH_URL).origin ||
        request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reply({ message: 'Invalid request origin or format.' }, 403);
    }
    const parsed = schemas[action].safeParse(await request.json().catch(() => null));
    if (!parsed.success) return reply({ message: 'Invalid request.' }, 400);
    if (action === 'code') {
      // The session callback has just resolved the active membership on the server.
      if (user.role !== 'admin' || !user.organizationId || !user.membershipId) {
        return reply({ message: 'Access denied.' }, 403);
      }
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
      const switched = await switchOrganization(user, parsed.data.organizationId);
      return switched ? reply({ status: 'selected' }) : reply({ message: 'Access denied.' }, 403);
    }
    if (!await takeAttempt('join', user.id, 10)) return reply({ message: 'Try again later.' }, 429);
    const result = await requestMembership(user.id, hashJoinCode(parsed.data.joinCode), parsed.data.department);
    return result ? reply(result, 201) : reply({ message: 'Invalid or unavailable joining code.' }, 400);
  } catch (error) {
    if (error.code === 11000) return reply({ message: 'Membership already exists.' }, 409);
    console.error('Organization operation failed', action);
    return reply({ message: 'Unable to process the request.' }, 503);
  }
}
