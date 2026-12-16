/**
 * What a worker needs in order to do the job: OffscreenCanvas with a 2D
 * context and convertToBlob, plus createImageBitmap. Takes the global scope
 * as a parameter so it can be tested with plain objects.
 */
export function evaluateCapabilities(scope, { canvas2d = true } = {}) {
  const offscreenCanvas = typeof scope.OffscreenCanvas === 'function';
  const convertToBlob =
    offscreenCanvas && typeof scope.OffscreenCanvas.prototype?.convertToBlob === 'function';
  const createImageBitmap = typeof scope.createImageBitmap === 'function';

  const missing = [];
  if (!offscreenCanvas) missing.push('OffscreenCanvas');
  else if (!convertToBlob) missing.push('OffscreenCanvas.convertToBlob');
  else if (!canvas2d) missing.push('2D canvas in workers');
  if (!createImageBitmap) missing.push('createImageBitmap');

  return {
    offscreenCanvas,
    convertToBlob,
    createImageBitmap,
    canProcess: missing.length === 0,
    missing,
  };
}

/** Rough size of a decoded image plus the canvases used to resize it. */
export function estimateJobBytes(sourceWidth, sourceHeight, outputWidth, outputHeight) {
  const source = sourceWidth * sourceHeight;
  const output = outputWidth * outputHeight;
  // decoded bitmap (4 B/px) + first halving step (~1 B/px) + output canvas and encoder copy (~8 B/px)
  return Math.round(source * 5 + output * 8);
}
