import { useLayoutEffect, useState } from 'react';

/**
 * An object URL for a Blob that is revoked when the Blob changes or the
 * component unmounts. Created in a layout effect so the preview never
 * paints a frame without its image.
 */
export function useObjectUrl(blob) {
  const [url, setUrl] = useState(null);

  useLayoutEffect(() => {
    if (!blob) {
      setUrl(null);
      return undefined;
    }
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);

  return url;
}
