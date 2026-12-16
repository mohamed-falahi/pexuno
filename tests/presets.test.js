import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addCustomPreset,
  BUILT_IN_PRESETS,
  cleanPresetName,
  loadCustomPresets,
  loadSettings,
  removeCustomPreset,
  saveSettings,
} from '../src/processing/presets.js';
import { sameSettings, sanitizeSettings } from '../src/processing/sanitizeSettings.js';
import { DEFAULT_SETTINGS, toEngineSettings } from '../src/processing/settings.js';
import { settingsReducer } from '../src/processing/settingsReducer.js';
import { describeSettings } from '../src/batch/describeSettings.js';

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => {
      data[key] = String(value);
    },
  };
}
const brokenStorage = {
  getItem() {
    throw new Error('blocked');
  },
  setItem() {
    throw new Error('full');
  },
};

test('sanitize keeps valid settings unchanged', () => {
  assert.deepEqual(sanitizeSettings(DEFAULT_SETTINGS), DEFAULT_SETTINGS);
  const custom = settingsReducer(DEFAULT_SETTINGS, { type: 'compress', patch: { mode: 'target', targetValue: '1.5', targetUnit: 'MB' } });
  assert.deepEqual(sanitizeSettings(custom), custom);
});

test('sanitize repairs anything malformed instead of throwing', () => {
  for (const junk of [null, undefined, 5, 'x', [], { format: 'gif' }, { compress: 'no', resize: [] }]) {
    assert.deepEqual(sanitizeSettings(junk), DEFAULT_SETTINGS);
  }
  const repaired = sanitizeSettings({
    format: 'bmp',
    compress: { mode: 'weird', quality: 9999, targetValue: '<script>', targetUnit: 'GB' },
    resize: { mode: 'dimensions', width: '12ab34', height: -5, percent: 'lots', fit: 'stretch', allowUpscale: 'yes' },
  });
  assert.equal(repaired.format, 'webp');
  assert.equal(repaired.compress.mode, 'quality');
  assert.equal(repaired.compress.quality, 100);
  assert.equal(repaired.compress.targetValue, '500');
  assert.equal(repaired.compress.targetUnit, 'KB');
  assert.equal(repaired.resize.width, '1234');
  assert.equal(repaired.resize.height, '5');
  assert.equal(repaired.resize.fit, 'fit');
  assert.equal(repaired.resize.allowUpscale, false);
  assert.ok(repaired.resize.percent <= 100);
  // and the result is always usable by the engine
  assert.doesNotThrow(() => toEngineSettings(repaired));
});

test('percent above 100 survives only when upscaling is on', () => {
  assert.equal(sanitizeSettings({ resize: { percent: 250, allowUpscale: true } }).resize.percent, 250);
  assert.equal(sanitizeSettings({ resize: { percent: 250, allowUpscale: false } }).resize.percent, 100);
});

test('built-in presets are valid and describe what they say', () => {
  assert.deepEqual(BUILT_IN_PRESETS.map((p) => p.id), ['web', 'email', 'social', 'thumbnail', 'lossless']);
  for (const preset of BUILT_IN_PRESETS) {
    assert.deepEqual(sanitizeSettings(preset.settings), preset.settings);
    assert.ok(preset.builtIn);
  }
  const by = Object.fromEntries(BUILT_IN_PRESETS.map((p) => [p.id, p.settings]));
  assert.equal(describeSettings(by.web), 'WebP · quality 80 · fit within 1600 × auto px');
  assert.equal(describeSettings(by.email), 'JPEG · under 1 MB · fit within 1600 × auto px');
  assert.equal(toEngineSettings(by.email).targetBytes, 1024 * 1024);
  assert.equal(describeSettings(by.lossless), 'PNG · lossless · original size');
});

test('applying a preset replaces every setting, and swaps unsupported formats', () => {
  const email = BUILT_IN_PRESETS.find((p) => p.id === 'email').settings;
  assert.deepEqual(settingsReducer(DEFAULT_SETTINGS, { type: 'apply', settings: email }), email);
  const noJpeg = { webp: true, jpeg: false, png: true, avif: false };
  assert.equal(settingsReducer(DEFAULT_SETTINGS, { type: 'apply', settings: email, support: noJpeg }).format, 'webp');
  assert.deepEqual(settingsReducer(DEFAULT_SETTINGS, { type: 'apply', settings: { format: 'nope' } }), DEFAULT_SETTINGS);
});

