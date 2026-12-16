/**
 * Identify an image by its leading bytes ("magic numbers") instead of trusting
 * the file extension or the browser-reported MIME type, both of which are
 * trivially wrong.
 *
 * Returns:
 *   { supported: true,  id }     for JPEG, PNG, WebP and AVIF
 *   { supported: false, label }  for formats we can name but don't handle
 *   null                         when the bytes aren't a recognised image
 */

const ascii = (bytes, start, end) => String.fromCharCode(...bytes.subarray(start, end));

const startsWith = (bytes, signature) => signature.every((byte, index) => bytes[index] === byte);

const HEIF_BRANDS = new Set(['heic', 'heix', 'hevc', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1']);

function readBrands(bytes) {
  const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);
  const end = boxSize >= 16 ? Math.min(boxSize, bytes.length) : bytes.length;
  const brands = [ascii(bytes, 8, 12)];
  for (let offset = 16; offset + 4 <= end; offset += 4) {
    brands.push(ascii(bytes, offset, offset + 4));
  }
  return brands;
}

export function detectImageFormat(bytes) {
  if (!bytes || bytes.length < 4) return null;

  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return { supported: true, id: 'jpeg' };

  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { supported: true, id: 'png' };
  }

  if (ascii(bytes, 0, 4) === 'RIFF' && ascii(bytes, 8, 12) === 'WEBP') {
    return { supported: true, id: 'webp' };
  }

  // ISO base media files (AVIF, HEIC, MP4…) all carry an "ftyp" box first.
  if (ascii(bytes, 4, 8) === 'ftyp' && bytes.length >= 16) {
    const brands = readBrands(bytes);
    if (brands.some((brand) => brand === 'avif' || brand === 'avis')) {
      return { supported: true, id: 'avif' };
    }
    if (brands.some((brand) => HEIF_BRANDS.has(brand))) return { supported: false, label: 'HEIC' };
    return null;
  }

  // Recognised, but not supported — named so the error message can be specific.
  if (ascii(bytes, 0, 3) === 'GIF') return { supported: false, label: 'GIF' };
  if (ascii(bytes, 0, 4) === '%PDF') return { supported: false, label: 'PDF' };
  if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) {
    return { supported: false, label: 'TIFF' };
  }
  if (startsWith(bytes, [0x00, 0x00, 0x01, 0x00])) return { supported: false, label: 'ICO' };
  if (ascii(bytes, 0, 2) === 'BM' && bytes.length >= 10 && startsWith(bytes.subarray(6), [0, 0, 0, 0])) {
    return { supported: false, label: 'BMP' };
  }

  return null;
}
