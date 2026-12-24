import defaults from 'next-pwa/cache.js';
import withPWA from 'next-pwa';

const pwaConfig = {
  dest: 'public',
  register: true,
  // Never fall back to another session's cached API responses.
  runtimeCaching: [
    { urlPattern: ({ url, sameOrigin }) => sameOrigin && url.pathname.startsWith('/api/'), handler: 'NetworkOnly' },
    ...defaults
  ],
  skipWaiting: true,
};

const nextConfig = {
  // Your Next.js config options here
  turbopack: {},
};

export default withPWA(pwaConfig)(nextConfig);
