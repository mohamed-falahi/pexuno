import { useCallback, useRef } from 'react';

/** Wraps a hidden <input type="file"> so any button can open the system picker. */
export function useFilePicker(onFiles) {
  const inputRef = useRef(null);

  const open = useCallback(() => {
    inputRef.current?.click();
  }, []);

  const handleChange = useCallback(
    (event) => {
      // Copy first: clearing the input below empties the live FileList.
      const files = Array.from(event.target.files ?? []);
      // Reset so choosing the same file again still fires a change event.
      event.target.value = '';
      if (files.length > 0) onFiles(files);
    },
    [onFiles],
  );

  return { inputRef, open, handleChange };
}
