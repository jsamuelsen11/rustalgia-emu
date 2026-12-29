/** The reading settings in the top bar: text size, text width, line spacing and typeface. */
import { expect, type Page, test } from '@playwright/test';
import { diagramsDrawn, expectAccessible } from './axe';

const ADR = 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/';
const DEFAULT_ATTRIBUTES = {
  'data-text-size': 'standard',
  'data-text-width': 'full',
  'data-line-spacing': 'standard',
  'data-typeface': 'sans',
};

/** One setting: its group in the panel, and what each choice gives the first paragraph of a document. */
const CASES = [
  {
    name: 'text-size',
    group: 'Text size',
    properties: ['font-size'],
    choices: [
      { value: 'small', label: 'Small', expected: [/^15px$/] },
      { value: 'standard', label: 'Standard', expected: [/^16px$/] },
      { value: 'large', label: 'Large', expected: [/^18px$/] },
      { value: 'larger', label: 'Larger', expected: [/^20px$/] },
    ],
  },
  {
    name: 'line-spacing',
    group: 'Line spacing',
    properties: ['line-height'],
    choices: [
      { value: 'compact', label: 'Compact', expected: [/^22\.4px$/] },
      { value: 'standard', label: 'Standard', expected: [/^24\.8px$/] },
      { value: 'roomy', label: 'Roomy', expected: [/^28px$/] },
    ],
  },
  {
    name: 'text-width',
    group: 'Text width',
    // The paragraph inherits them; which of the two it takes depends on the panels and the window.
    properties: ['--measure', '--measure-wide'],
    choices: [
      { value: 'narrow', label: 'Narrow', expected: [/^30rem$/, /^30rem$/] },
      { value: 'medium', label: 'Medium', expected: [/^44rem$/, /^44rem$/] },
      { value: 'full', label: 'Full', expected: [/^44rem$/, /^66rem$/] },
    ],
  },
  {
    name: 'typeface',
    group: 'Typeface',
    properties: ['font-family'],
    choices: [
      { value: 'serif', label: 'Serif', expected: [/^"?Source Serif 4 /] },
      { value: 'legible', label: 'Legible', expected: [/^"?Atkinson Hyperlegible Next /] },
      { value: 'system', label: 'System', expected: [/^system-ui, sans-serif$/] },
      { value: 'sans', label: 'Sans', expected: [/^"?Source Sans 3 /] },
    ],
  },
] as const;

const opener = (page: Page) => page.getByRole('button', { name: 'Reading settings' });
const panel = (page: Page) => page.getByRole('dialog', { name: 'Reading settings' });
const radio = (page: Page, group: string, label: string) =>
  panel(page).getByRole('group', { name: group }).getByRole('radio', { name: label, exact: true });

async function choose(page: Page, group: string, label: string): Promise<void> {
  if (!(await panel(page).isVisible())) {
    await opener(page).click();
  }
  await radio(page, group, label).check();
}

/** Stores choices before any page of the test loads, as an earlier visit would have. */
const stored = (page: Page, entries: Record<string, string>) =>
  page.addInitScript((pairs) => {
    for (const [key, value] of pairs) {
      localStorage.setItem(key, value);
    }
  }, Object.entries(entries));

const computed = (page: Page, selector: string, properties: readonly string[]) =>
  page
    .locator(selector)
    .first()
    .evaluate(
      (element, names) => names.map((name) => getComputedStyle(element).getPropertyValue(name).trim()),
      [...properties],
    );

const boxOf = async (page: Page, selector: string) => {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) {
    throw new Error(`${selector} is not shown`);
  }
  return box;
};

const expectAttributes = async (page: Page, attributes: Record<string, string>) => {
  for (const [name, value] of Object.entries(attributes)) {
    await expect(page.locator('html')).toHaveAttribute(name, value);
  }
};

for (const { name, group, properties, choices } of CASES) {
  test(`each choice of ${name} applies at once and holds after a reload`, async ({ page }) => {
    await page.goto(ADR);
    for (const { value, label, expected } of choices) {
      await choose(page, group, label);
      for (const when of ['at once', 'after a reload']) {
        if (when === 'after a reload') {
          await page.reload();
        }
        await expect(page.locator('html')).toHaveAttribute(`data-${name}`, value);
        const found = await computed(page, '.prose > p', properties);
        for (const [position, pattern] of expected.entries()) {
          expect(found[position], `${value} ${when}`).toMatch(pattern);
        }
      }
      await opener(page).click();
      await expect(radio(page, group, label)).toBeChecked();
    }
  });
}

test('the text widths are offered from the narrowest to the widest, with the widest chosen', async ({ page }) => {
  await page.goto(ADR);
  await opener(page).click();
  const group = panel(page).getByRole('group', { name: 'Text width' });
  await expect(group.locator('label')).toHaveText(['Narrow', 'Medium', 'Full']);
  await expect(radio(page, 'Text width', 'Full')).toBeChecked();
});

test('a small heading grows with the text, and is never smaller than it', async ({ page }) => {
  await page.goto(ADR);
  await page.locator('.prose').evaluate((prose) => {
    prose.append(...['h4', 'h5', 'h6'].map((name) => document.createElement(name)));
  });
  const sizeOf = async (selector: string) => parseFloat((await computed(page, selector, ['font-size']))[0] ?? '');
  for (const label of ['Standard', 'Larger']) {
    await choose(page, 'Text size', label);
    const text = await sizeOf('.prose > p');
    for (const heading of ['h4', 'h5', 'h6']) {
      const size = await sizeOf(`.prose > ${heading}`);
      expect(size, `${heading}, ${label}`).toBeGreaterThan(text);
      if (label === 'Standard') {
        expect(size, heading).toBe(18);
      }
    }
  }
});

test('the attributes are on the page when its first paragraph is', async ({ page }) => {
  await stored(page, { 'text-size': 'large', 'text-width': 'full', 'line-spacing': 'roomy', typeface: 'serif' });
  await page.addInitScript(() => {
    const record = () => Object.fromEntries(Object.entries(document.documentElement.dataset));
    const seen: Record<string, unknown> = {};
    Object.assign(window, { seen });
    const observer = new MutationObserver(() => {
      if (document.querySelector('.prose > p')) {
        seen['paragraph'] = record();
        observer.disconnect();
      }
    });
    observer.observe(document, { childList: true, subtree: true });
    document.addEventListener('DOMContentLoaded', () => {
      seen['loaded'] = record();
    });
  });
  // Only the scripts written in the page itself are left.
  await page.route('**/*.js', (route) => route.abort());
  await page.goto(ADR);
  const seen = await page.evaluate(() => (window as unknown as { seen: Record<string, unknown> }).seen);
  const chosen = { textSize: 'large', textWidth: 'full', lineSpacing: 'roomy', typeface: 'serif' };
  expect(seen['paragraph']).toMatchObject(chosen);
  expect(seen['loaded']).toMatchObject(chosen);
});

test('"Reset" returns every setting to its default and forgets the choices', async ({ page }) => {
  await page.goto(ADR);
  await choose(page, 'Text size', 'Larger');
  await choose(page, 'Text width', 'Narrow');
  await choose(page, 'Line spacing', 'Roomy');
  await choose(page, 'Typeface', 'Serif');
  const keys = () =>
    page.evaluate(() => {
      const names = ['text-size', 'text-width', 'line-spacing', 'typeface'];
      return names.map((name) => localStorage.getItem(name));
    });
  expect(await keys()).toEqual(['larger', 'narrow', 'roomy', 'serif']);
  await panel(page).getByRole('button', { name: 'Reset' }).click();
  await expectAttributes(page, DEFAULT_ATTRIBUTES);
  expect(await keys()).toEqual([null, null, null, null]);
  for (const [group, label] of [
    ['Text size', 'Standard'],
    ['Text width', 'Full'],
    ['Line spacing', 'Standard'],
    ['Typeface', 'Sans'],
  ] as const) {
    await expect(radio(page, group, label)).toBeChecked();
  }
});

test('a stored value that is not a choice means the default, without an error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  // `standard` was a text width once.
  await stored(page, { 'text-size': 'huge', 'text-width': 'standard' });
  await page.goto(ADR);
  await expectAttributes(page, DEFAULT_ATTRIBUTES);
  await opener(page).click();
  await expect(radio(page, 'Text size', 'Standard')).toBeChecked();
  await expect(radio(page, 'Text width', 'Full')).toBeChecked();
  expect(errors).toEqual([]);
});

test('storage that throws means the defaults, and the choices still apply', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto(ADR);
  await expectAttributes(page, DEFAULT_ATTRIBUTES);
  await choose(page, 'Text size', 'Large');
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
  await panel(page).getByRole('button', { name: 'Reset' }).click();
  await expectAttributes(page, DEFAULT_ATTRIBUTES);
  expect(errors).toEqual([]);
});

test('a page the browser kept takes the newer choices when the reader goes back to it', async ({ page }) => {
  await page.goto(ADR);
  await expect(opener(page)).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem('text-size', 'large');
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  });
  await expect(page.locator('html')).toHaveAttribute('data-text-size', 'large');
  await opener(page).click();
  await expect(radio(page, 'Text size', 'Large')).toBeChecked();
});

test('the files of an added typeface are fetched only once it is chosen', async ({ page }) => {
  const fonts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'font') {
      fonts.push(request.url());
    }
  });
  await page.goto(ADR);
  await page.evaluate(() => document.fonts.ready);
  const before = fonts.length;
  expect(before).toBeGreaterThan(0);
  expect(await page.evaluate(() => [...document.fonts].some((face) => /Serif|Atkinson/.test(face.family)))).toBe(true);
  const loaded = () =>
    page.evaluate(() =>
      [...document.fonts]
        .filter((face) => face.status === 'loaded' && /Serif|Atkinson/.test(face.family))
        .map((face) => face.family),
    );
  expect(await loaded()).toEqual([]);
  await choose(page, 'Typeface', 'Serif');
  await expect.poll(async () => (await loaded()).some((family) => family.includes('Source Serif 4'))).toBe(true);
  expect((await loaded()).some((family) => family.includes('Atkinson'))).toBe(false);
  expect(fonts.length).toBeGreaterThan(before);
});

