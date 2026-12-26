'use client';

import { useSession } from 'next-auth/react';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useInventoryContext } from '@/context/InventoryContext';
import { workspaceKey } from '@/lib/workspace';
import Conversation from './Conversation';

export default function Assistant() {
  const { data } = useSession();
  const request = useWorkspaceFetch();
  const { offline, pending, syncedAt } = useInventoryContext();
  const user = data?.user;
  if (!user?.organizationAccount || (!data.offline && !user.membershipId) ||
      (user.role !== 'admin' && !user.permissions?.includes('view_inventory'))) return null;
  const disconnected = Boolean(data.offline || offline);
  return <Conversation key={[workspaceKey(user), user.membershipId, user.selectionId, disconnected].join('/')}
    request={request} admin={user.role === 'admin'} offline={disconnected}
    mode={process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE || 'demo'}
    pending={pending} syncedAt={syncedAt} />;
}
