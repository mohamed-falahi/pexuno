import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildHeadersFile, buildVercelConfig } from '../scripts/generate-headers.mjs';
import { CSP, SECURITY_HEADERS } from '../security-headers.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('generated host config files are up to date (run `npm run headers`)', () => {
  assert.equal(read('public/_headers'), buildHeadersFile());
  assert.equal(read('vercel.json'), buildVercelConfig());
});

test('the policy forbids other origins, inline scripts, plugins and framing', () => {
  const directives = Object.fromEntries(CSP.split('; ').map((d) => [d.split(' ')[0], d.split(' ').slice(1)]));
  assert.deepEqual(directives['default-src'], ["'self'"]);
  assert.deepEqual(directives['script-src'], ["'self'"]);
  assert.ok(!CSP.includes('unsafe-inline') && !CSP.includes('unsafe-eval'));
  assert.deepEqual(directives['object-src'], ["'none'"]);
  assert.deepEqual(directives['frame-ancestors'], ["'none'"]);
  assert.deepEqual(directives['connect-src'], ["'self'", 'blob:']);
  assert.ok(!/https?:/.test(CSP), 'no external hosts are allowed anywhere');
});

test('all the usual security headers are present', () => {
  for (const name of ['Content-Security-Policy', 'Strict-Transport-Security', 'Cross-Origin-Opener-Policy', 'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy', 'Permissions-Policy']) {
    assert.ok(SECURITY_HEADERS[name], name);
  }
});

test('index.html and the privacy page need no inline scripts or styles', () => {
  for (const file of ['index.html', 'public/privacy.html']) {
    const html = read(file);
    assert.ok(!/<script(?![^>]*(?:\bsrc=|type="application\/ld\+json"))[^>]*>/i.test(html), `${file} has an inline script`);
    assert.ok(!/<style[\s>]/i.test(html), `${file} has an inline <style>`);
    assert.ok(!/\sstyle=/i.test(html), `${file} has an inline style attribute`);
    assert.ok(!/(src|href)="https?:\/\//i.test(html.replace(/<link rel="canonical"[^>]*>/, '')), `${file} loads something from another site`);
  }
});

test('the web manifest is valid and its icons exist', async () => {
  const manifest = JSON.parse(read('public/site.webmanifest'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  const { existsSync } = await import('node:fs');
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(`../public${icon.src}`, import.meta.url)), icon.src);
});
