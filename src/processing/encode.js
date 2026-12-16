import { IMAGE_FORMATS } from '../constants/formats.js';
import { detectImageFormat } from '../utils/detectImageFormat.js';
import { EncodeError } from './errors.js';

export { EncodeError };

/** HTMLCanvasElement has toBlob(); OffscreenCanvas has convertToBlob(). */
function canvasToBlob(canvas, mime, quality) {
  if (typeof canvas.convertToBlob === 'function') {
    return canvas.convertToBlob({ type: mime, quality }).catch(() => {
      throw new EncodeError('The browser could not encode this image.', 'encode-failed');
    });
  }

  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new EncodeError('The browser could not encode this image.', 'encode-failed'));
        },
        mime,
        quality,
      );
    } catch {
      reject(new EncodeError('The browser could not encode this image.', 'encode-failed'));
    }
  });
}

/**
 * Browsers don't refuse an unsupported type, they quietly return PNG instead.
 * So the result is checked twice: the blob's reported type, and its actual bytes.
 */
export async function assertBlobFormat(blob, formatId) {
  const format = IMAGE_FORMATS[formatId];

  if (blob.type !== format.mime) {
    const got = blob.type || 'an unknown type';
    throw new EncodeError(
      `This browser can't encode ${format.label}. It returned ${got} instead.`,
      'unsupported-format',
    );
  }

  const header = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  const detected = detectImageFormat(header);
  if (!detected?.supported || detected.id !== formatId) {
    throw new EncodeError(
      `The browser reported ${format.label}, but the file it produced isn't a valid ${format.label} image.`,
      'invalid-output',
    );
  }
}

/**
 * Encodes a canvas and validates the result.
 * @param quality 1–100, ignored for lossless formats.
 */
export async function encodeCanvas(canvas, formatId, quality) {
  const format = IMAGE_FORMATS[formatId];
  if (!format) throw new EncodeError(`Unknown output format: ${formatId}`, 'unknown-format');

  const value = format.lossy && quality != null ? Math.min(100, Math.max(1, quality)) / 100 : undefined;
  const blob = await canvasToBlob(canvas, format.mime, value);
  await assertBlobFormat(blob, formatId);
  return blob;
}
