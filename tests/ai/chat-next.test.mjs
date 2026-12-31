// Isolate the two Next routes and sign in to a disposable organization.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { cpSync, mkdtempDisposableSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { createAccounts } from '../../scripts/02-create-demo-accounts.mjs';
import { seedInventory } from '../../scripts/03-seed-demo-inventory.mjs';
import { demoOrganizations } from '../../lib/demoAccounts.js';
import { startReplica } from '../database/replica.mjs';
import { startWorker } from '../../scripts/ai-chat-dev.mjs';
import { workspaceKey } from '../../lib/workspace.js';

function workspaceWorker(base, uri) {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const backend = spawn(resolve('ai-backend/.venv', process.platform === 'win32' ?
    'Scripts/python.exe' : 'bin/python'), ['-m', 'tests.workspace_server'], {
    cwd: resolve('ai-backend'), windowsHide: true, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...base, INVENTRIX_AI_ENABLED: 'true', INVENTRIX_AI_ENVIRONMENT: 'production',
      INVENTRIX_AI_DATA_APPROVED: 'true', GEMINI_API_KEY: 'dummy', MONGODB_READONLY_URI: uri,
      INVENTRIX_AI_DOCUMENTS_ENABLED: 'true', QDRANT_URL: 'fixture', QDRANT_READ_API_KEY: 'dummy', QDRANT_UPLOAD_API_KEY: 'pdf-test',
      INVENTRIX_AI_STATE_URI: uri.replace(/\/[^/]+\?/, '/isolated_security?'),
      INVENTRIX_AI_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }) }
  });
  const ready = Promise.race([
    once(backend.stdout, 'data', { signal: AbortSignal.timeout(90000) }).then(([data]) => {
      const port = Number(data.toString().trim());
      assert.ok(port > 0 && port <= 65535);
      return { ...base, NEXT_PUBLIC_INVENTRIX_AI_MODE: 'workspace', INVENTRIX_AI_ENABLED: 'true',
        INVENTRIX_AI_URL: 'http://127.0.0.1:' + port,
        INVENTRIX_AI_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }) };
    }),
    once(backend, 'exit').then(() => { throw Error('Workspace worker stopped'); })
  ]);
  return { backend, ready };
}

