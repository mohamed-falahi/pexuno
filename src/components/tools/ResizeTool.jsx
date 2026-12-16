import { useId } from 'react';
import { Link2, Unlink2 } from 'lucide-react';
import { DIMENSION_PRESETS, MAX_UPSCALE_PERCENT, PERCENT_PRESETS } from '../../constants/presets';
import { linkedHeight, linkedWidth } from '../../processing/geometry';
import { Callout } from '../ui/Callout';
import { Field } from '../ui/Field';
import { Segmented } from '../ui/Segmented';
import { Slider } from '../ui/Slider';
import { Switch } from '../ui/Switch';

const digitsOnly = (text) => text.replace(/\D/g, '').slice(0, 5);

const FIT_HELP = {
  fit: 'Keeps the whole image and scales it to fit inside the size. Nothing is cropped.',
  fill: 'Covers the whole size exactly. Whatever overflows is trimmed evenly from the edges, so nothing is stretched.',
  crop: 'Cuts out an exact area from the centre at the original scale, without resampling.',
};

export function ResizeTool({ source, settings, dispatch, geometry }) {
  const { resize } = settings;
  const widthId = useId();
  const heightId = useId();
  const percentLabelId = useId();

  const patch = (changes) => dispatch({ type: 'resize', patch: changes });
  const srcW = source?.width;
  const srcH = source?.height;

  const setWidth = (text) => {
    const width = digitsOnly(text);
    const changes = { width };
    if (resize.lockAspect && srcW) {
      changes.height = width ? String(linkedHeight(Number(width), srcW, srcH)) : '';
    }
    patch(changes);
  };

  const setHeight = (text) => {
    const height = digitsOnly(text);
    const changes = { height };
    if (resize.lockAspect && srcW) {
      changes.width = height ? String(linkedWidth(Number(height), srcW, srcH)) : '';
    }
    patch(changes);
  };

  const setLock = (lockAspect) => {
    const changes = { lockAspect };
    if (lockAspect && srcW) {
      // Re-link right away so the two fields agree with the picture again.
      if (resize.width) changes.height = String(linkedHeight(Number(resize.width), srcW, srcH));
      else if (resize.height) changes.width = String(linkedWidth(Number(resize.height), srcW, srcH));
    }
    patch(changes);
  };

  const setMode = (mode) => {
    const changes = { mode };
    // Start from the real size so there's something sensible to edit.
    if (mode === 'dimensions' && !resize.width && !resize.height && srcW) {
      changes.width = String(srcW);
      changes.height = String(srcH);
    }
    patch(changes);
  };

  const maxPercent = resize.allowUpscale ? MAX_UPSCALE_PERCENT : 100;
  const hasLimitNote = geometry?.notes.includes('upscale-limited');
  const hasCropNote = geometry?.notes.includes('crop-limited');

  return (
    <div className="tool">
      <Field label="Resize">
        <Segmented
          label="Resize mode"
          value={resize.mode}
          onChange={setMode}
          options={[
            { value: 'none', label: 'Original' },
            { value: 'dimensions', label: 'Dimensions' },
            { value: 'percent', label: 'Percent' },
          ]}
        />
      </Field>

      {resize.mode === 'none' && (
        <p className="tool__note">
          Keeps the original {srcW} × {srcH} px. Choose Dimensions or Percent to change the size.
        </p>
      )}

      {resize.mode === 'dimensions' && (
        <>
          <div className="dimensions">
            <Field label="Width" htmlFor={widthId}>
              <div className="input-group">
                <input
                  id={widthId}
                  className="input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Auto"
                  value={resize.width}
                  onChange={(event) => setWidth(event.target.value)}
                />
                <span className="input-group__suffix">px</span>
              </div>
            </Field>
            <span className="dimensions__times" aria-hidden="true">
              ×
            </span>
            <Field label="Height" htmlFor={heightId}>
              <div className="input-group">
                <input
                  id={heightId}
                  className="input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Auto"
                  value={resize.height}
                  onChange={(event) => setHeight(event.target.value)}
                />
                <span className="input-group__suffix">px</span>
              </div>
            </Field>
          </div>

          <Switch
            checked={resize.lockAspect}
            onChange={setLock}
            label={
              <span className="switch__with-icon">
                {resize.lockAspect ? (
                  <Link2 size={14} aria-hidden="true" />
                ) : (
                  <Unlink2 size={14} aria-hidden="true" />
                )}
                Maintain aspect ratio
              </span>
            }
            description="Changing one side updates the other to match the picture."
          />

          <Field label="Presets">
            <div className="chips" role="group" aria-label="Size presets">
              {DIMENSION_PRESETS.map((preset) => (
                <button
                  type="button"
                  key={preset.id}
                  className="chip"
                  aria-pressed={
                    resize.width === String(preset.width) && resize.height === String(preset.height)
                  }
                  onClick={() =>
                    patch({
                      mode: 'dimensions',
                      width: String(preset.width),
                      height: String(preset.height),
                      lockAspect: false,
                    })
                  }
                >
                  {preset.label}
                  <span className="chip__sub">
                    {preset.width}×{preset.height}
                  </span>
                </button>
              ))}
            </div>
          </Field>

          <Field label="When the proportions differ" hint={FIT_HELP[resize.fit]}>
            <Segmented
              label="How the image fills the size"
              value={resize.fit}
              onChange={(fit) => patch({ fit })}
              options={[
                { value: 'fit', label: 'Fit' },
                { value: 'fill', label: 'Fill' },
                { value: 'crop', label: 'Crop' },
              ]}
            />
          </Field>
        </>
      )}

      {resize.mode === 'percent' && (
        <Field label="Scale" labelId={percentLabelId} aside={`${resize.percent}%`}>
          <Slider
            min={1}
            max={maxPercent}
            value={Math.min(resize.percent, maxPercent)}
            labelledBy={percentLabelId}
            valueText={`${resize.percent} percent`}
            onChange={(percent) => patch({ percent })}
          />
          <div className="chips" role="group" aria-label="Scale presets">
            {PERCENT_PRESETS.map((percent) => (
              <button
                type="button"
                key={percent}
                className="chip"
                aria-pressed={resize.percent === percent}
                onClick={() => patch({ percent })}
              >
                {percent}%
              </button>
            ))}
          </div>
        </Field>
      )}

      {resize.mode !== 'none' && (
        <Switch
          checked={resize.allowUpscale}
          onChange={(allowUpscale) => patch({ allowUpscale })}
          label="Allow upscaling"
          description="Off by default: enlarging adds no detail and makes files bigger."
        />
      )}

      {resize.mode !== 'none' && geometry && !geometry.error && (
        <p className="tool__result">
          Output size <strong>{geometry.outW} × {geometry.outH} px</strong>
        </p>
      )}

      {geometry?.error && (
        <Callout tone="error" title="Size not possible">
          {geometry.error}
        </Callout>
      )}

      {hasLimitNote && (
        <Callout tone="info" title="Kept at the original size">
          Upscaling is off, so the image isn&apos;t enlarged beyond {srcW} × {srcH} px. Turn on
          &ldquo;Allow upscaling&rdquo; to go larger.
        </Callout>
      )}

      {hasCropNote && (
        <Callout tone="info" title="Crop limited to the image">
          The crop area is larger than the image, so it was reduced to fit.
        </Callout>
      )}
    </div>
  );
}
