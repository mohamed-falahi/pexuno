const UNIT_BYTES = { KB: 1024, MB: 1024 * 1024 };

/**
 * "1.5" + "MB" -> 1572864. Returns null for empty, zero or invalid input.
 * Uses the same 1024-based units that file sizes are displayed in.
 */
export function targetToBytes(value, unit) {
  const number = Number.parseFloat(String(value).replace(',', '.'));
  const multiplier = UNIT_BYTES[unit];
  if (!Number.isFinite(number) || number <= 0 || !multiplier) return null;
  return Math.max(1, Math.floor(number * multiplier));
}
