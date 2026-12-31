// Browser mutations must originate at the configured application origin.
export function mutationError(request, json = true) {
  let origin;
  try { origin = new URL(process.env.NEXTAUTH_URL).origin; }
  catch { return 503; }
  if (request.headers.get('origin') !== origin || request.headers.get('sec-fetch-site') === 'cross-site') return 403;
  if (json && request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return 415;
  return null;
}
