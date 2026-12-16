import { splitFileName } from '../utils/splitFileName.js';

/**
 * Makes names unique inside one ZIP, ignoring case (Windows and macOS treat
 * "A.webp" and "a.webp" as the same file). Duplicates become "name (2).ext".
 * Order is kept, and the first holder of a name keeps it.
 */
export function uniqueNames(names) {
  const used = new Set();
  return names.map((name) => {
    let candidate = name;
    if (used.has(candidate.toLowerCase())) {
      const { base, extension } = splitFileName(name);
      let counter = 2;
      do {
        candidate = `${base} (${counter})${extension}`;
        counter += 1;
      } while (used.has(candidate.toLowerCase()));
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}

const pad = (value) => String(value).padStart(2, '0');

/** pexuno-images-2026-12-15.zip (local date) */
export function zipFileName(date = new Date()) {
  return `pexuno-images-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}
