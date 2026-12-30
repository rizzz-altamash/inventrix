import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUp, ArrowUpRight, Bot, Plus, Sparkles } from 'lucide-react';
import { Welcome, PromptIcon } from '@/components/assistant/Mira';
import Response from '@/components/assistant/Response';
import { Card } from '@/components/ui/Surface';
import { matchSample, samples } from './miraDemoData';
import styles from './landing.module.css';

const progress = {
  STRUCTURED: 'Checking sample data...',
  SEMANTIC: 'Searching supplier agreements...',
  HYBRID: 'Comparing stock and agreements...',
  PDF: 'Checking the sample PDF...',
  APPLICATION_HELP: 'Checking app guidance...',
  CUSTOM: 'Checking sample questions...',
};

function Question({ text }) {
  return <p className="ml-auto w-fit max-w-[90%] rounded-dialog rounded-br-sm bg-brand px-4 py-3 text-on-brand">{text}</p>;
}

function DemoHelp() {
  return <div className="space-y-2 leading-6">
    <p>You&rsquo;re exploring an interactive demo of MIRA! This preview uses pre-built sample answers for inventory and supplier documents.</p>
    <p>Try a suggested question or open the full demo to ask your own.</p>
    <a className="ui-focus inline-flex min-h-control items-center gap-2 font-semibold text-accent hover:underline" href="/auth/signin#demo">
      Try Full Demo <ArrowUpRight aria-hidden size={16} />
    </a>
  </div>;
}

export default function MiraDemo({ onRoute }) {
  const input = useRef(null);
  const log = useRef(null);
  const latest = useRef(null);
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState([]);
  const [pending, setPending] = useState(null);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      if (phase < 2) setPhase(phase + 1);
      else {
        setHistory(previous => [...previous, pending]);
        setPending(null);
      }
    }, [2700, 3500, 2000][phase]);
    return () => clearTimeout(timer);
  }, [pending, phase]);

  useLayoutEffect(() => {
    const panel = log.current;
    // Keep the landing page stationary even when a long answer needs scrolling.
    panel.scrollTop = pending ? panel.scrollHeight : latest.current?.offsetTop || 0;
  }, [history, pending, phase]);

  function fill(value) {
    setDraft(value);
    input.current.focus({ preventScroll: true });
  }

  function submit(event) {
    event.preventDefault();
    const question = draft.trim();
    if (!question || pending) return;
    const answer = matchSample(question);
    const route = answer?.route || 'CUSTOM';
    setPending({ question, answer, route });
    setPhase(0);
    setDraft('');
    onRoute(route);
  }

  function reset() {
    setPending(null);
    setHistory([]);
    onRoute(null);
    fill('');
  }

  function cancel() {
    setPending(null);
    onRoute(history.at(-1)?.route || null);
    fill(pending.question);
  }

  const suggestions = samples.map(({ question }) =>
    <button key={question} type="button" onClick={event => {
      const list = event.currentTarget.closest('details');
      if (list) list.open = false;
      fill(question);
    }} className="mira-prompt flex w-full items-center gap-3 rounded-panel border border-edge bg-surface text-left leading-5 hover:border-accent hover:bg-selected">
      <PromptIcon question={question} /><span className="flex-1">{question}</span>
      <ArrowUpRight size={16} aria-hidden className="shrink-0 text-accent" />
    </button>);

  return <Card as="article" aria-label="Interactive MIRA demo" flush className={styles.miraDemo + ' flex flex-col overflow-hidden text-sm text-heading shadow-popover lg:row-span-2'}>
    <header className="flex shrink-0 items-center gap-2 border-b border-divider p-3 sm:px-4">
      <Sparkles size={23} aria-hidden className="shrink-0 text-accent" />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-bold tracking-[.08em]">MIRA</h3>
        <p className="text-xs leading-5 text-accent">Interactive preview &middot; Sample data &middot; No live AI requests</p>
      </div>
      <button type="button" aria-label="New chat" title="New chat" onClick={reset}
        className="grid size-control shrink-0 place-items-center rounded-control hover:bg-selected"><Plus size={20} /></button>
    </header>
    <div ref={log} className="mira-log relative min-h-0 flex-1 overflow-y-auto p-3 sm:p-5" role="region" aria-label="Demo conversation" tabIndex={0}>
      {!history.length && !pending && <Welcome admin>
        <p className="mb-3 text-xs leading-5 text-secondary">Choose a question to edit, then send. PDF examples use a sample agreement.</p>
        <div className="space-y-2">{suggestions}</div>
      </Welcome>}
      <div aria-live="polite" aria-relevant="additions text">
        {history.map(({ question, answer }, index) => <article key={index} ref={index === history.length - 1 ? latest : null}
          className="space-y-4 pt-2 pb-5">
          <Question text={question} />
          {answer ? <Response answer={answer.route === 'PDF' ? { ...answer, route: undefined } : answer} /> : <DemoHelp />}
        </article>)}
      </div>
      {pending ? <div className="space-y-4">
        <Question text={pending.question} />
        <div className="flex items-center justify-between gap-2 text-accent">
          <span role="status" className="mira-progress flex min-w-0 items-center gap-2" data-animation={phase ? 'sweep' : 'blink-text'}>
            <Bot size={21} aria-hidden className="shrink-0" />
            <span>{['Thinking...', progress[pending.route], 'Preparing your response...'][phase]}</span>
          </span>
          <button type="button" className="shrink-0 underline" onClick={cancel}>Cancel</button>
        </div>
      </div> : history.length > 0 && <details>
        <summary className="cursor-pointer py-3 font-semibold text-accent">Try another question</summary>
        <div className="space-y-2">{suggestions}</div>
      </details>}
    </div>
    <form className="mira-compose border-t border-edge bg-surface" onSubmit={submit} autoComplete="off">
      <div className="flex items-center rounded-dialog border border-control p-1.5">
        <input ref={input} aria-label="Ask a question" readOnly={!!pending} maxLength={500} autoComplete="off" spellCheck={false}
          className="min-w-0 flex-1 px-2 py-2 outline-none placeholder:text-muted" value={draft}
          onChange={event => setDraft(event.target.value)} placeholder="Ask MIRA anything about your inventory..." />
        <button type="submit" disabled={!!pending || !draft.trim()} aria-label="Send question"
          className="rounded-panel bg-brand text-on-brand hover:enabled:bg-brand-hover"><ArrowUp size={18} /></button>
      </div>
    </form>
  </Card>;
}
