import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { buildJob } from '../batch/jobs';
import { BatchRunner } from '../batch/runner';
import { resolveFileName } from '../batch/resolveName';
import { effectiveSettings } from '../batch/settingsState';
import { buildZip } from '../batch/zip';
import { uniqueNames, zipFileName } from '../batch/zipNames';
import { getEngine } from '../processing/engine';
import { downloadBlob } from '../utils/download';

const ZIP_IDLE = { status: 'idle', percent: null, error: null };
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;

/**
 * Connects the workspace to the processing queue.
 * Jobs are built from the settings in force at the moment you press Process,
 * so later edits never change work that is already queued.
 */
export function useBatchQueue({ images, selectedIds, batchState, onAnnounce }) {
  const engine = getEngine();
  const runnerRef = useRef(null);
  if (!runnerRef.current) {
    runnerRef.current = new BatchRunner({
      run: (job, options) => engine.runBatchJob(job, options),
      concurrency: () => engine.getInfo().concurrency,
      memoryBudget: () => engine.getInfo().memoryBudget,
      reservedBytes: () => engine.reservedBytes(),
    });
  }
  const runner = runnerRef.current;
  const snapshot = useSyncExternalStore(runner.subscribe, runner.getSnapshot, runner.getSnapshot);

  // Keep the latest inputs available to stable callbacks.
  const latest = useRef({});
  latest.current = { images, selectedIds, batchState, onAnnounce };

  const [zip, setZip] = useState(ZIP_IDLE);
  const zipAbort = useRef(null);

  const jobFor = useCallback((image) => {
    const { batchState: state, images: all } = latest.current;
    const settings = effectiveSettings(state, image.id);
    return buildJob({
      image,
      settings,
      fileName: resolveFileName({
        typedName: state.names[image.id],
        pattern: state.pattern,
        image,
        index: all.findIndex((entry) => entry.id === image.id),
        formatId: settings.format,
      }),
    });
  }, []);

  // Forget queue entries (and stop their work) for images that were removed.
  useEffect(() => {
    const present = new Set(images.map((image) => image.id));
    const gone = runner.getSnapshot().items.filter((item) => !present.has(item.id)).map((item) => item.id);
    if (gone.length > 0) runner.remove(gone);
  }, [images, runner]);

  // Stop everything when the app goes away.
  useEffect(
    () => () => {
      runner.cancelAll();
      zipAbort.current?.abort();
    },
    [runner],
  );

  const start = useCallback(async () => {
    await engine.ready;
    const { images: all, selectedIds: selected, onAnnounce: announce } = latest.current;
    const jobs = all.filter((image) => selected.has(image.id)).map(jobFor);
    if (jobs.length === 0) return;
    setZip(ZIP_IDLE);
    const { queued, skipped } = runner.enqueue(jobs);
    if (queued.length > 0) {
      announce(`Processing ${plural(queued.length, 'image')}.`);
    } else if (skipped.length > 0) {
      announce('These images are already processed with the current settings.');
    }
  }, [engine, jobFor, runner]);

  const retry = useCallback(
    (ids) => {
      const { images: all } = latest.current;
      const wanted = new Set(ids);
      const jobs = all.filter((image) => wanted.has(image.id)).map(jobFor);
      if (jobs.length === 0) return;
      runner.enqueue(jobs);
      latest.current.onAnnounce(`Retrying ${plural(jobs.length, 'image')}.`);
    },
    [jobFor, runner],
  );

  const retryFailed = useCallback(() => {
    retry(
      runner
        .getSnapshot()
        .items.filter((item) => item.status === 'failed')
        .map((item) => item.id),
    );
  }, [retry, runner]);

  const cancelAll = useCallback(() => {
    runner.cancelAll();
    latest.current.onAnnounce('Processing cancelled.');
  }, [runner]);

  const cancelOne = useCallback((id) => runner.cancel(id), [runner]);
  const clearFinished = useCallback(() => {
    runner.clearFinished();
    setZip(ZIP_IDLE);
  }, [runner]);

  const downloadOne = useCallback(
    (id) => {
      const item = runner.getSnapshot().items.find((entry) => entry.id === id);
      if (item?.status !== 'completed' || !item.result?.blob) return;
      downloadBlob(item.result.blob, item.job.outputName);
      latest.current.onAnnounce(`Downloading ${item.job.outputName}.`);
    },
    [runner],
  );

  const downloadZip = useCallback(async () => {
    if (zipAbort.current) return;
    const completed = runner.getSnapshot().items.filter((item) => item.status === 'completed' && item.result?.blob);
    if (completed.length === 0) return;

    const names = uniqueNames(completed.map((item) => item.job.outputName));
    const entries = completed.map((item, index) => ({ name: names[index], blob: item.result.blob }));

    const controller = new AbortController();
    zipAbort.current = controller;
    setZip({ status: 'building', percent: null, error: null });
    try {
      const blob = await buildZip(entries, {
        signal: controller.signal,
        onProgress: (percent) => setZip({ status: 'building', percent, error: null }),
      });
      if (controller.signal.aborted) return;
      const name = zipFileName(new Date());
      downloadBlob(blob, name);
      setZip({ status: 'done', percent: 100, error: null });
      latest.current.onAnnounce(`ZIP with ${plural(entries.length, 'image')} ready: ${name}.`);
    } catch (error) {
      if (error?.name === 'AbortError') {
        setZip(ZIP_IDLE);
      } else {
        setZip({
          status: 'error',
          percent: null,
          error: error?.message || 'The ZIP file could not be created.',
        });
      }
    } finally {
      zipAbort.current = null;
    }
  }, [runner]);

  const dismissZipError = useCallback(() => setZip(ZIP_IDLE), []);

  return {
    snapshot,
    zip,
    start,
    cancelAll,
    cancelOne,
    retry,
    retryFailed,
    clearFinished,
    downloadOne,
    downloadZip,
    dismissZipError,
    jobFor,
  };
}
