'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Boxes, ChartColumn, ChevronDown, Menu, Package, Trophy, Users, X } from 'lucide-react';
import Brand from '@/components/Brand';
import ThemeSelector from '@/components/theme/ThemeSelector';
import OfflineShowcase from './OfflineShowcase';
import MiraShowcase from './MiraShowcase';
import StockIllustration from './StockIllustration';
import FaqIllustration from './FaqIllustration';
import styles from './landing.module.css';

const wrap = 'mx-auto w-full max-w-7xl px-5 sm:px-8 lg:px-12';
const primary = 'ui-focus inline-flex min-h-control items-center justify-center gap-2 rounded-control bg-brand px-5 py-3 font-semibold text-on-brand hover:bg-brand-hover';
const secondary = 'ui-focus inline-flex min-h-control items-center justify-center gap-2 rounded-control border border-edge-strong bg-surface px-5 py-3 font-semibold text-heading hover:bg-selected';
const heading = 'text-balance text-3xl font-semibold tracking-[-0.045em] text-heading sm:text-4xl lg:text-5xl';
const eyebrow = 'mb-4 text-xs font-semibold uppercase tracking-[.14em] text-accent';
const demo = '/auth/signin#demo';
const links = [['Overview', '#overview'], ['Offline', '#offline'], ['MIRA', '#mira'], ['FAQ', '#faq']];
const answerLink = 'ui-focus font-medium text-accent underline underline-offset-4';
const questions = [
  ['Can I explore Inventrix without registering?', 'Yes. Choose Try demo, copy an email and password from the same row, then sign in. You can compare admin and staff access across two sample organizations. Demo data is shared, so use fictional information only.'],
  ['Can I track inventory offline?', <>Yes. Sign in and sync online first. Keep the same browser session open to review saved stock on that device. Stock managers can queue supported movements. Admins can review saved reports offline. Sign-in, syncing changes and new MIRA questions need a connection. <a className={answerLink} href="#offline">Try the offline stock demo</a>.</>],
  ['Can MIRA change my inventory?', <>MIRA is read-only. It can show which products are low on stock and check delivery times in supplier agreements. Review the cited terms before you adjust stock yourself. <a className={answerLink} href="#mira">Try a sample question in MIRA</a>.</>],
  ['How do staff join my organization?', 'Share your joining code privately. Staff use it to request access and verify their email. An administrator reviews the request and assigns permissions before they can enter the workspace.'],
  ['Can I manage stock for multiple organizations?', 'Yes. One account can join several workspaces. Each organization sets your role and permissions independently. Switch workspaces to see the inventory you can access in that organization.'],
  ['How does Inventrix protect organization data and privacy?', 'The server checks your organization and permissions before granting access. Financial reports are restricted to admins. Offline snapshots and queued movements are encrypted, and MIRA limits retrieval to authorized data. Keep your device private and use fictional data in demos.'],
  ['What happens to queued stock movements when I reconnect?', 'Inventrix retries pending movements automatically. Each movement has a unique ID so a retry cannot count the same delivery twice. If the stock balance changed before an adjustment synced, check the flagged adjustment before trying again.'],
  ['How does MIRA choose the right source of information?', <>LangGraph routes stock questions to MongoDB tools and supplier document searches to Qdrant. For questions that need both, MIRA compares inventory records with relevant passages and cites the documents. <a className={answerLink} href="https://github.com/rizzz-altamash/inventrix">Explore the Inventrix source code on GitHub</a>.</>],
];

function Navigation() {
  const [open, setOpen] = useState(false);
  const items = links.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)}
    className="ui-focus flex min-h-control items-center font-medium text-secondary hover:text-accent">{label}</a>);
  return <header className="border-b border-divider bg-header text-sm" onKeyDown={event => {
    if (open && event.key === 'Escape') {
      setOpen(false);
      event.currentTarget.querySelector('[aria-controls="site-links"]').focus();
    }
  }}>
    <div className={wrap + ' flex min-h-[4.75rem] items-center justify-between gap-2 max-sm:px-3'}>
      <Brand className="max-sm:gap-1.5 max-sm:[&_svg]:size-7" wordClassName="max-sm:text-base" />
      <nav aria-label="Page sections" className="hidden items-center gap-8 lg:flex">{items}</nav>
      <div className="flex items-center gap-1 sm:gap-4">
        <ThemeSelector compact />
        <Link className="ui-focus inline-flex min-h-control items-center px-1 font-medium hover:text-accent" href="/auth/signin">Sign in</Link>
        <Link className={primary + ' max-sm:hidden'} href="/auth/signup">Get started</Link>
        <button className="ui-focus grid size-control place-items-center rounded-control hover:bg-selected lg:hidden" aria-controls="site-links"
          aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </div>
    <nav id="site-links" aria-label="Mobile sections" hidden={!open} className={wrap + ' pb-4 lg:hidden'}>{items}</nav>
  </header>;
}

