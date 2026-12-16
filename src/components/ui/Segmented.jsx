import { useId } from 'react';
import './ui.css';

/** A row of mutually exclusive options. Built on native radio inputs, so arrow keys just work. */
export function Segmented({ label, value, options, onChange, disabled = false }) {
  const name = useId();

  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map((option) => (
        <label className="seg__item" key={option.value}>
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            disabled={disabled || option.disabled}
            onChange={() => onChange(option.value)}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}
