import Link from 'next/link';

export default function Unauthorized() {
  return (
    <main className="grid min-h-screen place-content-center gap-4 bg-slate-50 p-6 text-center text-slate-900">
      <h1 className="text-2xl font-bold">Access restricted</h1>
      <p>Your current role does not include this page.</p>
      <Link href="/dashboard" className="font-semibold text-indigo-700">Return to dashboard</Link>
    </main>
  );
}
