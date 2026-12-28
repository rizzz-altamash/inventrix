export function destination(user) {
  if (!user?.id || !user.organizationAccount) return '/auth/signin';
  return !user.organizationId ? '/auth/select-organization' : '/dashboard';
}

export function signInMessage(error) {
  switch (error) {
    case 'Email verification required': return 'Verify your email before signing in.';
    case 'Awaiting administrator approval': return 'Your email is verified. An administrator must approve your request.';
    case 'Membership request rejected': return 'Your request was declined. Contact your administrator.';
    case 'Membership suspended': return 'Your membership is suspended. Contact your administrator.';
    case 'No active organization available': return 'No active organization is available. Contact your administrator.';
    case 'Account is temporarily locked. Please try again later': return 'Account temporarily locked. Try again later.';
    case 'Onboarding unavailable': return 'Organization sign-in is currently unavailable.';
    default: return 'Unable to sign in. Check your email and password.';
  }
}

export function verificationToken(hash) {
  return /^#token=([a-f0-9]{64})$/.exec(hash)?.[1] ?? '';
}

export function registrationDetails(form, create) {
  const { name, email, password, confirm, organizationName, businessEmail, reuse, joinCode, department } = form;
  if (name.trim().length < 2 || (create && organizationName.trim().length < 2)) {
    return { error: 'Names must have at least two characters.' };
  }
  if (password.length < 8 || new TextEncoder().encode(password).length > 72) {
    return { error: 'Use at least 8 characters and at most 72 UTF-8 bytes.' };
  }
  if (password !== confirm) return { error: 'Passwords do not match.' };
  const details = create
    ? { mode: 'create_organization', organizationName, businessEmail: reuse ? email : businessEmail }
    : { mode: 'join_organization', joinCode: joinCode.trim(), department };
  return { body: { name, email, password, ...details } };
}

export async function postJSON(url, body, request = fetch) {
  const response = await request(url, {
    method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  return { status: response.status, data: await response.json() };
}

export function requestError(status, fallback) {
  if (status === 429) return 'Too many attempts. Please try again later.';
  if (status === 503) return 'This service is temporarily unavailable. Try again later.';
  if (status === 401) return 'Your session expired. Sign in again.';
  return fallback;
}
