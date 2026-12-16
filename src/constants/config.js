/** Maximum number of images held in the workspace at once. */
export const MAX_IMAGES = 100;

/** Per-file size ceiling. Keeps a single huge file from freezing the tab. */
export const MAX_FILE_SIZE = 100 * 1024 * 1024;
export const MAX_FILE_SIZE_LABEL = '100 MB';

/** How many files are validated and decoded in parallel. */
export const PROCESS_CONCURRENCY = 4;

/** A file that hasn't loaded after this long is treated as unreadable. */
export const DECODE_TIMEOUT_MS = 20_000;

export const NOTICE_AUTO_DISMISS_MS = 8_000;
export const MAX_VISIBLE_NOTICES = 3;
export const MAX_NOTICE_ITEMS = 5;

/** Placeholder cards shown while files are being read. */
export const MAX_SKELETONS = 8;

/** Keep in sync with the inline script in index.html. */
export const THEME_STORAGE_KEY = 'pexuno-theme';

export const BROWSE_BUTTON_ID = 'pexuno-browse';

/* ---------- Phase 3: processing engine ---------- */

/** Larger sources are refused up front: decoding one needs ~4 bytes per pixel. */
export const MAX_SOURCE_PIXELS = 160_000_000;

/** Idle batch workers are shut down after this long, returning their memory. */
export const WORKER_IDLE_MS = 20_000;

/** How long to wait for a worker to report what it can do before falling back. */
export const WORKER_PROBE_TIMEOUT_MS = 6_000;

/** Never run more than this many images at once, whatever the hardware. */
export const MAX_CONCURRENCY = 4;

/** Scheduling memory budget (a limit on estimated working memory, not a measurement). */
export const MIN_MEMORY_BUDGET = 256 * 1024 * 1024;
export const MAX_MEMORY_BUDGET = 1024 * 1024 * 1024;
export const MEMORY_BUDGET_PER_GB_RAM = 128 * 1024 * 1024;

/** A ZIP is assembled in memory, so very large ones are refused with advice. */
export const MAX_ZIP_BYTES = 1.5 * 1024 * 1024 * 1024;

/** Browser storage keys (settings and presets never leave the browser). */
export const SETTINGS_STORAGE_KEY = 'pexuno-settings';
export const PRESETS_STORAGE_KEY = 'pexuno-presets';
export const MAX_CUSTOM_PRESETS = 20;
export const MAX_PRESET_NAME_LENGTH = 40;
export const PATTERN_STORAGE_KEY = 'pexuno-name-pattern';
