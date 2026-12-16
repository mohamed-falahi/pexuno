/**
 * `lossy`: quality settings apply. `outputExtension`: what we name exported files.
 * `blurb`: one-line guidance shown when the format is chosen as output.
 */
export const IMAGE_FORMATS = Object.freeze({
  jpeg: {
    id: 'jpeg',
    label: 'JPEG',
    chipLabel: 'JPG / JPEG',
    mime: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    outputExtension: 'jpg',
    lossy: true,
    blurb: 'Best for photos. Small files, but no transparency.',
  },
  png: {
    id: 'png',
    label: 'PNG',
    chipLabel: 'PNG',
    mime: 'image/png',
    extensions: ['png'],
    outputExtension: 'png',
    lossy: false,
    blurb: 'Lossless and keeps transparency. Files can be large.',
  },
  webp: {
    id: 'webp',
    label: 'WebP',
    chipLabel: 'WebP',
    mime: 'image/webp',
    extensions: ['webp'],
    outputExtension: 'webp',
    lossy: true,
    blurb: 'Small files and keeps transparency. Works in all modern browsers.',
  },
  avif: {
    id: 'avif',
    label: 'AVIF',
    chipLabel: 'AVIF',
    mime: 'image/avif',
    extensions: ['avif'],
    outputExtension: 'avif',
    lossy: true,
    blurb: 'Smallest files and keeps transparency. Newer format, less widely supported.',
  },
});

/** Order in which output formats are offered. */
export const OUTPUT_FORMAT_ORDER = Object.freeze(['webp', 'jpeg', 'png', 'avif']);

/**
 * Extensions we recognise but don't support. Only used to write a clearer
 * error message when a file's contents can't be identified.
 */
export const KNOWN_UNSUPPORTED = Object.freeze({
  gif: 'GIF',
  bmp: 'BMP',
  svg: 'SVG',
  tif: 'TIFF',
  tiff: 'TIFF',
  heic: 'HEIC',
  heif: 'HEIF',
  ico: 'ICO',
  pdf: 'PDF',
  jxl: 'JPEG XL',
});

const SUPPORTED_EXTENSIONS = new Set(
  Object.values(IMAGE_FORMATS).flatMap((format) => format.extensions),
);

export const isSupportedExtension = (extension) => SUPPORTED_EXTENSIONS.has(extension);

export function getSupportedFormats(avifSupported) {
  const formats = [IMAGE_FORMATS.jpeg, IMAGE_FORMATS.png, IMAGE_FORMATS.webp];
  if (avifSupported) formats.push(IMAGE_FORMATS.avif);
  return formats;
}

/** Value for the file input's `accept` attribute. */
export function buildAccept(avifSupported) {
  return getSupportedFormats(avifSupported)
    .flatMap((format) => [format.mime, ...format.extensions.map((ext) => `.${ext}`)])
    .join(',');
}

/** "JPEG, PNG, WebP or AVIF" */
export function formatList(avifSupported) {
  const labels = getSupportedFormats(avifSupported).map((format) => format.label);
  return `${labels.slice(0, -1).join(', ')} or ${labels[labels.length - 1]}`;
}
