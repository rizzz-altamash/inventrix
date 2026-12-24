import { createHash, createHmac, randomBytes } from 'node:crypto';

// A separate random seed supports future rotation without storing a readable code.
export function deriveJoinCode(organizationId, seed) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || !seed) throw new Error('Joining code configuration unavailable');
  return createHmac('sha256', secret)
    .update(`inventrix:join:v1:${organizationId}:${seed}`)
    .digest('hex').slice(0, 32).match(/.{8}/g).join('-');
}

export function generateJoinCode() {
  return randomBytes(16).toString('hex').match(/.{8}/g).join('-');
}

export function hashJoinCode(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const code = value.trim().toLowerCase();
  if (!/^[a-f0-9]{8}(-[a-f0-9]{8}){3}$/.test(code)) return null;
  return createHash('sha256').update(code).digest('hex');
}
