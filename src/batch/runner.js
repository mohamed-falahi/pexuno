import { isAbortError } from '../processing/errors.js';

const ACTIVE = new Set(['pending', 'processing']);
const FINISHED = new Set(['completed', 'failed', 'cancelled']);

/**
 * A processing queue. No React, no DOM, no knowledge of workers: it is handed
 * a `run(job, { signal, onStage })` function and decides *when* to call it.
 *
 * Rules
 *  - First in, first out.
 *  - At most `concurrency()` jobs at once.
 *  - A job only starts if its estimated memory fits in `memoryBudget()` together
 *    with the jobs already running (the first job always runs, however big,
 *    because refusing it would make the image impossible to process at all).
 *  - An image already pending/processing is never queued twice, and a completed
 *    image is not redone unless its settings changed.
 *  - Cancelling aborts the job's signal; the result of a cancelled job is ignored.
 *
 * Item statuses: pending → processing → completed | failed, or cancelled.
 *
 * Job: { id, name, file, settings, settingsKey, outputName, estimateBytes }
 */
export class BatchRunner {
  #run;
  #concurrency;
  #memoryBudget;
  #reservedBytes;

  #items = new Map();
  #fifo = [];
  #running = new Map(); // id -> { controller, token, bytes }
  #runIds = new Set();
  #listeners = new Set();
  #snapshot;
  #token = 0;

  constructor({ run, concurrency = () => 1, memoryBudget = () => Infinity, reservedBytes = () => 0 }) {
    this.#run = run;
    this.#concurrency = concurrency;
    this.#memoryBudget = memoryBudget;
    this.#reservedBytes = reservedBytes;
    this.#snapshot = this.#buildSnapshot();
  }

  /* ------------------------------------------------------------ store */

  subscribe = (listener) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  getSnapshot = () => this.#snapshot;

