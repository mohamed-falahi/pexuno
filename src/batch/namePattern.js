/**
 * Output name patterns for a whole batch, e.g. "{name}-web" or "holiday-{n:3}".
 *
 *   {name}    original file name without its extension
 *   {n}       position in the workspace, starting at 1   ({n:3} pads to 001)
 *   {date}    today, as 2026-12-16
 *   {format}  the output format's extension (jpg, png, webp, avif)
 */
export const MAX_PATTERN_LENGTH = 120;

export const NAME_TOKENS = Object.freeze([
  { token: '{name}', description: 'Original name' },
  { token: '{n}', description: 'Number (1, 2, 3…)' },
  { token: '{n:3}', description: 'Number with zeros (001)' },
  { token: '{date}', description: 'Today’s date' },
  { token: '{format}', description: 'Output format' },
]);

const TOKEN = /\{([a-z]+)(?::(\d))?\}/gi;
const pad = (n, width = 2) => String(n).padStart(width, '0');

export const formatDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Fills in a pattern. Unknown tokens are left as typed (and reported by `unknownTokens`). */
export function applyPattern(pattern, { baseName, index, extension, now = new Date() }) {
  return String(pattern ?? '').replace(TOKEN, (whole, key, width) => {
    switch (key.toLowerCase()) {
      case 'name':
        return baseName;
      case 'n':
        return width ? pad(index, Number(width)) : String(index);
      case 'date':
        return formatDate(now);
      case 'format':
        return extension;
      default:
        return whole;
    }
  });
}

const KNOWN = new Set(['name', 'n', 'date', 'format']);

/** Tokens in the pattern that Pexuno doesn't know, such as "{title}". */
export function unknownTokens(pattern) {
  const found = [];
  for (const match of String(pattern ?? '').matchAll(TOKEN)) {
    if (!KNOWN.has(match[1].toLowerCase())) found.push(match[0]);
  }
  return [...new Set(found)];
}

/** A pattern that gives every image the same name (no {name} or {n}) would only produce "(2)", "(3)"… */
export const isRepetitive = (pattern) => !/\{(name|n)(?::\d)?\}/i.test(String(pattern ?? ''));
