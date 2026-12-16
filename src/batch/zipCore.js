/**
 * Builds the ZIP with JSZip. Shared by the ZIP worker and the main-thread
 * fallback, so both produce identical files.
 *
 * Images are already compressed, so entries are STOREd rather than deflated:
 * it's much faster and wouldn't make the file meaningfully smaller.
 * `onProgress(percent, currentFile)` reports JSZip's real progress.
 */
export async function generateZip(JSZip, entries, onProgress) {
  const zip = new JSZip();
  for (const { name, blob } of entries) {
    zip.file(name, blob, { binary: true, createFolders: false });
  }
  return zip.generateAsync(
    { type: 'blob', compression: 'STORE', streamFiles: true, mimeType: 'application/zip' },
    (meta) => onProgress?.(meta.percent, meta.currentFile),
  );
}
