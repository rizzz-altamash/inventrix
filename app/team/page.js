'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { UsersIcon } from '@heroicons/react/24/outline';
import Layout from '@/components/Layout/Layout';
import JoiningCode from '@/components/organizations/JoiningCode';
import LoadError from '@/components/LoadError';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { staffPermissions } from '@/lib/membershipPolicy';
import { postJSON, requestError } from '@/lib/authNavigation';

const tabs = { pending: 'Pending', approved: 'Active', suspended: 'Suspended', rejected: 'Declined' };
const labels = {
  view_inventory: 'View inventory', manage_inventory: 'Manage inventory',
  manage_categories: 'Manage categories', export_data: 'Export data'
};
const button = 'rounded-lg border border-slate-300 px-4 py-2 font-semibold hover:border-indigo-500 disabled:opacity-50';
const primary = 'rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white hover:bg-indigo-800 disabled:opacity-50';

function Member({ member, status, refresh, readOnly }) {
  const request = useWorkspaceFetch();
  const [permissions, setPermissions] = useState(member.permissions);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState('');
  const pending = status === 'pending';
  const active = status === 'approved';

  async function submit(action) {
    if (busy) return;
    const body = { action, membershipId: member.membershipId, version: member.version };
    if (action === 'approve' || action === 'permissions') body.permissions = permissions;
    if (action === 'reject') body.reason = reason;
    setBusy(true);
    setError('');
    try {
      const result = await postJSON('/api/organizations/team', body, request);
      if (result.status === 409) return refresh('This membership changed. Review the latest list.');
      if (result.status !== 200) return setError(requestError(result.status, 'Unable to save. Refresh and check your access.'));
      refresh(result.data.notified === false
        ? 'Decision saved. The email could not be sent. Please contact the applicant.'
        : 'Membership updated.');
    } catch {
      setError('Could not confirm the change. Refresh the list before retrying.');
    } finally { setBusy(false); }
  }

  return (
    <article className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="break-words text-lg font-semibold text-slate-900">{member.name || 'Inactive account'}</h2>
      <p className="break-all">{member.email}</p>
      <p className="mt-1 text-slate-500">
        {member.department && member.department + ' / '}Requested {new Date(member.requestedAt).toLocaleDateString()}
      </p>
      {member.reason && <p className="mt-3 break-words">Reason: {member.reason}</p>}
      {member.email && status !== 'rejected' && (
        <fieldset disabled={busy || readOnly} className="mt-4 space-y-4">
          {(pending || active) && !confirm && (
            <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              {staffPermissions.map(value => (
                <label key={value} className="flex items-center gap-2">
                  <input type="checkbox" className="size-4 accent-indigo-700" disabled={value === 'view_inventory'}
                    checked={permissions.includes(value)} onChange={event => setPermissions(event.target.checked
                      ? [...permissions, value] : permissions.filter(p => p !== value))} />
                  {labels[value]}
                </label>
              ))}
            </div>
          )}
          {confirm ? (
            <div className="space-y-3">
              {confirm === 'reject' ? (
                <label className="block">Reason shared with applicant (optional)
                  <textarea className="mt-1 block w-full rounded-lg border p-2" maxLength={300}
                    value={reason} onChange={event => setReason(event.target.value)} />
                </label>
              ) : <p>Suspend access to this organization? Other memberships will stay active.</p>}
              <div className="flex flex-wrap gap-2">
                <button className={button + ' text-red-700'} onClick={() => submit(confirm)}>
                  {confirm === 'reject' ? 'Confirm rejection' : 'Confirm suspension'}
                </button>
                <button className={button} onClick={() => setConfirm('')}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {pending && <button className={primary} onClick={() => submit('approve')}>Approve</button>}
              {active && <button className={primary} onClick={() => submit('permissions')}>Save permissions</button>}
              {status === 'suspended' && <button className={primary} onClick={() => submit('reactivate')}>Reactivate</button>}
              {(pending || active) && <button className={button + ' text-red-700'}
                onClick={() => setConfirm(pending ? 'reject' : 'suspend')}>{pending ? 'Reject' : 'Suspend'}</button>}
            </div>
          )}
          {busy && <p role="status">Saving...</p>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
        </fieldset>
      )}
    </article>
  );
}

function Team({ user }) {
  const request = useWorkspaceFetch();
  const [status, setStatus] = useState(user.publicDemo ? 'approved' : 'pending');
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);

  function refresh(note = '') {
    setMessage(note);
    setData(null);
    setRevision(previous => previous + 1);
  }

  useEffect(() => {
    const controller = new AbortController();
    setFailed(false);
    async function load() {
      try {
        const response = await request(`/api/organizations/team?status=${status}&page=${page}`,
          { signal: controller.signal });
        if (!response.ok) throw new Error('Team unavailable');
        const result = await response.json();
        if (controller.signal.aborted) return;
        if (page > 1 && page > result.pages) setPage(Math.max(1, result.pages));
        else setData(result);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    load();
    return () => controller.abort();
  }, [request, status, page, revision]);

  return (
    <div className="mx-auto max-w-5xl space-y-5 text-sm text-slate-700">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900"><UsersIcon className="size-7 text-indigo-700" />Team</h1>
          <p className="break-words">Review staff access for {user.organizationName}.</p>
        </div>
        <button className={button} onClick={() => refresh()}>Refresh</button>
      </header>
      <JoiningCode user={user} manage />
      <div className="flex flex-wrap gap-2">
        {Object.entries(tabs).map(([key, text]) => (
          <button key={key} aria-pressed={key === status} className={key === status ? primary : button}
            onClick={() => { setPage(1); setStatus(key); refresh(); }}>
            {text}{key === status && data ? ' (' + data.total + ')' : ''}
          </button>
        ))}
      </div>
      {message && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-indigo-900">{message}</p>}
      {failed ? <LoadError label="team" retry={refresh} /> : !data ? <p role="status">Loading team...</p> :
        data.members.length ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {data.members.map(member => <Member readOnly={user.publicDemo} key={member.membershipId} member={member} status={status} refresh={refresh} />)}
          </div>
        ) : <p className="rounded-xl bg-white p-8 text-center">No {tabs[status].toLowerCase()} staff requests.</p>}
      {data?.pages > 1 && <div className="flex items-center justify-center gap-3">
        <button className={button} disabled={page === 1} onClick={() => { setPage(page - 1); refresh(); }}>Previous</button>
        {page} / {data.pages}
        <button className={button} disabled={page >= data.pages} onClick={() => { setPage(page + 1); refresh(); }}>Next</button>
      </div>}
    </div>
  );
}

export default function TeamPage() {
  const { data } = useSession();
  const user = data?.user;
  return <Layout>{user?.organizationAccount && user.organizationId && user.role === 'admin'
    ? <Team user={user} /> : <p role="alert">Only organization administrators can manage staff.</p>}</Layout>;
}
