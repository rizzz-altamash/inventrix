import Link from 'next/link';
import { Building2, ChevronsUpDown } from 'lucide-react';

export default function OrganizationSwitcher({ user }) {
  if (!user?.organizationAccount) return null;
  const name = user.organizationName || 'Workspace';
  return (
    <Link href="/auth/select-organization" title={name + ' - Switch or join'}
      aria-label={name + ', switch or join an organization'}
      className="ui-focus flex min-h-control min-w-0 items-center gap-1 rounded-control px-1 text-sm font-semibold text-heading hover:bg-surface-secondary sm:gap-2 sm:px-2">
      <Building2 aria-hidden size={18} className="hidden shrink-0 text-muted sm:block" />
      <span className="line-clamp-2 text-xs [overflow-wrap:anywhere] sm:line-clamp-none sm:truncate sm:text-sm">{name}</span>
      <ChevronsUpDown aria-hidden size={15} className="shrink-0 text-muted" />
    </Link>
  );
}
