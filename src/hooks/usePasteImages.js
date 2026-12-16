import { useEffect, useRef } from 'react';
import { imagesFromClipboard, isTextTarget } from '../utils/clipboardImages';

/**
 * Lets you paste images (screenshots, "copy image") anywhere on the page.
 * Pasting into a text field is left alone, and so is a paste with no image in it.
 */
export function usePasteImages(onFiles) {
  const handlerRef = useRef(onFiles);
  useEffect(() => {
    handlerRef.current = onFiles;
  }, [onFiles]);

  useEffect(() => {
    const onPaste = (event) => {
      if (isTextTarget(event.target)) return;
      const files = imagesFromClipboard(event.clipboardData);
      if (files.length === 0) return;
      event.preventDefault();
      handlerRef.current(files);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, []);
}
