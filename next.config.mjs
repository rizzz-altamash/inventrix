import defaults from 'next-pwa/cache.js';
import withPWA from 'next-pwa';

const pwaConfig = {
  dest: 'public',
  register: false,
  disable: process.env.NODE_ENV !== 'production',
  // This webpack artifact has no public URL. A 404 aborts the entire install.
  buildExcludes: [/app-build-manifest\.json$/],
  importScripts: ['/retire-api-cache.js'],
  // These routes render only the public session gate in static HTML.
  // No inventory, user profile or session response belongs in Cache Storage.
  manifestTransforms: [async (entries, compilation) => ({
    manifest: [...entries, ...['/dashboard', '/inventory', '/products', '/activities', '/reports', '/settings/backup']
      .map(url => ({ url, revision: compilation.hash }))],
    warnings: []
  })],
  // Never fall back to another session's cached API responses.
  runtimeCaching: [
    { urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
    ...defaults.filter(rule => rule.options?.cacheName !== 'apis')
  ],
  skipWaiting: true,
};

const nextConfig = {
  // Your Next.js config options here
  turbopack: {},
};

export default withPWA(pwaConfig)(nextConfig);