test('sameSettings recognises a preset by its content', () => {
  const web = BUILT_IN_PRESETS[0].settings;
  assert.ok(sameSettings(web, { ...web }));
  assert.ok(!sameSettings(web, settingsReducer(web, { type: 'compress', patch: { quality: 79 } })));
});

test('settings round-trip through storage, and bad storage yields the defaults', () => {
  const storage = memoryStorage();
  assert.equal(loadSettings(storage), DEFAULT_SETTINGS);
  const changed = settingsReducer(DEFAULT_SETTINGS, { type: 'format', format: 'jpeg' });
  assert.equal(saveSettings(changed, storage), true);
  assert.deepEqual(loadSettings(storage), changed);

  assert.equal(loadSettings(memoryStorage({ 'pexuno-settings': '{not json' })), DEFAULT_SETTINGS);
  assert.deepEqual(loadSettings(memoryStorage({ 'pexuno-settings': '{"format":"png","compress":{"quality":"abc"}}' })).format, 'png');
  assert.equal(loadSettings(brokenStorage), DEFAULT_SETTINGS);
  assert.equal(loadSettings(null), DEFAULT_SETTINGS);
  assert.equal(saveSettings(changed, brokenStorage), false);
});

test('custom presets: add, replace by name, remove, persist', () => {
  const storage = memoryStorage();
  const web = BUILT_IN_PRESETS[0].settings;
  let { presets, error, id } = addCustomPreset([], '  My   blog ', web, storage);
  assert.equal(error, null);
  assert.equal(presets[0].label, 'My blog');
  assert.equal(id, 'custom:my blog');

  ({ presets } = addCustomPreset(presets, 'MY BLOG', settingsReducer(web, { type: 'format', format: 'png' }), storage));
  assert.equal(presets.length, 1, 'same name (any case) replaces');
  assert.equal(presets[0].settings.format, 'png');

  assert.deepEqual(loadCustomPresets(storage).map((p) => p.label), ['MY BLOG']);

  presets = removeCustomPreset(presets, presets[0].id, storage);
  assert.deepEqual(presets, []);
  assert.deepEqual(loadCustomPresets(storage), []);
});

test('custom preset names are validated', () => {
  const web = BUILT_IN_PRESETS[0].settings;
  assert.match(addCustomPreset([], '   ', web, memoryStorage()).error, /name/i);
  assert.match(addCustomPreset([], 'web', web, memoryStorage()).error, /built-in/i);
  assert.equal(cleanPresetName('a\u0000b\n c'), 'ab c');
  assert.equal(cleanPresetName('x'.repeat(100)).length, 40);

  let presets = [];
  for (let i = 0; i < 20; i += 1) presets = addCustomPreset(presets, `p${i}`, web, memoryStorage()).presets;
  assert.match(addCustomPreset(presets, 'one more', web, memoryStorage()).error, /up to 20/);
  assert.equal(addCustomPreset(presets, 'p3', web, memoryStorage()).error, null, 'replacing is still allowed when full');
});

test('stored presets are sanitised on load (junk, duplicates, bad settings)', () => {
  const storage = memoryStorage({
    'pexuno-presets': JSON.stringify([
      { name: 'ok', settings: { format: 'png' } },
      { name: 'OK', settings: {} },
      { name: '', settings: {} },
      { settings: {} },
      null,
      { name: 'bad', settings: { format: 'gif', compress: 7 } },
    ]),
  });
  const loaded = loadCustomPresets(storage);
  assert.deepEqual(loaded.map((p) => p.label), ['ok', 'bad']);
  assert.equal(loaded[1].settings.format, 'webp');
  assert.deepEqual(loadCustomPresets(memoryStorage({ 'pexuno-presets': '"x"' })), []);
  assert.deepEqual(loadCustomPresets(brokenStorage), []);
});
