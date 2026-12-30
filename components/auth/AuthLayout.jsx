'use client';

import ThemeSelector from '@/components/theme/ThemeSelector';
import Link from 'next/link';
import { useState, useEffect, useRef } from 'react';
import { CircleAlert, Eye, EyeOff, Sparkles } from 'lucide-react';
import DemoAccounts from './DemoAccounts';
import AuthNetworkBackground from './AuthNetworkBackground';
import AuthScannerBackground from './AuthScannerBackground';
import GeometricBackground from './GeometricBackground';
import Brand from '../Brand';
import { postJSON, requestError } from '@/lib/authNavigation';

const AUTH_BACKGROUND = 'scanner'; // 'scanner' or 'network'
const FormBackground = AUTH_BACKGROUND === 'network' ? AuthNetworkBackground : AuthScannerBackground;

export const primary = 'ui-focus flex min-h-control w-full items-center justify-center rounded-control bg-brand px-4 py-3 text-center font-semibold text-on-brand hover:bg-brand-hover active:bg-brand-pressed disabled:cursor-wait disabled:opacity-60';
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
    <main className="relative isolate min-h-dvh bg-canvas flex items-center justify-center p-3 sm:p-8 [overflow-wrap:anywhere] [&_a]:focus-visible:outline-focus [&_button]:focus-visible:outline-focus [&_button]:min-h-control"
      onKeyDown={event => { if (visible && event.key === 'Escape') close(); }}>
      {demo === 'signin' || demo === 'signup' ? <FormBackground /> : <GeometricBackground />}
      <div className={'grid w-full min-w-0 items-center gap-6 ' + (demo ? 'max-w-md lg:max-w-[64.5rem] lg:grid-cols-2' : 'max-w-md')}>
        <section className={'mx-auto w-full min-w-0 max-w-md rounded-dialog bg-surface border border-edge p-4 sm:p-8 shadow-popover text-sm text-content space-y-5 lg:motion-safe:transition-transform lg:motion-safe:duration-500 lg:ease-out ' +
          (demo && !visible ? 'lg:translate-x-[calc(50%+0.75rem)]' : '')}>
          <div className="flex items-center justify-between gap-2">
            <Link href="/" className="ui-focus rounded-control">
              <Brand wordClassName="text-lg sm:text-xl" />
            </Link>
            <ThemeSelector />
          </div>
          <header className="space-y-1.5 border-t border-divider pt-5">
            <h1 className="text-2xl font-semibold tracking-tight text-heading">{title}</h1>
            <p className="text-secondary">{subtitle}</p>
          </header>
          {demo && <div className="space-y-1.5 text-center">
            <button ref={trigger} type="button" aria-expanded={visible} aria-controls="demo-accounts"
              onClick={() => visible ? close() : setVisible(true)}
              className="flex w-full items-center justify-center gap-2 ui-focus rounded-control border border-edge bg-selected px-3 py-2 font-semibold text-accent hover:border-focus hover:bg-selected-hover">
              <Sparkles size={17} aria-hidden />Try Demo
            </button>
            <p className="text-xs text-secondary">Explore two sample workspaces without signing up.</p>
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
      <label className="font-medium text-heading" htmlFor={name}>{label}</label>
      <div className="relative mt-1.5">
        <input required id={name} name={name} type={visible ? 'text' : type}
          className={`min-h-control w-full rounded-control border border-control bg-surface px-3 py-2.5 text-base text-content outline-none focus:border-focus focus:ring-1 focus:ring-focus disabled:bg-disabled ${type === 'password' ? 'pr-12' : ''}`}
          {...props} />
        {type === 'password' && <button type="button" className="ui-focus absolute inset-y-0 right-px grid w-control place-items-center rounded-control text-secondary hover:text-accent"
          aria-label={`${visible ? 'Hide' : 'Show'} ${label}`} onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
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
  return children ? <p role="alert" className="flex items-start gap-2 rounded-control bg-warning-soft p-3 leading-5 text-warning"><CircleAlert size={17} aria-hidden className="mt-0.5 shrink-0" />{children}</p> : null;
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

  return <form method="post" onSubmit={resend} className="space-y-3 border-t border-divider pt-4">
    {!email && <Field name="resendEmail" type="email" label="Account email" maxLength={254} autoComplete="email" />}
    <button disabled={busy || wait > 0} className={link}>
      {busy ? 'Sending...' : wait ? `Resend available in ${wait}s` : 'Resend verification email'}
    </button>
    <p className="rounded-control bg-selected p-3 text-accent empty:hidden" role="status">{message}</p>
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
    <code className="select-all break-all rounded-lg bg-selected p-2 text-accent">{code}</code>
    <button type="button" onClick={copy} className={link}>Copy</button>
    <span role="status">{message}</span>
  </div>;
}
