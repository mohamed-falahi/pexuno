import { useCallback, useState } from 'react';
import { addCustomPreset, BUILT_IN_PRESETS, loadCustomPresets, removeCustomPreset } from '../processing/presets';

/** Built-in presets plus the ones the user saved (kept in this browser only). */
export function usePresets() {
  const [custom, setCustom] = useState(() => loadCustomPresets());

  const save = useCallback(
    (name, settings) => {
      const result = addCustomPreset(custom, name, settings);
      if (!result.error) setCustom(result.presets);
      return result;
    },
    [custom],
  );

  const remove = useCallback((id) => setCustom((current) => removeCustomPreset(current, id)), []);

  return { builtIn: BUILT_IN_PRESETS, custom, save, remove };
}
