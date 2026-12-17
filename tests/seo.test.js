import test from 'node:test';
import assert from 'node:assert/strict';
import { PAGES } from '../seo/pages.mjs';
import { pagePath, renderLlms, renderPage, renderRobots, renderSitemap } from '../seo/render.mjs';
import { readDeepLink } from '../src/utils/deepLink.js';

const SITE = 'https://pexuno.example';

test('every page has unique, sensibly sized metadata', () => {
  const titles = new Set();
  for (const page of PAGES) {
    assert.ok(page.title.length <= 66, `${page.slug} title is ${page.title.length} chars`);
    assert.ok(page.description.length >= 70 && page.description.length <= 165, `${page.slug} description is ${page.description.length} chars`);
    assert.ok(!titles.has(page.title), `duplicate title ${page.title}`);
    titles.add(page.title);
    assert.ok(page.steps.length >= 3 && page.faq.length >= 3 && page.why.length >= 3, page.slug);
  }
  assert.equal(new Set(PAGES.map((p) => p.slug)).size, PAGES.length);
});

test('related links point at real pages and never at itself', () => {
  const slugs = new Set(PAGES.map((p) => p.slug));
  for (const page of PAGES) {
    assert.ok(page.related.length >= 2, page.slug);
    for (const slug of page.related) {
      assert.ok(slugs.has(slug), `${page.slug} links to missing ${slug}`);
      assert.notEqual(slug, page.slug);
    }
  }
});

test('rendered pages are crawlable, valid and CSP-safe', () => {
  for (const page of PAGES) {
    const html = renderPage(page, SITE);
    assert.ok(html.includes(`<link rel="canonical" href="${SITE}${pagePath(page.slug)}" />`));
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
    assert.ok(!/<script(?![^>]*(?:\bsrc=|type="application\/ld\+json"))[^>]*>/i.test(html), 'inline script');
    assert.ok(!/<style[\s>]/i.test(html) && !/\sstyle=/i.test(html), 'inline style');
    assert.ok(!/(src|href)="https?:\/\//i.test(html.replace(/<link rel="canonical"[^>]*>/, '').replace(/<meta[^>]*>/g, '')), 'external resource');
    const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    assert.deepEqual(blocks.map((b) => b['@type']), ['WebApplication', 'FAQPage', 'BreadcrumbList']);
    assert.equal(blocks[1].mainEntity.length, page.faq.length);
  }
});

test('without a site URL the pages carry no broken canonical', () => {
  assert.ok(!renderPage(PAGES[0], '').includes('rel="canonical"'));
});

test('call-to-action links are valid deep links', () => {
  for (const page of PAGES) {
    const href = renderPage(page, '').match(/class="cta" href="([^"]+)"/)[1].replaceAll('&amp;', '&');
    const link = readDeepLink(href.slice(href.indexOf('?')));
    assert.ok(link.tool, `${page.slug}: tool`);
    if (page.group === 'convert') assert.ok(link.format, `${page.slug}: format`);
  }
});

test('sitemap, robots and llms.txt list every page', () => {
  const sitemap = renderSitemap(SITE, new Date('2026-12-17T00:00:00Z'));
  assert.ok(sitemap.includes(`<loc>${SITE}/</loc>`));
  for (const page of PAGES) {
    assert.ok(sitemap.includes(`<loc>${SITE}${pagePath(page.slug)}</loc>`));
    assert.ok(renderLlms(SITE).includes(`${SITE}${pagePath(page.slug)}`));
  }
  assert.match(renderRobots(SITE), /Sitemap: https:\/\/pexuno\.example\/sitemap\.xml/);
});

test('deep links accept only known values', () => {
  assert.deepEqual(readDeepLink('?tool=resize&to=png'), { tool: 'resize', format: 'png' });
  assert.deepEqual(readDeepLink('?to=jpg'), { tool: undefined, format: 'jpeg' });
  assert.deepEqual(readDeepLink('?tool=<x>&to=gif'), { tool: undefined, format: undefined });
  assert.deepEqual(readDeepLink(''), { tool: undefined, format: undefined });
});
