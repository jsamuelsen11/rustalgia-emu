/** What the look must not break: presses near an edge, less motion, the reader's own colours, and a middling window. */
import { expect, type Locator, type Page, test } from '@playwright/test';

/** Where a box is once it has stopped moving. */
async function settledBox(locator: Locator) {
  await locator.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
  const box = await locator.boundingBox();
  if (box === null) {
    throw new Error('the element is not shown');
  }
  return box;
}

/** Presses the mouse button this far below the top edge, and lets go after the element has stopped moving. */
async function pressBelowTop(page: Page, button: Locator, offset: number) {
  await button.scrollIntoViewIfNeeded();
  const box = await settledBox(button);
  await page.mouse.move(box.x + box.width / 2, box.y + offset);
  await page.mouse.down();
  await settledBox(button);
  await page.mouse.up();
}

test('a press near the top edge of a large button counts', async ({ page }) => {
  for (const offset of [1, 3]) {
    await page.goto('');
    await pressBelowTop(page, page.getByRole('link', { name: 'See the consoles' }), offset);
    await expect(page).toHaveURL(/#consoles$/);
    await page.goto('');
    await pressBelowTop(page, page.getByRole('link', { name: 'Start here' }), offset);
    await expect(page).toHaveURL(/\/guide\/$/);
    await page.goto('no-such-page/');
    await pressBelowTop(page, page.getByRole('main').getByRole('button'), offset);
    await expect(page.getByRole('searchbox')).toBeVisible();
  }
});

for (const forcedColors of ['none', 'active'] as const) {
  test(`a card stays raised at its bottom edge, with forced colours ${forcedColors}`, async ({ page }) => {
    await page.emulateMedia({ forcedColors });
    await page.goto('');
    for (const part of ['path', 'counts', 'consoles', 'possible-later', 'not-planned']) {
      const card = page.locator(`[data-part="${part}"] .tile`).first();
      // Off the card before, or the page may scroll this one under the pointer and it is measured raised.
      await page.mouse.move(0, 0);
      await card.scrollIntoViewIfNeeded();
      const box = await settledBox(card);
      const edge = box.y + box.height - 1;
      await page.mouse.move(box.x + box.width / 2, edge);
      await expect.poll(async () => (await settledBox(card)).y).toBeCloseTo(box.y - 4, 1);
      await page.mouse.move(box.x + box.width / 2 + 1, edge);
      expect(await card.evaluate((element) => element.matches(':hover'))).toBe(true);
    }
  });
}

test('every name stays on the label of its cartridge', async ({ page }) => {
  await page.goto('');
  const outside = await page.locator(':is(#consoles, #possible-later, #not-planned) .tile a').evaluateAll((labels) =>
    labels
      .filter((label) => {
        const box = label.getBoundingClientRect();
        const text = document.createRange();
        text.selectNodeContents(label);
        return [...text.getClientRects()].some(
          ({ left, right, top, bottom }) =>
            left < box.left || right > box.right || top < box.top || bottom > box.bottom,
        );
      })
      .map((label) => label.textContent.trim()),
  );
  expect(outside).toEqual([]);
});

test('nothing moves for a reader who asks for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('');
  const card = page.locator('[data-part="path"] .tile').first();
  await card.scrollIntoViewIfNeeded();
  const cardBox = await settledBox(card);
  await card.hover();
  expect(await settledBox(card)).toEqual(cardBox);
  for (const name of ['Start here', 'See the consoles']) {
    const button = page.getByRole('link', { name });
    await button.scrollIntoViewIfNeeded();
    const box = await settledBox(button);
    await button.hover();
    await page.mouse.down();
    expect(await settledBox(button)).toEqual(box);
    // Let go elsewhere, so that the press does not follow the link.
    await page.mouse.move(0, 0);
    await page.mouse.up();
  }
});

