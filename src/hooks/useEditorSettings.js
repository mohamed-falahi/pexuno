import { useReducer } from 'react';
import { OUTPUT_FORMAT_ORDER } from '../constants/formats';
import { DEFAULT_SETTINGS } from '../processing/settings';

function reducer(state, action) {
  switch (action.type) {
    case 'tool':
      return { ...state, tool: action.tool };

    case 'format':
      return { ...state, format: action.format };

    case 'fileName':
      return { ...state, fileName: action.value };

    case 'compress':
      return { ...state, compress: { ...state.compress, ...action.patch } };

    case 'resize': {
      const resize = { ...state.resize, ...action.patch };
      // Percentages above 100 only make sense while upscaling is allowed.
      if (!resize.allowUpscale && resize.percent > 100) resize.percent = 100;
      return { ...state, resize };
    }

    // Typed sizes and file names belong to one picture; start clean for the next.
    case 'imageChanged':
      return {
        ...state,
        imageId: action.imageId,
        fileName: '',
        resize: { ...state.resize, width: '', height: '' },
      };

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

export function useEditorSettings() {
  return useReducer(reducer, DEFAULT_SETTINGS);
}
