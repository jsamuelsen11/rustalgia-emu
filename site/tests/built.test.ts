/** Checks on the built site in dist/, read as the static HTML a browser receives, with scripts not run. */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { load, type CheerioAPI } from 'cheerio';
import { hastToHtml, mdxToHast, type HastNode } from 'satteri';
import { globSync } from 'tinyglobby';
import { describe, expect, it } from 'vitest';
import { citedBy, linkedRoutes } from '../src/lib/backlinks';
import { docIdOf } from '../src/lib/doc-ids';
import { CONSOLES, NOT_CONSOLES, NOT_PLANNED, POSSIBLE_LATER, SCOPE_NOTE } from '../src/lib/consoles';
import { kindOf, type DocRecord } from '../src/lib/doc-records';
import { DOCS_URL, listDocuments } from '../src/lib/docs-source';
import { BASE } from '../src/lib/doc-links';
import { EVERYDAY_WORDS, GLOSSARY_ROUTE } from '../src/lib/glossary';
import { countsByKind, recentWindow, statusMeanings } from '../src/lib/landing';
import { routeFor } from '../src/lib/routes';
import { STATUSES } from '../src/lib/status';

const DIST = fileURLToPath(new URL('../dist/', import.meta.url));
const DOCS = fileURLToPath(DOCS_URL);

function page(route: string) {
  return load(readFileSync(join(DIST, route, 'index.html'), 'utf8'));
}

/**
 * The "Cited by" sections of a built page, parsed alone.
 * Parsing a whole page costs far more than finding the section in its text,
 * and a test that reads every page would otherwise grow past its time with the number of documents.
 */
function citedBySections(route: string): CheerioAPI {
  const html = readFileSync(join(DIST, route, 'index.html'), 'utf8');
  const sections = html.match(/<section\b[^>]*\bclass="[^"]*\bcited-by\b[^"]*"[^>]*>[\s\S]*?<\/section>/g) ?? [];
  return load(sections.join(''), null, false);
}

/**
 * The title of a built page, parsed alone.
 * A whole page takes longer to parse as the site's navigation grows, and a test that reads many pages
 * for their titles would otherwise grow past its time with the number of documents.
 */
function titleOf(route: string): string {
  const html = readFileSync(join(DIST, route, 'index.html'), 'utf8');
  const titles = html.match(/<title\b[^>]*>[\s\S]*?<\/title>/g) ?? [];
  expect(titles, route).toHaveLength(1);
  return load(titles.join(''), null, false)('title').text();
}

function source(route: string): string {
  return readFileSync(`${DOCS}${route}.mdx`, 'utf8');
}

/** What a pattern's first group finds in a document's source. */
function inSource(route: string, pattern: RegExp): string {
  const found = pattern.exec(source(route))?.[1];
  if (found === undefined) {
    throw new Error(`${route}.mdx has nothing that matches ${pattern.source}`);
  }
  return found;
}

function folderStartingWith(parent: string, prefix: string): string {
  const found = readdirSync(join(DIST, parent)).find((name) => name.startsWith(prefix));
  if (found === undefined) {
    throw new Error(`No page under ${parent} starts with ${prefix}`);
  }
  return found;
}

const ADR_6 = `adr/${folderStartingWith('adr', '0006-')}`;
const ADR_9 = `adr/${folderStartingWith('adr', '0009-')}`;
const DESIGN = 'designs/2026-12-23-docs-site-design';

