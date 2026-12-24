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

  if (user.organizationAccount) {
    const access = await resolveOrganizationAccess(user.id, user.organizationId);
    if (!access || (permission !== 'own_preferences' && !canAccess(access, permission))) {
      return { denied: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
    }
    return { user, admin: access.role === 'admin', scope: inventoryScope(access) };
  }
  if (user.organizationId || user.membershipId || user.selectionId) {
    return { denied: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  }
  const admin = user.role === 'admin';
  const permitted = admin || (user.role === 'staff' && (
    permission === 'own_preferences' ||
    (['view_inventory', 'manage_inventory', 'manage_categories'].includes(permission) &&
      Array.isArray(user.permissions) && user.permissions.includes(permission))
  ));
  if (!permitted) {
    return { denied: NextResponse.json({ message: 'Forbidden' }, { status: 403 }) };
  }

  return { user, admin, scope: inventoryScope('legacy') };
}
