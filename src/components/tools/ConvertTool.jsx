import { IMAGE_FORMATS, OUTPUT_FORMAT_ORDER } from '../../constants/formats';
import { Callout } from '../ui/Callout';
import { Field } from '../ui/Field';
import { Segmented } from '../ui/Segmented';

export function ConvertTool({ image, source, settings, dispatch, support }) {
  // JPEG and PNG are always available. The rest only if a real test encode worked.
  const available = OUTPUT_FORMAT_ORDER.filter(
    (id) => support?.[id] ?? (id === 'jpeg' || id === 'png'),
  );
  const format = IMAGE_FORMATS[settings.format];
  const hasAlpha = Boolean(source?.hasAlpha);

  return (
    <div className="tool">
      <Field label="Output format" hint={format.blurb}>
        <Segmented
          label="Output format"
          value={settings.format}
          onChange={(value) => dispatch({ type: 'format', format: value })}
          options={available.map((id) => ({ value: id, label: IMAGE_FORMATS[id].label }))}
        />
      </Field>

      {hasAlpha && format.id === 'jpeg' && (
        <Callout tone="warning" title="This image has transparent areas">
          JPEG can&apos;t store transparency, so those areas will be filled with white. Choose PNG
          or WebP to keep them.
        </Callout>
      )}

      {hasAlpha && format.id !== 'jpeg' && (
        <Callout tone="success" title="Transparency is kept">
          Transparent areas stay transparent in the {format.label} file.
        </Callout>
      )}

      {support && !support.avif && (
        <p className="tool__note">
          AVIF output isn&apos;t offered because this browser can&apos;t encode AVIF.
        </p>
      )}

      <p className="tool__note">
        Original: {image.format.label}, {image.width} × {image.height}
      </p>
    </div>
  );
}
