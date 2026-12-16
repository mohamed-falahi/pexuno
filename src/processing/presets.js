import { PATTERN_STORAGE_KEY, MAX_CUSTOM_PRESETS, MAX_PRESET_NAME_LENGTH, PRESETS_STORAGE_KEY, SETTINGS_STORAGE_KEY } from '../constants/config.js';
import { sanitizeSettings } from './sanitizeSettings.js';
import { DEFAULT_SETTINGS } from './settings.js';

const make = (id, label, description, patch) => ({
  id,
  label,
  description,
  builtIn: true,
  settings: sanitizeSettings({
    ...DEFAULT_SETTINGS,
    ...patch,
    compress: { ...DEFAULT_SETTINGS.compress, ...patch.compress },
    resize: { ...DEFAULT_SETTINGS.resize, ...patch.resize },
  }),
});

export const BUILT_IN_PRESETS = Object.freeze([
  make('web', 'Web', 'WebP, quality 80, up to 1600 px wide', {
    format: 'webp',
    resize: { mode: 'dimensions', width: '1600', height: '', fit: 'fit' },
  }),
  make('email', 'Email', 'JPEG under 1 MB, up to 1600 px wide', {
    format: 'jpeg',
    compress: { mode: 'target', targetValue: '1', targetUnit: 'MB' },
    resize: { mode: 'dimensions', width: '1600', height: '', fit: 'fit' },
  }),
  make('social', 'Social', 'JPEG, quality 85, 1080 px wide', {
    format: 'jpeg',
    compress: { quality: 85 },
    resize: { mode: 'dimensions', width: '1080', height: '', fit: 'fit' },
  }),
  make('thumbnail', 'Thumbnail', 'WebP, quality 75, up to 400 px wide', {
    format: 'webp',
    compress: { quality: 75 },
    resize: { mode: 'dimensions', width: '400', height: '', fit: 'fit' },
  }),
  make('lossless', 'Lossless', 'PNG at the original size', { format: 'png' }),
]);

/* ------------------------------------------------------------- storage */

/** localStorage can be missing, full or blocked; none of that may break the app. */
const defaultStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
};

function readJson(storage, key) {
  try {
    const text = storage?.getItem(key);
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export const loadSettings = (storage = defaultStorage()) => {
  const raw = readJson(storage, SETTINGS_STORAGE_KEY);
  return raw ? sanitizeSettings(raw) : DEFAULT_SETTINGS;
};

export const saveSettings = (settings, storage = defaultStorage()) =>
  writeJson(storage, SETTINGS_STORAGE_KEY, settings);

export const cleanPresetName = (name) =>
  String(name ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_PRESET_NAME_LENGTH)
    .trim();

export function loadCustomPresets(storage = defaultStorage()) {
  const raw = readJson(storage, PRESETS_STORAGE_KEY);
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const presets = [];
  for (const entry of raw) {
    const name = cleanPresetName(entry?.name);
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    presets.push({
      id: `custom:${name.toLowerCase()}`,
      label: name,
      description: null,
      builtIn: false,
      settings: sanitizeSettings(entry.settings),
    });
    if (presets.length >= MAX_CUSTOM_PRESETS) break;
  }
  return presets;
}

const persistPresets = (presets, storage) =>
  writeJson(
    storage,
    PRESETS_STORAGE_KEY,
    presets.map((preset) => ({ name: preset.label, settings: preset.settings })),
  );

/**
 * Adds a preset, or replaces the one with the same name (ignoring case).
 * Returns { presets, error } — `error` is set (and nothing changes) for an empty
 * name, a name taken by a built-in, or a full list.
 */
export function addCustomPreset(presets, name, settings, storage = defaultStorage()) {
  const label = cleanPresetName(name);
  if (!label) return { presets, error: 'Give the preset a name.' };
  if (BUILT_IN_PRESETS.some((preset) => preset.label.toLowerCase() === label.toLowerCase())) {
    return { presets, error: `“${label}” is a built-in preset. Choose another name.` };
  }
  const id = `custom:${label.toLowerCase()}`;
  const entry = { id, label, description: null, builtIn: false, settings: sanitizeSettings(settings) };
  const exists = presets.some((preset) => preset.id === id);
  if (!exists && presets.length >= MAX_CUSTOM_PRESETS) {
    return { presets, error: `You can keep up to ${MAX_CUSTOM_PRESETS} presets. Delete one first.` };
  }
  const next = exists ? presets.map((preset) => (preset.id === id ? entry : preset)) : [...presets, entry];
  persistPresets(next, storage);
  return { presets: next, error: null, id };
}

export function removeCustomPreset(presets, id, storage = defaultStorage()) {
  const next = presets.filter((preset) => preset.id !== id);
  persistPresets(next, storage);
  return next;
}

export function loadPattern(storage = defaultStorage()) {
  try {
    const text = storage?.getItem(PATTERN_STORAGE_KEY);
    // eslint-disable-next-line no-control-regex
    return typeof text === 'string' ? text.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 120) : '';
  } catch {
    return '';
  }
}

export function savePattern(pattern, storage = defaultStorage()) {
  try {
    storage?.setItem(PATTERN_STORAGE_KEY, pattern);
    return true;
  } catch {
    return false;
  }
}
