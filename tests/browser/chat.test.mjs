import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempDisposableSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { createRequire } from 'node:module';
import webpack from 'webpack';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
import { handleChat } from '../../lib/aiGateway.js';
import { workspaceKey } from '../../lib/workspace.js';
import User from '../../models/User.js';
import Membership from '../../models/Membership.js';
import Organization from '../../models/Organization.js';

const require = createRequire(import.meta.url);

const mode = 'gemini';
test('assistant panel through signed ' + mode + ' gateway and local FastAPI', { timeout: 180000 }, async t => {
  const browser = process.env.INVENTRIX_BROWSER || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium'
  ].find(path => existsSync(path));
  assert.ok(browser);
  const temp = mkdtempDisposableSync(join(tmpdir(), 'inventrix-chat-'));
  const user = {
    id: '1'.repeat(24), organizationId: '2'.repeat(24), membershipId: '3'.repeat(24),
    selectionId: 'fixture', organizationAccount: true, role: 'admin', permissions: []
  };
  t.mock.method(User.collection, 'findOne', async () => user);
  t.mock.method(Membership.collection, 'findOne', async () => ({
    _id: user.membershipId, role: 'admin', permissions: []
  }));
  t.mock.method(Organization.collection, 'findOne', async () => ({}));
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const python = spawn(resolve('ai-backend/.venv', process.platform === 'win32' ?
    'Scripts/python.exe' : 'bin/python'), ['-m', 'tests.chat_server'], {
    cwd: resolve('ai-backend'), windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'],
    env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT, INVENTRIX_AI_ENVIRONMENT: 'test',
      INVENTRIX_AI_CHAT_MODE: mode, INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }) }
  });
  const closed = once(python, 'close');
  t.after(async () => {
    python.stdin.end();
    await closed;
    temp.remove();
  });
  const lines = createInterface({ input: python.stderr });
  const endpoint = new Promise((done, fail) => {
    lines.on('line', line => {
      const url = line.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
      if (url) done(url);
      if (/startup failed/i.test(line)) fail(Error('Startup failed'));
    });
    lines.on('close', () => fail(Error('FastAPI stopped')));
  });
  const bundle = new Promise((done, fail) => webpack({
    mode: 'development', devtool: false, entry: resolve('tests/browser/chat.jsx'),
    output: { path: temp.path, filename: 'app.js' },
    plugins: [new webpack.DefinePlugin({ 'process.env.NEXT_PUBLIC_INVENTRIX_AI_MODE': JSON.stringify(mode) })],
    resolve: { extensions: ['.js', '.jsx'], alias: {
      'next-auth/react$': resolve('tests/browser/chat-session.js'),
      '@/hooks/useWorkspaceFetch$': resolve('tests/browser/chat-session.js'),
      '@/context/InventoryContext$': resolve('tests/browser/chat-session.js'),
      '@/lib/workspace$': resolve('lib/workspace.js')
    } },
    module: { rules: [{ test: /\.jsx$/, loader: 'babel-loader', options: {
      presets: [[require.resolve('next/dist/compiled/babel/preset-react'), { runtime: 'automatic' }]]
    } }] }
  }, (error, stats) => {
    if (error || stats.hasErrors()) fail(error || Error(stats.toString('errors-only')));
    else done();
  }));
  const css = postcss([tailwind()]).process(
    '@import "tailwindcss" source(none); @import "../../app/styles/tokens.css"; @import "../../components/assistant/mira.css"; @source "../../components/assistant";',
    { from: resolve('tests/browser/chat.css') });
  const [service, styles] = await Promise.all([endpoint, css, bundle]);
  let result, gate, origin;
  const config = { mode, enabled: true, production: false, service, session: async () => ({ user }),
    signingKey: privateKey.export({ type: 'pkcs8', format: 'pem' }), limit: async () => true, send: fetch };
  const server = createServer(async (req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<style>' + styles.css + '</style><div id="app"></div><img src="/gate"><script>window.fixture=' +
        JSON.stringify(workspaceKey(user)) + ';window.chatMode=' + JSON.stringify(mode) +
        '</script><script src="/app.js"></script>');
    } else if (req.url === '/app.js') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end(readFileSync(join(temp.path, 'app.js')));
    } else if (req.url === '/gate') {
      gate = res;
      if (result) gate.end();
    } else if (req.url === '/result') {
      result = '';
      for await (const chunk of req) result += chunk;
      res.end();
      gate?.end();
    } else if (req.url === '/api/ai/chat' && req.method === 'POST') {
      let body = '';
      for await (const chunk of req) body += chunk;
      const reply = await handleChat(new Request(origin + req.url, {
        headers: req.headers, body, method: 'POST'
      }), { ...config, origin });
      res.writeHead(reply.status, Object.fromEntries(reply.headers)).end(await reply.text());
    } else res.writeHead(404).end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  origin = 'http://127.0.0.1:' + server.address().port;
  const child = spawn(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-sync', '--disable-extensions', '--disable-gpu',
    '--user-data-dir=' + join(temp.path, 'profile'), '--dump-dom', origin],
  { windowsHide: true, stdio: 'ignore' });
  const timeout = setTimeout(() => child.kill(), 100000);
  try {
    await once(child, 'close');
    assert.equal(result, 'passed', result || 'No browser result');
  } finally {
    clearTimeout(timeout);
    server.closeAllConnections();
    server.close();
  }
});
