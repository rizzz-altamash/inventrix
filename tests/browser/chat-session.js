// Browser-only substitutes for the session, inventory and request hooks.
export function fixtureUser() {
  const org = window.chatOrganization;
  return {
    id: 'same-user', role: 'admin', organizationAccount: true,
    organizationId: org, membershipId: 'member-' + org, selectionId: 'login'
  };
}

export function useSession() {
  return { data: { user: fixtureUser() } };
}

export function useInventoryContext() {
  return { offline: false, pending: 0 };
}

export default function useWorkspaceFetch() {
  const org = window.chatOrganization;
  return async (url, options) => url === '/api/ai/ready' ? new Response(null, { status: 204 })
    : url === '/api/auth/session' ? window.checkSession(options)
    : Response.json({ text: 'Private answer ' + org, products: [], sources: [] });
}
