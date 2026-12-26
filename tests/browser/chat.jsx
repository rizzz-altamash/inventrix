import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Conversation from '../../components/assistant/Conversation';

const root = createRoot(document.querySelector('#app'));
const select = selector => document.querySelector(selector);
const text = () => document.body.textContent;
const click = label => select('[aria-label="' + label + '"]').click();
const suggestion = prefix => [...document.querySelectorAll('button')].find(b => b.textContent.startsWith(prefix));
async function until(check, label) {
  const deadline = Date.now() + 45000;
  while (!check()) {
    if (Date.now() > deadline) throw Error(label);
    await new Promise(resolve => setTimeout(resolve, 40));
  }
}

async function scenario() {
  let mode = 'normal';
  const request = (url, options) => {
    if (mode === 'failure') return Promise.resolve(new Response(null, { status: 503 }));
    if (mode === 'revoked') return Promise.resolve(new Response(null, { status: 403 }));
    if (mode === 'unsafe') return Promise.resolve(Response.json({
      text: '**Safe** <img src=x onerror=alert(1)> [link](javascript:void)', sources: [], products: []
    }));
    return fetch(url, { ...options, headers: { ...options.headers, 'X-Inventrix-Workspace': window.fixture } });
  };
  const show = offline => flushSync(() => root.render(
    <Conversation mode={window.chatMode} request={request} admin offline={offline} pending={2} />));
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
  const uncertainty = window.chatMode === 'gemini' ? 'uncertain whether' : 'Uncertain: C';
  if (!text().includes(uncertainty) || !text().includes('Within 7 days') ||
      !text().includes('Over 7 days')) throw Error('hybrid comparison');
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
  await until(() => text().includes('Reconnect') && !select('article') && select('input').disabled, 'offline');
  const stock = async () => Response.json({
    text: 'Low-stock products', products: [{ name: 'Example', sku: 'ABC', currentStock: 3, minimumStock: 5 }],
    sources: [], retrieved: new Date().toISOString()
  });
  flushSync(() => root.render(<Conversation key="inventory" mode="inventory" request={stock}
    admin={false} offline={false} pending={0} />));
  click('Open inventory assistant');
  if (text().includes('Sample workspace') || suggestion('Show inventory summary')) throw Error('workspace mode');
  suggestion('List low stock').click();
  await until(() => text().includes('3 units') && text().includes('Retrieved at'), 'inventory card');
  if (localStorage.length || sessionStorage.length || (await caches.keys()).length) throw Error('persistence');
}

scenario().then(() => 'passed', error => error.message)
  .then(body => fetch('/result', { method: 'POST', body }));
