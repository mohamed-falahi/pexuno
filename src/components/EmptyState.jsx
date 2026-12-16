import { Images } from 'lucide-react';

const GHOST_COUNT = 3;

export function EmptyState() {
  return (
    <div className="empty">
      <div className="empty__copy">
        <div className="empty__icon" aria-hidden="true">
          <Images size={20} strokeWidth={1.75} />
        </div>
        <h2 className="empty__title">Your workspace is empty</h2>
        <p className="empty__text">
          Images you add appear here with a preview, their dimensions, size and format. Everything
          is read in your browser and nothing is uploaded.
        </p>
      </div>

      <div className="empty__preview" aria-hidden="true">
        {Array.from({ length: GHOST_COUNT }, (_, index) => (
          <div className="ghost" key={index}>
            <div className="ghost__media" />
            <span className="skeleton-line" />
            <span className="skeleton-line skeleton-line--short" />
          </div>
        ))}
      </div>
    </div>
  );
}
