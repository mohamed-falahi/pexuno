import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyPattern, isRepetitive, unknownTokens } from '../src/batch/namePattern.js';
import { resolveFileName } from '../src/batch/resolveName.js';
import { batchSettingsReducer, initialBatchSettings } from '../src/batch/settingsState.js';
import { buildJob } from '../src/batch/jobs.js';
import { loadPattern, savePattern } from '../src/processing/presets.js';
import { DEFAULT_SETTINGS } from '../src/processing/settings.js';
import { imagesFromClipboard, isTextTarget, pasteStamp } from '../src/utils/clipboardImages.js';

const now = new Date(2026, 11, 16, 1, 2, 3);
const ctx = { baseName: 'holiday', index: 7, extension: 'webp', now };

test('pattern tokens', () => {
  assert.equal(applyPattern('{name}-web', ctx), 'holiday-web');
  assert.equal(applyPattern('{n}', ctx), '7');
  assert.equal(applyPattern('img-{n:3}', ctx), 'img-007');
  assert.equal(applyPattern('{N:2}', ctx), '07');
  assert.equal(applyPattern('{date}_{name}.{format}', ctx), '2026-12-16_holiday.webp');
  assert.equal(applyPattern('plain', ctx), 'plain');
  assert.equal(applyPattern('{title}-{name}', ctx), '{title}-holiday');
  assert.equal(applyPattern('{n:3}{n:3}', ctx), '007007');
  assert.equal(applyPattern('', ctx), '');
  assert.equal(applyPattern(null, ctx), '');
});

test('unknown tokens and repetitive patterns are detected', () => {
  assert.deepEqual(unknownTokens('{name}-{title}-{Title}-{x}-{x}'), ['{title}', '{Title}', '{x}']);
  assert.deepEqual(unknownTokens('{name}{n:2}{date}{format}'), []);
  assert.equal(isRepetitive('photo'), true);
  assert.equal(isRepetitive('photo-{date}'), true);
  assert.equal(isRepetitive('photo-{n}'), false);
  assert.equal(isRepetitive('{name}'), false);
});

const image = (name) => ({ id: name, name, width: 100, height: 100, file: {} });

test('typed name beats pattern, pattern beats default', () => {
  const base = { image: image('a.JPG'), index: 0, formatId: 'webp', now };
  assert.equal(resolveFileName({ ...base, typedName: 'mine', pattern: '{name}-x' }), 'mine');
  assert.equal(resolveFileName({ ...base, typedName: '', pattern: '{name}-x' }), 'a-x');
  assert.equal(resolveFileName({ ...base, typedName: '', pattern: '   ' }), '');
  assert.equal(resolveFileName({ ...base, typedName: '', pattern: '' }), '');
  assert.equal(resolveFileName({ ...base, index: 11, typedName: '', pattern: '{n:3}.{format}' }), '012.webp');
});

test('a pattern flows into the job output name, cleaned and with the right extension', () => {
  const settings = { ...DEFAULT_SETTINGS, format: 'jpeg' };
  const job = (pattern, name = 'trip.png') =>
    buildJob({ image: image(name), settings, fileName: resolveFileName({ image: image(name), index: 1, formatId: 'jpeg', pattern, typedName: '', now }) });
  assert.equal(job('{name}-{n:2}').outputName, 'trip-02.jpg');
  assert.equal(job('{name}.{format}').outputName, 'trip.jpg', 'a typed extension is not doubled');
  assert.equal(job('a/b:c*{name}').outputName, 'abctrip.jpg', 'unsafe characters are removed');
  assert.equal(job('???').outputName, 'trip-optimized.jpg', 'nothing usable left -> default');
  assert.notEqual(job('{n}').settingsKey, job('{n:2}').settingsKey, 'a different name counts as a change');
});

test('pattern state and storage', () => {
  let state = batchSettingsReducer(initialBatchSettings, { type: 'pattern', value: '{name}-web' });
  assert.equal(state.pattern, '{name}-web');
  assert.equal(batchSettingsReducer(state, { type: 'pattern', value: '{name}-web' }), state);
  assert.equal(batchSettingsReducer(state, { type: 'pattern', value: 'x'.repeat(500) }).pattern.length, 120);
  assert.equal(batchSettingsReducer(state, { type: 'prune', ids: new Set() }).pattern, '{name}-web', 'pruning keeps it');

  const data = {};
  const storage = { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = v; } };
  assert.equal(loadPattern(storage), '');
  savePattern('{n}-a', storage);
  assert.equal(loadPattern(storage), '{n}-a');
  data['pexuno-name-pattern'] = 'a\u0000b';
  assert.equal(loadPattern(storage), 'ab');
  assert.equal(loadPattern({ getItem() { throw new Error('x'); } }), '');
});

/* ---------------------------------------------------------- clipboard */

const item = (kind, type, file) => ({ kind, type, getAsFile: () => file });
const png = () => new File([new Uint8Array([1, 2, 3])], 'image.png', { type: 'image/png', lastModified: 1 });

test('clipboard images are renamed uniquely and keep their type', () => {
  const [a] = imagesFromClipboard({ items: [item('file', 'image/png', png())] }, now);
  assert.equal(a.name, 'pasted-image-20261216-010203.png');
  assert.equal(a.type, 'image/png');
  assert.equal(a.size, 3);

  const several = imagesFromClipboard({ items: [item('file', 'image/jpeg', new File([1], 'x', { type: 'image/jpeg' })), item('file', 'image/webp', new File([1], 'y', { type: 'image/webp' }))] }, now);
  assert.deepEqual(several.map((f) => f.name), ['pasted-image-20261216-010203-1.jpg', 'pasted-image-20261216-010203-2.webp']);
  assert.notEqual(several[0].lastModified, several[1].lastModified);
});

test('clipboard: text, non-images and empty pastes yield nothing', () => {
  assert.deepEqual(imagesFromClipboard({ items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }] }), []);
  assert.deepEqual(imagesFromClipboard({ items: [item('file', 'application/pdf', new File([1], 'a.pdf'))] }), []);
  assert.deepEqual(imagesFromClipboard(null), []);
  assert.deepEqual(imagesFromClipboard({}), []);
  assert.deepEqual(imagesFromClipboard({ items: [item('file', 'image/png', null)] }), []);
});

test('clipboard: falls back to files when items are missing', () => {
  const files = imagesFromClipboard({ files: [png(), new File([1], 'n.txt', { type: 'text/plain' })] }, now);
  assert.equal(files.length, 1);
});

test('paste into text fields is left alone', () => {
  assert.equal(isTextTarget({ tagName: 'INPUT', type: 'text' }), true);
  assert.equal(isTextTarget({ tagName: 'INPUT' }), true);
  assert.equal(isTextTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(isTextTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTextTarget({ tagName: 'INPUT', type: 'checkbox' }), false);
  assert.equal(isTextTarget({ tagName: 'BUTTON' }), false);
  assert.equal(isTextTarget({ tagName: 'BODY' }), false);
  assert.equal(isTextTarget(null), false);
  assert.equal(pasteStamp(new Date(2026, 0, 5, 9, 8, 7)), '20260105-090807');
});
