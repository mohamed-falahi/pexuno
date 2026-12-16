import { RotateCcw } from 'lucide-react';
import { Segmented } from './ui/Segmented';
import './SettingsScope.css';

/**
 * Chooses whether the tools below change every image (shared settings) or only this one.
 * Hidden when there's a single image, since the distinction would be meaningless.
 */
export function SettingsScope({ custom, onChange, imageName, otherCount }) {
  return (
    <div className="scope">
      <Segmented
        label="Apply settings to"
        value={custom ? 'custom' : 'shared'}
        options={[
          { value: 'shared', label: 'All images' },
          { value: 'custom', label: 'This image only' },
        ]}
        onChange={(value) => onChange(value === 'custom')}
      />
      <p className="scope__hint">
        {custom ? (
          <>
            <strong title={imageName}>This image</strong> has its own settings. Changes here don&apos;t affect the
            other {otherCount}.{' '}
            <button type="button" className="scope__reset" onClick={() => onChange(false)}>
              <RotateCcw size={12} aria-hidden="true" />
              Reset to shared
            </button>
          </>
        ) : (
          <>Changes apply to every image without custom settings.</>
        )}
      </p>
    </div>
  );
}
