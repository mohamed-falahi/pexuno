import { DEFAULT_QUALITY, MAX_UPSCALE_PERCENT } from '../constants/presets.js';
import { targetToBytes } from '../utils/parseSize.js';

/** What the user edits. Text fields stay strings so typing "" or "1." works. */
export const DEFAULT_SETTINGS = Object.freeze({
  format: 'webp',
  compress: Object.freeze({
    mode: 'quality', // 'quality' | 'target'
    quality: DEFAULT_QUALITY,
    targetValue: '500',
    targetUnit: 'KB',
  }),
  resize: Object.freeze({
    mode: 'none', // 'none' | 'dimensions' | 'percent'
    width: '',
    height: '',
    lockAspect: true,
    percent: 100,
    fit: 'fit', // 'fit' | 'fill' | 'crop'
    allowUpscale: false,
  }),
});

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Converts editable settings to the numbers the processing pipeline uses. */
export function toEngineSettings(settings) {
  const { format, compress, resize } = settings;
  const targetBytes =
    compress.mode === 'target' ? targetToBytes(compress.targetValue, compress.targetUnit) : null;

  return {
    format,
    quality: clamp(Math.round(Number(compress.quality) || DEFAULT_QUALITY), 1, 100),
    targetBytes,
    resize: {
      mode: resize.mode,
      width: resize.width === '' ? null : Number(resize.width),
      height: resize.height === '' ? null : Number(resize.height),
      percent: clamp(Math.round(Number(resize.percent) || 100), 1, MAX_UPSCALE_PERCENT),
      fit: resize.fit,
      allowUpscale: resize.allowUpscale,
    },
  };
}
