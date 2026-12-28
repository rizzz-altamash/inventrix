'use client';

import AccessScreen from '@/components/auth/AccessScreen';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useEffect, useState } from 'react';
import { lockAndSignOut } from '@/components/auth/SessionProvider';
import { invalidateTabs } from '@/lib/offlineSession';
import { getSession, useSession } from 'next-auth/react';
import Link from 'next/link';
import AuthLayout, { JoinFields, Notice, primary, link } from '@/components/auth/AuthLayout';
import { destination, postJSON, requestError } from '@/lib/authNavigation';

export default function SelectOrganization() {
  const { data, status } = useSession();
  const user = data?.user;
  useEffect(() => {
    if (status !== 'loading' && !user?.organizationAccount) window.location.replace(destination(user));
  }, [status, user]);

  if (!user?.organizationAccount) return <AccessScreen />;
  return <Choices key={user.selectionId + user.organizationId} user={user} />;
}

function Choices({ user }) {
  const workspaceFetch = useWorkspaceFetch();
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await workspaceFetch('/api/organizations/mine', { cache: 'no-store', signal: controller.signal });
        if (!response.ok) return setError(requestError(response.status, 'Could not load organizations.'));
        const data = await response.json();
        setItems(data.organizations);
      } catch {
        if (!controller.signal.aborted) setError('Could not load organizations. Check your connection.');
      }
    }
    load();
    return () => controller.abort();
  }, [workspaceFetch]);

  async function submit(action, body) {
    if (busy) return;
    if (!navigator.onLine) return setError('Connect to the internet to continue.');
    setBusy(true);
    setError('');
    try {
      const { status, data } = await postJSON('/api/organizations/' + action, body, workspaceFetch);
      if (action === 'join') {
        if (status === 201 && data.status === 'pending') return setPending(true);
        if (data.code === 'REAPPLY_COOLDOWN') return setError('Wait 24 hours after a decline before reapplying to that organization.');
        return setError(requestError(status, status === 409 ? 'You already have a membership or request.' : 'Check the joining code with your administrator.'));
      }
      if (status !== 200) return setError(requestError(status, 'Could not switch. Refresh your memberships.'));
      invalidateTabs();
      const fresh = await getSession();
      if (fresh?.user?.selectionId !== user.selectionId || fresh.user.organizationId !== body.organizationId) {
        return window.location.replace('/auth/select-organization');
      }
      window.location.replace('/dashboard');
    } catch {
      if (action === 'switch') setUncertain(true);
      setError('Could not confirm your request. Refresh and check your memberships.');
    }
    finally { setBusy(false); }
  }

  if (uncertain) return (
    <AuthLayout title="Check your organization" subtitle="The switch could not be confirmed.">
      <button className={primary} onClick={() => window.location.reload()}>Refresh memberships</button>
    </AuthLayout>
  );

  return (
    <AuthLayout title="Choose an organization" subtitle="Select an approved membership to open your dashboard.">
      <div className="space-y-2">
        {items === null && !error && <p role="status">Loading memberships...</p>}
        {items?.length === 0 && <p>No approved memberships yet. If your request was declined, reapply after 24 hours or use a code for another organization.</p>}
        {items?.map(org => (
          <button key={org._id} disabled={busy} onClick={() => submit('switch', { organizationId: org._id })}
            className="block w-full break-words rounded-xl border border-indigo-200 p-3 text-left hover:bg-indigo-50 disabled:opacity-60">
            <span className="font-semibold text-indigo-800">{org.name}</span>
            {user.organizationId === org._id && ' (current)'}
            <span className="block text-xs text-slate-500">{org.slug}</span>
          </button>
        ))}
      </div>
      {user.publicDemo ? <p>Demo accounts are assigned to one organization.</p> : pending ? <p role="status">Request sent. An administrator must approve it before you can access that organization.</p> :
        <details>
          <summary className={link + ' cursor-pointer'}>Join or reapply with a code</summary>
          <form method="post" className="mt-3 space-y-3" onSubmit={event => {
            event.preventDefault();
            submit('join', Object.fromEntries(new FormData(event.currentTarget)));
          }}>
            <JoinFields />
            <button disabled={busy} className={primary}>Request access</button>
          </form>
        </details>}
      <Notice>{error}</Notice>
      {error && <button className={link} onClick={() => window.location.reload()}>Refresh memberships</button>}
      <div className="flex justify-between gap-3">
        {user.organizationId && <Link href="/dashboard" className={link}>Back to dashboard</Link>}
        <button disabled={busy} onClick={lockAndSignOut}>Sign out</button>
      </div>
    </AuthLayout>
  );
}
