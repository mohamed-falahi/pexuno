import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSettings } from '../src/batch/describeSettings.js';
import { buildJob, estimateImageBytes } from '../src/batch/jobs.js';
import { batchSettingsReducer, effectiveSettings, initialBatchSettings } from '../src/batch/settingsState.js';
import { uniqueNames, zipFileName } from '../src/batch/zipNames.js';
import { DEFAULT_SETTINGS, toEngineSettings } from '../src/processing/settings.js';
import { settingsReducer } from '../src/processing/settingsReducer.js';

const image = (id, name = `${id}.jpg`, width = 1920, height = 1080) => ({ id, name, width, height, file: { name } });

/* ------------------------------------------------------ shared vs custom */

test('edits change the shared settings for every image that has no custom settings', () => {
  let state = initialBatchSettings;
  state = batchSettingsReducer(state, { type: 'edit', imageId: 'a', action: { type: 'format', format: 'jpeg' } });
  assert.equal(effectiveSettings(state, 'a').format, 'jpeg');
  assert.equal(effectiveSettings(state, 'b').format, 'jpeg');
});

test('custom settings start as a copy of the shared ones and then diverge', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'customize', imageId: 'a', enabled: true });
  assert.equal(effectiveSettings(state, 'a'), state.shared);

  state = batchSettingsReducer(state, { type: 'edit', imageId: 'a', action: { type: 'format', format: 'png' } });
  assert.equal(effectiveSettings(state, 'a').format, 'png');
  assert.equal(effectiveSettings(state, 'b').format, 'webp', 'other images are unaffected');
  assert.equal(state.shared.format, 'webp');

  state = batchSettingsReducer(state, { type: 'edit', imageId: 'b', action: { type: 'compress', patch: { quality: 55 } } });
  assert.equal(effectiveSettings(state, 'b').compress.quality, 55);
  assert.equal(effectiveSettings(state, 'a').compress.quality, 80, 'a custom image ignores later shared edits');
});

test('turning custom settings off returns the image to the shared ones', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'customize', imageId: 'a', enabled: true });
  state = batchSettingsReducer(state, { type: 'edit', imageId: 'a', action: { type: 'format', format: 'png' } });
  state = batchSettingsReducer(state, { type: 'customize', imageId: 'a', enabled: false });
  assert.equal(effectiveSettings(state, 'a'), state.shared);
  assert.deepEqual(state.overrides, {});
});

test('no-op actions keep the same state object (no needless re-renders)', () => {
  const state = initialBatchSettings;
  assert.equal(batchSettingsReducer(state, { type: 'edit', imageId: 'a', action: { type: 'format', format: 'webp' } }), state);
  assert.equal(batchSettingsReducer(state, { type: 'customize', imageId: 'a', enabled: false }), state);
  assert.equal(batchSettingsReducer(state, { type: 'name', imageId: 'a', value: '' }), state);
  assert.equal(batchSettingsReducer(state, { type: 'prune', ids: new Set(['a']) }), state);
});

test('output names are per image and removable', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'name', imageId: 'a', value: 'hero' });
  assert.equal(state.names.a, 'hero');
  state = batchSettingsReducer(state, { type: 'name', imageId: 'a', value: '' });
  assert.deepEqual(state.names, {});
});

test('settings of removed images are forgotten', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'customize', imageId: 'a', enabled: true });
  state = batchSettingsReducer(state, { type: 'customize', imageId: 'b', enabled: true });
  state = batchSettingsReducer(state, { type: 'name', imageId: 'a', value: 'x' });
  state = batchSettingsReducer(state, { type: 'prune', ids: new Set(['b']) });
  assert.deepEqual(Object.keys(state.overrides), ['b']);
  assert.deepEqual(state.names, {});
});

test('formats the browser cannot encode are replaced everywhere', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'customize', imageId: 'a', enabled: true });
  state = batchSettingsReducer(state, { type: 'edit', imageId: 'a', action: { type: 'format', format: 'avif' } });
  state = batchSettingsReducer(state, { type: 'support', support: { webp: false, jpeg: true, png: true, avif: false } });
  assert.equal(state.shared.format, 'jpeg');
  assert.equal(state.overrides.a.format, 'jpeg');
});

