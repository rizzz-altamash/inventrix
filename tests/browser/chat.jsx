import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Conversation from '../../components/assistant/Conversation';
import Assistant from '../../components/assistant/Assistant';
import { ChatHistory } from '../../components/assistant/ChatHistory';
import { fixtureUser } from './chat-session';

const root = createRoot(document.querySelector('#app'));
const select = selector => document.querySelector(selector);
const text = () => document.body.textContent;
const click = label => select('[aria-label="' + label + '"]').click();
const suggestion = prefix => [...document.querySelectorAll('button')].find(b => b.textContent.startsWith(prefix));
async function until(check, label) {
  const deadline = performance.now() + 45000;
  while (!check()) {
    if (performance.now() > deadline) throw Error(label);
    await new Promise(resolve => setTimeout(resolve, 40));
  }
}

async function scenario() {
  let mode = 'normal';
  let pendingSource;
  const request = (url, options) => {
    if (mode === 'delayed') return new Promise(resolve => {
      pendingSource = { resolve, signal: options.signal };
    });
    if (url === '/api/auth/session') return Promise.resolve(Response.json({
      user: fixtureUser(), expires: new Date(Date.now() + 3600000).toISOString()
    }));
    if (mode === 'failure') return Promise.resolve(new Response(null, { status: 503 }));
    if (mode === 'revoked') return Promise.resolve(new Response(null, { status: 403 }));
    if (mode === 'unsafe') return Promise.resolve(Response.json({
      text: '**Safe** <img src=x onerror=alert(1)> [link](javascript:void)', sources: [], products: []
    }));
    return fetch(url, { ...options, headers: { ...options.headers, 'X-Inventrix-Workspace': window.fixture } });
  };
  for (const admin of [true, false]) {
    flushSync(() => root.render(<ChatHistory key={String(admin)} user={fixtureUser()}>
      <Conversation mode="workspace" request={request} admin={admin} offline={false} pending={0} />
    </ChatHistory>));
    click('Open inventory assistant');
    if (!text().includes('Ask Inventrix') || !text().includes('Your workspace') ||
        text().includes('Sample workspace') || !suggestion('List low stock') ||
        Boolean(suggestion('Show inventory summary')) !== admin ||
        Boolean(suggestion('Which low-stock')) !== admin) throw Error('workspace actions');
    click('Close assistant');
  }
  const show = offline => flushSync(() => root.render(<ChatHistory user={fixtureUser()}>
    <Conversation mode={window.chatMode} request={request} admin offline={offline} pending={2} />
  </ChatHistory>));
  show(false);
  click('Open inventory assistant');
  if (window.chatMode === 'gemini' && !text().includes('Questions go to Gemini')) throw Error('provider notice');
  if (!text().includes('2 local changes pending')) throw Error('pending');
  suggestion('How much stock').click();
  await until(() => select('[role=status]'), 'loading');
  await until(() => text().includes('5 units'), 'product');
  click('Close assistant');
  await until(() => !select('dialog').open, 'close');
  click('Open inventory assistant');
  if (!text().includes('5 units')) throw Error('history');
  click('New chat');
  await until(() => suggestion('How long'), 'reset');
  suggestion('How long').click();
  await until(() => select('[aria-expanded=false]'), 'citation');
  select('[aria-expanded=false]').click();
  await until(() => select('blockquote')?.textContent.includes('10 calendar days'), 'excerpt');
  mode = 'revoked';
  select('[aria-expanded=true]').click();
  await until(() => !select('blockquote'), 'collapse');
  select('[aria-expanded=false]').click();
  await until(() => text().includes('Access changed') && !select('article'), 'revocation');
  mode = 'normal';
  suggestion('Which low-stock').click();
  await until(() => document.querySelectorAll('[aria-expanded=false]').length === 3, 'hybrid sources');
  const uncertainty = 'uncertain whether';
  if (!text().includes(uncertainty) || !text().includes('Within 7 days') ||
      !text().includes('Over 7 days')) throw Error('hybrid comparison');
  mode = 'delayed';
  select('[aria-expanded=false]').click();
  await until(() => pendingSource, 'pending source');
  show(true);
  if (!pendingSource.signal.aborted || !select('[aria-expanded=false]').disabled) throw Error('source abort');
  await until(() => /^01:\d{2}$/.test(select('[role=timer]')?.textContent), 'live countdown tick');
  mode = 'normal';
  show(false);
  await until(() => select('[aria-expanded=false]') && !select('input').disabled, 'source reconnect');
  pendingSource.resolve(Response.json({ quote: 'Late source' }));
  await new Promise(resolve => setTimeout(resolve, 20));
  if (select('blockquote')) throw Error('late source');
  click('New chat');
  await until(() => suggestion('How much stock'), 'second reset');
  mode = 'failure';
  suggestion('How much stock').click();
  await until(() => text().includes('Assistant unavailable'), 'error');
  mode = 'unsafe';
  suggestion('How much stock').click();
  await until(() => select('article strong')?.textContent === 'Safe', 'markdown');
  if (select('article img, article a')) throw Error('unsafe markup');
  show(true);
  await until(() => text().includes('Reconnect') && select('article strong') && select('input').disabled, 'offline');
  const stock = async () => Response.json({
    text: 'Low-stock products', products: [{ name: 'Example', sku: 'ABC', currentStock: 3, minimumStock: 5 }],
    sources: [], retrieved: new Date().toISOString()
  });
  flushSync(() => root.render(<ChatHistory key="inventory" user={fixtureUser()}>
    <Conversation mode="inventory" request={stock} admin={false} offline={false} pending={0} />
  </ChatHistory>));
  click('Open inventory assistant');
  if (text().includes('Sample workspace') || suggestion('Show inventory summary')) throw Error('workspace mode');
  suggestion('List low stock').click();
  await until(() => text().includes('3 units') && text().includes('Retrieved at'), 'inventory card');
  for (const org of ['A', 'B', 'A']) {
    window.chatOrganization = org;
    renderWorkspace();
    click('Open inventory assistant');
    await until(() => select('dialog').open, 'workspace open');
    if (select('article') || text().includes('Private answer') || !suggestion('How much stock')) {
      throw Error('Chat leaked into organization ' + org);
    }
    suggestion('How much stock').click();
    await until(() => text().includes('Private answer ' + org), 'workspace reply ' + org);
  }
  await offlineChecks();
  if (localStorage.length || sessionStorage.length || (await caches.keys()).length) throw Error('persistence');
}

