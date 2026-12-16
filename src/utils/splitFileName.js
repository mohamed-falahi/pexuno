/**
 * "holiday.final.jpg" -> { base: "holiday.final", extension: ".jpg" }
 * Lets the UI truncate the middle of a long name while keeping the extension visible.
 */
export function splitFileName(name) {
  const dot = name.lastIndexOf('.');
  if (dot <= 0 || dot === name.length - 1) return { base: name, extension: '' };
  return { base: name.slice(0, dot), extension: name.slice(dot) };
}
