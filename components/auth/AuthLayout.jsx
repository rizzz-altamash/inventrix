'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { CubeIcon } from '@heroicons/react/24/outline';
import { postJSON, requestError } from '@/lib/authNavigation';

export const primary = 'block w-full rounded-xl bg-gradient-to-r from-blue-600 to-purple-700 p-3 text-center font-semibold text-white hover:brightness-110 disabled:opacity-60';
export const link = 'font-semibold text-indigo-700 hover:underline disabled:opacity-60';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900 grid place-items-center p-4 sm:py-10">
      <section className="w-full min-w-0 max-w-md rounded-3xl bg-white p-5 sm:p-8 shadow-xl text-sm text-slate-700 space-y-5">
        <Link href="/" className="flex items-center justify-center gap-2 text-lg font-bold text-indigo-800">
          <CubeIcon className="size-8" /> Inventrix
        </Link>
        <header className="text-center space-y-1">
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="text-slate-600">{subtitle}</p>
        </header>
        {children}
      </section>
    </main>
  );
}

export function Field({ label, name, type = 'text', ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label className="font-medium" htmlFor={name}>{label}</label>
      <div className="relative mt-1">
        <input required id={name} name={name} type={visible ? 'text' : type}
          className={`w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base text-slate-900 focus:ring-2 focus:ring-indigo-500 ${type === 'password' ? 'pr-16' : ''}`}
          {...props} />
        {type === 'password' && <button type="button" className="absolute inset-y-0 right-3 text-indigo-700"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label}`} onClick={() => setVisible(!visible)}>
          {visible ? 'Hide' : 'Show'}
        </button>}
      </div>
    </div>
  );
}

export function JoinFields() {
  return <>
    <Field name="joinCode" label="Organization joining code" autoComplete="off" maxLength={64}
      pattern="[a-fA-F0-9]{8}(-[a-fA-F0-9]{8}){3}" title="Four groups of eight hexadecimal characters separated by dashes" />
    <Field name="department" label="Department (optional)" required={false} maxLength={100} />
  </>;
}

export function Notice({ children }) {
  return children ? <p role="alert" className="rounded-xl bg-amber-50 p-3 text-amber-900">{children}</p> : null;
}

export function Resend({ email, cooldown = 0 }) {
  const [wait, setWait] = useState(cooldown);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  async function resend(event) {
    event.preventDefault();
    if (busy || wait) return;
    setBusy(true);
    try {
      const address = email || new FormData(event.currentTarget).get('resendEmail');
      const { status } = await postJSON('/api/auth/resend-verification', { email: address });
      setMessage(status === 202 ? 'If eligible, check your inbox for a new link.' :
        requestError(status, 'Check your email address and try again.'));
      if (status === 202 || status === 429) setWait(60);
    } catch {
      setMessage('Could not connect. Try again.');
    } finally { setBusy(false); }
  }

  return <form method="post" onSubmit={resend} className="space-y-3 border-t border-slate-200 pt-4">
    {!email && <Field name="resendEmail" type="email" label="Account email" maxLength={254} autoComplete="email" />}
    <button disabled={busy || wait > 0} className={link}>
      {busy ? 'Sending...' : wait ? `Resend available in ${wait}s` : 'Resend verification email'}
    </button>
    <p role="status">{message}</p>
  </form>;
}

export function CodeCopy({ code }) {
  const [message, setMessage] = useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setMessage('Copied');
    } catch { setMessage('Select the code and copy it manually.'); }
  }
  return <div className="flex flex-wrap items-center gap-3 text-sm">
    <code className="select-all break-all rounded-lg bg-indigo-50 p-2 text-indigo-950">{code}</code>
    <button type="button" onClick={copy} className={link}>Copy</button>
    <span role="status">{message}</span>
  </div>;
}
