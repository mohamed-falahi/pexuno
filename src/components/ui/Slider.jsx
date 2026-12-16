import './ui.css';

/** Native range input with a filled track. Pair with a visible label via `labelledBy`. */
export function Slider({ value, min, max, onChange, labelledBy, disabled = false, valueText }) {
  const fill = ((value - min) / (max - min)) * 100;

  return (
    <input
      type="range"
      className="slider"
      min={min}
      max={max}
      step={1}
      value={value}
      disabled={disabled}
      aria-labelledby={labelledBy}
      aria-valuetext={valueText}
      style={{ '--fill': `${Math.min(100, Math.max(0, fill))}%` }}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  );
}
