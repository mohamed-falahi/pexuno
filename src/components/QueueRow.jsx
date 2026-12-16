import { memo } from 'react';
import { Ban, CircleAlert, CircleCheck, Clock, Download, LoaderCircle, Pencil, RotateCw, X } from 'lucide-react';
import { IMAGE_FORMATS } from '../constants/formats';
import { formatBytes } from '../utils/formatBytes';
import { computeSavings, formatPercent } from '../utils/savings';
import { ProgressBar } from './ui/ProgressBar';

const STATUS = {
  pending: { label: 'Waiting', Icon: Clock },
  processing: { label: 'Processing', Icon: LoaderCircle },
  completed: { label: 'Done', Icon: CircleCheck },
  failed: { label: 'Failed', Icon: CircleAlert },
  cancelled: { label: 'Cancelled', Icon: Ban },
};

const STAGE_TEXT = {
  starting: 'Starting',
  decoding: 'Reading image',
  resizing: 'Resizing',
  encoding: 'Encoding',
  searching: 'Finding the best quality',
};

function stageText(item) {
  const base = STAGE_TEXT[item.stage] ?? 'Working';
  return item.stage === 'searching' && item.detail?.attempt ? `${base} · try ${item.detail.attempt}` : base;
}

/** One line of the queue. Memoised: only rows whose item changed re-render. */
export const QueueRow = memo(function QueueRow({
  item,
  image,
  outdated,
  onDownload,
  onRetry,
  onCancel,
  onOpen,
}) {
  const { status } = item;
  const { label, Icon } = STATUS[status];
  const result = item.result;
  const savings = result && image ? computeSavings(image.size, result.size) : null;

  return (
    <li className="qrow" data-status={status} data-testid="queue-row" data-image-id={item.id}>
      {image?.previewUrl ? (
        <img className="qrow__thumb" src={image.previewUrl} alt="" loading="lazy" decoding="async" draggable={false} />
      ) : (
        <span className="qrow__thumb" aria-hidden="true" />
      )}

      <div className="qrow__main">
        <div className="qrow__top">
          <button type="button" className="qrow__name" title={`Open ${item.name} in the editor`} onClick={() => onOpen(item.id)}>
            {item.name}
          </button>
          <span className={`badge badge--${status}`} data-testid="queue-status">
            <Icon size={12} aria-hidden="true" className={status === 'processing' ? 'spin' : undefined} />
            {label}
          </span>
          {outdated && (status === 'completed' || status === 'failed') && (
            <span className="badge badge--outdated" title="Settings were changed after this was processed">
              Settings changed
            </span>
          )}
        </div>

        {status === 'processing' && (
          <div className="qrow__progress">
            <ProgressBar size="sm" label={`${item.name}: ${stageText(item)}`} />
            <span className="qrow__stage">{stageText(item)}…</span>
          </div>
        )}

        {status === 'pending' && <p className="qrow__meta">Waiting for a free slot</p>}

        {status === 'completed' && result && (
          <p className="qrow__meta" data-testid="queue-result">
            {formatBytes(image?.size ?? 0)} → <strong>{formatBytes(result.size)}</strong>
            {' · '}
            {result.width} × {result.height}
            {' · '}
            {IMAGE_FORMATS[result.formatId].label}
            {savings?.kind === 'saved' && <span className="qrow__good"> · {formatPercent(savings.percent)} smaller</span>}
            {savings?.kind === 'larger' && <span className="qrow__bad"> · {formatPercent(savings.percent)} larger</span>}
          </p>
        )}

        {status === 'failed' && (
          <p className="qrow__meta qrow__meta--error" data-testid="queue-error">
            {item.error?.message}
          </p>
        )}

        {status === 'cancelled' && <p className="qrow__meta">Stopped before it finished</p>}
      </div>

      <div className="qrow__actions">
        {status === 'completed' && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onDownload(item.id)}>
            <Download size={14} aria-hidden="true" />
            Download<span className="sr-only"> {item.job.outputName}</span>
          </button>
        )}
        {(status === 'failed' || status === 'cancelled' || (status === 'completed' && outdated)) && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onRetry([item.id])}>
            <RotateCw size={14} aria-hidden="true" />
            {status === 'completed' ? 'Redo' : 'Retry'}
            <span className="sr-only"> {item.name}</span>
          </button>
        )}
        {(status === 'pending' || status === 'processing') && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onCancel(item.id)}>
            <X size={14} aria-hidden="true" />
            Cancel<span className="sr-only"> {item.name}</span>
          </button>
        )}
        {status === 'failed' && (
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => onOpen(item.id)}
            title="Open in the editor to change its settings"
          >
            <Pencil size={14} aria-hidden="true" />
            Edit<span className="sr-only"> {item.name}</span>
          </button>
        )}
      </div>
    </li>
  );
});
