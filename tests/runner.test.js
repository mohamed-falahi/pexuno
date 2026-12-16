import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BatchRunner } from '../src/batch/runner.js';
import { abortError } from '../src/processing/errors.js';

/** A run() whose jobs finish only when the test says so. */
function controllable() {
  const calls = [];
  let live = 0;
  let peak = 0;
  const run = (job, { signal, onStage }) => {
    live += 1;
    peak = Math.max(peak, live);
    return new Promise((resolve, reject) => {
      const call = {
        job,
        signal,
        onStage,
        resolve: (value = { size: 1 }) => {
          live -= 1;
          resolve(value);
        },
        reject: (error) => {
          live -= 1;
          reject(error);
        },
      };
      calls.push(call);
    });
  };
  return { run, calls, peak: () => peak };
}

const job = (id, extra = {}) => ({
  id,
  name: `${id}.jpg`,
  file: {},
  settings: {},
  settingsKey: 'k1',
  outputName: `${id}.webp`,
  estimateBytes: 10,
  ...extra,
});
const ids = (n) => Array.from({ length: n }, (_, i) => job(`img${i + 1}`));
const tick = () => new Promise((resolve) => setImmediate(resolve));
const statusOf = (runner, id) => runner.getSnapshot().items.find((item) => item.id === id)?.status;

test('never runs more than the concurrency limit, and starts the next as slots free up', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 2 });
  runner.enqueue(ids(5));
  assert.equal(c.calls.length, 2);
  c.calls[0].resolve();
  await tick();
  assert.equal(c.calls.length, 3);
  c.calls[1].resolve();
  c.calls[2].resolve();
  await tick();
  assert.equal(c.calls.length, 5);
  assert.equal(c.peak(), 2);
});

test('runs in first-in-first-out order', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(3));
  for (let i = 0; i < 3; i += 1) {
    c.calls[i].resolve();
    await tick();
  }
  assert.deepEqual(c.calls.map((call) => call.job.id), ['img1', 'img2', 'img3']);
});

test('memory budget holds back jobs that would not fit', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 4, memoryBudget: () => 100 });
  runner.enqueue([job('a', { estimateBytes: 60 }), job('b', { estimateBytes: 60 }), job('c', { estimateBytes: 30 })]);
  assert.equal(c.calls.length, 1, 'b would exceed the budget, and FIFO means c waits behind it');
  c.calls[0].resolve();
  await tick();
  assert.equal(c.calls.length, 3, 'b and c fit together once a is done');
});

test('a single job larger than the whole budget still runs (alone)', () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 3, memoryBudget: () => 50 });
  runner.enqueue([job('huge', { estimateBytes: 500 }), job('small', { estimateBytes: 1 })]);
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].job.id, 'huge');
});

test('memory reserved elsewhere (the editor) counts against the budget', () => {
  const c = controllable();
  const runner = new BatchRunner({
    run: c.run,
    concurrency: () => 3,
    memoryBudget: () => 100,
    reservedBytes: () => 80,
  });
  runner.enqueue([job('a', { estimateBytes: 30 }), job('b', { estimateBytes: 30 })]);
  assert.equal(c.calls.length, 1);
});

test('the limits are read when scheduling, so they can change after startup', () => {
  const c = controllable();
  let limit = 1;
  const runner = new BatchRunner({ run: c.run, concurrency: () => limit });
  runner.enqueue(ids(3));
  assert.equal(c.calls.length, 1);
  limit = 3;
  runner.enqueue([job('img4')]);
  c.calls[0].resolve();
  return tick().then(() => assert.equal(c.calls.length >= 3, true));
});

test('completed items keep their result; counts and run progress are measured', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(3));
  c.calls[0].resolve({ size: 111 });
  await tick();
  const snap = runner.getSnapshot();
  assert.equal(snap.items[0].status, 'completed');
  assert.equal(snap.items[0].result.size, 111);
  assert.deepEqual(snap.counts, { pending: 1, processing: 1, completed: 1, failed: 0, cancelled: 0 });
  assert.equal(snap.run.total, 3);
  assert.equal(snap.run.finished, 1);
  assert.equal(snap.active, true);
});

test('a failure is recorded with its message and does not stop the rest', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(2));
  c.calls[0].reject(Object.assign(new Error('Too big'), { code: 'size-too-large' }));
  await tick();
  const [first] = runner.getSnapshot().items;
  assert.equal(first.status, 'failed');
  assert.deepEqual(first.error, { message: 'Too big', code: 'size-too-large' });
  assert.equal(c.calls.length, 2, 'the next image still starts');
  c.calls[1].resolve();
  await tick();
  assert.equal(runner.getSnapshot().active, false);
  assert.equal(runner.getSnapshot().run.failed, 1);
  assert.equal(runner.getSnapshot().run.completed, 1);
});

test('run() throwing synchronously is a failure, not a crash', async () => {
  const runner = new BatchRunner({
    run: () => {
      throw new Error('boom');
    },
    concurrency: () => 1,
  });
  runner.enqueue(ids(1));
  await tick();
  assert.equal(statusOf(runner, 'img1'), 'failed');
});

