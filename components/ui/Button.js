import { forwardRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cn } from '../../lib/utils.js';

const variants = {
  default: 'bg-brand text-on-brand enabled:hover:bg-brand-hover enabled:active:bg-brand-pressed',
  secondary: 'bg-selected text-accent enabled:hover:bg-selected-hover',
  outline: 'border border-edge-strong bg-surface text-content enabled:hover:border-focus enabled:hover:bg-selected',
  ghost: 'text-secondary enabled:hover:bg-selected enabled:hover:text-accent',
  danger: 'bg-danger-soft text-danger enabled:hover:ring-1 enabled:hover:ring-danger',
};

const sizes = {
  sm: 'min-h-control px-3 py-2 text-sm md:min-h-9',
  default: 'min-h-control px-4 py-2 text-sm',
  lg: 'min-h-12 px-5 py-3 text-base',
  xl: 'min-h-14 px-6 py-3 text-lg',
};

const Button = forwardRef(function Button({
  className, variant = 'default', size = 'default', children, disabled, loading, ...props
}, ref) {
  return (
    <button
      ref={ref}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || props['aria-busy']}
      className={cn(
        'ui-focus inline-flex min-w-0 items-center justify-center rounded-control font-medium leading-5 [overflow-wrap:anywhere] cursor-pointer transition-colors duration-(--motion-fast)',
        variants[variant], sizes[size],
        'disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted',
        className
      )}
    >
      {loading && <LoaderCircle aria-hidden className="mr-2 size-4 shrink-0 motion-safe:animate-spin" />}
      {children}
    </button>
  );
});

export const IconButton = forwardRef(function IconButton({ label, className, ...props }, ref) {
  return <Button ref={ref} type="button" variant="ghost" aria-label={label}
    className={cn('size-control shrink-0 p-0', className)} {...props} />;
});

export default Button;
