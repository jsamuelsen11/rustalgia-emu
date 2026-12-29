/** The bar of a roadmap's progress, on the landing page and at the top of the roadmap's own page. */
import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { DOCS_URL } from '../../src/lib/docs-source';
import { itemsOf, summaryOf, tally } from '../../src/lib/progress';
import { expectAccessible } from './axe';

const ROADMAPS = ['project', 'requirements', 'research'].map((name) => {
  const source = readFileSync(new URL(`roadmap/${name}.mdx`, DOCS_URL), 'utf8');
  return { route: `roadmap/${name}/`, source, title: /^title: (.+)$/m.exec(source)?.[1] ?? '' };
});
const ITEMS = itemsOf(ROADMAPS);
const CASES = ROADMAPS.map(({ route, title }) => {
  const counts = tally(ITEMS.get(route) ?? []);
  return { route, title, counts, words: summaryOf(counts) };
});

const barIn = (scope: Page | Locator, { title, words }: (typeof CASES)[number]) =>
  scope.getByRole('img', { name: `${title}: ${words}`, exact: true });

/** The share of a bar that each of its segments fills, by state. */
const sharesOf = (bar: Locator) =>
  bar.evaluate((element) =>
    Object.fromEntries(
      [...element.querySelectorAll<HTMLElement>('[data-state]')].map((segment) => [
        segment.dataset['state'] ?? '',
        segment.getBoundingClientRect().width / element.clientWidth,
      ]),
    ),
  );

/** Gives a bar one segment of each state, whatever its roadmap holds today, and says how each is drawn. */
const drawEach = (bar: Locator) =>
  bar.evaluate((element) => {
    const [first] = element.querySelectorAll<HTMLElement>('[data-state]');
    if (first === undefined) {
      throw new Error('The bar has no segment');
    }
    const segments = ['done', 'started', 'deferred'].map((state) => {
      const segment = first.cloneNode() as HTMLElement;
      segment.dataset['state'] = state;
      segment.style.setProperty('--share', '30%');
      return segment;
    });
    element.replaceChildren(...segments);
    return segments.map((segment) => {
      const { backgroundImage, borderTopStyle, borderTopWidth } = getComputedStyle(segment);
      return { backgroundImage, borderTopStyle, borderTopWidth };
    });
  });

for (const where of ['the landing page', 'its own page'] as const) {
  test(`each roadmap has a bar on ${where}, with its counts in words`, async ({ page }) => {
    for (const roadmap of CASES) {
      await page.goto(where === 'its own page' ? roadmap.route : '');
      const bar = barIn(page.locator('main'), roadmap);
      await expect(bar).toHaveCount(1);
      await expect(bar).toBeVisible();
      await expect(bar.locator('xpath=following-sibling::p')).toHaveText(roadmap.words);

      const { done, started, deferred, total, closed } = roadmap.counts;
      const shares = await sharesOf(bar);
      const expected = { done, started, deferred };
      for (const [state, count] of Object.entries(expected)) {
        expect(shares[state] ?? 0, `${roadmap.title}: ${state}`).toBeCloseTo(count / total, 2);
      }
      const filled = Object.values(shares).reduce((sum, share) => sum + share, 0);
      expect(filled, roadmap.title).toBeCloseTo((closed + started) / total, 2);
    }
  });
}

test('the bar of a roadmap with only done and deferred items is full', async ({ page }) => {
  const finished = CASES.filter(({ counts }) => counts.closed === counts.total);
  expect(finished.length).toBeGreaterThan(0);
  await page.goto('');
  for (const roadmap of finished) {
    const gap = await barIn(page, roadmap).evaluate((bar) => {
      const last = bar.lastElementChild ?? bar;
      return bar.getBoundingClientRect().right - last.getBoundingClientRect().right;
    });
    expect(Math.abs(gap), roadmap.title).toBeLessThan(0.5);
  }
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
  const drawn = await drawEach(page.locator('[data-part="progress"] [role="img"]').first());
  // The patterns with every colour made the same.
  const patterns = drawn.map(({ backgroundImage }) => backgroundImage.replaceAll(/rgba?\([^)]*\)/g, 'colour'));
  expect(new Set(patterns).size).toBe(3);
  expect(patterns).not.toContain('none');
});

test('in the colours of the reader the bar and its segments have borders', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('');
  const bar = page.locator('[data-part="progress"] [role="img"]').first();
  await expect(bar).toHaveCSS('border-top-style', 'solid');
  const drawn = await drawEach(bar);
  expect(new Set(drawn.map(({ borderTopStyle }) => borderTopStyle)).size).toBe(3);
  for (const { borderTopStyle, borderTopWidth } of drawn) {
    expect(borderTopStyle).not.toBe('none');
    expect(parseFloat(borderTopWidth)).toBeGreaterThan(0);
  }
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
    await drawEach(page.locator('main [role="img"]:has([data-state])').first());
    await expectAccessible(page);
  }
});