test('stage updates reach the item, and duplicates do not cause extra updates', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(1));
  let updates = 0;
  runner.subscribe(() => {
    updates += 1;
  });
  c.calls[0].onStage('encoding', {});
  c.calls[0].onStage('encoding', {});
  assert.equal(runner.getSnapshot().items[0].stage, 'encoding');
  assert.equal(updates, 1);
  c.calls[0].onStage('searching', { attempt: 3, quality: 62 });
  assert.deepEqual(runner.getSnapshot().items[0].detail, { attempt: 3, quality: 62 });
});

test('the same image is never queued twice while pending or processing', () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(2));
  const result = runner.enqueue(ids(2));
  assert.deepEqual(result.queued, []);
  assert.deepEqual(result.skipped.map((s) => s.reason), ['in-progress', 'in-progress']);
  assert.equal(c.calls.length, 1);
  assert.equal(runner.getSnapshot().items.length, 2);
});

test('completed images are not redone with the same settings, but are with changed ones', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue([job('a')]);
  c.calls[0].resolve();
  await tick();

  const same = runner.enqueue([job('a')]);
  assert.deepEqual(same.skipped, [{ id: 'a', reason: 'up-to-date' }]);
  assert.equal(c.calls.length, 1);

  const changed = runner.enqueue([job('a', { settingsKey: 'k2' })]);
  assert.deepEqual(changed.queued, ['a']);
  assert.equal(c.calls.length, 2);
  assert.equal(runner.getSnapshot().items[0].result, null, 'the stale result is dropped while redoing');
});

test('retrying a failed image runs it again and counts the attempt', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue([job('a')]);
  c.calls[0].reject(new Error('nope'));
  await tick();
  assert.equal(statusOf(runner, 'a'), 'failed');

  runner.enqueue([job('a')]); // same settings: a failed image is retried
  assert.equal(c.calls.length, 2);
  assert.equal(runner.getSnapshot().items[0].attempts, 2);
  c.calls[1].resolve();
  await tick();
  assert.equal(statusOf(runner, 'a'), 'completed');
  assert.equal(runner.getSnapshot().items[0].error, null);
});

test('cancelAll aborts running jobs, cancels pending ones, and keeps finished results', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(3));
  c.calls[0].resolve({ size: 5 });
  await tick();

  runner.cancelAll();
  assert.equal(c.calls[1].signal.aborted, true);
  assert.deepEqual(runner.getSnapshot().items.map((i) => i.status), ['completed', 'cancelled', 'cancelled']);
  assert.equal(runner.getSnapshot().items[0].result.size, 5);
  assert.equal(runner.getSnapshot().active, false);

  // The aborted job finally settles; it must not revive the item or start anything.
  c.calls[1].reject(abortError());
  await tick();
  assert.equal(statusOf(runner, 'img2'), 'cancelled');
  assert.equal(c.calls.length, 2, 'cancelled pending items never start');
});

test('a cancelled job that still finishes successfully is ignored', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue([job('a')]);
  runner.cancel('a');
  c.calls[0].resolve({ size: 99 });
  await tick();
  const [item] = runner.getSnapshot().items;
  assert.equal(item.status, 'cancelled');
  assert.equal(item.result, null);
});

test('cancelling one running job frees its slot for the next', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(2));
  runner.cancel('img1');
  assert.equal(c.calls.length, 2);
  assert.equal(c.calls[1].job.id, 'img2');
});

test('cancelled images can be processed again', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(1));
  runner.cancelAll();
  const again = runner.enqueue(ids(1));
  assert.deepEqual(again.queued, ['img1']);
  assert.equal(statusOf(runner, 'img1'), 'processing');
});

test('removing an image stops its job and forgets it entirely', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(2));
  runner.remove(['img1']);
  assert.equal(c.calls[0].signal.aborted, true);
  assert.deepEqual(runner.getSnapshot().items.map((i) => i.id), ['img2']);
  c.calls[0].resolve({ size: 1 });
  await tick();
  assert.deepEqual(runner.getSnapshot().items.map((i) => i.id), ['img2'], 'late result does not resurrect it');
  assert.equal(c.calls.length, 2, 'the next image started in its place');
});

test('a new run resets progress; adding during a run extends it', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(2));
  c.calls[0].resolve();
  await tick();
  runner.enqueue([job('extra')]);
  assert.equal(runner.getSnapshot().run.total, 3);

  c.calls[1].resolve();
  await tick();
  c.calls[2].resolve();
  await tick();
  assert.equal(runner.getSnapshot().active, false);

  runner.enqueue([job('later')]);
  assert.equal(runner.getSnapshot().run.total, 1, 'finished work from the previous run is not counted');
});

test('clearFinished drops results but keeps work in progress', async () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  runner.enqueue(ids(3));
  c.calls[0].resolve({ size: 1 });
  await tick();
  c.calls[1].reject(new Error('x'));
  await tick();
  runner.clearFinished();
  assert.deepEqual(runner.getSnapshot().items.map((i) => i.id), ['img3']);
});

test('subscribers are notified, and unsubscribing stops notifications', () => {
  const c = controllable();
  const runner = new BatchRunner({ run: c.run, concurrency: () => 1 });
  let count = 0;
  const unsubscribe = runner.subscribe(() => {
    count += 1;
  });
  runner.enqueue(ids(1));
  assert.ok(count > 0);
  unsubscribe();
  const before = count;
  runner.cancelAll();
  assert.equal(count, before);
});
