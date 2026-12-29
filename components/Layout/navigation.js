export const sidebarKey = 'inventrix.sidebar.collapsed';

export function readCollapsed() {
  try {
    return localStorage.getItem(sidebarKey) === '1';
  } catch {
    return false;
  }
}

export function canNavigate(user, permission) {
  if (!user) return false;
  if (permission === 'organization_admin') return Boolean(user.organizationAccount && user.role === 'admin');
  if (permission === 'admin') return user.role === 'admin';
  return user.role === 'admin' || Boolean(user.permissions?.includes(permission));
}

export const groups = [
  { name: 'Workspace', links: [
    ['Dashboard', '/dashboard', 'view_inventory'],
    ['Products', '/products', 'view_inventory'],
    ['Inventory', '/inventory', 'view_inventory'],
    ['Recent activities', '/activities', 'view_inventory'],
    ['Categories', '/categories', 'manage_categories'],
  ] },
  { name: 'Management', links: [
    ['Team', '/team', 'organization_admin'],
    ['Reports', '/reports', 'admin'],
    ['Backup', '/settings/backup', 'view_inventory'],
    ['Notifications', '/settings/notifications', 'view_inventory'],
  ] }
];
