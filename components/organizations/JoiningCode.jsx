'use client';

import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { useState } from 'react';
import { CodeCopy, Notice, link } from '@/components/auth/AuthLayout';
import { postJSON, requestError } from '@/lib/authNavigation';

export default function JoiningCode({ user }) {
  const workspaceFetch = useWorkspaceFetch();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!user?.organizationAccount || !user.organizationId || user.role !== 'admin') return null;

  async function reveal() {
    if (code) return setCode('');
    setBusy(true);
    setError('');
    try {
      const { status, data } = await postJSON('/api/organizations/join-code', {}, workspaceFetch);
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
        <button aria-expanded={!!code} className={link} disabled={busy} onClick={reveal}>
          {busy ? 'Loading...' : code ? 'Hide code' : 'Show code'}
        </button>
      </div>
      {code && <CodeCopy code={code} />}
      <Notice>{error}</Notice>
    </section>
  );
}
