// Leave one complete probe timeout before the absolute 90 second deadline.
const schedule = [0, 3, 7, 12, 18, 25, 33, 45, 60, 78, 85];
export const MAX_RETRIES = schedule.length - 1;
export const RETRY_DELAY = 3000;
export const PROBE_TIMEOUT = 5000;
export const RECOVERY_LIMIT = 90000;
export const CONNECTION_FAILED = "MIRA couldn't connect. Please try again in a moment.";

const messages = [
  'MIRA is waking up...',
  'Hang tight, MIRA is coming online...',
  'Still connecting, thanks for your patience...',
  'MIRA is taking a little longer than usual...',
  'Making a final effort to connect...'
];

export function connectionMessage(attempt) {
  return attempt ? messages[Math.floor((attempt - 1) / 2)] : 'Connecting to MIRA...';
}

function wait(ms, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(function resumeProbe() {
      signal.removeEventListener('abort', stop);
      resolve();
    }, ms);
    function stop() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener('abort', stop, { once: true });
  });
}

function delayFor(hint) {
  if (!hint) return RETRY_DELAY;
  const delay = /^\d+$/.test(hint) ? Number(hint) * 1000 :
    hint.endsWith('GMT') ? Date.parse(hint) - Date.now() : NaN;
  return Number.isNaN(delay) ? RETRY_DELAY : Math.max(RETRY_DELAY, delay);
}

// Only readiness can be repeated. Never accept an operation or its payload here.
export async function probeUntilReady(request, signal, onAttempt) {
  const deadline = Date.now() + RECOVERY_LIMIT;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    signal.throwIfAborted();
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), Math.min(PROBE_TIMEOUT, remaining));
    let response;
    try {
      if (attempt > 0) onAttempt(attempt);
      response = await request('/api/ai/ready', {
        method: 'POST', cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([signal, timeout.signal])
      });
    } catch (error) {
      if (error.workspaceChanged) return new Response(null, { status: 409 });
      if (!timeout.signal.aborted && !(error instanceof TypeError) && error.name !== 'TimeoutError') throw error;
    } finally {
      clearTimeout(timer);
    }
    signal.throwIfAborted();
    if (Date.now() >= deadline) return null;
    if (timeout.signal.aborted) response = undefined;
    if (response && ![408, 502, 503, 504].includes(response.status)) return response;
    const elapsed = RECOVERY_LIMIT - (deadline - Date.now());
    const delay = Math.max(delayFor(response?.headers.get('Retry-After')),
      (schedule[attempt + 1] ?? 0) * 1000 - elapsed);
    if (attempt === MAX_RETRIES || Date.now() + delay >= deadline) return null;
    // Show connection copy only after a transient failure, before retry one.
    if (attempt === 0) onAttempt(0);
    await wait(delay, signal);
  }
  return null;
}
