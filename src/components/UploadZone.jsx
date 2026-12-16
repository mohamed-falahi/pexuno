import { useId, useRef, useState } from 'react';
import { FolderOpen, ImagePlus, Plus } from 'lucide-react';
import { BROWSE_BUTTON_ID, MAX_FILE_SIZE_LABEL, MAX_IMAGES } from '../constants/config';
import { buildAccept, getSupportedFormats } from '../constants/formats';
import { useFilePicker } from '../hooks/useFilePicker';
import { hasDraggedFiles } from '../utils/dragData';
import './UploadZone.css';

/**
 * Drop target + file picker. Actual drops are handled once, at window level
 * (see useFileDrop); this component only reflects drag state and opens the picker.
 *
 * `isDragging`: files are being dragged somewhere over the page.
 * `isOver`:     files are being dragged over this zone specifically.
 */
export function UploadZone({ compact, isDragging, avifSupported, onFiles }) {
  const titleId = useId();
  const [isOver, setIsOver] = useState(false);
  const depth = useRef(0);
  const { inputRef, open, handleChange } = useFilePicker(onFiles);

  const avifReady = avifSupported === true;
  const formats = getSupportedFormats(avifReady);

  const handleDragEnter = (event) => {
    if (!hasDraggedFiles(event)) return;
    depth.current += 1;
    setIsOver(true);
  };

  const handleDragLeave = (event) => {
    if (!hasDraggedFiles(event)) return;
    depth.current = Math.max(0, depth.current - 1);
    if (depth.current === 0) setIsOver(false);
  };

  const handleDrop = () => {
    depth.current = 0;
    setIsOver(false);
  };

  // Convenience for mouse users; keyboard users have the Browse button.
  const handleClick = (event) => {
    if (event.target.closest('button, input, a')) return;
    open();
  };

  const classes = [
    'upload',
    compact && 'upload--compact',
    isDragging && 'is-dragging',
    isOver && 'is-over',
  ]
    .filter(Boolean)
    .join(' ');

  let title = compact ? 'Drop more images here' : 'Drag and drop your images here';
  if (isOver) title = 'Drop to add images';

  return (
    <section
      className={classes}
      aria-labelledby={titleId}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
    >
      <input
        ref={inputRef}
        type="file"
        accept={buildAccept(avifReady)}
        multiple
        hidden
        onChange={handleChange}
      />

      <div className="upload__icon" aria-hidden="true">
        <ImagePlus size={compact ? 18 : 22} strokeWidth={1.75} />
      </div>

      <div className="upload__copy">
        <h2 id={titleId} className="upload__title">
          {title}
        </h2>
        <p className="upload__hint">
          {compact
            ? `Or add them from your device. Up to ${MAX_IMAGES} images.`
            : 'or browse from your device'}
        </p>
        {!compact && (
          <p className="upload__paste" data-testid="paste-hint">
            You can also paste an image: <kbd>Ctrl</kbd> / <kbd>⌘</kbd> + <kbd>V</kbd>
          </p>
        )}
      </div>

      <button type="button" id={BROWSE_BUTTON_ID} className="btn btn--primary" onClick={open}>
        {compact ? (
          <Plus size={16} aria-hidden="true" />
        ) : (
          <FolderOpen size={16} aria-hidden="true" />
        )}
        {compact ? 'Add more images' : 'Browse files'}
      </button>

      {!compact && (
        <div className="upload__footer">
          <ul className="upload__formats" aria-label="Supported formats">
            {formats.map((format) => (
              <li key={format.id} className="upload__format">
                {format.chipLabel}
              </li>
            ))}
          </ul>
          <p className="upload__note">
            Up to {MAX_FILE_SIZE_LABEL} each. Files never leave your device.
          </p>
        </div>
      )}
    </section>
  );
}
