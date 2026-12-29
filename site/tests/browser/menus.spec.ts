/** The folder trees in the menus of the top bar, which reach every folder of the site. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { expectAccessible } from './axe';

const NINTENDO = 'research/topics/systems/nintendo/';

const caret = (page: Page, section: string): Locator =>
  page.getByRole('button', { name: `${section} pages`, exact: true });

const menuOf = (page: Page, section: string): Locator => page.locator(`#menu-${section.toLowerCase()}`);

/** Opens a menu and every folder in it. */
async function openFully(page: Page, section: string): Promise<Locator> {
  await caret(page, section).click();
  const menu = menuOf(page, section);
  const closed = menu.locator('[data-expand][aria-expanded="false"]:visible');
  while ((await closed.count()) > 0) {
    await closed.first().click();
  }
  return menu;
}

/** Presses Tab until the element has the focus, as a reader without a pointer does. */
async function tabTo(page: Page, target: Locator): Promise<void> {
  for (let press = 0; press < 80; press += 1) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) {
      return;
    }
  }
  throw new Error(`Tab never reached ${target.toString()}`);
}

test('reaches the deepest folder from the top of a page by keyboard alone', async ({ page }) => {
  await page.goto('guide/');
  for (const name of ['Research', 'Topics', 'Systems']) {
    await tabTo(page, caret(page, name));
    await page.keyboard.press('Enter');
    await expect(caret(page, name)).toHaveAttribute('aria-expanded', 'true');
  }
  await tabTo(page, menuOf(page, 'Research').getByRole('link', { name: 'Nintendo', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/${NINTENDO}$`));
});

test('expands a folder with a button that names the list it controls', async ({ page }) => {
  await page.goto('guide/');
  const expanders = page.locator('.menu [data-expand]');
  expect(await expanders.count()).toBeGreaterThan(5);
  for (const expander of await expanders.all()) {
    expect(await expander.evaluate((element) => element.tagName)).toBe('BUTTON');
    await expect(expander).toHaveAttribute('aria-expanded', 'false');
    const list = await expander.getAttribute('aria-controls');
    await expect(page.locator(`ul#${list ?? ''}`)).toHaveCount(1);
    await expect(page.locator(`ul#${list ?? ''}`)).toHaveAttribute('hidden', '');
  }
  await expect(page.locator('[role="menu"]')).toHaveCount(0);
});

test('keeps what was expanded when a menu is closed and opened again', async ({ page }) => {
  await page.goto('guide/');
  const research = caret(page, 'Research');
  await research.click();
  await caret(page, 'Topics').click();
  await caret(page, 'Emulators').click();
  // One branch does not close another.
  await expect(caret(page, 'Topics')).toHaveAttribute('aria-expanded', 'true');
  await expect(menuOf(page, 'Research').locator(':focus')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(menuOf(page, 'Research')).toBeHidden();
  await expect(research).toBeFocused();
  await research.click();
  await expect(caret(page, 'Topics')).toHaveAttribute('aria-expanded', 'true');
  await expect(caret(page, 'Emulators')).toHaveAttribute('aria-expanded', 'true');
  await caret(page, 'Topics').click();
  await expect(caret(page, 'Topics')).toHaveAttribute('aria-expanded', 'false');
  await expect(caret(page, 'Systems')).toBeHidden();
});

test('opens with the branch of the current page expanded, and marks its folder', async ({ page }) => {
  await page.goto(NINTENDO);
  await caret(page, 'Research').click();
  const menu = menuOf(page, 'Research');
  await expect(caret(page, 'Topics')).toHaveAttribute('aria-expanded', 'true');
  await expect(caret(page, 'Systems')).toHaveAttribute('aria-expanded', 'true');
  await expect(caret(page, 'Emulators')).toHaveAttribute('aria-expanded', 'false');
  const marked = menu.locator('a[aria-current]');
  await expect(marked).toHaveCount(1);
  await expect(marked).toBeVisible();
  await expect(marked).toHaveAttribute('aria-current', 'page');
  await expect(marked).toHaveAttribute('href', new RegExp(`/${NINTENDO}$`));
});

test('marks the folder of a single document as holding the page', async ({ page }) => {
  await page.goto('adr/0009-put-every-core-behind-one-trait-contract-with-host-services/');
  await caret(page, 'Architecture').click();
  const marked = menuOf(page, 'Architecture').locator('a[aria-current]');
  await expect(marked).toHaveCount(1);
  await expect(marked).toHaveText('Decisions');
  await expect(marked).toHaveAttribute('aria-current', 'true');
});

/** Puts the pointer in the lower left corner of the window, outside the bar and every menu. */
async function moveAway(page: Page): Promise<void> {
  await page.mouse.move(2, (page.viewportSize()?.height ?? 0) - 2);
}

const sectionLink = (page: Page, section: string): Locator => page.locator('.entry > a', { hasText: section });

for (const [width, opens] of [
  [360, false],
  [960, false],
  [961, true],
  [1440, true],
] as const) {
  test(`at ${String(width)} pixels the pointer ${opens ? 'opens' : 'does not open'} a menu, and a click does`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 740 });
    await page.goto('guide/');
    const research = caret(page, 'Research');
    for (const target of [sectionLink(page, 'Research'), research]) {
      await target.hover();
      await expect(research).toHaveAttribute('aria-expanded', String(opens));
      await expect(page.locator('.menu:visible')).toHaveCount(opens ? 1 : 0);
    }
    await research.click();
    await expect(menuOf(page, 'Research')).toBeVisible();
    await moveAway(page);
    await expect(menuOf(page, 'Research')).toBeVisible();
    await research.click();
    await expect(menuOf(page, 'Research')).toBeHidden();
    await research.press('Enter');
    await expect(menuOf(page, 'Research')).toBeVisible();
  });
}

