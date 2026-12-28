import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempDisposableSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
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
  let gate, result;
  const server = createServer((req, res) => {
    if (req.url === '/') {
      res.setHeader('Content-Type', 'text/html');
      res.end(`<script type="importmap">{"imports":{"dexie":"/node_modules/dexie/dist/dexie.mjs"}}</script>
        <img src="/gate"><script type="module">
        try { await import('/tests/browser/scenarios.mjs'); await fetch('/result',{method:'POST',body:'passed'}); }
        catch(e) { await fetch('/result',{method:'POST',body:e.message+' '+e.stack}); }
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
  const child = spawn(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-sync', '--disable-extensions', '--disable-gpu',
    '--user-data-dir=' + profile.path, '--dump-dom', 'http://127.0.0.1:' + server.address().port],
  { windowsHide: true, stdio: 'ignore' });
  const timeout = setTimeout(() => child.kill(), 60000);
  try {
    await once(child, 'close');
    assert.equal(result, 'passed', result || 'No browser result');
  } finally {
    clearTimeout(timeout);
    server.closeAllConnections();
    server.close();
    profile.remove();
  }
});
