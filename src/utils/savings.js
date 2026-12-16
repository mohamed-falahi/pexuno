/**
 * Compares two real file sizes. Never estimates: callers pass measured byte counts.
 *   kind 'saved'  – the new file is smaller (percent > 0)
 *   kind 'larger' – the new file is bigger  (percent > 0, meaning "larger by")
 *   kind 'same'   – identical size
 */
export function computeSavings(originalBytes, newBytes) {
  if (!(originalBytes > 0) || !(newBytes >= 0)) return null;

  const difference = originalBytes - newBytes;
  if (difference === 0) return { kind: 'same', percent: 0, bytes: 0 };

  const percent = (Math.abs(difference) / originalBytes) * 100;
  return {
    kind: difference > 0 ? 'saved' : 'larger',
    percent,
    bytes: Math.abs(difference),
  };
}

export function formatPercent(percent) {
  if (percent >= 100) return '100%';
  if (percent > 0 && percent < 0.1) return '<0.1%';
  return `${percent.toFixed(1)}%`;
}
