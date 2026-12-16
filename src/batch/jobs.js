import { estimateJobBytes } from '../processing/capabilities.js';
import { computeGeometry } from '../processing/geometry.js';
import { toEngineSettings } from '../processing/settings.js';
import { buildOutputName } from '../utils/fileNames.js';

/** Rough working memory for one image, used only to decide how many to run at once. */
export function estimateImageBytes(image, engineSettings) {
  const geometry = computeGeometry(image.width, image.height, engineSettings.resize);
  const outW = geometry.error ? 1 : geometry.outW;
  const outH = geometry.error ? 1 : geometry.outH;
  return estimateJobBytes(image.width, image.height, outW, outH);
}

/**
 * Everything the queue needs to process one image, frozen at this moment.
 * `settingsKey` identifies "the same work": same engine settings, same output name.
 */
export function buildJob({ image, settings, fileName }) {
  const engine = toEngineSettings(settings);
  const outputName = buildOutputName({
    customName: fileName,
    originalName: image.name,
    formatId: settings.format,
  });

  return {
    id: image.id,
    name: image.name,
    file: image.file,
    settings: engine,
    outputName,
    settingsKey: JSON.stringify([engine, outputName]),
    estimateBytes: estimateImageBytes(image, engine),
  };
}
