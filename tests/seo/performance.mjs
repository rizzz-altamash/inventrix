import next from 'next';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve, join } from 'node:path';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { MongoClient } from 'mongodb';

// Use a dedicated process and local fixtures for public rendering.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/fixture';
mock.method(MongoClient.prototype, 'connect', async function () { return this; });
const dir = resolve(process.argv[2]);
const require = createRequire(import.meta.url);
const vitals = readFileSync(require.resolve('next/dist/compiled/web-vitals'), 'utf8');
const app = next({ dir, dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  if (req.url.startsWith('/api/')) {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    return res.end('{}');
  }
  return handle(req, res);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const base = 'http://127.0.0.1:' + server.address().port;
const results = [];
const profile = mkdtempSync(join(dir, 'profile-'));
const chrome = spawn(process.env.INVENTRIX_BROWSER || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--disable-background-networking', '--remote-debugging-port=0',
    '--user-data-dir=' + profile, '--no-first-run', 'about:blank'], { windowsHide: true });
const timeout = setTimeout(() => { chrome.kill(); process.exit(1); }, 150000);
try {
  const port = await new Promise(done => chrome.stderr.on('data', data => {
    const match = data.toString().match(/127.0.0.1:(\d+)/);
    if (match) done(match[1]);
  }));
  const tab = (await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()).find(t => t.type === 'page');
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await once(ws, 'open');
  const pending = new Map();
  const errors = [];
  let id = 0;
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.text);
    if (message.id) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  };
  async function send(method, params = {}) {
    const message = await new Promise(done => {
      pending.set(++id, done);
      ws.send(JSON.stringify({ method, params, id }));
    });
    if (message.error) throw Error(message.error.message);
    return message.result;
  }
  async function js(expression) {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception.description);
    return reply.result.value;
  }
  for (const domain of ['Runtime', 'Page', 'Network', 'Performance']) await send(domain + '.enable');
  await send('Network.setCacheDisabled', { cacheDisabled: true });
  await send('Network.setBypassServiceWorker', { bypass: true });
  const source = `(() => {
    const m = window.lab = {long: [], cls: 0};
    // Next ships web-vitals as a CommonJS bundle.
    const module = {}, __dirname = '';
    ${vitals}
    for (const name of ['TTFB','FCP','LCP','CLS','INP']) {
      module.exports['on'+name](metric => {
        m[name.toLowerCase()] = metric.value;
        if (name==='LCP') m.element = metric.entries.at(-1)?.element?.tagName;
      }, {reportAllChanges:true, durationThreshold:16});
    }
    new PerformanceObserver(list=>m.long.push(...list.getEntries().map(e=>e.duration))).observe({type:'longtask',buffered:true});
  })()`;
  await send('Page.addScriptToEvaluateOnNewDocument', { source });
  console.log((await send('Browser.getVersion')).product);
  await fetch(base).then(r => r.text());
  const metrics = async () => Object.fromEntries((await send('Performance.getMetrics')).metrics.map(x => [x.name, x.value]));
  for (let round = 0; round < 3; round++) {
    for (const mobile of [true, false]) {
      const width = mobile ? 390 : 1280;
      await send('Page.navigate', { url: 'about:blank' });
      await wait(180);
      await send('Storage.clearDataForOrigin', { origin: base, storageTypes: 'all' });
      await send('Emulation.setDeviceMetricsOverride', { width, height: mobile ? 844 : 900, deviceScaleFactor: 1, mobile });
      await send('Emulation.setCPUThrottlingRate', { rate: mobile ? 4 : 1 });
      await send('Network.emulateNetworkConditions', { offline: false, latency: mobile ? 80 : 20,
        downloadThroughput: mobile ? 500000 : 2500000, uploadThroughput: 500000 });
      const start = await metrics();
      const nav = await send('Page.navigate', { url: base + '/' });
      if (nav.errorText) throw Error(nav.errorText);
      await wait(4000);
      // A throttled cold render can paint before the session request completes.
      // Preserve measured navigation timings and require the same session evidence.
      for (let i = 0; i < 40; i++) {
        if (await js("performance.getEntriesByType('resource').some(r => r.name.includes('/api/auth/session'))")) break;
        await wait(200);
      }
      const end = await metrics();
      const info = await js(`(() => {
        const resources=performance.getEntriesByType('resource');
        const assets=resources.filter(r=>/\\.(js|woff2|css)(\\?|$)/.test(r.name));
        const bytes=ext=>assets.filter(r=>r.name.includes(ext)).reduce((sum,r)=>sum+r.encodedBodySize,0);
        return {...lab,dom:document.querySelectorAll('*').length,svg:document.querySelector('svg[viewBox="0 0 600 520"]').querySelectorAll('*').length,
          session:resources.find(r=>r.name.includes('/api/auth/session'))?.startTime,
          html:performance.getEntriesByType('navigation')[0].encodedBodySize,
          js:bytes('.js'),css:bytes('.css'),fonts:bytes('.woff2'),
          fontCount:resources.filter(r=>r.name.includes('.woff2')).length,
          fontEnd:Math.round(Math.max(0,...resources.filter(r=>r.name.includes('.woff2')).map(r=>r.responseEnd))),
          blockers:resources.filter(r=>r.renderBlockingStatus==='blocking').length};
      })()`);
      assert.ok(info.session && info.lcp && info.fcp, JSON.stringify(info));
      if (!round) {
        for (const theme of ['light','dark']) {
          await js("document.documentElement.dataset.theme='" + theme + "'");
          await wait(500);
          const shot = await send('Page.captureScreenshot', { format: 'png' });
          writeFileSync(join(dir, theme + width + '.png'), Buffer.from(shot.data, 'base64'));
        }
        await js("document.documentElement.dataset.theme='light'");
        await wait(500);
      }
      for (const selector of ['#overview button:nth-child(2)', '#offline button', '#faq summary']) {
        await js(`document.querySelector('${selector}').scrollIntoView({block:'center',behavior:'instant'})`);
        await wait(220);
        const point = await js(`(() => {const r=document.querySelector('${selector}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
        for (const type of ['mousePressed','mouseReleased']) await send('Input.dispatchMouseEvent',{type,...point,button:'left',clickCount:1});
        await wait(450);
      }
      assert.ok(await js("!!document.querySelector('#faq details[open]') && document.body.innerText.includes('Receive 12 units') && document.querySelector('#overview button:nth-child(2)').getAttribute('aria-pressed')==='true'"));
      const result = {width,...info,cls:await js('lab.cls'),inp:await js('lab.inp ?? null'),scriptMs:Math.round((end.ScriptDuration-start.ScriptDuration)*1000)};
      results.push(result);
      console.log(JSON.stringify(result));
      writeFileSync(join(dir,'perf.json'), JSON.stringify(results,null,2));
    }
  }
  assert.deepEqual(errors, []);
  ws.close();
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  clearTimeout(timeout);
  chrome.kill();
  server.close();
  await app.close();
  process.exit(process.exitCode || 0);
}
