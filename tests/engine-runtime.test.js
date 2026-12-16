import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DecodeCache } from '../src/processing/decodeCache.js';
import { evaluateCapabilities, estimateJobBytes } from '../src/processing/capabilities.js';
import { ProcessingEngine } from '../src/processing/engine/ProcessingEngine.js';
import { computeLimits } from '../src/processing/engine/limits.js';
import { WorkerClient } from '../src/processing/engine/WorkerClient.js';
import { classifyError, reviveError, serializeError } from '../src/processing/errors.js';

const tick = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/* ---------------------------------------------------------- fake workers */

const CAPS_OK = { caps: { canProcess: true, missing: [] }, support: { webp: true, jpeg: true, png: true, avif: false } };

function makeFactory(behavior = {}) {
  const instances = [];
  class FakeWorker {
    constructor() {
      this.terminated = false;
      this.messages = [];
      instances.push(this);
    }
    postMessage(message) {
      this.messages.push(message);
      queueMicrotask(() => {
        if (this.terminated) return;
        const handler = behavior[message.type];
        if (handler) handler(message, this);
        else if (message.type === 'probe') this.reply({ type: 'caps', ...CAPS_OK });
        else if (message.type === 'run') this.reply({ type: 'result', jobId: message.jobId, result: { size: 1 } });
      });
    }
    terminate() {
      this.terminated = true;
    }
    reply(data) {
      this.onmessage?.({ data });
    }
    crash() {
      this.onerror?.({ preventDefault() {} });
    }
  }
  return { create: () => new FakeWorker(), instances };
}

const engineWith = (factory, extra = {}) =>
  new ProcessingEngine({ createWorker: factory.create, hardwareConcurrency: 8, deviceMemory: 8, ...extra });

/* ---------------------------------------------------------------- limits */

test('limits scale with the device and are always at least 1', () => {
  assert.equal(computeLimits({ hardwareConcurrency: 16, deviceMemory: 16 }).concurrency, 4);
  assert.equal(computeLimits({ hardwareConcurrency: 8, deviceMemory: 8 }).concurrency, 4);
  assert.equal(computeLimits({ hardwareConcurrency: 8, deviceMemory: 4 }).concurrency, 2);
  assert.equal(computeLimits({ hardwareConcurrency: 8, deviceMemory: 2 }).concurrency, 1);
  assert.equal(computeLimits({ hardwareConcurrency: 1, deviceMemory: 8 }).concurrency, 1);
  assert.equal(computeLimits({}).concurrency >= 1, true);
});

test('memory budget is bounded', () => {
  const MB = 1024 * 1024;
  assert.equal(computeLimits({ deviceMemory: 0.5 }).memoryBudget, 256 * MB);
  assert.equal(computeLimits({ deviceMemory: 4 }).memoryBudget, 512 * MB);
  assert.equal(computeLimits({ deviceMemory: 64 }).memoryBudget, 1024 * MB);
});

test('job memory estimate grows with source and output size', () => {
  const small = estimateJobBytes(1000, 1000, 500, 500);
  assert.ok(estimateJobBytes(4000, 3000, 500, 500) > small * 5);
  assert.ok(estimateJobBytes(1000, 1000, 1000, 1000) > small);
});

/* ---------------------------------------------------------- capabilities */

test('capabilities: everything present', () => {
  class Offscreen {}
  Offscreen.prototype.convertToBlob = () => {};
  const caps = evaluateCapabilities({ OffscreenCanvas: Offscreen, createImageBitmap() {} });
  assert.equal(caps.canProcess, true);
  assert.deepEqual(caps.missing, []);
});

test('capabilities: missing OffscreenCanvas, convertToBlob, 2D context or createImageBitmap', () => {
  class NoBlob {}
  class Full {}
  Full.prototype.convertToBlob = () => {};

  assert.deepEqual(evaluateCapabilities({ createImageBitmap() {} }).missing, ['OffscreenCanvas']);
  assert.deepEqual(
    evaluateCapabilities({ OffscreenCanvas: NoBlob, createImageBitmap() {} }).missing,
    ['OffscreenCanvas.convertToBlob'],
  );
  assert.deepEqual(
    evaluateCapabilities({ OffscreenCanvas: Full, createImageBitmap() {} }, { canvas2d: false }).missing,
    ['2D canvas in workers'],
  );
  assert.deepEqual(evaluateCapabilities({ OffscreenCanvas: Full }).missing, ['createImageBitmap']);
  assert.equal(evaluateCapabilities({}).canProcess, false);
});

/* ---------------------------------------------------------------- errors */

test('errors survive the worker boundary and are classified', () => {
  const original = Object.assign(new Error('x'), { name: 'ProcessingError', code: 'size-too-large' });
  const revived = reviveError(serializeError(original));
  assert.equal(revived.code, 'size-too-large');
  assert.equal(revived.name, 'ProcessingError');
  assert.equal(reviveError(serializeError(new DOMException('a', 'AbortError'))).name, 'AbortError');
  assert.equal(classifyError(new RangeError('Array buffer allocation failed')).code, 'out-of-memory');
  assert.equal(classifyError(new Error('weird')).code, 'processing-failed');
  assert.equal(classifyError(new DOMException('a', 'AbortError')).name, 'AbortError');
});

