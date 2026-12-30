'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Copy, ShieldCheck, Store, Warehouse, X } from 'lucide-react';
import { demoOrganizations } from '@/lib/demoAccounts';

export default function DemoAccounts({ page, close }) {
  const panel = useRef(null);
  const [copied, setCopied] = useState('');
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    panel.current.focus({ preventScroll: true });
    if (window.matchMedia('(max-width: 63.99rem)').matches)
      panel.current.scrollIntoView({ block: 'start' });
  }, []);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 1800);
    return () => clearTimeout(timer);
  }, [copied]);

  function field(row, key) {
    const value = row[key];
    const active = value === copied;
    const label = key === 'email' ? 'email' : 'password';
    async function copy() {
      try {
        await navigator.clipboard.writeText(value);
        setFailed(false);
        setCopied(value);
      } catch {
        setCopied('');
        setFailed(true);
      }
    }
    return <button type="button" onClick={copy} aria-label={'Copy ' + label + ' for ' + row.email}
      className="ui-focus group flex min-h-control min-w-0 items-center justify-between gap-1 rounded-md px-1.5 py-2 text-left hover:bg-selected">
      <span className="select-text break-all font-mono text-xs text-content">{value}</span>
      {active ? <Check size={15} className="shrink-0 text-success" /> :
        <Copy size={14} className="shrink-0 text-muted group-hover:text-accent" />}
    </button>;
  }

  return <aside ref={panel} tabIndex={-1} role="dialog" aria-labelledby="demo-title" id="demo-accounts"
    className="w-full min-w-0 scroll-mt-4 rounded-dialog border border-edge bg-surface p-4 text-sm text-secondary shadow-popover outline-none sm:p-6 motion-safe:animate-[demoReveal_350ms_ease-out]">
    <header className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-accent">Demo accounts</p>
        <h2 id="demo-title" className="mt-1 text-xl font-bold text-heading">Explore Inventrix as a team</h2>
      </div>
      <button type="button" aria-label="Close demo accounts" onClick={close} className="ui-focus grid size-control shrink-0 place-items-center rounded-control hover:bg-selected"><X size={18} /></button>
    </header>
    <p className="mt-2 leading-relaxed">Reviewing Inventrix? Copy an email and password to sign in. Try a stock update offline, reconnect to sync, then ask the MIRA assistant about inventory and supplier agreements.</p>
    <p className="mt-2 rounded-lg bg-warning-soft px-3 py-2 text-xs leading-5 text-warning">
      Shared demo workspaces use synthetic data. Other visitors on your team can see your edits.
      Use fictional information only. The operator may restore the sample inventory.
    </p>
    {page === 'signup' && <Link href="/auth/signin#demo" className="mt-2 inline-flex items-center gap-1 font-semibold text-accent">
      Sign in with a demo account <ArrowRight size={15} /></Link>}
    {demoOrganizations.map(({ slug, name, accounts }, index) => {
      const Icon = index ? Warehouse : Store;
      return <section key={slug} className="mt-4 overflow-hidden rounded-panel border border-edge">
        <h3 className={'flex items-center gap-2 px-3 py-2 font-semibold ' +
          (index ? 'bg-success-soft text-success' : 'bg-selected text-accent')}><Icon size={16} />{name}</h3>
        <div className="divide-y divide-divider px-2">
          <div aria-hidden className="hidden grid-cols-[3.5rem_1.6fr_1fr] px-1 py-1.5 text-xs font-medium text-muted sm:grid">
            <span>Role</span><span>Email</span><span>Password</span>
          </div>
          {accounts.map(row => <div key={row.email} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center sm:grid-cols-[3.5rem_1.6fr_1fr]">
            <span className="row-span-2 pl-1 text-xs font-semibold sm:row-span-1">{row.label}</span>
            {field(row, 'email')}{field(row, 'password')}
          </div>)}
        </div>
      </section>;
    })}
    <div role="status" className="mt-2 text-center text-xs font-medium text-accent">
      {failed ? 'Clipboard blocked. Select and copy the text manually.' : copied ? 'Copied to clipboard' : 'Click an email or password to copy it.'}
    </div>
    <div className="mt-3 flex gap-2 rounded-panel bg-surface-secondary p-3 text-xs leading-5">
      <ShieldCheck size={17} className="mt-0.5 shrink-0 text-accent" />
      <p><strong>Two separate organizations.</strong> Each team has its own inventory. Ask MIRA follows the same workspace and role permissions. These public accounts share changes within each team. Use fictional data only.</p>
    </div>
  </aside>;
}
