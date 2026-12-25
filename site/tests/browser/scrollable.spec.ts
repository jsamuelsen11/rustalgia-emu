/** A keyboard can reach and scroll a table or a diagram that is wider than its box; one that fits is passed by. */
import { expect, test } from '@playwright/test';
import { diagramsDrawn } from './axe';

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
  await page.goto('research/topics/rust-stack/r4-02-rust-with-swift/');
  await diagramsDrawn(page);
  const region = page.getByRole('region', { name: /^Diagram 1: ./ });
  await expect(region).toHaveCount(0);
  // Mermaid shrinks its drawings to fit, so the test widens one.
  const style = await page.addStyleTag({ content: '.prose pre.mermaid > svg { min-width: 100rem; }' });
  await expect(region).toHaveAttribute('tabindex', '0');
  await style.evaluate((element) => {
    (element as unknown as HTMLStyleElement).remove();
  });
  await expect(region).toHaveCount(0);
  await expect(page.locator('.prose pre.mermaid[tabindex], .prose pre.mermaid[aria-label]')).toHaveCount(0);
});
