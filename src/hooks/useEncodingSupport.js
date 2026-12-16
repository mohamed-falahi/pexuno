import { useEngineInfo } from './useEngineInfo';

/**
 * null while the engine is probing, then e.g. { webp: true, jpeg: true, png: true, avif: false }.
 * Detected by the same environment (worker or page) that will do the encoding.
 */
export function useEncodingSupport() {
  return useEngineInfo().support;
}
