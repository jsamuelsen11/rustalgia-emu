/** Checks on the built site in dist/, read as the static HTML a browser receives, with scripts not run. */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load } from 'cheerio';
import { describe, expect, it } from 'vitest';
import { DOCS_URL } from '../src/lib/docs-source';
import { BASE } from '../src/lib/doc-links';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const DOCS = fileURLToPath(DOCS_URL);

function page(route: string) {
  return load(readFileSync(join(DIST, route, 'index.html'), 'utf8'));
}

function folderStartingWith(parent: string, prefix: string): string {
  const found = readdirSync(join(DIST, parent)).find((name) => name.startsWith(prefix));
  if (found === undefined) {
    throw new Error(`No page under ${parent} starts with ${prefix}`);
  }
  return found;
}

const ADR_9 = `adr/${folderStartingWith('adr', '0009-')}`;
const ADR_9_SOURCE = `${DOCS}${ADR_9.replace(/\/$/, '')}.md`;
const DESIGN = 'designs/2026-12-23-docs-site-design';

describe('ADR 0009', () => {
  const $ = page(ADR_9);

  it('shows its status in a badge that reads approved', () => {
    expect($('.meta .badge').text()).toBe('approved');
  });

  it('shows a date and a link to the file on GitHub', () => {
    expect($('.meta time').attr('datetime')).toBe('2026-12-16');
    const source = $('.meta a').attr('href');
    expect(source).toMatch(/^https:\/\/github\.com\/jsamuelsen11\/rustalgia-emu\/blob\/main\/docs\/adr\/0009-.*\.md$/);
  });

  it('lists the decisions in the sidebar, with ADR 0010 and no research note', () => {
    const links = $('.sidebar a')
      .map((_, link) => $(link).attr('href'))
      .get();
    expect(links.some((href) => href.startsWith(`${BASE}/adr/0010-`))).toBe(true);
    expect(links.some((href) => href.startsWith(`${BASE}/research/`))).toBe(false);
    expect($('.sidebar a[aria-current="page"]').attr('href')).toBe(`${BASE}/${ADR_9}/`);
  });

  it('has an outline whose links are the ids of its level-two and level-three headings', () => {
    const outline = $('.outline a')
      .map((_, link) => $(link).attr('href')?.slice(1))
      .get();
    const headings = $('.prose h2, .prose h3')
      .map((_, heading) => $(heading).attr('id'))
      .get();
    expect(headings.length).toBeGreaterThan(3);
    expect(outline).toEqual(headings);
  });

  it('sets no colour mode without scripts, so the light scheme applies', () => {
    expect($('html').attr('data-theme')).toBeUndefined();
  });

  it('has six top-bar entries that are plain links', () => {
    const entries = $('.sections > li > a');
    expect(entries.map((_, link) => $(link).text()).get()).toEqual([
      'Overview',
      'Requirements',
      'Architecture',
      'Research',
      'Project',
      'Glossary',
    ]);
    for (const link of entries.get()) {
      expect($(link).attr('href')).toMatch(new RegExp(`^${BASE}/[a-z/-]+/$`));
    }
    expect($('.sections > li > a[aria-current]').text()).toBe('Architecture');
  });

  it('keeps every dropdown item a plain link', () => {
    expect($('.menu a').length).toBeGreaterThan(10);
    for (const link of $('.menu a').get()) {
      expect($(link).attr('href')).toMatch(new RegExp(`^${BASE}/`));
    }
  });

  it('has its Mermaid sources as text', () => {
    const fences = readFileSync(ADR_9_SOURCE, 'utf8').match(/^```mermaid$/gm) ?? [];
    const blocks = $('pre.mermaid');
    expect(fences.length).toBeGreaterThan(0);
    expect(blocks).toHaveLength(fences.length);
    for (const block of blocks.get()) {
      expect($(block).text()).toMatch(/^\s*(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram)/);
    }
  });

  it('has breadcrumbs from Architecture through Decisions to the page, and its neighbours', () => {
    expect(
      $('.breadcrumbs li')
        .map((_, item) => $(item).text().trim())
        .get()
        .slice(0, 2),
    ).toEqual(['Architecture', 'Decisions']);
    expect($('.prev-next a[rel="prev"]').attr('href')).toContain(`${BASE}/adr/0008-`);
    expect($('.prev-next a[rel="next"]').attr('href')).toContain(`${BASE}/adr/0010-`);
  });
});

describe('the design of the site', () => {
  const $ = page(DESIGN);

  it('takes its title from its first heading', () => {
    const heading = $('.prose h1').first().text();
    expect(heading).toBe('A documentation site on GitHub Pages');
    expect($('title').text()).toBe(`${heading} | Rustalgia`);
  });

  it('shows no status badge', () => {
    expect($('.badge')).toHaveLength(0);
  });
});
