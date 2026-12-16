import './ui.css';

/** Label + control + optional hint. `labelId` lets a control reference the label. */
export function Field({ label, labelId, htmlFor, aside, hint, hintTone, children }) {
  const LabelTag = htmlFor ? 'label' : 'span';

  return (
    <div className="field">
      <div className="field__head">
        <LabelTag className="field__label" id={labelId} htmlFor={htmlFor}>
          {label}
        </LabelTag>
        {aside != null && <span className="field__aside">{aside}</span>}
      </div>
      {children}
      {hint && <p className={`field__hint${hintTone === 'error' ? ' field__hint--error' : ''}`}>{hint}</p>}
    </div>
  );
}
