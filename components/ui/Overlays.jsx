'use client';

import { useId, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Menu from '@radix-ui/react-dropdown-menu';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';
import { IconButton } from './Button';

function Panel({ open, onClose, title, description, drawer, children, busy, wide }) {
  const opener = useRef(null);
  return <Dialog.Root open={open} onOpenChange={next => { if (!next && !busy) onClose(); }}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-(--layer-overlay) bg-overlay" />
      <Dialog.Content
        {...(!description && { 'aria-describedby': undefined })}
        onOpenAutoFocus={event => {
          opener.current = document.activeElement;
          const first = event.currentTarget.querySelector('input:not([type=hidden]):not(:disabled),select:not(:disabled),textarea:not(:disabled)');
          if (first) {
            event.preventDefault();
            first.focus({ preventScroll: true });
          }
        }}
        onCloseAutoFocus={event => {
          if (opener.current?.isConnected) {
            event.preventDefault();
            opener.current.focus({ preventScroll: true });
          }
        }}
        onPointerDownOutside={event => { if (!drawer || busy) event.preventDefault(); }}
        className={cn('fixed z-(--layer-overlay) flex flex-col overflow-hidden border border-edge bg-elevated text-content shadow-popover',
          drawer ? 'inset-y-0 right-0 w-full max-w-md' :
            'inset-0 m-auto h-fit max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] rounded-dialog',
          !drawer && (wide ? 'max-w-4xl' : 'max-w-lg'))}>
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-divider px-panel py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="min-w-0 [overflow-wrap:anywhere]">
            <Dialog.Title className="text-section font-semibold text-heading">{title}</Dialog.Title>
            {description && <Dialog.Description className="text-sm text-secondary">{description}</Dialog.Description>}
          </div>
          <Dialog.Close asChild><IconButton label="Close" disabled={busy}><X aria-hidden size={18} /></IconButton></Dialog.Close>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-panel pb-[max(var(--panel-padding),env(safe-area-inset-bottom))]">
          {children}
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;
}

export function Modal(props) {
  return <Panel {...props} />;
}

export function Drawer(props) {
  return <Panel {...props} drawer />;
}

export function Dropdown({ trigger, children }) {
  return <Menu.Root>
    <Menu.Trigger asChild>{trigger}</Menu.Trigger>
    <Menu.Portal>
      <Menu.Content align="end" sideOffset={6} collisionPadding={12}
        className="z-(--layer-menu) max-h-(--radix-dropdown-menu-content-available-height) w-52 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-panel border border-edge bg-elevated p-1 shadow-popover">
        {children}
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>;
}

export function DropdownItem({ children, danger, ...props }) {
  return <Menu.Item {...props}
    className={cn('flex min-h-control cursor-pointer items-center gap-2 rounded-control px-3 py-2 text-sm outline-none data-disabled:pointer-events-none data-disabled:opacity-50',
      danger ? 'text-danger data-highlighted:bg-danger-soft' : 'text-content data-highlighted:bg-selected')}>
    {children}
  </Menu.Item>;
}

// Supplement an accessible control with short, nonessential help.
export function Tooltip({ text, children }) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return <span className="relative inline-flex" onFocus={() => setVisible(true)} onBlur={() => setVisible(false)}
    onPointerEnter={event => { if (event.pointerType !== 'touch') setVisible(true); }}
    onPointerLeave={event => {
      if (!event.currentTarget.contains(document.activeElement)) setVisible(false);
    }}
    onKeyDown={event => {
      if (visible && event.key === 'Escape') {
        event.stopPropagation();
        setVisible(false);
      }
    }}>
    {children(id)}
    <span id={id} role="tooltip" hidden={!visible}
      className="absolute bottom-full right-0 z-(--layer-menu) w-max max-w-[min(14rem,75vw)] rounded-control bg-heading px-3 py-2 text-xs text-surface shadow-popover">
      {text}
    </span>
  </span>;
}
