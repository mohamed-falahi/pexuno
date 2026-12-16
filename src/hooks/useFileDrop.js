import { useEffect, useRef, useState } from 'react';
import { hasDraggedFiles } from '../utils/dragData';

/**
 * Accepts files dropped anywhere on the page. Besides making "drop more
 * images" effortless, this stops a near-miss from making the browser navigate
 * away to the dropped file and throwing the workspace away.
 *
 * Returns whether files are currently being dragged over the window.
 */
export function useFileDrop(onFiles) {
  const [isDragging, setIsDragging] = useState(false);
  const handlerRef = useRef(onFiles);

  useEffect(() => {
    handlerRef.current = onFiles;
  }, [onFiles]);

  useEffect(() => {
    let depth = 0;

    const onDragEnter = (event) => {
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      depth += 1;
      setIsDragging(true);
    };

    const onDragOver = (event) => {
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (event) => {
      if (!hasDraggedFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setIsDragging(false);
    };

    const onDrop = (event) => {
      if (!hasDraggedFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setIsDragging(false);
      const files = Array.from(event.dataTransfer.files);
      if (files.length > 0) handlerRef.current(files);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, []);

  return isDragging;
}
