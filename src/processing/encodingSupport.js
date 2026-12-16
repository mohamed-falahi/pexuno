import { IMAGE_FORMATS } from '../constants/formats.js';
import { context2d, createCanvas } from './canvas.js';
import { encodeCanvas } from './encode.js';

async function probe(formatId) {
  try {
    const canvas = createCanvas(4, 4);
    const context = context2d(canvas);
    context.fillStyle = '#808080';
    context.fillRect(0, 0, 4, 4);
    // encodeCanvas verifies both blob.type and the real file signature.
    await encodeCanvas(canvas, formatId, 80);
    return true;
  } catch {
    return false;
  }
}

let cached = null;

/**
 * Finds out which formats this environment can really encode by encoding a
 * tiny image in each one. Runs wherever it's called (page or worker), so the
 * answer matches the code that will do the real work.
 * Resolves to e.g. { webp: true, jpeg: true, png: true, avif: false }.
 */
export function detectEncodingSupport() {
  if (!cached) {
    cached = Promise.all(
      Object.keys(IMAGE_FORMATS).map(async (id) => [id, await probe(id)]),
    ).then(Object.fromEntries);
  }
  return cached;
}
