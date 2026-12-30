import { useState } from 'react';
import { ArrowDown, Bot, Boxes, ChevronDown, Database, FileText, GitBranch, Layers, Package, ShieldCheck, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/Surface';
import styles from './landing.module.css';

const routes = [
  [Database, 'Structured', 'MongoDB'],
  [FileText, 'Semantic', 'Qdrant'],
  [Layers, 'Hybrid', 'Both'],
];
const prompts = [
  {
    label: 'Low stock', route: 0, heading: 'Inventory lookup',
    question: 'Which products are running low on stock?',
    answer: 'Two items are at or below their minimum. The tape roll is out of stock.',
    stock: [['Gel pen', 4, 10], ['Tape roll', 0, 5]],
  },
  {
    label: 'Delivery time', route: 1, heading: 'Agreement search',
    question: 'What is the delivery period in the pen supplier agreement?',
    answer: 'The supplier allows 10 days from order confirmation.',
    page: 2, quote: 'Gel pen deliveries are due within 10 days of order confirmation.',
  },
  {
    label: 'Compare', route: 2, heading: 'Agreement + Inventory lookup',
    question: 'Which low-stock products have supplier delivery times over seven days?',
    answer: 'Gel pens are below minimum and take up to 10 days. No delivery period is available for tape rolls.',
    stock: [['Gel pen', 4, 10]],
    page: 2, quote: 'Gel pen deliveries are due within 10 days of order confirmation.',
  },
  {
    label: 'PDF summary', route: 1, heading: 'PDF',
    question: 'Summarize the key terms of this PDF.',
    answer: 'The agreement covers gel pens. Delivery is due within 10 days and invoices are payable within 30 days.',
    page: 1, quote: 'Gel pens: delivery within 10 days of order confirmation. Payment due within 30 days of invoice.',
  },
];

export default function MiraShowcase({ wrap, heading, eyebrow }) {
  const [active, setActive] = useState(2);
  const example = prompts[active];
  return <section id="mira" className="border-t border-divider bg-canvas py-14 sm:py-20">
    <div className={wrap}>
      <p className={eyebrow}>MIRA &mdash; Multi-source Inventory Retrieval Assistant</p>
      <h2 className={heading}>Ask MIRA</h2>
      <p className="mt-4 max-w-2xl leading-7 text-secondary">Ask about stock, check a supplier agreement or compare both in one question. Select a sample prompt to see which sources MIRA uses.</p>
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <Card as="article" flush className="flex flex-col shadow-popover lg:row-span-2">
          <header className="flex items-center gap-3 border-b border-divider p-4 sm:p-6">
            <Sparkles className="shrink-0 text-accent" aria-hidden />
            <div><h3 className="font-bold tracking-widest">MIRA</h3><p className="text-xs text-accent">Illustrative chat &middot; Sample data only</p></div>
          </header>
          <div className="flex-1 p-4 sm:p-6">
            <div role="group" aria-label="Sample MIRA questions" className="mb-6 grid grid-cols-2 gap-2">
              {prompts.map(({ label }, i) => <button key={label} type="button" aria-pressed={i === active} onClick={() => setActive(i)}
                className="ui-focus min-h-control cursor-pointer rounded-control border border-edge px-1 text-sm font-medium hover:bg-selected aria-pressed:border-accent aria-pressed:bg-selected aria-pressed:text-accent">{label}</button>)}
            </div>
            <div aria-live="polite" aria-atomic="true">
              <div key={active} className={styles.step + ' space-y-4 text-sm leading-6'}>
                <p className="ml-auto w-fit max-w-[94%] rounded-dialog rounded-br-sm bg-brand px-4 py-3 text-on-brand">{example.question}</p>
                <p className="flex items-center gap-2 text-xs font-semibold text-accent"><Bot size={19} aria-hidden />{example.heading}</p>
                <p>{example.answer}</p>
                {example.stock?.map(([name, stock, min]) => <div key={name} className="flex flex-wrap items-center gap-2 rounded-panel border border-edge p-3">
                  <Package size={19} aria-hidden className="text-accent" />
                  <div className="mr-auto"><strong>{name}</strong><p className="text-xs text-muted">Minimum {min}</p></div>
                  <span className={'rounded-control px-2 py-1 text-xs font-medium ' + (stock ? 'bg-warning-soft text-warning' : 'bg-danger-soft text-danger')}>{stock ? stock + ' units' : 'Out of stock'}</span>
                </div>)}
                {example.page && <details className="group rounded-panel bg-selected">
                  <summary className="ui-focus flex min-h-control cursor-pointer items-center gap-2 rounded-panel p-3 text-xs font-semibold text-accent [&::-webkit-details-marker]:hidden">
                    <FileText size={17} aria-hidden />Pen supply.pdf &middot; Page {example.page}
                    <ChevronDown size={16} aria-hidden className="ml-auto shrink-0 group-open:rotate-180" />
                  </summary>
                  <blockquote className="border-t border-divider p-3">{example.quote}</blockquote>
                </details>}
              </div>
            </div>
          </div>
          <p className="border-t border-divider p-4 text-xs leading-5 text-secondary sm:px-6">Read-only preview. These examples run in your browser. Live questions require an internet connection.</p>
        </Card>
        <Card as="article" className="sm:p-7">
          <h3 className="flex items-center gap-3 text-lg font-semibold"><GitBranch className="shrink-0 text-accent" size={21} aria-hidden />Intelligent query routing</h3>
          <p className="mt-3 text-sm leading-6 text-secondary">LangGraph coordinates the Agentic RAG workflow. Gemini helps plan the query and draft grounded answers. Restricted tools read stock, while vector search finds relevant document passages.</p>
          <div className="mt-5 text-center text-xs font-medium">
            <p>Question &middot; LangGraph router</p>
            <ArrowDown size={16} className="mx-auto my-2 text-accent" aria-hidden />
            <ol className="grid gap-2 sm:grid-cols-3">
              {routes.map(([Icon, name, source], i) => <li key={name} aria-current={example.route === i ? 'step' : undefined}
                className="flex flex-wrap items-center gap-2 rounded-control border border-edge p-2 text-secondary aria-[current=step]:border-accent aria-[current=step]:bg-selected aria-[current=step]:text-accent sm:flex-col sm:py-3">
                <Icon size={18} aria-hidden /><strong>{name}</strong><span className="ml-auto sm:ml-0">{source}</span>
              </li>)}
            </ol>
            <ArrowDown size={16} className="mx-auto my-2 text-accent" aria-hidden />
            <p aria-live="polite">{routes[example.route][1]} query &middot; Grounded answer</p>
          </div>
        </Card>
        <Card as="article" className="sm:p-7">
          <h3 className="flex items-center gap-3 text-lg font-semibold"><ShieldCheck className="shrink-0 text-accent" size={21} aria-hidden />Grounded answers &amp; guardrails</h3>
          <ol className="mt-4 space-y-3 text-sm leading-6 text-secondary">
            {[
              ['Before retrieval', 'Input checks screen for prompt injection. Organization membership and permissions limit which records and documents tools can read.'],
              ['During analysis', 'Answers use retrieved evidence. Code checks quantities and performs calculations deterministically.'],
              ['Before display', 'Output checks verify citations against authorized sources. MIRA can refuse unsupported actions or flag missing evidence.'],
            ].map(([title, copy], i) => <li key={title} className="flex gap-3">
              <span className="shrink-0 whitespace-nowrap font-mono text-xs leading-6 text-accent">0{i + 1}</span>
              <p><strong className="text-heading">{title}.</strong> {copy}</p>
            </li>)}
          </ol>
        </Card>
      </div>
    </div>
  </section>;
}
