import {
  MAX_CONCURRENCY,
  MAX_MEMORY_BUDGET,
  MEMORY_BUDGET_PER_GB_RAM,
  MIN_MEMORY_BUDGET,
} from '../../constants/config.js';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * How many images may run at once and how much estimated working memory they
 * may use together. Conservative on purpose: a phone with 2 GB of RAM and a
 * workstation shouldn't get the same answer.
 *
 * `deviceMemory` (GB) is only exposed by some browsers; when it's missing we
 * assume 4 GB.
 */
export function computeLimits({ hardwareConcurrency, deviceMemory } = {}) {
  const cores = Number.isFinite(hardwareConcurrency) && hardwareConcurrency > 0 ? hardwareConcurrency : 4;
  const memoryGb = Number.isFinite(deviceMemory) && deviceMemory > 0 ? deviceMemory : 4;

  // Leave cores for the page itself and the preview worker.
  let concurrency = clamp(Math.floor(cores / 2), 1, MAX_CONCURRENCY);
  if (memoryGb <= 2) concurrency = 1;
  else if (memoryGb <= 4) concurrency = Math.min(concurrency, 2);

  const memoryBudget = clamp(memoryGb * MEMORY_BUDGET_PER_GB_RAM, MIN_MEMORY_BUDGET, MAX_MEMORY_BUDGET);
  return { concurrency, memoryBudget };
}
