'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, FileText, LoaderCircle, X } from 'lucide-react';
import { ConnectionError, ConnectionStatus, useConnection } from './Connection';
import { rateLimitMessage } from './rateLimit';
import catalog from '../../ai-backend/app/recruiter_assets/catalog.json';

const all = catalog.map(item => item.sku);
export default function RecruiterDemo({ request, selectedSkus, onReady, onAccessLost, close }) {
  const dialog = useRef(null);
  const active = useRef(null);
  const [selected, setSelected] = useState(selectedSkus);
  const [pdf, setPdf] = useState(null);
  const retryAction = useRef(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const { attempt, connect, setAttempt } = useConnection(request, setError, onAccessLost);
  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      active.current?.abort();
      active.current = null;
      node.close();
    };
  }, []);
  useEffect(() => () => { if (pdf) URL.revokeObjectURL(pdf.url); }, [pdf]);
  async function run(action, payload, done) {
    if (active.current || !navigator.onLine) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    setBusy(action);
    retryAction.current = () => run(action, payload, done);
    try {
      if (!await connect(controller) || active.current !== controller) return;
      const result = await request('/api/ai/chat', {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000)]),
        body: JSON.stringify(payload)
      });
      if (active.current !== controller) return;
      if ([401, 403, 409].includes(result.status)) return onAccessLost();
      if (!result.ok) {
        setError(result.status === 429 ? rateLimitMessage(result) :
          result.status === 424 ? 'The sample agreements or inventory are unavailable. Ask the site owner to verify demo setup and read access.' :
          result.status === 404 ? 'Demo documents are unavailable. Check document access.' :
          'The demo could not complete this request. Try again shortly.');
        return;
      }
      const data = await result.json();
      if (active.current === controller) done(data);
    } catch {
      if (active.current === controller) setError('Could not connect to the demo. Please retry.');
    } finally {
      if (active.current === controller) {
        setBusy('');
        active.current = null;
      }
    }
  }

  function preview(code) {
    run('Opening PDF', { demo: [code], preview: true }, data => {
      const bytes = Uint8Array.from(atob(data.pdf), c => c.charCodeAt(0));
      setPdf({ sku: code, url: URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' })) });
    });
  }

  function prepare(keys) {
    run('Activating agreements', { demo: keys, prepare: true }, onReady);
  }

  const button = 'rounded-lg px-3 py-2 text-xs font-semibold hover:bg-indigo-100 disabled:opacity-50';
  const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50';
  return <dialog ref={dialog} aria-labelledby="recruiter-heading"
    onCancel={e => { e.preventDefault(); close(); }}
    className="fixed inset-0 m-auto h-[min(88dvh,760px)] max-h-dvh w-[min(96vw,700px)] max-w-none overflow-hidden rounded-2xl bg-white p-0 text-sm text-slate-900 shadow-2xl backdrop:bg-slate-950/50">
    <div className="flex h-full flex-col">
      <header className="flex items-center gap-3 border-b border-slate-200 px-5 py-4">
        {pdf && <button className={button} aria-label="Back to documents" disabled={!!busy}
          onClick={() => { setPdf(null); setError(''); }}><ArrowLeft size={18} /></button>}
        <div className="flex-1">
          <p className="text-xs font-semibold text-indigo-700">MIRA / Recruiter demo</p>
          <h2 id="recruiter-heading" className="text-lg font-bold">{pdf ? pdf.sku + ' agreement' : 'Choose supplier agreements'}</h2>
        </div>
        <button aria-label="Close document picker" className={button} onClick={close}><X size={20} /></button>
      </header>
      {pdf ? <>
        <iframe className="min-h-0 w-full flex-1" title="Sample agreement" src={pdf.url} />
        <a className="p-4 text-center text-indigo-700 underline" href={pdf.url} download={pdf.sku + '.pdf'}>Download sample PDF</a>
      </> : <>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="leading-6 text-slate-600">Preview the eight pre-indexed agreements. Activate individual PDFs or add all eight to compare delivery times with low stock.</p>
          <p className="mt-2 text-xs text-slate-500">Verified Juniper products use synced stock. Other workspaces use fixed sample inventory.</p>
          {selectedSkus.length > 0 && <p className="mt-2 text-xs text-indigo-800">Changing the selection starts a new demo chat.</p>}
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {catalog.map(row => {
              const added = selected.includes(row.sku);
              return <article key={row.sku} className={'rounded-xl border p-4 ' +
                (added ? 'border-indigo-400 bg-indigo-50/50' : 'border-slate-200')}>
                <div className="flex items-center justify-between text-xs font-semibold text-indigo-700">
                  <span className="flex items-center gap-1"><FileText size={15} />{row.sku}</span>
                  <span className="text-slate-500">PDF · 5 pages · v{row.version}</span>
                </div>
                <h3 className="mt-3 font-bold">{row.supplier}</h3>
                <p className="mt-1 text-xs text-slate-600">{row.name} · {row.sku}</p>
                <div className="mt-3 flex justify-between">
                  <button className={button} disabled={!!busy} aria-label={'Preview ' + row.sku} onClick={() => preview(row.sku)}>Preview</button>
                  <button className={button + ' flex items-center gap-1 bg-indigo-50 text-indigo-800'}
                    disabled={!!busy} aria-pressed={added} aria-label={'Select ' + row.sku}
                    onClick={() => { setError(''); setSelected(added ? selected.filter(s => s !== row.sku) : [...selected, row.sku]); }}>
                    {added && <Check size={14} />}{added ? 'Selected' : 'Select PDF'}</button>
                </div>
              </article>;
            })}
          </div>
        </div>
        <footer className="flex items-center justify-between gap-2 border-t border-slate-200 p-4">
          <button className={button} disabled={!!busy} onClick={() => prepare(all)}>Add all 8</button>
          <button className={primary} disabled={!selected.length || !!busy} onClick={() => prepare(selected)}>
            Activate ({selected.length}) <ArrowRight size={16} /></button>
        </footer>
      </>}
      {attempt !== null ? <div className="px-5 pb-4"><ConnectionStatus vectorizing={busy === 'Activating agreements'} attempt={attempt} cancel={() => {
        active.current?.abort();
        active.current = null;
        setAttempt(null);
        setBusy('');
      }} /></div> : busy && <div role="status" className="flex items-center gap-2 px-5 pb-4 text-indigo-700"><LoaderCircle size={16} className="animate-spin" />{busy}…</div>}
      <ConnectionError error={error} retry={() => retryAction.current?.()} />
    </div>
  </dialog>;
}
