import { CircleAlert, Info, X } from 'lucide-react';
import './Notices.css';

function Notice({ notice, onDismiss }) {
  const { id, tone, title, message, items, more } = notice;
  const Icon = tone === 'error' ? CircleAlert : Info;

  return (
    <div className={`notice notice--${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="notice__icon" size={16} aria-hidden="true" />

      <div className="notice__body">
        <p className="notice__title">{title}</p>
        {message && <p className="notice__message">{message}</p>}
        {items?.length > 0 && (
          <ul className="notice__list">
            {items.map((item, index) => (
              <li key={`${item.name}-${index}`}>
                <span className="notice__file">{item.name}</span> — {item.reason}
              </li>
            ))}
            {more > 0 && <li>and {more} more</li>}
          </ul>
        )}
      </div>

      <button
        type="button"
        className="notice__dismiss"
        onClick={() => onDismiss(id)}
        aria-label="Dismiss message"
      >
        <X size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function Notices({ notices, onDismiss }) {
  if (notices.length === 0) return null;
  return (
    <div className="notices">
      {notices.map((notice) => (
        <Notice key={notice.id} notice={notice} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
