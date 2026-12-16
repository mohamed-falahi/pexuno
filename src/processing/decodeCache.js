/**
 * Keeps ONE decoded image alive, so dragging a slider doesn't decode the same
 * photo again for every adjustment. Holding more than one would multiply
 * memory use, so opening a different image evicts the previous one.
 *
 * Entries are reference-counted: if an old job is still drawing from a
 * bitmap when the user switches images, the bitmap is closed only after that
 * job lets go of it.
 *
 *   const lease = await cache.acquire(key, () => decodeFile(file));
 *   try { use(lease.source) } finally { lease.release() }
 */
export class DecodeCache {
  #entry = null;

  /** Decoded size of the cached image in bytes (0 if none or still loading). */
  get bytes() {
    const source = this.#entry?.source;
    return source ? source.width * source.height * 4 : 0;
  }

  get key() {
    return this.#entry?.key ?? null;
  }

  async acquire(key, load) {
    let entry = this.#entry;

    if (!entry || entry.key !== key) {
      this.#evict();
      entry = { key, refs: 0, evicted: false, source: null, promise: null };
      entry.promise = Promise.resolve()
        .then(load)
        .then((source) => {
          entry.source = source;
          if (entry.evicted && entry.refs === 0) source.close();
          return source;
        });
      // A failed decode must not stay cached, or retries would fail instantly.
      entry.promise.catch(() => {
        if (this.#entry === entry) this.#entry = null;
      });
      this.#entry = entry;
    }

    entry.refs += 1;
    let source;
    try {
      source = await entry.promise;
    } catch (error) {
      entry.refs -= 1;
      throw error;
    }

    let released = false;
    return {
      source,
      release: () => {
        if (released) return;
        released = true;
        entry.refs -= 1;
        if (entry.evicted && entry.refs === 0) entry.source?.close();
      },
    };
  }

  /** Drops the cached image (now if nobody is using it, otherwise once they finish). */
  release(key) {
    if (this.#entry && (key === undefined || this.#entry.key === key)) this.#evict();
  }

  clear() {
    this.#evict();
  }

  #evict() {
    const entry = this.#entry;
    if (!entry) return;
    this.#entry = null;
    entry.evicted = true;
    if (entry.refs === 0 && entry.source) entry.source.close();
  }
}
