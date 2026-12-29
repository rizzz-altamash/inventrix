import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import webpack from 'webpack';

const require = createRequire(import.meta.url);

test('shared controls in Chromium', async () => {
  const browser = process.env.INVENTRIX_BROWSER || [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium'
  ].find(path => existsSync(path));
  assert.ok(browser, 'Set INVENTRIX_BROWSER to a Chromium executable');
  const temp = mkdtempDisposableSync(join(tmpdir(), 'inventrix-ui-'));
  try {
    await new Promise((done, fail) => webpack({
      mode: 'development', devtool: false, entry: resolve('tests/browser/ui.jsx'),
      output: { path: temp.path, filename: 'ui.js' },
      resolve: { extensions: ['.js', '.jsx'] },
      module: { rules: [{ test: /\.jsx?$/, exclude: /node_modules/, loader: 'babel-loader', options: {
        presets: [[require.resolve('next/dist/compiled/babel/preset-react'), { runtime: 'automatic' }]]
      } }] }
    }, (error, stats) => {
      if (error || stats.hasErrors()) fail(error || Error(stats.toString('errors-only')));
      else done();
    }));
    const file = join(temp.path, 'index.html');
    writeFileSync(file, '<!doctype html><div id="root"></div><output>pending</output><script src="ui.js"></script>');
    const result = spawnSync(browser, [
      '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
      '--disable-sync', '--disable-extensions', '--disable-gpu', '--user-data-dir=' + join(temp.path, 'profile'),
      '--dump-dom', pathToFileURL(file).href
    ], { windowsHide: true, encoding: 'utf8', timeout: 45000 });
    assert.ifError(result.error);
    assert.equal(result.status, 0);
    assert.equal(result.stdout.match(/<output>(.*?)<\/output>/)?.[1], 'passed');
  } finally {
    temp.remove();
  }
});
