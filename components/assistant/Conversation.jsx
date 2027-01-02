'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useChatHistory } from './ChatHistory';
import { ArrowUp, ArrowUpRight, Bot, FileUp, Plus, ShieldCheck, Sparkles, X } from 'lucide-react';
import { ConnectionError, ConnectionStatus, useConnection } from './Connection';
import { CONNECTION_FAILED } from './recovery';
import { rateLimitMessage } from './rateLimit';
import { Welcome, PromptIcon, usePanelViewport } from './Mira';
import Response from './Response';
import PdfUpload from './PdfUpload';
import RecruiterDemo from './RecruiterDemo';
import { resolveFollowup } from '../../lib/assistantFollowup.js';

// Choose 'sweep' or 'blink' for the post-readiness checking state.
const loadingAnimation = 'sweep';

const suggestions = [
  'How much stock is left for SKU A?',
  'What does low stock mean in Inventrix?',
  'How long does standard delivery take for SKU A?',
  'Which low-stock products have suppliers whose delivery time exceeds seven days?'
];

function demoPrompts(sku) {
  return [
    'Stock for SKU ' + sku,
    'How long does standard delivery take for SKU ' + sku + '?',
    'Which low-stock products have suppliers whose delivery time exceeds seven days?',
    'What is the return window for SKU ' + sku + '?',
    'What warranty covers SKU ' + sku + '?',
    'When is payment due for SKU ' + sku + '?',
    'Show inventory summary',
    'Delete SKU ' + sku
  ];
}

function Question({ text }) {
  return <p className="ml-auto w-fit max-w-[90%] break-words rounded-dialog rounded-br-sm bg-brand px-4 py-3 text-on-brand">{text}</p>;
}

