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
      className="group flex min-w-0 items-center justify-between gap-1 rounded-md px-1.5 py-2 text-left hover:bg-indigo-50 focus-visible:outline-indigo-600">
      <span className="select-text break-all font-mono text-xs text-slate-800">{value}</span>
      {active ? <Check size={15} className="shrink-0 text-emerald-600" /> :
        <Copy size={14} className="shrink-0 text-slate-400 group-hover:text-indigo-700" />}
    </button>;
  }

  return <aside ref={panel} tabIndex={-1} role="dialog" aria-labelledby="demo-title" id="demo-accounts"
    className="w-full min-w-0 scroll-mt-4 rounded-3xl bg-white p-5 text-sm text-slate-700 shadow-xl outline-none sm:p-6 motion-safe:animate-[demoReveal_350ms_ease-out]">
    <header className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-indigo-600">Demo accounts</p>
        <h2 id="demo-title" className="mt-1 text-xl font-bold text-slate-950">Explore Inventrix as a team</h2>
      </div>
      <button type="button" aria-label="Close demo accounts" onClick={close} className="rounded-xl p-2 hover:bg-slate-100"><X size={18} /></button>
    </header>
    <p className="mt-2 leading-relaxed">Reviewing Inventrix? Copy an email and password to sign in. Try a stock update offline, reconnect to sync, then ask the AI assistant about inventory and supplier agreements.</p>
    <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-950">
      Shared demo workspaces use synthetic data. Other visitors on your team can see your edits.
      Use fictional information only. The operator may restore the sample inventory.
    </p>
    {page === 'signup' && <Link href="/auth/signin#demo" className="mt-2 inline-flex items-center gap-1 font-semibold text-indigo-700">
      Sign in with a demo account <ArrowRight size={15} /></Link>}
    {demoOrganizations.map(({ slug, name, accounts }, index) => {
      const Icon = index ? Warehouse : Store;
      return <section key={slug} className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
        <h3 className={'flex items-center gap-2 px-3 py-2 font-semibold ' +
          (index ? 'bg-teal-50 text-teal-900' : 'bg-indigo-50 text-indigo-900')}><Icon size={16} />{name}</h3>
        <div className="divide-y divide-slate-100 px-2">
          <div aria-hidden className="hidden grid-cols-[3.5rem_1.6fr_1fr] px-1 py-1.5 text-xs font-medium text-slate-500 sm:grid">
            <span>Role</span><span>Email</span><span>Password</span>
          </div>
          {accounts.map(row => <div key={row.email} className="grid grid-cols-[3.5rem_minmax(0,1fr)] items-center sm:grid-cols-[3.5rem_1.6fr_1fr]">
            <span className="row-span-2 pl-1 text-xs font-semibold sm:row-span-1">{row.label}</span>
            {field(row, 'email')}{field(row, 'password')}
          </div>)}
        </div>
      </section>;
    })}
    <div role="status" className="mt-2 text-center text-xs font-medium text-indigo-700">
      {failed ? 'Clipboard blocked. Select and copy the text manually.' : copied ? 'Copied to clipboard' : 'Click an email or password to copy it.'}
    </div>
    <div className="mt-3 flex gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5">
      <ShieldCheck size={17} className="mt-0.5 shrink-0 text-indigo-600" />
      <p><strong>Two separate organizations.</strong> Each team has its own inventory. Ask Inventrix follows the same workspace and role permissions. These public accounts share changes within each team. Use fictional data only.</p>
    </div>
  </aside>;
}
