import { getServerSession } from 'next-auth/next';
import { takeAttempt } from '@/lib/authRateLimit';
import { handleChat } from '@/lib/aiGateway';

export const runtime = 'nodejs';
export const maxDuration = 60;

export function POST(request) {
  const mode = process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE;
  return handleChat(request, {
    mode,
    enabled: mode === 'workspace' ? process.env.INVENTRIX_AI_ENABLED === 'true' :
      ['gemini', 'inventory'].includes(mode),
    production: process.env.NODE_ENV === 'production',
    session: async () => getServerSession((await import('@/lib/auth')).authOptions),
    limit: async (id, input, publicDemo) =>
      await takeAttempt('ai-chat', id, 30, 60_000) &&
      (!input.pdf || await takeAttempt('pdf-uploads', id, 6, 600_000)) &&
      (!publicDemo || !input.question || await takeAttempt('demo-questions', id, 4, 60_000)),
    send: fetch,
    origin: process.env.NEXTAUTH_URL,
    service: process.env.INVENTRIX_AI_URL,
    signingKey: process.env.INVENTRIX_AI_PRIVATE_KEY
  });
}
