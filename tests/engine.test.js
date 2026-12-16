import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findBestQuality } from '../src/processing/compress.js';
import {
  MAX_DIMENSION,
  computeGeometry,
  linkedHeight,
  linkedWidth,
} from '../src/processing/geometry.js';
import { toEngineSettings, DEFAULT_SETTINGS } from '../src/processing/settings.js';
import { buildOutputName, sanitizeFileName } from '../src/utils/fileNames.js';
import { targetToBytes } from '../src/utils/parseSize.js';
import { computeSavings, formatPercent } from '../src/utils/savings.js';

const dims = (g) => [g.outW, g.outH];
const base = { mode: 'dimensions', fit: 'fit', allowUpscale: false };

// ---------------------------------------------------------------- geometry

test('no resize keeps the original size', () => {
  const g = computeGeometry(1920, 1080, { mode: 'none' });
  assert.deepEqual(dims(g), [1920, 1080]);
  assert.equal(g.resized, false);
});

test('fit: width only keeps proportions', () => {
  assert.deepEqual(dims(computeGeometry(1920, 1080, { ...base, width: 800 })), [800, 450]);
});

test('fit: height only keeps proportions', () => {
  assert.deepEqual(dims(computeGeometry(1920, 1080, { ...base, height: 540 })), [960, 540]);
});

test('fit: sits inside a box with different proportions, never stretches', () => {
  const g = computeGeometry(1920, 1080, { ...base, width: 500, height: 500 });
  assert.deepEqual(dims(g), [500, 281]);
  assert.equal(g.sw, 1920);
});

test('fit: upscaling is blocked by default and noted', () => {
  const g = computeGeometry(800, 600, { ...base, width: 2000 });
  assert.deepEqual(dims(g), [800, 600]);
  assert.deepEqual(g.notes, ['upscale-limited']);
});

test('fit: upscaling works when allowed', () => {
  const g = computeGeometry(800, 600, { ...base, width: 1600, allowUpscale: true });
  assert.deepEqual(dims(g), [1600, 1200]);
  assert.deepEqual(g.notes, []);
});

test('fill: exact box, centred crop of the source, same scale on both axes', () => {
  const g = computeGeometry(1920, 1080, { ...base, fit: 'fill', width: 500, height: 500 });
  assert.deepEqual(dims(g), [500, 500]);
  // Source window must have the box's 1:1 proportions: 1080 × 1080, centred.
  assert.equal(g.sw, 1080);
  assert.equal(g.sh, 1080);
  assert.equal(g.sx, 420);
  assert.equal(g.sy, 0);
});

test('fill: shrinks the box instead of upscaling', () => {
  const g = computeGeometry(1000, 500, { ...base, fit: 'fill', width: 1200, height: 1200 });
  // cover scale would be 2.4 -> box shrinks to 500 × 500, taken 1:1 from the centre.
  assert.deepEqual(dims(g), [500, 500]);
  assert.equal(g.sw, 500);
  assert.equal(g.sh, 500);
  assert.deepEqual(g.notes, ['upscale-limited']);
});

test('fill with one dimension behaves like fit', () => {
  const g = computeGeometry(1920, 1080, { ...base, fit: 'fill', width: 960 });
  assert.deepEqual(dims(g), [960, 540]);
});

test('crop: exact window from the centre at original scale', () => {
  const g = computeGeometry(1920, 1080, { ...base, fit: 'crop', width: 500, height: 400 });
  assert.deepEqual(dims(g), [500, 400]);
  assert.equal(g.sx, 710);
  assert.equal(g.sy, 340);
  assert.equal(g.sw, 500);
  assert.equal(g.sh, 400);
});

test('crop: window is clamped to the image and noted', () => {
  const g = computeGeometry(800, 600, { ...base, fit: 'crop', width: 2000, height: 300 });
  assert.deepEqual(dims(g), [800, 300]);
  assert.deepEqual(g.notes, ['crop-limited']);
});

test('percent resizing', () => {
  assert.deepEqual(dims(computeGeometry(1920, 1080, { mode: 'percent', percent: 50 })), [960, 540]);
  assert.deepEqual(dims(computeGeometry(1001, 501, { mode: 'percent', percent: 25 })), [250, 125]);
});

test('percent above 100 needs upscaling enabled', () => {
  const blocked = computeGeometry(1000, 500, { mode: 'percent', percent: 200 });
  assert.deepEqual(dims(blocked), [1000, 500]);
  assert.deepEqual(blocked.notes, ['upscale-limited']);
  const allowed = computeGeometry(1000, 500, { mode: 'percent', percent: 200, allowUpscale: true });
  assert.deepEqual(dims(allowed), [2000, 1000]);
});

test('dimensions mode with empty fields is a no-op', () => {
  const g = computeGeometry(640, 480, { ...base, width: null, height: null });
  assert.equal(g.resized, false);
});

test('oversized output returns an error instead of throwing', () => {
  const g = computeGeometry(10000, 10000, { mode: 'percent', percent: 400, allowUpscale: true });
  assert.ok(g.error);
  assert.ok(g.outW > MAX_DIMENSION);
});

