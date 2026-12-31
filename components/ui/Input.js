import { forwardRef, useId } from 'react';
import { Search } from 'lucide-react';
import { cn } from '../../lib/utils.js';

function Field({ as: Control, controlRef, id, error, label, hint, icon, className, ...props }) {
  const generated = useId();
  const fieldId = id ?? generated;
  const description = [props['aria-describedby'], hint && fieldId + '-hint', error && fieldId + '-error']
    .filter(Boolean).join(' ');
  return (
    <div className="min-w-0 w-full space-y-1.5">
      {label && <label htmlFor={fieldId} className="block text-sm font-medium text-content">{label}</label>}
      <div className="relative">
        {icon}
        <Control {...props} ref={controlRef} id={fieldId}
          aria-describedby={description || undefined}
          aria-invalid={error ? true : props['aria-invalid']}
          className={cn(
            'ui-focus block min-h-control w-full min-w-0 rounded-control border border-control bg-surface px-3 py-2 text-base text-content placeholder:text-muted md:text-sm',
            'transition-colors duration-(--motion-fast) enabled:hover:border-focus focus:border-focus disabled:cursor-not-allowed disabled:bg-disabled disabled:text-muted',
            icon && 'pl-10', error && 'border-danger', className
          )}
        />
      </div>
      {hint && <p id={fieldId + '-hint'} className="text-sm text-secondary">{hint}</p>}
      {error && <p id={fieldId + '-error'} role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}

const Input = forwardRef(function Input(props, ref) {
  return <Field as="input" type="text" controlRef={ref} {...props} />;
});

export const SearchInput = forwardRef(function SearchInput(props, ref) {
  return <Input ref={ref} type="search" icon={<Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />} {...props} />;
});

export const Select = forwardRef(function Select(props, ref) {
  return <Field as="select" controlRef={ref} {...props} />;
});

export const Textarea = forwardRef(function Textarea(props, ref) {
  return <Field as="textarea" rows={3} controlRef={ref} {...props} />;
});

export const Checkbox = forwardRef(function Checkbox({ label, className, ...props }, ref) {
  return <label className={cn('inline-flex min-h-control items-center gap-2 text-sm text-content has-disabled:text-muted', className)}>
    <input {...props} ref={ref} type="checkbox" className="ui-focus size-5 shrink-0 accent-brand" />
    {label}
  </label>;
});

export const Switch = forwardRef(function Switch({ label, ...props }, ref) {
  return <label className="relative inline-flex size-control shrink-0 cursor-pointer items-center has-disabled:cursor-not-allowed">
    <input {...props} ref={ref} type="checkbox" role="switch" aria-label={label} className="peer sr-only" />
    <span aria-hidden className="flex h-6 w-11 items-center rounded-full bg-muted p-1 peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus peer-disabled:opacity-60 peer-checked:*:translate-x-5">
      <span className="size-4 rounded-full bg-on-brand transition-transform duration-(--motion-default)" />
    </span>
  </label>;
});

export default Input;