test.describe('where the pointer opens menus', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) <= 960, 'the pointer opens no menu of a folded bar');

  test('opens a menu under the pointer, and closes it when the pointer leaves', async ({ page }) => {
    await page.goto('guide/');
    await sectionLink(page, 'Research').hover();
    await expect(caret(page, 'Research')).toHaveAttribute('aria-expanded', 'true');
    await expect(menuOf(page, 'Research')).toBeVisible();
    await moveAway(page);
    await expect(caret(page, 'Research')).toHaveAttribute('aria-expanded', 'false');
    await expect(menuOf(page, 'Research')).toBeHidden();
  });

  for (const way of ['a click', 'a key'] as const) {
    test(`keeps a menu the pointer opened once ${way} expands a folder in it`, async ({ page }) => {
      await page.goto('guide/');
      await sectionLink(page, 'Research').hover();
      const topics = caret(page, 'Topics');
      await (way === 'a click' ? topics.click() : topics.press('Enter'));
      await moveAway(page);
      await expect(menuOf(page, 'Research')).toBeVisible();
      await expect(topics).toHaveAttribute('aria-expanded', 'true');
      await expect(caret(page, 'Systems')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(menuOf(page, 'Research')).toBeHidden();
      await expect(caret(page, 'Research')).toBeFocused();
      // Closed, it is a menu like any other: the pointer opens it, with the folder still expanded, and closes it.
      await sectionLink(page, 'Research').hover();
      await expect(topics).toHaveAttribute('aria-expanded', 'true');
      await moveAway(page);
      await expect(menuOf(page, 'Research')).toBeHidden();
    });
  }

  test('keeps a menu the pointer opened once Tab moves the focus into it', async ({ page }) => {
    await page.goto('guide/');
    await sectionLink(page, 'Research').hover();
    await caret(page, 'Research').focus();
    await page.keyboard.press('Tab');
    const first = menuOf(page, 'Research').getByRole('link').first();
    await expect(first).toBeFocused();
    await moveAway(page);
    await expect(menuOf(page, 'Research')).toBeVisible();
    await expect(first).toBeFocused();
    // Focus that leaves the entry closes it, as with any other menu.
    await caret(page, 'Requirements').focus();
    await expect(menuOf(page, 'Research')).toBeHidden();
  });
});

for (const way of ['a click', 'a key'] as const) {
  test(`keeps a menu opened by ${way} open when the pointer leaves it or passes another`, async ({ page }) => {
    await page.goto('guide/');
    const research = caret(page, 'Research');
    if (way === 'a click') {
      await research.click();
    } else {
      await research.press('Enter');
      await sectionLink(page, 'Research').hover();
    }
    await moveAway(page);
    await expect(research).toHaveAttribute('aria-expanded', 'true');
    await sectionLink(page, 'Overview').hover();
    await sectionLink(page, 'Glossary').hover();
    await moveAway(page);
    await expect(menuOf(page, 'Research')).toBeVisible();
    await expect(page.locator('.menu:visible')).toHaveCount(1);
  });
}

test('keeps a pinned menu open at a press on a blank part of it, with no tab stop more', async ({ page }) => {
  await page.goto('guide/');
  await caret(page, 'Research').click();
  await caret(page, 'Topics').click();
  const menu = menuOf(page, 'Research');
  // The indent of the list below "Topics", left of its first link.
  const list = menu.locator('ul:visible').first();
  const indent = await list.boundingBox();
  const link = await list.getByRole('link').first().boundingBox();
  if (!indent || !link) {
    throw new Error('The folder is not open');
  }
  expect(link.x - indent.x).toBeGreaterThan(8);
  await page.mouse.click(indent.x + 4, link.y + link.height / 2);
  await expect(menu).toBeVisible();
  await expect(caret(page, 'Research')).toHaveAttribute('aria-expanded', 'true');
  await moveAway(page);
  await expect(menu).toBeVisible();
  await expectAccessible(page);
  // From the section's button, Tab goes to the first link and does not stop at the list.
  await caret(page, 'Research').focus();
  await page.keyboard.press('Tab');
  await expect(menu.getByRole('link').first()).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(caret(page, 'Research')).toBeFocused();
});

