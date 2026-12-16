import { useId } from 'react';
import { IMAGE_FORMATS } from '../../constants/formats';
import { QUALITY_PRESETS } from '../../constants/presets';
import { targetToBytes } from '../../utils/parseSize';
import { Callout } from '../ui/Callout';
import { Field } from '../ui/Field';
import { Segmented } from '../ui/Segmented';
import { Slider } from '../ui/Slider';

/** Keep digits and at most one decimal point, e.g. "1.5". */
const cleanDecimal = (text) => {
  const normalised = text.replace(',', '.').replace(/[^\d.]/g, '');
  const [whole, ...rest] = normalised.split('.');
  return rest.length ? `${whole.slice(0, 6)}.${rest.join('').slice(0, 2)}` : whole.slice(0, 6);
};

export function CompressTool({ settings, dispatch }) {
  const { compress } = settings;
  const format = IMAGE_FORMATS[settings.format];
  const lossless = !format.lossy;
  const isTarget = compress.mode === 'target';
  const qualityLabelId = useId();
  const targetId = useId();

  const patch = (changes) => dispatch({ type: 'compress', patch: changes });
  const targetInvalid = isTarget && !targetToBytes(compress.targetValue, compress.targetUnit);

  return (
    <div className="tool">
      {lossless && (
        <Callout tone="info" title={`${format.label} is lossless`}>
          There is no quality setting to change, and a target size can&apos;t be applied. Choose
          WebP or JPEG in Convert to compress further, or reduce the dimensions in Resize.
        </Callout>
      )}

      <Field label="Compression">
        <Segmented
          label="Compression mode"
          value={compress.mode}
          disabled={lossless}
          onChange={(mode) => patch({ mode })}
          options={[
            { value: 'quality', label: 'Quality' },
            { value: 'target', label: 'Target size' },
          ]}
        />
      </Field>

      {!isTarget && (
        <Field
          label="Quality"
          labelId={qualityLabelId}
          aside={lossless ? '—' : compress.quality}
          hint="Lower quality makes smaller files with more visible compression."
        >
          <Slider
            min={1}
            max={100}
            value={compress.quality}
            labelledBy={qualityLabelId}
            disabled={lossless}
            valueText={`Quality ${compress.quality}`}
            onChange={(quality) => patch({ quality })}
          />
          <div className="slider-ends" aria-hidden="true">
            <span>Smaller file</span>
            <span>Better quality</span>
          </div>
          <div className="chips" role="group" aria-label="Quality presets">
            {QUALITY_PRESETS.map((preset) => (
              <button
                type="button"
                key={preset.id}
                className="chip"
                disabled={lossless}
                aria-pressed={compress.quality === preset.value}
                onClick={() => patch({ quality: preset.value })}
              >
                {preset.label}
                <span className="chip__sub">{preset.value}</span>
              </button>
            ))}
          </div>
        </Field>
      )}

      {isTarget && (
        <Field
          label="Target file size"
          htmlFor={targetId}
          hint={
            targetInvalid
              ? 'Enter a size greater than 0. Until then the quality slider value is used.'
              : 'Pexuno tests qualities until it finds the highest one that still fits.'
          }
          hintTone={targetInvalid ? 'error' : undefined}
        >
          <div className="input-group">
            <input
              id={targetId}
              className="input"
              type="text"
              inputMode="decimal"
              autoComplete="off"
              value={compress.targetValue}
              aria-invalid={targetInvalid || undefined}
              disabled={lossless}
              onChange={(event) => patch({ targetValue: cleanDecimal(event.target.value) })}
            />
            <select
              className="select"
              aria-label="Unit"
              value={compress.targetUnit}
              disabled={lossless}
              onChange={(event) => patch({ targetUnit: event.target.value })}
            >
              <option value="KB">KB</option>
              <option value="MB">MB</option>
            </select>
          </div>
        </Field>
      )}

      <p className="tool__note">
        Re-encoding removes metadata (such as camera details and location) and converts colours to
        sRGB.
      </p>
    </div>
  );
}
