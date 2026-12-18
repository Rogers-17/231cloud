export interface CspOptions {
  /** Fresh random value for each request. */
  nonce: string;
  /** `next dev`: React needs `eval` for its debugging stacks. */
  dev: boolean;
  /** Only when served over HTTPS (not on localhost). */
  upgradeInsecureRequests: boolean;
}

/**
 * The dashboard's Content-Security-Policy (docs/SECURITY.md §2.2). Scripts run only with this
 * request's nonce (`strict-dynamic` lets those scripts load Next.js chunks). Every page is
 * same-origin only: the API is on the same origin, and nothing is loaded from other sites.
 * `frame-src` opens to the preview domain in Phase 2.
 */
export function contentSecurityPolicy({
  nonce,
  dev,
  upgradeInsecureRequests,
}: CspOptions): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    // Styles allow inline: Base UI and Sonner position popups and toasts with inline `style`
    // attributes, which a nonce can't cover. Inline styles can't run code; scripts stay
    // nonce-only (docs/SECURITY.md §2.2).
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
  ];
  if (upgradeInsecureRequests) directives.push('upgrade-insecure-requests');
  return directives.join('; ');
}

/** 16 random bytes, base64: a new one for every request. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
