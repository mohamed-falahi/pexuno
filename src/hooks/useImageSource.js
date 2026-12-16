import { useEffect, useState } from 'react';
import { loadSource } from '../processing/loadSource';

const IDLE = { status: 'idle', source: null, error: null };

/**
 * Decodes the open image once (createImageBitmap) and keeps it for every
 * re-render of the preview. The bitmap is closed when the image changes.
 *
 * Returns { status: 'idle' | 'loading' | 'ready' | 'error', source, error }.
 */
export function useImageSource(image) {
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    if (!image) {
      setState(IDLE);
      return undefined;
    }

    let cancelled = false;
    let loaded = null;
    setState({ status: 'loading', source: null, error: null });

    loadSource(image)
      .then((source) => {
        if (cancelled) {
          source.close();
          return;
        }
        loaded = source;
        setState({ status: 'ready', source, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'error', source: null, error });
      });

    return () => {
      cancelled = true;
      loaded?.close();
    };
  }, [image]);

  // Never hand back a source that belongs to a previously open image.
  if (state.source && state.source.id !== image?.id) {
    return { status: 'loading', source: null, error: null };
  }
  return state;
}
