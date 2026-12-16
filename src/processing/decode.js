import { ProcessingError } from './errors.js';

const DECODE_FAILED =
  'The image couldn’t be decoded. It may be damaged, or too large for this device’s memory.';

function loadHtmlImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => resolve({ image, url });
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ProcessingError(DECODE_FAILED, 'decode-failed'));
    };
    image.src = url;
  });
}

/**
 * Decodes a File to something drawImage accepts.
 *   - createImageBitmap first (works in workers; applies EXIF orientation)
 *   - <img> only when `allowImageElement` (pages only; workers have no Image)
 *
 * Resolves to { drawable, width, height, close }. Call close() to free the
 * pixel memory as soon as you're done: a decoded 24 MP photo is ~96 MB.
 */
export async function decodeFile(file, { allowImageElement = false } = {}) {
  if (typeof createImageBitmap === 'function') {
    let bitmap = null;
    try {
      // 'from-image' applies the EXIF orientation, so phone photos aren't sideways.
      bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch {
      try {
        bitmap = await createImageBitmap(file);
      } catch {
        bitmap = null;
      }
    }
    if (bitmap) {
      return {
        drawable: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close: () => bitmap.close(),
      };
    }
  } else if (!allowImageElement) {
    throw new ProcessingError(
      'This browser can’t decode images in the background.',
      'unsupported-environment',
    );
  }

  if (allowImageElement && typeof Image !== 'undefined') {
    const { image, url } = await loadHtmlImage(file);
    return {
      drawable: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      // Keep the URL alive for as long as the image may still be drawn.
      close: () => URL.revokeObjectURL(url),
    };
  }

  throw new ProcessingError(DECODE_FAILED, 'decode-failed');
}
