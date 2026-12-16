/* ZIP worker: builds the archive off the main thread.
 *   page → worker  { type: 'zip', entries: [{ name, blob }] }
 *   worker → page  { type: 'progress', percent, file } … then { type: 'done', blob } or { type: 'error', message }
 * Blobs are passed by reference, so the images aren't copied on the way in or out.
 */
import JSZip from 'jszip';
import { generateZip } from '../batch/zipCore.js';

self.onmessage = async (event) => {
  if (event.data?.type !== 'zip') return;
  try {
    const blob = await generateZip(JSZip, event.data.entries, (percent, file) => {
      self.postMessage({ type: 'progress', percent, file });
    });
    self.postMessage({ type: 'done', blob });
  } catch (error) {
    self.postMessage({ type: 'error', message: error?.message ?? String(error) });
  }
};