test('percent above 100 is pulled back when upscaling is off', () => {
  let s = settingsReducer(DEFAULT_SETTINGS, { type: 'resize', patch: { allowUpscale: true, percent: 200 } });
  assert.equal(s.resize.percent, 200);
  s = settingsReducer(s, { type: 'resize', patch: { allowUpscale: false } });
  assert.equal(s.resize.percent, 100);
});

/* ------------------------------------------------------------------ jobs */

test('a job freezes the settings, output name and key at the moment it is built', () => {
  const job = buildJob({ image: image('a', 'holiday.jpg'), settings: DEFAULT_SETTINGS, fileName: '' });
  assert.equal(job.outputName, 'holiday-optimized.webp');
  assert.equal(job.id, 'a');
  assert.deepEqual(job.settings, toEngineSettings(DEFAULT_SETTINGS));

  const renamed = buildJob({ image: image('a', 'holiday.jpg'), settings: DEFAULT_SETTINGS, fileName: 'cover' });
  assert.equal(renamed.outputName, 'cover.webp');
  assert.notEqual(renamed.settingsKey, job.settingsKey, 'renaming counts as a change');

  const sameAgain = buildJob({ image: image('a', 'holiday.jpg'), settings: DEFAULT_SETTINGS, fileName: '' });
  assert.equal(sameAgain.settingsKey, job.settingsKey, 'identical work has an identical key');
});

test('changing any setting changes the key', () => {
  const key = (settings) => buildJob({ image: image('a'), settings, fileName: '' }).settingsKey;
  const base = key(DEFAULT_SETTINGS);
  assert.notEqual(key({ ...DEFAULT_SETTINGS, format: 'jpeg' }), base);
  assert.notEqual(key(settingsReducer(DEFAULT_SETTINGS, { type: 'compress', patch: { quality: 50 } })), base);
  assert.notEqual(key(settingsReducer(DEFAULT_SETTINGS, { type: 'resize', patch: { mode: 'percent', percent: 50 } })), base);
});

test('memory estimate drops when the output is much smaller, and is huge for big sources', () => {
  const settings = (resize) => toEngineSettings({ ...DEFAULT_SETTINGS, resize: { ...DEFAULT_SETTINGS.resize, ...resize } });
  const full = estimateImageBytes(image('a', 'a.jpg', 6000, 4000), settings({}));
  const reduced = estimateImageBytes(image('a', 'a.jpg', 6000, 4000), settings({ mode: 'percent', percent: 10 }));
  assert.ok(reduced < full);
  assert.ok(full > 100 * 1024 * 1024, 'a 24 MP photo needs well over 100 MB');
});

/* ----------------------------------------------------------- description */

test('settings are summarised in plain words', () => {
  assert.equal(describeSettings(DEFAULT_SETTINGS), 'WebP · quality 80 · original size');
  const target = settingsReducer(
    settingsReducer(DEFAULT_SETTINGS, { type: 'compress', patch: { mode: 'target', targetValue: '300', targetUnit: 'KB' } }),
    { type: 'resize', patch: { mode: 'dimensions', width: '800', height: '', fit: 'fit' } },
  );
  assert.equal(describeSettings(target), 'WebP · under 300 KB · fit within 800 × auto px');
  assert.equal(describeSettings({ ...DEFAULT_SETTINGS, format: 'png' }), 'PNG · lossless · original size');
  assert.equal(
    describeSettings(settingsReducer(DEFAULT_SETTINGS, { type: 'resize', patch: { mode: 'percent', percent: 50 } })),
    'WebP · quality 80 · 50% size',
  );
});

/* ------------------------------------------------------------ zip naming */

test('ZIP names are unique, ignore case, and keep the first holder', () => {
  assert.deepEqual(uniqueNames(['a.webp', 'b.webp', 'a.webp', 'A.WEBP', 'a.webp']), [
    'a.webp',
    'b.webp',
    'a (2).webp',
    'A (3).WEBP',
    'a (4).webp',
  ]);
  assert.deepEqual(uniqueNames(['a.webp', 'a (2).webp', 'a.webp']), ['a.webp', 'a (2).webp', 'a (3).webp']);
  assert.deepEqual(uniqueNames(['x']), ['x']);
  assert.deepEqual(uniqueNames([]), []);
});

test('ZIP file name carries the local date', () => {
  assert.equal(zipFileName(new Date(2026, 11, 5)), 'pexuno-images-2026-12-05.zip');
});
