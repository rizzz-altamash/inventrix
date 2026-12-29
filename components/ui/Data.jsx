import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button, { IconButton } from './Button';

export function DataTable({ caption, children, compact }) {
  return <div role="region" aria-label={caption} tabIndex={0}
    className="ui-focus max-w-full overflow-x-auto overscroll-x-contain rounded-control">
    <table data-compact={compact || undefined} className="ui-table w-full text-left text-sm text-content">
      <caption className="sr-only">{caption}</caption>
      {children}
    </table>
  </div>;
}

export function Tabs({ id, label, items, value, onChange }) {
  function navigate(event, index) {
    const next = {
      ArrowRight: (index + 1) % items.length,
      ArrowLeft: (index + items.length - 1) % items.length,
      Home: 0, End: items.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    event.currentTarget.parentElement.children[next].focus();
    onChange(items[next].id);
  }

  return <div role="tablist" aria-label={label} className="flex gap-1 overflow-x-auto border-b border-divider px-3">
    {items.map(({ id: key, name, icon: Icon }, index) => (
      <button type="button" role="tab" key={key} id={id + '-' + key} aria-controls={id}
        aria-selected={key === value} tabIndex={key === value ? 0 : -1}
        onKeyDown={event => navigate(event, index)} onClick={() => onChange(key)}
        className="inline-flex min-h-control shrink-0 items-center gap-2 border-b-2 border-transparent px-3 text-sm font-medium text-secondary hover:bg-selected focus-visible:-outline-offset-2 aria-selected:border-focus aria-selected:text-accent">
        {Icon && <Icon aria-hidden className="size-4" />}{name}
      </button>
    ))}
  </div>;
}

export function Pagination({ page, pages, onChange }) {
  if (!pages || (pages === 1 && page === 1)) return null;
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  return <nav aria-label="Pagination" className="flex flex-wrap items-center justify-center gap-1 py-2 sm:gap-2">
    <IconButton label="Previous page" variant="outline" disabled={page <= 1} onClick={() => onChange(page - 1)}>
      <ChevronLeft aria-hidden size={18} />
    </IconButton>
    <div className="hidden gap-1 md:flex">
      {Array.from({ length: Math.min(5, pages) }, (_, i) => start + i).map(number =>
        <Button type="button" key={number} className="numeric min-w-11 px-2" aria-label={'Page ' + number}
          aria-current={page === number ? 'page' : undefined} variant={page === number ? 'secondary' : 'ghost'}
          onClick={() => onChange(number)}>{number}</Button>)}
    </div>
    <form className="numeric flex items-center gap-1.5 text-sm text-secondary" onSubmit={event => {
      event.preventDefault();
      onChange(event.currentTarget.elements.page.valueAsNumber);
    }}>
      <input key={page} type="number" name="page" required inputMode="numeric" min={1} max={pages}
        defaultValue={page} aria-label="Go to page"
        className="ui-focus min-h-control w-16 rounded-control border border-control bg-surface px-1 text-center text-base text-content" />
      <span aria-live="polite"><span className="sr-only">Page {page} </span>of {pages}</span>
      <Button type="submit" variant="ghost" className="min-w-11 px-1">Go</Button>
    </form>
    <IconButton label="Next page" variant="outline" disabled={page >= pages} onClick={() => onChange(page + 1)}>
      <ChevronRight aria-hidden size={18} />
    </IconButton>
  </nav>;
}
