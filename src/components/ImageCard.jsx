import { memo, useState } from 'react';
import { Check, ImageOff, X } from 'lucide-react';
import { formatBytes } from '../utils/formatBytes';
import { splitFileName } from '../utils/splitFileName';
import './ImageCard.css';

/**
 * Memoised: every prop is a stable reference (the image object, a boolean, and
 * callbacks created once), so adding or selecting one image doesn't re-render the rest.
 */
export const ImageCard = memo(function ImageCard({
  image,
  selected,
  active,
  custom = false,
  onToggle,
  onRemove,
  onOpen,
}) {
  const [previewFailed, setPreviewFailed] = useState(false);
  const { id, name, previewUrl, width, height, size, format } = image;
  const { base, extension } = splitFileName(name);

  return (
    <article className="card" data-selected={selected} data-active={active} data-image-id={id}>
      <div className="card__media">
        <label className="card__select">
          <input
            type="checkbox"
            className="card__checkbox"
            checked={selected}
            onChange={() => onToggle(id)}
          />
          {previewFailed ? (
            <span className="card__fallback">
              <ImageOff size={20} aria-hidden="true" />
              Preview unavailable
            </span>
          ) : (
            <img
              className="card__image"
              src={previewUrl}
              alt=""
              loading="lazy"
              decoding="async"
              draggable={false}
              onError={() => setPreviewFailed(true)}
            />
          )}
          <span className="card__check" aria-hidden="true">
            <Check size={14} strokeWidth={3} />
          </span>
          <span className="card__ring" aria-hidden="true" />
          <span className="sr-only">Select {name}</span>
        </label>

        <span className="card__format">{format.label}</span>
        {active && <span className="card__editing">Editing</span>}
        {custom && <span className="card__custom">Custom</span>}

        <button
          type="button"
          className="card__remove"
          data-remove
          onClick={() => onRemove(id)}
          aria-label={`Remove ${name}`}
          title="Remove"
        >
          <X size={14} aria-hidden="true" />
        </button>
      </div>

      <div className="card__body">
        {/* Stretched over the whole text area: a large target for "open in editor". */}
        <button
          type="button"
          className="card__open"
          data-open
          aria-pressed={active}
          aria-label={`Edit ${name}`}
          onClick={() => onOpen(id)}
        />
        <h3 className="card__name" title={name} aria-label={name}>
          <span className="card__name-base">{base}</span>
          <span className="card__name-ext">{extension}</span>
        </h3>
        <p className="card__details">
          <span>
            <span aria-hidden="true">
              {width} × {height}
            </span>
            <span className="sr-only">
              {width} by {height} pixels
            </span>
          </span>
          <span>{formatBytes(size)}</span>
        </p>
      </div>
    </article>
  );
});

export function ImageCardSkeleton() {
  return (
    <div className="card card--skeleton" aria-hidden="true">
      <div className="card__media" />
      <div className="card__body">
        <span className="skeleton-line" />
        <span className="skeleton-line skeleton-line--short" />
      </div>
    </div>
  );
}
