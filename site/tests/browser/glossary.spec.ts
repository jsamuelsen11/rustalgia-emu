/** The card with a glossary term's definition, opened by mouse, keyboard, and touch. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectAccessible } from './axe';

type Terms = Record<string, { name: string; definition: string }>;

const PAGE = 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/';

const card = (page: Page) => page.locator('[data-term-card]');
const first = (page: Page) => page.locator('#first');
const second = (page: Page) => page.locator('#second');
const more = (page: Page) => card(page).getByRole('link', { name: 'Open in the glossary' });

async function glossary(page: Page): Promise<Terms> {
  return (await (await page.request.get('glossary.json')).json()) as Terms;
}

/** The two terms with the longest definitions, which are the hardest to place. */
async function longest(page: Page): Promise<[string, string]> {
  const slugs = Object.entries(await glossary(page))
    .sort(([, a], [, b]) => b.definition.length - a.definition.length)
    .map(([slug]) => slug);
  return [slugs[0] ?? '', slugs[1] ?? ''];
}

/**
 * Opens a page with a paragraph planted at its start, so that no test depends on the words of a document.
 * It holds a term as the site marks it, `#first`, and a link to an entry as an author writes it, `#second`.
 */
async function open(page: Page, style = ''): Promise<{ slugs: [string, string]; terms: Terms }> {
  const terms = await glossary(page);
  const slugs = await longest(page);
  await page.route(`**/${PAGE}`, async (route) => {
    const response = await route.fetch();
    const link = (id: string, slug: string, rest: string): string =>
      `<a id="${id}" ${rest} href="/rustalgia-emu/glossary/terms/#${slug}">${terms[slug]?.name ?? ''}</a>`;
    const planted =
      `<p id="planted" style="${style}">Words, ${link('first', slugs[0], 'class="term"')}, some more words, ` +
      `${link('second', slugs[1], '')}, and <a id="last" href="#content">a plain link</a>.</p>`;
    const html = (await response.text()).replace(/<div class="prose"[^>]*>/, (tag) => tag + planted);
    await route.fulfill({ response, body: html });
  });
  await page.goto(PAGE);
  return { slugs, terms };
}

/** Waits until the page has the definitions: only then does the focus open the card. Leaves it closed. */
async function ready(page: Page): Promise<void> {
  await expect(async () => {
    await first(page).evaluate((link) => {
      link.blur();
      link.focus();
    });
    await expect(card(page)).toBeVisible({ timeout: 200 });
  }).toPass();
  await first(page).blur();
  await expect(card(page)).toBeHidden();
}

/** Stops the page's clock, so that `runFor` alone decides how much time has passed. */
async function stopClock(page: Page): Promise<void> {
  await page.clock.pauseAt(new Date(Date.now() + 3_600_000));
}

async function expectDefinitionOf(page: Page, link: Locator, term: Terms[string] | undefined): Promise<void> {
  await expect(card(page)).toBeVisible();
  await expect(card(page).locator('[data-term-name]')).toHaveText(term?.name ?? '');
  await expect(card(page).locator('[data-term-definition]')).toHaveText(term?.definition ?? '');
  await expect(link).toHaveAttribute('aria-describedby', (await card(page).getAttribute('id')) ?? '');
  await expect(page.locator('[aria-describedby="term-card"]')).toHaveCount(1);
}

/** Scrolls until the middle of the link is at a height of the screen, in pixels from its top. */
async function scrollTo(link: Locator, centre: number): Promise<void> {
  await link.evaluate((element, y) => {
    const box = element.getBoundingClientRect();
    window.scrollBy({ top: (box.top + box.bottom) / 2 - y, behavior: 'instant' });
  }, centre);
}

/** Waits until the open card is inside the screen and beside the link, whose middle is at the given height. */
async function expectClear(page: Page, link: Locator, centre: number): Promise<void> {
  const screen = page.viewportSize();
  await expect(card(page)).toBeVisible();
  await expect
    .poll(
      async () => {
        const [box, term] = [await card(page).boundingBox(), await link.boundingBox()];
        if (box === null || term === null || screen === null) {
          return 'the card or the term is not on the page';
        }
        return {
          termInPlace: Math.abs(term.y + term.height / 2 - centre) < 2,
          inside: box.x >= 0 && box.y >= 0 && box.x + box.width <= screen.width && box.y + box.height <= screen.height,
          clear: box.y >= term.y + term.height - 1 || box.y + box.height <= term.y + 1,
        };
      },
      `the term at ${String(centre)} pixels of ${String(screen?.height)}`,
    )
    .toEqual({ termInPlace: true, inside: true, clear: true });
}

