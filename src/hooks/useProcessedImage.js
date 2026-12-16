import { useEffect, useMemo, useRef, useState } from 'react';
import { getEngine } from '../processing/engine';
import { useObjectUrl } from './useObjectUrl';

const DEBOUNCE_MS = 250;
const IDLE = { status: 'idle', result: null, error: null, stage: null };

function describeError(error) {
  if (error?.name === 'EncodeError' || error?.name === 'ProcessingError') return error.message;
  return `Something went wrong while processing this image${
    error?.message ? ` (${error.message})` : ''
  }.`;
}

/**
 * Produces the editor preview for the open image in the processing engine
 * (a Web Worker when available), so sliders stay smooth.
 *
 * Waits briefly while settings are being dragged or typed, ignores superseded
 * runs, keeps showing the previous result (flagged as not current) while a new
 * one is produced, and frees the engine's cached copy of the image when it
 * changes or the editor closes.
 *
 * Returns { status: 'idle'|'processing'|'ready'|'error', result, url, error, stage }.
 */
export function useProcessedImage({ image, settings, enabled }) {
  const [state, setState] = useState(IDLE);
  const lastImageId = useRef(null);
  const settingsKey = useMemo(() => JSON.stringify(settings), [settings]);
  const imageId = image?.id ?? null;

  useEffect(() => {
    if (!enabled || !image) {
      lastImageId.current = null;
      setState(IDLE);
      return undefined;
    }

    const engine = getEngine();
    const controller = new AbortController();
    setState((previous) => ({
      status: 'processing',
      result: previous.result?.sourceId === image.id ? previous.result : null,
      error: null,
      stage: null,
    }));

    const run = async () => {
      try {
        const result = await engine.runPreviewJob(
          { key: image.id, file: image.file, settings, width: image.width, height: image.height },
          {
            signal: controller.signal,
            onStage: (stage) => {
              if (!controller.signal.aborted) setState((p) => (p.stage === stage ? p : { ...p, stage }));
            },
          },
        );
        if (controller.signal.aborted) return;
        setState({ status: 'ready', result: { ...result, sourceId: image.id }, error: null, stage: null });
      } catch (error) {
        if (controller.signal.aborted || error?.name === 'AbortError') return;
        setState((previous) => ({
          status: 'error',
          result: previous.result?.sourceId === image.id ? previous.result : null,
          error: describeError(error),
          stage: null,
        }));
      }
    };

    // First result for a new image is immediate; later edits wait for a pause.
    const isNewImage = lastImageId.current !== image.id;
    lastImageId.current = image.id;
    const timer = setTimeout(run, isNewImage ? 0 : DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `settingsKey` stands in for `settings` so a new-but-equal object doesn't re-run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, imageId, settingsKey]);

  // Free the decoded copy held by the engine when the image changes or the editor closes.
  useEffect(() => {
    if (!imageId) return undefined;
    return () => getEngine().releasePreview(imageId);
  }, [imageId]);

  const url = useObjectUrl(state.result?.blob ?? null);
  return { ...state, url };
}
