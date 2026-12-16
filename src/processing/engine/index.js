import { ProcessingEngine } from './ProcessingEngine.js';

const createProcessingWorker = () =>
  new Worker(new URL('../../workers/processing.worker.js', import.meta.url), {
    type: 'module',
    name: 'pexuno-processing',
  });

let engine = null;

/**
 * The one engine for the whole app (workers are expensive, so they're shared).
 *
 * `?engine=main` forces on-page processing, which is useful for comparing
 * performance or troubleshooting. Anything else uses workers when possible.
 */
export function getEngine() {
  if (!engine) {
    let forceMode = null;
    try {
      forceMode = new URLSearchParams(globalThis.location?.search ?? '').get('engine') === 'main' ? 'main' : null;
    } catch {
      forceMode = null;
    }
    engine = new ProcessingEngine({
      createWorker: typeof Worker === 'undefined' ? null : createProcessingWorker,
      forceMode,
    });
  }
  return engine;
}
