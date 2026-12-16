import { WORKER_IDLE_MS, WORKER_PROBE_TIMEOUT_MS } from '../../constants/config.js';
import { DecodeCache } from '../decodeCache.js';
import { detectEncodingSupport } from '../encodingSupport.js';
import { abortError, isAbortError } from '../errors.js';
import { runJob } from '../runJob.js';
import { computeLimits } from './limits.js';
import { WorkerClient } from './WorkerClient.js';

const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * The single entry point for image processing.
 *
 *   worker mode  Jobs run in Web Workers (OffscreenCanvas). One dedicated
 *                worker serves the editor preview and keeps the open image
 *                decoded; a separate pool serves batch jobs.
 *   main mode    Used when workers or OffscreenCanvas aren't available (or
 *                with ?engine=main). The same code runs on the page.
 *
 * The mode is decided once, by asking a real worker what it can do.
 */
export class ProcessingEngine {
  #createWorker;
  #forceMode;
  #probeTimeoutMs;
  #idleMs;
  #limits;
  #info;
  #listeners = new Set();

  #preview = null; // dedicated WorkerClient for the editor
  #previewBytes = 0;
  #pool = new Set(); // batch WorkerClients
  #idle = []; // [{ client, timer }]
  #mainCache = new DecodeCache();
  #disposed = false;

