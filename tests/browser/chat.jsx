import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import ThemeProvider from '../../components/theme/ThemeProvider';
import ThemeSelector from '../../components/theme/ThemeSelector';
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
  let probe;
  let operations = 0;
  let pendingQuestion;
  let sourceRequests = 0;
  let uploads = [];
  let checks = 0;
  let expireAfter = 86400;
  const request = (url, options) => {
    if (url === '/api/ai/ready') return probe ? probe(options) : Promise.resolve(new Response(null, { status: 204 }));
    if (url === '/api/ai/chat') operations++;
    const payload = options.body && JSON.parse(options.body);
    if (payload?.question === 'List low stock products' && !payload.demo)
      return Promise.resolve(Response.json({ text: 'Workspace stock only', products: [], sources: [] }));
    if (payload?.pdf) uploads.push(payload.filename);
    if (payload?.pdf && options.headers['X-Inventrix-Upload'] === 'pdf')
      return Promise.resolve(Response.json({ document: payload.filename, filename: payload.filename, expires: Math.floor(Date.now() / 1000) + expireAfter }));
    if (payload?.revoke === 'two.pdf') return Promise.resolve(Response.json({ revoked: true, deleted: false }));
    if (payload?.verify) {
      checks++;
      return Promise.resolve(Response.json({ verified: true }));
    }
    if (payload?.documents?.join() === 'one.pdf,two.pdf' && !payload.demo)
      return Promise.resolve(Response.json({ text: 'Selected PDF answer', products: [],
        sources: [{ document: 'one.pdf', filename: 'one.pdf', page: 1, quote: 'Terms in PDF' }] }));
    if (payload?.chunk) sourceRequests++;
    if (payload?.demo) {
      if (payload.question && payload.demo.length === 8) return Promise.resolve(Response.json({
        route: 'SEMANTIC', text: 'Sample delivery time', products: [],
        sources: [{ quote: 'Sample delivery clause', sku: 'SCN-10', chunk: 'sample-chunk', supplier: 'Cobalt Optics', version: 2, page: 2 }]
      }));
      if (payload.preview) return Promise.resolve(Response.json({ pdf: 'JVBERi0=' }));
      if (payload.prepare) return Promise.resolve(Response.json({ ready: payload.demo, chunks: payload.demo.length * 5 }));
      if (payload.question && payload.demo.length === 1) return Promise.resolve(Response.json({
        route: 'STRUCTURED', text: 'Fictional scanner stock', products: [], sources: []
      }));
      throw Error('unexpected demo action');
    }
    if (mode === 'delayed') return new Promise(resolve => {
      pendingQuestion = { resolve, signal: options.signal };
    });
    if (url === '/api/auth/session') return Promise.resolve(Response.json({
      user: fixtureUser(), expires: new Date(Date.now() + 3600000).toISOString()
    }));
    if (mode === 'insufficient' || mode === 'denied') return Promise.resolve(Response.json({
      text: 'Fixture response', status: mode, products: [], sources: []
    }));
    if (mode === 'limited') return Promise.resolve(new Response(null, { status: 429, headers: { 'Retry-After': '75' } }));
    if (mode === 'failure') return Promise.resolve(new Response(null, { status: 503 }));
    if (mode === 'revoked') return Promise.resolve(new Response(null, { status: 403 }));
    if (mode === 'unsafe') return Promise.resolve(Response.json({
      text: '**Safe** <img src=x onerror=alert(1)> [link](javascript:void)\n| SKU | Units |\n| --- | --- |\n| A | 5 |\n```\n<img>\n```', sources: [], products: []
    }));
    return fetch(url, { ...options, headers: { ...options.headers, 'X-Inventrix-Workspace': window.fixture } });
  };
  async function reconnect(expected) {
    flushSync(() => window.dispatchEvent(new Event('offline')));
    if (!text().includes(expected) || !select('input').disabled || !select('[role=timer]'))
      throw Error('missing attachment grace');
    flushSync(() => window.dispatchEvent(new Event('online')));
    await until(() => !select('input').disabled && text().includes(expected), 'restore ' + expected);
  }
  for (const admin of [true, false]) {
    flushSync(() => root.render(<StrictMode><ChatHistory key={String(admin)} user={fixtureUser()}>
      <Conversation mode="workspace" request={request} admin={admin} offline={false} pending={0} />
    </ChatHistory></StrictMode>));
    click('Ask MIRA');
    if (select('input').placeholder !== 'Ask MIRA anything about your inventory...' ||
        !text().includes("Hey, I'm MIRA.") || !text().includes('Ask MIRA') || !text().includes('Your workspace') ||
        text().includes('Sample workspace') || !suggestion('List low stock') ||
        Boolean(suggestion('Show inventory summary')) !== admin ||
        Boolean(suggestion('Which low-stock')) !== admin) throw Error('workspace actions');
    const privacy = () => {
      const notice = select('aside[aria-label="AI privacy"]')?.innerText;
      if (!notice?.includes('Gemini') || !notice.includes('PDF text') || !notice.includes('passwords'))
        throw Error('missing chat privacy notice');
    };
    privacy();
    const panel = select('dialog');
    const composer = select('input');
    if (!select('.mira-launch .lucide-sparkles') || !select('.mira-header .lucide-sparkles') ||
        !select('.mira-welcome .lucide-bot')) throw Error('MIRA icons');
    // Measure the resting position after the drawer's entrance transition.
    await Promise.all(panel.getAnimations().map(animation => animation.finished));
    function checkPanel() {
      if (document.querySelectorAll('dialog[open]').length !== 1 || !panel.matches(':modal') ||
          panel.getBoundingClientRect().left !== 0 || select('input') !== composer ||
          document.activeElement !== composer || select('#recruiter-heading') ||
          text().includes('Workspace stock only')) throw Error('demo must use the original left panel');
    }
    suggestion('List low stock').click();
    await until(() => text().includes('Workspace stock only'), 'workspace baseline');
    suggestion("I'm a recruiter").click();
    // Wait for Strict Mode's effect cleanup and the queued native close event.
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const gallery = select('dialog[aria-labelledby="recruiter-heading"]');
    if (!gallery?.matches(':modal') || !gallery.getClientRects().length ||
        !gallery.contains(document.activeElement)) throw Error('recruiter gallery did not stay open');
    const rect = gallery.getBoundingClientRect();
    if (Math.abs(rect.left + rect.width / 2 - innerWidth / 2) > 1 ||
        Math.abs(rect.top + rect.height / 2 - innerHeight / 2) > 1 || gallery.querySelector('form'))
      throw Error('expected centered document picker without a chat form');
    if (document.querySelectorAll('[aria-pressed]').length !== 8) throw Error('PDF count');
    let previewReady;
    probe = () => new Promise(resolve => { previewReady = resolve; });
    click('Preview SCN-10');
    await until(() => previewReady && suggestion('Cancel'), 'preview readiness');
    checkPendingDialog('.lucide-file-input', 'Preparing...');
    probe = null;
    previewReady(new Response(null, { status: 204 }));
    await until(() => select('iframe'), 'PDF preview');
    click('Back to documents');
    await until(() => select('[aria-label="Select SCN-10"]'), 'library return');
    click('Select SCN-10');
    await until(() => suggestion('Activate (1)'), 'PDF selection');
    function checkPendingDialog(icon = '.lucide-file-text', message = 'Vectorizing...') {
      const row = select('dialog dialog[open] [role=status]');
      const label = row?.querySelector('.mira-progress > span');
      const fileIcon = row?.querySelector(icon);
      const cancel = row?.querySelector('button');
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!fileIcon || label?.textContent !== message || cancel?.textContent !== 'Cancel' ||
          getComputedStyle(label).animationName !== (reduced ? 'none' : 'mira-blink') ||
          getComputedStyle(fileIcon).animationName !== 'none' || getComputedStyle(cancel).animationName !== 'none' ||
          label.getBoundingClientRect().right > cancel.getBoundingClientRect().left)
        throw Error('pending dialog feedback');
    }
    async function activate(label) {
      let ready;
      probe = () => new Promise(resolve => { ready = resolve; });
      suggestion(label).click();
      await until(() => ready && suggestion('Cancel'), label + ' readiness');
      checkPendingDialog();
      probe = null;
      ready(new Response(null, { status: 204 }));
    }
    await activate('Activate');
    await until(() => text().includes('5 active sections'), 'single activation');
    checkPanel();
    privacy();
    suggestion('Stock for SKU SCN-10').click();
    await until(() => text().includes('Fictional scanner stock'), 'sample chat');
    if (!text().includes('Fixed sample inventory')) throw Error('missing inventory label');
    await reconnect('Fictional scanner stock');
    click('Change demo PDFs');
    await until(() => suggestion('Add all 8'), 'return to library');
    if (select('[aria-label="Select SCN-10"]').getAttribute('aria-pressed') !== 'true') throw Error('lost selection');
    click('Close document picker');
    await until(() => !select('#recruiter-heading'), 'cancel picker');
    if (!text().includes('Fictional scanner stock')) throw Error('lost active demo');
    click('Change demo PDFs');
    await until(() => suggestion('Add all 8'), 'bulk selection');
    await activate('Add all 8');
    await until(() => text().includes('40 active sections'), 'all PDFs');
    checkPanel();
    if (text().includes('Fictional scanner stock')) throw Error('old selection leaked');
    suggestion('How long does standard delivery').click();
    await until(() => select('[aria-expanded=false]'), 'demo source');
    select('[aria-expanded=false]').click();
    await until(() => text().includes('Sample delivery clause'), 'demo excerpt');
    click('Exit recruiter demo');
    await until(() => text().includes('Workspace stock only') && !text().includes('Sample delivery'), 'restore workspace');
    if (text().includes('Fictional scanner stock') || !select('dialog').open) throw Error('workspace isolation');
    if (text().includes('Gemini processes your questions') || text().includes('Last 12 questions')) throw Error('old notices');
    expireAfter = admin ? 86400 : 45;
    click('Upload PDFs');
    await until(() => select('input[type=file]'), 'upload picker');
    if (!text().includes('Gemini processes document text') || !text().includes('private supplier agreements'))
      throw Error('missing upload privacy notice');
    uploads = [];
    async function choose(...names) {
      const files = new DataTransfer();
      for (const name of names) files.items.add(new File(['%PDF-1'], name, { type: 'application/pdf' }));
      const picker = select('input[type=file]');
      picker.files = files.files;
      picker.dispatchEvent(new Event('change', { bubbles: true }));
      await until(() => !suggestion('Upload and chat')?.disabled && select('[aria-label="Remove ' + names[0] + '"]'), 'add files');
    }
    await choose('one.pdf');
    if (!admin) await choose('two.pdf');
    let uploadProbe;
    probe = ({ signal }) => new Promise(resolve => { uploadProbe = { signal, resolve }; });
    suggestion('Upload and chat').click();
    await until(() => uploadProbe && suggestion('Cancel'), 'upload readiness');
    checkPendingDialog();
    if (select('.mira-connecting') || text().includes('Connecting')) throw Error('premature upload status');
    suggestion('Cancel').click();
    await until(() => uploadProbe.signal.aborted && suggestion('Upload and chat'), 'cancel upload readiness');
    uploadProbe.resolve(new Response(null, { status: 204 }));
    probe = null;
    if (uploads.length || !select('[aria-label="Remove one.pdf"]')) throw Error('pending upload was lost');
    suggestion('Upload and chat').click();
    await until(() => suggestion('What are the main points'), 'uploaded chat');
    if (admin) {
      click('Upload PDFs');
      await until(() => select('[aria-label="Remove one.pdf"]'), 'retained attachment');
      await choose('two.pdf', 'three.pdf');
      await until(() => select('input[type=file]').disabled, 'three PDF limit');
      click('Remove three.pdf');
      await until(() => !select('[aria-label="Remove three.pdf"]'), 'remove queued');
      suggestion('Upload and chat').click();
      await until(() => !select('input[type=file]') && text().includes('two.pdf'), 'incremental upload');
    }
    if (uploads.join() !== 'one.pdf,two.pdf') throw Error('PDF replaced or reindexed');
    checkPanel();
    privacy();
    suggestion('What are the main points').click();
    await until(() => text().includes('Selected PDF answer'), 'selected PDFs');
    select('[aria-expanded=false]').click();
    await until(() => text().includes('Terms in PDF'), 'PDF source');
    const before = checks;
    await reconnect('Selected PDF answer');
    if (checks !== before + 1) throw Error('missing attachment verification');
    click('Manage attached PDFs');
    await until(() => select('[aria-label="Remove two.pdf"]'), 'existing files');
    click('Delete two.pdf');
    await until(() => suggestion('Confirm deletion'), 'explicit deletion confirmation');
    if (admin) {
      suggestion('Confirm deletion').click();
      await until(() => text().includes('Storage cleanup is pending'), 'revocation disclosure');
      if (text().includes('Selected PDF answer')) throw Error('revoked chat retained');
    } else {
      suggestion('Cancel').click();
      await until(() => !select('[aria-label="Remove two.pdf"]').disabled, 'detach after cancellation');
      click('Remove two.pdf');
      await until(() => !suggestion('Apply selection').disabled, 'removal enabled');
      suggestion('Apply selection').click();
    }
    await until(() => !select('input[type=file]') && text().includes('1 of 3 PDFs'), 'removed existing PDF');
    if (uploads.length !== 2 || (!admin && !text().includes('Selected PDF answer'))) throw Error('lost thread or reindexed');
    if (admin) {
      const now = Date.now;
      flushSync(() => window.dispatchEvent(new Event('offline')));
      Date.now = () => now() + 121000;
      flushSync(() => document.dispatchEvent(new Event('visibilitychange')));
      Date.now = now;
      if (text().includes('Selected PDF answer') || text().includes('Workspace stock only') ||
          select('[aria-label="Manage attached PDFs"]')) throw Error('PDF grace after sleep');
      flushSync(() => window.dispatchEvent(new Event('online')));
      await until(() => !select('input').disabled, 'PDF grace expired');
      click('Close assistant');
      continue;
    }
    const beforeSleep = Date.now;
    flushSync(() => window.dispatchEvent(new Event('offline')));
    Date.now = () => beforeSleep() + 46000;
    flushSync(() => document.dispatchEvent(new Event('visibilitychange')));
    Date.now = beforeSleep;
    if (text().includes('Selected PDF answer') || !text().includes('Workspace stock only'))
      throw Error('file must expire before grace');
    flushSync(() => window.dispatchEvent(new Event('online')));
    await until(() => !select('input').disabled, 'file expired reconnect');
    await until(() => text().includes('Workspace stock only') && !text().includes('Terms in PDF'), 'exit PDFs');
    click('Close assistant');
  }
  const show = offline => flushSync(() => root.render(<ThemeProvider>
    <ChatHistory user={fixtureUser()}>
      <Conversation mode={window.chatMode} request={request} admin offline={offline} pending={2} />
    </ChatHistory>
    <ThemeSelector />
  </ThemeProvider>));
  show(false);
  click('Ask MIRA');
  if (window.chatMode === 'gemini' && !text().includes('Questions go to Gemini')) throw Error('provider notice');
  if (!text().includes('2 local changes pending')) throw Error('pending');
  // Advance only the connection delay. Keep browser events and operation deadlines real.
  const schedule = window.setTimeout;
  let resume;
  let probes = 0;
  let initial = operations;
  const question = 'How much stock is left for SKU A?';
  const unavailable = () => new Response(null, { status: 503 });
  try {
    window.setTimeout = (callback, delay, ...args) => {
      if (callback.name !== 'resumeProbe') return schedule(callback, delay, ...args);
      resume = callback;
      return 0;
    };
    let first;
    probe = () => new Promise(resolve => { probes++; first = resolve; });
    suggestion('How much stock').click();
    await until(() => first && suggestion('Cancel') && text().includes(question), 'initial readiness');
    const thinking = select('.mira-progress');
    if (!thinking?.querySelector('.lucide-bot') || thinking.textContent !== 'Thinking...' ||
        thinking.contains(suggestion('Cancel')) || getComputedStyle(thinking).animationName !== 'none' ||
        getComputedStyle(thinking.querySelector('.lucide-bot')).animationName !== 'none' ||
        getComputedStyle(thinking.querySelector('span')).animationName !==
          (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'mira-blink'))
      throw Error('thinking indicator');
    if (select('.mira-connecting') || text().includes('Connecting to MIRA') ||
        text().includes('Retry 1 of 10')) throw Error('premature connection status');
    first(unavailable());
    await until(() => resume && text().includes('Connecting to MIRA'), 'first failure');
    if (text().includes('Retry 1 of 10')) throw Error('early retry counter');
    const messages = ['MIRA is waking up...', 'Hang tight, MIRA is coming online...',
      'Still connecting, thanks for your patience...', 'MIRA is taking a little longer than usual...',
      'Making a final effort to connect...'];
    const advance = () => {
      const callback = resume;
      resume = null;
      callback();
    };
    for (let i = 1; i <= 10; i++) {
      let finish;
      probe = () => new Promise(resolve => { probes++; finish = resolve; });
      advance();
      await until(() => finish && text().includes('Retry ' + i + ' of 10'), 'retry ' + i);
      if (!text().includes(messages[Math.floor((i - 1) / 2)]) || !select('input').disabled ||
          !text().includes(question) || select('.mira-progress') || operations !== initial) throw Error('retry state');
      finish(unavailable());
      if (i < 10) await until(() => resume, 'retry interval');
    }
    await until(() => suggestion('Try Again'), 'manual retry');
    if (probes !== 11 || operations !== initial || !text().includes(question) ||
        select('.mira-welcome') || select('input').value !== question) throw Error('retry budget');
    let manual = 0;
    probe = async () => ++manual === 11 ? new Response(null, { status: 204 }) : unavailable();
    const retryButton = suggestion('Try Again');
    retryButton.click();
    retryButton.click();
    for (let retry = 1; retry <= 10; retry++) {
      await until(() => resume, 'manual retry interval');
      advance();
    }
    await until(() => text().includes('5 units'), 'manual recovery on last retry');
    if (manual !== 11 || operations !== initial + 1 || document.querySelectorAll('article').length !== 1)
      throw Error('manual recovery duplicate');
    initial = operations;
    click('New chat');
    await until(() => suggestion('How much stock'), 'reset after recovery');
    probe = async () => unavailable();
    suggestion('How much stock').click();
    await until(() => resume, 'cancel scenario started');
    advance();
    await until(() => resume && text().includes('Retry 1 of 10'), 'cancel retry');
    suggestion('Cancel').click();
    await until(() => select('input').value === question && !select('input').disabled, 'cancel restores draft');
    advance();
    if (operations !== initial) throw Error('cancel dispatched');
    suggestion('How much stock').click();
    await until(() => resume, 'offline retry');
    show(true);
    advance();
    show(false);
    await until(() => !select('input').disabled, 'reconnected after retry');
    if (operations !== initial || select('input').value !== question) throw Error('offline retry draft');
    let later;
    probe = ({ signal }) => new Promise(resolve => { later = { resolve, signal }; });
    suggestion('How much stock').click();
    await until(() => later, 'pending readiness');
    click('New chat');
    await until(() => later.signal.aborted, 'reset abort');
    later.resolve(new Response(null, { status: 204 }));
    await new Promise(resolve => schedule(resolve, 30));
    if (operations !== initial || select('article')) throw Error('late readiness');
    // Leave a real retry in flight, then replace the authenticated history boundary.
    probe = async () => unavailable();
    suggestion('How much stock').click();
    await until(() => resume, 'workspace change schedule');
    later = null;
    probe = ({ signal }) => new Promise(resolve => { later = { resolve, signal }; });
    advance();
    await until(() => later && text().includes('Retry 1 of 10'), 'workspace change retry');
    window.chatOrganization = 'other';
    show(false);
    if (!later.signal.aborted) throw Error('workspace switch did not abort');
    later.resolve(new Response(null, { status: 204 }));
    delete window.chatOrganization;
    show(false);
    click('Ask MIRA');
    await new Promise(resolve => schedule(resolve, 30));
    if (operations !== initial || select('article') || select('input').value) throw Error('workspace retry leaked');
  } finally {
    window.setTimeout = schedule;
    probe = null;
  }
  suggestion('How much stock').click();
  await until(() => select('[role=status]'), 'loading');
  await until(() => text().includes('5 units'), 'product');
  if (operations !== initial + 1) throw Error('duplicate operation');
  function checkHeading(expected) {
    const article = select('.mira-log article:last-of-type');
    if (article.querySelector('div > p')?.textContent !== expected || article.textContent.includes('MIRA'))
      throw Error('expected reply heading ' + expected);
  }
  checkHeading('Inventory lookup');
  click('Close assistant');
  await until(() => !select('dialog').open, 'close');
  click('Ask MIRA');
  if (!text().includes('5 units')) throw Error('history');
  click('New chat');
  await until(() => suggestion('How long'), 'reset');
  suggestion('How long').click();
  await until(() => select('[aria-expanded=false]'), 'citation');
  checkHeading('Agreement search');
  select('[aria-expanded=false]').click();
  await until(() => select('blockquote')?.textContent.includes('10 calendar days'), 'excerpt');
  mode = 'revoked';
  select('[aria-expanded=true]').click();
  await until(() => !select('blockquote'), 'collapse');
  const type = value => {
    const input = select('input');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  type('Check again');
  await until(() => !select('[aria-label="Send question"]').disabled, 'can send');
  click('Send question');
  await until(() => text().includes('Access changed') && !select('article'), 'revocation');
  mode = 'normal';
  suggestion('Which low-stock').click();
  await until(() => document.querySelectorAll('[aria-expanded=false]').length === 3, 'hybrid sources');
  checkHeading('Agreement search + Inventory lookup');
  const uncertainty = 'uncertain whether';
  if (!text().includes(uncertainty) || !text().includes('Within 7 days') ||
      !text().includes('Over 7 days')) throw Error('hybrid comparison');
  mode = 'delayed';
  for (const button of document.querySelectorAll('[aria-expanded=false]')) button.click();
  await until(() => document.querySelectorAll('blockquote').length === 3, 'three simultaneous sources');
  select('[aria-expanded=true]').click();
  await until(() => document.querySelectorAll('blockquote').length === 2, 'independent collapse');
  if (sourceRequests) throw Error('unexpected source fetch');
  type('Another stock question');
  await until(() => !select('[aria-label="Send question"]').disabled, 'send enabled');
  click('Send question');
  await until(() => pendingQuestion && select('article:last-of-type [role=status]'), 'pending question');
  const loading = select('article:last-of-type [role=status]');
  const appearance = select('[aria-label="Appearance"]');
  const count = operations;
  const swatch = document.createElement('span');
  document.body.append(swatch);
  function checkColor(element, property, token) {
    swatch.style.color = 'var(--' + token + ')';
    if (getComputedStyle(element)[property] !== getComputedStyle(swatch).color)
      throw Error('MIRA theme mismatch for ' + token);
  }
  for (const value of ['dark', 'light', 'system']) {
    appearance.value = value;
    appearance.dispatchEvent(new Event('change', { bubbles: true }));
    await until(() => document.documentElement.dataset.theme ===
      (value === 'system' ? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light') : value),
    'appearance during chat');
    if (!loading.isConnected || pendingQuestion.signal.aborted || operations !== count ||
        getComputedStyle(select('.mira')).colorScheme !== document.documentElement.dataset.theme)
      throw Error('appearance interrupted chat');
    checkColor(select('.mira'), 'backgroundColor', 'surface');
    checkColor(select('.mira-source'), 'backgroundColor', 'selected');
    checkColor(select('blockquote'), 'color', 'heading');
    checkColor(loading, 'color', 'accent');
    checkColor(loading.closest('article').querySelector('p'), 'backgroundColor', 'brand');
    for (const region of ['.mira-header', '.mira-log', '.mira-compose']) {
      const node = select(region);
      if (node.scrollWidth > node.clientWidth + 1) throw Error('Overflow in ' + region);
    }
  }
  swatch.remove();
  if (!loading.querySelector('.lucide-bot') || loading.textContent.includes('MIRA') ||
      loading.textContent.includes('Thinking...')) throw Error('loading identity');
  const progress = loading.querySelector('.mira-progress');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cancel = loading.querySelector('button');
  if (!progress?.querySelector('.lucide-bot') || !progress.textContent.includes('Checking') ||
      progress.contains(cancel) || getComputedStyle(cancel).animationName !== 'none') throw Error('loading group');
  const original = progress.dataset.animation;
  if (!['sweep', 'blink'].includes(original)) throw Error('unknown animation');
  progress.dataset.animation = 'sweep';
  const message = progress.querySelector('span');
  const sweep = message.getAnimations().find(animation => animation.animationName === 'mira-sweep');
  if (reduced) {
    if (sweep) throw Error('reduced sweep motion');
  } else {
    if (sweep?.effect.getTiming().iterations !== Infinity) throw Error('continuous sweep');
    sweep.pause();
    const positions = [0, 0.5, 0.99].map(fraction => {
      sweep.currentTime = sweep.effect.getTiming().duration * fraction;
      return parseFloat(getComputedStyle(message).maskPosition);
    });
    if (!(positions[0] > positions[1] && positions[1] > positions[2])) throw Error('sweep direction');
  }
  progress.dataset.animation = 'blink';
  const blink = progress.getAnimations().find(animation => animation.animationName === 'mira-blink');
  if (reduced) {
    if (blink) throw Error('reduced motion');
  } else {
    if (blink?.effect.getTiming().iterations !== Infinity) throw Error('continuous loading animation');
    const duration = blink.effect.getTiming().duration;
    blink.pause();
    for (const fraction of [0, 0.5, 1]) {
      blink.currentTime = duration * fraction;
      const opacity = Number(getComputedStyle(progress).opacity);
      if ((fraction === 0.5 ? opacity >= 0.5 : opacity !== 1) || getComputedStyle(cancel).opacity !== '1')
        throw Error('loading opacity');
    }
    blink.play();
  }
  progress.dataset.animation = original;
  if (select('input').value || !select('article:last-of-type').textContent.includes('Another stock question'))
    throw Error('optimistic question missing');
  show(true);
  if (!pendingQuestion.signal.aborted) throw Error('ask abort');
  await until(() => /^01:\d{2}$/.test(select('[role=timer]')?.textContent), 'live countdown tick');
  mode = 'normal';
  show(false);
  await until(() => select('[aria-expanded=false]') && !select('input').disabled, 'source reconnect');
  pendingQuestion.resolve(Response.json({ text: 'Late answer', sources: [], products: [] }));
  await new Promise(resolve => setTimeout(resolve, 20));
  if (text().includes('Late answer')) throw Error('late answer');
  click('New chat');
  await until(() => suggestion('How much stock'), 'second reset');
  for (const [status, label] of [['insufficient', 'Insufficient evidence'], ['denied', 'Request declined']]) {
    mode = status;
    suggestion('How much stock').click();
    await until(() => text().includes(label), label);
    click('New chat');
    await until(() => suggestion('How much stock'), 'reset after ' + status);
  }
  mode = 'limited';
  suggestion('How much stock').click();
  await until(() => text().includes('about 2 min'), 'quota guidance');
  mode = 'delayed';
  pendingQuestion = null;
  suggestion('How much stock').click();
  await until(() => pendingQuestion && suggestion('Cancel'), 'cancel action');
  suggestion('Cancel').click();
  await until(() => pendingQuestion.signal.aborted && select('input').value.startsWith('How much'), 'restore draft');
  mode = 'failure';
  const beforeFailure = operations;
  suggestion('How much stock').click();
  await until(() => text().includes('MIRA is unavailable'), 'error');
  if (operations !== beforeFailure + 1 || suggestion('Try Again')) throw Error('ambiguous failure replay');
  mode = 'unsafe';
  suggestion('How much stock').click();
  await until(() => select('article strong')?.textContent === 'Safe', 'markdown');
  if (select('article td')?.textContent !== 'A' || select('pre code')?.textContent !== '<img>') throw Error('safe blocks');
  if (select('article img, article a')) throw Error('unsafe markup');
  show(true);
  await until(() => text().includes('Reconnect') && select('article strong') && select('input').disabled, 'offline');
  const stock = async url => url === '/api/ai/ready' ? new Response(null, { status: 204 }) : Response.json({
    text: 'Low-stock products', products: [{ name: 'Example', sku: 'ABC', currentStock: 3, minimumStock: 5 }],
    sources: [], retrieved: new Date().toISOString()
  });
  flushSync(() => root.render(<ChatHistory key="inventory" user={fixtureUser()}>
    <Conversation mode="inventory" request={stock} admin={false} offline={false} pending={0} />
  </ChatHistory>));
  click('Ask MIRA');
  if (text().includes('Sample workspace') || suggestion('Show inventory summary')) throw Error('workspace mode');
  suggestion('List low stock').click();
  await until(() => text().includes('3 units') && text().includes('Retrieved at'), 'inventory card');
  for (const org of ['A', 'B', 'A']) {
    window.chatOrganization = org;
    renderWorkspace();
    click('Ask MIRA');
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
    await until(() => text().includes('Private answer A'), 'new history');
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
    await until(() => text().includes('Private answer A'), 'fresh chat after sleep');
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
