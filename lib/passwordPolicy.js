export const passwordGuidance = 'Use at least 12 characters including a letter and a number, up to 72 UTF-8 bytes.';

export function validNewPassword(value) {
  return typeof value === 'string' && Array.from(value).length >= 12 &&
    new TextEncoder().encode(value).length <= 72 && /\p{L}/u.test(value) && /\p{N}/u.test(value);
}
