import bcrypt from 'bcryptjs';
import { z } from 'zod';
import User from '../models/User.js';
import { isDemoEmail } from './demoAccounts.js';
import { issueToken, tokenDigest } from './emailVerification.js';
import { takeAttempt } from './authRateLimit.js';
import { sendResetEmail } from './mailer.js';

const forgot = z.strictObject({ email: z.string().trim().toLowerCase().max(254).email() });
const reset = z.strictObject({
  token: z.string().regex(/^[a-f0-9]{64}$/),
  password: z.string().min(12).max(72).refine(p => Buffer.byteLength(p) <= 72 &&
    /\p{L}/u.test(p) && /\p{N}/u.test(p)),
  confirm: z.string().max(72)
}).refine(data => data.password === data.confirm);

const eligible = { organizationAccount: true, isActive: true, emailVerified: true, demoOrganizationId: null };
const reply = status => Response.json({ accepted: status === 202 || status === 200 }, { status, headers: { 'Cache-Control': 'private, no-store' } });

async function requestLink(email) {
  if (isDemoEmail(email)) return;
  const { token, fields } = issueToken();
  const account = await User.findOneAndUpdate({ ...eligible, email }, {
    $set: { passwordResetToken: fields.tokenHash, passwordResetExpires: fields.expiresAt }
  }).select('_id').lean();
  if (!account) return;
  try {
    await sendResetEmail(email, token);
  } catch {
    console.error('Password recovery delivery failed');
  }
}

async function changePassword(data) {
  const filter = { ...eligible, passwordResetToken: tokenDigest(data.token) };
  const candidate = await User.findOne({ ...filter, passwordResetExpires: { $gt: new Date() } })
    .select('email').lean();
  if (!candidate || isDemoEmail(candidate.email)) return false;
  const password = await bcrypt.hash(data.password, 12);
  // Single-document claim invalidates every previous login, even a concurrent
  // sign-in that checked the old hash before this update.
  const result = await User.updateOne({
    ...filter, _id: candidate._id, email: candidate.email, passwordResetExpires: { $gt: new Date() }
  }, {
    $set: { password, loginAttempts: 0 }, $inc: { credentialVersion: 1 },
    $unset: { passwordResetToken: 1, passwordResetExpires: 1, lockUntil: 1 }
  });
  return result.modifiedCount === 1;
}

export async function recover(action, request, connect) {
  try {
    if (process.env.ORGANIZATION_ONBOARDING_ENABLED !== 'true') return reply(503);
    if (request.headers.get('origin') !== new URL(process.env.NEXTAUTH_URL).origin) return reply(403);
    if (new URL(request.url).search || request.headers.get('content-type')?.split(';')[0] !== 'application/json')
      return reply(400);
    const issue = action === 'forgot';
    const parsed = (issue ? forgot : reset).safeParse(await request.json().catch(() => null));
    if (!parsed.success) return reply(400);
    await connect();
    const key = issue ? parsed.data.email : parsed.data.token;
    if (!await takeAttempt(action, 'global', issue ? 100 : 300) ||
        !await takeAttempt(action, key, issue ? 5 : 10)) return reply(429);
    if (!issue) return reply(await changePassword(parsed.data) ? 200 : 400);
    await requestLink(key);
    return reply(202);
  } catch {
    console.error('Password recovery unavailable');
    return reply(503);
  }
}
