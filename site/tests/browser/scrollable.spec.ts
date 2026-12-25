/** A keyboard can reach and scroll a table or a diagram that is wider than its box; one that fits is passed by. */
import { expect, type Page, test } from '@playwright/test';
import { diagramsDrawn } from './axe';

const ADR = 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/';

/** Of each diagram: the height of its smallest words as drawn, its widths, and how much of it is out of sight. */
const drawings = (page: Page) =>
  page.locator('.prose pre.mermaid').evaluateAll((panels) =>
    panels.map((panel) => {
      const svg = panel.querySelector('svg');
      if (svg === null) {
        throw new Error('a diagram is not drawn');
      }
      const box = svg.getBoundingClientRect();
      const words = [...svg.querySelectorAll('text, tspan, span, p')].filter((element) =>
        [...element.childNodes].some((node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim() !== ''),
      );
      const sizes = words.map((element) => parseFloat(getComputedStyle(element).fontSize));
      const scale = box.width / svg.viewBox.baseVal.width;
      const { paddingLeft, paddingRight } = getComputedStyle(panel);
      const room = panel.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
      return {
        words: Math.min(...sizes) * scale,
        // The same words if the drawing were shrunk to fit.
        fitted: Math.min(...sizes) * Math.min(1, room / svg.viewBox.baseVal.width),
        scale,
        height: box.height,
        overflow: panel.scrollWidth - panel.clientWidth,
        // Where it starts, seen from its frame: a start left of the frame cannot be scrolled to.
        start: box.left + panel.scrollLeft - panel.getBoundingClientRect().left,
        named: panel.matches('[tabindex="0"][role="region"][aria-label^="Diagram "]'),
      };
    }),
  );

/** How many diagrams the page has, drawn or not. A page without one would try nothing. */
async function diagramCount(page: Page): Promise<number> {
  const count = await page.locator('.prose pre.mermaid').count();
  expect(count).toBeGreaterThan(0);
  return count;
}

const beyondPage = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('a table takes focus only while it is wider than its box, and stays a table', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('research/emulators/sega/r1-52-flycast/');
  const wide = page.locator('.prose table[tabindex="0"]');
  await expect(wide).not.toHaveCount(0);
  // Each that is wider than its box, and no other, takes the focus and has a name.
  const overflowing = await page
    .locator('.prose table')
    .evaluateAll((tables) => tables.filter((table) => table.scrollWidth > table.clientWidth).length);
  await expect(wide).toHaveCount(overflowing);
  await expect(page.getByRole('table', { name: /^Table \d+: ./ })).toHaveCount(overflowing);
  await wide.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => wide.first().evaluate((table) => table.scrollLeft)).toBeGreaterThan(0);
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator('.prose table[tabindex], .prose table[aria-label]')).toHaveCount(0);
});

test('a diagram is a named region only while it is wider than its box', async ({ page }) => {
  // On a wide screen the diagram of this page fits at its own size.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('research/emulators/multi-system/r1-61-mesen/');
  await diagramsDrawn(page);
  const region = page.getByRole('region', { name: /^Diagram 1: ./ });
  await expect(region).toHaveCount(0);
  const style = await page.addStyleTag({ content: '.prose pre.mermaid > svg { min-width: 100rem; }' });
  await expect(region).toHaveAttribute('tabindex', '0');
  await style.evaluate((element) => {
    (element as unknown as HTMLStyleElement).remove();
  });
  await expect(region).toHaveCount(0);
  await expect(page.locator('.prose pre.mermaid[tabindex], .prose pre.mermaid[aria-label]')).toHaveCount(0);
});

test('a wide diagram keeps its words readable on a phone, and scrolls, also when drawn again', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(ADR);
  await diagramsDrawn(page);
  const count = await diagramCount(page);
  const check = async () => {
    // The names are given a moment after the drawing.
    await expect(page.getByRole('region', { name: /^Diagram \d+: ./ })).toHaveCount(count);
    for (const { words, scale, overflow, start, named } of await drawings(page)) {
      expect(words).toBeGreaterThanOrEqual(12.99);
      expect(scale).toBeLessThanOrEqual(1.001);
      expect(overflow).toBeGreaterThan(0);
      expect(start).toBeGreaterThanOrEqual(0);
      expect(named).toBe(true);
    }
    expect(await beyondPage(page)).toBe(0);
  };
  await check();
  const first = page.locator('.prose pre.mermaid').first();
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => first.evaluate((panel) => panel.scrollLeft)).toBeGreaterThan(0);

  const before = await first.locator('svg').getAttribute('id');
  await page.getByRole('button', { name: 'Dark mode' }).click();
  await expect(first.locator('svg')).not.toHaveAttribute('id', before ?? '');
  await expect(page.locator('pre.mermaid:not([data-processed])')).toHaveCount(0);
  await check();
  // Drawing it again keeps the place it was scrolled to.
  await first.evaluate((panel) => {
    panel.scrollLeft = 0;
  });
  await first.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => first.evaluate((panel) => panel.scrollLeft)).toBeGreaterThan(0);
});

test('a diagram scrolls only where fitting it makes its words too small, and is never enlarged', async ({ page }) => {
  const scrolls = new Set<boolean>();
  for (const route of [ADR, 'adr/0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies/']) {
    await page.goto(route);
    await diagramsDrawn(page);
    for (const width of [360, 700, 960, 961, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(async () => (await drawings(page)).every(({ overflow, named }) => named === overflow > 0))
        .toBe(true);
      // Beside the sidebar, words of 11 pixels still do; a narrower window asks for 13.
      const least = width > 960 ? 11 : 13;
      for (const { words, fitted, scale, overflow } of await drawings(page)) {
        const wanted = fitted < least ? 13 : fitted;
        expect(words, `${route} at ${String(width)}`).toBeCloseTo(wanted, 1);
        expect(overflow > 0, `${route} at ${String(width)}`).toBe(fitted < least);
        expect(scale).toBeLessThanOrEqual(1.001);
      }
      expect(await beyondPage(page)).toBe(0);
    }
    for (const { overflow } of await drawings(page)) {
      scrolls.add(overflow > 0);
    }
  }
  // At 1280 the two pages together have a diagram that scrolls and one that does not, or the rule was not tried.
  expect(scrolls.size).toBe(2);
});

test('a wide diagram fits the paper', async ({ page }) => {
  await page.goto(ADR);
  const count = await diagramCount(page);
  await diagramsDrawn(page);
  await page.emulateMedia({ media: 'print' });
  for (const width of [360, 700]) {
    await page.setViewportSize({ width, height: 1000 });
    const drawn = await drawings(page);
    expect(drawn).toHaveLength(count);
    expect(drawn.filter(({ overflow }) => overflow !== 0)).toEqual([]);
  }
  // On a page too low for them they shrink further, to nine tenths of its height.
  await page.setViewportSize({ width: 700, height: 300 });
  for (const { height, overflow } of await drawings(page)) {
    expect(height).toBeLessThanOrEqual(270.1);
    expect(overflow).toBe(0);
  }
});

test('a drawing whose size the browser does not tell is left alone', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(SVGAnimatedRect.prototype, 'baseVal', { get: () => null });
  });
  await page.goto(ADR);
  await diagramsDrawn(page);
  await expect(page.locator('.prose pre.mermaid > svg')).toHaveCount(await diagramCount(page));
  await expect(page.locator('.prose pre.mermaid > svg[style*="--"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
