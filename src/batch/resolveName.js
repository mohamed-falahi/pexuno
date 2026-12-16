import { IMAGE_FORMATS } from '../constants/formats.js';
import { splitFileName } from '../utils/splitFileName.js';
import { applyPattern } from './namePattern.js';

/**
 * The name to use for an image's output (before cleaning and the extension):
 * what the user typed for that image, else the batch pattern, else '' (the default).
 */
export function resolveFileName({ typedName, pattern, image, index, formatId, now }) {
  if (typedName) return typedName;
  if (!pattern?.trim()) return '';
  return applyPattern(pattern, {
    baseName: splitFileName(image.name).base,
    index: index + 1,
    extension: IMAGE_FORMATS[formatId].outputExtension,
    now,
  });
}
