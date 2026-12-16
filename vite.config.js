import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { SECURITY_HEADERS } from './security-headers.mjs';

/** Files in public/ that the app never needs offline. */
const NOT_PRECACHED = new Set(['sw.js', '_headers', 'og-image.png', 'robots.txt']);

function listPublicFiles(dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listPublicFiles(full, base) : [relative(base, full).split('\\').join('/')];
  });
}

/**
 * Writes `precache.json`: the list of files in this build, which the service
 * worker downloads so the app works offline. Its version changes with the build.
 * Everything in public/ (icons, manifest, privacy page…) is included automatically,
 * so adding a favicon never needs a config change.
 */
function precacheManifest() {
  let publicDir;
  return {
    name: 'pexuno-precache-manifest',
    apply: 'build',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((name) => !name.endsWith('.map'));
      const publicFiles = listPublicFiles(publicDir).filter((name) => !NOT_PRECACHED.has(name));
      const all = [...new Set(['./', 'index.html', ...publicFiles, ...files])];
      const version = [...all].sort().join('|');
      let hash = 0;
      for (let i = 0; i < version.length; i += 1) hash = (Math.imul(hash, 31) + version.charCodeAt(i)) | 0;
      this.emitFile({
        type: 'asset',
        fileName: 'precache.json',
        source: JSON.stringify({ version: (hash >>> 0).toString(36), files: all }),
      });
    },
  };
}

/**
 * Social sharing and canonical URLs must be absolute. Set VITE_SITE_URL (for example
 * https://pexuno.app) when you build; without it the tags use site-relative paths.
 */
function siteUrl(mode) {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return (env.VITE_SITE_URL || '').trim().replace(/\/+$/, '');
}

function htmlSiteUrl(mode) {
  const url = siteUrl(mode);
  return {
    name: 'pexuno-site-url',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => {
        // Without an absolute site URL a canonical link is invalid, so leave it (and og:url) out.
        const cleaned = url
          ? html
          : html.replace(/^[ \t]*<link rel="canonical"[^>]*>\n/m, '').replace(/^[ \t]*<meta property="og:url"[^>]*>\n/m, '');
        return cleaned.replaceAll('__SITE_URL__', url);
      },
    },
  };
}

export default defineConfig(({ mode }) => ({
  plugins: [react(), htmlSiteUrl(mode), precacheManifest()],
  // Workers are loaded as ES modules (`new Worker(url, { type: 'module' })`).
  worker: { format: 'es' },
  // `npm run preview` serves the same security headers as production.
  preview: { headers: SECURITY_HEADERS },
}));
