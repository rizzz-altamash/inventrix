import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import next from 'next';

// Run against a disposable production build. Never contact an external origin.
const dir = resolve(process.argv[2] || '');
assert.ok(existsSync(resolve(dir, '.next/BUILD_ID')), 'Pass the isolated Next build directory');
const app = next({ dir, dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  if (req.url.startsWith('/api/')) return res.writeHead(403).end();
  return handle(req, res);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const canonical = 'https://inventrix.rizwi.in/';

async function get(path, status = 200, type = 'text/html') {
  const response = await fetch(origin + path, { redirect: 'manual' });
  assert.equal(response.status, status, path);
  assert.ok(response.headers.get('content-type')?.includes(type), path);
  return (await response.text()).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

try {
  for (const path of ['/', '/?utm_source=fixture']) {
    const html = await get(path);
    const links = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.equal(links.length, 1);
    assert.equal(new URL(links[0][1]).href, canonical);
    assert.match(html, /name="robots" content="index, follow"/);
    assert.doesNotMatch(html, /Checking access|noindex/);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    for (const phrase of ['under control.', 'Keep counting offline.', 'Ask MIRA', 'Common questions',
      'MIRA is read-only', 'Altamash Rizwi', 'Flipr National Hackathon', 'href="/auth/signin#demo"']) {
      assert.ok(html.includes(phrase), phrase);
    }
  }
  const routes = ['dashboard', 'inventory', 'activities', 'categories', 'products', 'reports',
    'team', 'search', 'settings/backup', 'settings/notifications', 'unauthorized',
    ...['signin', 'signup', 'forgot-password', 'reset-password', 'verify-email', 'select-organization']
      .map(name => 'auth/' + name)];
  for (const route of routes) {
    const html = await get('/' + route);
    assert.match(html, /name="robots" content="noindex/);
    assert.match(html, /Checking access/);
    assert.doesNotMatch(html, /rel="canonical"|Common questions/);
  }
  assert.match(await get('/missing-seo-fixture', 404), /name="robots" content="noindex/);
  const slash = await fetch(origin + '/auth/signin/', { redirect: 'manual' });
  assert.equal(slash.status, 308);
  assert.equal(slash.headers.get('location'), '/auth/signin');
  const robots = await get('/robots.txt', 200, 'text/plain');
  assert.equal(robots.trim(), 'User-Agent: *\nAllow: /\n\nSitemap: ' + canonical + 'sitemap.xml');
  const xml = await get('/sitemap.xml', 200, 'application/xml');
  assert.deepEqual(xml.match(/<loc>.*?<\/loc>/g), [`<loc>${canonical}</loc>`]);
  assert.doesNotMatch(xml, /<lastmod>/);
  console.log('Passed homepage, campaign URL, 17 gated pages, 404, redirect, robots and sitemap.');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  server.closeAllConnections();
  await app.close();
}
process.exit(process.exitCode ?? 0);
