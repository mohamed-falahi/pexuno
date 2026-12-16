import { throwIfAborted } from './errors.js';

/**
 * Finds the highest quality whose encoded size fits within `targetBytes`.
 *
 * File size rises with quality, so a binary search needs about log2(100) ≈ 7
 * encodes plus the two endpoint checks.
 *
 * `encode(quality)` resolves to anything with a `size` (a Blob). Returns
 *   { blob, quality, met: true }   the best fit, or
 *   { blob, quality: 1, met: false } the smallest we can make, which is still too big.
 *
 * `onAttempt(n, quality)` is called before each test encode so a UI can say
 * "test 3" honestly. The total isn't known in advance, so no percentage is given.
 */
export async function findBestQuality({
  encode,
  targetBytes,
  signal,
  onAttempt,
  minQuality = 1,
  maxQuality = 100,
}) {
  let attempts = 0;
  const run = async (quality) => {
    throwIfAborted(signal);
    attempts += 1;
    onAttempt?.(attempts, quality);
    return encode(quality);
  };

  const best = await run(maxQuality);
  if (best.size <= targetBytes) {
    return { blob: best, quality: maxQuality, met: true, attempts };
  }

  const smallest = await run(minQuality);
  if (smallest.size > targetBytes) {
    return { blob: smallest, quality: minQuality, met: false, attempts };
  }

  let low = minQuality; // known to fit
  let high = maxQuality; // known not to fit
  let fitting = smallest;

  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    const candidate = await run(middle);
    if (candidate.size <= targetBytes) {
      low = middle;
      fitting = candidate;
    } else {
      high = middle;
    }
  }

  return { blob: fitting, quality: low, met: true, attempts };
}