test('in the colours of the reader a finished task still looks finished', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('roadmap/research/');
  for (const state of [':checked', ':not(:checked)']) {
    const box = page.locator(`.prose input[type="checkbox"]${state}`).first();
    await expect(box).toHaveCSS('appearance', 'auto');
    const tick = await box.evaluate((element) => getComputedStyle(element, '::before').content);
    expect(tick).toBe('none');
  }
});

test('in the colours of the reader the top bar marks the current section', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('research/');
  const current = page.locator('.entry > a[aria-current]');
  await expect(current).toHaveCSS('border-bottom-style', 'solid');
  await expect(current).toHaveCSS('border-bottom-width', '4px');
  const tops = await page
    .locator('.entry > a')
    .evaluateAll((links) => links.map((link) => [link.getBoundingClientRect().top, link.matches('[aria-current]')]));
  const top = tops.find(([, isCurrent]) => isCurrent)?.[0];
  // On a phone the sections take two rows, so only some of the others are beside it.
  expect(tops.filter(([other]) => other === top).length).toBeGreaterThan(1);
});

test('in the colours of the reader the outline and the sidebar mark the current entry', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('adr/0009-put-every-core-behind-one-trait-contract-with-host-services/');
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  for (const panel of ['outline', 'sidebar']) {
    const edges = (selector: string) =>
      page.locator(`.${panel} ${selector}`).evaluateAll((links) =>
        links.map((link) => {
          const { borderLeftWidth, borderLeftColor } = getComputedStyle(link);
          // An edge in the colour of the page is not seen.
          const page = getComputedStyle(document.documentElement).backgroundColor;
          return borderLeftWidth !== '0px' && borderLeftColor !== page;
        }),
      );
    await expect.poll(() => edges('a[aria-current]'), panel).toEqual([true]);
    expect(new Set(await edges('a:not([aria-current])')), panel).toEqual(new Set([false]));
  }
});

test('in the colours of the reader the carets of the breadcrumbs show', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('research/emulators/sega/r1-52-flycast/');
  const [caret, text] = await page
    .locator('.breadcrumbs li + li')
    .first()
    .evaluate((item) => [getComputedStyle(item, '::before').backgroundColor, getComputedStyle(document.body).color]);
  expect(caret).toBe(text);
});

test('the document keeps a readable width beside both side columns', async ({ page }) => {
  for (const width of [961, 1024, 1100]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('adr/0009-put-every-core-behind-one-trait-contract-with-host-services/');
    const box = await settledBox(page.locator('.doc'));
    expect(box.width).toBeGreaterThanOrEqual(470);
    const beyond = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(beyond).toBeLessThanOrEqual(0);
  }
});

/*
 * A browser leaves backgrounds out in print unless an element asks for them. Emulating print does not leave them out,
 * so the test asks for the property that keeps them.
 */
test('what is drawn with a background is kept on paper', async ({ page }) => {
  for (const [route, selector] of [
    ['roadmap/research/', '.prose input[type="checkbox"]:checked'],
    ['roadmap/research/', '.badge'],
    ['', '[data-part="progress"] [role="img"]'],
    ['', '[data-part="progress"] [data-state]'],
    ['', '.button-main'],
  ] as const) {
    await page.goto(route);
    await expect(page.locator(selector).first()).toHaveCSS('print-color-adjust', 'exact');
  }
});

test('paper has the light colours, and no buttons in the top bar', async ({ page }) => {
  await page.goto('');
  const colours = () =>
    page.evaluate(() => {
      const { color, backgroundColor, colorScheme } = getComputedStyle(document.documentElement);
      return { color, backgroundColor, colorScheme };
    });
  const theme = (name: string) =>
    page.evaluate((value) => {
      document.documentElement.dataset['theme'] = value;
    }, name);
  await theme('light');
  const light = await colours();
  await theme('dark');
  expect(await colours()).not.toEqual(light);
  await expect(page.locator('.tools')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  expect(await colours()).toEqual(light);
  await expect(page.locator('.tools')).toBeHidden();
});
