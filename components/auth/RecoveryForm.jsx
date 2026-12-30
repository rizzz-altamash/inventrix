'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import AuthLayout, { Field, Notice, primary, link } from './AuthLayout';
import { postJSON, requestError, verificationToken } from '@/lib/authNavigation';
import { invalidateTabs } from '@/lib/offlineSession';

export default function RecoveryForm({ reset = false }) {
  const token = useRef('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reset) return;
    if (!token.current) token.current = verificationToken(location.hash);
    history.replaceState(history.state, '', location.pathname);
    setInvalid(!token.current);
    const clear = () => { token.current = ''; setInvalid(true); };
    window.addEventListener('pagehide', clear);
    return () => window.removeEventListener('pagehide', clear);
  }, [reset]);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (reset) {
      if (data.password !== data.confirm) return setError('Passwords must match.');
      if (!/\p{L}/u.test(data.password) || !/\p{N}/u.test(data.password) ||
          new TextEncoder().encode(data.password).length > 72)
        return setError('Include a letter and a number. Use at most 72 UTF-8 bytes.');
      data.token = token.current;
    }
    setBusy(true);
    setError('');
    try {
      const { status } = await postJSON(reset ? '/api/auth/reset-password' : '/api/auth/forgot-password', data);
      if (reset && status === 400) return setInvalid(true);
      if (status !== (reset ? 200 : 202)) return setError(requestError(status, 'Check your details and try again.'));
      if (reset) invalidateTabs();
      token.current = '';
      form.reset();
      setDone(true);
    } catch { setError('Could not connect. Please try again.'); }
    finally { setBusy(false); }
  }

  return <AuthLayout title={reset ? 'Reset password' : 'Forgot password?'}
    subtitle={reset ? 'Choose a new password for your account.' : 'Enter your account email to request a reset link.'}>
    {done ? <p role="status" className="rounded-control bg-success-soft p-3 text-success">{reset ? 'Password updated. Sign in again on each device.' :
      'If your account is eligible, check your inbox for a reset link. Only the latest link works for 30 minutes.'}</p>
      : invalid ? <p role="alert" className="rounded-control bg-warning-soft p-3 text-warning">This link is invalid or expired. <Link className={link} href="/auth/forgot-password">Request a new link</Link></p>
      : <form method="post" onSubmit={submit} className="space-y-4">
        {reset ? <>
          <p className="text-secondary">Use at least 12 characters, including a letter and a number.</p>
          <Field name="password" type="password" label="New password" minLength={12} maxLength={72} autoComplete="new-password" />
          <Field name="confirm" type="password" label="Confirm password" minLength={12} maxLength={72} autoComplete="new-password" />
        </> : <Field name="email" type="email" label="Email" autoComplete="email" maxLength={254} />}
        <Notice>{error}</Notice>
        <button disabled={busy} className={primary}>{busy ? 'Please wait…' : reset ? 'Update password' : 'Send reset link'}</button>
      </form>}
    <p className="text-center"><Link className={link} href="/auth/signin">Back to sign in</Link></p>
  </AuthLayout>;
}
