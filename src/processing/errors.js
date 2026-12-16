/**
 * Errors that can cross the worker boundary. Every error that reaches the UI
 * is a ProcessingError with a stable `code` and a message written for people.
 */

export class ProcessingError extends Error {
  constructor(message, code = 'processing-failed') {
    super(message);
    this.name = 'ProcessingError';
    this.code = code;
  }
}

export class EncodeError extends ProcessingError {
  constructor(message, code = 'encode-failed') {
    super(message, code);
    this.name = 'EncodeError';
  }
}

export const isProcessingError = (error) =>
  error?.name === 'ProcessingError' || error?.name === 'EncodeError';

export const isAbortError = (error) => error?.name === 'AbortError';

export const abortError = () => new DOMException('Aborted', 'AbortError');

export function throwIfAborted(signal) {
  if (signal?.aborted) throw abortError();
}

const MEMORY_HINT = /memory|allocation|allocate|too large|out of/i;

/** Turns anything thrown during processing into an abort or a ProcessingError. */
export function classifyError(error) {
  if (isAbortError(error) || isProcessingError(error)) return error;

  if (error?.name === 'RangeError' || error?.name === 'QuotaExceededError' || MEMORY_HINT.test(error?.message ?? '')) {
    return new ProcessingError(
      'There wasn’t enough memory to process this image. Try a smaller size, or process fewer images at once.',
      'out-of-memory',
    );
  }

  const detail = error?.message ? ` (${error.message})` : '';
  return new ProcessingError(`Something went wrong while processing this image${detail}.`, 'processing-failed');
}

/** Plain-object form that survives postMessage. */
export function serializeError(error) {
  return {
    name: error?.name ?? 'Error',
    code: error?.code,
    message: error?.message ?? String(error),
  };
}

export function reviveError(data) {
  if (data?.name === 'AbortError') return abortError();
  return new ProcessingError(data?.message ?? 'Processing failed.', data?.code ?? 'processing-failed');
}