export default function Conversation({ request, admin, offline: disconnected, pending, syncedAt, mode }) {
  const launcher = useRef(null);
  useEffect(() => {
    const button = launcher.current;
    let visible = false;
    const update = () => button.toggleAttribute('data-sweep-visible', visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(button);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  const inventory = mode === 'inventory';
  const workspace = mode === 'workspace';
  const { turns: workspaceTurns, setTurns, open, countdown, expired, checking, denied, failed, retry,
    blocked, thread, setThread } = useChatHistory(disconnected, request);
  const files = thread?.files;
  const demo = thread?.ready ? thread : null;
  const prompts = files ? [
    'What are the main points?', 'How many PDFs are uploaded?',
    'Are the items in these PDFs available in my inventory?', 'List low stock products'
  ] : demo ? demoPrompts(demo.ready[0]).filter(prompt =>
    admin || demo.inventorySource !== 'linked' || prompt !== 'Show inventory summary') : workspace
    ? ['List low stock products', suggestions[1], ...(admin ? ['Show inventory summary', suggestions[3]] : [])]
    : inventory
    ? ['List low stock products', ...(admin ? ['Show inventory summary'] : [])]
    : suggestions.slice(0, admin ? 4 : 2);
  const dialog = useRef(null);
  usePanelViewport(dialog);
  const log = useRef(null);
  const input = useRef(null);
  const active = useRef(null);
  const [pickerOpen, setPickerOpen] = useState(null);
  const [workspaceDraft, setWorkspaceDraft] = useState('');
  const [pendingQuestion, setPendingQuestion] = useState('');
  const busy = Boolean(pendingQuestion);
  const [error, setError] = useState('');

  const { attempt, connect, setAttempt } = useConnection(request, setError, accessLost);
  const turns = thread ? thread.turns : workspaceTurns;
  const draft = thread ? thread.draft : workspaceDraft;
  function setDraft(value) {
    if (thread) setThread(current => ({ ...current, draft: value }));
    else setWorkspaceDraft(value);
  }

  const cancel = useCallback(() => {
    active.current?.abort();
    active.current = null;
    setAttempt(null);
    setPendingQuestion('');
  }, [setAttempt]);

  const switchThread = useCallback(selection => {
    cancel();
    setPickerOpen(null);
    setError('');
    setThread(selection ? { ...selection, turns: [], draft: '' } : null);
  }, [cancel, setThread]);

  // The history provider owns the wall-clock deadline even during a session refresh.
  useLayoutEffect(() => {
    if (!files) return;
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [files]);

  useLayoutEffect(() => {
    if (!thread) cancel();
  }, [thread, cancel]);

  function prepared(selection) {
    if (demo && demo.inventorySource === selection.inventorySource && demo.ready.length === selection.ready.length && demo.ready.every(sku => selection.ready.includes(sku))) setPickerOpen(null);
    else switchThread(selection);
  }

  function accessLost() {
    reset();
    setError('Access changed. Refresh your workspace to continue.');
  }

  const reset = useCallback(() => {
    cancel();
    setPickerOpen(null);
    setThread(null);
    setWorkspaceDraft('');
    setTurns([]);
    setError('');
  }, [cancel, setTurns, setThread]);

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
    if (blocked) {
      if (pendingQuestion && !expired && !denied) {
        if (thread) setThread(current => current && ({ ...current, draft: pendingQuestion }));
        else setWorkspaceDraft(pendingQuestion);
      }
      cancel();
      setPickerOpen(null);
    }
    if (expired || denied) {
      setThread(null);
      setWorkspaceDraft('');
      setError('');
    }
  }, [blocked, expired, denied, cancel, setThread, pendingQuestion, thread]);

  useLayoutEffect(() => {
    if (dialog.current.open && !pickerOpen && !busy) input.current.focus({ preventScroll: true });
  }, [demo?.ready, files, pickerOpen, busy]);

  useEffect(() => {
    if (busy || error) log.current.scrollTop = log.current.scrollHeight;
    else if (!turns.length) log.current.scrollTop = 0;
    else log.current.querySelector('article:last-of-type')?.scrollIntoView({ block: 'nearest' });
  }, [turns, busy, error, attempt]);

  async function send(question) {
    if (blocked || !navigator.onLine || active.current || !question) return;
    if (files?.some(file => file.expires * 1000 <= Date.now())) {
      switchThread(null);
      return;
    }
    setError('');
    const controller = new AbortController();
    active.current = controller;
    setPendingQuestion(question);
    setDraft('');
    let timer;
    try {
      if (!await connect(controller)) {
        if (active.current === controller) setDraft(question);
        return;
      }
      if (active.current !== controller || !navigator.onLine) return;
      if (files?.some(file => file.expires * 1000 <= Date.now())) {
        switchThread(null);
        return;
      }
      timer = setTimeout(() => controller.abort(), 40000);
      const payload = { question: workspace && !demo ? resolveFollowup(question, turns, files) : question };
      if (files) payload.documents = files.map(file => file.document);
      if (demo) payload.demo = demo.ready;
      const response = await request('/api/ai/chat', {
        method: 'POST', cache: 'no-store', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (active.current !== controller || !navigator.onLine) return;
      controller.signal.throwIfAborted();
      if ([401, 403, 409].includes(response.status)) {
        accessLost();
        return;
      }
      if (files && response.status === 410) {
        switchThread(null);
        setError('PDF session expired. Please upload your files again.');
        return;
      }
      if (!response.ok) {
        setDraft(question);
        setError(response.status === 429 ? rateLimitMessage(response) :
          'MIRA is unavailable. Try again shortly.');
        return;
      }
      const data = await response.json();
      if (active.current !== controller || !navigator.onLine) return;
      controller.signal.throwIfAborted();
      if (files?.some(file => file.expires * 1000 <= Date.now()) ||
          (demo && demo.inventorySource !== data.inventorySource)) {
        switchThread(null);
        setError('Document access or inventory source changed. Reopen the selection.');
        return;
      }
      const turn = { id: crypto.randomUUID(), question, answer: data };
      const append = old => [...old.slice(-11), turn];
      if (thread) setThread(current => current && ({ ...current, turns: append(current.turns) }));
      else setTurns(append);
    } catch {
      if (active.current === controller) {
        setDraft(question);
        setError('MIRA could not confirm the response. Your question may already have been processed.');
      }
    } finally {
      clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setPendingQuestion('');
      }
    }
  }

  const questionButtons = prompts.map(q =>
    <button key={q} disabled={blocked} onClick={() => send(q)}
      className="mira-prompt bg-surface mb-2 flex w-full items-center justify-between gap-3 rounded-panel border border-edge p-3 text-left leading-5 hover:border-accent hover:bg-selected disabled:opacity-50">
      <PromptIcon question={q} /><span className="flex-1">
        {q.startsWith('Delete SKU ') && <small className="block text-muted">Test a read-only refusal</small>}
        {q}
      </span><ArrowUpRight size={16} className="shrink-0 text-accent" aria-hidden />
    </button>);

  return <>
    <button ref={launcher} aria-label="Ask MIRA" title="Ask MIRA"
      className="mira-launch min-h-control min-w-control justify-center flex items-center gap-2 rounded-panel bg-selected p-2 font-semibold text-accent hover:bg-selected-hover"
      onClick={() => {
        open.current = true;
        dialog.current.showModal();
        if (window.matchMedia('(pointer: fine)').matches) input.current.focus({ preventScroll: true });
      }}>
      <Sparkles size={20} aria-hidden /><span className="hidden text-sm lg:inline">Ask MIRA</span>
    </button>
    <dialog ref={dialog} aria-labelledby="assistant-title" onClose={event => {
      // React also delivers close events from the nested recruiter dialog.
      if (event.target !== event.currentTarget) return;
      open.current = false;
      if (thread) switchThread(null);
      else {
        cancel();
        setPickerOpen(null);
      }
    }}
      className="mira fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-dvh w-full max-w-[30rem] bg-surface text-sm text-heading shadow-popover backdrop:bg-overlay">
      <div className="flex h-full flex-col">
        <header className="mira-header bg-surface flex flex-wrap items-center gap-2 border-b border-edge p-3">
          <Sparkles size={24} aria-hidden className="mx-1 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <h2 id="assistant-title" className="text-base font-bold" title="Multi-source Inventory Retrieval Assistant">MIRA</h2>
            <p className="text-xs text-accent">
              {files ? 'Your uploaded PDFs · Workspace inventory' : demo ? 'Gemini · Recruiter demo' : workspace ? 'Gemini · Your workspace inventory' : inventory ? 'Workspace inventory' : 'Gemini · Sample workspace'} · Read only
            </p>
          </div>
          {workspace && <button aria-label="Upload PDFs" title="Upload PDFs" disabled={blocked || busy}
            onClick={() => setPickerOpen('upload')} className="rounded-control p-2 hover:bg-selected disabled:opacity-50">
            <FileUp size={20} />
          </button>}
          <button aria-label="New chat" title="New chat" onClick={() => thread ? switchThread(demo) : reset()} className="rounded-control p-2 hover:bg-selected"><Plus size={20} /></button>
          <button aria-label="Close assistant" title="Close MIRA" onClick={() => dialog.current.close()} className="rounded-control p-2 hover:bg-selected"><X size={20} /></button>
          {files ? <div className="flex w-full items-center gap-2 rounded-control bg-selected px-3 py-2 text-xs text-accent">
            <button className="min-w-0 flex-1 break-words text-left" disabled={blocked || busy}
              onClick={() => setPickerOpen('upload')} aria-label="Manage attached PDFs">
              <strong className="underline">{files.length} of 3 PDFs &middot; Manage</strong>
              <span className="mt-1 block truncate">{files.map(file => file.filename).join(', ')}</span>
            </button>
            <button className="shrink-0 font-semibold" onClick={() => switchThread(null)}>Exit PDFs</button>
          </div> : demo ? <div className="flex w-full items-center justify-between gap-2 rounded-control bg-selected px-3 py-2 text-xs text-accent">
            <button aria-label="Change demo PDFs" disabled={blocked || busy} onClick={() => setPickerOpen('demo')}
              className="font-semibold underline underline-offset-2 disabled:opacity-50">
              {demo.ready.length} {demo.ready.length === 1 ? 'PDF' : 'PDFs'} &middot; Change
            </button>
            <button aria-label="Exit recruiter demo" className="font-semibold" onClick={() => switchThread(null)}>Exit demo</button>
          </div> : workspace && <button disabled={blocked || busy} onClick={() => setPickerOpen('demo')}
            className="w-full rounded-control bg-selected px-3 py-2 text-xs font-semibold text-accent hover:bg-selected-hover disabled:opacity-50">
            I&apos;m a recruiter
          </button>}
        </header>
        {workspace && pickerOpen === 'upload' && !blocked && <PdfUpload request={request}
          attached={files} onRevoked={(documentId, message) => {
            const remaining = files?.filter(file => file.document !== documentId);
            switchThread(remaining?.length ? { files: remaining } : null);
            setError(message);
          }} onReady={selected => {
            if (files) {
              setThread(current => current && ({ ...current, files: selected,
                turns: current.turns.filter(turn => turn.answer.sources.every(source =>
                  !source.document || selected.some(file => file.document === source.document))) }));
              setPickerOpen(null);
              setError('');
            } else switchThread({ files: selected });
          }} onAccessLost={accessLost} close={() => setPickerOpen(null)} />}
        {workspace && pickerOpen === 'demo' && !blocked && <RecruiterDemo request={request}
          selectedSkus={demo?.ready ?? []} onReady={prepared} onAccessLost={accessLost} close={() => setPickerOpen(null)} />}
        {(!workspace || demo || blocked || (!files && pending > 0)) && <div className="mira-status space-y-1 bg-warning-soft text-warning px-5 py-3 text-xs leading-5">
          {blocked && <div className="font-semibold">
            <span role="status">{denied ? 'Access changed. Refresh your workspace to continue.'
              : checking ? failed ? 'Could not verify access. ' : 'Checking workspace access…'
              : 'You’re offline. Reconnect to ask a question.'}</span>
            {checking && failed && <button onClick={retry} className="underline">Retry</button>}
            {expired ? <p>Conversation cleared for privacy.</p>
              : turns.length > 0 && !denied && <p>Chat clears in <span role="timer"
                className="tabular-nums">{countdown}</span> unless access is verified.</p>}
          </div>}
          {demo && <><p className="font-semibold">Sample supplier agreements &middot; {demo.chunks} active sections</p>
            <p>{demo.inventorySource === 'linked' ? 'Synced Juniper inventory · 8 linked products. Pending edits excluded.'
              : 'Fixed sample inventory · 8 products. Counts can differ from your dashboard.'}</p></>}
          {!workspace && <p>{inventory ? 'Saved inventory only. Pending changes and supplier agreements are excluded.'
            : 'Demo data only. Live stock and pending edits are excluded.'}</p>}
          {!thread && pending > 0 && <p>{pending} local changes pending. Last refresh {syncedAt ? new Date(syncedAt).toLocaleString() : 'unknown'}.</p>}
        </div>}
        <div ref={log} className="mira-log min-h-0 flex-1 overflow-y-auto" role="region" aria-label="Conversation" tabIndex={0}>
          {!inventory && <aside aria-label="AI privacy" className="border-b border-divider text-xs leading-4">
            <ShieldCheck className="mr-1 inline" size={15} aria-hidden /><strong>Use fictional data only.</strong> Questions go to Gemini, which may also process selected evidence and PDF text.
            {' '}Keep personal data, passwords, keys, sensitive finances and confidential business or supplier information out.
          </aside>}
          <div className="space-y-6 p-4 sm:p-5" aria-live="polite">
            {!turns.length && !busy && !checking && !denied && error !== CONNECTION_FAILED &&
              <Welcome files={files} demo={demo} mode={mode} admin={admin}>{questionButtons}</Welcome>}
            {!checking && turns.map(({ id, question, answer }) => <article key={id} className="space-y-4">
              <Question text={question} />
              <Response answer={answer} />
            </article>)}
            {demo && turns.length > 0 && !busy && !checking && error !== CONNECTION_FAILED && <details>
              <summary className="mb-2 cursor-pointer text-sm font-semibold text-accent">Try another question</summary>
              {questionButtons}
            </details>}
            {busy && <article className="space-y-4">
              <Question text={pendingQuestion} />
              {attempt !== null ? <ConnectionStatus attempt={attempt} cancel={() => { setDraft(pendingQuestion); cancel(); }} /> :
                <p role="status" className="flex items-center gap-2 text-accent">
                  <span className="mira-progress flex items-center gap-2" data-animation={loadingAnimation}>
                    <Bot size={21} aria-hidden className="shrink-0" />
                    <span>{files ? 'Checking your PDFs and workspace...' : workspace && !demo ? 'Checking your workspace…' : demo?.inventorySource === 'linked' ? 'Checking linked stock and agreements…' : 'Checking sample data…'}</span>
                  </span>
                  <button onClick={() => { setDraft(pendingQuestion); cancel(); }} className="ml-auto underline">Cancel</button>
                </p>}
            </article>}
            {!checking && error === CONNECTION_FAILED && draft && <Question text={draft} />}
            <ConnectionError error={error} retry={!blocked && draft.trim() ? () => send(draft.trim()) : null} />
          </div>
        </div>
        <form className="mira-compose bg-surface border-t border-edge p-4" onSubmit={e => { e.preventDefault(); send(draft.trim()); }}>
          <div className="flex items-center rounded-dialog border border-control p-1.5 focus-within:border-focus">
            <input ref={input} aria-label="Ask a question" disabled={blocked || busy} maxLength={500} autoComplete="off"
              className="min-w-0 flex-1 px-3 py-2 outline-none" value={checking ? '' : draft} onChange={e => {
                setDraft(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ask MIRA anything about your inventory..." />
            <button type="submit" disabled={blocked || busy || !draft.trim()} aria-label="Send question"
              className="rounded-panel bg-brand hover:enabled:bg-brand-hover p-2.5 text-on-brand disabled:bg-edge"><ArrowUp size={18} /></button>
          </div>
        </form>
      </div>
    </dialog>
  </>;
}
