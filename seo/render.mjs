import { HOME, PAGES, SITE_NAME } from './pages.mjs';

const esc = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON for a <script type="application/ld+json"> block (never closes the tag early). */
const jsonLd = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

export const pagePath = (slug) => `/tools/${slug}/`;

export function appLink({ tool, to }) {
  const params = new URLSearchParams({ tool });
  if (to) params.set('to', to);
  return `/?${params.toString()}`;
}

const bySlug = new Map(PAGES.map((page) => [page.slug, page]));

/** One landing page. `site` is the absolute site URL, or '' (links stay relative). */
export function renderPage(page, site = '') {
  const url = `${site}${pagePath(page.slug)}`;
  const related = page.related.map((slug) => bySlug.get(slug)).filter(Boolean);

  const structured = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${SITE_NAME}: ${page.label}`,
      url,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any (runs in a web browser)',
      description: page.description,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      browserRequirements: 'Requires JavaScript',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: page.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: { '@type': 'Answer', text: item.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: `${site}/` },
        { '@type': 'ListItem', position: 2, name: page.label, item: url },
      ],
    },
  ];

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${esc(page.title)}</title>
    <meta name="description" content="${esc(page.description)}" />
    <meta name="color-scheme" content="light dark" />
    <meta name="theme-color" content="#2f54eb" />
${site ? `    <link rel="canonical" href="${esc(url)}" />\n` : ''}    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png" />
    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
    <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="${SITE_NAME}" />
    <meta property="og:title" content="${esc(page.title)}" />
    <meta property="og:description" content="${esc(page.description)}" />
${site ? `    <meta property="og:url" content="${esc(url)}" />\n` : ''}    <meta property="og:image" content="${site}/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(page.title)}" />
    <meta name="twitter:description" content="${esc(page.description)}" />
    <meta name="twitter:image" content="${site}/og-image.png" />
    <link rel="stylesheet" href="/privacy.css" />
    <link rel="stylesheet" href="/tools.css" />
${structured.map((data) => `    <script type="application/ld+json">${jsonLd(data)}</script>`).join('\n')}
    <script src="/theme-init.js"></script>
  </head>
  <body>
    <main class="wrap">
      <a class="back" href="/">← ${SITE_NAME}</a>

      <h1>${esc(page.h1)}</h1>
      <p class="lead">${esc(page.intro)}</p>
      <p><a class="cta" href="${esc(appLink(page.app))}">${esc(page.cta)}</a></p>
      <p class="promise"><strong>Private by design.</strong> Your images are processed on your device and never uploaded. Free, no account.</p>

      <h2>How to do it</h2>
      <ol>
${page.steps.map((step) => `        <li>${esc(step)}</li>`).join('\n')}
      </ol>

      <h2>Why use ${SITE_NAME}</h2>
      <ul>
${page.why.map((item) => `        <li>${esc(item)}</li>`).join('\n')}
      </ul>

      <h2>Questions</h2>
${page.faq.map((item) => `      <h3>${esc(item.q)}</h3>\n      <p>${esc(item.a)}</p>`).join('\n')}

      <h2>More image tools</h2>
      <ul class="related">
${related.map((item) => `        <li><a href="${pagePath(item.slug)}">${esc(item.label)}</a></li>`).join('\n')}
      </ul>
      <p><a class="cta" href="${esc(appLink(page.app))}">${esc(page.cta)}</a></p>

      <p class="foot"><a href="/">${SITE_NAME}</a> · <a href="/privacy.html">Privacy</a></p>
    </main>
  </body>
</html>
`;
}

const dateOnly = (date) => date.toISOString().slice(0, 10);

export function renderSitemap(site, date = new Date()) {
  const urls = ['/', ...PAGES.map((page) => pagePath(page.slug))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((path) => `  <url><loc>${esc(site + path)}</loc><lastmod>${dateOnly(date)}</lastmod></url>`).join('\n')}
</urlset>
`;
}

export function renderRobots(site) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${site}/sitemap.xml\n`;
}

/** llms.txt: a plain-language summary and link list for AI assistants and crawlers. */
export function renderLlms(site) {
  const tools = PAGES.filter((page) => page.group === 'tool');
  const conversions = PAGES.filter((page) => page.group === 'convert');
  const line = (page) => `- [${page.label}](${site}${pagePath(page.slug)}): ${page.description}`;
  return `# ${SITE_NAME}

> ${HOME.description}

${SITE_NAME} is a free image tool that runs entirely in the browser. Images are processed on the user's device and are never uploaded; there is no account and no tracking. It supports batch processing, before/after comparison, presets and ZIP download, and works offline once loaded.

## Tools

- [${SITE_NAME} app](${site}/): the full app
${tools.map(line).join('\n')}

## Format conversion

${conversions.map(line).join('\n')}

## About

- [Privacy](${site}/privacy.html): exactly what the app stores and what it does not
`;
}

export const homeNoscript = () => `<noscript>
      <main class="seo-fallback">
        <h1>${esc(SITE_NAME)}: compress, resize and convert images privately</h1>
        <p>${esc(HOME.description)} ${SITE_NAME} needs JavaScript to run.</p>
        <ul>
${PAGES.map((page) => `          <li><a href="${pagePath(page.slug)}">${esc(page.label)}</a></li>`).join('\n')}
        </ul>
      </main>
    </noscript>`;
