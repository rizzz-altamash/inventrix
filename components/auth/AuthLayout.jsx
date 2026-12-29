'use client';

import ThemeSelector from '@/components/theme/ThemeSelector';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { Sparkles } from 'lucide-react';
import DemoAccounts from './DemoAccounts';
import { CubeIcon } from '@heroicons/react/24/outline';
import { postJSON, requestError } from '@/lib/authNavigation';

export const primary = 'block w-full rounded-xl bg-brand hover:bg-brand-hover p-3 text-center font-semibold text-on-brand hover:brightness-110 disabled:opacity-60';
export const link = 'font-semibold text-accent hover:underline disabled:opacity-60';

export default function AuthLayout({ title, subtitle, children, demo }) {
  const [visible, setVisible] = useState(false);
  const trigger = useRef(null);
  useEffect(() => {
    if (demo && window.location.hash === '#demo') setVisible(true);
  }, [demo]);
  function close() {
    setVisible(false);
    trigger.current?.focus();
    if (window.location.hash === '#demo') history.replaceState(history.state, '', location.pathname + location.search);
  }
  return (
    <main className="min-h-screen legacy-auth bg-canvas flex items-center justify-center p-4 sm:py-10"
      onKeyDown={event => { if (visible && event.key === 'Escape') close(); }}>
      <div className={'grid w-full min-w-0 items-center gap-6 ' + (demo ? 'max-w-md lg:max-w-[57.5rem] lg:grid-cols-2' : 'max-w-md')}>
        <section className={'mx-auto w-full min-w-0 max-w-md rounded-3xl bg-surface border border-edge p-5 sm:p-8 shadow-card text-sm text-content space-y-5 motion-safe:transition-transform duration-500 ease-out ' +
          (demo && !visible ? 'lg:translate-x-[calc(50%+0.75rem)]' : '')}>
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold text-accent">
              <CubeIcon className="size-8" /> Inventrix
            </Link>
            <ThemeSelector />
          </div>
          <header className="text-center space-y-1">
            <h1 className="text-2xl font-bold text-heading">{title}</h1>
            <p className="text-secondary">{subtitle}</p>
          </header>
          {demo && <div className="space-y-1.5 text-center">
            <button ref={trigger} type="button" aria-expanded={visible} aria-controls="demo-accounts"
              onClick={() => visible ? close() : setVisible(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-edge-strong bg-selected p-3 font-semibold text-accent hover:border-focus hover:bg-selected-hover">
              <Sparkles size={17} aria-hidden />Try Demo
            </button>
            <p className="text-xs text-secondary">Explore Inventrix. No sign-up required.</p>
          </div>}
          {children}
        </section>
        {demo && visible && <DemoAccounts page={demo} close={close} />}
      </div>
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
          className={`w-full rounded-xl border border-edge-strong bg-surface px-3 py-2.5 text-base text-content focus:ring-2 focus:ring-focus ${type === 'password' ? 'pr-16' : ''}`}
          {...props} />
        {type === 'password' && <button type="button" className="absolute inset-y-0 right-3 text-accent"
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
