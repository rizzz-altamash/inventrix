import defaults from 'next-pwa/cache.js';
import withPWA from 'next-pwa';

const pwaConfig = {
  dest: 'public',
  register: true,
  importScripts: ['/retire-api-cache.js'],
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
