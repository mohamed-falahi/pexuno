import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import './ui.css';

const ICONS = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  error: CircleAlert,
};

/** An inline message. Errors are announced to screen readers immediately. */
export function Callout({ tone = 'info', title, children }) {
  const Icon = ICONS[tone];

  return (
    <div className={`callout callout--${tone}`} role={tone === 'error' ? 'alert' : undefined}>
      <Icon className="callout__icon" size={16} aria-hidden="true" />
      <div className="callout__body">
        {title && <p className="callout__title">{title}</p>}
        {children && <div className="callout__text">{children}</div>}
      </div>
    </div>
  );
}
