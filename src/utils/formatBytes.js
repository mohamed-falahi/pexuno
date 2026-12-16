const UNITS = ['B', 'KB', 'MB', 'GB'];

/** 1536 -> "1.5 KB". Uses 1024-based steps, like most file managers on desktop. */
export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;

  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }

  let rounded = Number(value.toFixed(value >= 100 ? 0 : 1));
  // 1023.96 KB rounds to 1024 — promote it to the next unit instead.
  if (rounded >= 1024 && unit < UNITS.length - 1) {
    rounded = Number((rounded / 1024).toFixed(1));
    unit += 1;
  }
  return `${rounded} ${UNITS[unit]}`;
}
