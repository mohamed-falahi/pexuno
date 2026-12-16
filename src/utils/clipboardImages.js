import { IMAGE_FORMATS } from '../constants/formats.js';

const EXTENSION_BY_MIME = Object.fromEntries(Object.values(IMAGE_FORMATS).map((format) => [format.mime, format.outputExtension]));
const pad = (n, width = 2) => String(n).padStart(width, '0');

/** "20261216-010203" in local time. */
export function pasteStamp(date) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

/** True when the paste target is somewhere you type text (a paste there is a text paste). */
export function isTextTarget(target) {
  if (!target || typeof target !== 'object') return false;
  if (target.isContentEditable) return true;
  const tag = String(target.tagName ?? '').toLowerCase();
  if (tag === 'textarea') return true;
  if (tag !== 'input') return false;
  return !['checkbox', 'radio', 'button', 'submit', 'range', 'file'].includes(String(target.type ?? 'text').toLowerCase());
}

/**
 * Pulls image files out of a paste. Screenshots and copied images arrive as
 * files with a generic name ("image.png"), and two different screenshots can
 * look identical to the duplicate check, so each one gets a unique name.
 * Non-image items (text, other files) are ignored.
 */
export function imagesFromClipboard(clipboardData, now = new Date()) {
  const items = Array.from(clipboardData?.items ?? []);
  const files = items
    .filter((item) => item.kind === 'file' && String(item.type).startsWith('image/'))
    .map((item) => item.getAsFile())
    .filter(Boolean);

  // Some browsers only fill `files`.
  const list = files.length > 0 ? files : Array.from(clipboardData?.files ?? []).filter((file) => String(file.type).startsWith('image/'));

  const stamp = pasteStamp(now);
  return list.map((file, index) => {
    const extension = EXTENSION_BY_MIME[file.type] ?? 'png';
    const suffix = list.length > 1 ? `-${index + 1}` : '';
    return new File([file], `pasted-image-${stamp}${suffix}.${extension}`, {
      type: file.type,
      lastModified: now.getTime() + index,
    });
  });
}