function renderWorkspace(loading = false) {
  flushSync(() => root.render(<ChatHistory user={fixtureUser()}>
    {loading ? <p>Checking access</p> : <Assistant />}
  </ChatHistory>));
}

async function offlineChecks() {
  const now = Date.now;
  let time = now();
  Date.now = () => time;
  const event = name => flushSync(() => window.dispatchEvent(new Event(name)));
  const advance = ms => {
    time += ms;
    flushSync(() => document.dispatchEvent(new Event('visibilitychange')));
  };
  const session = (changes = {}) => Response.json({
    user: { ...fixtureUser(), ...changes }, expires: new Date(time + 3600000).toISOString()
  });
  try {
    event('offline');
    advance(1000);
    if (!text().includes('01:59') || !text().includes('Private answer A') ||
        !select('input').disabled || !select('[aria-label="Send question"]').disabled) throw Error('grace');
    // NextAuth update temporarily unmounts the dashboard.
    renderWorkspace(true);
    advance(118000);
    let resolveSession;
    window.checkSession = () => new Promise(resolve => { resolveSession = resolve; });
    event('online');
    renderWorkspace();
    await until(() => resolveSession && select('dialog').open && select('input').disabled &&
      !select('article'), 'rechecking');
    resolveSession(session());
    await until(() => !select('input').disabled && text().includes('Private answer A'), 'restore at 119s');

    event('offline');
    advance(90000);
    window.checkSession = () => new Response(null, { status: 503 });
    event('online');
    await until(() => text().includes('Could not verify'), 'failed verification');
    event('offline');
    advance(29999);
    if (!text().includes('00:01') || !select('article')) throw Error('deadline changed');
    advance(1);
    if (select('article') || !text().includes('cleared for privacy') || !select('input').disabled) {
      throw Error('expiry at 120s');
    }
    window.checkSession = () => session();
    event('online');
    await until(() => !select('input').disabled && !select('article'), 'expired reconnect');
    suggestion('How much stock').click();
    await until(() => select('article'), 'new history');
    event('offline');
    window.checkSession = () => new Response(null, { status: 503 });
    event('online');
    await until(() => suggestion('Retry'), 'retry prompt');
    window.checkSession = () => session();
    suggestion('Retry').click();
    await until(() => !select('input').disabled && select('article'), 'retry restores chat');

    // No timer ticks or visibility event during sleep. Even a valid response is too late.
    event('offline');
    time += 130000;
    event('online');
    await until(() => !select('input').disabled && !select('article'), 'wake after deadline');
    suggestion('How much stock').click();
    await until(() => select('article'), 'fresh chat after sleep');
    event('offline');
    window.checkSession = () => session({ permissions: ['changed'] });
    event('online');
    await until(() => text().includes('Access changed') && !select('article') &&
      select('input').disabled, 'permissions revoked');
  } finally {
    Date.now = now;
  }
}

scenario().then(() => 'passed', error => error.message)
  .then(body => fetch('/result', { method: 'POST', body }));