test('lets the pointer open no second menu beside one opened by a click', async ({ page }, info) => {
  test.skip(info.project.name.endsWith('phone'), 'an open menu moves the other sections on a phone');
  await page.goto('guide/');
  await caret(page, 'Research').click();
  await sectionLink(page, 'Requirements').hover();
  await expect(caret(page, 'Requirements')).toHaveAttribute('aria-expanded', 'false');
  await expect(caret(page, 'Research')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.menu:visible')).toHaveCount(1);
  await page.locator('main h1').click();
  await expect(page.locator('.menu:visible')).toHaveCount(0);
  // Once it is closed, the pointer opens menus again.
  await sectionLink(page, 'Requirements').hover();
  await expect(menuOf(page, 'Requirements')).toBeVisible();
});

test('keeps a long menu inside a small window, where it scrolls inside itself', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('phone'), 'the size is that of a phone');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('guide/');
  const menu = await openFully(page, 'Requirements');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const box = await menu.boundingBox();
  expect(box).not.toBeNull();
  expect(box?.x).toBeGreaterThanOrEqual(0);
  expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(360);
  expect(box?.y).toBeGreaterThanOrEqual(0);
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(640);
  expect(await menu.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(0);
  const last = menu.locator('a:visible').last();
  await expect(last).not.toBeInViewport();
  await menu.evaluate((element) => {
    element.scrollTo(0, element.scrollHeight);
  });
  await expect(last).toBeInViewport();
});

test('leaves a menu room to read in on a phone held sideways', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('phone'), 'the size is that of a phone');
  await page.setViewportSize({ width: 740, height: 360 });
  await page.goto('guide/');
  const menu = await openFully(page, 'Requirements');
  const [scroll, client] = await menu.evaluate((element) => [element.scrollHeight, element.clientHeight]);
  expect(scroll).toBeGreaterThan(client);
  expect(client).toBeGreaterThanOrEqual(192);
});

test('keeps a long menu inside a wide window too, below the bar', async ({ page }, info) => {
  test.skip(info.project.name.endsWith('phone'), 'the menu hangs from the bar on a wide screen only');
  await page.setViewportSize({ width: 1280, height: 500 });
  await page.goto('guide/');
  const menu = await openFully(page, 'Requirements');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  const box = await menu.boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(500);
  expect(await menu.evaluate((element) => element.scrollHeight - element.clientHeight)).toBeGreaterThan(0);
  const beyond = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(beyond).toBeLessThanOrEqual(0);
});

test('has no accessibility fault with a menu open and expanded', async ({ page }) => {
  await page.goto(NINTENDO);
  await openFully(page, 'Research');
  await expectAccessible(page);
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('shows every folder of an open menu, with no button that would do nothing', async ({ page }) => {
    await page.goto('guide/');
    const link = page.locator('.entry > a', { hasText: 'Research' });
    await link.focus();
    const menu = menuOf(page, 'Research');
    await expect(menu).toBeVisible();
    await expect(menu.locator('[data-expand]:visible')).toHaveCount(0);
    const nintendo = menu.locator(`a[href$="/${NINTENDO}"]`);
    await nintendo.click();
    await expect(page).toHaveURL(new RegExp(`/${NINTENDO}$`));
  });
  test('in a folded bar the pointer opens no menu, and a click on its button or the focus does', async ({ page }) => {
    await page.setViewportSize({ width: 700, height: 740 });
    await page.goto('guide/');
    await sectionLink(page, 'Research').hover();
    await caret(page, 'Research').hover();
    // Nothing tells that a menu will not open, so what the pointer is over is read, and then the menus.
    expect(await caret(page, 'Research').evaluate((button) => button.matches(':hover'))).toBe(true);
    await expect(page.locator('.menu:visible')).toHaveCount(0);
    const before = await caret(page, 'Research').boundingBox();
    await caret(page, 'Research').click();
    await expect(menuOf(page, 'Research')).toBeVisible();
    expect(await caret(page, 'Research').boundingBox()).toEqual(before);
    await page.locator('main h1').click();
    await expect(page.locator('.menu:visible')).toHaveCount(0);
    await sectionLink(page, 'Research').focus();
    await expect(menuOf(page, 'Research')).toBeVisible();
  });
});
