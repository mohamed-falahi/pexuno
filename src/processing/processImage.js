import { IMAGE_FORMATS } from '../constants/formats.js';
import { findBestQuality } from './compress.js';
import { encodeCanvas } from './encode.js';
import { ProcessingError, throwIfAborted } from './errors.js';
import { computeGeometry } from './geometry.js';
import { releaseCanvas, renderGeometry } from './render.js';

export { ProcessingError };

/**
 * Resize → draw → encode → verify. UI-free and DOM-free: takes a decoded
 * source and engine settings, returns the real encoded Blob plus what was
 * actually done. Runs unchanged in a page or in a worker.
 *
 * `onStage('resizing' | 'encoding' | 'searching')` and `onAttempt(n, quality)`
 * report what is happening. They never report percentages: the work has no
 * measurable fraction, so none is invented.
 *
 * Resolves to {
 *   blob, size, mime, formatId, width, height,
 *   quality,      // quality actually used (null for lossless PNG)
 *   notes,        // geometry notes such as 'upscale-limited'
 *   target,       // null, or { bytes, met, unsupported }
 * }
 */
export async function processImage({ source, settings, signal, onStage, onAttempt }) {
  throwIfAborted(signal);
  const format = IMAGE_FORMATS[settings.format];

  const geometry = computeGeometry(source.width, source.height, settings.resize);
  if (geometry.error) throw new ProcessingError(geometry.error, 'size-too-large');

  onStage?.('resizing');
  // JPEG has no alpha: composite onto white, otherwise transparent areas turn black.
  const canvas = renderGeometry(source.drawable, geometry, {
    background: format.id === 'jpeg' ? '#ffffff' : null,
  });

  try {
    throwIfAborted(signal);
    let blob;
    let quality = null;
    let target = null;

    if (!format.lossy) {
      onStage?.('encoding');
      blob = await encodeCanvas(canvas, format.id);
      if (settings.targetBytes) target = { bytes: settings.targetBytes, met: false, unsupported: true };
    } else if (settings.targetBytes) {
      onStage?.('searching');
      const search = await findBestQuality({
        encode: (value) => encodeCanvas(canvas, format.id, value),
        targetBytes: settings.targetBytes,
        signal,
        onAttempt,
      });
      blob = search.blob;
      quality = search.quality;
      target = { bytes: settings.targetBytes, met: search.met, unsupported: false };
    } else {
      onStage?.('encoding');
      blob = await encodeCanvas(canvas, format.id, settings.quality);
      quality = settings.quality;
    }

    throwIfAborted(signal);
    return {
      blob,
      size: blob.size,
      mime: blob.type,
      formatId: format.id,
      width: geometry.outW,
      height: geometry.outH,
      quality,
      notes: geometry.notes,
      target,
    };
  } finally {
    releaseCanvas(canvas);
  }
}
