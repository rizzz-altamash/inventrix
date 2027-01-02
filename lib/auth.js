import { recordLogin } from './loginAttempts.js';
import { encode, decode } from 'next-auth/jwt';
import credentialsModule from 'next-auth/providers/credentials';
import { MongoDBAdapter } from '@next-auth/mongodb-adapter';
import { MongoClient } from 'mongodb';
import { checkedMongoUri } from './mongoPolicy.js';
import bcrypt from 'bcryptjs';
import { isDemoEmail } from './demoAccounts.js';
import dbConnect from './mongodb';
import User from '../models/User';
import { startSelection, membershipSession } from './membershipSession';

const CredentialsProvider = credentialsModule.default ?? credentialsModule;

// Adapter 1.1.3 eagerly awaits its argument. Defer the factory itself and share
// initialization across concurrent calls. A failed connect can be retried.
let adapterPromise;
async function adapter() {
  adapterPromise ??= new MongoClient(checkedMongoUri(process.env.MONGODB_URI)).connect()
    .then(client => MongoDBAdapter(Promise.resolve(client)))
    .catch(error => {
      adapterPromise = undefined;
      throw error;
    });
  return adapterPromise;
}

const methods = [
  'createUser', 'getUser', 'getUserByEmail', 'getUserByAccount', 'updateUser', 'deleteUser',
  'linkAccount', 'unlinkAccount', 'getSessionAndUser', 'createSession', 'updateSession',
  'deleteSession', 'createVerificationToken', 'useVerificationToken'
];
const lazyAdapter = Object.fromEntries(methods.map(method => [
  method, async (...args) => (await adapter())[method](...args)
]));

// Retire cookies issued when client updates could overwrite the token subject.
const sessionSalt = 'inventrix-session-v2';

export const authOptions = {
  jwt: {
    encode: options => {
      const deadline = options.token?.deadline;
      const maxAge = deadline ? Math.floor(deadline / 1000) - Math.floor(Date.now() / 1000) : options.maxAge;
      return encode({ ...options, ...(deadline && { maxAge }), salt: sessionSalt });
    },
    decode: options => decode({ ...options, salt: sessionSalt }),
  },
  logger: {
    error(code) { console.error('Authentication error', code); },
  },
  adapter: lazyAdapter,
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (typeof credentials?.email !== 'string' || typeof credentials?.password !== 'string' ||
            !credentials.email.trim() || !credentials.password) {
          throw new Error('Email and password are required');
        }

        await dbConnect();

        const user = await User.findOne({
          email: credentials.email.trim().toLowerCase(),
          isActive: true
        });

        if (!user?.organizationAccount || (isDemoEmail(user.email) && !user.demoOrganizationId)) {
          throw new Error('Invalid email or password');
        }

        // Check if account is locked
        if (user.lockUntil && user.lockUntil > Date.now()) {
          throw new Error('Account is temporarily locked. Please try again later');
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        const recorded = await recordLogin(User, user, isPasswordValid);
        if (!recorded || !isPasswordValid) throw new Error('Invalid email or password');

        const deadline = Date.now() + 86400000;
        const selectionId = await startSelection(user, deadline);
        return { id: user._id.toString(), name: user.name, email: user.email, selectionId, deadline };
      }
    })
  ],
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60
  },
  callbacks: {
    async jwt({ token, user }) {
      // Only the credentials provider sets identity. Ignore client update payloads.
      const selectionId = user ? user.selectionId : token.selectionId;
      const deadline = user ? user.deadline : token.deadline;
      return { sub: user ? user.id : token.sub, ...(selectionId && { selectionId }), ...(deadline && { deadline }) };
    },
    async session({ token }) {
      if (typeof token.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(token.sub)) return null;

      await dbConnect();
      const account = await User.findOne({ _id: token.sub, isActive: true })
        .select('name email avatar credentialVersion organizationAccount emailVerified demoOrganizationId')
        .lean();
      if (!account?.organizationAccount) return null;
      const member = await membershipSession(account, token.selectionId);
      if (!member) return null;
      // App Router getServerSession strips top-level expires. Keep the server
      // deadline on the member as well for downstream AI grants.
      return Date.parse(member.expires) > Date.now() ? { expires: member.expires, user: member } : null;
    }
  },
  pages: {
    signIn: '/auth/signin',
    signUp: '/auth/signup'
  }
};
