import { Inbox, RefreshCw, TriangleAlert } from 'lucide-react';
import { cn } from '../../lib/utils';
import Button from './Button';
import { Card } from './Surface';

export function Skeleton({ className }) {
  return <div aria-hidden className={cn('h-4 rounded-control bg-disabled motion-safe:animate-pulse', className)} />;
}

export function LoadingState({ label }) {
  return <div role="status" className="space-y-5">
    <span className="sr-only">{label}</span>
    <Skeleton className="h-8 w-2/5 max-w-56" />
    <Card as="div" className="space-y-4">
      <Skeleton className="h-control" />
      {[1, 2, 3].map(row => <div key={row} className="flex items-center gap-4 border-t border-divider pt-4">
        <Skeleton className="size-10 shrink-0" />
        <div className="flex-1 space-y-2"><Skeleton className="w-2/3" /><Skeleton className="h-3 w-1/3" /></div>
      </div>)}
    </Card>
  </div>;
}

export function EmptyState({ title, description, icon: Icon = Inbox, children }) {
  return <Card className="flex flex-col items-center gap-3 py-10 text-center">
    <Icon aria-hidden className="size-7 text-muted" />
    <div role="status">
      <h3 className="font-semibold text-heading">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-secondary">{description}</p>
    </div>
    {children}
  </Card>;
}

export function ErrorState({ title, description, retry }) {
  return <Card className="mx-auto my-8 flex max-w-md flex-col items-center gap-3 text-center">
    <TriangleAlert aria-hidden className="size-6 text-warning" />
    <div role="alert">
      <h2 className="font-semibold text-heading">{title}</h2>
      <p className="mt-1 text-sm text-secondary">{description}</p>
    </div>
    {retry && <Button type="button" onClick={() => retry()}><RefreshCw aria-hidden className="mr-2 size-4" />Retry</Button>}
  </Card>;
}
