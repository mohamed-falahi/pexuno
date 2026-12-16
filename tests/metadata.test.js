import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectMetadata } from '../src/utils/detectMetadata.js';

const bytes = (...parts) => {
  const flat = parts.flatMap((part) => (typeof part === 'string' ? [...part].map((c) => c.charCodeAt(0)) : part));
  return new Uint8Array(flat).buffer;
};
const u16 = (n) => [(n >> 8) & 255, n & 255];
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const le16 = (n) => [n & 255, (n >> 8) & 255];
const le32 = (n) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];

/** Minimal little-endian TIFF block; with `gps` it has a GPS pointer to a 2-entry GPS IFD. */
function tiff({ gps }) {
  const entries = gps ? [[0x8825, 4, 1, 26]] : [[0x010f, 2, 1, 0]]; // GPS pointer, or "Make"
  const ifd0 = [...le16(entries.length)];
  for (const [tag, type, count, value] of entries) ifd0.push(...le16(tag), ...le16(type), ...le32(count), ...le32(value));
  ifd0.push(...le32(0));
  const header = ['I', 'I', 42, 0, ...le32(8)].map((v) => (typeof v === 'string' ? v.charCodeAt(0) : v));
  const gpsIfd = gps ? [...le16(2), ...new Array(24).fill(0)] : [];
  return [...header.slice(0, 2), ...le16(42), ...le32(8), ...ifd0, ...gpsIfd];
}

const jpeg = (...segments) => bytes([0xff, 0xd8], ...segments, [0xff, 0xda, 0, 2]);
const app1Exif = (gps) => {
  const body = ['Exif\0\0'].map((s) => [...s].map((c) => c.charCodeAt(0))).flat().concat(tiff({ gps }));
  return [0xff, 0xe1, ...u16(body.length + 2), ...body];
};

test('JPEG without metadata', () => {
  assert.deepEqual(detectMetadata(jpeg(), 'jpeg'), { location: false, camera: false, other: false, any: false });
});

test('JPEG with camera EXIF but no GPS', () => {
  const info = detectMetadata(jpeg(app1Exif(false)), 'jpeg');
  assert.deepEqual([info.camera, info.location, info.any], [true, false, true]);
});

test('JPEG with GPS location', () => {
  const info = detectMetadata(jpeg(app1Exif(true)), 'jpeg');
  assert.deepEqual([info.camera, info.location], [true, true]);
});

test('JPEG with XMP or IPTC counts as other metadata', () => {
  const xmpBody = [...'http://ns.adobe.com/xap/1.0/\0x'].map((c) => c.charCodeAt(0));
  const xmp = [0xff, 0xe1, ...u16(xmpBody.length + 2), ...xmpBody];
  assert.equal(detectMetadata(jpeg(xmp), 'jpeg').other, true);
  const iptc = [0xff, 0xed, ...u16(6), 1, 2, 3, 4];
  assert.equal(detectMetadata(jpeg(iptc), 'jpeg').other, true);
});

const pngChunk = (type, data = []) => [...u32(data.length), ...[...type].map((c) => c.charCodeAt(0)), ...data, 0, 0, 0, 0];
const PNG_SIG = [137, 80, 78, 71, 13, 10, 26, 10];

test('PNG chunks', () => {
  const plain = bytes(PNG_SIG, pngChunk('IHDR', new Array(13).fill(0)), pngChunk('IDAT', [0]), pngChunk('IEND'));
  assert.equal(detectMetadata(plain, 'png').any, false);
  const text = bytes(PNG_SIG, pngChunk('IHDR', new Array(13).fill(0)), pngChunk('tEXt', [65, 0, 66]), pngChunk('IDAT', [0]));
  assert.equal(detectMetadata(text, 'png').other, true);
  const exif = bytes(PNG_SIG, pngChunk('IHDR', new Array(13).fill(0)), pngChunk('eXIf', tiff({ gps: true })), pngChunk('IDAT', [0]));
  const info = detectMetadata(exif, 'png');
  assert.deepEqual([info.camera, info.location], [true, true]);
});

const webpChunk = (type, data) => [...[...type].map((c) => c.charCodeAt(0)), ...le32(data.length), ...data, ...(data.length % 2 ? [0] : [])];

test('WebP chunks', () => {
  const riff = (...chunks) => bytes('RIFF', le32(4), 'WEBP', ...chunks);
  assert.equal(detectMetadata(riff(webpChunk('VP8 ', [0, 0])), 'webp').any, false);
  const info = detectMetadata(riff(webpChunk('EXIF', tiff({ gps: true }))), 'webp');
  assert.deepEqual([info.camera, info.location], [true, true]);
  assert.equal(detectMetadata(riff(webpChunk('XMP ', [1, 2, 3])), 'webp').other, true);
});

test('truncated, empty or unknown data never throws and reports nothing', () => {
  assert.equal(detectMetadata(new ArrayBuffer(0), 'jpeg').any, false);
  assert.equal(detectMetadata(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1, 2]), 'jpeg').any, false);
  assert.equal(detectMetadata(bytes(PNG_SIG, [0, 0, 0]), 'png').any, false);
  assert.equal(detectMetadata(bytes('hello'), 'avif').any, false);
});
