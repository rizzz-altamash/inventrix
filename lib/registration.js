import { mutationError } from './requestPolicy.js';
import { validNewPassword } from './passwordPolicy.js';
import { isDemoEmail } from './demoAccounts.js';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { z } from 'zod';
import User from '../models/User.js';
import { takeAttempt } from './authRateLimit.js';
import { issueToken, notify, resend, tokenDigest } from './emailVerification.js';
import { hashJoinCode } from './organizationCode.js';
import { findJoinableOrganization } from './organizationAccess.js';
import { notifyReviewers } from './team.js';
import { provision } from './organizationOnboarding.js';

const email = z.string().trim().toLowerCase().max(254).email();
const password = z.string().min(8).max(72).refine(value => Buffer.byteLength(value) <= 72);
const identity = { name: z.string().trim().min(2).max(100), email, password: password.refine(validNewPassword) };
const schemas = {
  register: z.discriminatedUnion('mode', [
    z.strictObject({ ...identity, mode: z.literal('create_organization'),
      organizationName: z.string().trim().min(2).max(120), businessEmail: email }),
    z.strictObject({ ...identity, mode: z.literal('join_organization'),
      joinCode: z.string().max(64), department: z.string().trim().max(100).optional() })
  ]),
  resend: z.strictObject({ email }),
  verify: z.strictObject({ token: z.string().regex(/^[0-9a-f]{64}$/), password, joinCode: z.string().max(64).optional() })
};

function reply(body, status = 200) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } });
}

const accepted = () => reply({ message: 'If eligible, check your inbox for a verification link.' }, 202);
const invalid = () => reply({ message: 'Invalid or expired verification. Check your password or request a new link.' }, 400);
const limited = () => reply({ message: 'Too many attempts. Try again later.' }, 429);

async function register(data) {
  const staff = data.mode === 'join_organization';
  const target = staff && await findJoinableOrganization(data.joinCode);
  if (staff && !target) {
    return reply({ message: 'Invalid or unavailable joining code.' }, 400);
  }
  const { token, fields } = issueToken();
  const intent = staff ? { organizationId: target._id, joinCodeHash: hashJoinCode(data.joinCode) } :
    { organizationName: data.organizationName, businessEmail: data.businessEmail };
  const account = {
    email: data.email, name: data.name, password: await bcrypt.hash(data.password, 12),
    department: data.department ?? '', organizationAccount: true, emailVerified: false,
    role: 'staff', permissions: [], onboarding: { mode: data.mode, ...intent, ...fields }
  };
  try {
    // Only replace an expired, unverified registration. Unique email protects existing users.
    await User.findOneAndUpdate({
      email: data.email, organizationAccount: true, emailVerified: false,
      isActive: true, 'onboarding.expiresAt': { $lte: new Date() }
    }, { $set: account }, { upsert: true, runValidators: true });
  } catch (error) {
    if (error.code === 11000) return accepted();
    throw error;
  }
  await notify(data.email, token);
  return accepted();
}

class InvalidRegistration extends Error {}

class FreshCodeRequired extends Error {}

async function verify({ token, password, joinCode }) {
  const filter = {
    organizationAccount: true, isActive: true, emailVerified: false,
    'onboarding.tokenHash': tokenDigest(token)
  };
  const candidate = await User.findOne({ ...filter, 'onboarding.expiresAt': { $gt: new Date() } })
    .select('password').lean();
  if (!candidate || !await bcrypt.compare(password, candidate.password)) return invalid();

  try {
    const result = await mongoose.connection.transaction(async session => {
      // Claim once and return the pre-update intent. A failed provisioning rolls this back.
      const user = await User.findOneAndUpdate({
        ...filter, _id: candidate._id, 'onboarding.expiresAt': { $gt: new Date() }
      }, {
        $set: { emailVerified: true, loginAttempts: 0 },
        $unset: { onboarding: 1, lockUntil: 1 }
      }, { session, new: false }).select('_id department +onboarding');
      if (!user) throw new InvalidRegistration();
      const created = await provision(user, session, joinCode);
      if (!created && user.onboarding.mode === 'join_organization') throw new FreshCodeRequired();
      if (!created) throw new InvalidRegistration();
      return created;
    });
    if (result.status === 'pending') {
      await notifyReviewers(result.reviewOrganization);
      return reply({ status: 'pending' });
    }
    return reply(result);
  } catch (error) {
    if (error instanceof FreshCodeRequired) return reply({ code: 'FRESH_CODE_REQUIRED' }, 400);
    if (error instanceof InvalidRegistration) return invalid();
    throw error;
  }
}

export async function handleRegistration(action, request, connect) {
  if (process.env.ORGANIZATION_ONBOARDING_ENABLED !== 'true') {
    return reply({ message: 'Registration is temporarily unavailable.' }, 503);
  }
  const status = mutationError(request);
  if (status) return reply({ message: 'Invalid request origin or format.' }, status);
  const parsed = schemas[action].safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ message: 'Invalid registration details.' }, 400);
  const data = parsed.data;
  if (isDemoEmail(data.email)) return accepted();
  try {
    await connect();
    const key = action === 'verify' ? data.token : data.email;
    if (!await takeAttempt(action, 'global', action === 'verify' ? 300 : 100) ||
        !await takeAttempt(action, key, action === 'verify' ? 10 : 5)) return limited();
    if (action === 'verify') return await verify(data);
    if (action === 'register') return await register(data);
    await resend(data.email);
    return accepted();
  } catch {
    console.error('Onboarding operation failed', action);
    return reply({ message: 'Unable to process the request. Try again later.' }, 503);
  }
}
