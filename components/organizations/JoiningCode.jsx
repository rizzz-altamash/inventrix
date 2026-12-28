'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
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
  if (user.publicDemo) return <section className="rounded-2xl border border-indigo-100 bg-white p-4 text-sm text-slate-700">
    Public demo accounts share this workspace. Team access is fixed. Use fictional data only.
    {!manage && <Link className={link + ' ml-2'} href="/team">View team</Link>}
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

  return (
    <section className="rounded-2xl border border-indigo-100 bg-white p-4 text-sm text-slate-700 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900">Organization joining code</h2>
          <p>Share privately with staff. Each request still needs approval.</p>
        </div>
        <button aria-expanded={!!code} className={link} disabled={busy} onClick={() => reveal()}>
          {busy ? 'Loading...' : code ? 'Hide code' : 'Show code'}
        </button>
      </div>
      {code && <CodeCopy code={code} />}
      {manage ? (
        <button type="button" disabled={busy} className="font-semibold text-red-700 hover:underline"
          onClick={() => reveal(true)}>Regenerate joining code</button>
      ) : <Link className={link + ' inline-block'} href="/team">
        {pending === null ? 'Review requests and manage staff' : `Manage team (${pending} pending)`}
      </Link>}
      <Notice>{error}</Notice>
    </section>
  );
}
