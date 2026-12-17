import { useCallback, useEffect, useMemo, useReducer } from 'react';
import { loadPattern, loadSettings, savePattern, saveSettings } from '../processing/presets';
import { batchSettingsReducer, effectiveSettings, initialBatchSettings } from '../batch/settingsState';
import { settingsReducer } from '../processing/settingsReducer';
import { readDeepLink } from '../utils/deepLink';
import { useEncodingSupport } from './useEncodingSupport';

/** Shared settings, per-image custom settings and per-image output names. */
export function useBatchSettings(images) {
  const [state, dispatch] = useReducer(batchSettingsReducer, undefined, () => {
    // A link such as /?to=png picks the output format; the 'support' check below
    // still falls back if this browser cannot encode it.
    const { format } = readDeepLink();
    const saved = loadSettings();
    return {
      ...initialBatchSettings,
      shared: format ? settingsReducer(saved, { type: 'format', format }) : saved,
      pattern: loadPattern(),
    };
  });
  const support = useEncodingSupport();

  useEffect(() => {
    if (support) dispatch({ type: 'support', support });
  }, [support]);

  // Remember the shared settings for the next visit (stored in this browser only).
  useEffect(() => {
    saveSettings(state.shared);
  }, [state.shared]);

  useEffect(() => {
    savePattern(state.pattern);
  }, [state.pattern]);

  const ids = useMemo(() => new Set(images.map((image) => image.id)), [images]);
  useEffect(() => {
    dispatch({ type: 'prune', ids });
  }, [ids]);

  const edit = useCallback((imageId, action) => dispatch({ type: 'edit', imageId, action }), []);
  const customize = useCallback((imageId, enabled) => dispatch({ type: 'customize', imageId, enabled }), []);
  const rename = useCallback((imageId, value) => dispatch({ type: 'name', imageId, value }), []);
  const setPattern = useCallback((value) => dispatch({ type: 'pattern', value }), []);
  const settingsFor = useCallback((imageId) => effectiveSettings(state, imageId), [state]);

  return { state, settingsFor, edit, customize, rename, setPattern };
}
