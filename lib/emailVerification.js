import { createHash, randomBytes } from 'node:crypto';
import User from '../models/User.js';
import { sendVerificationEmail } from './mailer.js';

export const cooldown = 60_000;
export const tokenDigest = token => createHash('sha256').update(token).digest('hex');

export function issueToken() {
  const token = randomBytes(32).toString('hex');
  return {
    token,
    fields: {
      tokenHash: tokenDigest(token),
      expiresAt: new Date(Date.now() + 30 * 60_000),
      sentAt: new Date()
    }
  };
}

export async function notify(email, token) {
  try {
    await sendVerificationEmail(email, token);
  } catch {
    // Keep the registration recoverable through resend. Do not expose SMTP details.
    console.error('Verification email delivery failed');
  }
}

export async function resend(email) {
  const { token, fields } = issueToken();
  const changed = await User.updateOne({
    email, organizationAccount: true, isActive: true, emailVerified: false,
    'onboarding.sentAt': { $lte: new Date(Date.now() - cooldown) }
  }, { $set: {
    'onboarding.tokenHash': fields.tokenHash,
    'onboarding.expiresAt': fields.expiresAt,
    'onboarding.sentAt': fields.sentAt
  } });
  if (changed.modifiedCount === 1) await notify(email, token);
}
