'use client';

import { useLayoutEffect, useRef, useState } from 'react';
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

export default function PdfUpload({ request, attached = [], onReady, onAccessLost, close }) {
  const dialog = useRef(null);
  const active = useRef(null);
  const [files, setFiles] = useState(attached);
  const queued = files.filter(file => !file.document);
  const ready = files.filter(file => file.document);
  const unchanged = !queued.length && files.length === attached.length;
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');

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

  async function upload() {
    if (!files.length || active.current || !navigator.onLine) return;
    const controller = new AbortController();
    active.current = controller;
    setError('');
    const results = [...ready];
    try {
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
          setError(file.name + ' — ' + (errors[response.status] || 'Indexing failed. Please retry.'));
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
      active.current = null;
      setProgress('');
    }
  }

  return <dialog ref={dialog} aria-labelledby="pdf-title" onCancel={close}
    className="fixed inset-0 m-auto w-[92%] max-w-md rounded-2xl bg-white p-6 text-sm text-slate-900 shadow-xl backdrop:bg-slate-950/40">
    <div className="flex items-center gap-2">
      <FileUp className="text-indigo-600" size={20} />
      <h2 id="pdf-title" className="flex-1 text-lg font-bold">Ask about PDFs</h2>
      <button aria-label="Close PDF upload" onClick={close} className="rounded-lg p-2 hover:bg-slate-100"><X size={18} /></button>
    </div>
    <p className="my-3 leading-5">Add up to 3 text PDFs together or one at a time. Each can have up to 24 pages and 2 MB. Scans and protected files are unsupported.</p>
    <p className="mb-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-950">
      <strong>Use fictional PDFs only.</strong> Gemini processes document text for search and may receive questions and selected evidence.
      {' '}Exclude personal data, passwords, API keys, sensitive financial data, confidential business information and private supplier agreements.
      {' '}Qdrant sections are searchable for up to 24 hours in this login and workspace. Closing the chat detaches them.
    </p>
    <input type="file" multiple accept=".pdf,application/pdf" aria-label="Select PDFs" disabled={!!progress || files.length === 3}
      className="w-full rounded-xl border border-dashed border-indigo-300 p-3 file:mr-2 file:font-semibold file:text-indigo-700"
      onChange={event => { select([...event.target.files]); event.target.value = ''; }} />
    <p className="mt-3 font-medium">{files.length} of 3 PDFs selected</p>
    <ul className="my-3 space-y-2 text-xs">
      {files.map(file => {
        const name = file.filename ?? file.name;
        return <li key={name} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 break-words">{name}</span>
          <span>{file.document ? 'Indexed' : 'Queued'}</span>
          <button disabled={!!progress} aria-label={'Remove ' + name} className="rounded p-1 hover:bg-slate-100"
            onClick={() => { setFiles(old => old.filter(entry => entry !== file)); setError(''); }}><X size={16} /></button>
        </li>;
      })}
    </ul>
    {error && <p role="alert" className="mb-3 break-words text-rose-700">{error}</p>}
    {error && ready.length > 0 && queued.length > 0 && <button className="mb-3 text-indigo-700 underline"
      onClick={() => onReady(ready)}>Use indexed files only</button>}
    <button onClick={upload} disabled={!files.length || unchanged || !!progress}
      className="w-full rounded-xl bg-indigo-600 p-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
      <span aria-live="polite">{progress || (queued.length ? 'Upload and chat' : 'Apply selection')}</span>
    </button>
  </dialog>;
}
