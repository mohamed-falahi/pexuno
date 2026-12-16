import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_IMAGES } from '../constants/config';
import { getFileKey, processFiles } from '../utils/processFiles';

const EMPTY_RESULT = Object.freeze({
  added: 0,
  rejected: [],
  duplicates: [],
  overLimit: 0,
  discarded: false,
});

/**
 * Owns the list of images, their selection, and the lifetime of their object
 * URLs. Every URL created for a preview is revoked when its image is removed,
 * when the workspace is cleared, or when the app unmounts.
 */
export function useImageWorkspace() {
  const [images, setImages] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [pendingCount, setPendingCount] = useState(0);
  // The image currently open in the editor. Separate from `selectedIds`, which
  // is the multi-select used for batch work.
  const [activeId, setActiveId] = useState(null);

  const imagesRef = useRef([]);
  useEffect(() => {
    imagesRef.current = images;
  }, [images]);

  // Keys of images that are present or being read — used to skip duplicates.
  const claimedKeys = useRef(new Set());
  // id -> { key, previewUrl }. Lets cleanup run without depending on state.
  const entries = useRef(new Map());
  // Bumped by clearAll so slower, in-flight batches know to discard their results.
  const generation = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    const live = entries.current;
    return () => {
      mounted.current = false;
      live.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
      live.clear();
    };
  }, []);

  const addFiles = useCallback(async (incoming) => {
    const files = Array.from(incoming ?? []);
    if (files.length === 0) return EMPTY_RESULT;

    const batchGeneration = generation.current;
    const candidates = [];
    const duplicates = [];
    let overLimit = 0;

    for (const file of files) {
      const key = getFileKey(file);
      if (claimedKeys.current.has(key)) {
        duplicates.push(file.name);
      } else if (claimedKeys.current.size >= MAX_IMAGES) {
        overLimit += 1;
      } else {
        claimedKeys.current.add(key);
        candidates.push(file);
      }
    }

    if (candidates.length === 0) return { ...EMPTY_RESULT, duplicates, overLimit };

    setPendingCount((count) => count + candidates.length);
    const { accepted, rejected } = await processFiles(candidates);

    // The workspace was cleared (or the app closed) while we were reading.
    if (!mounted.current || batchGeneration !== generation.current) {
      accepted.forEach((image) => URL.revokeObjectURL(image.previewUrl));
      return { ...EMPTY_RESULT, discarded: true };
    }

    rejected.forEach(({ key }) => claimedKeys.current.delete(key));
    accepted.forEach((image) => {
      entries.current.set(image.id, { key: image.key, previewUrl: image.previewUrl });
    });

    setPendingCount((count) => Math.max(0, count - candidates.length));
    if (accepted.length > 0) {
      setImages((current) => [...current, ...accepted]);
      setActiveId((current) => current ?? accepted[0].id);
      setSelectedIds((current) => {
        const next = new Set(current);
        accepted.forEach((image) => next.add(image.id));
        return next;
      });
    }

    return { added: accepted.length, rejected, duplicates, overLimit, discarded: false };
  }, []);

  const removeImage = useCallback((id) => {
    const entry = entries.current.get(id);
    if (!entry) return;
    URL.revokeObjectURL(entry.previewUrl);
    claimedKeys.current.delete(entry.key);
    entries.current.delete(id);

    // If the open image goes away, open its neighbour instead.
    const list = imagesRef.current;
    const index = list.findIndex((image) => image.id === id);
    const neighbour = list[index + 1] ?? list[index - 1] ?? null;
    setActiveId((current) => (current === id ? (neighbour?.id ?? null) : current));

    setImages((current) => current.filter((image) => image.id !== id));
    setSelectedIds((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  const clearAll = useCallback(() => {
    generation.current += 1;
    entries.current.forEach(({ previewUrl }) => URL.revokeObjectURL(previewUrl));
    entries.current.clear();
    claimedKeys.current.clear();

    setImages([]);
    setActiveId(null);
    setSelectedIds(new Set());
    setPendingCount(0);
  }, []);

  const toggleSelected = useCallback((id) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleAll = useCallback(() => {
    setSelectedIds((current) =>
      current.size === images.length ? new Set() : new Set(images.map((image) => image.id)),
    );
  }, [images]);

  return {
    images,
    selectedIds,
    activeId,
    setActiveId,
    pendingCount,
    addFiles,
    removeImage,
    clearAll,
    toggleSelected,
    toggleAll,
  };
}
