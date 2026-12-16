/**
 * Pure resize maths. No DOM, so it runs (and is tested) in Node.
 *
 * Every mode keeps the image's proportions: nothing here can stretch a picture.
 *   fit   – the whole image, scaled to sit inside the requested box. No cropping.
 *   fill  – scaled to cover the box exactly, overflow cropped evenly from the centre.
 *   crop  – an exact box cut from the centre at the original scale (no resampling).
 * With only one dimension given, fill behaves like fit and crop keeps the other side whole.
 */

export const MAX_DIMENSION = 16384;
export const MAX_PIXELS = 16384 * 16384;

const toPositiveInt = (value) => {
  const number = Math.floor(Number(value));
  return Number.isFinite(number) && number > 0 ? number : null;
};

const px = (value) => Math.max(1, Math.round(value));

const whole = (width, height) => ({
  outW: width,
  outH: height,
  sx: 0,
  sy: 0,
  sw: width,
  sh: height,
});

const scaled = (srcW, srcH, scale) => ({
  outW: px(srcW * scale),
  outH: px(srcH * scale),
  sx: 0,
  sy: 0,
  sw: srcW,
  sh: srcH,
});

function fit(srcW, srcH, width, height, allowUpscale, notes) {
  const byWidth = width ? width / srcW : Infinity;
  const byHeight = height ? height / srcH : Infinity;
  let scale = Math.min(byWidth, byHeight);
  if (!allowUpscale && scale > 1) {
    scale = 1;
    notes.push('upscale-limited');
  }
  return scaled(srcW, srcH, scale);
}

function fill(srcW, srcH, width, height, allowUpscale, notes) {
  let boxW = width;
  let boxH = height;
  let scale = Math.max(width / srcW, height / srcH);

  if (!allowUpscale && scale > 1) {
    // Covering the box would need enlarging. Shrink the box (same proportions)
    // until the image covers it at its own size.
    boxW = width / scale;
    boxH = height / scale;
    scale = 1;
    notes.push('upscale-limited');
  }

  const outW = px(boxW);
  const outH = px(boxH);
  const sw = Math.max(1, Math.min(srcW, Math.round(outW / scale)));
  const sh = Math.max(1, Math.min(srcH, Math.round(outH / scale)));
  return {
    outW,
    outH,
    sx: Math.floor((srcW - sw) / 2),
    sy: Math.floor((srcH - sh) / 2),
    sw,
    sh,
  };
}

function crop(srcW, srcH, width, height, notes) {
  const cropW = Math.min(width ?? srcW, srcW);
  const cropH = Math.min(height ?? srcH, srcH);
  if ((width && width > srcW) || (height && height > srcH)) notes.push('crop-limited');
  return {
    outW: cropW,
    outH: cropH,
    sx: Math.floor((srcW - cropW) / 2),
    sy: Math.floor((srcH - cropH) / 2),
    sw: cropW,
    sh: cropH,
  };
}

/**
 * @param {number} srcW
 * @param {number} srcH
 * @param {{ mode: 'none'|'dimensions'|'percent', width?: number|string|null,
 *           height?: number|string|null, percent?: number, fit?: 'fit'|'fill'|'crop',
 *           allowUpscale?: boolean }} resize
 * @returns {{ outW, outH, sx, sy, sw, sh, notes: string[], resized: boolean, error?: string }}
 */
export function computeGeometry(srcW, srcH, resize) {
  const notes = [];
  const allowUpscale = Boolean(resize.allowUpscale);
  let geometry = whole(srcW, srcH);

  if (resize.mode === 'percent') {
    let scale = (Number(resize.percent) || 100) / 100;
    if (!allowUpscale && scale > 1) {
      scale = 1;
      notes.push('upscale-limited');
    }
    geometry = scaled(srcW, srcH, Math.max(0.001, scale));
  } else if (resize.mode === 'dimensions') {
    const width = toPositiveInt(resize.width);
    const height = toPositiveInt(resize.height);
    const strategy = resize.fit ?? 'fit';

    if (width || height) {
      if (strategy === 'crop') {
        geometry = crop(srcW, srcH, width, height, notes);
      } else if (strategy === 'fill' && width && height) {
        geometry = fill(srcW, srcH, width, height, allowUpscale, notes);
      } else {
        geometry = fit(srcW, srcH, width, height, allowUpscale, notes);
      }
    }
  }

  const resized =
    geometry.outW !== srcW ||
    geometry.outH !== srcH ||
    geometry.sw !== srcW ||
    geometry.sh !== srcH;

  const tooLarge =
    geometry.outW > MAX_DIMENSION ||
    geometry.outH > MAX_DIMENSION ||
    geometry.outW * geometry.outH > MAX_PIXELS;

  return {
    ...geometry,
    notes,
    resized,
    ...(tooLarge && {
      error: `A ${geometry.outW.toLocaleString('en-US')} × ${geometry.outH.toLocaleString(
        'en-US',
      )} px image is larger than browsers can safely create (max ${MAX_DIMENSION.toLocaleString(
        'en-US',
      )} px per side). Choose a smaller size.`,
    }),
  };
}

/** Height that keeps the source proportions for a given width. */
export const linkedHeight = (width, srcW, srcH) => px((width * srcH) / srcW);

/** Width that keeps the source proportions for a given height. */
export const linkedWidth = (height, srcW, srcH) => px((height * srcW) / srcH);
