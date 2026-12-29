/** The bar of a roadmap's progress, on the landing page and at the top of the roadmap's own page. */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { globSync } from 'tinyglobby';
import { DOCS_URL } from '../../src/lib/docs-source';
import { itemsOf, summaryOf, tally } from '../../src/lib/progress';
import { expectAccessible } from './axe';

const FILES = globSync(['*.mdx', '!_template.mdx', '!index.mdx'], {
  cwd: fileURLToPath(new URL('roadmap/', DOCS_URL)),
});
const ROADMAPS = FILES.toSorted().map((file) => {
  const name = basename(file, '.mdx');
  const source = readFileSync(new URL(`roadmap/${name}.mdx`, DOCS_URL), 'utf8');
  return { route: `roadmap/${name}/`, source, title: /^title: (.+)$/m.exec(source)?.[1] ?? '' };
});
const ITEMS = itemsOf(ROADMAPS);
const CASES = ROADMAPS.map(({ route, title }) => {
  const counts = tally(ITEMS.get(route) ?? []);
  return { route, title, counts, words: summaryOf(counts), name: `${title}: ${summaryOf(counts, ', ')}` };
}).filter(({ counts }) => counts.total > 0);

/** The bars that have a segment: one of a roadmap with nothing done has none. */
const DRAWN = '[role="img"]:has([data-state])';
/** The width of one cell of a pattern: the least width of the first segment. */
const CELL = 8;
/** The least width of a segment after the first: a gap and one whole cell of its pattern. */
const LEAST = 10;

const barIn = (scope: Page | Locator, { name }: (typeof CASES)[number]) =>
  scope.getByRole('img', { name, exact: true });

/** The width of each segment of a bar, by state, and of the bar, in pixels. */
const widthsOf = (bar: Locator) =>
  bar.evaluate((element) => ({
    whole: element.clientWidth,
    segments: Object.fromEntries(
      [...element.querySelectorAll<HTMLElement>('[data-state]')].map((segment) => [
        segment.dataset['state'] ?? '',
        segment.getBoundingClientRect().width,
      ]),
    ),
  }));

/** Puts segments of these states and shares into a bar, whatever its roadmap holds today. */
const drawSegments = (bar: Locator, shares: Record<string, string>) =>
  bar.evaluate((element, wanted) => {
    const [first] = element.querySelectorAll<HTMLElement>('[data-state]');
    if (first === undefined) {
      throw new Error('The bar has no segment');
    }
    const segments = Object.entries(wanted).map(([state, share]) => {
      const segment = first.cloneNode() as HTMLElement;
      segment.dataset['state'] = state;
      segment.style.setProperty('--share', share);
      return segment;
    });
    first.parentElement?.replaceChildren(...segments);
    return segments.map((segment) => {
      const { backgroundImage, borderTopStyle, borderTopWidth } = getComputedStyle(segment);
      return { backgroundImage, borderTopStyle, borderTopWidth };
    });
  }, shares);

/** One segment of each state, and how each is drawn. */
const drawEach = (bar: Locator) => drawSegments(bar, { done: '33%', started: '33%', deferred: '33%' });

for (const where of ['the landing page', 'its own page'] as const) {
  test(`each roadmap has a bar on ${where}, with its counts in words`, async ({ page }) => {
    for (const roadmap of CASES) {
      await page.goto(where === 'its own page' ? roadmap.route : '');
      const bar = barIn(page.locator('main'), roadmap);
      await expect(bar).toHaveCount(1);
      await expect(bar).toBeVisible();
      await expect(bar.locator('xpath=following-sibling::p')).toHaveText(roadmap.words);

      const { done, started, deferred, total, closed } = roadmap.counts;
      const { whole, segments } = await widthsOf(bar);
      const present = Object.entries({ done, started, deferred }).filter(([, count]) => count > 0);
      expect(Object.keys(segments), roadmap.title).toEqual(present.map(([state]) => state));
      // The largest segment gives the room that a small one needs for a whole cell.
      const largest = Math.max(done, started, deferred);
      for (const [state, count] of present.filter(([, own]) => own < largest)) {
        const width = Math.max(LEAST, (whole * count) / total);
        expect(Math.abs((segments[state] ?? 0) - width), `${roadmap.title}: ${state}`).toBeLessThan(2.5);
      }
      const filled = Object.values(segments).reduce((sum, width) => sum + width, 0);
      // A share too small to show the patterns is drawn as wide as a cell of each.
      const least = present.length === 0 ? 0 : CELL + LEAST * (present.length - 1);
      const share = Math.max((closed + started) / total, least / whole);
      expect(filled / whole, roadmap.title).toBeCloseTo(share, 2);
    }
  });
}

