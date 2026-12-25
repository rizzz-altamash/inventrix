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

export default function Response({ answer, openSource, expanded, busy }) {
  return <div className="space-y-3">
    <Markdown text={answer.text} />
    {answer.products.map(row => <div key={row.sku}
      className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
      <Package size={19} className="shrink-0 text-indigo-600" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="break-words font-semibold">{row.name}</div>
        <div className="text-xs text-slate-500">SKU {row.sku} · Minimum {row.minimumStock}</div>
      </div>
      <div className="text-right">
        <div className="font-bold tabular-nums">{row.currentStock} units</div>
        {row.currentStock <= row.minimumStock && <span className="text-xs text-amber-800">Low stock</span>}
      </div>
    </div>)}
    {answer.retrieved && <p className="text-xs text-slate-500">
      Sample read at {new Date(answer.retrieved).toLocaleString()}
    </p>}
    {answer.sources.length > 0 && <section aria-label="Agreement sources" className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Agreement sources</h3>
      {answer.sources.map(source => {
        const selected = expanded?.source === source;
        return <div key={source.sku + source.chunk} className="rounded-xl border border-indigo-100 bg-indigo-50/60">
          <button disabled={busy} aria-expanded={selected} onClick={() => openSource(source)}
            className="flex w-full items-center gap-2 p-3 text-left text-indigo-950">
            <BookOpen size={16} aria-hidden />
            <span className="flex-1 text-xs"><strong>{source.supplier}</strong> · v{source.version} · p. {source.page}
              <span className="mt-1 block">SKU {source.sku} {comparisons[source.comparison]}</span>
            </span>
            <ChevronDown size={16} aria-hidden className={selected ? 'rotate-180' : ''} />
          </button>
          {selected && <blockquote className="whitespace-pre-wrap border-t border-indigo-100 p-3 text-xs leading-5">
            {expanded.quote}
          </blockquote>}
        </div>;
      })}
    </section>}
  </div>;
}
