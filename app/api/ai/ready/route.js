import { getServerSession } from 'next-auth/next';
import { takeAttempt } from '@/lib/authRateLimit';
import { handleReady } from '@/lib/aiGateway';

export const runtime = 'nodejs';
export const maxDuration = 10;

export function POST(request) {
  const mode = process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE;
  return handleReady(request, {
    mode,
    enabled: mode === 'workspace' ? process.env.INVENTRIX_AI_ENABLED === 'true' :
      ['gemini', 'inventory'].includes(mode),
    production: process.env.NODE_ENV === 'production',
    session: async () => getServerSession((await import('@/lib/auth')).authOptions),
    limit: id => takeAttempt('ai-ready', id, 60, 60_000),
    send: fetch,
    origin: process.env.NEXTAUTH_URL,
    service: process.env.INVENTRIX_AI_URL,
    signingKey: process.env.INVENTRIX_AI_PRIVATE_KEY
  });
}
