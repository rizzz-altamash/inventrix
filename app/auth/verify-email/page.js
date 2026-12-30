'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import AuthLayout, { CodeCopy, Field, Notice, Resend, primary, link } from '@/components/auth/AuthLayout';
import { postJSON, requestError, verificationToken } from '@/lib/authNavigation';

export default function VerifyEmail() {
  const [token, setToken] = useState(null);
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  useEffect(() => {
    const value = verificationToken(window.location.hash);
    setToken(current => current ?? value);
    history.replaceState(history.state, '', window.location.pathname);
  }, []);

  async function verify(event) {
    event.preventDefault();
    if (!token || busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      const { status, data } = await postJSON('/api/auth/verify-email', { token, ...fields });
      if (status === 400 && data.code === 'FRESH_CODE_REQUIRED') {
        setNeedsCode(true);
        return setError('This joining code is no longer valid. Ask your administrator for a current code for the same organization and try again.');
      }
      if (status === 200 && ['pending', 'approved'].includes(data.status)) {
        setResult(data);
        setToken('');
      } else setError(requestError(status, 'Check your password. If the link is invalid or expired, request a new one.'));
    } catch { setError('Could not connect. Please try again.'); }
    finally { setBusy(false); }
  }

  if (result) return (
    <AuthLayout title="Email verified" subtitle={result.status === 'pending'
      ? 'Awaiting administrator approval. Sign in once your request is approved.'
      : 'Your organization is ready. Share the joining code only with your team.'}>
      {result.status === 'approved' && <div className="space-y-2 rounded-panel border border-edge p-3">
        <h2 className="font-medium text-heading">Organization joining code</h2>
        <CodeCopy code={result.joinCode} />
      </div>}
      <Link className={primary} href="/auth/signin">Go to sign in</Link>
    </AuthLayout>
  );

  return (
    <AuthLayout title="Verify your email" subtitle="Confirm the password you chose when signing up.">
      {token === null ? <p role="status" className="text-secondary">Checking link...</p> : token ? (
        <form method="post" onSubmit={verify} className="space-y-4">
          <Field name="password" type="password" label="Registration password" autoComplete="current-password" />
          {needsCode && <Field name="joinCode" label="Current joining code" autoComplete="off" maxLength={64} />}
          <Notice>{error}</Notice>
          <button className={primary} disabled={busy}>{busy ? 'Verifying...' : 'Verify email'}</button>
        </form>
      ) : <Notice>Missing or invalid link. Open the full link from your email or request a new one.</Notice>}
      {token !== null && (!token || error) && <Resend />}
      <Link className={link} href="/auth/signin">Back to sign in</Link>
    </AuthLayout>
  );
}
