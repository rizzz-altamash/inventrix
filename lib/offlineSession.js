import { workspaceKey } from './workspace.js';

const record = 'inventrix.tab.v1';
export const epoch = 'inventrix.epoch';
export const logoutPending = 'inventrix.logout';

export function forgetTab() {
  try { sessionStorage.removeItem(record); } catch { /* Storage may be disabled. */ }
}

export function invalidateTabs() {
  forgetTab();
  localStorage.setItem(epoch, crypto.randomUUID());
}

export function rememberTab(session, keys) {
  const { user, expires } = session;
  const { id, organizationAccount, organizationId, organizationName, name, permissions, role } = user;
  const profile = { id, organizationAccount, organizationId, organizationName, name, permissions, role };
  if (!localStorage.getItem(epoch)) localStorage.setItem(epoch, crypto.randomUUID());
  sessionStorage.setItem(record, JSON.stringify({
    epoch: localStorage.getItem(epoch), expires, user: profile, keys
  }));
}

export function readTab(user) {
  try {
    const item = JSON.parse(sessionStorage.getItem(record));
    if (item?.epoch && item.epoch === localStorage.getItem(epoch) &&
        !localStorage.getItem(logoutPending) && Date.parse(item.expires) > Date.now() &&
        (!user || workspaceKey(user) === workspaceKey(item.user))) return item;
  } catch { /* No offline unlock without tab storage. */ }
  return null;
}
