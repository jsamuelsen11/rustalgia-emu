/** The outline marks the section being read. */
import { expect, test } from '@playwright/test';
import { diagramsDrawn } from './axe';

test('marks the last entry when the page is scrolled to the end', async ({ page }) => {
  // Its last section is short, so its heading never reaches the upper part of the screen.
  await page.goto('adr/0002-license-under-gpl-3-0-or-later/');
  // Drawing a diagram changes the page's height, which would move the end.
  await diagramsDrawn(page);
  const links = page.locator('.outline a');
  await expect(links.last()).not.toHaveAttribute('aria-current');
  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect(links.last()).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('.outline a[aria-current]')).toHaveCount(1);
});
