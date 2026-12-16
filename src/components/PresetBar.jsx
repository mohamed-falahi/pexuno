import { useId, useMemo, useState } from 'react';
import { Bookmark, Check, Trash2, X } from 'lucide-react';
import { MAX_PRESET_NAME_LENGTH } from '../constants/config';
import { sameSettings } from '../processing/sanitizeSettings';
import './PresetBar.css';

/**
 * One-click presets. Applying one fills in all three tabs at once (for this
 * image or for all images, whichever scope is active). The list shows which
 * preset the current settings match, and lets you keep your own.
 */
export function PresetBar({ presets, settings, support, onApply }) {
  const selectId = useId();
  const nameId = useId();
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState(null);

  const all = useMemo(() => [...presets.builtIn, ...presets.custom], [presets.builtIn, presets.custom]);
  const match = all.find((preset) => sameSettings(preset.settings, settings)) ?? null;
  const description = match?.description;

  const submit = (event) => {
    event.preventDefault();
    const result = presets.save(name, settings);
    if (result.error) {
      setError(result.error);
      return;
    }
    setSaving(false);
    setName('');
    setError(null);
  };

  const cancel = () => {
    setSaving(false);
    setName('');
    setError(null);
  };

  return (
    <div className="presets">
      <label className="presets__label" htmlFor={selectId}>
        Preset
      </label>
      <div className="presets__row">
        <select
          id={selectId}
          className="select presets__select"
          data-testid="preset-select"
          value={match?.id ?? ''}
          onChange={(event) => {
            const preset = all.find((entry) => entry.id === event.target.value);
            if (preset) onApply(preset.settings, support);
          }}
        >
          <option value="" disabled>
            {match ? '' : 'Custom settings'}
          </option>
          <optgroup label="Built-in">
            {presets.builtIn.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </optgroup>
          {presets.custom.length > 0 && (
            <optgroup label="Yours">
              {presets.custom.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        {match && !match.builtIn ? (
          <button
            type="button"
            className="btn btn--ghost btn--sm presets__icon"
            onClick={() => presets.remove(match.id)}
            aria-label={`Delete preset ${match.label}`}
            title="Delete this preset"
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        ) : (
          !saving && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              data-testid="preset-save-open"
              onClick={() => setSaving(true)}
              title="Save the current settings as a preset"
            >
              <Bookmark size={14} aria-hidden="true" />
              Save
            </button>
          )
        )}
      </div>

      {description && <p className="presets__hint">{description}</p>}

      {saving && (
        <form className="presets__save" onSubmit={submit}>
          <label className="sr-only" htmlFor={nameId}>
            Preset name
          </label>
          <input
            id={nameId}
            className="input"
            data-testid="preset-name"
            type="text"
            autoComplete="off"
            spellCheck={false}
            maxLength={MAX_PRESET_NAME_LENGTH}
            placeholder="Preset name"
            value={name}
            autoFocus
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setName(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => event.key === 'Escape' && cancel()}
          />
          <button type="submit" className="btn btn--primary btn--sm" data-testid="preset-save">
            <Check size={14} aria-hidden="true" />
            Save
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={cancel} aria-label="Cancel">
            <X size={14} aria-hidden="true" />
          </button>
          {error && (
            <p className="presets__error" role="alert">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