test('never produces a zero-sized image', () => {
  const g = computeGeometry(100, 4000, { ...base, width: 1 });
  assert.ok(g.outW >= 1 && g.outH >= 1);
});

test('linked dimensions keep the aspect ratio', () => {
  assert.equal(linkedHeight(800, 1920, 1080), 450);
  assert.equal(linkedWidth(540, 1920, 1080), 960);
});

// ---------------------------------------------------------------- compress

/** A fake encoder: size grows with quality, like a real lossy codec. */
const fakeEncoder = (sizeAt) => {
  const calls = [];
  return {
    calls,
    encode: async (quality) => {
      calls.push(quality);
      return { size: sizeAt(quality) };
    },
  };
};

test('target size: returns quality 100 when everything fits', async () => {
  const { encode, calls } = fakeEncoder((q) => q * 100);
  const result = await findBestQuality({ encode, targetBytes: 50_000 });
  assert.equal(result.quality, 100);
  assert.equal(result.met, true);
  assert.deepEqual(calls, [100]);
});

test('target size: finds the highest quality that fits', async () => {
  const { encode } = fakeEncoder((q) => q * 1000);
  for (const target of [1000, 1500, 37_000, 37_999, 38_000, 99_999]) {
    const result = await findBestQuality({ encode, targetBytes: target });
    const expected = Math.min(100, Math.floor(target / 1000));
    assert.equal(result.quality, expected, `target ${target}`);
    assert.ok(result.blob.size <= target);
    assert.equal(result.met, true);
  }
});

test('target size: uses few encodes', async () => {
  const { encode, calls } = fakeEncoder((q) => q * 1000);
  await findBestQuality({ encode, targetBytes: 63_500 });
  assert.ok(calls.length <= 9, `used ${calls.length} encodes`);
});

test('target size: reports when even the lowest quality is too big', async () => {
  const { encode } = fakeEncoder((q) => 5000 + q * 10);
  const result = await findBestQuality({ encode, targetBytes: 1000 });
  assert.equal(result.met, false);
  assert.equal(result.quality, 1);
  assert.equal(result.blob.size, 5010);
});

test('target size: stops when aborted', async () => {
  const controller = new AbortController();
  const { encode } = fakeEncoder((q) => q * 1000);
  controller.abort();
  await assert.rejects(
    findBestQuality({ encode, targetBytes: 20_000, signal: controller.signal }),
    { name: 'AbortError' },
  );
});

// ----------------------------------------------------------------- helpers

test('target size parsing', () => {
  assert.equal(targetToBytes('500', 'KB'), 512_000);
  assert.equal(targetToBytes('1.5', 'MB'), 1_572_864);
  assert.equal(targetToBytes('1,5', 'MB'), 1_572_864);
  assert.equal(targetToBytes('', 'KB'), null);
  assert.equal(targetToBytes('0', 'KB'), null);
  assert.equal(targetToBytes('abc', 'MB'), null);
});

test('savings are computed from real byte counts', () => {
  assert.deepEqual(computeSavings(1000, 250), { kind: 'saved', percent: 75, bytes: 750 });
  assert.equal(computeSavings(1000, 1500).kind, 'larger');
  assert.equal(computeSavings(1000, 1500).percent, 50);
  assert.equal(computeSavings(1000, 1000).kind, 'same');
  assert.equal(computeSavings(0, 10), null);
  assert.equal(formatPercent(48.234), '48.2%');
  assert.equal(formatPercent(0.04), '<0.1%');
});

test('file names are sanitised and carry the right extension', () => {
  assert.equal(sanitizeFileName('My Photo: test?'), 'My Photo test');
  assert.equal(sanitizeFileName('../../etc/passwd'), 'etcpasswd');
  assert.equal(sanitizeFileName('holiday.png'), 'holiday');
  assert.equal(sanitizeFileName('  ...  '), '');
  assert.equal(sanitizeFileName('CON'), 'CON_');
  assert.ok(sanitizeFileName('x'.repeat(500)).length <= 120);

  const name = (customName, formatId = 'webp') =>
    buildOutputName({ customName, originalName: 'mountain.jpg', formatId });
  assert.equal(name(''), 'mountain-optimized.webp');
  assert.equal(name('hero'), 'hero.webp');
  assert.equal(name('hero.png'), 'hero.webp');
  assert.equal(name('hero', 'jpeg'), 'hero.jpg');
  assert.equal(name('???'), 'mountain-optimized.webp');
});

test('engine settings convert text fields to numbers', () => {
  const settings = {
    ...DEFAULT_SETTINGS,
    compress: { ...DEFAULT_SETTINGS.compress, mode: 'target', targetValue: '2', targetUnit: 'MB' },
    resize: { ...DEFAULT_SETTINGS.resize, mode: 'dimensions', width: '800', height: '' },
  };
  const engine = toEngineSettings(settings);
  assert.equal(engine.targetBytes, 2 * 1024 * 1024);
  assert.equal(engine.resize.width, 800);
  assert.equal(engine.resize.height, null);
  assert.equal(toEngineSettings(DEFAULT_SETTINGS).targetBytes, null);
});
