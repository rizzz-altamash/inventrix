'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useChatHistory } from './ChatHistory';
import { ArrowUp, ArrowUpRight, LoaderCircle, Plus, Sparkles, X } from 'lucide-react';
import Response from './Response';

const suggestions = [
  'How much stock is left for SKU A?',
  'What does low stock mean in Inventrix?',
  'How long does standard delivery take for SKU A?',
  'Which low-stock products have suppliers whose delivery time exceeds seven days?'
];

export default function Conversation({ request, admin, offline: disconnected, pending, syncedAt, mode }) {
  const inventory = mode === 'inventory';
  const workspace = mode === 'workspace';
  const prompts = workspace
    ? ['List low stock products', suggestions[1], ...(admin ? ['Show inventory summary', suggestions[3]] : [])]
    : inventory
    ? ['List low stock products', ...(admin ? ['Show inventory summary'] : [])]
    : suggestions.slice(0, admin ? 4 : 2);
  const dialog = useRef(null);
  const log = useRef(null);
  const active = useRef(null);
  const { turns, setTurns, open, countdown, expired, checking, denied, failed, retry,
    blocked } = useChatHistory(disconnected, request);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(null);

  const cancel = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setBusy('');
    setExpanded(null);
  }, []);

  const reset = useCallback(() => {
    cancel();
    setDraft('');
    setTurns([]);
    setError('');
  }, [cancel, setTurns]);

  useLayoutEffect(() => {
    window.addEventListener('pagehide', reset);
    return () => {
      active.current?.abort();
      active.current = null;
      window.removeEventListener('pagehide', reset);
    };
  }, [reset]);

  useLayoutEffect(() => {
    if (open.current && !dialog.current.open) dialog.current.showModal();
  }, [open]);

  useLayoutEffect(() => {
    if (blocked) cancel();
    if (expired || denied) {
      setDraft('');
      setError('');
    }
  }, [blocked, expired, denied, cancel]);

  useEffect(() => {
    if (expanded) log.current.querySelector('blockquote')?.scrollIntoView({ block: 'nearest' });
  }, [expanded]);

  useEffect(() => {
    if (busy === 'ask' || error || turns.length === 0) log.current.scrollTop = log.current.scrollHeight;
    else if (!busy) log.current.querySelector('article:last-of-type')?.scrollIntoView({ block: 'nearest' });
  }, [turns, busy, error]);

  async function send(question, source) {
    if (blocked || !navigator.onLine || active.current || (!source && !question)) return;
    setError('');
    setExpanded(null);
    if (source && expanded?.source === source) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(source ? 'source' : 'ask');
    if (!source) setDraft(question);
    const timer = setTimeout(() => controller.abort(), 40000);
    try {
      const response = await request('/api/ai/chat', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(source ? { chunk: source.chunk, sku: source.sku } : { question })
      });
      if (active.current !== controller) return;
      controller.signal.throwIfAborted();
      if ([401, 403, 409].includes(response.status)) {
        reset();
        setError('Access changed. Refresh your workspace to continue.');
        return;
      }
      if (!response.ok) {
        setError(response.status === 429 ? 'Too many requests. Try again in a minute.' :
          source ? 'Source unavailable. Check your access and try again.' :
            'Assistant unavailable. Try again shortly.');
        return;
      }
      const data = await response.json();
      if (active.current !== controller) return;
      controller.signal.throwIfAborted();
      if (source) setExpanded({ source, quote: data.quote });
      else {
        setTurns(old => [...old.slice(-11), { question, answer: data }]);
        setDraft('');
      }
    } catch {
      if (active.current === controller) setError('Could not connect. Check your connection and try again.');
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setBusy('');
      }
    }
  }

  return <>
    <button aria-label="Open inventory assistant" title="Inventory assistant"
      className="flex items-center gap-2 rounded-xl bg-indigo-50 p-2 font-semibold text-indigo-700 hover:bg-indigo-100"
      onClick={() => { open.current = true; dialog.current.showModal(); }}>
      <Sparkles size={19} aria-hidden /><span className="hidden text-sm lg:inline">Ask Inventrix</span>
    </button>
    <dialog ref={dialog} aria-labelledby="assistant-title" onClose={() => { open.current = false; cancel(); }}
      className="fixed inset-0 m-0 ml-auto h-dvh max-h-dvh w-full max-w-md bg-white text-sm text-slate-900 shadow-2xl backdrop:bg-slate-950/35">
      <div className="flex h-full flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 p-4">
          <div className="rounded-xl bg-indigo-600 p-2 text-white"><Sparkles size={20} aria-hidden /></div>
          <div className="flex-1">
            <h2 id="assistant-title" className="text-base font-bold">Inventory assistant</h2>
            <p className="text-xs text-indigo-700">
              {workspace ? 'Gemini · Your workspace' : inventory ? 'Workspace inventory' : 'Gemini · Sample workspace'} · Read only
            </p>
          </div>
          <button aria-label="New chat" title="New chat" onClick={reset} className="rounded-lg p-2 hover:bg-slate-100"><Plus size={20} /></button>
          <button aria-label="Close assistant" onClick={() => dialog.current.close()} className="rounded-lg p-2 hover:bg-slate-100"><X size={20} /></button>
        </header>
        <div className="space-y-1 bg-amber-50 px-5 py-3 text-xs leading-5 text-amber-950">
          <p>{workspace ? 'Gemini processes your questions and relevant facts. Pending edits are excluded.'
            : inventory ? 'Saved inventory only. Pending changes and supplier agreements are excluded.'
            : 'Demo data only. Live stock and pending edits are excluded.'}</p>
          {mode === 'gemini' && <p>Questions go to Gemini. Use sample data only.</p>}
          {pending > 0 && <p>{pending} local changes pending. Last refresh {syncedAt ? new Date(syncedAt).toLocaleString() : 'unknown'}.</p>}
          {blocked && <div className="font-semibold">
            <span role="status">{denied ? 'Access changed. Refresh your workspace to continue.'
              : checking ? failed ? 'Could not verify access. ' : 'Checking workspace access…'
              : 'You’re offline. Reconnect to ask a question.'}</span>
            {checking && failed && <button onClick={retry} className="underline">Retry</button>}
            {expired ? <p>Conversation cleared for privacy.</p>
              : turns.length > 0 && !denied && <p>Chat clears in <span role="timer"
                className="tabular-nums">{countdown}</span> unless access is verified.</p>}
          </div>}
        </div>
        <div ref={log} className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5" aria-live="polite">
          {!turns.length && !busy && <section>
            <h3 className="mt-4 text-xl font-semibold tracking-tight">{inventory || workspace ? 'Check your inventory' : 'Explore the sample inventory'}</h3>
            <p className="mb-5 mt-2 text-slate-600">{workspace
              ? 'Ask about stock by SKU or choose a question below.' : inventory
              ? 'Enter “Stock for SKU ABC” with your product code or choose a question below.'
              : 'Choose a question or enter your own. Use sample SKUs A, B or C.'}</p>
            {prompts.map(q =>
              <button key={q} disabled={blocked} onClick={() => send(q)}
                className="mb-2 flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-left leading-5 hover:border-indigo-300 hover:bg-indigo-50 disabled:opacity-50">
                {q}<ArrowUpRight size={16} className="shrink-0 text-indigo-600" aria-hidden />
              </button>)}
          </section>}
          {!checking && turns.map(({ question, answer }, i) => <article key={i} className="space-y-4">
            <p className="ml-auto w-fit max-w-[90%] break-words rounded-2xl rounded-br-sm bg-indigo-600 px-4 py-3 text-white">{question}</p>
            <Response answer={answer} expanded={expanded} busy={blocked || !!busy} openSource={s => send('', s)} />
          </article>)}
          {busy && <p role="status" className="flex items-center gap-2 text-indigo-700">
            <LoaderCircle size={16} className="animate-spin" />{busy === 'source' ? 'Checking source access…' : workspace ? 'Checking your workspace…' : 'Checking sample data…'}
            <button onClick={cancel} className="ml-auto underline">Cancel</button>
          </p>}
          {error && <p role="alert" className="text-rose-700">{error}</p>}
        </div>
        <form className="border-t border-slate-200 p-4" onSubmit={e => { e.preventDefault(); send(draft.trim()); }}>
          <div className="flex items-center rounded-2xl border border-slate-300 p-1.5 focus-within:border-indigo-500">
            <input aria-label="Ask a question" disabled={blocked || !!busy} maxLength={500} autoComplete="off"
              className="min-w-0 flex-1 px-3 py-2 outline-none" value={draft} onChange={e => setDraft(e.target.value)}
              placeholder={inventory || workspace ? 'Stock for SKU…' : 'Ask about sample stock…'} />
            <button type="submit" disabled={blocked || !!busy || !draft.trim()} aria-label="Send question"
              className="rounded-xl bg-indigo-600 p-2.5 text-white disabled:bg-slate-300"><ArrowUp size={18} /></button>
          </div>
          <p className="mt-2 text-center text-xs text-slate-500">Last 12 questions in this view. Ask each independently.</p>
        </form>
      </div>
    </dialog>
  </>;
}
