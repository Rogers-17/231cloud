import { NextResponse, type NextRequest } from 'next/server';
import { contentSecurityPolicy, createNonce } from '@/lib/csp';
import { routeDecision, SESSION_COOKIE } from '@/lib/routes';

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Runs before every page (Next.js 16 "Proxy", formerly Middleware):
 * 1. optimistic sign-in redirects from the session cookie's presence (`lib/routes.ts`);
 * 2. a fresh CSP nonce for the page (docs/SECURITY.md §2.2). Next.js reads the nonce from
 *    the request's CSP header and puts it on its own scripts.
 */
export function proxy(request: NextRequest) {
  const { pathname, search, hostname } = request.nextUrl;
  const decision = routeDecision(pathname, search, request.cookies.has(SESSION_COOKIE));
  if (decision.kind === 'redirect') {
    return NextResponse.redirect(new URL(decision.location, request.url));
  }

  const dev = process.env.NODE_ENV === 'development';
  const local = LOCAL_HOSTS.has(hostname);
  const nonce = createNonce();
  const csp = contentSecurityPolicy({
    nonce,
    dev,
    upgradeInsecureRequests: !dev && !local,
  });

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  if (!dev && !local) {
    // Two years; `preload` only after launch (docs/SECURITY.md §2.2).
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains',
    );
  }
  return response;
}

export const config = {
  matcher: [
    {
      // Pages only: not the API (proxied to Express in development), build assets or icons.
      source: '/((?!api/|_next/static|_next/image|favicon.ico|icon.svg).*)',
      missing: [
        { type: 'header', key: 'next-router-prefetch' },
        { type: 'header', key: 'purpose', value: 'prefetch' },
      ],
    },
  ],
};
