import { useState } from 'react';
import { BookOpen, ChevronDown, Package } from 'lucide-react';

// Only bold and inline code are interpreted. React escapes everything else.
export function Markdown({ text }) {
  return <p className="whitespace-pre-wrap break-words leading-6">{text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
    .map((part, i) => {
      if (i % 2 === 0) return part;
      return part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> :
        <code key={i} className="rounded bg-slate-100 px-1">{part.slice(1, -1)}</code>;
    })}</p>;
}

const comparisons = { over: 'Over 7 days', within: 'Within 7 days', uncertain: 'Uncertain' };

function Source({ source }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="rounded-xl border border-indigo-100 bg-indigo-50/60">
    <button aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
      className="flex w-full items-center gap-2 p-3 text-left text-indigo-950">
      <BookOpen size={16} aria-hidden />
      <span className="min-w-0 flex-1 break-words text-xs">
        <strong>{source.filename || source.supplier}</strong>
        {source.sku && <> &middot; v{source.version}</>} &middot; p. {source.page}
        {source.sku && <span className="mt-1 block">SKU {source.sku} {comparisons[source.comparison]}</span>}
      </span>
      <ChevronDown size={16} aria-hidden className={expanded ? 'rotate-180' : ''} />
    </button>
    {expanded && <blockquote className="whitespace-pre-wrap break-words border-t border-indigo-100 p-3 text-xs leading-5">
      {source.quote}
    </blockquote>}
  </div>;
}

export default function Response({ answer }) {
  const label = answer.sources[0]?.filename ? 'PDF sources' : 'Agreement sources';
  return <div className="space-y-3">
    {answer.sources[0]?.filename
      ? <p className="whitespace-pre-wrap break-words leading-6">{answer.text}</p>
      : <Markdown text={answer.text} />}
    {answer.products.map(row => <div key={row.sku}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <Package size={19} className="shrink-0 text-indigo-600" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="break-words font-semibold">{row.name}</div>
        <div className="text-xs text-slate-500">SKU {row.sku} · Minimum {row.minimumStock}</div>
      </div>
      <div className="text-right">
        <div className="font-bold tabular-nums">{row.currentStock} units</div>
        {row.currentStock === 0 ? <span className="text-xs text-red-800">Out of stock</span> : row.currentStock <= row.minimumStock && <span className="text-xs text-amber-800">Low stock</span>}
      </div>
    </div>)}
    {answer.retrieved && <p className="text-xs text-slate-500">
      Retrieved at {new Date(answer.retrieved).toLocaleString()}
    </p>}
    {answer.sources.length > 0 && <section aria-label={label} className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{label}</h3>
      {answer.sources.map(source => <Source key={(source.sku || source.document) + source.chunk} source={source} />)}
    </section>}
  </div>;
}