/* ---------------------------------------------------------- decode cache */

function fakeSource() {
  return { width: 10, height: 10, closed: 0, close() { this.closed += 1; } };
}

test('decode cache: same key reuses one decode', async () => {
  const cache = new DecodeCache();
  let loads = 0;
  const load = async () => {
    loads += 1;
    return fakeSource();
  };
  const a = await cache.acquire('k', load);
  const b = await cache.acquire('k', load);
  assert.equal(loads, 1);
  assert.equal(a.source, b.source);
  assert.equal(cache.bytes, 400);
});

test('decode cache: a new key evicts the old image, but only once nobody is using it', async () => {
  const cache = new DecodeCache();
  const first = await cache.acquire('one', async () => fakeSource());
  const second = await cache.acquire('two', async () => fakeSource());
  assert.equal(first.source.closed, 0, 'still in use by the first job');
  first.release();
  assert.equal(first.source.closed, 1);
  assert.equal(second.source.closed, 0);
  second.release();
  assert.equal(second.source.closed, 0, 'the current entry stays cached');
  cache.release('two');
  assert.equal(second.source.closed, 1);
});

test('decode cache: release is idempotent and clear() frees idle entries', async () => {
  const cache = new DecodeCache();
  const lease = await cache.acquire('k', async () => fakeSource());
  lease.release();
  lease.release();
  cache.clear();
  assert.equal(lease.source.closed, 1);
});

test('decode cache: failed decodes are not cached', async () => {
  const cache = new DecodeCache();
  await assert.rejects(cache.acquire('k', async () => { throw new Error('bad'); }), /bad/);
  const lease = await cache.acquire('k', async () => fakeSource());
  assert.ok(lease.source);
});

/* ---------------------------------------------------------- worker client */

test('WorkerClient: results, stage callbacks and errors', async () => {
  const factory = makeFactory({
    run: (message, worker) => {
      worker.reply({ type: 'stage', jobId: message.jobId, stage: 'searching', attempt: 2, quality: 40 });
      if (message.fail) worker.reply({ type: 'error', jobId: message.jobId, error: { name: 'ProcessingError', code: 'x', message: 'Nope' } });
      else worker.reply({ type: 'result', jobId: message.jobId, result: { size: 7 } });
    },
  });
  const client = new WorkerClient(factory.create);
  const stages = [];
  const result = await client.run({ file: {} }, { onStage: (stage, extra) => stages.push([stage, extra.attempt]) });
  assert.equal(result.size, 7);
  assert.deepEqual(stages, [['searching', 2]]);
  await assert.rejects(client.run({ fail: true }), (error) => error.code === 'x' && error.message === 'Nope');
});

test('WorkerClient: abort rejects at once and tells the worker to stop', async () => {
  const factory = makeFactory({ run: () => {} });
  const client = new WorkerClient(factory.create);
  const controller = new AbortController();
  const promise = client.run({ file: {} }, { signal: controller.signal });
  controller.abort();
  await assert.rejects(promise, { name: 'AbortError' });
  assert.ok(factory.instances[0].messages.some((m) => m.type === 'cancel'));
  assert.equal(client.alive, true, 'a soft cancel keeps the worker');
});

test('WorkerClient: a crash rejects everything in flight and the client refuses new work', async () => {
  const factory = makeFactory({ run: () => {} });
  const client = new WorkerClient(factory.create);
  const a = client.run({});
  const b = client.run({});
  factory.instances[0].crash();
  await assert.rejects(a, { code: 'worker-crashed' });
  await assert.rejects(b, { code: 'worker-crashed' });
  assert.equal(client.alive, false);
  assert.equal(factory.instances[0].terminated, true);
  await assert.rejects(client.run({}), { code: 'worker-crashed' });
});

/* ------------------------------------------------------------- the engine */

test('engine: uses workers when a real worker reports it can process images', async () => {
  const factory = makeFactory();
  const engine = engineWith(factory);
  const info = await engine.ready;
  assert.equal(info.mode, 'worker');
  assert.deepEqual(info.support, CAPS_OK.support);
  assert.equal(info.concurrency, 4);
  assert.equal(engine.workerCount, 1);
  engine.dispose();
});

