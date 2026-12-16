import { OUTPUT_FORMAT_ORDER } from '../constants/formats.js';
import { sanitizeSettings } from './sanitizeSettings.js';

/**
 * Pure reducer for one set of processing settings (format, compression, resize).
 * Used for the shared settings and for any image's custom settings.
 */
export function settingsReducer(state, action) {
  switch (action.type) {
    /** Replace everything at once (a preset). `support` swaps in a format this browser can encode. */
    case 'apply': {
      const next = sanitizeSettings(action.settings);
      if (action.support && !action.support[next.format]) {
        next.format = OUTPUT_FORMAT_ORDER.find((id) => action.support[id]) ?? 'png';
      }
      return next;
    }

    case 'format':
      return state.format === action.format ? state : { ...state, format: action.format };

    case 'compress':
      return { ...state, compress: { ...state.compress, ...action.patch } };

    case 'resize': {
      const resize = { ...state.resize, ...action.patch };
      // Percentages above 100 only make sense while upscaling is allowed.
      if (!resize.allowUpscale && resize.percent > 100) resize.percent = 100;
      return { ...state, resize };
    }

    // If the chosen output format can't be encoded here, fall back to one that can.
    case 'support': {
      if (action.support[state.format]) return state;
      const fallback = OUTPUT_FORMAT_ORDER.find((id) => action.support[id]) ?? 'png';
      return { ...state, format: fallback };
    }

    default:
      return state;
  }
}
