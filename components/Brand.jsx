import { cn } from '@/lib/utils';

export function BrandMark({ className }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn('size-9 shrink-0 text-brand', className)}>
      <rect width="40" height="40" rx="11" fill="currentColor" />
      <g fill="white">
        <path d="M20 5.5 33 12.6 20 19.7 7 12.6Z" />
        <path d="M7 15.6 12 18.3V25L18.7 28.6V34L7 27.6Z" opacity=".76" />
        <path d="M14.4 19.6 18.7 22V26L14.4 23.7Z" />
        <path d="M21.3 22 33 15.6V21L26.2 24.7V31.3L21.3 34Z" />
        <path d="M28.5 26 33 23.5V27.6L28.5 30.1Z" opacity=".76" />
      </g>
    </svg>
  );
}

export default function Brand({ compact, className, wordClassName }) {
  return <span className={cn('inline-flex items-center gap-2.5 text-heading', className)}>
    <BrandMark />
    <span className={cn('text-xl font-bold tracking-[-0.04em]', compact && 'sr-only', wordClassName)}>Inventrix</span>
  </span>;
}
