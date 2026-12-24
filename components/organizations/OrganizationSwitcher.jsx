'use client';

import Link from 'next/link';
import { BuildingOfficeIcon, ChevronDownIcon } from '@heroicons/react/24/outline';

export default function OrganizationSwitcher({ user }) {
  if (!user?.organizationAccount) return null;
  return (
    <Link href="/auth/select-organization"
      className="flex items-center justify-center gap-2 px-4 py-2 text-sm text-indigo-800 bg-indigo-50 hover:bg-indigo-100">
      <BuildingOfficeIcon className="size-5 shrink-0" />
      <span className="truncate font-semibold">{user.organizationName}</span>
      <span className="shrink-0">Switch or join</span>
      <ChevronDownIcon className="size-4 shrink-0" />
    </Link>
  );
}
