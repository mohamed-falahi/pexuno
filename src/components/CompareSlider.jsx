import { useCallback, useRef, useState } from 'react';
import { ChevronsLeftRight, LoaderCircle } from 'lucide-react';
import './CompareSlider.css';

const clamp = (value) => Math.min(100, Math.max(0, value));

/**
 * Draggable before/after view. The original sits underneath; the processed
 * image is drawn on top and clipped, so the handle reveals it from the right.
 * Both are fitted ("contain") in the same box, so when the two have the same
 * proportions they line up pixel for pixel.
 *
 * Mouse, touch and pen all work through pointer events. The handle is also a
 * keyboard slider (arrows, Home, End; Shift for bigger steps).
 */
export function CompareSlider({ originalUrl, processedUrl, aspectRatio, busy, unavailable }) {
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef(null);

  const moveTo = useCallback((clientX) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    setPosition(clamp(((clientX - rect.left) / rect.width) * 100));
  }, []);

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    moveTo(event.clientX);
  };

  const handlePointerMove = (event) => {
    if (dragging) moveTo(event.clientX);
  };

  const endDrag = (event) => {
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
  };

  const handleKeyDown = (event) => {
    const step = event.shiftKey ? 10 : 2;
    const keys = {
      ArrowLeft: position - step,
      ArrowDown: position - step,
      ArrowRight: position + step,
      ArrowUp: position + step,
      Home: 0,
      End: 100,
    };
    if (event.key in keys) {
      event.preventDefault();
      setPosition(clamp(keys[event.key]));
    }
  };

  const showProcessed = Boolean(processedUrl) && !unavailable;

  return (
    <div className="compare" data-busy={busy || undefined} data-dragging={dragging || undefined}>
      <div
        ref={stageRef}
        className="compare__stage"
        style={{ aspectRatio }}
        onPointerDown={showProcessed ? handlePointerDown : undefined}
        onPointerMove={showProcessed ? handlePointerMove : undefined}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <img className="compare__img" src={originalUrl} alt="Original image" draggable={false} />

        {showProcessed && (
          <>
            <img
              className="compare__img compare__after"
              src={processedUrl}
              alt="Processed image"
              draggable={false}
              style={{ clipPath: `inset(0 0 0 ${position}%)` }}
            />

            <span className="compare__tag compare__tag--left">Original</span>
            <span className="compare__tag compare__tag--right">Processed</span>

            <div className="compare__line" style={{ left: `${position}%` }}>
              <div
                className="compare__handle"
                role="slider"
                tabIndex={0}
                aria-label="Comparison position"
                aria-orientation="horizontal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(position)}
                aria-valuetext={`${Math.round(position)}% original, ${Math.round(
                  100 - position,
                )}% processed`}
                onKeyDown={handleKeyDown}
              >
                <ChevronsLeftRight size={16} aria-hidden="true" />
              </div>
            </div>
          </>
        )}

        {busy && (
          <span className="compare__status" role="status">
            <LoaderCircle className="spin" size={14} aria-hidden="true" />
            Processing…
          </span>
        )}

        {!showProcessed && !busy && (
          <span className="compare__status compare__status--muted">
            {unavailable ? 'No processed preview' : 'Preparing…'}
          </span>
        )}
      </div>
    </div>
  );
}
