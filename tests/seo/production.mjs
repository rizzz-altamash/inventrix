import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mock } from 'node:test';
import { MongoClient } from 'mongodb';
import next from 'next';
import { serializeJsonLd } from '../../lib/structuredData.js';

// Run against a disposable production build. Never contact an external origin.
const dir = resolve(process.argv[2] || '');
assert.ok(existsSync(resolve(dir, '.next/BUILD_ID')), 'Pass the isolated Next build directory');
// Public rendering must never require an adapter connection.
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/fixture';
const connect = mock.method(MongoClient.prototype, 'connect', async () => { throw Error('Unexpected database access'); });
const app = next({ dir, dev: false });
await app.prepare();
const handle = app.getRequestHandler();
const server = createServer((req, res) => {
  if (req.url.startsWith('/api/') && req.url !== '/api/inventory/movement')
    return res.writeHead(403).end();
  return handle(req, res);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = 'http://127.0.0.1:' + server.address().port;
const canonical = 'https://inventrix.rizwi.in/';

async function get(path, status = 200, type = 'text/html') {
  const response = await fetch(origin + path, {
    redirect: 'manual',
    headers: { cookie: 'seo_fixture=private-marker-7b2e' },
  });
  assert.equal(response.status, status, path);
  assert.ok(response.headers.get('content-type')?.includes(type), path);
  const body = await response.text();
  assert.ok(!body.includes('private-marker-7b2e'), 'Fixture marker reflected on ' + path);
  if (type === 'text/html') {
    const blocks = [...body.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)];
    const home = new URL(path, origin).pathname === '/';
    assert.equal(blocks.length, home ? 1 : 0, path);
    if (home) {
      assert.doesNotMatch(response.headers.get('x-robots-tag') ?? '', /\b(?:noindex|none)\b/i);
      checkGraph(blocks[0][1]);
    }
  }
  return body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
}

function checkGraph(json) {
  const graph = JSON.parse(json);
  assert.equal(graph['@context'], 'https://schema.org');
  const nodes = graph['@graph'];
  assert.equal(nodes.length, 4);
  assert.equal(new Set(nodes.map(node => new URL(node['@id']).href)).size, 4);
  const byType = type => nodes.find(node => node['@type'] === type);
  const site = byType('WebSite');
  const software = byType('WebApplication');
  const person = byType('Person');
  const source = byType('SoftwareSourceCode');
  for (const entity of [site, software]) {
    assert.equal(entity.name, 'Inventrix');
    assert.equal(entity.url, canonical);
    assert.equal(entity.creator['@id'], person['@id']);
  }
  assert.equal(site.mainEntity['@id'], software['@id']);
  assert.equal(source.targetProduct['@id'], software['@id']);
  assert.equal(source.author['@id'], person['@id']);
  assert.equal(source.codeRepository, 'https://github.com/rizzz-altamash/inventrix');
  assert.equal(person.name, 'Altamash Rizwi');
  assert.equal(person.url, 'https://rizwi.in/');
  assert.deepEqual([...person.sameAs].sort(), [
    'https://github.com/rizzz-altamash',
    'https://www.linkedin.com/in/md-altamash-rizwi',
  ]);
  assert.equal(software.image, canonical + 'inventrix-share.png');
  assert.equal(software.potentialAction.target, canonical + 'auth/signin#demo');
  assert.match(software.award, /2025 Gold.*before MIRA/);
  assert.doesNotMatch(json, /<|utm_source|"offers"|"review"|"aggregateRating"|"Organization"|"FAQPage"|"BreadcrumbList"/);
}

function meta(html, key) {
  const tags = [...html.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)"/g)]
    .filter(match => match[1] === key);
  assert.equal(tags.length, 1, key);
  assert.ok(tags[0][2].trim(), key);
  return tags[0][2];
}

try {
  const sample = { name: '</script><script>example</script>' };
  assert.doesNotMatch(serializeJsonLd(sample), /</);
  assert.deepEqual(JSON.parse(serializeJsonLd(sample)), sample);
  const title = 'Inventrix | AI Inventory Management Platform';
  const image = 'inventrix-share.png';
  const titles = new Set();
  const descriptions = new Set();
  for (const path of ['/', '/?utm_source=fixture']) {
    const html = await get(path);
    assert.equal(html.match(/<title>(.*?)<\/title>/)?.[1], title);
    const description = meta(html, 'description');
    assert.match(description, /offline.*MIRA.*supplier agreements/);
    titles.add(title);
    descriptions.add(description);
    assert.equal(meta(html, 'og:site_name'), 'Inventrix');
    assert.equal(meta(html, 'og:type'), 'website');
    assert.equal(new URL(meta(html, 'og:url')).href, canonical);
    assert.equal(meta(html, 'og:image:width'), '1200');
    assert.equal(meta(html, 'og:image:height'), '630');
    assert.equal(meta(html, 'og:image:type'), 'image/png');
    assert.equal(meta(html, 'twitter:card'), 'summary_large_image');
    for (const prefix of ['og', 'twitter']) {
      assert.equal(meta(html, prefix + ':title'), title);
      assert.equal(meta(html, prefix + ':description'), description);
      assert.equal(meta(html, prefix + ':image'), canonical + image);
      assert.match(meta(html, prefix + ':image:alt'), /Inventrix.*MIRA/);
    }
    assert.match(html, /rel="icon" href="\/favicon.ico"/);
    assert.match(html, /aria-label="Inventory preview"/);
    assert.match(html, /aria-label="Developer Portfolio of Altamash Rizwi/);
    assert.equal(html.match(/<h2\b/g)?.length, 5);
    const hero = html.match(/<svg viewBox="0 0 600 520"[^>]*>[\s\S]*?<\/svg>/)?.[0];
    assert.match(hero, /aria-hidden="true"/);
    const cartons = [...hero.matchAll(/<use href="#([^"]+)"/g)];
    assert.equal(cartons.length, 16);
    const drawings = new Set(cartons.map(match => match[1]));
    assert.equal(drawings.size, 2);
    for (const id of drawings) assert.ok(hero.includes(`id="${id}"`));
    const links = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)];
    assert.equal(links.length, 1);
    assert.equal(new URL(links[0][1]).href, canonical);
    assert.match(html, /name="robots" content="index, follow"/);
    assert.doesNotMatch(html, /Checking access|noindex/);
    assert.equal(html.match(/<h1\b/g)?.length, 1);
    const faq = html.match(/<section id="faq"[^>]*>([\s\S]*?)<\/section>/)?.[1];
    assert.equal(faq?.match(/<summary\b/g)?.length, 8);
    for (const id of ['offline', 'mira']) assert.ok(faq.includes(`href="#${id}"`));
    assert.ok(faq.includes('href="https://github.com/rizzz-altamash/inventrix"'));
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    const anchors = [...html.matchAll(/<a\b[^>]*\shref="([^"]+)"/g)].map(match => match[1]);
    for (const target of ['/auth/signin', '/auth/signup', '/auth/signin#demo', 'https://rizwi.in']) {
      assert.ok(anchors.includes(target), target);
    }
    const headings = [...html.matchAll(/<h([1-6])\b/g)].map(match => Number(match[1]));
    assert.equal(headings[0], 1);
    assert.ok(headings.every((level, index) => !index || level <= headings[index - 1] + 1));
    for (const tag of html.match(/<img\b[^>]*>/g) ?? []) assert.match(tag, /\salt="/);
    for (const hash of ['#main', '#overview', '#offline', '#mira', '#faq']) {
      assert.ok(anchors.includes(hash), hash);
    }
    for (const href of anchors.filter(link => link.startsWith('#'))) {
      assert.equal(ids.filter(id => id === href.slice(1)).length, 1, href);
    }
    for (const phrase of ['under control', 'Keep counting offline.', 'Ask MIRA', 'Common questions',
      'Low stock alerts', 'Stock movement history', 'Inventory reports', 'AI inventory assistant',
      'Can I track inventory offline?', 'What happens to queued stock movements when I reconnect?',
      'Which low-stock products have delivery times over seven days?', 'supplier agreements',
      'MIRA is read-only', 'Altamash Rizwi', 'Flipr National Hackathon', 'href="/auth/signin#demo"']) {
      assert.ok(html.includes(phrase), phrase);
    }
  }
  const card = await fetch(origin + '/' + image);
  assert.equal(card.status, 200);
  assert.equal(card.headers.get('content-type'), 'image/png');
  const png = Buffer.from(await card.arrayBuffer());
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  assert.equal((await fetch(origin + '/favicon.ico')).status, 200);
  const routes = ['dashboard', 'inventory', 'activities', 'categories', 'products', 'reports',
    'team', 'search', 'settings/backup', 'settings/notifications', 'unauthorized',
    ...['signin', 'signup', 'forgot-password', 'reset-password', 'verify-email', 'select-organization']
      .map(name => 'auth/' + name)];
  for (const route of routes) {
    const html = await get('/' + route);
    assert.match(html, /name="robots" content="noindex/);
    assert.match(html, /Checking access/);
    assert.doesNotMatch(html, /rel="canonical"|Common questions|property="og:|name="twitter:/);
    const pageTitle = html.match(/<title>(.*?)<\/title>/)?.[1];
    assert.match(pageTitle, /.+ \| Inventrix$/, route);
    titles.add(pageTitle);
    descriptions.add(meta(html, 'description'));
  }
  assert.equal(titles.size, routes.length + 1);
  assert.equal(descriptions.size, routes.length + 1);
  assert.match(await get('/missing-seo-fixture', 404), /name="robots" content="noindex/);
  const slash = await fetch(origin + '/auth/signin/', { redirect: 'manual' });
  assert.equal(slash.status, 308);
  assert.equal(slash.headers.get('location'), '/auth/signin');
  const robots = await get('/robots.txt', 200, 'text/plain');
  assert.equal(robots.trim(), 'User-Agent: *\nAllow: /\n\nSitemap: ' + canonical + 'sitemap.xml');
  const xml = await get('/sitemap.xml', 200, 'application/xml');
  assert.match(xml, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  assert.deepEqual(xml.match(/<loc>.*?<\/loc>/g), [`<loc>${canonical}</loc>`]);
  assert.doesNotMatch(xml, /<lastmod>/);
  const denied = await fetch(origin + '/api/inventory/movement', { method: 'POST' });
  assert.equal(denied.status, 403);
  assert.match(denied.headers.get('cache-control'), /no-store/);
  assert.equal(connect.mock.callCount(), 0);
  const headers = (await fetch(origin)).headers;
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.match(headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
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
