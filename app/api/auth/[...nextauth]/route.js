import authModule from 'next-auth';
import { authOptions } from '@/lib/auth';

const NextAuth = authModule.default ?? authModule;
const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