test('at 360 pixels the largest text makes no page scroll sideways, and the panel fits', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) > 360, 'the phone projects are that wide');
  await stored(page, { 'text-size': 'larger' });
  for (const route of [ADR, '']) {
    await page.goto(route);
    await page.evaluate(() => document.fonts.ready);
    // The button shares the row of the site's name, and the panel opens below it.
    const logo = await boxOf(page, '.logo');
    const button = await boxOf(page, '[data-settings-button]');
    expect(button.y, route).toBeLessThan(logo.y + logo.height);
    await opener(page).click();
    await expect(panel(page)).toBeVisible();
    expect((await boxOf(page, '#reading-settings')).y, route).toBeGreaterThanOrEqual(button.y + button.height);
    const [scroll, client, height] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
      window.innerHeight,
    ]);
    expect(scroll, route).toBe(client);
    const box = await boxOf(page, '#reading-settings');
    expect(box.x, route).toBeGreaterThanOrEqual(0);
    expect(box.y, route).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, route).toBeLessThanOrEqual(client);
    expect(box.y + box.height, route).toBeLessThanOrEqual(height);
  }
});

test('the panel opens below the whole bar in every typeface, also where the bar takes more rows', async ({ page }) => {
  await page.goto(ADR);
  for (const label of ['Sans', 'Serif', 'Legible', 'System']) {
    await choose(page, 'Typeface', label);
    await page.evaluate(() => document.fonts.ready);
    await expect
      .poll(async () => {
        const bar = await boxOf(page, '.topbar');
        return (await boxOf(page, '#reading-settings')).y - (bar.y + bar.height);
      }, label)
      .toBeGreaterThanOrEqual(0);
    // Nothing lies over the button, so a press on it closes the panel.
    await opener(page).click();
    await expect(panel(page)).toBeHidden();
  }
});