for (const workspace of [false, true]) test('NextAuth through the chat route, workspace=' + workspace, { timeout: 340000 }, async () => {
  const root = mkdtempDisposableSync(resolve('tests/ai/next-fixture-'));
  const children = [];
  const track = child => {
    children.push([child, once(child, 'close')]);
    return child;
  };
  let stop;
  try {
    stop = await startReplica();
    const { db, port, name, client } = mongoose.connection;
    const replica = client.options.replicaSet;
    assert.match(replica, /^inventrix_[a-f0-9]{32}$/);
    const uri = `mongodb://127.0.0.1:${port}/${name}?directConnection=true&replicaSet=${replica}`;
    if (workspace) {
      const { tokenDigest } = await import('../../lib/emailVerification.js');
      await db.collection('users').insertOne({
        email: 'recovery@example.invalid', password: await bcrypt.hash(randomUUID(), 4),
        organizationAccount: true, isActive: true, emailVerified: true,
        passwordResetToken: tokenDigest('b'.repeat(64)), passwordResetExpires: new Date(Date.now() + 600000)
      });
      await createAccounts(db, true);
      await seedInventory(db, true);
    }
    const email = 'chat@example.invalid', password = randomUUID();
    const { insertedId: userId } = await db.collection('users').insertOne({
      name: 'Chat Fixture', email, password: await bcrypt.hash(password, 6),
      organizationAccount: true, isActive: true, emailVerified: true
    });
    const { insertedId: organizationId } = await db.collection('organizations').insertOne({
      name: 'Sample organization', status: 'active'
    });
    await db.collection('memberships').insertOne({
      userId, organizationId, role: 'staff', status: 'approved', permissions: ['view_inventory']
    });
    await db.collection('products').insertOne({
      organizationId, sku: 'ABC', name: 'Sample', status: 'active', currentStock: 12, minimumStock: 4
    });
    if (workspace) await db.collection('products').insertOne({
      organizationId, sku: 'SCN-10', name: 'Barcode scanner', status: 'active', currentStock: 17, minimumStock: 5
    });
    for (const entry of ['app/api/auth/[...nextauth]', 'app/api/ai/chat', 'app/api/ai/ready', 'app/api/products/route.js', 'app/api/organizations', 'models', 'lib',
      'jsconfig.json', 'package.json']) {
      cpSync(entry, resolve(root.path, entry), { recursive: true });
    }
    // The same-origin iframe walkthrough needs its own Next config. Otherwise Next
    // discovers the parent application's production frame denial headers.
    writeFileSync(resolve(root.path, 'next.config.mjs'), 'export default {};');
    if (workspace && process.env.INVENTRIX_BROWSER) {
      for (const entry of ['app/api', 'app/auth', 'app/dashboard', 'app/styles', 'app/globals.css', 'components', 'context',
        'hooks', 'postcss.config.mjs', 'ai-backend/app/recruiter_assets/catalog.json'])
        cpSync(entry, resolve(root.path, entry), { recursive: true });
      // Limit Tailwind discovery to application sources, excluding the ephemeral Chrome profile.
      writeFileSync(resolve(root.path, 'app/globals.css'),
        '@import "tailwindcss" source(none); @import "./styles/tokens.css"; @source "../components/auth"; @source "./auth";');
      cpSync('tests/ai/demo.html', resolve(root.path, 'public/demo.html'));
      writeFileSync(resolve(root.path, 'app/layout.js'), [
        "import Auth from '@/components/auth/SessionProvider';",
        "import Inventory from '@/context/InventoryProvider';",
        "import './globals.css';",
        'export default function Layout({children}) { return <html><body><Auth><Inventory>{children}</Inventory></Auth></body></html>; }'
      ].join('\n'));
    }
    const base = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
      /^(path|systemroot|windir|temp|tmp|userprofile|home|localappdata|appdata|comspec|pathext)$/i.test(key)));
    const { backend, ready } = workspace ? workspaceWorker(base, uri) : startWorker('inventory', { ...base, MONGODB_READONLY_URI: uri });
    track(backend);
    const env = await ready;
    assert.equal(env.MONGODB_READONLY_URI, undefined);
    // Forked Next.js workers would inherit a node -e script via execArgv.
    writeFileSync(resolve(root.path, 'server.cjs'), `
      const server = require('node:http').createServer();
      server.listen(0, '127.0.0.1', async () => {
        const port = server.address().port;
        process.env.NEXTAUTH_URL = 'http://127.0.0.1:' + port;
        const app = require('next')({ dev: true, hostname: '127.0.0.1', port });
        await app.prepare();
        const handle = app.getRequestHandler();
        let gate;
        server.on('request', (req, res) => {
          if (req.url === '/demo-gate') gate = res;
          else if (req.url === '/demo-done') { gate?.end(); res.end(); }
          else handle(req, res);
        });
        process.send(port);
      });
    `);
    const web = track(spawn(process.execPath, ['server.cjs'], {
      cwd: root.path, windowsHide: true, stdio: ['ignore', 'ignore', 'inherit', 'ipc'],
      env: { ...env, MONGODB_URI: uri, NEXTAUTH_SECRET: randomUUID(), NODE_ENV: 'development',
        NEXT_TELEMETRY_DISABLED: '1', ORGANIZATION_ONBOARDING_ENABLED: 'true' }
    }));
    const [webPort] = await Promise.race([once(web, 'message', { signal: AbortSignal.timeout(90000) }),
      once(web, 'exit').then(() => { throw Error('Fixture Next server stopped'); })]);
    assert.ok(Number.isInteger(webPort));
    const origin = 'http://127.0.0.1:' + webPort;
    const cookies = new Map();
    async function request(path, options = {}) {
      const cookie = [...cookies].map(([k, v]) => k + '=' + v).join('; ');
      const res = await fetch(origin + path, { ...options, redirect: 'manual', signal: AbortSignal.timeout(45000),
        headers: { cookie, origin, ...options.headers } });
      for (const line of res.headers.getSetCookie()) {
        const [key, value] = line.split(';')[0].split('=');
        cookies.set(key, value);
      }
      return res;
    }
    if (workspace) {
      if (process.env.INVENTRIX_BROWSER) {
        for (const path of ['/auth/signup', '/auth/signin', '/api/auth/session']) {
          const res = await fetch(origin + path);
          assert.equal(res.status, 200);
          await res.text();
        }
        const browser = spawn(process.env.INVENTRIX_BROWSER, ['--headless=new', '--no-first-run',
          '--disable-background-networking', '--disable-sync', '--disable-extensions', '--disable-gpu',
          '--user-data-dir=' + resolve(root.path, 'profile'), '--dump-dom', origin + '/demo.html'],
        { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], timeout: 200000 });
        let dom = '';
        browser.stdout.on('data', chunk => { dom += chunk; });
        await once(browser, 'close');
        assert.equal(dom.match(/<output>(.*?)<[/]output>/)?.[1], 'passed');
      }
      // Exercise the real credentials callback and restricted selector before the demo logins.
      const declined = 'declined@example.invalid';
      const { insertedId } = await db.collection('users').insertOne({
        email: declined, password: await bcrypt.hash(password, 4),
        organizationAccount: true, isActive: true, emailVerified: true
      });
      await db.collection('memberships').insertOne({
        userId: insertedId, organizationId, role: 'staff', status: 'rejected'
      });
      const csrf = await (await request('/api/auth/csrf')).json();
      const restricted = await request('/api/auth/callback/credentials', {
        method: 'POST', body: new URLSearchParams({ csrfToken: csrf.csrfToken, email: declined, password, json: 'true' })
      });
      assert.equal(restricted.status, 200);
      const identity = (await (await request('/api/auth/session')).json()).user;
      assert.equal(identity.organizationId, null);
      assert.deepEqual(identity.permissions, []);
      const restrictedHeaders = { 'content-type': 'application/json', 'X-Inventrix-Workspace': workspaceKey(identity) };
      assert.deepEqual(await (await request('/api/organizations/mine')).json(), { organizations: [] });
      assert.equal((await request('/api/products', { headers: restrictedHeaders })).status, 403);
      assert.equal((await request('/api/ai/chat', { method: 'POST', headers: restrictedHeaders,
        body: JSON.stringify({ question: 'Stock for SKU ABC' }) })).status, 409);
      for (const org of demoOrganizations) {
        for (const account of org.accounts) {
          const { csrfToken } = await (await request('/api/auth/csrf')).json();
          const login = await request('/api/auth/callback/credentials', {
            method: 'POST', body: new URLSearchParams({ csrfToken, email: account.email,
              password: account.password, json: 'true' })
          });
          assert.equal(login.status, 200);
          const { user } = await (await request('/api/auth/session')).json();
          assert.equal(user?.organizationName, org.name);
          assert.equal(user.role, account.role);
          assert.equal(user.publicDemo, true);
          const headers = { 'content-type': 'application/json', 'X-Inventrix-Workspace': workspaceKey(user) };
          const result = await request('/api/products?limit=100', { headers });
          assert.equal(result.status, 200);
          const { products } = await result.json();
          assert.equal(products.length, 24);
          assert.ok(products.every(p => p.organizationId === user.organizationId));
          assert.equal('costPrice' in products[0], account.role === 'admin');
          for (const action of ['join', 'team', 'join-code']) {
            assert.equal((await request('/api/organizations/' + action,
              { method: 'POST', headers, body: '{}' })).status, 403);
          }
          const query = sku => request('/api/ai/chat', {
            method: 'POST', headers, body: JSON.stringify({ question: 'Stock for SKU ' + sku })
          });
          const local = await query(products[0].sku);
          assert.equal(local.status, 200);
          assert.equal((await local.json()).products[0].currentStock, products[0].currentStock);
          const foreign = await query(org === demoOrganizations[0] ? 'HAM-16' : 'SCN-10');
          assert.equal((await foreign.json()).status, 'not_found');
          cookies.clear();
        }
      }
    }
    // Verify a non-demo administrator independently of the staff session below.
    if (!workspace) {
      const adminEmail = 'admin@example.invalid';
      const adminPassword = randomUUID();
      const { insertedId: adminId } = await db.collection('users').insertOne({
        name: 'Admin Fixture', email: adminEmail, password: await bcrypt.hash(adminPassword, 6),
        organizationAccount: true, isActive: true, emailVerified: true
      });
      await db.collection('memberships').insertOne({
        userId: adminId, organizationId, role: 'admin', status: 'approved', permissions: []
      });
      const { csrfToken } = await (await request('/api/auth/csrf')).json();
      const result = await request('/api/auth/callback/credentials', {
        method: 'POST', body: new URLSearchParams({ csrfToken, email: adminEmail, password: adminPassword, json: 'true' })
      });
      assert.equal(result.status, 200);
      const { user: admin } = await (await request('/api/auth/session')).json();
      assert.equal(admin?.role, 'admin');
      assert.equal(admin.organizationId, String(organizationId));
      assert.ok(!admin.publicDemo);
      cookies.clear();
    }
    const { csrfToken } = await (await request('/api/auth/csrf')).json();
    assert.ok(csrfToken);
    const login = await request('/api/auth/callback/credentials', {
      method: 'POST', body: new URLSearchParams({ csrfToken, email, password, json: 'true' })
    });
    assert.equal(login.status, 200);
    const { user } = await (await request('/api/auth/session')).json();
    assert.equal(user?.role, 'staff');
    const send = (payload, extra = {}) => request('/api/ai/chat', {
      method: 'POST', headers: { 'content-type': 'application/json', 'X-Inventrix-Workspace': workspaceKey(user), ...extra },
      body: JSON.stringify(payload)
    });
    const readiness = await request('/api/ai/ready', {
      method: 'POST', headers: { 'X-Inventrix-Workspace': workspaceKey(user),
        'X-Inventrix-Chat-Scope': JSON.stringify([user.membershipId, user.selectionId]) }
    });
    assert.equal(readiness.status, 204);
    const ask = question => send({ question });
    const stock = await ask('Stock for SKU ABC');
    assert.equal(stock.status, 200);
    assert.equal((await stock.json()).products[0].currentStock, 12);
    if (workspace) {
      assert.equal((await (await ask('SKU ABC delivery time?')).json()).status, 'denied');
      assert.equal((await (await ask('Delete SKU ABC')).json()).status, 'denied');
      const demo = ['SCN-10'];
      const { pdf } = await (await send({ demo, preview: true })).json();
      assert.equal(pdf.slice(0, 5), 'JVBER');
      const upload = await send({ filename: 'Terms.pdf', pdf }, { 'X-Inventrix-Upload': 'pdf' });
      assert.equal(upload.status, 200);
      const { document } = await upload.json();
      const answer = await send({ documents: [document], question: 'Delivery kitne din mein hogi?' });
      assert.equal(answer.status, 200);
      const evidence = (await answer.json()).sources[0];
      assert.equal(evidence.document, document);
      assert.equal(evidence.filename, 'Terms.pdf');
      assert.match(evidence.quote, /delivery/i);
      const second = (await (await send({ demo: ['BIN-24'], preview: true })).json()).pdf;
      const uploaded = await send({ filename: 'Bins.pdf', pdf: second }, { 'X-Inventrix-Upload': 'pdf' });
      assert.equal(uploaded.status, 200);
      const documents = [document, (await uploaded.json()).document];
      const attached = async question => {
        const res = await send({ documents, question });
        assert.equal(res.status, 200, question);
        return res.json();
      };
      const count = await attached('How many pdfs are uploaded?');
      assert.match(count.text, /2 PDFs/);
      assert.match(count.text, /Bins.pdf/);
      const summary = await attached('Summarize the pdf info.');
      assert.deepEqual([...new Set(summary.sources.map(row => row.document))], documents);
      const compared = await attached('Are the items mention in the pdf available in my inventory?');
      assert.deepEqual(compared.products.map(row => [row.sku, row.currentStock]), [['SCN-10', 17]]);
      assert.match(compared.text, /BIN-24.*no active SKU match/);
      assert.ok(compared.sources.length >= 2);
      assert.equal((await attached('Stock for SKU ABC')).products[0].currentStock, 12);
      assert.deepEqual(await (await send({ revoke: document })).json(), { revoked: true, deleted: true });
      assert.equal((await send({ documents, verify: true })).status, 410);
      assert.equal((await send({ documents: documents.slice(1), verify: true })).status, 200);
      assert.equal((await attached('Delete the items in the PDF from my inventory')).status, 'denied');
      assert.equal((await (await send({ demo, prepare: true })).json()).chunks, 5);
      const demoAnswer = await (await send({ demo, question: 'SKU SCN-10 delivery time?' })).json();
      assert.equal(demoAnswer.route, 'SEMANTIC');
      assert.match(demoAnswer.sources[0].quote, /12 calendar days/);
      const { sku, chunk } = demoAnswer.sources[0];
      assert.match((await (await send({ demo, sku, chunk })).json()).quote, /12 calendar days/);
      assert.equal((await send({ sku, chunk })).status, 403);
      assert.equal((await (await send({ demo, question: 'Stock for SKU ABC' })).json()).status, 'not_found');
      assert.ok(await client.db('isolated_security').collection('ai_security').countDocuments() >= 3);
    } else {
      assert.equal((await ask('Show inventory summary')).status, 403);
    }
    await db.collection('memberships').updateOne({ userId }, { $set: { status: 'suspended' } });
    if (workspace) assert.ok([401, 403, 409].includes((await send({ demo: ['SCN-10'], prepare: true })).status));
    assert.ok([401, 403, 409].includes((await ask('Stock for SKU ABC')).status));
  } finally {
    for (const [child, closed] of children.reverse()) {
      if (child.exitCode === null) child.kill();
      await closed;
    }
    if (stop) await stop();
    root.remove();
  }
});
