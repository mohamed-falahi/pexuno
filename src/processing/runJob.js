import { MAX_SOURCE_PIXELS } from '../constants/config.js';
import { decodeFile } from './decode.js';
import { ProcessingError, classifyError, throwIfAborted } from './errors.js';
import { processImage } from './processImage.js';
import { detectTransparency } from './render.js';

/**
 * One whole job: decode → resize → encode, with the decoded image optionally
 * kept in `cache` for the next call. Identical in a worker and on the main
 * thread; only `allowImageElement` differs (workers have no <img>).
 *
 * Throws an AbortError if cancelled, otherwise a ProcessingError.
 */
export async function runJob({
  file,
  settings,
  signal,
  onStage,
  onAttempt,
  cache = null,
  cacheKey = null,
  wantAlpha = false,
  allowImageElement = false,
}) {
  let lease = null;

  try {
    throwIfAborted(signal);
    onStage?.('decoding');

    const load = () => decodeFile(file, { allowImageElement });
    if (cache && cacheKey != null) {
      lease = await cache.acquire(cacheKey, load);
    } else {
      const source = await load();
      lease = { source, release: () => source.close() };
    }

    const { source } = lease;
    if (source.width * source.height > MAX_SOURCE_PIXELS) {
      const megapixels = Math.round((source.width * source.height) / 1e6);
      throw new ProcessingError(
        `This image is ${megapixels} megapixels, which is larger than Pexuno can safely process (${Math.round(
          MAX_SOURCE_PIXELS / 1e6,
        )} MP).`,
        'source-too-large',
      );
    }
    throwIfAborted(signal);

    // Only the open image needs to know about transparency (for the JPEG warning).
    let hasAlpha;
    if (wantAlpha) {
      if (source.hasAlpha === undefined) {
        source.hasAlpha = detectTransparency(source.drawable, source.width, source.height);
      }
      hasAlpha = source.hasAlpha;
    }

    const result = await processImage({ source, settings, signal, onStage, onAttempt });
    return { ...result, sourceWidth: source.width, sourceHeight: source.height, hasAlpha };
  } catch (error) {
    throw classifyError(error);
  } finally {
    lease?.release();
  }
}
