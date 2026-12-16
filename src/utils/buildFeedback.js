import { MAX_IMAGES, MAX_NOTICE_ITEMS } from '../constants/config';

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/**
 * Turns the outcome of adding files into on-screen notices plus a short
 * sentence for screen readers.
 */
export function buildFeedback({ added, rejected, duplicates, overLimit }) {
  const notices = [];
  const spoken = [];

  if (added > 0) spoken.push(`${plural(added, 'image')} added.`);

  if (rejected.length > 0) {
    notices.push({
      tone: 'error',
      title:
        rejected.length === 1
          ? "1 file couldn't be added"
          : `${rejected.length} files couldn't be added`,
      items: rejected
        .slice(0, MAX_NOTICE_ITEMS)
        .map(({ name, reason }) => ({ name, reason })),
      more: Math.max(0, rejected.length - MAX_NOTICE_ITEMS),
    });
    spoken.push(`${plural(rejected.length, 'file')} couldn't be added.`);
  }

  if (overLimit > 0) {
    notices.push({
      tone: 'error',
      title: 'Image limit reached',
      message: `Pexuno holds up to ${MAX_IMAGES} images at a time. ${plural(
        overLimit,
        'file was',
        'files were',
      )} not added.`,
    });
    spoken.push(`Limit of ${MAX_IMAGES} images reached.`);
  }

  if (duplicates.length > 0) {
    notices.push({
      tone: 'info',
      title:
        duplicates.length === 1
          ? `${duplicates[0]} is already added`
          : `${duplicates.length} files are already added`,
      message: 'Duplicates were skipped.',
      autoDismiss: true,
    });
    spoken.push(`${plural(duplicates.length, 'duplicate')} skipped.`);
  }

  return { notices, announcement: spoken.join(' ') };
}
