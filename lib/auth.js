import { encode, decode } from 'next-auth/jwt';
import CredentialsProvider from 'next-auth/providers/credentials';
import { MongoDBAdapter } from '@next-auth/mongodb-adapter';
import { MongoClient } from 'mongodb';
import bcrypt from 'bcryptjs';
import { isDemoEmail } from './demoAccounts.js';
import dbConnect from './mongodb';
import User from '../models/User';
import { startSelection, membershipSession } from './membershipSession';

const client = new MongoClient(process.env.MONGODB_URI);
const clientPromise = client.connect();

// Retire cookies issued when client updates could overwrite the token subject.
const sessionSalt = 'inventrix-session-v2';

export const authOptions = {
  jwt: {
    encode: options => encode({ ...options, salt: sessionSalt }),
    decode: options => decode({ ...options, salt: sessionSalt }),
  },
  logger: {
    error(code) { console.error('Authentication error', code); },
  },
  adapter: MongoDBAdapter(clientPromise),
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

        if (!user || (isDemoEmail(user.email) && (!user.organizationAccount || !user.demoOrganizationId))) {
          throw new Error('Invalid email or password');
        }

        // Check if account is locked
        if (user.lockUntil && user.lockUntil > Date.now()) {
          throw new Error('Account is temporarily locked. Please try again later');
        }

        const isPasswordValid = await bcrypt.compare(credentials.password, user.password);

        if (!isPasswordValid) {
          // Increment login attempts
          user.loginAttempts = (user.loginAttempts || 0) + 1;

          // Lock account after 5 failed attempts
          if (user.loginAttempts >= 5) {
            user.lockUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
          }

          await user.save();
          throw new Error('Invalid email or password');
        }

        // Reset login attempts on successful login
        user.loginAttempts = 0;
        user.lockUntil = undefined;
        user.lastLogin = new Date();
        await user.save();

        const selectionId = user.organizationAccount ? await startSelection(user) : undefined;
        return { id: user._id.toString(), name: user.name, email: user.email, selectionId };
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
      return { sub: user ? user.id : token.sub, ...(selectionId && { selectionId }) };
    },
    async session({ session, token }) {
      if (typeof token.sub !== 'string' || !/^[a-f0-9]{24}$/i.test(token.sub)) return null;

      await dbConnect();
      const account = await User.findOne({ _id: token.sub, isActive: true })
        .select('name email role permissions avatar department preferences organizationAccount emailVerified demoOrganizationId')
        .lean();
      if (!account) return null;
      if (account.organizationAccount) {
        const member = await membershipSession(account, token.selectionId);
        return member ? { expires: session.expires, user: member } : null;
      }
      if (token.selectionId || !['admin', 'staff'].includes(account.role)) return null;

      return {
        expires: session.expires,
        user: {
          id: account._id.toString(),
          name: account.name,
          email: account.email,
          role: account.role,
          permissions: account.permissions ?? [],
          avatar: account.avatar,
          department: account.department,
          preferences: account.preferences
        }
      };
    }
  },
  pages: {
    signIn: '/auth/signin',
    signUp: '/auth/signup'
  }
};
