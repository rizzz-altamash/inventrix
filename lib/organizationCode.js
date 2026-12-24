import { createHash, randomBytes } from 'node:crypto';

// Return the plaintext only when issuing or rotating a code.
export function generateJoinCode() {
  return randomBytes(16).toString('hex').match(/.{8}/g).join('-');
}

export function hashJoinCode(value) {
  if (typeof value !== 'string' || value.length > 64) return null;
  const code = value.trim().toLowerCase();
  if (!/^[a-f0-9]{8}(-[a-f0-9]{8}){3}$/.test(code)) return null;
  return createHash('sha256').update(code).digest('hex');
}
