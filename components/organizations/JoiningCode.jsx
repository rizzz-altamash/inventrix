'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { Users } from 'lucide-react';
import Button from '@/components/ui/Button';
import { Card } from '@/components/ui/Surface';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CodeCopy, Notice, link } from '@/components/auth/AuthLayout';
import { postJSON, requestError } from '@/lib/authNavigation';

export default function JoiningCode({ user, manage = false }) {
  const workspaceFetch = useWorkspaceFetch();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(null);
  const admin = user?.organizationAccount && user.organizationId && user.role === 'admin';
  useEffect(() => {
    if (!admin || manage || user?.publicDemo) return;
    const controller = new AbortController();
    async function countRequests() {
      try {
        const response = await workspaceFetch('/api/organizations/team?summary=count', { signal: controller.signal });
        if (response.ok) setPending((await response.json()).total);
      } catch {
        // Keep the Team link available even when the count cannot be loaded.
      }
    }
    countRequests();
    return () => controller.abort();
  }, [admin, manage, workspaceFetch, user?.publicDemo]);
  if (!admin) return null;
  if (user.publicDemo && !manage) return <Card className="flex flex-wrap items-center justify-between gap-x-4 py-2 text-sm">
    <p>Public demo accounts share this workspace. Team access is fixed. Use fictional data only.</p>
    <Link className="ui-focus inline-flex min-h-control items-center font-medium text-accent hover:underline" href="/team">View team</Link>
  </Card>;
  if (user.publicDemo) return <section className="rounded-panel border border-edge bg-surface p-panel text-sm text-secondary shadow-card [overflow-wrap:anywhere]">
    Public demo accounts share this workspace. Team access is fixed. Use fictional data only.
  </section>;

  async function reveal(rotate = false) {
    if (busy) return;
    if (rotate) {
      if (!window.confirm('Replace the joining code? The old code will stop working. Unverified applicants will need the new code. Existing members and verified requests are unaffected.')) return;
      setCode('');
    } else if (code) return setCode('');
    setBusy(true);
    setError('');
    try {
      const { status, data } = await postJSON(
        rotate ? '/api/organizations/join-code/rotate' : '/api/organizations/join-code',
        rotate ? { confirm: true } : {}, workspaceFetch
      );
      if (status === 200 && data.organizationId === user.organizationId) setCode(data.joinCode);
      else setError(requestError(status, 'Joining code unavailable for this organization.'));
    } catch { setError('Could not retrieve the code. Check your connection.'); }
    finally { setBusy(false); }
  }

  if (!manage) return <Card flush className="space-y-2 px-panel py-2 text-sm">
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <div className="flex items-center gap-3">
        <Users size={19} aria-hidden className="hidden shrink-0 text-accent sm:block" />
        <div>
          <h2 className="font-semibold text-heading">Organization joining code</h2>
          <p className="text-xs text-secondary">Share privately with staff. Each request needs approval.</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-4">
        <Button variant="ghost" aria-expanded={!!code} loading={busy} className="px-1 text-accent" onClick={() => reveal()}>
          {busy ? 'Loading...' : code ? 'Hide code' : 'Show code'}
        </Button>
        <Link className="ui-focus inline-flex min-h-control items-center gap-1 rounded-control font-medium text-accent hover:underline sm:gap-2" href="/team">
          Manage team
          {pending !== null && <span className="numeric rounded-full bg-selected px-2 py-1 text-xs">{pending} pending</span>}
        </Link>
      </div>
    </div>
    {code && <CodeCopy code={code} />}
    <Notice>{error}</Notice>
  </Card>;

  return (
    <section className="rounded-panel border border-edge bg-surface p-panel text-sm text-secondary shadow-card [overflow-wrap:anywhere] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-heading">Organization joining code</h2>
          <p>Share privately with staff. Each request still needs approval.</p>
        </div>
        <button aria-expanded={!!code} className={link + ' ui-focus min-h-control px-2'} disabled={busy} onClick={() => reveal()}>
          {busy ? 'Loading...' : code ? 'Hide code' : 'Show code'}
        </button>
      </div>
      {code && <CodeCopy code={code} />}
      <button type="button" disabled={busy} className="ui-focus min-h-control rounded-control bg-danger-soft px-3 font-semibold text-danger hover:underline"
        onClick={() => reveal(true)}>Regenerate joining code</button>
      <Notice>{error}</Notice>
    </section>
  );
}
