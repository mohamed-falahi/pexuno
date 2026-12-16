import { IMAGE_FORMATS } from '../constants/formats.js';

const FIT_WORDS = { fit: 'fit within', fill: 'fill', crop: 'crop to' };

/** One line summarising a set of settings, e.g. "WebP · quality 80 · fit within 800 × 450 px". */
export function describeSettings(settings) {
  const format = IMAGE_FORMATS[settings.format];
  const { compress, resize } = settings;

  let quality;
  if (!format.lossy) quality = 'lossless';
  else if (compress.mode === 'target') quality = `under ${compress.targetValue || '?'} ${compress.targetUnit}`;
  else quality = `quality ${compress.quality}`;

  let size;
  if (resize.mode === 'percent') size = `${resize.percent}% size`;
  else if (resize.mode === 'dimensions' && (resize.width || resize.height)) {
    size = `${FIT_WORDS[resize.fit]} ${resize.width || 'auto'} × ${resize.height || 'auto'} px`;
  } else size = 'original size';

  return `${format.label} · ${quality} · ${size}`;
}
