import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { authorize } from '@/lib/authorization';
import { workspaceKey } from '@/lib/workspace';

const reply = (body, status = 200) => Response.json(body, {
  status, headers: { 'Cache-Control': 'private, no-store' }
});

// Server-side key escrow lets an authorized user recover unsynced edits after
// logout without storing decryption material alongside IndexedDB records.
export async function POST(request) {
  try {
    const { user, scope, admin, denied } = await authorize('view_inventory', request);
    if (denied) return denied;
    if (request.headers.get('origin') !== new URL(process.env.NEXTAUTH_URL).origin ||
        request.headers.get('X-Inventrix-Workspace') !== workspaceKey(user)) {
      return reply({ message: 'Invalid workspace.' }, 403);
    }
    const _id = user.id + ':' + (scope.legacy ? 'legacy' : user.organizationId);
    const collection = mongoose.connection.collection('offlinekeys');
    const key = () => randomBytes(32).toString('base64');
    try {
      await collection.updateOne({ _id }, { $setOnInsert: {
        admin: key(), staff: key(), queue: key()
      } }, { upsert: true });
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
    const keys = await collection.findOne({ _id });
    return reply({
      cache: admin ? keys.admin : keys.staff,
      queue: admin || user.permissions.includes('manage_inventory') ? keys.queue : null
    });
  } catch {
    return reply({ message: 'Offline storage unavailable.' }, 503);
  }
}
