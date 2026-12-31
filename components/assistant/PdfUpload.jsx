'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { ConnectionError, ConnectionStatus, useConnection } from './Connection';
import { rateLimitMessage } from './rateLimit';
import { FileUp, X } from 'lucide-react';

function encode(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(file);
  });
}

const errors = {
  400: 'Choose a valid PDF with a shorter filename.',
  422: 'Use a shorter, non-sensitive text PDF without forms, links, scans or passwords.',
  424: 'PDF storage is not configured. Contact the workspace operator.',
  429: 'Upload limit reached. Please try again later.'
};

export default function PdfUpload({ request, attached = [], onReady, onAccessLost, onRevoked, close }) {
  const dialog = useRef(null);
  const active = useRef(null);
  const [files, setFiles] = useState(attached);
  const queued = files.filter(file => !file.document);
  const ready = files.filter(file => file.document);
  const unchanged = !queued.length && files.length === attached.length;
  const [confirm, setConfirm] = useState(null);
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const { attempt, connect, setAttempt } = useConnection(request, setError, onAccessLost);

  useLayoutEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => {
      active.current?.abort();
      node.close();
    };
  }, []);

  function select(list) {
    if (!list.length) return;
    const next = [...files, ...list];
    if (next.length > 3 || list.some(file =>
      !/\.pdf$/i.test(file.name) || file.name.length > 120 || !file.size || file.size > 2097152)) {
      setError('Choose up to 3 PDFs, each up to 2 MB with a name up to 120 characters.');
      return;
    }
    if (new Set(next.map(file => (file.filename ?? file.name).toLowerCase())).size !== next.length) {
      setError('Each PDF needs a different filename. Remove the existing file first to replace it.');
      return;
    }
    setError('');
    setFiles(next);
  }

  async function revoke(file) {
    if (active.current || !navigator.onLine) return;
    const controller = new AbortController();
    active.current = controller;
    setProgress('Preparing…');
    setError('');
    try {
      if (!await connect(controller) || controller.signal.aborted) return;
      setProgress('Revoking access…');
      const response = await request('/api/ai/chat', {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000)]),
        body: JSON.stringify({ revoke: file.document })
      });
      controller.signal.throwIfAborted();
      if ([401, 403, 409].includes(response.status)) return onAccessLost();
      if (response.status === 429) return setError(rateLimitMessage(response));
      if (response.status === 410) return onRevoked(file.document, 'PDF is no longer accessible.');
      if (!response.ok) throw Error();
      const result = await response.json();
      controller.signal.throwIfAborted();
      if (!result.revoked) throw Error();
      onRevoked(file.document, result.deleted ? 'Temporary PDF records deleted.' :
        'Access revoked. Storage cleanup is pending.');
    } catch {
      if (!controller.signal.aborted) onRevoked(file.document, 'Removal could not be confirmed. PDF detached locally.');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setProgress('');
      }
    }
  }

  async function upload() {
    if (!files.length || active.current || !navigator.onLine) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    const results = [...ready];
    try {
      if (queued.length) {
        setProgress('Preparing…');
        if (!await connect(controller) || controller.signal.aborted) return;
      }
      for (const file of queued) {
        setProgress('Indexing ' + (results.length + 1) + ' of ' + files.length + '…');
        const pdf = await encode(file);
        controller.signal.throwIfAborted();
        const response = await request('/api/ai/chat', {
          method: 'POST', cache: 'no-store',
          headers: { 'Content-Type': 'application/json', 'X-Inventrix-Upload': 'pdf' },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(40000)]),
          body: JSON.stringify({ filename: file.name, pdf })
        });
        controller.signal.throwIfAborted();
        if ([401, 403, 409].includes(response.status)) return onAccessLost();
        if (!response.ok) {
          setError(file.name + ' — ' + (response.status === 429 ? rateLimitMessage(response) : errors[response.status] || 'Indexing failed. Please retry.'));
          return;
        }
        results.push(await response.json());
        controller.signal.throwIfAborted();
        const indexed = results.at(-1);
        setFiles(old => old.map(entry => entry === file ? indexed : entry));
      }
      onReady(results);
    } catch {
      if (!controller.signal.aborted) setError('Could not finish indexing. Check your connection and retry.');
    } finally {
      if (active.current === controller) {
        active.current = null;
        setProgress('');
      }
    }
  }

  return <dialog ref={dialog} aria-labelledby="pdf-title" onCancel={event => confirm && progress ? event.preventDefault() : close()}
    className="fixed inset-0 m-auto w-[92%] max-w-md rounded-dialog bg-surface p-6 text-sm text-heading shadow-popover backdrop:bg-overlay">
    <div className="flex items-center gap-2">
      <FileUp className="text-accent" size={20} />
      <h2 id="pdf-title" className="flex-1 text-lg font-bold">Ask MIRA about PDFs</h2>
      <button aria-label="Close PDF upload" disabled={!!confirm && !!progress} onClick={close} className="rounded-control p-2 hover:bg-selected"><X size={18} /></button>
    </div>
    <p className="my-3 leading-5">Add up to 3 text PDFs together or one at a time. Each can have up to 24 pages and 2 MB. Scans and protected files are unsupported.</p>
    <p className="mb-4 rounded-panel bg-warning-soft text-warning p-3 text-xs leading-5">
      <strong>Use fictional PDFs only.</strong> Gemini processes document text for search and may receive questions and selected evidence.
      {' '}Exclude personal data, passwords, API keys, sensitive financial data, confidential business information and private supplier agreements.
      {' '}Qdrant sections are searchable for up to 24 hours in this login and workspace. Closing the chat or using × only detaches a file. Delete revokes access and requests removal. Physical cleanup may be delayed while the service sleeps or storage is unavailable. Provider retention policies apply separately.
    </p>
    <input type="file" multiple accept=".pdf,application/pdf" aria-label="Select PDFs" disabled={!!confirm || !!progress || files.length === 3}
      className="w-full rounded-panel border border-dashed border-control p-3 file:mr-2 file:font-semibold file:text-accent"
      onChange={event => { select([...event.target.files]); event.target.value = ''; }} />
    <p className="mt-3 font-medium">{files.length} of 3 PDFs selected</p>
    <ul className="my-3 space-y-2 text-xs">
      {files.map(file => {
        const name = file.filename ?? file.name;
        return <li key={name} className="flex items-center gap-2 rounded-panel border border-edge px-2">
          <span className="min-w-0 flex-1 break-words">{name}</span>
          <span className="rounded-md bg-selected px-2 py-1">{file.document ? 'Indexed' : 'Queued'}</span>
          {attached.some(entry => entry.document === file.document) &&
            <button disabled={!!progress} className="text-danger underline" aria-label={'Delete ' + name}
              onClick={() => { setConfirm(file); setError(''); }}>Delete</button>}
          <button disabled={!!confirm || !!progress} aria-label={'Remove ' + name} className="rounded-control p-3 hover:bg-selected"
            onClick={() => { setFiles(old => old.filter(entry => entry !== file)); setError(''); }}><X size={16} /></button>
        </li>;
      })}
    </ul>
    {confirm && <div className="mb-3 rounded-control bg-danger-soft text-danger p-3 text-xs">
      Delete {confirm.filename} from temporary storage and clear this PDF conversation?
      <div className="mt-2 flex gap-4">
        <button disabled={!!progress} className="font-semibold text-danger" onClick={() => revoke(confirm)}>Confirm deletion</button>
        {!progress && <button onClick={() => { setConfirm(null); setError(''); }}>Cancel</button>}
      </div>
    </div>}
    {attempt !== null && <ConnectionStatus vectorizing={!confirm} attempt={attempt} cancel={() => {
      active.current?.abort();
      active.current = null;
      setAttempt(null);
      setProgress('');
    }} />}
    <ConnectionError error={error} retry={confirm ? () => revoke(confirm) : upload} />
    {error && ready.length > 0 && queued.length > 0 && <button className="mb-3 text-accent underline"
      onClick={() => onReady(ready)}>Use indexed files only</button>}
    <button onClick={upload} disabled={!files.length || unchanged || !!progress || !!confirm}
      className="w-full rounded-panel bg-brand p-3 font-semibold text-on-brand hover:bg-brand-hover disabled:opacity-50">
      <span aria-live="polite">{progress || (queued.length ? 'Upload and chat' : 'Apply selection')}</span>
    </button>
  </dialog>;
}
