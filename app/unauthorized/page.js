import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';
import Brand from '@/components/Brand';
import { Card } from '@/components/ui/Surface';

export default function Unauthorized() {
  return <main className="grid min-h-dvh place-items-center bg-canvas p-4">
    <Card className="w-full max-w-md space-y-4 text-center">
      <Brand />
      <LockKeyhole size={28} aria-hidden className="mx-auto text-warning" />
      <h1 className="text-page font-semibold text-heading">Access restricted</h1>
      <p className="text-sm text-secondary">Your current role does not include this page. Contact your organization administrator if you need access.</p>
      <Link href="/dashboard" className="ui-focus inline-flex min-h-control items-center rounded-control bg-brand px-4 text-sm font-medium text-on-brand hover:bg-brand-hover">Return to dashboard</Link>
    </Card>
  </main>;
}
