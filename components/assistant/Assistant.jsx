'use client';

import { useCallback } from 'react';
import { useSession } from 'next-auth/react';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useInventoryContext } from '@/context/InventoryContext';
import Conversation from './Conversation';

export default function Assistant() {
  const { data } = useSession();
  const request = useWorkspaceFetch();
  const { offline, pending, syncedAt } = useInventoryContext();
  const user = data?.user;
  const scope = JSON.stringify([user?.membershipId, user?.selectionId]);
  const scopedRequest = useCallback((url, options) => {
    if (!url.startsWith('/api/ai/')) return request(url, options);
    const headers = new Headers(options.headers);
    headers.set('X-Inventrix-Chat-Scope', scope);
    return request(url, { ...options, headers });
  }, [request, scope]);
  const mode = process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE;
  if (!['inventory', 'gemini', 'workspace'].includes(mode)) return null;
  if (!user?.organizationAccount || (!data.offline && !user.membershipId) ||
      (user.role !== 'admin' && !user.permissions?.includes('view_inventory'))) return null;
  const disconnected = Boolean(data.offline || offline);
  return <Conversation request={scopedRequest} admin={user.role === 'admin'} offline={disconnected}
    mode={mode}
    pending={pending} syncedAt={syncedAt} />;
}
