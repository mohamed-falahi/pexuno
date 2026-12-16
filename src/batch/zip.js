import { MAX_ZIP_BYTES } from '../constants/config.js';
import { abortError } from '../processing/errors.js';
import { formatBytes } from '../utils/formatBytes.js';
import { generateZip } from './zipCore.js';

export class ZipError extends Error {
  constructor(message, code = 'zip-failed') {
    super(message);
    this.name = 'ZipError';
    this.code = code;
  }
}

const createZipWorker = () =>
  new Worker(new URL('../workers/zip.worker.js', import.meta.url), { type: 'module', name: 'pexuno-zip' });

function zipInWorker(worker, entries, { onProgress, signal }) {
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener('abort', onAbort);
      worker.terminate();
    };
    const onAbort = () => {
      finish();
      reject(abortError());
    };

    worker.onmessage = ({ data }) => {
      if (data.type === 'progress') onProgress?.(data.percent, data.file);
      else if (data.type === 'done') {
        finish();
        resolve(data.blob);
      } else if (data.type === 'error') {
        finish();
        reject(new ZipError(`Creating the ZIP failed: ${data.message}`));
      }
    };
    worker.onerror = (event) => {
      event?.preventDefault?.();
      finish();
      reject(new ZipError('The ZIP worker stopped unexpectedly. The images may be too large to bundle at once.'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
    worker.postMessage({ type: 'zip', entries });
  });
}

/**
 * Builds a ZIP of { name, blob } entries, entirely in the browser.
 * Uses a worker when possible, otherwise JSZip on the page (loaded on demand).
 * Rejects with a ZipError that is safe to show to people.
 */
export async function buildZip(entries, { onProgress, signal, workerFactory = createZipWorker } = {}) {
  if (entries.length === 0) throw new ZipError('There are no processed images to put in a ZIP.', 'zip-empty');

  const total = entries.reduce((sum, entry) => sum + entry.blob.size, 0);
  if (total > MAX_ZIP_BYTES) {
    throw new ZipError(
      `These images add up to ${formatBytes(total)}, which is too large to bundle in one ZIP in the browser. Download them individually or in smaller groups.`,
      'zip-too-large',
    );
  }

  try {
    let worker = null;
    try {
      worker = typeof Worker === 'undefined' ? null : workerFactory();
    } catch {
      worker = null; // fall back to the page
    }
    if (worker) return await zipInWorker(worker, entries, { onProgress, signal });

    const { default: JSZip } = await import('jszip');
    return await generateZip(JSZip, entries, onProgress);
  } catch (error) {
    if (error?.name === 'AbortError' || error instanceof ZipError) throw error;
    throw new ZipError(`Creating the ZIP failed: ${error?.message ?? 'unknown error'}.`);
  }
}
