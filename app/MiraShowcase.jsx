import { useState } from 'react';
import { ArrowDown, Database, FileText, GitBranch, Layers, ShieldCheck } from 'lucide-react';
import MiraDemo from './MiraDemo';
import { Card } from '@/components/ui/Surface';

const routes = [
  [Database, 'Structured', 'MongoDB'],
  [FileText, 'Semantic', 'Qdrant'],
  [Layers, 'Hybrid', 'Both'],
];
export default function MiraShowcase({ wrap, heading, eyebrow }) {
  const [route, setRoute] = useState(null);
  const active = ['STRUCTURED', 'SEMANTIC', 'HYBRID'].indexOf(route === 'PDF' ? 'SEMANTIC' : route);
  const caption = active >= 0 ? routes[active][1] + ' query / Grounded answer'
    : route === 'APPLICATION_HELP' ? 'Application help / No retrieval'
    : route === 'CUSTOM' ? 'Demo guidance / No retrieval' : 'Send a question to see the route';
  return <section id="mira" className="border-t border-divider bg-canvas py-14 sm:py-20">
    <div className={wrap}>
      <p className={eyebrow}>MIRA &mdash; Multi-source Inventory Retrieval Assistant</p>
      <h2 className={heading}>Ask MIRA</h2>
      <p className="mt-4 max-w-2xl leading-7 text-secondary">Which low-stock products have delivery times over seven days? Try this sample question to see how MIRA, your AI inventory assistant, compares stock levels with supplier agreements.</p>
      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <MiraDemo onRoute={setRoute} />
        <Card as="article" className="sm:p-7">
          <h3 className="flex items-center gap-3 text-lg font-semibold"><GitBranch className="shrink-0 text-accent" size={21} aria-hidden />Intelligent query routing</h3>
          <p className="mt-3 text-sm leading-6 text-secondary">LangGraph coordinates the Agentic RAG workflow. Gemini helps plan the query and draft grounded answers. Restricted tools read stock, while vector search finds relevant document passages.</p>
          <div className="mt-5 text-center text-xs font-medium">
            <p>Question &middot; LangGraph router</p>
            <ArrowDown size={16} className="mx-auto my-2 text-accent" aria-hidden />
            <ol className="grid gap-2 sm:grid-cols-3">
              {routes.map(([Icon, name, source], i) => <li key={name} aria-current={active === i ? 'step' : undefined}
                className="flex flex-wrap items-center gap-2 rounded-control border border-edge p-2 text-secondary aria-[current=step]:border-accent aria-[current=step]:bg-selected aria-[current=step]:text-accent sm:flex-col sm:py-3">
                <Icon size={18} aria-hidden /><strong>{name}</strong><span className="ml-auto sm:ml-0">{source}</span>
              </li>)}
            </ol>
            <ArrowDown size={16} className="mx-auto my-2 text-accent" aria-hidden />
            <p aria-live="polite">{caption}</p>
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
