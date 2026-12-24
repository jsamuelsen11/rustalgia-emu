/** The page GitHub Pages serves for a wrong address, whatever its depth. `astro preview` serves it too. */
import { expect, test } from '@playwright/test';
import { BASE } from '../../src/lib/doc-links';

const WRONG = 'adr/no-such-folder/deeper/no-such-page/';

test('at a deep wrong address its files load and its links work', async ({ page }) => {
  const failed: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400 && !response.url().endsWith(WRONG)) {
      failed.push(response.url());
    }
  });
  const response = await page.goto(WRONG, { waitUntil: 'networkidle' });
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
  expect(failed).toEqual([]);
  // The site's style sheet applies: the browser's own margin around the page is gone.
  await expect(page.locator('body')).toHaveCSS('margin-top', '0px');
  const main = page.getByRole('main');
  const targets = await main.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  expect(targets).toEqual([`${BASE}/`, `${BASE}/guide/`]);
  for (const target of targets) {
    await main.locator(`a[href="${target ?? ''}"]`).click();
    await expect(page).toHaveURL((url) => url.pathname === target);
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Page not found');
    await page.goBack();
  }
});

test('its button opens search, which finds a document, and takes the focus back', async ({ page }) => {
  await page.goto(WRONG);
  const button = page.getByRole('main').getByRole('button');
  await button.click();
  await page.getByRole('searchbox').fill('REQ-0042');
  const first = page.locator('[data-search-results] a').first();
  await expect(first).toHaveAttribute('href', new RegExp(`^${BASE}/requirements/.*/req-0042-`));
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('it shows no button', async ({ page }) => {
    await page.goto(WRONG);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page not found');
    await expect(page.getByRole('main').getByRole('link')).toHaveCount(2);
    await expect(page.getByRole('button', { name: /^search/i })).toHaveCount(0);
  });
});
