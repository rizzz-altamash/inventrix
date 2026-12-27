'use client';

import { useSession } from 'next-auth/react';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useInventoryContext } from '@/context/InventoryContext';
import Conversation from './Conversation';

export default function Assistant() {
  const { data } = useSession();
  const request = useWorkspaceFetch();
  const { offline, pending, syncedAt } = useInventoryContext();
  const user = data?.user;
  const mode = process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE;
  if (!['inventory', 'gemini', 'workspace'].includes(mode)) return null;
  if (!user?.organizationAccount || (!data.offline && !user.membershipId) ||
      (user.role !== 'admin' && !user.permissions?.includes('view_inventory'))) return null;
  const disconnected = Boolean(data.offline || offline);
  return <Conversation request={request} admin={user.role === 'admin'} offline={disconnected}
    mode={mode}
    pending={pending} syncedAt={syncedAt} />;
}