describe('ADR 0009', () => {
  const $ = page(ADR_9);

  it('shows its status in a badge that reads approved', () => {
    expect($('.meta .badge').text()).toBe('approved');
  });

  it('shows a date and a link to the file on GitHub', () => {
    expect($('.meta time').attr('datetime')).toBe(inSource(ADR_9, /^date: (\S+)$/m));
    expect($('.meta a').attr('href')).toMatch(
      /^https:\/\/github\.com\/jsamuelsen11\/rustalgia-emu\/blob\/main\/docs\/adr\/0009-.*\.mdx$/,
    );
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

  it('puts the article in the main landmark, which the skip link before everything else points at', () => {
    expect($('main')).toHaveLength(1);
    expect($('main').attr('id')).toBe('content');
    expect($('main [data-pagefind-body]')).toHaveLength(1);
    const skip = $('body > :first-child');
    expect(skip.is('a.skip')).toBe(true);
    expect(skip.attr('href')).toBe('#content');
  });

  it('keeps a link out of the sidebar summaries, which hold only a caret and its label', () => {
    expect($('.sidebar summary a')).toHaveLength(0);
    expect($('.sidebar details > summary').length).toBeGreaterThan(0);
    for (const summary of $('.sidebar details > summary').get()) {
      expect($(summary).children('.visually-hidden')).toHaveLength(1);
    }
  });

  it('has its Mermaid sources as text', () => {
    const fences = source(ADR_9).match(/^```mermaid$/gm) ?? [];
    const blocks = $('pre.mermaid');
    expect(fences.length).toBeGreaterThan(0);
    expect(blocks).toHaveLength(fences.length);
    for (const block of blocks.get()) {
      expect($(block).text()).toMatch(/^\s*(flowchart|graph|sequenceDiagram|stateDiagram|classDiagram)/);
    }
  });

  it('marks the body for the search index and the navigation to be left out of it', () => {
    expect($('[data-pagefind-body]')).toHaveLength(1);
    expect($('[data-pagefind-body]').is('.prose')).toBe(true);
    expect($('[data-pagefind-body] [data-pagefind-ignore]')).toHaveLength(0);
    for (const selector of ['.topbar', '.side', '.toc', '.prev-next']) {
      expect($(selector).closest('[data-pagefind-ignore]'), selector).toHaveLength(1);
    }
    // The sidebar and the outline sit outside the body, so the body's text has none of their links.
    expect($('[data-pagefind-body] .sidebar, [data-pagefind-body] .outline')).toHaveLength(0);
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

describe('the menus of the top bar', () => {
  it('link, on every page, to every folder of the site', async () => {
    const routes = (await listDocuments()).map(routeFor);
    const folders = routes.filter((route) => routes.some((other) => other !== route && other.startsWith(route)));
    expect(folders).toContain('research/topics/systems/nintendo/');
    const pages = globSync('**/*.html', { cwd: DIST });
    expect(pages.length).toBeGreaterThan(routes.length);
    for (const file of pages) {
      const html = readFileSync(join(DIST, file), 'utf8');
      const bar = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
      const missing = folders.filter((route) => !bar.includes(`href="${BASE}/${route}"`));
      expect(missing, file).toEqual([]);
    }
  });

  it('are printed with the branch of the current page expanded, and its folder marked', () => {
    const $ = page('research/topics/systems/nintendo');
    for (const list of ['below-research-topics', 'below-research-topics-systems']) {
      expect($(`#${list}`).attr('hidden'), list).toBeUndefined();
      expect($(`[aria-controls="${list}"]`).attr('aria-expanded'), list).toBe('true');
    }
    expect($('#below-research-emulators').attr('hidden')).toBeDefined();
    const marked = $('.menu a[aria-current="page"]');
    expect(marked.map((_, link) => $(link).attr('href')).get()).toEqual([`${BASE}/research/topics/systems/nintendo/`]);
  });
});

describe('the design of the site', () => {
  const $ = page(DESIGN);

  it('takes its title from its first heading', () => {
    const heading = $('.prose h1').first().text();
    expect(heading).toBe(inSource(DESIGN, /^# (.+)$/m));
    expect($('title').text()).toBe(`${heading} | Rustalgia`);
  });

  it('shows no status badge', () => {
    expect($('.badge')).toHaveLength(0);
  });
});

describe('the research roadmap', () => {
  it('names every checkbox of its task lists by its state', () => {
    const boxes = page('roadmap/research')('.prose input[type="checkbox"]');
    const done = source('roadmap/research').match(/^\s*- \[x\] /gm) ?? [];
    expect(done.length).toBeGreaterThan(0);
    expect(boxes.filter('[checked][aria-label="Done"]')).toHaveLength(done.length);
    expect(boxes.filter(':not([checked])[aria-label="Not done"]')).toHaveLength(boxes.length - done.length);
  });
});

/** The words a reader sees in an element, with the end of a block or a cell also ending a word. */
function words($: CheerioAPI, selector: string): string[] {
  const part = $(selector).clone();
  part.find('h1, h2, h3, h4, h5, h6, p, li, th, td, pre, summary').append(' ');
  return part.text().split(/\s+/).filter(Boolean);
}

/** HTML tags in MDX, such as `<kbd>`, as ordinary elements; `hastToHtml` would drop them with the text in them. */
function withTags(node: HastNode): HastNode {
  if (!('children' in node)) {
    return node;
  }
  const children = node.children.map(withTags);
  return node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement'
    ? ({ type: 'element', tagName: node.name ?? 'span', properties: {}, children } as HastNode)
    : ({ ...node, children } as HastNode);
}

describe.each([
  { folder: 'requirements', name: 'All requirements' },
  { folder: 'adr', name: 'All decisions' },
  { folder: 'research', name: 'All research notes' },
  { folder: 'roadmap', name: 'All roadmaps' },
])('the index table of $folder/', async ({ folder, name }) => {
  const $ = page(folder);
  const documents = (await listDocuments()).filter(
    (path) => path.startsWith(`${folder}/`) && !path.endsWith('/index.mdx'),
  );

  it('has one row for each document, which links to it', () => {
    const links = $('[data-index] tbody tr')
      .map((_, row) => $(row).find('a').attr('href'))
      .get();
    expect(links.length).toBeGreaterThan(0);
    expect(links.toSorted()).toEqual(documents.map((path) => `${BASE}/${routeFor(path)}`).toSorted());
    expect($('[data-index] tbody tr[hidden]')).toHaveLength(0);
  });

  it('is a named region under the title, left out of the search index', () => {
    const region = $('.prose > h1[id] + [data-index]');
    expect(region).toHaveLength(1);
    expect(region.is('section[data-pagefind-ignore]')).toBe(true);
    expect(region.attr('aria-label')).toBe(name);
    expect(region.find('th').length).toBeGreaterThan(0);
    expect(region.find('th:not([scope="col"])')).toHaveLength(0);
  });

  it('keeps its filter hidden until scripts run', () => {
    expect($('[data-index-filter]')).toHaveLength(1);
    expect($('[data-index-filter]').is('[hidden]')).toBe(true);
    expect($('[data-index] :is(input, select, [role="status"])').not('[data-index-filter] *')).toHaveLength(0);
  });

  it('leaves the words of the guide as they are in its file', () => {
    const guide = page(folder);
    guide('[data-index]').remove();
    const tree = mdxToHast(source(`${folder}/index`), { features: { smartPunctuation: true } });
    const inFile = load(`<main>${hastToHtml(withTags(tree))}</main>`);
    expect(words(inFile, 'main').length).toBeGreaterThan(100);
    expect(words(guide, '.prose')).toEqual(words(inFile, 'main'));
  });
});

describe('a page without an index table', () => {
  it('has none: a guide of another folder, and a document', () => {
    for (const route of ['designs', 'research/topics', ADR_9]) {
      expect(page(route)('[data-index]'), route).toHaveLength(0);
      expect(page(route)('.prose > h1[id]'), route).toHaveLength(1);
    }
  });
});

/** A one-word field of a document's frontmatter, with or without quotes and a comment, as YAML allows. */
function field(frontmatter: string, name: string): string | undefined {
  return new RegExp(`^${name}:\\s*["']?([\\w-]+)["']?\\s*(?:#.*)?$`, 'm').exec(frontmatter)?.[1];
}

/** Every document, with its text read from its file, as the site's code reads it. */
async function records(): Promise<DocRecord[]> {
  return (await listDocuments()).map((docPath): DocRecord => {
    const id = docIdOf(docPath);
    const text = readFileSync(`${DOCS}${docPath}`, 'utf8');
    const [frontmatter = ''] = /^---\n[\s\S]*?\n---\n/.exec(text) ?? [];
    const status = STATUSES.find((word) => word === field(frontmatter, 'status'));
    const date = field(frontmatter, 'date');
    return {
      ...(id === undefined ? {} : { id }),
      ...(status === undefined ? {} : { status }),
      ...(date === undefined ? {} : { date }),
      route: routeFor(docPath),
      title: docPath,
      docPath,
      kind: kindOf(docPath),
      source: text.slice(frontmatter.length),
    };
  });
}

describe('the "Cited by" section', async () => {
  const all = await records();
  const map = citedBy(all);

  it('shows 10 entries of ADR 0006 and the rest in a details element, and lists no folder guide', () => {
    const $ = page(ADR_6);
    const section = $('main section.cited-by');
    expect(section).toHaveLength(1);
    const total = map.get(`${ADR_6}/`)?.length ?? 0;
    expect(total).toBeGreaterThan(10);
    expect(section.find('h2').text()).toBe(`Cited by ${String(total)}`);
    expect(section.find(':scope > ul > li')).toHaveLength(10);
    expect(section.find('details > ul > li')).toHaveLength(total - 10);
    expect(section.find('details > summary').text()).toBe(`Show ${String(total - 10)} more`);
    const listed = section
      .find('li a')
      .map((_, link) => $(link).attr('href'))
      .get();
    expect(listed).toHaveLength(total);
    const guides = all.filter((record) => record.kind === 'guide').map((record) => `${BASE}/${record.route}`);
    expect(listed.filter((href) => guides.includes(href))).toEqual([]);
  });

  it('lists on every page the documents whose sources link to it, and has no section where none do', () => {
    // Each source is parsed once, not once for each document it cites.
    // Every built page is read too, so the time grows with the number of documents;
    // only the section is parsed, which keeps that growth small.
    const links = new Map(all.map((record) => [record.route, linkedRoutes(record.source, record.docPath)]));
    for (const record of all) {
      const $page = citedBySections(record.route);
      const section = $page('section.cited-by');
      const expected = map.get(record.route) ?? [];
      expect(section, record.route).toHaveLength(expected.length === 0 ? 0 : 1);
      const listed = section
        .find('li a')
        .map((_, link) => $page(link).attr('href'))
        .get();
      expect(listed, record.route).toEqual(expected.map((citing) => `${BASE}/${citing.route}`));
      for (const citing of expected) {
        expect(links.get(citing.route), `${citing.docPath} to ${record.route}`).toContain(record.route);
      }
    }
  }, 60_000);

  it('keeps the section out of the search index and out of the outline', () => {
    const $page = page(ADR_6);
    expect($page('section.cited-by').closest('[data-pagefind-ignore]')).toHaveLength(1);
    expect($page('main [data-pagefind-body] .cited-by')).toHaveLength(0);
    expect($page('.outline a[href]').filter((_, link) => /cited/i.test($page(link).text()))).toHaveLength(0);
  });

  it('shows no section on a page that nothing cites', () => {
    const uncited = all.find((record) => !map.has(record.route));
    expect(uncited).toBeDefined();
    expect(page(uncited?.route ?? '')('.cited-by')).toHaveLength(0);
  });
});

describe('the landing page', async () => {
  const $ = page('');
  const all = await records();
  const texts = (selector: string): string[] =>
    $(selector)
      .map((_, element) => $(element).text().replace(/\s+/g, ' ').trim())
      .get();
  const text = (selector: string): string => texts(selector).join(' ');
  const hrefs = (selector: string): (string | undefined)[] =>
    $(selector)
      .map((_, link) => $(link).attr('href'))
      .get();

  it('has its seven parts in order', () => {
    const parts = $('main > *, main ~ *').not('script');
    expect(parts.map((_, part) => $(part).attr('data-part') ?? part.tagName).get()).toEqual([
      'hero',
      'path',
      'counts',
      'progress',
      'recent',
      'consoles',
      'possible-later',
      'not-planned',
      'footer',
    ]);
    expect(
      $('main h2, footer h2')
        .not('[data-part="path"] h2')
        .map((_, heading) => $(heading).text())
        .get(),
    ).toEqual([
      'The documents',
      'Progress',
      'Recently changed',
      'Consoles in scope',
      'Possible later',
      'Not planned for now',
      'What the status words mean',
    ]);
  });

  it('opens with the banner, named as in the README, in four widths, and two buttons', () => {
    const readme = readFileSync(`${DOCS}../README.md`, 'utf8');
    const banner = $('[data-part="hero"] img');
    expect(banner.attr('alt')).toBe(/!\[(.+)\]\(docs\/assets\/banner\.webp\)/.exec(readme)?.[1]);
    const files = (banner.attr('srcset') ?? '').split(', ').map((entry) => entry.split(' '));
    expect(files.map(([, width]) => width)).toEqual(['480w', '800w', '1200w', '1600w']);
    for (const [file = ''] of files) {
      expect(existsSync(join(DIST, file.replace(`${BASE}/`, ''))), file).toBe(true);
    }
    expect(hrefs('[data-part="hero"] a')).toEqual([`${BASE}/guide/`, '#consoles']);
    expect($('main #consoles')).toHaveLength(1);
  });

  it('says what the project is, that it is being planned, and what the buttons do', () => {
    expect(texts('[data-part="hero"] :is(h1, p:not(.buttons), .buttons a)')).toEqual([
      'Rustalgia',
      'Planning phase',
      'An open-source, multi-console emulator, written in Rust, that brings generations of gaming back to life.',
      'There is no emulator yet. This site holds the documents that plan it.',
      'Start here',
      'See the consoles',
    ]);
  });

  it("has the five cards of the learner's path, each of which links to its section", () => {
    const cards = $('[data-part="path"] li')
      .map((_, card) => [[$(card).find('h2').text().trim(), $(card).find('p').text(), $(card).find('a').attr('href')]])
      .get();
    expect(cards).toEqual([
      ['What it is', 'The project in plain words, and how its documents are laid out.', `${BASE}/guide/`],
      ['What it must do', 'The requirements, one to a page, by category.', `${BASE}/requirements/`],
      [
        'How it is built',
        'The modules, how they fit together, and the decisions behind them.',
        `${BASE}/architecture/`,
      ],
      ['Why', 'What we learned about consoles, emulators, techniques, and platforms.', `${BASE}/research/`],
      ['How the work is run', 'The roadmaps, designs, and plans.', `${BASE}/roadmap/`],
    ]);
  });

  it('counts the files of each kind, and leaves out no kind that has one', () => {
    const files = Map.groupBy(
      all.filter(({ kind }) => kind !== 'guide'),
      ({ docPath }) => docPath.split('/')[0] ?? '',
    );
    const shown = $('[data-part="counts"] li')
      .map((_, item) => {
        const folder = ($(item).find('a').attr('href') ?? '').replace(`${BASE}/`, '').split('/')[0] ?? '';
        return { folder, count: Number($(item).find('.count').text()) };
      })
      .get();
    const expected = [...files].map(([folder, { length }]) => ({ folder, count: length }));
    const byFolder = (a: { folder: string }, b: { folder: string }): number => a.folder.localeCompare(b.folder);
    expect(shown.toSorted(byFolder)).toEqual(expected.toSorted(byFolder));
    expect(hrefs('[data-part="counts"] a')).toEqual(countsByKind(all).map(({ href }) => `${BASE}/${href}`));
  });

  it("shows each roadmap's progress as the checkboxes of its page, less the items struck through", () => {
    const roadmaps = all.filter(({ kind }) => kind === 'roadmap');
    const expected = roadmaps.flatMap(({ route, status }) => {
      const $roadmap = page(route);
      const items = $roadmap('.prose li:has(> input[type="checkbox"], > p > input[type="checkbox"])').filter(
        (_, item) => !/^\s*<del>/.test(($roadmap(item).html() ?? '').replace(/^\s*(<p>)?\s*<input[^>]*>/, '')),
      );
      const done = items.filter(':has(> input[checked], > p > input[checked])').length;
      return items.length === 0 ? [] : [{ href: `${BASE}/${route}`, status, done, total: items.length }];
    });
    const shown = $('[data-part="progress"] li')
      .map((_, item) => {
        const bar = $(item).find('[role="img"]');
        const words = $(item).find('p').text();
        const [, done, total] = /^(\d+) of (\d+) done/.exec(words) ?? [];
        expect(bar.attr('aria-label')).toBe(`${$(item).find('a').text()}: ${words.replaceAll(' · ', ', ')}`);
        return {
          href: $(item).find('a').attr('href'),
          status: $(item).find('.badge').text(),
          done: Number(done),
          total: Number(total),
        };
      })
      .get();
    expect(shown.length).toBeGreaterThan(0);
    expect(shown).toEqual(expected);
  });

  it('lists, day by day, the documents of the last 90 days, each with the status and date of its file', () => {
    const shown = $('[data-part="recent"] li')
      .map((_, item) => ({
        href: $(item).find('a').attr('href'),
        status: $(item).find('.badge').text(),
        date: $(item).find('time').attr('datetime'),
        day: $(item).closest('details').attr('data-day'),
      }))
      .get();
    // The day of the build, in UTC.
    const expected = recentWindow(all, new Date().toISOString().slice(0, 10));
    expect(shown.length).toBeGreaterThanOrEqual(8);
    expect(shown).toEqual(
      expected.map(({ route, status, date }) => ({ href: `${BASE}/${route}`, status, date, day: date })),
    );
    const groups = $('[data-part="recent"] details');
    expect(groups.map((_, group) => $(group).attr('data-day')).get()).toEqual([...new Set(shown.map((s) => s.day))]);
    // Only the newest is open.
    expect(groups.map((_, group) => $(group).attr('open') !== undefined).get()).toEqual(
      groups.map((index) => index === 0).get(),
    );
  });

  it('has a tile for each console, under its maker, that links to the requirement with its name', () => {
    const expected = all.filter(
      ({ docPath, id = '', kind, status = '' }) =>
        docPath.includes('/consoles-and-models/') &&
        kind === 'requirement' &&
        !NOT_CONSOLES.includes(id) &&
        !['rejected', 'retired'].includes(status),
    );
    expect(hrefs('#consoles li a').toSorted()).toEqual(expected.map(({ route }) => `${BASE}/${route}`).toSorted());
    const names = CONSOLES.map(({ name }) => name).toSorted((a, b) => b.length - a.length);
    for (const link of $('#consoles li a').get()) {
      const name = $(link).text().trim();
      const title = titleOf(($(link).attr('href') ?? '').replace(`${BASE}/`, ''));
      // The longest name that fits, so that a tile for the Game Boy cannot lead to the Game Boy Color.
      expect(names.find((candidate) => title.includes(candidate))).toBe(name);
      const maker = $(link).closest('ul').prev('h3').text();
      expect(maker).toBe(CONSOLES.find((console) => console.name === name)?.maker);
    }
  });

  it.each([
    ['possible-later', POSSIBLE_LATER],
    ['not-planned', NOT_PLANNED],
  ])('links each system of %s to the research note that names it', (group, systems) => {
    const shown = $(`#${group} li a`)
      .map((_, link) => ({
        name: $(link).text().trim(),
        maker: $(link).closest('ul').prev('h3').text(),
        route: ($(link).attr('href') ?? '').replace(`${BASE}/`, ''),
      }))
      .get();
    expect(shown.map(({ name, maker }) => ({ name, maker }))).toEqual(
      systems.map(({ name, maker }) => ({ name, maker })),
    );
    for (const { name, route } of shown) {
      const document = all.find((record) => record.route === route);
      expect(document?.id, name).toBe(systems.find((system) => system.name === name)?.note);
      // The note on home computers writes it short.
      expect(document?.source, name).toContain(name === 'Commodore 64' ? 'C64' : name);
    }
  });

  it('says why a system is not in scope, and links to the note that weighs it', () => {
    const scope = all.find(({ id }) => id === SCOPE_NOTE)?.route ?? 'missing';
    expect(hrefs('#possible-later > p a')).toEqual([`${BASE}/research/topics/systems/`]);
    expect(hrefs('#not-planned > p a')).toEqual([`${BASE}/${scope}`]);
    expect(text('#possible-later > p')).toContain('none is promised');
    expect(text('#not-planned > p')).toContain('None is ruled out for good.');
  });

  it('ends with the meaning of each status, the licences, and the repository', () => {
    const guide = all.find(({ route }) => route === 'guide/')?.source ?? '';
    const meanings = $('footer dt')
      .map((_, term) => ({ status: $(term).text().trim(), meaning: $(term).next('dd').text() }))
      .get();
    expect(meanings).toEqual(statusMeanings(guide));
    expect(text('footer')).toContain('AI agents write the documents; the owner reviews and approves them.');
    expect(text('footer')).toContain(
      'The code is under GPL-3.0-or-later, and the documents are also under CC BY-SA 4.0.',
    );
    expect(hrefs('footer a')).toContain('https://github.com/jsamuelsen11/rustalgia-emu');
  });

  it('says, in the words of the README, that no console maker is affiliated with Rustalgia', () => {
    const statement = text('footer [data-part="no-affiliation"]');
    expect(statement).toMatch(/not affiliated with or endorsed by any console maker/);
    expect(statement).toMatch(/names of the consoles belong to their owners/);
    const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
    expect(readme).toContain(statement);
  });

  it('is complete without scripts: it hides only the list of windows, and has no other control that needs one', () => {
    expect($('main, footer').find('button, input, dialog, template')).toHaveLength(0);
    const hidden = $('main, footer').find('[hidden]');
    expect(hidden).toHaveLength(1);
    expect(hidden.is('[data-part="recent"] [data-recent-window]')).toBe(true);
    const selects = $('main, footer').find('select');
    expect(selects).toHaveLength(1);
    expect(selects.closest('[hidden]')).toHaveLength(1);
  });
});

describe('the look of every page', async () => {
  const pages = ['404.html', ...(await listDocuments()).map((path) => `${routeFor(path)}index.html`), 'index.html'];
  /** Whether an address on the site is that of a file in dist/. */
  const isFile = (address: string): boolean =>
    address.startsWith(`${BASE}/`) && existsSync(join(DIST, address.slice(BASE.length)));
  /**
   * What the tests below read of each page, taken from one parsed page at a time.
   * Every parsed page at once would not fit in memory.
   */
  const read = pages.map((path) => {
    const $ = load(readFileSync(join(DIST, path), 'utf8'));
    const faces =
      $('style')
        .text()
        .match(/@font-face\s*\{[^}]*\}/g) ?? [];
    const preloads = $('link[rel="preload"][as="font"]');
    const icon = $('link[rel="icon"]');
    return {
      path,
      faces,
      preloads: preloads.map((_, link) => $(link).attr('href') ?? 'none').get(),
      loaded: $('[src], [srcset], link:not([rel="canonical"])')
        .map((_, element) => [
          $(element).attr('src'),
          $(element).is('link') ? $(element).attr('href') : undefined,
          ...($(element).attr('srcset') ?? '').split(', ').map((entry) => entry.split(' ')[0]),
        ])
        .get()
        .filter((address): address is string => Boolean(address)),
      icon: { type: icon.attr('type'), href: icon.attr('href') },
      logo: { text: $('.topbar .logo').text().trim(), picture: $('.topbar .logo img[alt=""]').attr('src') },
      oldLicenceLinks: $('a[href$="font-licences.txt"]').length,
      codeStyles: $('pre.astro-code, pre.astro-code span[style]')
        .map((_, element) => $(element).attr('style'))
        .get(),
    };
  });

  it('declares every typeface, each for text upright and italic, from files of the site', () => {
    for (const { path, faces } of read) {
      const own = faces.filter((face) => face.includes('url('));
      expect(own.filter((face) => /font-family:\s*"?Jersey 25/.test(face)).length, path).toBeGreaterThan(0);
      for (const family of ['Source Sans 3', 'Source Serif 4', 'Atkinson Hyperlegible Next']) {
        const text = own.filter((face) => new RegExp(`font-family:\\s*"?${family}`).test(face));
        for (const style of ['normal', 'italic']) {
          expect(
            text.some((face) => new RegExp(`font-style:\\s*${style}`).test(face)),
            `${path}: ${family} ${style}`,
          ).toBe(true);
        }
      }
      const files = own.flatMap((face) => [...face.matchAll(/url\(["']?([^"')]+)/g)].map(([, file = '']) => file));
      expect(
        files.filter((file) => !isFile(file)),
        path,
      ).toEqual([]);
    }
  });

  it('declares only the Latin and Latin Extended files of the typefaces a reader can choose', () => {
    for (const { path, faces } of read) {
      for (const family of ['Source Serif 4', 'Atkinson Hyperlegible Next']) {
        const own = faces.filter((face) => face.includes('url(') && face.includes(family));
        expect(own.length, `${path}: ${family}`).toBe(4);
        expect(
          own.filter((face) => !/unicode-range:\s*U\+/i.test(face)),
          `${path}: ${family}`,
        ).toEqual([]);
      }
    }
  });

  it('preloads the upright text typeface and no other', () => {
    for (const { path, faces, preloads } of read) {
      expect(preloads, path).toHaveLength(1);
      const face = faces.find((rule) => rule.includes(preloads[0] ?? 'none'));
      expect(face, path).toMatch(/font-family:\s*"?Source Sans 3/);
      expect(face, path).toMatch(/font-style:\s*normal/);
    }
  });

  it('loads no picture, script, font, or stylesheet from another host', () => {
    for (const { path, loaded } of read) {
      expect(loaded.length, path).toBeGreaterThan(0);
      expect(
        loaded.filter((address) => !isFile(address)),
        path,
      ).toEqual([]);
    }
    for (const file of globSync('**/*.css', { cwd: DIST })) {
      const text = readFileSync(join(DIST, file), 'utf8');
      expect(text, file).not.toMatch(/@import|url\(\s*["']?(https?:)?\/\//);
    }
  });

  it('shows the crab beside the name, hidden from screen readers, and as the icon of the page', () => {
    for (const { path, icon, logo } of read) {
      expect(icon.type, path).toBe('image/svg+xml');
      expect(isFile(icon.href ?? ''), path).toBe(true);
      expect(logo.text, path).toBe('Rustalgia');
      expect(logo.picture, path).toBe(icon.href);
    }
  });

  it('publishes the notices of the packages the site depends on for its pages, linked from the footer', () => {
    const published = readFileSync(join(DIST, 'third-party-notices.txt'), 'utf8');
    const licenceOf = (file: string): string =>
      readFileSync(fileURLToPath(new URL(`../node_modules/${file}`, import.meta.url)), 'utf8').trim();
    // Each part's title and the licence file under it, in the order of the page: typefaces, then script packages.
    const typefaces = [
      ['Atkinson Hyperlegible Next', '@fontsource-variable/atkinson-hyperlegible-next/LICENSE'],
      ['Jersey 25', '@fontsource/jersey-25/LICENSE'],
      ['Source Sans 3', '@fontsource-variable/source-sans-3/LICENSE'],
      ['Source Serif 4', '@fontsource-variable/source-serif-4/LICENSE'],
    ] as const;
    const scripts = [
      ['astro-mermaid', 'astro-mermaid/LICENSE'],
      ['Mermaid', 'mermaid/LICENSE'],
      ['Pagefind', 'pagefind/LICENSE/LICENSE'],
      ['Panzoom', '@panzoom/panzoom/MIT-License.txt'],
      ['Pixelarticons', 'pixelarticons/LICENSE'],
      ['Rolldown', 'rolldown/LICENSE'],
      ['Vite', 'vite/LICENSE.md'],
    ] as const;
    const starts = new Map<string, number>();
    let before = -1;
    for (const [title, file] of [...typefaces, ...scripts]) {
      const at = published.indexOf(`${title}\n${'='.repeat(title.length)}\n\n${licenceOf(file)}\n`);
      expect(at, title).toBeGreaterThan(before);
      before = at;
      starts.set(title, at);
    }
    for (const [title, file] of typefaces) {
      expect(licenceOf(file), title).toContain('SIL Open Font License');
    }
    const mermaidPart = published.slice(starts.get('Mermaid'), starts.get('Pagefind'));
    expect(mermaidPart).toContain(licenceOf('mermaid/THIRD_PARTY_NOTICES'));

    expect(existsSync(join(DIST, 'font-licences.txt'))).toBe(false);
    for (const { path, oldLicenceLinks } of read) {
      expect(oldLicenceLinks, path).toBe(0);
    }
    const link = page('')('footer a').filter((_, element) => page('')(element).text() === 'Third-party notices');
    expect(link.attr('href')).toBe(`${BASE}/third-party-notices.txt`);
  });

  it('publishes a notice for every package that the packages in its scripts depend on', () => {
    const published = readFileSync(join(DIST, 'third-party-notices.txt'), 'utf8');
    expect(published).toMatch(/^This list is built from the packages installed when the site was built/);
    // Before the contents, it names what it is known to leave out.
    const [introduction = ''] = published.split('\nContents\n');
    const missing = introduction.slice(introduction.indexOf('\nKnown to be missing:\n')).replaceAll(/\s+/g, ' ');
    for (const words of [
      '@mermaid-js/parser: langium, chevrotain-allstar, vscode-jsonrpc, vscode-languageserver-protocol, ' +
        'vscode-languageserver-types, vscode-languageserver-textdocument, and vscode-uri. ' +
        'Those files hold lodash-es too, which is in this list only because another package depends on it.',
      'mermaid: fastdom and js-yaml.',
      'The Rust crates compiled into the WebAssembly of pagefind, which were not examined.',
    ]) {
      expect(missing).toContain(words);
    }
    const contents = /^Contents\n=+\n\n([\s\S]*?)\n\n/m.exec(published)?.[1]?.split('\n') ?? [];
    const listed = contents.map((line) => /^(\S+ \S+): (\S.*)$/.exec(line)?.[1] ?? line);
    expect(new Set(listed).size).toBe(listed.length);

    // Read here without the code of the page: a package's dependencies are beside its real folder, and theirs likewise.
    const installed = fileURLToPath(new URL('../node_modules/', import.meta.url));
    const read = (folder: string) =>
      JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as {
        name: string;
        version: string;
        dependencies?: Record<string, string>;
      };
    const folders = new Set(
      ['mermaid', '@panzoom/panzoom', 'pagefind'].map((name) => realpathSync(join(installed, name))),
    );
    for (const folder of folders) {
      const { name, version, dependencies = {} } = read(folder);
      expect(listed).toContain(`${name} ${version}`);
      const beside = folder.slice(0, -name.length);
      for (const dependency of Object.keys(dependencies)) {
        folders.add(realpathSync(join(beside, dependency)));
      }
    }
    expect(folders.size).toBeGreaterThan(100);

    // After the parts with titles of their own, each package has one part, with its licence.
    const others = listed.slice(listed.findIndex((label) => label.startsWith('vite ')) + 1);
    expect(others).toEqual([...others].sort());
    for (const label of others) {
      const licence = contents[listed.indexOf(label)]?.slice(label.length + 2) ?? '';
      expect(published.split(`\n${label}\n${'='.repeat(label.length)}\n\nLicence: ${licence}\n\n`)).toHaveLength(2);
    }
    // Only Mermaid depends on this one.
    const elk = others.findIndex((label) => label.startsWith('elkjs '));
    expect(elk).toBeGreaterThan(-1);
    const startOf = (label: string | undefined): number =>
      label === undefined ? published.length : published.indexOf(`\n${label}\n${'='.repeat(label.length)}\n`);
    const elkPart = published.slice(startOf(others[elk]), startOf(others[elk + 1]));
    expect(elkPart).toContain('Eclipse Public License');
  });

  // Other packages choose the copy of these three that ships. The page reads the site's own direct one, so the two
  // must be the same folder, or an upgrade of one of them would leave the page with another version's licence.
  it('reads each licence from the copy of the package whose files ship', () => {
    const installed = fileURLToPath(new URL('../node_modules/', import.meta.url));
    for (const [consumer, name] of [
      ['astro', 'vite'],
      ['astro', 'rolldown'],
      ['vite', 'rolldown'],
      ['astro-pagefind', 'pagefind'],
    ] as const) {
      // pnpm puts a package's dependencies beside the package's own real folder.
      const theirs = realpathSync(join(realpathSync(join(installed, consumer)), '..', name));
      expect(realpathSync(join(installed, name)), `${name}, as ${consumer} has it`).toBe(theirs);
    }
    // The icons ship from a package without a licence file, made from the one whose licence is read.
    const versionIn = (file: string, field: string): unknown =>
      (JSON.parse(readFileSync(join(installed, file), 'utf8')) as Record<string, unknown>)[field];
    const icons = versionIn('@iconify-json/pixelarticons/package.json', 'iconSetVersion');
    expect(icons).toBe(versionIn('pixelarticons/package.json', 'version'));
  });

  it("colours code with the site's own properties, so that it follows the mode", () => {
    const styles = read.flatMap(({ codeStyles }) => codeStyles);
    expect(styles.length).toBeGreaterThan(0);
    const colours = styles.flatMap((style) => [...style.matchAll(/color:\s*([^;]+)/g)].map(([, colour]) => colour));
    expect(colours.filter((colour) => !/^var\(--astro-code-[a-z-]+\)$/.test(colour ?? ''))).toEqual([]);
  });
});

describe('the page for a wrong address', () => {
  const $ = load(readFileSync(join(DIST, '404.html'), 'utf8'));

  it('says so, and leads to the landing page and to the guide', () => {
    expect($('main h1').text()).toBe('Page not found');
    expect($('main').text().replace(/\s+/g, ' ')).toContain('There is no page at this address. It may have moved.');
    const links = $('main a').map((_, link) => $(link).attr('href'));
    expect(links.get()).toEqual([`${BASE}/`, `${BASE}/guide/`]);
  });

  it('works at any depth: each address on it carries the prefix or names a host', () => {
    const addresses = $('[href], [src]').map((_, element) => $(element).attr('href') ?? $(element).attr('src'));
    expect(addresses.length).toBeGreaterThan(10);
    for (const address of addresses.get()) {
      expect(address === '#content' || /^(\/rustalgia-emu\/|https:\/\/)/.test(address), address).toBe(true);
    }
    expect($('style').text()).not.toMatch(/url\((?!["']?(\/rustalgia-emu\/|data:))/);
  });

  it('hides its search button until scripts run', () => {
    expect($('main button')).toHaveLength(1);
    expect($('main button').is('[data-search-open][hidden]')).toBe(true);
  });
});

describe('doc-ids.json', () => {
  const index = JSON.parse(readFileSync(join(DIST, 'doc-ids.json'), 'utf8')) as Record<
    string,
    { route: string; title: string }[]
  >;

  it('maps an ADR number, a requirement, and a research item to their documents', () => {
    expect(index['0009']?.map((doc) => doc.route)).toEqual([`${ADR_9}/`]);
    expect(index['req-0042']?.[0]?.route).toMatch(/^requirements\/.*\/req-0042-/);
    expect(index['r2-10']?.[0]?.route).toMatch(/^research\/topics\/.*\/r2-10-/);
  });

  it('keeps the requirement of the same number under its own key', () => {
    expect(index['req-0009']?.[0]?.route).toMatch(/\/req-0009-/);
  });
});

describe('the glossary', async () => {
  const terms = JSON.parse(readFileSync(join(DIST, 'glossary.json'), 'utf8')) as Record<
    string,
    { name: string; definition: string }
  >;
  const routes = (await listDocuments()).map(routeFor);
  const plain = (text: string): string => text.replace(/\s+/g, ' ').trim();

  it('has in glossary.json each entry of its page, under the id of its heading, with the text that follows it', () => {
    const $ = page(GLOSSARY_ROUTE);
    const entries = $('.prose h3').get();
    expect(entries.length).toBeGreaterThan(0);
    expect(Object.keys(terms)).toEqual(entries.map((heading) => $(heading).attr('id')));
    for (const heading of entries) {
      const term = terms[$(heading).attr('id') ?? ''];
      expect(term?.name).toBe($(heading).text());
      expect(plain($(heading).next().text())).not.toBe('');
      expect(term?.definition.startsWith(plain($(heading).next().text())), term?.name).toBe(true);
    }
  });

  /** Each page's links that the site made, by the slug they point at. */
  const marks = routes.map((route) => {
    const html = readFileSync(join(DIST, route, 'index.html'), 'utf8');
    const $ = load(html);
    const slugs = $('a.term')
      .map((_, link) => ($(link).attr('href') ?? '').replace(`${BASE}/${GLOSSARY_ROUTE}#`, ''))
      .get();
    return {
      route,
      slugs,
      misplaced: $('a.term').not('.prose a.term').add(':is(h1, h2, h3, h4, h5, h6) a.term').length,
      // A parser takes a link out of a link, so nesting is looked for in the text: each link closes before the next.
      nested: (html.match(/<a[ >]|<\/a>/g) ?? []).join('').replaceAll(/<a[ >]<\/a>/g, ''),
    };
  });

  it('is linked from a page once for each term, to its entry, and from no heading or link', () => {
    expect(marks.flatMap(({ slugs }) => slugs).length).toBeGreaterThan(0);
    for (const { route, slugs, misplaced, nested } of marks) {
      expect(slugs, route).toEqual([...new Set(slugs)]);
      expect(
        slugs.filter((slug) => terms[slug] === undefined),
        route,
      ).toEqual([]);
      expect(misplaced, route).toBe(0);
      expect(nested, route).toBe('');
    }
  });

  it('is not linked for an everyday word, nor from its own page', () => {
    const everyday = Object.keys(terms).filter((slug) => EVERYDAY_WORDS.includes(terms[slug]?.name ?? ''));
    expect(everyday).toHaveLength(EVERYDAY_WORDS.length);
    expect(marks.flatMap(({ slugs }) => slugs).filter((slug) => everyday.includes(slug))).toEqual([]);
    expect(marks.find(({ route }) => route === GLOSSARY_ROUTE)?.slugs).toEqual([]);
  });
});

describe('the search dialog', () => {
  it('is in the top bar, hidden until scripts run, and left out of the index', () => {
    const $ = page(ADR_9);
    expect($('.tools [data-search-open][hidden]')).toHaveLength(1);
    expect($('dialog[data-search]').closest('[data-pagefind-ignore]')).toHaveLength(1);
    expect($('dialog[data-search]').attr('data-ids-url')).toBe(`${BASE}/doc-ids.json`);
    expect($('dialog[data-search]').attr('data-pagefind-url')).toBe(`${BASE}/pagefind/pagefind.js`);
  });
});

describe('the search index', () => {
  it('has the Pagefind script and entry, and a page for every document', async () => {
    expect(existsSync(join(DIST, 'pagefind', 'pagefind.js'))).toBe(true);
    const entryPath = join(DIST, 'pagefind', 'pagefind-entry.json');
    expect(existsSync(entryPath)).toBe(true);
    const entry = JSON.parse(readFileSync(entryPath, 'utf8')) as {
      languages: Record<string, { page_count: number }>;
    };
    const indexed = Object.values(entry.languages).reduce((sum, language) => sum + language.page_count, 0);
    expect(indexed).toBe((await listDocuments()).length);
  });
});
