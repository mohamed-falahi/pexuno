import {
  DECODE_TIMEOUT_MS,
  MAX_FILE_SIZE,
  MAX_FILE_SIZE_LABEL,
  PROCESS_CONCURRENCY,
} from '../constants/config';
import {
  IMAGE_FORMATS,
  KNOWN_UNSUPPORTED,
  formatList,
  isSupportedExtension,
} from '../constants/formats';
import { checkAvifSupport } from './avifSupport';
import { detectImageFormat } from './detectImageFormat';

const HEADER_BYTES = 64;

let idCounter = 0;
const createId = () => `img-${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

/** Identifies "the same file" without reading it. */
export const getFileKey = (file) => `${file.name}::${file.size}::${file.lastModified}`;

function getExtension(name) {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

async function readHeader(file) {
  const buffer = await file.slice(0, HEADER_BYTES).arrayBuffer();
  return new Uint8Array(buffer);
}

/** Loads the image just far enough to learn its real dimensions. */
function loadImageSize(url) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    const timer = setTimeout(() => reject(new Error('Timed out')), DECODE_TIMEOUT_MS);

    image.onload = () => {
      clearTimeout(timer);
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        resolve({ width: image.naturalWidth, height: image.naturalHeight });
      } else {
        reject(new Error('Image has no dimensions'));
      }
    };
    image.onerror = () => {
      clearTimeout(timer);
      reject(new Error('Image failed to load'));
    };
    image.src = url;
  });
}

function describeUnrecognised(file, avifSupported) {
  const extension = getExtension(file.name);
  const supported = formatList(avifSupported);

  if (isSupportedExtension(extension)) {
    return "It has an image extension, but the contents aren't a valid image. The file may be damaged.";
  }
  const label = KNOWN_UNSUPPORTED[extension];
  if (label) return `${label} files aren't supported. Use ${supported}.`;
  return `This isn't a supported image. Use ${supported}.`;
}

/** Validates and decodes one file. Never throws. */
async function processOne(file, avifPromise) {
  const key = getFileKey(file);
  const name = file.name || 'Untitled';
  const fail = (reason) => ({ ok: false, key, name, reason });

  try {
    if (file.size === 0) {
      return fail("It's empty, or it's a folder. Only image files can be added.");
    }
    if (file.size > MAX_FILE_SIZE) {
      return fail(`It's larger than ${MAX_FILE_SIZE_LABEL}.`);
    }

    let header;
    try {
      header = await readHeader(file);
    } catch {
      return fail("Couldn't read this file. It may be a folder, or it was moved or deleted.");
    }

    const avifSupported = await avifPromise;
    const detected = detectImageFormat(header);

    if (!detected) return fail(describeUnrecognised(file, avifSupported));
    if (!detected.supported) {
      return fail(`${detected.label} files aren't supported. Use ${formatList(avifSupported)}.`);
    }

    const format = IMAGE_FORMATS[detected.id];
    if (format.id === 'avif' && !avifSupported) {
      return fail("This browser can't decode AVIF images. Try a recent version of Chrome, Edge, Firefox or Safari.");
    }

    const previewUrl = URL.createObjectURL(file);
    let dimensions;
    try {
      dimensions = await loadImageSize(previewUrl);
    } catch {
      URL.revokeObjectURL(previewUrl);
      return fail("The image is damaged and couldn't be decoded.");
    }

    return {
      ok: true,
      image: {
        id: createId(),
        key,
        file,
        name,
        size: file.size,
        width: dimensions.width,
        height: dimensions.height,
        format,
        previewUrl,
      },
    };
  } catch {
    return fail('Something went wrong while reading this file.');
  }
}

/**
 * Validates files by content, decodes them a few at a time, and keeps input order.
 * Resolves to { accepted: Image[], rejected: { key, name, reason }[] }.
 */
export async function processFiles(files, { avifPromise = checkAvifSupport() } = {}) {
  const results = new Array(files.length);
  let cursor = 0;

  async function worker() {
    while (cursor < files.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await processOne(files[index], avifPromise);
    }
  }

  const workers = Math.min(PROCESS_CONCURRENCY, files.length);
  await Promise.all(Array.from({ length: workers }, worker));

  return {
    accepted: results.filter((result) => result.ok).map((result) => result.image),
    rejected: results.filter((result) => !result.ok),
  };
}
