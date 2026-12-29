export function rateLimitMessage(response) {
  const delay = Number(response.headers.get('Retry-After'));
  if (!Number.isInteger(delay) || delay < 1 || delay > 86400)
    return 'Request limit reached. Please try again later.';
  const wait = delay < 60 ? delay + ' seconds' : Math.ceil(delay / 60) + ' min';
  return 'Request limit reached. Try again in about ' + wait + '.';
}
