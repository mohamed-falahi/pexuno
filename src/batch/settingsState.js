import { DEFAULT_SETTINGS } from '../processing/settings.js';
import { settingsReducer } from '../processing/settingsReducer.js';

/**
 * Settings for a whole workspace:
 *   shared     – used by every image that doesn't have custom settings
 *   overrides  – { [imageId]: settings } for images that do
 *   names      – { [imageId]: output file name } (always per image)
 */
export const initialBatchSettings = Object.freeze({
  shared: DEFAULT_SETTINGS,
  overrides: Object.freeze({}),
  names: Object.freeze({}),
  pattern: '', // batch naming pattern, e.g. "{name}-web"
});

export const effectiveSettings = (state, imageId) => state.overrides[imageId] ?? state.shared;

const without = (record, key) => {
  if (!(key in record)) return record;
  const { [key]: _removed, ...rest } = record;
  return rest;
};

const pick = (record, ids) =>
  Object.fromEntries(Object.entries(record).filter(([key]) => ids.has(key)));

export function batchSettingsReducer(state, action) {
  switch (action.type) {
    /** An edit made while an image is open: changes its custom settings if it has them, else the shared ones. */
    case 'edit': {
      const override = state.overrides[action.imageId];
      if (override) {
        const next = settingsReducer(override, action.action);
        return next === override ? state : { ...state, overrides: { ...state.overrides, [action.imageId]: next } };
      }
      const shared = settingsReducer(state.shared, action.action);
      return shared === state.shared ? state : { ...state, shared };
    }

    /** Give an image its own settings (a copy of the shared ones), or take them away again. */
    case 'customize': {
      if (action.enabled) {
        if (state.overrides[action.imageId]) return state;
        return { ...state, overrides: { ...state.overrides, [action.imageId]: state.shared } };
      }
      const overrides = without(state.overrides, action.imageId);
      return overrides === state.overrides ? state : { ...state, overrides };
    }

    case 'name': {
      const value = action.value;
      if (!value) {
        const names = without(state.names, action.imageId);
        return names === state.names ? state : { ...state, names };
      }
      return state.names[action.imageId] === value
        ? state
        : { ...state, names: { ...state.names, [action.imageId]: value } };
    }

    case 'pattern':
      return state.pattern === action.value ? state : { ...state, pattern: action.value.slice(0, 120) };

    /** Forget settings of images that no longer exist. */
    case 'prune': {
      const ids = action.ids;
      const overrideKeys = Object.keys(state.overrides);
      const nameKeys = Object.keys(state.names);
      if (overrideKeys.every((key) => ids.has(key)) && nameKeys.every((key) => ids.has(key))) return state;
      return { ...state, overrides: pick(state.overrides, ids), names: pick(state.names, ids) };
    }

    /** Make sure no setting points at a format this browser can't encode. */
    case 'support': {
      const shared = settingsReducer(state.shared, { type: 'support', support: action.support });
      let changed = shared !== state.shared;
      const overrides = {};
      for (const [id, settings] of Object.entries(state.overrides)) {
        const next = settingsReducer(settings, { type: 'support', support: action.support });
        changed = changed || next !== settings;
        overrides[id] = next;
      }
      return changed ? { ...state, shared, overrides } : state;
    }

    default:
      return state;
  }
}
