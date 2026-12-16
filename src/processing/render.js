import { context2d, createCanvas, releaseCanvas } from './canvas.js';

export { releaseCanvas };

/**
 * Canvas drawing. `drawable` is anything drawImage accepts (ImageBitmap or <img>).
 * Works in a page and in a worker.
 */

/**
 * Draws a region of `drawable` into a new canvas of outW × outH.
 *
 * Big reductions are done in halving steps. A single drawImage from, say,
 * 6000 px down to 400 px skips most source pixels in some browsers and looks
 * jagged; halving averages them properly.
 */
export function drawScaled(drawable, region, outW, outH, { background = null } = {}) {
  let current = drawable;
  let { sx, sy, sw, sh } = region;
  let temporary = null;

  try {
    while (sw / outW > 2 || sh / outH > 2) {
      const stepW = Math.max(outW, Math.ceil(sw / 2));
      const stepH = Math.max(outH, Math.ceil(sh / 2));
      const next = createCanvas(stepW, stepH);
      const context = context2d(next);
      context.imageSmoothingEnabled = true;
      context.imageSmoothingQuality = 'high';
      context.drawImage(current, sx, sy, sw, sh, 0, 0, stepW, stepH);

      if (temporary) releaseCanvas(temporary);
      temporary = next;
      current = next;
      sx = 0;
      sy = 0;
      sw = stepW;
      sh = stepH;
    }

    const canvas = createCanvas(outW, outH);
    const context = context2d(canvas);
    if (background) {
      context.fillStyle = background;
      context.fillRect(0, 0, outW, outH);
    }
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(current, sx, sy, sw, sh, 0, 0, outW, outH);
    return canvas;
  } finally {
    if (temporary) releaseCanvas(temporary);
  }
}

/** Renders the geometry from computeGeometry(). */
export function renderGeometry(drawable, geometry, options) {
  return drawScaled(
    drawable,
    { sx: geometry.sx, sy: geometry.sy, sw: geometry.sw, sh: geometry.sh },
    geometry.outW,
    geometry.outH,
    options,
  );
}

const ALPHA_SAMPLE_SIDE = 512;

/**
 * True if any pixel is not fully opaque. Works on a reduced copy made by
 * averaging, so even a single transparent pixel lowers a neighbour's alpha
 * below 255 and is still found.
 */
export function detectTransparency(drawable, width, height) {
  const scale = Math.min(1, ALPHA_SAMPLE_SIDE / Math.max(width, height));
  const sampleW = Math.max(1, Math.round(width * scale));
  const sampleH = Math.max(1, Math.round(height * scale));
  const canvas = drawScaled(drawable, { sx: 0, sy: 0, sw: width, sh: height }, sampleW, sampleH);

  try {
    const { data } = context2d(canvas).getImageData(0, 0, sampleW, sampleH);
    for (let index = 3; index < data.length; index += 4) {
      if (data[index] < 255) return true;
    }
    return false;
  } finally {
    releaseCanvas(canvas);
  }
}
