import './ui.css';

/**
 * Determinate when `value` (0–100) is a measured fraction; otherwise an
 * indeterminate animation that makes no claim about how far along things are.
 */
export function ProgressBar({ value = null, label, size = 'md' }) {
  const determinate = typeof value === 'number';
  return (
    <div
      className={`progress progress--${size}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={determinate ? 0 : undefined}
      aria-valuemax={determinate ? 100 : undefined}
      aria-valuenow={determinate ? Math.round(value) : undefined}
      data-indeterminate={determinate ? undefined : true}
    >
      <span className="progress__bar" style={determinate ? { width: `${Math.min(100, Math.max(0, value))}%` } : undefined} />
    </div>
  );
}
