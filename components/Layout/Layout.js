'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import * as Dialog from '@radix-ui/react-dialog';
import { Bell, Menu, PanelLeftClose, PanelLeftOpen, X } from 'lucide-react';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';
import useWorkspaceFetch from '@/hooks/useWorkspaceFetch';
import { cn } from '@/lib/utils';
import Brand from '../Brand';
import ThemeSelector from '../theme/ThemeSelector';
import OrganizationSwitcher from '../organizations/OrganizationSwitcher';
import SyncManager, { InventoryNotice } from '../SyncManager';
import Button, { IconButton } from '../ui/Button';
import { Switch } from '../ui/Input';
import { Modal } from '../ui/Overlays';
import Sidebar from './Sidebar';
import WorkspaceSearch from './WorkspaceSearch';
import { canNavigate, readCollapsed, sidebarKey } from './navigation';

const Assistant = dynamic(() => import('../assistant/Assistant'), { ssr: false });

function MobileNavigation({ user }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const desktop = matchMedia('(min-width: 64rem)');
    const close = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, []);

  return <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild>
      <IconButton label="Open navigation" className="lg:hidden"><Menu aria-hidden size={21} /></IconButton>
    </Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-(--layer-overlay) bg-overlay" />
      <Dialog.Content aria-describedby={undefined}
        className="fixed inset-y-0 left-0 z-(--layer-overlay) flex w-[min(20rem,92vw)] flex-col bg-sidebar shadow-popover">
        <div className="flex shrink-0 items-center justify-between border-b border-edge py-2 pl-5 pr-3 pt-[max(0.5rem,env(safe-area-inset-top))]">
          <Dialog.Title><Brand /><span className="sr-only"> navigation</span></Dialog.Title>
          <Dialog.Close asChild><IconButton label="Close navigation"><X size={19} aria-hidden /></IconButton></Dialog.Close>
        </div>
        <div className="min-h-0 flex-1">
          <Sidebar user={user} onNavigate={() => setOpen(false)} />
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

function Notifications({ user }) {
  const workspaceFetch = useWorkspaceFetch();
  const [open, setOpen] = useState(false);
  const [receiveLowStockAlerts, setReceiveLowStockAlerts] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (user?.preferences) setReceiveLowStockAlerts(user.preferences.receiveLowStockAlerts);
  }, [user]);

  async function save() {
    setIsLoading(true);
    try {
      const response = await workspaceFetch('/api/user-preferences', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ receiveLowStockAlerts }),
      });
      if (response.ok) {
        toast.success('Notification preferences saved successfully');
        setOpen(false);
      } else {
        toast.error('Failed to save notification preferences');
      }
    } catch {
      toast.error('An error occurred while saving preferences');
    } finally {
      setIsLoading(false);
    }
  }

  return <>
    <IconButton label="Notifications" title="Notifications" aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Bell size={19} aria-hidden />
    </IconButton>
    <Modal open={open} title="Notification settings" onClose={() => setOpen(false)}>
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <p className="font-medium text-heading">Low stock alerts</p>
          <p className="mt-1 text-sm text-secondary" id="notification-help">Get an email when stock drops below the threshold.</p>
        </div>
        <Switch label="Low stock alerts" aria-describedby="notification-help" checked={receiveLowStockAlerts}
          onChange={event => setReceiveLowStockAlerts(event.target.checked)} />
      </div>
      <Button onClick={save} loading={isLoading} className="w-full">{isLoading ? 'Saving...' : 'Save Settings'}</Button>
    </Modal>
  </>;
}

export default function Layout({ children }) {
  const { data: session } = useSession();
  const user = session?.user;
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const Toggle = collapsed ? PanelLeftOpen : PanelLeftClose;
  const canSearch = canNavigate(user, 'view_inventory');

  useEffect(() => {
    function sync(event) {
      if (event.key === sidebarKey || event.key === null) setCollapsed(readCollapsed());
    }
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function toggle() {
    setCollapsed(!collapsed);
    try {
      localStorage.setItem(sidebarKey, collapsed ? '0' : '1');
    } catch {
      // The current layout remains usable without persistent storage.
    }
  }

  return (
    <div className="legacy-workspace flex h-dvh min-w-0 bg-canvas text-content">
      <aside id="desktop-navigation" className={cn('hidden shrink-0 border-r border-edge transition-[width] duration-(--motion-panel) lg:block',
        collapsed ? 'w-[72px]' : 'w-[248px]')}>
        <Sidebar user={user} collapsed={collapsed} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative z-(--layer-header) shrink-0 border-b border-edge bg-header pt-[env(safe-area-inset-top)]">
          <div className="flex h-14 items-center gap-0 px-1 sm:h-16 sm:gap-2 sm:px-4 xl:px-6">
            <MobileNavigation user={user} />
            <IconButton label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed}
              aria-controls="desktop-navigation" onClick={toggle} className="hidden lg:inline-flex">
              <Toggle aria-hidden size={19} />
            </IconButton>
            <div className="min-w-0 flex-1 md:max-w-[28%]">
              <OrganizationSwitcher user={user} />
            </div>
            {canSearch && <div className="min-w-0 shrink-0 md:mx-auto md:max-w-sm md:flex-1 xl:max-w-md">
              <WorkspaceSearch />
            </div>}
            <div className="ml-auto flex shrink-0 items-center sm:gap-1 [&_.mira-launch]:min-h-control [&_.mira-launch]:min-w-control [&_.mira-launch]:justify-center">
              <SyncManager />
              <div className="hidden sm:flex [&_.theme-selector]:border-transparent [&_.theme-selector]:shadow-none"><ThemeSelector compact /></div>
              <Notifications user={user} />
              {(process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE === 'workspace' ||
                (process.env.NODE_ENV !== 'production' && ['gemini', 'inventory'].includes(process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE))) &&
                <Assistant />}
            </div>
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-auto">
          <div className="mx-auto w-full max-w-[112rem] p-gutter pb-[max(var(--gutter),env(safe-area-inset-bottom))]">
            <InventoryNotice />
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
