import { useEffect } from 'react';
import { BookOpen, Bot, Boxes, ChartNoAxesCombined, FileSearch, PackageSearch, ShieldCheck, Truck } from 'lucide-react';

export function PromptIcon({ question }) {
  const Icon = /mean in Inventrix/.test(question) ? BookOpen : /delivery/.test(question) ? Truck : /summary/.test(question) ? ChartNoAxesCombined :
    /Delete/.test(question) ? ShieldCheck : /low stock/.test(question) ? Boxes :
    /stock/i.test(question) ? PackageSearch : FileSearch;
  return <span className="rounded-lg bg-indigo-50 p-2 text-indigo-700"><Icon size={17} aria-hidden /></span>;
}

export function Welcome({ files, demo, mode, admin, children }) {
  const description = files ? 'Summarize your PDFs, find terms or compare items with synced inventory.' :
    demo ? 'Explore selected agreements for ' + demo.ready.join(', ') + '.' :
    mode === 'gemini' ? 'Explore sample stock and supplier agreements using SKUs A, B or C.' :
    mode === 'inventory' ? 'Check saved stock by SKU or find items running low.' :
    'Check stock' + (admin ? ', review inventory totals' : '') +
      ' or attach a PDF to explore terms and compare items with your inventory.';
  return <section className="mira-welcome">
    <div className="mb-6 mt-3 text-center">
      <Bot size={54} strokeWidth={1.7} aria-hidden className="mx-auto text-indigo-600" />
      <h3 className="mt-4 text-[1.65rem] font-bold tracking-tight">Hey, I&apos;m <span className="text-indigo-600">MIRA.</span></h3>
      <p className="mt-1 font-medium">Your AI-powered inventory assistant.</p>
      <p className="mx-auto mt-2 max-w-sm text-sm leading-5 text-slate-600">{description}</p>
    </div>
    <h4 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Try a question</h4>
    {children}
    <p className="mt-4 text-center text-xs text-slate-500">Multi-source Inventory Retrieval Assistant</p>
  </section>;
}

// Some mobile keyboards shrink only the visual viewport.
export function usePanelViewport(dialog) {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const panel = dialog.current;
    function resize() {
      panel.style.setProperty('--mira-height', viewport.height + 'px');
      panel.style.setProperty('--mira-top', viewport.offsetTop + 'px');
    }
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, [dialog]);
}