test('engine: falls back to main-thread mode, with a reason, in each failure case', async () => {
  const forced = engineWith(makeFactory(), { forceMode: 'main' });
  assert.equal((await forced.ready).mode, 'main');
  assert.match(forced.getInfo().reason, /engine=main/);

  const none = new ProcessingEngine({ createWorker: null });
  assert.equal((await none.ready).mode, 'main');
  assert.match(none.getInfo().reason, /no Web Workers/);

  const incapable = makeFactory({
    probe: (m, w) => w.reply({ type: 'caps', caps: { canProcess: false, missing: ['OffscreenCanvas'] }, support: null }),
  });
  const weak = engineWith(incapable);
  assert.equal((await weak.ready).mode, 'main');
  assert.match(weak.getInfo().reason, /OffscreenCanvas/);
  assert.equal(incapable.instances[0].terminated, true, 'the unusable probe worker is shut down');

  const throws = new ProcessingEngine({ createWorker: () => { throw new Error('blocked by CSP'); } });
  assert.equal((await throws.ready).mode, 'main');
  assert.match(throws.getInfo().reason, /blocked by CSP/);

  const silent = engineWith(makeFactory({ probe: () => {} }), { probeTimeoutMs: 20 });
  assert.equal((await silent.ready).mode, 'main');
  assert.match(silent.getInfo().reason, /did not respond/);

  const crashing = engineWith(makeFactory({ probe: (m, w) => w.crash() }));
  assert.equal((await crashing.ready).mode, 'main');
});

test('engine: batch jobs reuse an idle worker and add workers only when needed', async () => {
  const factory = makeFactory();
  const engine = engineWith(factory);
  await engine.ready;

  await engine.runBatchJob({ file: {}, settings: {} });
  await engine.runBatchJob({ file: {}, settings: {} });
  assert.equal(factory.instances.length, 2, 'probe/preview worker + one pooled worker, reused');

  await Promise.all([
    engine.runBatchJob({ file: {}, settings: {} }),
    engine.runBatchJob({ file: {}, settings: {} }),
    engine.runBatchJob({ file: {}, settings: {} }),
  ]);
  assert.equal(engine.workerCount, 4);
  engine.dispose();
});

test('engine: idle batch workers are shut down to give memory back', async () => {
  const factory = makeFactory();
  const engine = engineWith(factory, { idleMs: 25 });
  await engine.ready;
  await engine.runBatchJob({ file: {}, settings: {} });
  const pooled = factory.instances[1];
  assert.equal(pooled.terminated, false);
  await tick(60);
  assert.equal(pooled.terminated, true);
  assert.equal(engine.workerCount, 1, 'only the editor worker remains');
  engine.dispose();
});

test('engine: cancelling a batch job stops its worker outright', async () => {
  const factory = makeFactory({ run: () => {} });
  const engine = engineWith(factory);
  await engine.ready;
  const controller = new AbortController();
  const promise = engine.runBatchJob({ file: {}, settings: {} }, { signal: controller.signal });
  await tick();
  controller.abort();
  await assert.rejects(promise, { name: 'AbortError' });
  assert.equal(factory.instances[1].terminated, true);
  assert.equal(engine.workerCount, 1);
  engine.dispose();
});

test('engine: a worker crash fails that job, and the next job gets a fresh worker', async () => {
  let crashNext = true;
  const factory = makeFactory({
    run: (message, worker) => {
      if (crashNext) {
        crashNext = false;
        worker.crash();
      } else worker.reply({ type: 'result', jobId: message.jobId, result: { size: 2 } });
    },
  });
  const engine = engineWith(factory);
  await engine.ready;
  await assert.rejects(engine.runBatchJob({ file: {}, settings: {} }), { code: 'worker-crashed' });
  const ok = await engine.runBatchJob({ file: {}, settings: {} });
  assert.equal(ok.size, 2);
  assert.equal(factory.instances.length, 3);
  engine.dispose();
});

test('engine: preview jobs go to the dedicated worker with a cache key; superseding one does not kill it', async () => {
  const factory = makeFactory({ run: () => {} });
  const engine = engineWith(factory);
  await engine.ready;
  const preview = factory.instances[0];

  const controller = new AbortController();
  const promise = engine.runPreviewJob({ key: 'img1', file: {}, settings: {}, width: 1000, height: 1000 }, { signal: controller.signal });
  await tick();
  const run = preview.messages.find((m) => m.type === 'run');
  assert.equal(run.cacheKey, 'img1');
  assert.equal(run.wantAlpha, true);
  assert.equal(engine.reservedBytes(), 4_000_000, 'the editor’s cached image is counted against the batch budget');

  controller.abort();
  await assert.rejects(promise, { name: 'AbortError' });
  assert.equal(preview.terminated, false);

  engine.releasePreview('img1');
  assert.ok(preview.messages.some((m) => m.type === 'release' && m.key === 'img1'));
  assert.equal(engine.reservedBytes(), 0);
  engine.dispose();
});

test('engine: a worker that reports an unsupported environment switches everything to main mode', async () => {
  const factory = makeFactory({
    run: (message, worker) =>
      worker.reply({ type: 'error', jobId: message.jobId, error: { name: 'ProcessingError', code: 'unsupported-environment', message: 'no canvas' } }),
  });
  const engine = engineWith(factory);
  await engine.ready;
  engine.subscribe(() => {});
  // The main-thread path needs a real browser, so here it fails on missing canvas support;
  // what matters is that the engine switched modes and shut the workers down.
  await engine.runBatchJob({ file: {}, settings: { format: 'png', resize: { mode: 'none' } } }).catch(() => {});
  assert.equal(engine.getInfo().mode, 'main');
  assert.equal(engine.workerCount, 0);
  assert.equal(factory.instances.every((worker) => worker.terminated), true);
});
