'use client';

import { passwordGuidance } from '@/lib/passwordPolicy';
import { useState } from 'react';
import Link from 'next/link';
import AuthLayout, { Field, JoinFields, Notice, Resend, primary, link } from '@/components/auth/AuthLayout';
import { postJSON, registrationDetails, requestError } from '@/lib/authNavigation';

export default function SignUp() {
  const [create, setCreate] = useState(true);
  const [reuse, setReuse] = useState(true);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const form = Object.fromEntries(new FormData(event.currentTarget));
    const details = registrationDetails(form, create);
    if (details.error) return setError(details.error);
    setBusy(true);
    setError('');
    try {
      const { status, data } = await postJSON('/api/auth/register', details.body);
      if (status === 202) setEmail(form.email);
      else setError(requestError(status, data.message === 'Invalid or unavailable joining code.'
        ? 'Check the joining code with your administrator.' : 'Check your details and try again.'));
    } catch { setError('Could not connect. Try again.'); }
    finally { setBusy(false); }
  }

  if (email) return (
    <AuthLayout title="Check your inbox" subtitle="If eligible, you will receive a verification link at your account email.">
      <p role="status" className="rounded-control bg-selected p-3 text-accent">Open the link within 30 minutes and enter your registration password.
        {!create && ' An administrator must then approve your request.'}</p>
      <Resend email={email} cooldown={60} />
      <Link className={link} href="/auth/signin">Back to sign in</Link>
    </AuthLayout>
  );

  return (
    <AuthLayout demo="signup" title="Create your account" subtitle="Start an organization or join your team.">
      <form method="post" onSubmit={submit}>
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <legend className="sr-only">Registration details</legend>
          <div className="grid grid-cols-2 gap-1 rounded-panel bg-canvas text-secondary p-1">
            {['Create organization', 'Join organization'].map((label, i) => (
              <button type="button" key={label} aria-pressed={create === (i === 0)}
                className="ui-focus rounded-control px-1 py-2 text-xs font-semibold aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-card sm:text-sm"
                onClick={() => { setCreate(i === 0); setError(''); }}>{label}</button>
            ))}
          </div>
          <Field name="name" label="Full name" autoComplete="name" minLength={2} maxLength={100} />
          <Field name="email" type="email" label="Account email" autoComplete="email" maxLength={254} />
          {create ? <>
            <Field name="organizationName" label="Organization name" autoComplete="organization" minLength={2} maxLength={120} />
            <label className="flex min-h-control cursor-pointer items-center gap-2">
              <input className="ui-focus size-4 shrink-0 accent-brand" type="checkbox" name="reuse" checked={reuse} onChange={e => setReuse(e.target.checked)} />
              Use account email as business email
            </label>
            {!reuse && <Field name="businessEmail" type="email" label="Business email" maxLength={254} />}
          </> : <><p className="rounded-control bg-selected p-3 text-accent">Ask your administrator for a joining code. They must approve your request after you verify your email.</p><JoinFields /></>}
          <p className="text-sm text-secondary">{passwordGuidance}</p>
          <Field name="password" label="Password" type="password" autoComplete="new-password" minLength={12} />
          <Field name="confirm" label="Confirm password" type="password" autoComplete="new-password" minLength={12} />
          <Notice>{error}</Notice>
          <button className={primary}>{busy ? 'Submitting...' : 'Send verification email'}</button>
        </fieldset>
      </form>
      <p className="border-t border-divider pt-4 text-center text-secondary">Already registered? <Link className={link} href="/auth/signin">Sign in</Link></p>
    </AuthLayout>
  );
}