test('the bar of a roadmap with only done and deferred items is full', async ({ page }) => {
  await page.goto('');
  const expectFull = async (bar: Locator, title: string) => {
    const gap = await bar.evaluate((element) => {
      const last = [...element.querySelectorAll('[data-state]')].at(-1);
      return element.getBoundingClientRect().right - (last?.getBoundingClientRect().right ?? 0);
    });
    expect(Math.abs(gap), title).toBeLessThan(0.5);
  };
  for (const roadmap of CASES.filter(({ counts }) => counts.closed === counts.total)) {
    await expectFull(barIn(page, roadmap), roadmap.title);
  }
  // There may be no such roadmap today, so one is drawn as well.
  const bar = page.locator(`[data-part="progress"] ${DRAWN}`).first();
  await drawSegments(bar, { done: '97%', deferred: '3%' });
  await bar.locator('.fill').evaluate((fill) => {
    fill.style.setProperty('--share', '100%');
  });
  await expectFull(bar, 'drawn');
});

test('the bar is above the text on a roadmap, and on no other document', async ({ page }) => {
  await page.goto('roadmap/research/');
  const bar = await page.locator('.doc [role="img"]:has([data-state])').boundingBox();
  const heading = await page.locator('.prose h1').boundingBox();
  expect((bar?.y ?? Infinity) + (bar?.height ?? 0)).toBeLessThan(heading?.y ?? 0);
  for (const route of ['roadmap/', 'adr/0006-read-sources-by-tier-under-a-compatibility-test/']) {
    await page.goto(route);
    await expect(page.locator('[data-state]')).toHaveCount(0);
  }
});

test('the segments differ in their pattern, and not only in colour', async ({ page }) => {
  await page.goto('');
  const drawn = await drawEach(page.locator(`[data-part="progress"] ${DRAWN}`).first());
  // The patterns with every colour made the same.
  const patterns = drawn.map(({ backgroundImage }) => backgroundImage.replaceAll(/rgba?\([^)]*\)/g, 'colour'));
  expect(new Set(patterns).size).toBe(3);
  expect(patterns).not.toContain('none');
});

test('in the colours of the reader the bar and its segments have borders', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('');
  const bar = page.locator(`[data-part="progress"] ${DRAWN}`).first();
  await expect(bar).toHaveCSS('border-top-style', 'solid');
  const drawn = await drawEach(bar);
  expect(new Set(drawn.map(({ borderTopStyle }) => borderTopStyle)).size).toBe(3);
  for (const { borderTopStyle, borderTopWidth } of drawn) {
    expect(borderTopStyle).not.toBe('none');
    expect(parseFloat(borderTopWidth)).toBeGreaterThan(0);
  }
});

test('a small segment shows a whole cell of its pattern, inside the bar', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('');
  const bar = page.locator(`[data-part="progress"] ${DRAWN}`).first();
  // As one item of a thousand would be, beside all the others done.
  await drawSegments(bar, { done: '99.9%', deferred: '0.1%' });
  const deferred = await bar.locator('[data-state="deferred"]').evaluate((segment) => {
    const { paddingLeft } = getComputedStyle(segment);
    const { right } = segment.getBoundingClientRect();
    return { cell: segment.clientWidth - parseFloat(paddingLeft), right };
  });
  expect(deferred.cell).toBeGreaterThanOrEqual(8);
  const edge = await bar.evaluate((element) => element.getBoundingClientRect().right);
  expect(deferred.right).toBeLessThanOrEqual(edge + 0.01);
});

test('the bar and its words fit at every text size', async ({ page }) => {
  await page.goto('roadmap/project/');
  const words = page.locator('.doc [role="img"]:has([data-state]) + p');
  const sizes = new Set<string>();
  for (const size of ['small', 'standard', 'large', 'larger']) {
    await page.evaluate((value) => {
      document.documentElement.dataset['textSize'] = value;
    }, size);
    sizes.add(await words.evaluate((element) => getComputedStyle(element).fontSize));
    const beyond = await page.evaluate(() => {
      const right = document.querySelector('.doc')?.getBoundingClientRect().right ?? 0;
      const parts = document.querySelectorAll('.doc [role="img"]:has([data-state]), .doc [role="img"] + p');
      return Math.max(...[...parts].map((part) => part.getBoundingClientRect().right)) - right;
    });
    expect(beyond, size).toBeLessThanOrEqual(0);
    expect(await words.evaluate((element) => element.scrollWidth - element.clientWidth), size).toBe(0);
  }
  expect(sizes.size).toBe(4);
});

test('has no accessibility fault with a segment of each state', async ({ page }) => {
  for (const route of ['', 'roadmap/requirements/']) {
    await page.goto(route);
    await drawEach(page.locator(`main ${DRAWN}`).first());
    await expectAccessible(page);
  }
});
