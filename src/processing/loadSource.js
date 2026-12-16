import { detectTransparency } from './render';

function loadHtmlImage(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The image could not be decoded.'));
    image.src = url;
  });
}

async function decode(image) {
  if (typeof createImageBitmap === 'function') {
    try {
      // 'from-image' applies the EXIF orientation, so phone photos aren't sideways.
      return await createImageBitmap(image.file, { imageOrientation: 'from-image' });
    } catch {
      try {
        return await createImageBitmap(image.file);
      } catch {
        /* fall through to <img> */
      }
    }
  }
  return loadHtmlImage(image.previewUrl);
}

/**
 * Decodes an uploaded image once so every later re-render of the preview
 * can reuse it. Call `close()` when done to free the pixel memory.
 */
export async function loadSource(image) {
  const drawable = await decode(image);
  const width = drawable.width ?? drawable.naturalWidth;
  const height = drawable.height ?? drawable.naturalHeight;

  // JPEG can't carry alpha, so skip the pixel scan.
  const hasAlpha = image.format.id === 'jpeg' ? false : detectTransparency(drawable, width, height);

  return {
    id: image.id,
    drawable,
    width,
    height,
    hasAlpha,
    close: () => drawable.close?.(),
  };
}
