import { useId, useMemo, useRef } from 'react';
import { MAX_PATTERN_LENGTH } from '../batch/namePattern';
import { NAME_TOKENS, isRepetitive, unknownTokens } from '../batch/namePattern';
import './NamePattern.css';

/**
 * A naming pattern for the whole batch, with a live preview of the first few
 * names. A name typed for one image in the editor always wins over the pattern.
 */
export function NamePattern({ pattern, onChange, previewNames, imageCount }) {
  const inputId = useId();
  const hintId = useId();
  const inputRef = useRef(null);
  const unknown = useMemo(() => unknownTokens(pattern), [pattern]);
  const repetitive = pattern.trim() !== '' && imageCount > 1 && isRepetitive(pattern);

  const insert = (token) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? pattern.length;
    const end = input?.selectionEnd ?? pattern.length;
    const next = `${pattern.slice(0, start)}${token}${pattern.slice(end)}`.slice(0, MAX_PATTERN_LENGTH);
    onChange(next);
    requestAnimationFrame(() => {
      input?.focus();
      const caret = Math.min(start + token.length, next.length);
      input?.setSelectionRange(caret, caret);
    });
  };

  return (
    <div className="pattern">
      <label className="pattern__label" htmlFor={inputId}>
        Name pattern
      </label>
      <div className="pattern__row">
        <input
          id={inputId}
          ref={inputRef}
          className="input"
          data-testid="name-pattern"
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_PATTERN_LENGTH}
          placeholder="{name}-optimized (default)"
          value={pattern}
          aria-describedby={hintId}
          onChange={(event) => onChange(event.target.value)}
        />
        {pattern && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => onChange('')}>
            Reset
          </button>
        )}
      </div>

      <div className="pattern__tokens" role="group" aria-label="Insert into the pattern">
        {NAME_TOKENS.map(({ token, description }) => (
          <button key={token} type="button" className="chip" title={description} onClick={() => insert(token)}>
            <code>{token}</code>
          </button>
        ))}
      </div>

      <p id={hintId} className="pattern__preview" data-testid="name-preview">
        {previewNames.length > 0 ? (
          <>
            Saves as <strong>{previewNames.join(', ')}</strong>
            {imageCount > previewNames.length && ' …'}
          </>
        ) : (
          'Select images to see the names.'
        )}
      </p>
      {unknown.length > 0 && (
        <p className="pattern__warn" role="status">
          {unknown.join(', ')} isn&apos;t a known placeholder, so it&apos;s kept as typed.
        </p>
      )}
      {repetitive && (
        <p className="pattern__warn" role="status">
          Every image would get the same name, so repeats get (2), (3)… Add {'{name}'} or {'{n}'} to tell them apart.
        </p>
      )}
    </div>
  );
}
