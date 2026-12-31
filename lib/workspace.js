// Only current organization profiles may open an encrypted inventory or restore a tab.
export function isInventoryProfile(user) {
  const id = value => typeof value === 'string' && /^[a-f0-9]{24}$/i.test(value);
  return user?.organizationAccount === true && id(user.id) && id(user.organizationId) &&
    (user.role === 'admin' || (user.role === 'staff' && user.permissions?.includes('view_inventory')));
}

// The browser's expected context is only a consistency check. It never grants access.
export function workspaceKey(user) {
  if (!user?.id || !user.organizationAccount) return '';
  return [user.id, user.organizationId || 'unselected',
    user.role || 'none', ...(user.permissions || [])].join(':');
}

export function workspaceChanged(request, user) {
  const expected = request?.headers?.get('X-Inventrix-Workspace');
  return expected != null && expected !== workspaceKey(user);
}

export function refreshInterval(seconds) {
  return Math.min(1800, Math.max(60, Number(seconds) || 300)) * 1000;
}

export function syncFailure(error) {
  if (error.status === 401) return 'authentication';
  if (error.status === 403) return 'permission';
  if (error.workspaceChanged) return 'workspace';
  if (error.capacity) return 'capacity';
  if (/^(QuotaExceeded|DatabaseClosed|InvalidState|Unknown|Security|Operation|Data|ReadOnly|TransactionInactive|OpenFailed|Constraint|Abort)Error$/.test(error.name)) return 'storage';
  return 'temporary';
}

export function refreshClock(interval, now = Date.now) {
  let next = 0, failures = 0;
  return {
    due: () => now() >= next,
    success() { failures = 0; next = now() + interval; },
    retry() {
      const delay = Math.min(interval, 5000 * 2 ** Math.min(failures++, 6));
      next = now() + delay;
      return delay;
    }
  };
}

export const pageSize = 250;
export const maxRows = 20000;
export const maxBytes = 32 * 1024 * 1024;

export async function loadInventory(request, signal) {
  const response = await request('/api/inventory/snapshot', { signal });
  if (!response.ok) throw Object.assign(new Error('Inventory request failed'), { status: response.status });
  const invalid = () => { throw new Error('Invalid inventory response'); };
  if (!response.body) invalid();
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const data = { products: [], movements: [] };
  let tail = '', bytes = 0, complete = false;
  try {
    for (;;) {
      signal.throwIfAborted();
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > maxBytes) throw Object.assign(new Error('Snapshot too large'), { capacity: true });
      const lines = (tail + decoder.decode(value, { stream: true })).split('\n');
      tail = lines.pop();
      for (const line of lines) {
        if (complete) invalid();
        const frame = JSON.parse(line);
        if (frame.error === 'capacity') throw Object.assign(new Error('Snapshot too large'), { capacity: true });
        if (frame.complete) {
          for (const key of Object.keys(data)) if (frame.complete[key] !== data[key].length) invalid();
          complete = true;
          continue;
        }
        const { key, offset, rows } = frame;
        if (!Object.hasOwn(data, key) || !Array.isArray(rows) || !rows.length || rows.length > pageSize ||
            offset !== data[key].length) invalid();
        if (offset + rows.length > maxRows) throw Object.assign(new Error('Snapshot too large'), { capacity: true });
        for (const row of rows) {
          if (typeof row?._id !== 'string' || !row._id ||
              (data[key].length && row._id >= data[key].at(-1)._id)) invalid();
          data[key].push(row);
        }
      }
    }
    if (!complete || tail || decoder.decode()) invalid();
  } finally {
    await reader.cancel().catch(() => {});
  }
  for (const [key, date] of [['products', 'createdAt'], ['movements', 'timestamp']]) {
    data[key].sort((a, b) => Date.parse(b[date]) - Date.parse(a[date]) || b._id.localeCompare(a._id));
  }
  return data;
}
