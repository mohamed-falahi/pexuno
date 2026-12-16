import { ShieldCheck } from 'lucide-react';

function describe(info) {
  const parts = [];
  if (info.location) parts.push('location (GPS)');
  if (info.camera) parts.push('camera and date details');
  if (info.other) parts.push('author or editing information');
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/**
 * Every image Pexuno exports is re-encoded from pixels, so no embedded metadata
 * is copied across. This says so, and names what the original contained.
 */
export function MetadataNote({ info }) {
  return (
    <p className="metadata" data-testid="metadata-note" data-found={info?.any ? 'true' : 'false'}>
      <ShieldCheck size={15} aria-hidden="true" />
      <span>
        {info?.any ? (
          <>
            <strong>Private by default.</strong> This file contains {describe(info)}. The exported image has none of it.
          </>
        ) : (
          <>Exported images never include metadata such as location or camera details.</>
        )}
      </span>
    </p>
  );
}
