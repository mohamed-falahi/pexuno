/**
 * The single source for Pexuno's HTTP security and caching headers.
 *
 *   npm run headers     writes public/_headers (Netlify, Cloudflare Pages) and vercel.json
 *   vite preview        serves the security headers too, so you can test them locally
 *
 * The policy is strict on purpose: Pexuno loads nothing from other sites and
 * sends nothing anywhere, so the browser is told to refuse all of it.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'", // no inline scripts
  "style-src 'self'", // no inline <style>; React sets styles through the DOM, which is allowed
  "img-src 'self' blob: data:", // blob: = your own images, shown from memory
  "font-src 'self'",
  "connect-src 'self' blob:", // the app can only talk to its own origin
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "media-src 'none'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

export const SECURITY_HEADERS = Object.freeze({
  'Content-Security-Policy': CSP,
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
});

/** Hashed build files never change, so they can be cached forever; the entry points must always be rechecked. */
export const CACHE_RULES = Object.freeze([
  { path: '/assets/*', value: 'public, max-age=31536000, immutable' },
  { path: '/sw.js', value: 'no-cache' },
  { path: '/precache.json', value: 'no-cache' },
  { path: '/index.html', value: 'no-cache' },
  { path: '/', value: 'no-cache' },
]);
