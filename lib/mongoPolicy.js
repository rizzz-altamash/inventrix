// Inspect options without logging the connection string or parsing credentials.
export function checkedMongoUri(uri, requireSeedList = process.env.INVENTRIX_REQUIRE_SEED_LIST === 'true') {
  if (requireSeedList && !/^mongodb:\/\//i.test(uri)) {
    throw new Error('An explicit MongoDB host list is required.');
  }
  const options = new URLSearchParams(uri?.includes('?') ? uri.slice(uri.indexOf('?') + 1) : '');
  for (const key of options.keys()) {
    if (key.toLowerCase() === 'timeoutms') {
      throw new Error('MongoDB client timeoutMS is unsupported by this driver configuration.');
    }
  }
  return uri;
}
