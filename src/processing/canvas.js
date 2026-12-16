import { ProcessingError } from './errors.js';

/**
 * One place that decides which canvas to use:
 *   - in a page: a regular <canvas> (works everywhere)
 *   - in a worker: OffscreenCanvas (the only canvas a worker has)
 * Everything else in the pipeline only uses the API both share.
 */
export function createCanvas(width, height) {
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(width, height);
  throw new ProcessingError('This browser can’t create canvases here.', 'unsupported-environment');
}

export function releaseCanvas(canvas) {
  // Setting the size to 0 frees the backing store now instead of waiting for GC.
  canvas.width = 0;
  canvas.height = 0;
}

/** getContext('2d') returns null when the browser can't allocate the canvas. */
export function context2d(canvas) {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new ProcessingError(
      'There wasn’t enough memory to create the image. Try a smaller size.',
      'out-of-memory',
    );
  }
  return context;
}
