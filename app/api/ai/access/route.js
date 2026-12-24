import { getServerSession } from 'next-auth/next';
import { takeAttempt } from '@/lib/authRateLimit';
import { handleAccess } from '@/lib/aiGateway';

export const runtime = 'nodejs';

export function POST(request) {
  return handleAccess(request, {
    // Avoid initializing the database adapter while the gateway is disabled.
    session: async () => getServerSession((await import('@/lib/auth')).authOptions),
    limit: id => takeAttempt('ai-access', id, 30, 60_000),
    send: fetch,
    origin: process.env.NEXTAUTH_URL,
    service: process.env.INVENTRIX_AI_URL,
    signingKey: process.env.INVENTRIX_AI_PRIVATE_KEY,
    production: process.env.NODE_ENV === 'production'
  });
}
