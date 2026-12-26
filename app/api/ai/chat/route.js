import { getServerSession } from 'next-auth/next';
import { takeAttempt } from '@/lib/authRateLimit';
import { handleChat } from '@/lib/aiGateway';

export const runtime = 'nodejs';

export function POST(request) {
  return handleChat(request, {
    mode: process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE || 'demo',
    enabled: process.env.NEXT_PUBLIC_INVENTRIX_AI_DEMO === '1' ||
      ['gemini', 'inventory'].includes(process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE),
    production: process.env.NODE_ENV === 'production',
    session: async () => getServerSession((await import('@/lib/auth')).authOptions),
    limit: id => takeAttempt('ai-demo', id, 30, 60_000),
    send: fetch,
    origin: process.env.NEXTAUTH_URL,
    service: process.env.INVENTRIX_AI_URL,
    signingKey: process.env.INVENTRIX_AI_PRIVATE_KEY
  });
}
