// Keep provider credentials in the worker and the ephemeral signing key in Next.js.
import { generateKeyPairSync } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function startWorker(mode, environment) {
  if (!['gemini', 'inventory'].includes(mode)) throw Error('Unknown chat mode');
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const windows = process.platform === 'win32';
  const runtime = Object.fromEntries(Object.entries(environment).filter(([key]) =>
    /^(path|systemroot|windir|temp|tmp|userprofile|home|localappdata|appdata|comspec|pathext)$/i.test(key)));
  const credentials = mode === 'gemini' ? ['GEMINI_API_KEY', 'QDRANT_READ_API_KEY', 'QDRANT_URL']
    : ['MONGODB_READONLY_URI'];
  for (const name of credentials) {
    if (!environment[name]) throw Error('Missing ' + name);
    runtime[name] = environment[name];
  }
  const python = resolve('ai-backend/.venv', windows ? 'Scripts/python.exe' : 'bin/python');
  const backend = spawn(python, ['-m', 'uvicorn', 'app.chat:create_chat', '--factory',
    '--host', '127.0.0.1', '--port', '0', '--no-access-log', '--no-use-colors'], {
    cwd: resolve('ai-backend'), windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'],
    env: { ...runtime, INVENTRIX_AI_ENVIRONMENT: 'development', INVENTRIX_AI_CHAT_MODE: mode,
      INVENTRIX_AI_DOCS_ENABLED: 'false',
      INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }) }
  });
  const ready = new Promise((done, fail) => {
    const timer = setTimeout(() => fail(Error('AI startup timed out.')), 90000);
    const lines = createInterface({ input: backend.stderr });
    backend.once('error', () => {
      clearTimeout(timer);
      fail(Error('Check the Python virtual environment.'));
    });
    backend.once('exit', () => {
      clearTimeout(timer);
      fail(Error('AI worker stopped. Check credentials, connectivity and service setup.'));
    });
    lines.on('line', line => {
      const endpoint = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (!endpoint) return;
      clearTimeout(timer);
      const env = Object.fromEntries(Object.entries(environment).filter(([key]) =>
        !/^(GEMINI_|GOOGLE_API_KEY|QDRANT_|MONGODB_READONLY_URI|INVENTRIX_AI_)/i.test(key)));
      done({ ...env, NEXT_PUBLIC_INVENTRIX_AI_MODE: mode, INVENTRIX_AI_URL: endpoint,
        INVENTRIX_AI_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
    });
  });
  return { backend, ready };
}

async function launch(mode) {
  const { backend, ready } = startWorker(mode, process.env);
  let web, stopping = false;
  function stop(code) {
    if (stopping) return;
    stopping = true;
    process.exitCode = code;
    if (web && web.exitCode === null) web.kill();
    if (backend.exitCode === null) backend.kill();
  }
  process.on('SIGINT', () => stop(0));
  process.on('SIGTERM', () => stop(0));
  try {
    const env = await ready;
    if (stopping) return;
    backend.once('exit', () => stop(1));
    console.log('AI worker ready. Mode ' + mode + '. Starting Next.js on loopback.');
    web = spawn(process.execPath, [resolve('node_modules/next/dist/bin/next'), 'dev', '--turbopack',
      '--hostname', '127.0.0.1', '--port', '3000'], { stdio: 'inherit', windowsHide: true, env });
    web.once('error', () => stop(1));
    web.once('exit', code => stop(code ?? 1));
  } catch (error) {
    console.error(error.message);
    stop(1);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await launch(process.argv[2]);
