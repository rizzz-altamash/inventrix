export default function LoadError({ retry, label = 'inventory' }) {
  return (
    <section className="mx-auto my-12 max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center">
      <h2 role="alert" className="font-semibold text-slate-900">Could not load {label}</h2>
      <p className="my-3 text-sm text-slate-600">Check your connection and access, then try again.</p>
      <button onClick={() => retry()} className="rounded-lg bg-indigo-700 px-4 py-2 text-white">Retry</button>
    </section>
  );
}
