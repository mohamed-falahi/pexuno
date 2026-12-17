const TOOLS = new Set(['convert', 'compress', 'resize']);
const FORMATS = new Set(['webp', 'jpeg', 'png', 'avif']);

/**
 * Links from the landing pages look like /?tool=resize or /?tool=convert&to=png.
 * Returns only values that are valid; anything else is ignored.
 */
export function readDeepLink(search = typeof window === 'undefined' ? '' : window.location.search) {
  const params = new URLSearchParams(search);
  const tool = params.get('tool');
  const to = params.get('to') === 'jpg' ? 'jpeg' : params.get('to');
  return {
    tool: TOOLS.has(tool) ? tool : undefined,
    format: FORMATS.has(to) ? to : undefined,
  };
}