function Actions() {
  return <div className="mt-8 flex flex-wrap gap-3 text-sm max-[360px]:flex-col max-lg:justify-center">
    <Link href="/auth/signup" className={primary}>Get started <ArrowRight size={17} aria-hidden /></Link>
    <Link href={demo} className={secondary}>Try demo <ArrowUpRight size={17} aria-hidden /></Link>
  </div>;
}

const examples = [
  { name: 'Stock levels', labels: ['Product', 'On hand', 'Status'], rows: [['Grid notebook', '48', 'In stock'], ['Gel pen', '4', 'Low stock'], ['Tape roll', '0', 'Out of stock']] },
  { name: 'Activities', labels: ['Product', 'Change', 'Balance'], rows: [['Grid notebook', '+12', '36 to 48'], ['Gel pen', '-6', '10 to 4'], ['Tape roll', '-2', '2 to 0']] },
  { name: 'Reports', labels: ['Product', 'Unit price', 'Stock value'], rows: [['Grid notebook', '\u20B9120', '\u20B95,760'], ['Gel pen', '\u20B930', '\u20B9120'], ['Tape roll', '\u20B950', '\u20B90']] },
];

function Preview() {
  const [active, setActive] = useState(0);
  const { labels, rows } = examples[active];
  return <section id="overview" className="border-y border-divider bg-canvas py-16 sm:py-20">
    <div className={wrap + ' grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16'}>
      <div>
        <p className={eyebrow}>Workspace overview</p>
        <h2 className={heading}>From shelf count to stock value.</h2>
        <div className="mt-8 space-y-6">
          {[[Boxes, 'Low stock alerts', 'Set a minimum for each product. See which items are at or below it.'],
            [Users, 'Stock movement history', 'See who recorded each delivery or sale and how the stock count changed.'],
            [ChartColumn, 'Inventory reports', 'Admins can review stock cost, selling value and gross profit on recorded sales.']].map(([Icon, title, copy]) =>
            <div className="flex gap-4" key={title}>
              <Icon className="mt-1 shrink-0 text-accent" size={21} aria-hidden />
              <div><h3 className="font-semibold text-heading">{title}</h3><p className="mt-1 text-sm leading-6 text-secondary">{copy}</p></div>
            </div>)}
        </div>
      </div>
      <div className="min-w-0 rounded-dialog border border-edge bg-surface shadow-popover">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-divider p-4 sm:p-6">
          <span className="flex items-center gap-2 font-semibold text-heading"><Package size={19} aria-hidden />Inventory</span>
          <span className="text-xs text-muted">Illustrative demo</span>
        </div>
        <div className="p-3 sm:p-6">
          <div role="group" aria-label="Inventory preview" className="grid grid-cols-3 gap-1 rounded-panel bg-canvas p-1 text-xs sm:text-sm">
            {examples.map(({ name }, i) => <button key={name} aria-pressed={i === active} onClick={() => setActive(i)}
              className="ui-focus min-h-control cursor-pointer rounded-control px-1 font-medium text-secondary aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-card">{name}</button>)}
          </div>
          <div aria-live="polite">
            <table className="mt-4 w-full text-right text-xs tabular-nums sm:text-sm">
              <caption className="sr-only">{examples[active].name} example</caption>
              <thead className="text-muted"><tr>{labels.map(label => <th key={label} className="py-3 font-medium first:text-left">{label}</th>)}</tr></thead>
              <tbody>{rows.map(([product, value, detail], i) => <tr className="border-t border-divider" key={product}>
                <th scope="row" className="py-5 pr-1 text-left font-medium">{product}</th><td>{value}</td>
                <td><span className={active === 0 ? 'inline-block rounded-control px-2 py-1 font-medium ' + ['bg-success-soft text-success','bg-warning-soft text-warning','bg-danger-soft text-danger'][i] : ''}>{detail}</span></td>
              </tr>)}</tbody>
            </table>
            {active === 2 && <p className="text-xs text-secondary">Stock value uses current selling prices.</p>}
          </div>
        </div>
      </div>
    </div>
  </section>;
}

