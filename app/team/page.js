'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import { Card, Avatar, PageHeader } from '@/components/ui/Surface';
import { EmptyState, LoadingState } from '@/components/ui/Feedback';
import { Textarea } from '@/components/ui/Input';
import { Users, RefreshCw } from 'lucide-react';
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
const button = 'ui-focus min-h-control rounded-control border border-edge-strong bg-surface px-3 text-sm font-medium hover:bg-selected disabled:opacity-50';
const primary = 'ui-focus min-h-control rounded-control bg-brand px-3 text-sm font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50';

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
    <Card as="article">
      <div className="flex items-center gap-3">
        <Avatar name={member.name} />
        <div className="min-w-0">
          <h2 className="font-semibold text-heading">{member.name || 'Inactive account'}</h2>
          <p className="text-secondary">{member.email}</p>
        </div>
      </div>
      <p className="mt-3 text-xs text-secondary">
        {member.department && member.department + ' / '}Requested {new Date(member.requestedAt).toLocaleDateString()}
      </p>
      {member.reason && <p className="mt-3 break-words">Reason: {member.reason}</p>}
      {member.email && status !== 'rejected' && (
        <fieldset disabled={busy || readOnly} className="mt-4 min-w-0 space-y-4">
          {(pending || active) && !confirm && (
            <div className="grid gap-x-2 rounded-control bg-surface-secondary px-3 py-1 sm:grid-cols-2">
              {staffPermissions.map(value => (
                <label key={value} className="flex min-h-control items-center gap-2">
                  <input type="checkbox" className="ui-focus size-4 shrink-0 accent-brand" disabled={value === 'view_inventory'}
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
                <Textarea label="Reason shared with applicant (optional)" maxLength={300}
                  value={reason} onChange={event => setReason(event.target.value)} />
              ) : <p>Suspend access to this organization? Other memberships will stay active.</p>}
              <div className="flex flex-wrap gap-2">
                <button className={button + ' text-danger'} onClick={() => submit(confirm)}>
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
              {(pending || active) && <button className={button + ' text-danger'}
                onClick={() => setConfirm(pending ? 'reject' : 'suspend')}>{pending ? 'Reject' : 'Suspend'}</button>}
            </div>
          )}
          {busy && <p role="status">Saving...</p>}
          {error && <p role="alert" className="text-danger">{error}</p>}
        </fieldset>
      )}
    </Card>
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
    <div className="space-y-4 text-sm text-content">
      <PageHeader title="Team" description={'Review staff access for ' + user.organizationName}>
        <button className={button + ' inline-flex shrink-0 items-center justify-center gap-2'} onClick={() => refresh()}>
          <RefreshCw size={16} aria-hidden />Refresh
        </button>
      </PageHeader>
      <JoiningCode user={user} manage />
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {Object.entries(tabs).map(([key, text]) => (
          <button key={key} aria-pressed={key === status} className={key === status ? primary : button}
            onClick={() => { setPage(1); setStatus(key); refresh(); }}>
            {text}{key === status && data ? ' (' + data.total + ')' : ''}
          </button>
        ))}
      </div>
      {message && <p role="status" className="rounded-control bg-selected p-3 text-accent">{message}</p>}
      {failed ? <LoadError label="team" retry={refresh} /> : !data ? <LoadingState label="Loading team" /> :
        data.members.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {data.members.map(member => <Member readOnly={user.publicDemo} key={member.membershipId} member={member} status={status} refresh={refresh} />)}
          </div>
        ) : <EmptyState icon={Users} title={'No ' + tabs[status].toLowerCase() + ' members'} description="Staff matching this status will appear here." />}
      {data?.pages > 1 && <div className="flex flex-wrap items-center justify-center gap-3">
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