  #emit() {
    this.#snapshot = this.#buildSnapshot();
    this.#listeners.forEach((listener) => listener());
  }

  #buildSnapshot() {
    const items = [...this.#items.values()];
    const counts = { pending: 0, processing: 0, completed: 0, failed: 0, cancelled: 0 };
    items.forEach((item) => {
      counts[item.status] += 1;
    });

    const run = { total: 0, pending: 0, processing: 0, completed: 0, failed: 0, cancelled: 0 };
    this.#runIds.forEach((id) => {
      const item = this.#items.get(id);
      if (!item) return;
      run.total += 1;
      run[item.status] += 1;
    });

    return {
      items,
      counts,
      run: { ...run, finished: run.completed + run.failed + run.cancelled },
      active: counts.pending + counts.processing > 0,
    };
  }

  #patch(id, changes) {
    const item = this.#items.get(id);
    if (!item) return;
    const next = { ...item, ...changes };
    if (changes.status && FINISHED.has(changes.status)) next.finishedAt = Date.now();
    this.#items.set(id, next);
  }

  /* ---------------------------------------------------------- queueing */

  /**
   * Adds jobs. Returns { queued: id[], skipped: { id, reason }[] } where reason is
   * 'in-progress' (already pending/processing) or 'up-to-date' (completed with
   * identical settings).
   */
  enqueue(jobs) {
    const queued = [];
    const skipped = [];

    // Nothing active means this is a new run, so progress starts again from zero.
    if (!this.#isActive()) this.#runIds = new Set();

    for (const job of jobs) {
      const existing = this.#items.get(job.id);
      if (existing && ACTIVE.has(existing.status)) {
        skipped.push({ id: job.id, reason: 'in-progress' });
        continue;
      }
      if (existing?.status === 'completed' && existing.settingsKey === job.settingsKey) {
        skipped.push({ id: job.id, reason: 'up-to-date' });
        continue;
      }

      this.#items.set(job.id, {
        id: job.id,
        name: job.name,
        status: 'pending',
        stage: null,
        detail: null,
        job,
        settingsKey: job.settingsKey,
        outputName: job.outputName,
        attempts: existing?.attempts ?? 0,
        result: null, // a redo replaces the old result; drop it so its memory is freed
        error: null,
        startedAt: null,
        finishedAt: null,
      });
      this.#fifo.push(job.id);
      this.#runIds.add(job.id);
      queued.push(job.id);
    }

    this.#emit();
    this.#pump();
    return { queued, skipped };
  }

  #isActive() {
    for (const item of this.#items.values()) if (ACTIVE.has(item.status)) return true;
    return false;
  }

  #pump() {
    let changed = false;

    while (this.#fifo.length > 0) {
      if (this.#running.size >= Math.max(1, this.#concurrency())) break;

      const id = this.#fifo[0];
      const item = this.#items.get(id);
      if (!item || item.status !== 'pending') {
        this.#fifo.shift();
        continue;
      }

      const bytes = item.job.estimateBytes ?? 0;
      if (this.#running.size > 0 && this.#usedBytes() + bytes > this.#memoryBudget()) break;

      this.#fifo.shift();
      this.#start(item, bytes);
      changed = true;
    }

    if (changed) this.#emit();
  }

  #usedBytes() {
    let total = this.#reservedBytes();
    this.#running.forEach((entry) => {
      total += entry.bytes;
    });
    return total;
  }

  #start(item, bytes) {
    const controller = new AbortController();
    const token = ++this.#token;
    this.#running.set(item.id, { controller, token, bytes });
    this.#patch(item.id, {
      status: 'processing',
      stage: 'starting',
      detail: null,
      attempts: item.attempts + 1,
      startedAt: Date.now(),
      error: null,
    });

    let pending;
    try {
      pending = Promise.resolve(
        this.#run(item.job, {
          signal: controller.signal,
          onStage: (stage, detail) => this.#onStage(item.id, token, stage, detail),
        }),
      );
    } catch (error) {
      pending = Promise.reject(error);
    }
    pending
      .then(
        (result) => this.#finish(item.id, token, { result }),
        (error) => this.#finish(item.id, token, { error }),
      );
  }

  #onStage(id, token, stage, detail) {
    const entry = this.#running.get(id);
    if (!entry || entry.token !== token) return;
    const item = this.#items.get(id);
    const attempt = detail?.attempt ?? null;
    if (item.stage === stage && (item.detail?.attempt ?? null) === attempt) return;
    this.#patch(id, { stage, detail: attempt == null ? null : { attempt, quality: detail.quality } });
    this.#emit();
  }

  #finish(id, token, outcome) {
    const entry = this.#running.get(id);
    // Cancelled, removed or replaced while it was running: whatever it produced is discarded.
    if (!entry || entry.token !== token) return;
    this.#running.delete(id);

    if ('error' in outcome) {
      if (isAbortError(outcome.error)) {
        this.#patch(id, { status: 'cancelled', stage: null, detail: null });
      } else {
        this.#patch(id, {
          status: 'failed',
          stage: null,
          detail: null,
          error: { message: outcome.error?.message ?? 'Processing failed.', code: outcome.error?.code ?? null },
        });
      }
    } else {
      this.#patch(id, { status: 'completed', stage: null, detail: null, result: outcome.result });
    }

    this.#emit();
    this.#pump();
  }

  /* ------------------------------------------------------ cancellation */

  #cancelOne(id) {
    const item = this.#items.get(id);
    if (!item) return false;

    if (item.status === 'pending') {
      this.#fifo = this.#fifo.filter((queuedId) => queuedId !== id);
    } else if (item.status === 'processing') {
      const entry = this.#running.get(id);
      this.#running.delete(id);
      entry?.controller.abort();
    } else {
      return false;
    }
    this.#patch(id, { status: 'cancelled', stage: null, detail: null });
    return true;
  }

  cancel(id) {
    if (this.#cancelOne(id)) {
      this.#emit();
      this.#pump();
    }
  }

  /** Stops everything that hasn't finished. Finished results are kept. */
  cancelAll() {
    let any = false;
    for (const id of [...this.#items.keys()]) any = this.#cancelOne(id) || any;
    if (any) this.#emit();
  }

  /** Forgets images entirely (for example, because they were removed from the workspace). */
  remove(ids) {
    let any = false;
    for (const id of ids) {
      if (!this.#items.has(id)) continue;
      this.#cancelOne(id);
      this.#items.delete(id);
      this.#runIds.delete(id);
      any = true;
    }
    if (any) {
      this.#emit();
      this.#pump();
    }
  }

  /** Drops completed, failed and cancelled entries (and with them, the result files in memory). */
  clearFinished() {
    const ids = [...this.#items.values()].filter((item) => FINISHED.has(item.status)).map((item) => item.id);
    this.remove(ids);
  }

  dispose() {
    this.cancelAll();
    this.#listeners.clear();
  }
}
