import { useState } from 'react';
import { ArrowRight, Check, CloudCheck, Database, HardDrive, Package, RefreshCw, RotateCcw, Server, WifiOff } from 'lucide-react';
import { Card } from '@/components/ui/Surface';
import styles from './landing.module.css';

const steps = [
  ['Synced', 'Go offline', 'Start with 36 notebooks synced on this device.'],
  ['Offline', 'Receive 12 units', 'A delivery arrives while the connection is down.'],
  ['1 pending', 'Reconnect', 'The device shows 48 immediately. One movement is saved locally.'],
  ['Reconnected', 'Review sync', 'Sync starts automatically. The server checks access and the movement ID.'],
  ['Synced', 'Replay demo', 'The server applied the delivery once and acknowledged it. The queue is clear.'],
];

export default function OfflineShowcase({ wrap, heading, eyebrow }) {
  const [step, setStep] = useState(0);
  const pending = step === 2 || step === 3;
  const done = step === 4;
  const [status, action, note] = steps[step];
  const StatusIcon = done || !step ? CloudCheck : step === 3 ? RefreshCw : WifiOff;
  const stages = [
    [HardDrive, 'This device', step >= 2 ? '48 units' : '36 units'],
    [Database, 'Local queue', pending ? '1 movement' : 'Empty'],
    [Server, 'Server', done ? '48 units' : '36 units'],
  ];

  return <section id="offline" className={wrap + ' py-14 sm:py-20'}>
    <p className={eyebrow}>Offline workflow</p>
    <h2 className={heading}>Keep counting offline.</h2>
    <p className="mt-4 max-w-2xl leading-7 text-secondary">Sign in and sync online first. Stock managers can then record deliveries and movements offline on the same device. Admins can review saved reports during a valid session. MIRA and syncing changes require internet access. <br></br>Try the demo below and see how it works.</p>
    <div className="mt-8 grid gap-5 md:grid-cols-2">
      <Card as="div" className="bg-canvas p-4 sm:p-8 md:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Package size={24} aria-hidden className="shrink-0 text-accent" />
            <div><h3 className="font-semibold text-heading">Grid notebook</h3><p className="text-xs text-secondary">Interactive demo &middot; Sample stock</p></div>
          </div>
          <span className={'inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ' +
            (!step || done ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning')}>
            <StatusIcon size={16} aria-hidden />{status}
          </span>
        </div>
        <ol className="my-6 grid gap-7 sm:grid-cols-3 sm:gap-10">
          {stages.map(([Icon, label, value], i) => {
            const active = done || i === (pending ? step - 1 : 0);
            return <li key={label} className={'relative flex items-center gap-3 rounded-panel border p-3 sm:block sm:p-5 ' +
              (active ? 'border-accent bg-selected' : 'border-edge bg-surface')}>
              <Icon size={22} aria-hidden className={active ? 'text-accent' : 'text-muted'} />
              <div>
                <p className="text-sm text-secondary sm:mt-4">{label}</p>
                <p key={value} className={styles.step + ' text-xl font-semibold tracking-tight text-heading lg:text-2xl'}>{value}</p>
              </div>
              {i < 2 && <ArrowRight size={18} aria-hidden className="absolute -bottom-6 left-1/2 -translate-x-1/2 rotate-90 text-accent sm:bottom-auto sm:-right-[30px] sm:top-1/2 sm:left-auto sm:translate-x-0 sm:-translate-y-1/2 sm:rotate-0" />}
            </li>;
          })}
        </ol>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div role="status" aria-atomic="true" className="max-w-lg text-sm leading-6 text-secondary">
            <strong className="text-heading">Step {step + 1} of 5 &middot; {status}</strong>
            <p>{note}</p>
          </div>
          <button type="button" onClick={() => setStep((step + 1) % steps.length)}
            className="ui-focus inline-flex min-h-control shrink-0 cursor-pointer items-center justify-center gap-2 rounded-control bg-brand px-4 text-sm font-semibold text-on-brand hover:bg-brand-hover">
            {action}{done ? <RotateCcw size={16} aria-hidden /> : <ArrowRight size={16} aria-hidden />}
          </button>
        </div>
      </Card>
      <Card as="article" className="sm:p-7">
        <h3 className="flex items-center gap-3 text-lg font-semibold text-heading"><Database size={21} className="shrink-0 text-accent" aria-hidden />Local persistence</h3>
        <p className="mt-3 leading-7 text-secondary">Dexie.js stores encrypted snapshots in IndexedDB, separated by user and organization. Optimistic updates show the new stock count immediately while the movement waits on your device.</p>
      </Card>
      <Card as="article" className="sm:p-7">
        <h3 className="flex items-center gap-3 text-lg font-semibold text-heading"><Check size={21} className="shrink-0 text-accent" aria-hidden />Reliable synchronization</h3>
        <p className="mt-3 leading-7 text-secondary">When you reconnect, Inventrix automatically retries queued stock movements. A unique ID keeps each delivery from counting twice. The server flags conflicting adjustments for review.</p>
      </Card>
    </div>
  </section>;
}
