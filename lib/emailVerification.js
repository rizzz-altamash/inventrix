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
  let timer;
  try {
    const result = await Promise.race([
      sendVerificationEmail(email, token),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error()), 12_000); })
    ]);
    if (!result?.accepted?.length) throw new Error();
    return true;
  } catch {
    console.error('Verification email delivery failed');
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function resend(email) {
  const { token, fields } = issueToken();
  const eligible = { email, organizationAccount: true, isActive: true, emailVerified: false };
  // Reserve a send attempt. Another attempt can replace this marker after cooldown.
  // The active link remains usable while the mail server responds.
  const reserved = await User.updateOne({
    ...eligible, 'onboarding.sentAt': { $lte: new Date(Date.now() - cooldown) }
  }, { $set: { 'onboarding.resendHash': fields.tokenHash, 'onboarding.sentAt': fields.sentAt } });
  if (reserved.modifiedCount !== 1) return;
  const accepted = await notify(email, token);
  // A verified, replaced or superseded registration must never be revived.
  await User.updateOne({ ...eligible, 'onboarding.resendHash': fields.tokenHash }, {
    ...(accepted && { $set: {
      'onboarding.tokenHash': fields.tokenHash, 'onboarding.expiresAt': fields.expiresAt
    } }),
    $unset: { 'onboarding.resendHash': 1 }
  });
}
