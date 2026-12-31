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
  async headers() {
    // Static App Router pages include inline hydration scripts and the theme bootstrap.
    const scripts = process.env.NODE_ENV === 'production' ? "'self' 'unsafe-inline'" : "'self' 'unsafe-inline' 'unsafe-eval'";
    const policy = [
      "default-src 'self'", "base-uri 'self'", "frame-ancestors 'none'", "object-src 'none'",
      "form-action 'self'", "script-src " + scripts, "script-src-attr 'none'",
      "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:",
      "font-src 'self' data:", "worker-src 'self' blob:",
      process.env.NODE_ENV === 'production' ? "connect-src 'self'" : "connect-src 'self' ws: wss:"
    ].join('; ');
    return [
      { source: '/:path*', headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' }
      ] },
      { source: '/api/:path*', headers: [
        { key: 'Cache-Control', value: 'private, no-store, max-age=0' }
      ] }
    ];
  },
  turbopack: {},
};

export default withPWA(pwaConfig)(nextConfig);
