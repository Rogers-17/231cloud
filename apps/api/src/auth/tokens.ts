import { createHmac, timingSafeEqual } from 'node:crypto';

/** CSRF token for a session: HMAC-SHA256(SESSION_SECRET, session id). Needs no storage. */
export function csrfTokenFor(secret: string, sessionId: string): string {
  return createHmac('sha256', secret).update(`csrf:${sessionId}`).digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}
