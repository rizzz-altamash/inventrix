// Generate a new pair without modifying an existing environment or printing secrets.
import { generateKeyPairSync } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const target = resolve(import.meta.dirname, '../.inventrix-keys');
mkdirSync(target, { mode: 0o700 });
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
for (const [file, name, key, type] of [
  ['web.env', 'INVENTRIX_AI_PRIVATE_KEY', privateKey, 'pkcs8'],
  ['worker.env', 'INVENTRIX_AI_PUBLIC_KEY', publicKey, 'spki']
]) {
  const pem = key.export({ type, format: 'pem' }).trim().replaceAll('\n', '\\n');
  writeFileSync(resolve(target, file), name + '=' + pem + '\n', { flag: 'wx', mode: 0o600 });
}
console.log('Created .inventrix-keys/web.env and worker.env. Keep these files private.');
