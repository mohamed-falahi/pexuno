/* Image processing worker. Everything heavy happens here so the page stays responsive.
 *
 * Protocol (page → worker):
 *   { type: 'probe' }                                    report what this worker can do
 *   { type: 'run', jobId, file, settings, cacheKey?, wantAlpha? }
 *   { type: 'cancel', jobId }                            stop at the next checkpoint
 *   { type: 'release', key }                             drop the cached decoded image
 * (worker → page):
 *   { type: 'caps', caps, support }
 *   { type: 'stage', jobId, stage, attempt?, quality? }  what it's doing now (never a percentage)
 *   { type: 'result', jobId, result }                    result.blob is passed by reference, not copied
 *   { type: 'error', jobId, error }
 */
import { evaluateCapabilities } from '../processing/capabilities.js';
import { DecodeCache } from '../processing/decodeCache.js';
import { detectEncodingSupport } from '../processing/encodingSupport.js';
import { classifyError, serializeError } from '../processing/errors.js';
import { runJob } from '../processing/runJob.js';

const cache = new DecodeCache();
const controllers = new Map();

async function probe() {
  let canvas2d = true;
  try {
    canvas2d = Boolean(new OffscreenCanvas(1, 1).getContext('2d'));
  } catch {
    canvas2d = false;
  }
  const caps = evaluateCapabilities(self, { canvas2d });
  const support = caps.canProcess ? await detectEncodingSupport() : null;
  self.postMessage({ type: 'caps', caps, support });
}

async function run({ jobId, file, settings, cacheKey = null, wantAlpha = false }) {
  const controller = new AbortController();
  controllers.set(jobId, controller);

  try {
    const result = await runJob({
      file,
      settings,
      signal: controller.signal,
      cache: cacheKey == null ? null : cache,
      cacheKey,
      wantAlpha,
      onStage: (stage) => self.postMessage({ type: 'stage', jobId, stage }),
      onAttempt: (attempt, quality) =>
        self.postMessage({ type: 'stage', jobId, stage: 'searching', attempt, quality }),
    });
    self.postMessage({ type: 'result', jobId, result });
  } catch (error) {
    self.postMessage({ type: 'error', jobId, error: serializeError(classifyError(error)) });
  } finally {
    controllers.delete(jobId);
  }
}

self.onmessage = (event) => {
  const message = event.data;
  switch (message?.type) {
    case 'probe':
      probe();
      break;
    case 'run':
      run(message);
      break;
    case 'cancel':
      controllers.get(message.jobId)?.abort();
      break;
    case 'release':
      cache.release(message.key);
      break;
    default:
      break;
  }
};