test.describe('beside the document', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) <= 960, 'a narrow window folds the panels');

  test('narrow text starts at the left of the column, and stands in the middle with a panel closed', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stored(page, { 'text-width': 'narrow' });
    await page.goto(ADR);
    const paragraph = await boxOf(page, '.prose > p');
    const prose = await boxOf(page, '.prose');
    expect(Math.abs(paragraph.width - 480)).toBeLessThanOrEqual(1);
    expect(Math.abs(paragraph.x - prose.x)).toBeLessThanOrEqual(1);
    await page.locator('details.sidebar > summary').click();
    await expect(page.locator('details.sidebar > nav')).toBeHidden();
    const middled = await boxOf(page, '.prose > p');
    const doc = await boxOf(page, '.doc');
    expect(Math.abs(middled.width - 480)).toBeLessThanOrEqual(1);
    expect(Math.abs(middled.x + middled.width / 2 - (doc.x + doc.width / 2))).toBeLessThanOrEqual(4);
  });

  test('full text is wider than medium with a panel closed, up to 66rem', async ({ page }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await stored(page, { sidebar: 'closed', outline: 'closed' });
    await page.goto(ADR);
    const doc = await boxOf(page, '.doc');
    // Wider than the limit, or the limit could not be checked.
    expect(doc.width).toBeGreaterThan(1056);
    const full = await boxOf(page, '.prose > p');
    expect(Math.abs(full.width - 1056)).toBeLessThanOrEqual(1);
    expect(Math.abs(full.x + full.width / 2 - (doc.x + doc.width / 2))).toBeLessThanOrEqual(1);
    await choose(page, 'Text width', 'Medium');
    expect(Math.abs((await boxOf(page, '.prose > p')).width - 704)).toBeLessThanOrEqual(1);
  });
});

