'use client';

import { useState } from 'react';
import { invalidateTabs } from '@/lib/offlineSession';
import { getSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import AuthLayout, { Field, Notice, Resend, primary, link } from '@/components/auth/AuthLayout';
import { destination, signInMessage } from '@/lib/authNavigation';

export default function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [unverified, setUnverified] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const email = form.get('email').trim().toLowerCase();
    setBusy(true);
    setError('');
    setUnverified('');
    try {
      const result = await signIn('credentials', { redirect: false, email, password: form.get('password') });
      if (!result?.ok || result.error) {
        if (result?.error === 'Email verification required') setUnverified(email);
        return setError(signInMessage(result?.error));
      }
      invalidateTabs();
      const session = await getSession();
      if (!session?.user?.id) return setError('Could not confirm your session. Please sign in again.');
      window.location.replace(destination(session.user));
    } catch { setError('Could not connect. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <AuthLayout demo="signin" title="Welcome back" subtitle="Sign in to manage your inventory.">
      <form method="post" onSubmit={submit} className="space-y-4">
        <Field name="email" type="email" label="Email" autoComplete="username" onChange={() => setUnverified('')} />
        <Field name="password" type="password" label="Password" autoComplete="current-password" />
        <div className="text-right"><Link className={link + ' ui-focus inline-flex min-h-control items-center'} href="/auth/forgot-password">Forgot password?</Link></div>
        <Notice>{error}</Notice>
        <button className={primary} disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
      </form>
      {unverified && <Resend email={unverified} />}
      <p className="border-t border-divider pt-4 text-center text-secondary">New to Inventrix? <Link className={link} href="/auth/signup">Create an account</Link></p>
    </AuthLayout>
  );
}
