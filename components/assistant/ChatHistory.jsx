'use client';

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { workspaceKey } from '@/lib/workspace';

export const OFFLINE_GRACE_MS = 120_000;
const History = createContext(null);

function identity(user) {
  return JSON.stringify([workspaceKey(user), user?.membershipId, user?.selectionId]);
}

// Keep the history above the temporary loading screen shown by NextAuth update().
// A different workspace, grant or login always gets a new instance.
export function ChatHistory({ user, children }) {
  const scope = identity(user);
  return <ScopedHistory key={scope} scope={scope} expires={user?.expires}>{children}</ScopedHistory>;
}

function ScopedHistory({ scope, expires, children }) {
  const [thread, setThread] = useState(null);
  const [turns, setTurns] = useState([]);
  const [deadline, setDeadline] = useState(null);
  const [seconds, setSeconds] = useState(0);
  const [denied, setDenied] = useState(false);
  const [networkDown, setNetworkDown] = useState(false);
  const open = useRef(false);

  const fileExpiry = thread?.files && Math.min(...thread.files.map(file => file.expires * 1000));
  useLayoutEffect(() => {
    const sessionExpiry = expires ? Date.parse(expires) : Infinity;
    let timer;
    function check() {
      clearTimeout(timer);
      const now = Date.now();
      if (!(sessionExpiry > now)) {
        setDenied(true);
        setTurns([]);
        setThread(null);
        return;
      }
      if (fileExpiry && now >= fileExpiry) {
        setThread(null);
        return;
      }
      const next = Math.min(sessionExpiry, fileExpiry ?? Infinity);
      if (Number.isFinite(next)) timer = setTimeout(check, Math.min(next - now, 2147483647));
    }
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
      window.removeEventListener('focus', check);
    };
  }, [expires, fileExpiry]);

  const disconnect = useCallback(() => {
    const end = Date.now() + OFFLINE_GRACE_MS;
    setDeadline(current => current ?? end);
  }, []);

  useEffect(() => {
    function down() {
      setNetworkDown(true);
      disconnect();
    }
    const up = () => setNetworkDown(false);
    const clear = () => {
      open.current = false;
      setThread(null);
      setTurns([]);
    };
    if (!navigator.onLine) down();
    window.addEventListener('offline', down);
    window.addEventListener('online', up);
    window.addEventListener('pagehide', clear);
    return () => {
      window.removeEventListener('offline', down);
      window.removeEventListener('online', up);
      window.removeEventListener('pagehide', clear);
    };
  }, [disconnect]);

  // Background tabs can miss timer callbacks. Recompute from the original
  // deadline on resume and before accepting any session response.
  useLayoutEffect(() => {
    if (!deadline) return;
    let timer;
    function tick() {
      clearTimeout(timer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        setTurns([]);
        setThread(null);
        setDeadline(0);
        setSeconds(0);
        return;
      }
      setSeconds(Math.ceil(remaining / 1000));
      timer = setTimeout(tick, (remaining - 1) % 1000 + 1);
    }
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [deadline]);

  return <History.Provider value={{ scope, turns, setTurns, thread, setThread, open, networkDown, disconnect,
    deadline, setDeadline, seconds, denied, setDenied }}>{children}</History.Provider>;
}

export function useChatHistory(disconnected, request) {
  const { scope, turns, setTurns, thread, setThread, open, networkDown, disconnect, deadline, setDeadline,
    seconds, denied, setDenied } = useContext(History);
  const [failed, setFailed] = useState(false);
  const offline = disconnected || networkDown;
  const checking = !offline && deadline !== null && !denied;

  useLayoutEffect(() => {
    if (offline) {
      disconnect();
      setFailed(false);
    }
  }, [offline, disconnect]);

  useEffect(() => {
    if (!checking || failed || !navigator.onLine) return;
    const controller = new AbortController();
    async function verify() {
      try {
        const response = await request('/api/auth/session', {
          cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)])
        });
        const revoked = [401, 403, 409].includes(response.status);
        if (!response.ok && !revoked) throw Error('Session unavailable');
        const session = revoked ? null : await response.json();
        if (controller.signal.aborted || !navigator.onLine) return;
        let valid = session?.user?.organizationAccount && session.user.membershipId &&
          identity(session.user) === scope && Date.parse(session.expires) > Date.now();
        if (valid && session.user.expires) valid = Date.parse(session.user.expires) > Date.now();
        if (valid && thread && Date.now() < deadline) {
          const body = thread.files ? { documents: thread.files.map(file => file.document), verify: true }
            : { demo: thread.ready, prepare: true };
          const check = await request('/api/ai/chat', {
            method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]), body: JSON.stringify(body)
          });
          if (controller.signal.aborted || !navigator.onLine) return;
          if ([401, 403, 409].includes(check.status)) valid = false;
          else if ([404, 410, 424].includes(check.status)) setThread(null);
          else {
            if (!check.ok) throw Error('Attachment check unavailable');
            const data = await check.json();
            if (controller.signal.aborted || !navigator.onLine) return;
            if (thread.files ? data.verified !== true || thread.files.some(f => f.expires * 1000 <= Date.now())
              : data.ready?.join() !== thread.ready.join() || data.inventorySource !== thread.inventorySource)
              setThread(null);
          }
        }
        if (controller.signal.aborted || !navigator.onLine) return;
        if (!valid || Date.now() >= deadline) {
          setTurns([]);
          setThread(null);
        }
        if (!valid) setDenied(true);
        setDeadline(null);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void verify();
    return () => controller.abort();
  }, [checking, failed, deadline, request, scope, setDeadline, setDenied, setTurns, thread, setThread]);

  const countdown = [Math.floor(seconds / 60), seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
  return { turns, setTurns, thread, setThread, open, countdown, expired: deadline === 0, checking,
    denied, failed, retry: () => setFailed(false), blocked: offline || checking || denied };
}
