import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempDisposableSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import webpack from 'webpack';
import { join, resolve } from 'node:path';
import { once } from 'node:events';

test('real Chromium IndexedDB offline workflow', { timeout: 80000 }, async () => {
  const browser = process.env.INVENTRIX_BROWSER || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/usr/bin/chromium', '/usr/bin/google-chrome'
  ].find(path => existsSync(path));
  assert.ok(browser, 'Set INVENTRIX_BROWSER to a Chromium executable');
  const files = new Map(['lib/db.js', 'lib/stockRules.js', 'lib/workspace.js', 'lib/offlineSession.js',
    'node_modules/dexie/dist/dexie.mjs', 'tests/browser/scenarios.mjs'].map(file => [
    '/' + file, readFileSync(new URL('../../' + file, import.meta.url))
  ]));
  const profile = mkdtempDisposableSync(join(tmpdir(), 'inventrix-chrome-'));
  const bundle = mkdtempDisposableSync(join(tmpdir(), 'inventrix-sync-'));
  try {
    await new Promise((done, fail) => webpack({
      mode: 'development', devtool: false, entry: resolve('tests/browser/sync-hook.js'),
      output: { path: bundle.path, filename: 'sync.js' },
      plugins: [new webpack.DefinePlugin({ 'process.env.NEXT_PUBLIC_INVENTORY_REFRESH_SECONDS': '300' })],
      resolve: { alias: { 'next-auth/react$': resolve('tests/browser/sync-session.js'), '@': resolve('.') } }
    }, (error, stats) => error || stats.hasErrors() ? fail(error || Error(stats.toString('errors-only'))) : done()));
    files.set('/sync.js', readFileSync(join(bundle.path, 'sync.js')));
  } finally { bundle.remove(); }
  let gate, result;
  const server = createServer((req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<script type="importmap">{"imports":{"dexie":"/node_modules/dexie/dist/dexie.mjs"}}</script>
        <img src="/gate"><script type="module">
        try { await import('/tests/browser/scenarios.mjs'); await fetch('/result',{method:'POST',body:'passed'}); }
        catch(e) { await fetch('/result',{method:'POST',body:e.message+' '+e.stack}); }
        </script>`);
    } else if (req.url === '/restart') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<script type="importmap">{"imports":{"dexie":"/node_modules/dexie/dist/dexie.mjs"}}</script>
        <img src="/gate"><script type="module">
          import { openInventory } from '/lib/db.js';
          import { readTab, rememberTab } from '/lib/offlineSession.js';
          try {
            if (readTab()) throw Error('Unexpected unlock after a fresh launch');
            const user = { id: '8'.repeat(24), organizationAccount: true, organizationId: 'a'.repeat(24), role: 'admin' };
            // Stand in for the authorized key endpoint after a new login.
            rememberTab({ user, expires: new Date(Date.now() + 60000).toISOString() },
              { cache: btoa('c'.repeat(32)), queue: btoa('q'.repeat(32)) });
            const store = await openInventory(user, readTab(user).keys);
            const state = await store.read();
            if (state.pending !== 1 || state.products[1].currentStock !== 8 ||
                !state.products[0].stockUncertain || state.products[0].currentStock !== null)
              throw Error('Restart lost the queue or stock uncertainty');
            store.close();
            await fetch('/result', {method:'POST', body:'passed'});
          } catch(e) { await fetch('/result',{method:'POST',body:e.message+' '+e.stack}); }
        </script>`);
    } else if (req.url === '/peer') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<script type="importmap">{"imports":{"dexie":"/node_modules/dexie/dist/dexie.mjs"}}</script>
        <script type="module">
          import { openInventory } from '/lib/db.js';
          import { readTab, rememberTab } from '/lib/offlineSession.js';
          const { session, keys } = opener.peerFixture;
          if (!sessionStorage.getItem('opened')) {
            sessionStorage.setItem('opened', '1');
            rememberTab(session, keys);
          }
          Object.defineProperty(navigator, 'onLine', { value: false });
          const tab = readTab();
          const store = await openInventory(tab.user, tab.keys);
          window.peerStore = store;
          window.addEventListener('storage', event => {
            if (event.key === 'inventrix.epoch' && !readTab()) opener.peerEvent('locked');
          });
          opener.peerEvent((await store.read()).pending);
        </script>`);
    } else if (files.has(req.url)) {
      res.setHeader('Content-Type', 'text/javascript');
      res.end(files.get(req.url));
    } else if (req.url === '/gate') {
      gate = res;
      if (result) gate.end();
    } else if (req.url === '/result' && req.method === 'POST') {
      result = '';
      req.on('data', chunk => { result += chunk; });
      req.on('end', () => { res.end(); gate?.end(); });
    } else { res.writeHead(404).end(); }
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  async function launch(path) {
    gate = result = undefined;
    const child = spawn(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-popup-blocking', '--disable-background-timer-throttling', '--disable-background-networking', '--disable-sync', '--disable-extensions', '--disable-gpu',
    '--user-data-dir=' + profile.path, '--dump-dom', 'http://127.0.0.1:' + server.address().port + path],
  { windowsHide: true, stdio: 'ignore' });
    const timeout = setTimeout(() => child.kill(), 60000);
    try {
      await once(child, 'close');
      assert.equal(result, 'passed', result || 'No browser result');
    } finally { clearTimeout(timeout); }
  }
  try {
    await launch('/');
    await launch('/restart');
  } finally {
    server.closeAllConnections();
    server.close();
    profile.remove();
  }
});
