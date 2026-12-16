import { useCallback, useEffect, useRef } from 'react';
import { Trash2 } from 'lucide-react';
import { BROWSE_BUTTON_ID, MAX_SKELETONS } from '../constants/config';
import { EmptyState } from './EmptyState';
import { ImageCard, ImageCardSkeleton } from './ImageCard';
import './Workspace.css';

const plural = (count, one) => `${count} ${one}${count === 1 ? '' : 's'}`;

export function Workspace({
  images,
  selectedIds,
  activeId,
  customIds,
  pendingCount,
  onToggle,
  onOpen,
  onRemove,
  onClear,
  onToggleAll,
  onAnnounce,
}) {
  const imagesRef = useRef(images);
  const pendingFocus = useRef(null);

  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Removing a card unmounts the control that had focus. Hand focus to a
  // neighbour (or the upload button) so keyboard users don't get dropped at
  // the top of the page.
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;

    const element =
      target.type === 'card'
        ? document.querySelector(`[data-image-id="${CSS.escape(target.id)}"] [data-remove]`)
        : document.getElementById(BROWSE_BUTTON_ID);
    element?.focus();
  }, [images]);

  const handleRemove = useCallback(
    (id) => {
      const list = imagesRef.current;
      const index = list.findIndex((image) => image.id === id);
      if (index === -1) return;

      const neighbour = list[index + 1] ?? list[index - 1];
      pendingFocus.current = neighbour ? { type: 'card', id: neighbour.id } : { type: 'browse' };
      onAnnounce(`${list[index].name} removed.`);
      onRemove(id);
    },
    [onRemove, onAnnounce],
  );

  const handleClear = useCallback(() => {
    pendingFocus.current = { type: 'browse' };
    onAnnounce('All images removed.');
    onClear();
  }, [onClear, onAnnounce]);

  const hasContent = images.length > 0 || pendingCount > 0;
  const allSelected = images.length > 0 && selectedIds.size === images.length;
  const skeletons = Math.min(pendingCount, MAX_SKELETONS);

  if (!hasContent) {
    return (
      <section className="workspace" aria-label="Image workspace">
        <EmptyState />
      </section>
    );
  }

  return (
    <section className="workspace" aria-label="Image workspace">
      <div className="workspace__toolbar">
        <div className="workspace__summary">
          <h2 className="workspace__title">
            {images.length > 0 ? plural(images.length, 'image') : 'Reading files…'}
          </h2>
          {images.length > 0 && (
            <p className="workspace__count">{selectedIds.size} selected</p>
          )}
        </div>

        {images.length > 0 && (
          <div className="workspace__actions">
            <button type="button" className="btn btn--ghost btn--sm" onClick={onToggleAll}>
              {allSelected ? 'Deselect all' : 'Select all'}
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm btn--danger"
              onClick={handleClear}
            >
              <Trash2 size={14} aria-hidden="true" />
              Clear all
            </button>
          </div>
        )}
      </div>

      <ul className="grid" role="list" aria-label="Images">
        {images.map((image) => (
          <li key={image.id}>
            <ImageCard
              image={image}
              selected={selectedIds.has(image.id)}
              active={image.id === activeId}
              custom={Boolean(customIds?.[image.id])}
              onToggle={onToggle}
              onOpen={onOpen}
              onRemove={handleRemove}
            />
          </li>
        ))}
        {Array.from({ length: skeletons }, (_, index) => (
          <li key={`skeleton-${index}`} aria-hidden="true">
            <ImageCardSkeleton />
          </li>
        ))}
      </ul>
    </section>
  );
}
