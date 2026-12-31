'use client';

import { useCallback } from 'react';
import { useSession } from 'next-auth/react';
import { forgetTab } from '@/lib/offlineSession.js';
import { workspaceKey } from '@/lib/workspace.js';

export default function useWorkspaceFetch() {
  const { data } = useSession();
  const expected = data?.offline ? '' : workspaceKey(data?.user);
  return useCallback(async (url, options = {}) => {
    if (!expected) throw new Error('Sign in required');
    const headers = new Headers(options.headers);
    headers.set('X-Inventrix-Workspace', expected);
    const response = await fetch(url, { ...options, headers, cache: 'no-store' });
    if (response.headers.get('X-Inventrix-Refresh') === '1') {
      forgetTab();
      window.location.reload();
      throw Object.assign(new Error('Your organization changed. Refreshing...'), { workspaceChanged: true });
    }
    return response;
  }, [expected]);
}
