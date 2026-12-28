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

export async function loadInventory(request, signal) {
  const [items, history] = await Promise.all([
    ['/api/products?limit=1000', 'products'],
    ['/api/inventory/movement?limit=1000', 'movements']
  ].map(async ([url, key]) => {
    const response = await request(url, { signal });
    if (!response.ok) throw Object.assign(new Error('Inventory request failed'), { status: response.status });
    const data = await response.json();
    if (!Array.isArray(data?.[key])) throw new Error('Invalid inventory response');
    return data[key];
  }));
  return { products: items, movements: history };
}
