import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV !== 'production';
// Development: the browser talks to one origin; /api/v1 is proxied to the Express API.
// Production: the load balancer routes /api/v1 to the API (docs/ARCHITECTURE.md §3), so no
// rewrite, unless API_ORIGIN is set to run a production build locally.
const apiOrigin = process.env.API_ORIGIN ?? (dev ? 'http://127.0.0.1:4000' : undefined);

/** Headers for every response; the CSP and HSTS are set per request in `src/proxy.ts`. */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value:
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=(), browsing-topics=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@231cloud/contracts', '@231cloud/ui'],
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    if (!apiOrigin) return [];
    return [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }];
  },
};

export default nextConfig;
