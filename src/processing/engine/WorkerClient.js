import { ProcessingError, abortError, reviveError } from '../errors.js';

const CRASHED =
  'The background worker stopped unexpectedly. The image may be too large for this device’s memory. Try a smaller size, or process fewer images at once.';

/**
 * Wraps one Worker: promise-based jobs, stage callbacks, cancellation, and
 * crash handling. A crashed or terminated client rejects everything it was
 * doing and refuses new work; the engine simply makes a new one.
 */
export class WorkerClient {
  #worker;
  #pending = new Map();
  #nextId = 1;
  #alive = true;
  #probe = null;

  constructor(createWorker) {
    this.#worker = createWorker();
    this.#worker.onmessage = (event) => this.#handle(event.data);
    this.#worker.onerror = (event) => {
      // Stop the browser from also reporting it as an uncaught page error.
      event?.preventDefault?.();
      this.#fail(new ProcessingError(CRASHED, 'worker-crashed'));
    };
    this.#worker.onmessageerror = () => this.#fail(new ProcessingError(CRASHED, 'worker-crashed'));
  }

  get alive() {
    return this.#alive;
  }

  get busy() {
    return this.#pending.size > 0;
  }

  /** Asks the worker what it can do. Rejects if it doesn't answer in time. */
  probe(timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.#probe = null;
        reject(new ProcessingError('The worker did not respond.', 'worker-timeout'));
      }, timeoutMs);
      this.#probe = {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      };
      this.#post({ type: 'probe' });
    });
  }

  /**
   * Runs a job. Aborting the signal rejects immediately and asks the worker
   * to stop at its next checkpoint.
   */
  run(job, { signal, onStage } = {}) {
    if (!this.#alive) return Promise.reject(new ProcessingError(CRASHED, 'worker-crashed'));
    if (signal?.aborted) return Promise.reject(abortError());

    const jobId = this.#nextId++;
    return new Promise((resolve, reject) => {
      const finish = () => {
        signal?.removeEventListener('abort', onAbort);
        this.#pending.delete(jobId);
      };
      const onAbort = () => {
        finish();
        if (this.#alive) this.#post({ type: 'cancel', jobId });
        reject(abortError());
      };

      this.#pending.set(jobId, {
        onStage,
        resolve: (value) => {
          finish();
          resolve(value);
        },
        reject: (error) => {
          finish();
          reject(error);
        },
      });
      signal?.addEventListener('abort', onAbort, { once: true });

      try {
        this.#post({ type: 'run', jobId, ...job });
      } catch (error) {
        finish();
        reject(new ProcessingError(`Couldn’t send the image to the worker (${error?.message}).`, 'worker-post-failed'));
      }
    });
  }

  /** Tells the worker to drop a cached decoded image. */
  release(key) {
    if (this.#alive) this.#post({ type: 'release', key });
  }

  /** Stops the worker immediately and frees everything it held. */
  terminate() {
    this.#fail(new ProcessingError('The worker was stopped.', 'worker-terminated'));
  }

  #post(message) {
    this.#worker.postMessage(message);
  }

  #handle(message) {
    switch (message?.type) {
      case 'caps':
        this.#probe?.resolve(message);
        this.#probe = null;
        break;
      case 'stage':
        this.#pending.get(message.jobId)?.onStage?.(message.stage, {
          attempt: message.attempt,
          quality: message.quality,
        });
        break;
      case 'result':
        this.#pending.get(message.jobId)?.resolve(message.result);
        break;
      case 'error':
        this.#pending.get(message.jobId)?.reject(reviveError(message.error));
        break;
      default:
        break;
    }
  }

  #fail(error) {
    if (!this.#alive) return;
    this.#alive = false;
    try {
      this.#worker.terminate();
    } catch {
      /* already gone */
    }
    this.#probe?.reject(error);
    this.#probe = null;
    const pending = [...this.#pending.values()];
    this.#pending.clear();
    pending.forEach((job) => job.reject(error));
  }
}
