/** True when a drag event carries files (as opposed to text, links or page elements). */
export function hasDraggedFiles(event) {
  const types = event.dataTransfer?.types;
  return types ? Array.from(types).includes('Files') : false;
}
