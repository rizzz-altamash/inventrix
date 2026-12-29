'use client';

import { useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { LayoutDashboard, Package, Warehouse, History, Tags, Users, ChartNoAxesCombined,
  DatabaseBackup, Bell, ChevronsUpDown, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import Brand from '../Brand';
import { Avatar } from '../ui/Surface';
import { Dropdown, DropdownItem } from '../ui/Overlays';
import ThemeSelector from '../theme/ThemeSelector';
import { lockAndSignOut } from '../auth/SessionProvider';
import { canNavigate, groups } from './navigation';

const icons = {
  '/dashboard': LayoutDashboard, '/products': Package, '/inventory': Warehouse,
  '/activities': History, '/categories': Tags, '/team': Users, '/reports': ChartNoAxesCombined,
  '/settings/backup': DatabaseBackup, '/settings/notifications': Bell,
};

export default function Sidebar({ user, collapsed = false, onNavigate }) {
  const pathname = usePathname();
  const [tip, setTip] = useState(null);
  const mobile = Boolean(onNavigate);

  function describe(event, name) {
    if (!collapsed) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setTip({ name, top: bounds.top + bounds.height / 2, left: bounds.right + 12 });
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-sidebar">
      {!mobile && <div className={cn('flex h-16 shrink-0 items-center border-b border-edge',
        collapsed ? 'justify-center' : 'px-6')}>
        <Link href="/dashboard" className="ui-focus inline-flex rounded-control"><Brand compact={collapsed} /></Link>
      </div>}
      <nav aria-label="Workspace navigation" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 lg:py-4"
        onScroll={() => setTip(null)} onKeyDown={event => { if (event.key === 'Escape') setTip(null); }}>
        {groups.map(group => {
          const links = group.links.filter(([, , permission]) => canNavigate(user, permission));
          if (!links.length) return null;
          return <section key={group.name} aria-label={group.name}
            className="space-y-1 not-first:mt-5 not-first:border-t not-first:border-divider not-first:pt-5">
            <h2 className={collapsed ? 'sr-only' : 'mb-2 px-3 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted'}>
              {group.name}
            </h2>
            {links.map(([name, href]) => {
              const Icon = icons[href];
              const active = pathname === href;
              return <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                onClick={onNavigate} onFocus={event => describe(event, name)} onBlur={() => setTip(null)}
                onMouseEnter={event => describe(event, name)} onMouseLeave={() => setTip(null)}
                className={cn('ui-focus flex min-h-control items-center gap-3 rounded-control text-sm transition-colors duration-(--motion-fast)',
                  collapsed ? 'justify-center' : 'px-3',
                  active ? 'bg-selected font-semibold text-accent' : 'font-medium text-secondary hover:bg-surface-secondary hover:text-heading')}>
                <Icon aria-hidden size={19} strokeWidth={active ? 2.1 : 1.75} />
                <span className={collapsed ? 'sr-only' : ''}>{name}</span>
              </Link>;
            })}
          </section>;
        })}
        {mobile && <div className="mt-2 flex items-center justify-between border-t border-divider px-3 pt-2 text-sm text-secondary sm:hidden">
          Appearance <ThemeSelector />
        </div>}
      </nav>
      {collapsed && tip && <span aria-hidden className="pointer-events-none fixed z-(--layer-menu) -translate-y-1/2 rounded-control bg-heading px-3 py-2 text-xs text-surface shadow-popover"
        style={{ top: tip.top, left: tip.left }}>{tip.name}</span>}
      <div className="shrink-0 border-t border-edge p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <Dropdown trigger={
          <button type="button" aria-label="Account menu" title={user?.name}
            className={cn('ui-focus flex min-h-control w-full items-center gap-2.5 rounded-control text-left hover:bg-selected',
              collapsed ? 'justify-center' : 'p-2')}>
            <Avatar name={user?.name} />
            {!collapsed && <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-heading">{user?.name}</span>
                <span className="block text-xs capitalize text-muted">{user?.role}</span>
              </span>
              <ChevronsUpDown size={16} aria-hidden className="text-muted" />
            </>}
          </button>
        }>
          <div className="border-b border-divider px-3 py-2 text-xs text-secondary [overflow-wrap:anywhere]">
            <p className="font-semibold text-heading">{user?.name}</p>
            <p className="capitalize">{user?.role}</p>
            <p className="mt-1">{user?.organizationName}</p>
          </div>
          <DropdownItem danger onSelect={lockAndSignOut}><LogOut size={16} aria-hidden />Sign Out</DropdownItem>
        </Dropdown>
      </div>
    </div>
  );
}
