import { workspaceChanged } from './workspace.js';
import { getServerSession } from 'next-auth/next';
import { NextResponse } from 'next/server';
import { authOptions } from './auth';
import { inventoryScope } from './inventoryScope';
import { canAccess, resolveOrganizationAccess } from './organizationAccess';

// The session callback reloads the active account on every protected request.
export async function authorize(permission, request) {
  const session = await getServerSession(authOptions);
  const user = session?.user;
  if (!user?.id) {
    return { denied: NextResponse.json({ message: 'Unauthorized' }, { status: 401 }) };
  }

  if (workspaceChanged(request, user)) {
    return { denied: NextResponse.json({ message: 'Workspace changed. Refresh and try again.' },
      { status: 409, headers: { 'X-Inventrix-Refresh': '1', 'Cache-Control': 'no-store' } }) };
  }

  const access = user.organizationAccount && user.organizationId && user.membershipId && user.selectionId
    ? await resolveOrganizationAccess(user.id, user.organizationId) : null;
  if (!access || access.membershipId !== user.membershipId ||
      (permission !== 'own_preferences' && !canAccess(access, permission))) {
    return { denied: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  }
  // Offline-key issuance and response redaction must use the same fresh grants.
  return {
    user: { ...user, role: access.role, permissions: access.permissions },
    admin: access.role === 'admin', scope: inventoryScope(access)
  };
}
