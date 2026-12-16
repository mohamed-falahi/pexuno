/**
 * Looks for embedded metadata that Pexuno's output will not contain.
 * Reads only the start of the file (where JPEG, PNG and WebP keep it).
 *
 * Returns { location: boolean, camera: boolean, other: boolean, any: boolean }
 *   location – GPS coordinates (EXIF)
 *   camera   – EXIF data (camera, date, settings)
 *   other    – XMP, IPTC or text chunks (authors, captions, editing history)
 */
export const METADATA_SCAN_BYTES = 256 * 1024;

const NONE = Object.freeze({ location: false, camera: false, other: false, any: false });
const ascii = (view, offset, length) => {
  let out = '';
  for (let i = 0; i < length && offset + i < view.byteLength; i += 1) out += String.fromCharCode(view.getUint8(offset + i));
  return out;
};

function finish(found) {
  return { ...found, any: found.location || found.camera || found.other };
}

/** Walks the first IFD of an EXIF block looking for the GPS pointer (tag 0x8825). */
function exifHasGps(view, start, end) {
  try {
    const little = ascii(view, start, 2) === 'II';
    if (!little && ascii(view, start, 2) !== 'MM') return false;
    const u16 = (o) => view.getUint16(o, little);
    const u32 = (o) => view.getUint32(o, little);
    const ifd0 = start + u32(start + 4);
    if (ifd0 + 2 > end) return false;
    const count = u16(ifd0);
    for (let i = 0; i < count; i += 1) {
      const entry = ifd0 + 2 + i * 12;
      if (entry + 12 > end) return false;
      if (u16(entry) === 0x8825) {
        const gps = start + u32(entry + 8);
        // An empty GPS block has no entries, so there are no coordinates to leak.
        return gps + 2 <= end && u16(gps) > 0;
      }
    }
  } catch {
    // Truncated or malformed EXIF: treat as "no readable location".
  }
  return false;
}

function scanJpeg(view) {
  const found = { location: false, camera: false, other: false };
  let offset = 2;
  while (offset + 4 <= view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xda || marker === 0xd9) break; // start of scan / end of image
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    const length = view.getUint16(offset + 2);
    const body = offset + 4;
    if (marker === 0xe1) {
      if (ascii(view, body, 6) === 'Exif\0\0') {
        found.camera = true;
        if (exifHasGps(view, body + 6, Math.min(view.byteLength, offset + 2 + length))) found.location = true;
      } else if (ascii(view, body, 28).startsWith('http://ns.adobe.com/xap/1.0/')) {
        found.other = true;
      }
    } else if (marker === 0xed) {
      found.other = true; // Photoshop / IPTC
    }
    if (length < 2) break;
    offset += 2 + length;
  }
  return finish(found);
}

function scanPng(view) {
  const found = { location: false, camera: false, other: false };
  let offset = 8;
  while (offset + 8 <= view.byteLength) {
    const length = view.getUint32(offset);
    const type = ascii(view, offset + 4, 4);
    if (type === 'eXIf') {
      found.camera = true;
      if (exifHasGps(view, offset + 8, Math.min(view.byteLength, offset + 8 + length))) found.location = true;
    } else if (type === 'tEXt' || type === 'zTXt' || type === 'iTXt') {
      found.other = true;
    } else if (type === 'IDAT' || type === 'IEND') {
      break;
    }
    offset += 12 + length;
  }
  return finish(found);
}

function scanWebp(view) {
  const found = { location: false, camera: false, other: false };
  let offset = 12;
  while (offset + 8 <= view.byteLength) {
    const type = ascii(view, offset, 4);
    const length = view.getUint32(offset + 4, true);
    if (type === 'EXIF') {
      found.camera = true;
      let start = offset + 8;
      if (ascii(view, start, 6) === 'Exif\0\0') start += 6;
      if (exifHasGps(view, start, Math.min(view.byteLength, offset + 8 + length))) found.location = true;
    } else if (type === 'XMP ') {
      found.other = true;
    }
    offset += 8 + length + (length % 2);
  }
  return finish(found);
}

/** @param buffer ArrayBuffer with the start of the file; @param formatId 'jpeg' | 'png' | 'webp' | 'avif' */
export function detectMetadata(buffer, formatId) {
  try {
    const view = new DataView(buffer);
    if (formatId === 'jpeg') return scanJpeg(view);
    if (formatId === 'png') return scanPng(view);
    if (formatId === 'webp') return scanWebp(view);
  } catch {
    // Unreadable structure: report nothing rather than guessing.
  }
  return NONE;
}

export async function detectFileMetadata(file, formatId) {
  try {
    return detectMetadata(await file.slice(0, METADATA_SCAN_BYTES).arrayBuffer(), formatId);
  } catch {
    return NONE;
  }
}
