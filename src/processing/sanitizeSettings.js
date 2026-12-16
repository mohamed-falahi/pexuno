import { IMAGE_FORMATS } from '../constants/formats.js';
import { MAX_UPSCALE_PERCENT } from '../constants/presets.js';
import { DEFAULT_SETTINGS } from './settings.js';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const oneOf = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const bool = (value, fallback) => (typeof value === 'boolean' ? value : fallback);
const int = (value, min, max, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
};
/** Digits only, at most 5 (the same shape the size fields allow). */
const digits = (value) => (typeof value === 'string' || typeof value === 'number' ? String(value).replace(/\D/g, '').slice(0, 5) : '');
const decimal = (value, fallback) => {
  if (typeof value !== 'string' && typeof value !== 'number') return fallback;
  const text = String(value);
  return /^\d{0,9}(\.\d{0,3})?$/.test(text) ? text : fallback;
};

/**
 * Turns anything (such as JSON read back from storage) into a valid settings
 * object. Unknown or malformed fields fall back to the defaults, so stale or
 * hand-edited data can never break the app.
 */
export function sanitizeSettings(raw) {
  const input = isObject(raw) ? raw : {};
  const compress = isObject(input.compress) ? input.compress : {};
  const resize = isObject(input.resize) ? input.resize : {};
  const d = DEFAULT_SETTINGS;

  const allowUpscale = bool(resize.allowUpscale, d.resize.allowUpscale);
  return {
    format: oneOf(input.format, Object.keys(IMAGE_FORMATS), d.format),
    compress: {
      mode: oneOf(compress.mode, ['quality', 'target'], d.compress.mode),
      quality: int(compress.quality, 1, 100, d.compress.quality),
      targetValue: decimal(compress.targetValue, d.compress.targetValue),
      targetUnit: oneOf(compress.targetUnit, ['KB', 'MB'], d.compress.targetUnit),
    },
    resize: {
      mode: oneOf(resize.mode, ['none', 'dimensions', 'percent'], d.resize.mode),
      width: digits(resize.width),
      height: digits(resize.height),
      lockAspect: bool(resize.lockAspect, d.resize.lockAspect),
      percent: int(resize.percent, 1, allowUpscale ? MAX_UPSCALE_PERCENT : 100, d.resize.percent),
      fit: oneOf(resize.fit, ['fit', 'fill', 'crop'], d.resize.fit),
      allowUpscale,
    },
  };
}

/** True when two settings objects describe the same work. */
export const sameSettings = (a, b) => JSON.stringify(sanitizeSettings(a)) === JSON.stringify(sanitizeSettings(b));