  constructor({
    createWorker = null,
    forceMode = null,
    hardwareConcurrency = globalThis.navigator?.hardwareConcurrency,
    deviceMemory = globalThis.navigator?.deviceMemory,
    probeTimeoutMs = WORKER_PROBE_TIMEOUT_MS,
    idleMs = WORKER_IDLE_MS,
  } = {}) {
    this.#createWorker = createWorker;
    this.#forceMode = forceMode;
    this.#probeTimeoutMs = probeTimeoutMs;
    this.#idleMs = idleMs;
    this.#limits = computeLimits({ hardwareConcurrency, deviceMemory });
    this.#info = {
      mode: 'detecting',
      reason: null,
      support: null,
      concurrency: 1,
      memoryBudget: this.#limits.memoryBudget,
    };
    this.ready = this.#init();
  }

  /* ------------------------------------------------------------ info */

  getInfo = () => this.#info;

  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  #setInfo(patch) {
    this.#info = { ...this.#info, ...patch };
    this.#listeners.forEach((listener) => listener());
  }

  /** Estimated bytes held by the editor's cached image (counts against the batch budget). */
  reservedBytes = () => this.#previewBytes;

  /* ------------------------------------------------------ detection */

  async #init() {
    if (this.#forceMode === 'main') return this.#useMain('Background processing was switched off with ?engine=main.');
    if (!this.#createWorker) return this.#useMain('This browser has no Web Workers.');

    let client = null;
    try {
      client = new WorkerClient(this.#createWorker);
      const { caps, support } = await client.probe(this.#probeTimeoutMs);
      if (!caps.canProcess) {
        client.terminate();
        return this.#useMain(`This browser’s workers can’t process images (missing ${caps.missing.join(', ')}).`);
      }
      this.#preview = client;
      this.#setInfo({ mode: 'worker', reason: null, support, concurrency: this.#limits.concurrency });
    } catch (error) {
      client?.terminate();
      return this.#useMain(`Background workers couldn’t start (${error?.message ?? 'unknown error'}).`);
    }
    return this.#info;
  }

  async #useMain(reason) {
    this.#teardownWorkers();
    const support = await detectEncodingSupport();
    this.#setInfo({ mode: 'main', reason, support, concurrency: 1 });
    return this.#info;
  }

  /* ------------------------------------------------------------- jobs */

  /**
   * Batch job: runs on a pooled worker. Cancelling stops the worker outright,
   * which immediately frees whatever memory it was using.
   * @param job { file, settings }
   */
  async runBatchJob(job, { signal, onStage } = {}) {
    await this.ready;
    if (this.#info.mode === 'main') return this.#runMain(job, { signal, onStage, yieldFirst: true });

    const client = this.#acquire();
    const onAbort = () => client.terminate();
    signal?.addEventListener('abort', onAbort, { once: true });

    try {
      return await client.run({ file: job.file, settings: job.settings }, { signal, onStage });
    } catch (error) {
      // Terminating the worker on abort rejects with "worker stopped"; report it as the cancellation it is.
      if (signal?.aborted) throw abortError();
      if (error?.code === 'unsupported-environment') {
        await this.#useMain(`This browser’s workers can’t process images (${error.message}).`);
        return this.#runMain(job, { signal, onStage, yieldFirst: true });
      }
      throw error;
    } finally {
      signal?.removeEventListener('abort', onAbort);
      this.#giveBack(client);
    }
  }

  /**
   * Editor preview. The open image stays decoded between calls (keyed by
   * `job.key`) so adjusting a slider doesn't decode it again.
   * @param job { key, file, settings, width, height }
   */
  async runPreviewJob(job, { signal, onStage } = {}) {
    await this.ready;
    if (this.#info.mode === 'main') {
      return this.#runMain(job, { signal, onStage, cache: this.#mainCache, cacheKey: job.key, wantAlpha: true });
    }

    this.#previewBytes = (job.width ?? 0) * (job.height ?? 0) * 4;
    if (!this.#preview?.alive) this.#preview = new WorkerClient(this.#createWorker);

    try {
      return await this.#preview.run(
        { file: job.file, settings: job.settings, cacheKey: job.key, wantAlpha: true },
        { signal, onStage },
      );
    } catch (error) {
      if (error?.code === 'unsupported-environment') {
        await this.#useMain(`This browser’s workers can’t process images (${error.message}).`);
        return this.#runMain(job, { signal, onStage, cache: this.#mainCache, cacheKey: job.key, wantAlpha: true });
      }
      throw error;
    }
  }

  /** Frees the editor's cached decoded image. */
  releasePreview(key) {
    this.#mainCache.release(key);
    this.#preview?.release(key);
    this.#previewBytes = 0;
  }

  async #runMain(job, { signal, onStage, cache = null, cacheKey = null, wantAlpha = false, yieldFirst = false }) {
    // Let the page paint and handle input between jobs, since this shares its thread.
    if (yieldFirst) await yieldToMain();
    return runJob({
      file: job.file,
      settings: job.settings,
      signal,
      cache,
      cacheKey,
      wantAlpha,
      allowImageElement: true,
      onStage: (stage) => onStage?.(stage, {}),
      onAttempt: (attempt, quality) => onStage?.('searching', { attempt, quality }),
    });
  }

  /* -------------------------------------------------------- the pool */

  #acquire() {
    const idle = this.#idle.pop();
    if (idle) {
      clearTimeout(idle.timer);
      return idle.client;
    }
    const client = new WorkerClient(this.#createWorker);
    this.#pool.add(client);
    return client;
  }

  #giveBack(client) {
    if (!client.alive || this.#disposed) {
      this.#pool.delete(client);
      return;
    }
    // Workers hold memory even when idle, so retire them after a while.
    const timer = setTimeout(() => {
      this.#idle = this.#idle.filter((entry) => entry.client !== client);
      this.#pool.delete(client);
      client.terminate();
    }, this.#idleMs);
    this.#idle.push({ client, timer });
  }

  /** Number of live workers, including the editor's. Useful for diagnostics and tests. */
  get workerCount() {
    return this.#pool.size + (this.#preview?.alive ? 1 : 0);
  }

  #teardownWorkers() {
    this.#preview?.terminate();
    this.#preview = null;
    this.#idle.forEach(({ client, timer }) => {
      clearTimeout(timer);
      client.terminate();
    });
    this.#idle = [];
    this.#pool.forEach((client) => client.terminate());
    this.#pool.clear();
  }

  dispose() {
    this.#disposed = true;
    this.#teardownWorkers();
    this.#mainCache.clear();
    this.#listeners.clear();
  }
}

export { isAbortError };
