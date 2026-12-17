import type { NextConfig } from 'next';

const apiOrigin = process.env.API_ORIGIN ?? 'http://127.0.0.1:4000';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@231cloud/contracts', '@231cloud/ui'],
  // Development: the browser talks to one origin; /api/v1 is proxied to the Express API.
  // Production: the load balancer routes /api/v1 to the API (docs/ARCHITECTURE.md §3).
  async rewrites() {
    if (process.env.NODE_ENV === 'production') return [];
    return [{ source: '/api/v1/:path*', destination: `${apiOrigin}/api/v1/:path*` }];
  },
};

export default nextConfig;
