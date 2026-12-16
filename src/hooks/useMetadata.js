import { useEffect, useState } from 'react';
import { detectFileMetadata } from '../utils/detectMetadata';

/** What embedded metadata the open image carries (null while reading). */
export function useMetadata(image) {
  const [state, setState] = useState({ id: null, info: null });

  useEffect(() => {
    let active = true;
    detectFileMetadata(image.file, image.format.id).then((info) => {
      if (active) setState({ id: image.id, info });
    });
    return () => {
      active = false;
    };
  }, [image.id, image.file, image.format.id]);

  return state.id === image.id ? state.info : null;
}
