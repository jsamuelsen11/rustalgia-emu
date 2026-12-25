/** The dropdowns of the top bar open at the first press, with a mouse or a finger, on a wide and a narrow screen. */
import { expect, test } from '@playwright/test';

test('opens each dropdown at the first press, and its button stays where it was pressed', async ({ page }, info) => {
  const buttons = page.locator('[data-more]');
  await page.goto('guide/');
  const count = await buttons.count();
  expect(count).toBeGreaterThan(0);
  for (const press of info.project.name.endsWith('phone') ? (['tap', 'click'] as const) : (['click'] as const)) {
    for (let index = 0; index < count; index += 1) {
      await page.goto('guide/');
      const button = buttons.nth(index);
      const before = await button.boundingBox();
      await (press === 'tap' ? button.tap() : button.click());
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await expect(page.locator('.menu:visible')).toHaveCount(1);
      expect(await button.boundingBox()).toEqual(before);
      const beyond = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(beyond).toBeLessThanOrEqual(0);
    }
  }
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('a dropdown opens under the pointer or on focus, and lies above the page', async ({ page }, info) => {
    await page.goto('adr/');
    const entry = page
      .locator('.entry')
      .filter({ has: page.locator('.menu') })
      .first();
    const link = entry.locator('> a');
    await (info.project.name.endsWith('phone') ? link.focus() : link.hover());
    const items = entry.locator('.menu a');
    expect(await items.count()).toBeGreaterThan(5);
    for (const item of await items.all()) {
      // A trial click does everything but the click, and fails when something else would receive it.
      await item.click({ trial: true, timeout: 5_000 });
    }
  });
});