test.describe('with a mouse', () => {
  test.skip(({ hasTouch }) => hasTouch, 'a phone has no mouse');
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test('opens after 150 ms on the term, and closes 200 ms after leaving it', async ({ page }) => {
    const { slugs, terms } = await open(page);
    await ready(page);
    await stopClock(page);
    for (const [link, slug] of [
      [first(page), slugs[0]],
      [second(page), slugs[1]],
    ] as const) {
      await link.hover();
      await page.clock.runFor(149);
      await expect(card(page)).toBeHidden();
      await page.clock.runFor(1);
      await expectDefinitionOf(page, link, terms[slug]);
      await expect(more(page)).toBeHidden();
      await page.mouse.move(0, 0);
      await page.clock.runFor(199);
      await expect(card(page)).toBeVisible();
      await page.clock.runFor(1);
      await expect(card(page)).toBeHidden();
      await expect(link).not.toHaveAttribute('aria-describedby');
    }
  });

  test('does not open when the pointer only passes over the term', async ({ page }) => {
    await open(page);
    await ready(page);
    await stopClock(page);
    await first(page).hover();
    await page.clock.runFor(100);
    await page.mouse.move(0, 0);
    await page.clock.runFor(1000);
    await expect(card(page)).toBeHidden();
  });

  test('stays open while the pointer is on the card, and closes with Escape', async ({ page }) => {
    await open(page);
    await ready(page);
    await stopClock(page);
    await first(page).hover();
    await page.clock.runFor(150);
    await card(page).hover();
    await page.clock.runFor(5000);
    await expect(card(page)).toBeVisible();
    await page.mouse.move(0, 0);
    await page.clock.runFor(200);
    await expect(card(page)).toBeHidden();

    await first(page).hover();
    await page.clock.runFor(150);
    await expect(card(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(card(page)).toBeHidden();
  });

  test('follows the link with a click', async ({ page }) => {
    const { slugs } = await open(page);
    await ready(page);
    await first(page).click();
    await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[0]}$`));
  });
});

test('opens when Tab reaches a term, and closes with Escape or when the focus leaves', async ({ page }) => {
  const { slugs, terms } = await open(page);
  await ready(page);
  await first(page).focus();
  await expectDefinitionOf(page, first(page), terms[slugs[0]]);
  await page.keyboard.press('Tab');
  await expect(second(page)).toBeFocused();
  await expectDefinitionOf(page, second(page), terms[slugs[1]]);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(second(page)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expectDefinitionOf(page, first(page), terms[slugs[0]]);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.locator('#last')).toBeFocused();
  await expect(card(page)).toBeHidden();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[1]}$`));
});

test.describe('by touch', () => {
  test.skip(({ hasTouch }) => !hasTouch, 'only the phones have touch');

  test('opens on the first tap, closes on a tap elsewhere, and follows the link on a second tap', async ({ page }) => {
    const { slugs, terms } = await open(page);
    await ready(page);
    const address = page.url();
    await first(page).tap();
    await expectDefinitionOf(page, first(page), terms[slugs[0]]);
    await second(page).tap();
    await expectDefinitionOf(page, second(page), terms[slugs[1]]);
    await card(page).locator('[data-term-name]').tap();
    await expect(card(page)).toBeVisible();
    await page.getByRole('heading', { level: 1 }).tap();
    await expect(card(page)).toBeHidden();
    expect(page.url()).toBe(address);
    await first(page).tap();
    await expect(card(page)).toBeVisible();
    await first(page).tap();
    await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[0]}$`));
  });

  test('closes on a mouse click elsewhere, for a screen that has both', async ({ page }) => {
    await open(page);
    await ready(page);
    await first(page).tap();
    await expect(card(page)).toBeVisible();
    await page.getByRole('heading', { level: 1 }).click();
    await expect(card(page)).toBeHidden();
  });

  for (const opener of ['focus', 'mouse']) {
    test(`does not follow the link on the first tap of a card opened by ${opener}`, async ({ page }) => {
      const { slugs, terms } = await open(page);
      await ready(page);
      const address = page.url();
      await (opener === 'focus' ? first(page).focus() : first(page).hover());
      await expect(card(page)).toBeVisible();
      await expect(more(page)).toBeHidden();
      await first(page).tap();
      await expectDefinitionOf(page, first(page), terms[slugs[0]]);
      await expect(more(page)).toBeVisible();
      expect(page.url()).toBe(address);
      await first(page).tap();
      await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[0]}$`));
    });
  }

  test('has a link to the glossary in the card, and no accessibility fault', async ({ page }) => {
    const { slugs } = await open(page);
    await ready(page);
    await second(page).tap();
    await expect(more(page)).toBeVisible();
    await expectAccessible(page);
    await more(page).tap();
    await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[1]}$`));
  });
});

test('has no accessibility fault with the card open', async ({ page }) => {
  await open(page);
  await ready(page);
  await first(page).focus();
  await expect(card(page)).toBeVisible();
  await expectAccessible(page);
  await expect(card(page)).toBeVisible();
});

for (const width of [360, 700, 1280]) {
  for (const align of ['left', 'right']) {
    test(`stays on a screen of ${String(width)} pixels and off a term at the ${align}`, async ({ page }, info) => {
      test.skip(!info.project.name.startsWith('light'), 'the colours do not move the card');
      test.skip(info.project.name.endsWith('phone') !== (width === 360), 'the widths are shared out');
      const height = 740;
      await page.setViewportSize({ width, height });
      // Space above and below lets the term be scrolled to any height of the screen.
      await open(page, `margin: ${String(height)}px 0; text-align: ${align}`);
      await ready(page);
      for (const link of [first(page), second(page)]) {
        for (const part of [0.1, 0.3, 0.45, 0.55, 0.7, 0.95]) {
          await scrollTo(link, height * part);
          await link.evaluate((element) => {
            element.focus({ preventScroll: true });
          });
          await expectClear(page, link, height * part);
          await link.blur();
          await expect(card(page)).toBeHidden();
        }
      }
    });

    test(`keeps clear of a term at the ${align} that scrolls, at ${String(width)} pixels`, async ({ page }, info) => {
      test.skip(!info.project.name.startsWith('light'), 'the colours do not move the card');
      test.skip(info.project.name.endsWith('phone') !== (width === 360), 'the widths are shared out');
      await open(page, `margin: 740px 0; text-align: ${align}`);
      await ready(page);
      for (const height of [740, 360]) {
        await page.setViewportSize({ width, height });
        await scrollTo(first(page), height * 0.9);
        await first(page).evaluate((element) => {
          element.focus({ preventScroll: true });
        });
        // The card opens once, and stays open while the term crosses the screen upwards and back.
        for (const part of [0.9, 0.7, 0.55, 0.51, 0.49, 0.45, 0.3, 0.1, 0.3, 0.45, 0.49, 0.51, 0.55, 0.7, 0.9]) {
          await scrollTo(first(page), height * part);
          await expectClear(page, first(page), height * part);
        }
        await first(page).blur();
      }
    });
  }
}

test('keeps clear of the term when the screen becomes lower', async ({ page }) => {
  const width = page.viewportSize()?.width ?? 0;
  await page.setViewportSize({ width, height: 740 });
  await open(page, 'margin: 740px 0');
  await ready(page);
  await scrollTo(first(page), 250);
  await first(page).evaluate((element) => {
    element.focus({ preventScroll: true });
  });
  await expectClear(page, first(page), 250);
  // 250 pixels is above the middle of the first screen, and below the middle of the second.
  await page.setViewportSize({ width, height: 400 });
  await expectClear(page, first(page), 250);
});

test('opens for a term that had the focus before the definitions arrived', async ({ page }) => {
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/glossary.json', async (route) => {
    await held;
    await route.continue();
  });
  const asked = page.waitForRequest('**/glossary.json');
  const { slugs, terms } = await open(page);
  await asked;
  await first(page).focus();
  await expect(card(page)).toBeHidden();
  release();
  await expectDefinitionOf(page, first(page), terms[slugs[0]]);
});

test('shows a definition as text, whatever it holds', async ({ page }) => {
  const [slug] = await longest(page);
  const definition = 'Not <b>bold</b>, and no <img src="x" alt=""> picture.';
  await open(page);
  await page.route('**/glossary.json', (route) =>
    route.fulfill({ json: { [slug]: { name: '<i>x</i>', definition } } }),
  );
  await page.reload();
  await ready(page);
  await first(page).focus();
  await expect(card(page).locator('[data-term-definition]')).toHaveText(definition);
  await expect(card(page).locator('b, i, img')).toHaveCount(0);
});

test('leaves the terms plain links when the definitions cannot be loaded', async ({ page }) => {
  await page.route('**/glossary.json', (route) => route.abort());
  const faults: string[] = [];
  page.on('pageerror', (error) => faults.push(error.message));
  const failed = page.waitForEvent('requestfailed', (request) => request.url().endsWith('/glossary.json'));
  const { slugs } = await open(page);
  await failed;
  await first(page).focus();
  await first(page).hover();
  await page.waitForTimeout(500);
  await expect(card(page)).toBeHidden();
  expect(faults).toEqual([]);
  await first(page).click();
  await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[0]}$`));
});

test('leaves the terms plain links without scripts', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '' });
  const page = await context.newPage();
  const { slugs } = await open(page);
  await first(page).hover();
  await expect(card(page)).toBeHidden();
  await first(page).click();
  await expect(page).toHaveURL(new RegExp(`/glossary/terms/#${slugs[0]}$`));
  await context.close();
});

test('in the colours of the reader the card has a frame on every side', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await open(page);
  await first(page).focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await expect(card(page)).toBeVisible();
  await expect(card(page)).toHaveCSS('border-style', 'solid');
  await expect(card(page)).toHaveCSS('border-width', '4px 1px 1px');
});
