import { useState } from 'react';
import { Bot, FileInput, FileText, Sparkles } from 'lucide-react';
import { CONNECTION_FAILED, MAX_RETRIES, connectionMessage, probeUntilReady } from './recovery';
import { rateLimitMessage } from './rateLimit';

export function useConnection(request, setError, accessLost) {
  const [attempt, setAttempt] = useState(null);

  async function connect(controller) {
    const { signal } = controller;
    setAttempt('pending');
    try {
      const result = await probeUntilReady(request, signal, setAttempt);
      signal.throwIfAborted();
      if (!navigator.onLine) return false;
      if (result?.status === 204) return true;
      if ([401, 403, 409].includes(result?.status)) accessLost();
      else if (result?.status === 424) setError('MIRA is disabled or needs configuration. Contact your workspace operator.');
      else if (result?.status === 429) setError(rateLimitMessage(result));
      else setError(result ? 'MIRA is unavailable. Try again shortly.' : CONNECTION_FAILED);
    } catch {
      if (!signal.aborted) setError('Unable to verify the connection. Please try again.');
    } finally {
      if (!signal.aborted) setAttempt(null);
    }
    return false;
  }

  return { attempt, connect, setAttempt };
}

export function ConnectionStatus({ attempt, cancel, vectorizing = false, preparing = false }) {
  if (attempt === 'pending') {
    const Icon = preparing ? FileInput : vectorizing ? FileText : Bot;
    return <div className="flex items-center justify-between gap-2 text-accent" role="status">
      <span className="mira-progress flex items-center gap-2" data-animation="blink-text">
        <Icon size={21} aria-hidden className="shrink-0" />
        <span>{preparing ? 'Preparing...' : vectorizing ? 'Vectorizing...' : 'Thinking...'}</span>
      </span>
      <button type="button" className="px-2 text-accent underline" onClick={cancel}>Cancel</button>
    </div>;
  }
  return <div className="flex items-center gap-2 text-accent" role="status">
    <Sparkles className="mira-connecting shrink-0" size={20} aria-hidden />
    <div className="min-w-0 flex-1">
      <p className="mira-connection-message" key={connectionMessage(attempt)}>{connectionMessage(attempt)}</p>
      {attempt > 0 && <p className="text-xs text-muted">Retry {attempt} of {MAX_RETRIES}</p>}
    </div>
    <button type="button" className="px-2 underline" onClick={cancel}>Cancel</button>
  </div>;
}

export function ConnectionError({ error, retry }) {
  if (!error) return null;
  return <div role="alert" className="text-danger">
    {error}
    {error === CONNECTION_FAILED && retry &&
      <button type="button" className="ml-2 font-semibold underline" onClick={retry}>Try Again</button>}
  </div>;
}