export default function LandingPage() {
  return <div className="min-h-screen bg-surface text-content">
    <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:bg-surface focus:p-3">Skip to content</a>
    <Navigation />
    <main id="main">
      <section className={styles.hero}>
        <div className={wrap + ' grid items-center gap-8 pb-8 pt-12 sm:pt-16 lg:grid-cols-2 lg:gap-0 lg:py-16 xl:py-20'}>
          <div className={styles.intro + ' max-lg:text-center'}>
            <p className={eyebrow + ' flex items-center gap-3 max-lg:justify-center'}><span className="h-px w-7 bg-accent" />Inventory management</p>
            <h1 className={styles.title + ' font-semibold text-heading'}>Inventory,<br /><span className="text-accent">under control.</span></h1>
            <p className="mt-6 max-w-[29rem] text-pretty leading-7 text-secondary max-lg:mx-auto sm:text-lg sm:leading-8">
              Track stock across your team, record movements offline and ask MIRA anything about your inventory.
            </p>
            <Actions />
            <p className="mt-5 text-sm text-muted">Explore the demo without creating an account.</p>
          </div>
          <StockIllustration />
        </div>
      </section>
      <Preview />
      <OfflineShowcase wrap={wrap} heading={heading} eyebrow={eyebrow} />
      <MiraShowcase wrap={wrap} heading={heading} eyebrow={eyebrow} />
      <section id="faq" className="border-t border-divider">
        <div className={wrap + ' grid gap-8 py-16 sm:py-20 lg:grid-cols-[1fr_1.4fr]'}>
          <div className="min-w-0 self-start">
            <h2 className={heading}>Common questions</h2>
            <FaqIllustration />
          </div>
          <div className="divide-y divide-divider">
            {questions.map(([question, answer]) => <details key={question} className="group">
              <summary className="ui-focus flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-semibold text-heading [&::-webkit-details-marker]:hidden">
                {question}<ChevronDown size={19} aria-hidden className="shrink-0 text-accent group-open:rotate-180" />
              </summary>
              <p className="pb-6 pr-4 leading-7 text-secondary">{answer}</p>
            </details>)}
          </div>
        </div>
      </section>
      <section className="bg-selected">
        <div className={wrap + ' flex flex-col items-center py-16 text-center'}>
          <h2 className={heading}>Ready to track your stock?</h2>
          <Actions />
        </div>
      </section>
    </main>
    <footer className={wrap + ' flex flex-wrap items-center justify-between gap-5 py-8 text-sm text-secondary'}>
      <Brand />
      <div className="flex max-w-md items-center gap-3 text-sm leading-6">
        <Trophy aria-hidden size={22} className={'shrink-0 ' + styles.gold} />
        <p>This inventory management system won <strong className={styles.gold}>GOLD</strong> at the Flipr National Hackathon 2025.</p>
      </div>
      <div>
        <p className="font-medium text-heading">Built by Altamash Rizwi</p>
        <a href="https://rizwi.in" target="_blank" rel="noopener noreferrer" aria-label="Developer Portfolio of Altamash Rizwi (opens in a new tab)"
          className="ui-focus inline-flex min-h-control items-center gap-1 rounded-control font-medium text-accent hover:underline">
          Developer Portfolio <ArrowUpRight size={16} aria-hidden />
        </a>
      </div>
      <div className="flex w-full flex-wrap items-center justify-between gap-x-4 border-t border-divider pt-4">
        <small className="text-xs text-muted">&copy; {new Date().getFullYear()} Inventrix. All rights reserved.</small>
        <div className="flex gap-5 [&_a]:inline-flex [&_a]:min-h-control [&_a]:items-center"><a className="hover:text-accent" href="#faq">FAQ</a><Link className="hover:text-accent" href="/auth/signin">Sign in</Link></div>
      </div>
    </footer>
  </div>;
}
