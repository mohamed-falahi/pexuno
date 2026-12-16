import { useMemo, useState } from 'react';
import { Archive, Layers, Play, RotateCw, Square, Trash2 } from 'lucide-react';
import { describeSettings } from '../batch/describeSettings';
import { resolveFileName } from '../batch/resolveName';
import { effectiveSettings } from '../batch/settingsState';
import { buildOutputName } from '../utils/fileNames';
import { NamePattern } from './NamePattern';
import { Callout } from './ui/Callout';
import { ProgressBar } from './ui/ProgressBar';
import { QueueRow } from './QueueRow';
import './BatchPanel.css';

const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const FILTERS = ['pending', 'processing', 'completed', 'failed', 'cancelled'];
const FILTER_LABEL = {
  pending: 'Waiting',
  processing: 'Processing',
  completed: 'Done',
  failed: 'Failed',
  cancelled: 'Cancelled',
};

export function BatchPanel({ images, selectedIds, batchState, engineInfo, queue, onOpen, onPatternChange }) {
  const { snapshot, zip } = queue;
  const { items, counts, run, active } = snapshot;
  const [filter, setFilter] = useState(null);

  const imageById = useMemo(() => new Map(images.map((image) => [image.id, image])), [images]);
  const selected = useMemo(() => images.filter((image) => selectedIds.has(image.id)), [images, selectedIds]);
  const customCount = selected.filter((image) => batchState.overrides[image.id]).length;

  // Which finished items were made with settings that are no longer in force.
  const outdatedIds = useMemo(() => {
    const out = new Set();
    for (const item of items) {
      const image = imageById.get(item.id);
      if (image && queue.jobFor(image).settingsKey !== item.settingsKey) out.add(item.id);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, imageById, batchState]);

  // What the first few selected images will be called, exactly as the jobs will name them.
  const previewNames = useMemo(
    () =>
      selected.slice(0, 3).map((image) => {
        const settings = effectiveSettings(batchState, image.id);
        return buildOutputName({
          customName: resolveFileName({
            typedName: batchState.names[image.id],
            pattern: batchState.pattern,
            image,
            index: images.indexOf(image),
            formatId: settings.format,
          }),
          originalName: image.name,
          formatId: settings.format,
        });
      }),
    [selected, images, batchState],
  );

  const visible = filter ? items.filter((item) => item.status === filter) : items;
  const hasQueue = items.length > 0;
  const finishedPercent = run.total > 0 ? (run.finished / run.total) * 100 : 0;
  const completed = counts.completed;

  const sharedSummary = describeSettings(batchState.shared);
  const detecting = engineInfo.mode === 'detecting';

  return (
    <section className="panel batch" aria-label="Batch processing">
      <div className="batch__head">
        <div className="batch__title">
          <Layers size={16} aria-hidden="true" />
          <h2>Batch</h2>
        </div>
        <p className="batch__summary" data-testid="batch-summary">
          <strong>{plural(selected.length, 'image')}</strong> selected · {sharedSummary}
          {customCount > 0 && <> · {customCount} with custom settings</>}
        </p>
      </div>

      <NamePattern
        pattern={batchState.pattern}
        onChange={onPatternChange}
        previewNames={previewNames}
        imageCount={selected.length}
      />

      <div className="batch__actions">
        <button
          type="button"
          className="btn btn--primary"
          data-testid="process-all"
          disabled={selected.length === 0 || detecting}
          onClick={queue.start}
        >
          <Play size={15} aria-hidden="true" />
          Process {plural(selected.length, 'image')}
        </button>

        {active && (
          <button type="button" className="btn" data-testid="cancel-all" onClick={queue.cancelAll}>
            <Square size={14} aria-hidden="true" />
            Cancel
          </button>
        )}

        {counts.failed > 0 && !active && (
          <button type="button" className="btn" data-testid="retry-failed" onClick={queue.retryFailed}>
            <RotateCw size={14} aria-hidden="true" />
            Retry failed ({counts.failed})
          </button>
        )}

        <span className="batch__spacer" />

        <button
          type="button"
          className="btn"
          data-testid="download-zip"
          disabled={completed === 0 || zip.status === 'building'}
          onClick={queue.downloadZip}
        >
          <Archive size={15} aria-hidden="true" />
          {zip.status === 'building' ? 'Creating ZIP…' : `Download ZIP (${completed})`}
        </button>

        {hasQueue && !active && (
          <button type="button" className="btn btn--ghost" onClick={queue.clearFinished}>
            <Trash2 size={14} aria-hidden="true" />
            Clear results
          </button>
        )}
      </div>

      {zip.status === 'building' && (
        <div className="batch__zip">
          <ProgressBar
            size="sm"
            value={typeof zip.percent === 'number' ? zip.percent : null}
            label="Creating ZIP file"
          />
          <span>{typeof zip.percent === 'number' ? `Creating ZIP… ${Math.round(zip.percent)}%` : 'Creating ZIP…'}</span>
        </div>
      )}

      {zip.status === 'error' && (
        <div className="batch__notice" data-testid="zip-error">
          <Callout tone="error" title="The ZIP file couldn't be created">
            {zip.error} Your processed images are still here — you can download them one by one.
          </Callout>
          <button type="button" className="btn btn--ghost btn--sm" onClick={queue.dismissZipError}>
            Dismiss
          </button>
        </div>
      )}

      {hasQueue && (
        <>
          <div className="batch__overall">
            <ProgressBar
              value={finishedPercent}
              label={`Overall progress: ${run.finished} of ${run.total} finished`}
            />
            <p data-testid="overall-progress">
              {run.finished} of {plural(run.total, 'image')} finished
              {counts.failed > 0 && <> · {counts.failed} failed</>}
            </p>
          </div>

          <div className="batch__filters" role="group" aria-label="Filter queue by status">
            <button
              type="button"
              className="chip"
              aria-pressed={filter === null}
              onClick={() => setFilter(null)}
            >
              All <span>{items.length}</span>
            </button>
            {FILTERS.filter((status) => counts[status] > 0).map((status) => (
              <button
                key={status}
                type="button"
                className="chip"
                data-status={status}
                aria-pressed={filter === status}
                onClick={() => setFilter(filter === status ? null : status)}
              >
                {FILTER_LABEL[status]} <span>{counts[status]}</span>
              </button>
            ))}
          </div>

          <ul className="queue" role="list" aria-label="Processing queue" data-testid="queue">
            {visible.map((item) => (
              <QueueRow
                key={item.id}
                item={item}
                image={imageById.get(item.id)}
                outdated={outdatedIds.has(item.id)}
                onDownload={queue.downloadOne}
                onRetry={queue.retry}
                onCancel={queue.cancelOne}
                onOpen={onOpen}
              />
            ))}
          </ul>
        </>
      )}

      <p className="batch__engine" data-testid="engine-note" data-mode={engineInfo.mode}>
        {engineInfo.mode === 'worker' &&
          `Processing runs in background workers (up to ${engineInfo.concurrency} at a time), so the page stays responsive.`}
        {engineInfo.mode === 'main' &&
          `Processing runs on the page, one image at a time — the page may pause briefly on large images. ${engineInfo.reason ?? ''}`}
        {detecting && 'Checking what this browser supports…'}
      </p>
    </section>
  );
}
