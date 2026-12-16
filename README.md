# Pexuno

**Make images lighter.** Pexuno is a private image optimization toolkit that runs entirely in your browser. Convert, compress and resize images, one at a time or in batches, without uploading anything.

- **100% local.** No backend, no database, no accounts, no analytics. Your images never leave your device. See [`public/privacy.html`](public/privacy.html).
- **Fast.** Processing runs in Web Workers (with OffscreenCanvas), so the page stays responsive.
- **Works offline** once it has loaded, and can be installed as an app.

## Features

| | |
| --- | --- |
| **Convert** | JPEG, PNG, WebP and AVIF (AVIF output only where the browser can encode it) |
| **Compress** | Quality slider, or a target file size (Pexuno searches for the highest quality that fits) |
| **Resize** | Fit, fill or crop; exact dimensions or percent; upscaling off by default |
| **Preview** | Before/after comparison slider with real file sizes and savings |
| **Batch** | Shared settings, per-image custom settings, a queue with cancel and retry, per-file downloads and one ZIP |
| **Presets** | Web, Email, Social, Thumbnail, Lossless, plus your own |
| **Naming** | Per-image names or a batch pattern such as `{name}-web` or `trip-{n:3}` |
| **Paste** | Paste a screenshot or copied image with Ctrl/⌘ + V |
| **Metadata** | GPS and camera data are never copied into exported files |

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build into `dist/` (also regenerates the header files) |
| `npm run preview` | Serves `dist/` locally, with the production security headers |
| `npm test` | Unit tests (Node's built-in test runner) |
| `npm run headers` | Regenerates `public/_headers` and `vercel.json` from `security-headers.mjs` |

Offline support (the service worker) only runs in the production build, so use `npm run build` then `npm run preview` to try it.

## Deploying

Pexuno is a static site: upload `dist/` to any static host. **It must be served over HTTPS** for the service worker and install prompt to work.

1. Set your public address so social previews and the canonical link use absolute URLs:
   ```bash
   cp .env.example .env.production   # then edit VITE_SITE_URL
   ```
   (Or set `VITE_SITE_URL` in your host's environment settings.)
2. Build with `npm run build`, with `dist/` as the publish directory.

Security and cache headers are included for the common hosts:

- **Vercel**: `vercel.json`
- **Netlify and Cloudflare Pages**: `public/_headers` (copied into `dist/`)
- **Anything else**: copy the values from `security-headers.mjs`

The Content-Security-Policy allows only the site's own files, so the browser refuses any attempt by the app to contact other sites.

## How it works

```
src/
  processing/   image pipeline: decode → resize → encode, compression search, settings
    engine/     worker pool, limits, main-thread fallback
  workers/      processing worker and ZIP worker
  batch/        queue, per-image settings, naming patterns, ZIP creation
  components/   React UI
  hooks/        React state and browser integration
public/         icons, manifest, service worker, privacy page, header rules
tests/          unit tests
```

- **Workers.** A probe asks a real worker whether it can process images (OffscreenCanvas, `createImageBitmap`). If not, the same code runs on the page, one image at a time.
- **Memory.** Concurrency follows the device's cores and memory. Cancelling a batch job stops its worker immediately.
- **Honest progress.** Per-image rows show the current stage with an indeterminate bar. Overall progress is images finished out of total. ZIP progress is JSZip's real percentage.
- **Metadata.** Output is encoded from pixels, so EXIF, XMP and similar data are not carried over.

## Browser support

Built and tested in Chrome. Firefox, Safari and Edge use the same standard APIs and should work, but have not been tested yet. Features degrade gracefully: without workers or OffscreenCanvas the app still works on the page's main thread, and AVIF output is offered only where the browser can encode it (Chrome can decode AVIF but not always encode it).

## Limitations

- Very large images use a lot of memory. Images over 160 megapixels are refused.
- A ZIP is built in memory, so its size is limited by your device (capped at 1.5 GB).
- Saved presets and settings live in one browser and are not synced between devices.

## Tech

React, Vite, [JSZip](https://stuk.github.io/jszip/) and [Lucide](https://lucide.dev). No other runtime dependencies.

## License

[MIT](LICENSE)
