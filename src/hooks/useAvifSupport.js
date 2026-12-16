import { useEffect, useState } from 'react';
import { checkAvifSupport } from '../utils/avifSupport';

/** null while probing, then true or false. */
export function useAvifSupport() {
  const [supported, setSupported] = useState(null);

  useEffect(() => {
    let active = true;
    checkAvifSupport().then((result) => {
      if (active) setSupported(result);
    });
    return () => {
      active = false;
    };
  }, []);

  return supported;
}
