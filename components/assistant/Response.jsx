import { useState } from 'react';
import { BookOpen, ChevronDown, Package } from 'lucide-react';

// Render a small subset as React text. Never interpret links, HTML or images.
function inline(text) {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/g)
    .map((part, i) => {
      if (i % 2 === 0) return part;
      return part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> :
        <code key={i} className="rounded bg-surface-secondary text-content px-1">{part.slice(1, -1)}</code>;
    });
}

function cells(line) {
  return line.trim().slice(1, -1).split('|').map(value => value.trim());
}

export function Markdown({ text }) {
  if (!text.includes('```') && !text.includes('|')) {
    return <p className="whitespace-pre-wrap leading-6">{inline(text)}</p>;
  }
  const lines = text.split(/\r?\n/);
  const blocks = [];
  const isRow = line => /^\s*\|.+\|\s*$/.test(line);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.startsWith('```')) {
      const end = lines.indexOf('```', i + 1);
      if (end > i) {
        blocks.push(<pre key={i} tabIndex={0}><code>{lines.slice(i + 1, end).join('\n')}</code></pre>);
        i = end;
        continue;
      }
    }
    if (isRow(line) && isRow(lines[i + 1])) {
      const headings = cells(line);
      const divider = cells(lines[i + 1]);
      if (headings.length === divider.length && divider.every(cell => /^:?-{3,}:?$/.test(cell))) {
        const rows = [];
        i++;
        while (isRow(lines[i + 1]) && cells(lines[i + 1]).length === headings.length) {
          rows.push(cells(lines[++i]));
        }
        blocks.push(<div key={i} className="mira-table" tabIndex={0}>
          <table>
            <thead><tr>{headings.map((value, j) => <th scope="col" key={j}>{inline(value)}</th>)}</tr></thead>
            <tbody>{rows.map((row, k) => <tr key={k}>{row.map((value, j) => <td key={j}>{inline(value)}</td>)}</tr>)}</tbody>
          </table>
        </div>);
        continue;
      }
    }
    blocks.push(<p key={i} className="whitespace-pre-wrap leading-6">{inline(line)}</p>);
  }
  return <div className="space-y-1">{blocks}</div>;
}

const notices = {
  partial: 'Partial results', insufficient: 'Insufficient evidence', not_found: 'No matches',
  clarify: 'More details needed', denied: 'Request declined'
};

const comparisons = { over: 'Over 7 days', within: 'Within 7 days', uncertain: 'Uncertain' };

function Source({ source }) {
  const [expanded, setExpanded] = useState(false);
  return <div className="mira-source rounded-panel border border-divider bg-selected">
    <button aria-expanded={expanded} onClick={() => setExpanded(value => !value)}
      className="flex w-full items-center gap-2 p-3 text-left text-accent">
      <BookOpen size={16} aria-hidden />
      <span className="min-w-0 flex-1 break-words text-xs">
        <strong>{source.filename || source.supplier}</strong>
        {source.sku && <> &middot; v{source.version}</>} &middot; p. {source.page}
        {source.sku && <span className="mt-1 block">SKU {source.sku} {comparisons[source.comparison]}</span>}
      </span>
      <ChevronDown size={16} aria-hidden className={expanded ? 'rotate-180' : ''} />
    </button>
    {expanded && <blockquote className="whitespace-pre-wrap break-words border-t border-divider p-3 text-xs leading-5">
      {source.quote}
    </blockquote>}
  </div>;
}

const routes = {
  STRUCTURED: 'Inventory lookup', SEMANTIC: 'Agreement search', HYBRID: 'Agreement search + Inventory lookup',
  REFUSAL: 'Request declined', CLARIFICATION: 'Clarification', APPLICATION_HELP: 'App help'
};

// Only recruiter replies include a route. Otherwise label evidence returned by the server.
function responseLabel(answer) {
  if (answer.route) return routes[answer.route];
  const inventory = answer.retrieved || answer.products.length > 0;
  if (!answer.sources.length) return inventory ? routes.STRUCTURED : null;
  if (answer.sources[0].filename) return inventory ? 'PDF + Inventory lookup' : 'PDF';
  return inventory ? routes.HYBRID : routes.SEMANTIC;
}

export default function Response({ answer }) {
  const heading = responseLabel(answer);
  const label = answer.sources[0]?.filename ? 'PDF sources' : 'Agreement sources';
  return <div className="space-y-3">
    {heading && <p className="text-xs font-bold text-accent">{heading}</p>}
    {notices[answer.status] && !['REFUSAL', 'CLARIFICATION'].includes(answer.route) && <p className="w-fit rounded-control bg-warning-soft text-warning px-3 py-2 text-xs font-semibold">{notices[answer.status]}</p>}
    {answer.sources[0]?.filename
      ? <p className="whitespace-pre-wrap break-words leading-6">{answer.text}</p>
      : <Markdown text={answer.text} />}
    {answer.products.map(row => <div key={row.sku}
      className="flex items-center gap-3 rounded-panel border border-edge bg-surface p-3">
      <Package size={19} className="box-content shrink-0 rounded-panel bg-selected p-2 text-accent" aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="break-words font-semibold">{row.name}</div>
        <div className="text-xs text-muted">SKU {row.sku} · Minimum {row.minimumStock}</div>
      </div>
      <div className="max-w-[42%] text-right">
        <div className="font-bold tabular-nums">{row.currentStock} units</div>
        {row.currentStock === 0 ? <span className="mira-stock-label text-xs bg-danger-soft text-danger">Out of stock</span> : row.currentStock <= row.minimumStock && <span className="mira-stock-label text-xs bg-warning-soft text-warning">Low stock</span>}
      </div>
    </div>)}
    {answer.retrieved && <p className="text-xs text-muted">
      Retrieved at {new Date(answer.retrieved).toLocaleString()}
    </p>}
    {answer.sources.length > 0 && <section aria-label={label} className="space-y-2">
      <h3 className="text-xs font-bold uppercase tracking-wider text-muted">{label}</h3>
      {answer.sources.map(source => <Source key={(source.sku || source.document) + source.chunk} source={source} />)}
    </section>}
  </div>;
}
