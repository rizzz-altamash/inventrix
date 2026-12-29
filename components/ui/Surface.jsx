import { cn } from '../../lib/utils';

export function Card({ as: Element = 'section', flush, className, ...props }) {
  return <Element className={cn('min-w-0 rounded-panel border border-edge bg-surface text-content shadow-card [overflow-wrap:anywhere]', !flush && 'p-panel', className)} {...props} />;
}

export function Avatar({ name }) {
  return <span aria-hidden className="inline-grid size-8 shrink-0 place-items-center rounded-full bg-selected text-sm font-semibold text-accent">
    {Array.from(name?.trim() || '?')[0].toUpperCase()}
  </span>;
}

export function PageHeader({ title, description, children }) {
  return <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0 [overflow-wrap:anywhere]">
      <h1 className="text-page font-semibold leading-tight tracking-tight text-heading">{title}</h1>
      {description && <p className="mt-1 text-sm text-secondary">{description}</p>}
    </div>
    {children}
  </header>;
}

export function SectionHeader({ title, children }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="text-section font-semibold tracking-tight text-heading">{title}</h2>
    {children}
  </div>;
}

export function MetricCard({ label, value, children }) {
  return <Card as="div">
    <p className="text-sm font-medium text-secondary">{label}</p>
    <p className="numeric mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-heading lg:text-3xl">{value}</p>
    {children}
  </Card>;
}

const tones = {
  neutral: 'bg-surface-secondary text-secondary ring-1 ring-inset ring-edge',
  info: 'bg-info-soft text-info',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', children }) {
  return <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium', tones[tone])}>
    {children}
  </span>;
}

export function StatusBadge({ tone, children }) {
  return <Badge tone={tone}><span aria-hidden className="size-1.5 shrink-0 rounded-full bg-current" />{children}</Badge>;
}
