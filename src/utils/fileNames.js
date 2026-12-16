import { IMAGE_FORMATS } from '../constants/formats.js';
import { splitFileName } from './splitFileName.js';

const MAX_BASE_LENGTH = 120;
const RESERVED_WINDOWS_NAMES = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;
const IMAGE_EXTENSION = /\.(jpe?g|png|webp|avif)$/i;

/**
 * Turns whatever was typed into a safe file name (without extension):
 * strips path separators and characters Windows/macOS reject, control characters,
 * and an image extension the user may have typed (we add the correct one).
 */
export function sanitizeFileName(input) {
  let name = String(input ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/[\\/:*?"<>|]/g, '')
    .trim()
    .replace(IMAGE_EXTENSION, '')
    .replace(/[. ]+$/g, '')
    .replace(/^\.+/, '')
    .trim();

  if (name.length > MAX_BASE_LENGTH) name = name.slice(0, MAX_BASE_LENGTH).trim();
  if (RESERVED_WINDOWS_NAMES.test(name)) name = `${name}_`;
  return name;
}

/** "photo.final.jpg" -> "photo.final-optimized" */
export function defaultOutputBase(originalName) {
  const { base } = splitFileName(originalName || 'image');
  return `${sanitizeFileName(base) || 'image'}-optimized`;
}

/** Final download name: custom name if usable, otherwise "<original>-optimized". */
export function buildOutputName({ customName, originalName, formatId }) {
  const extension = IMAGE_FORMATS[formatId].outputExtension;
  const base = sanitizeFileName(customName) || defaultOutputBase(originalName);
  return `${base}.${extension}`;
}
