import { isInventoryProfile, workspaceKey } from './workspace.js';

const record = 'inventrix.tab.v2';
export const epoch = 'inventrix.epoch';
export const logoutPending = 'inventrix.logout';

export function forgetTab() {
  try {
    sessionStorage.removeItem(record);
    sessionStorage.removeItem('inventrix.tab.v1');
  } catch { /* Storage may be disabled. */ }
}

export function invalidateTabs() {
  forgetTab();
  try { localStorage.setItem(epoch, crypto.randomUUID()); }
  catch { /* Offline unlock is unavailable without shared storage. */ }
}

export function rememberTab(session, keys, hours = 24) {
  const { user } = session;
  const duration = Number(hours);
  const verifiedAt = Date.now();
  const expires = new Date(Math.min(Date.parse(session.expires),
    verifiedAt + (Number.isFinite(duration) && duration > 0 ? Math.min(duration, 168) : 24) * 3600000)).toISOString();
  if (!isInventoryProfile(user)) throw new Error('Select an authorized workspace.');
  const { id, organizationAccount, organizationId, organizationName, currency, name, permissions, role } = user;
  const profile = { id, organizationAccount, organizationId, organizationName, currency, name, permissions, role };
  if (!localStorage.getItem(epoch)) localStorage.setItem(epoch, crypto.randomUUID());
  const generation = localStorage.getItem(epoch);
  sessionStorage.removeItem('inventrix.tab.v1');
  sessionStorage.setItem(record, JSON.stringify({
    epoch: generation, expires, verifiedAt, user: profile, keys
  }));
  // A running tab must lose access under the same conditions as a reload.
  return () => {
    const current = readTab(user);
    return current !== null && current.epoch === generation && current.verifiedAt === verifiedAt &&
      current.expires === expires && current.keys?.cache === keys.cache && current.keys?.queue === keys.queue;
  };
}

export function readTab(user) {
  try {
    const item = JSON.parse(sessionStorage.getItem(record));
    if (Number.isSafeInteger(item?.verifiedAt) && item.verifiedAt <= Date.now() &&
        Date.parse(item.expires) <= item.verifiedAt + 168 * 3600000 && isInventoryProfile(item?.user) && item.epoch && item.epoch === localStorage.getItem(epoch) &&
        !localStorage.getItem(logoutPending) && Date.parse(item.expires) > Date.now() &&
        (!user || workspaceKey(user) === workspaceKey(item.user))) return item;
  } catch { /* No offline unlock without tab storage. */ }
  return null;
}
