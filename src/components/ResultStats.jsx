import { IMAGE_FORMATS } from '../constants/formats';
import { formatBytes } from '../utils/formatBytes';
import { computeSavings, formatPercent } from '../utils/savings';

/**
 * Original vs processed, using only measured values: the original file's byte
 * size and the byte size of the Blob that was actually produced.
 */
export function ResultStats({ image, result, stale }) {
  const savings = result ? computeSavings(image.size, result.size) : null;
  const processedFormat = result ? IMAGE_FORMATS[result.formatId].label : null;

  let summary = null;
  if (savings) {
    if (savings.kind === 'saved') {
      summary = { tone: 'good', main: `${formatPercent(savings.percent)} smaller`, sub: `${formatBytes(savings.bytes)} saved` };
    } else if (savings.kind === 'larger') {
      summary = { tone: 'bad', main: `${formatPercent(savings.percent)} larger`, sub: `${formatBytes(savings.bytes)} more than the original` };
    } else {
      summary = { tone: 'neutral', main: 'Same size', sub: 'No bytes saved' };
    }
  }

  return (
    <div className="stats" data-stale={stale || undefined} aria-live="polite">
      <dl className="stats__col">
        <dt className="stats__heading">Original</dt>
        <div className="stats__row">
          <dt>File size</dt>
          <dd data-testid="original-size">{formatBytes(image.size)}</dd>
        </div>
        <div className="stats__row">
          <dt>Dimensions</dt>
          <dd data-testid="original-dimensions">
            {image.width} × {image.height}
          </dd>
        </div>
        <div className="stats__row">
          <dt>Format</dt>
          <dd>{image.format.label}</dd>
        </div>
      </dl>

      <div className="stats__summary" data-tone={summary?.tone ?? 'none'} data-testid="savings">
        {summary ? (
          <>
            <span className="stats__percent">{summary.main}</span>
            <span className="stats__sub">{summary.sub}</span>
          </>
        ) : (
          <span className="stats__sub">Working…</span>
        )}
      </div>

      <dl className="stats__col">
        <dt className="stats__heading">Processed</dt>
        <div className="stats__row">
          <dt>File size</dt>
          <dd data-testid="processed-size">{result ? formatBytes(result.size) : '—'}</dd>
        </div>
        <div className="stats__row">
          <dt>Dimensions</dt>
          <dd data-testid="processed-dimensions">
            {result ? `${result.width} × ${result.height}` : '—'}
          </dd>
        </div>
        <div className="stats__row">
          <dt>Format</dt>
          <dd data-testid="processed-format">
            {processedFormat ?? '—'}
            {result && result.quality != null && (
              <span className="stats__muted"> · quality {result.quality}</span>
            )}
            {result && result.quality == null && <span className="stats__muted"> · lossless</span>}
          </dd>
        </div>
      </dl>
    </div>
  );
}