test('the landing page ignores the text width', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('');
  const widths: number[] = [];
  for (const label of ['Full', 'Medium', 'Narrow']) {
    await choose(page, 'Text width', label);
    widths.push((await boxOf(page, '.hero .lead')).width);
  }
  await expect(page.locator('html')).toHaveAttribute('data-text-width', 'narrow');
  // Wider than the narrow column, or the check could not fail.
  expect(widths[0]).toBeGreaterThan(480);
  expect(widths).toEqual([widths[0], widths[0], widths[0]]);
});

test('paper takes the defaults', async ({ page }) => {
  const properties = ['font-size', 'line-height', 'font-family', '--measure', '--measure-wide'];
  await page.goto(ADR);
  const plain = await computed(page, '.prose > p', properties);
  await stored(page, { 'text-size': 'larger', 'text-width': 'narrow', 'line-spacing': 'roomy', typeface: 'serif' });
  await page.reload();
  expect(await computed(page, '.prose > p', properties)).not.toEqual(plain);
  await page.emulateMedia({ media: 'print' });
  expect(await computed(page, '.prose > p', properties)).toEqual(plain);
});

test('printed text keeps to 44rem with a panel closed', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await stored(page, { sidebar: 'closed', outline: 'closed' });
  await page.goto(ADR);
  // Wider than that on a screen, or the check could not fail.
  expect((await boxOf(page, '.prose > p')).width).toBeGreaterThan(704);
  await page.emulateMedia({ media: 'print' });
  expect(Math.abs((await boxOf(page, '.prose > p')).width - 704)).toBeLessThanOrEqual(1);
});

/**
 * How far the furthest label of a diagram reaches out of the box that was made for it, in pixels. Without a label there
 * is nothing to measure, which is no pass.
 */
const spill = (page: Page) =>
  page.locator('.prose pre.mermaid foreignObject').evaluateAll((boxes) =>
    boxes.length === 0
      ? Infinity
      : Math.max(
          ...boxes.map((box) => {
            const range = document.createRange();
            range.selectNodeContents(box.firstElementChild ?? box);
            const words = range.getBoundingClientRect();
            const room = box.getBoundingClientRect();
            return Math.max(words.width - room.width, words.height - room.height);
          }),
        ),
  );

test('the labels of a diagram keep to their boxes, whatever the settings', async ({ page }) => {
  await page.goto(ADR);
  await diagramsDrawn(page);
  for (const [group, label] of [
    ['Text size', 'Larger'],
    ['Line spacing', 'Roomy'],
    ['Typeface', 'Serif'],
    ['Typeface', 'Legible'],
    ['Typeface', 'System'],
    ['Typeface', 'Sans'],
  ] as const) {
    await choose(page, group, label);
    // A diagram is drawn again for a new typeface, after its file has come.
    await expect.poll(() => spill(page), label).toBeLessThanOrEqual(1);
  }
  // On a slow line the chosen typeface comes after the first drawing.
  await choose(page, 'Typeface', 'Serif');
  await page.route('**/*.woff2', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.reload();
  await diagramsDrawn(page);
  await page.evaluate(() => document.fonts.ready);
  await expect.poll(() => spill(page), 'after a late typeface').toBeLessThanOrEqual(1);
});

test('has no accessibility fault with the panel open, at each text size and typeface', async ({ page }) => {
  await page.goto(ADR);
  for (const [size, face] of [
    ['Small', 'Serif'],
    ['Standard', 'Sans'],
    ['Large', 'Legible'],
    ['Larger', 'System'],
  ] as const) {
    await choose(page, 'Text size', size);
    await choose(page, 'Typeface', face);
    await expect(panel(page)).toBeVisible();
    await expectAccessible(page);
  }
});

test('without scripts there is no button', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL === undefined ? {} : { baseURL }) });
  const page = await context.newPage();
  await page.goto(ADR);
  await expect(page.locator('[popovertarget="reading-settings"]')).toBeHidden();
  await expect(panel(page)).toBeHidden();
  await context.close();
});
