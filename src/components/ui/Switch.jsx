import './ui.css';

export function Switch({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className="switch" data-disabled={disabled || undefined}>
      <span className="switch__text">
        <span className="switch__label">{label}</span>
        {description && <span className="switch__desc">{description}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch__input"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span className="switch__track" aria-hidden="true" />
    </label>
  );
}
