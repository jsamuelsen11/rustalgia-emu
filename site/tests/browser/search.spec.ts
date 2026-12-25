/** The search dialog: an exact identifier comes first, whatever Pagefind does. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { BASE } from '../../src/lib/doc-links';
import { expectAccessible } from './axe';

const REQ_42 = 'requirements/platforms/speed-floors/req-0042-run-the-8-and-16-bit-consoles-in-a-quarter-of-a-frame/';

async function search(page: Page, query: string): Promise<Locator> {
  await page.goto('guide/');
  await page.getByRole('button', { name: 'Search', exact: true }).click();
  await page.getByRole('searchbox').fill(query);
  return page.locator('[data-search-results] a');
}

for (const [query, route] of [
  ['REQ-0042', REQ_42],
  ['0009', 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/'],
  ['R2-10', 'research/topics/techniques/r2-10-core-and-frontend/'],
] as const) {
  test(`gives the document of ${query} first`, async ({ page }) => {
    const results = await search(page, query);
    await expect(results.first()).toHaveAttribute('href', `${BASE}/${route}`);
    // Pinned as an identifier, not merely ranked first by Pagefind.
    await expect(results.first()).toContainText('Exact identifier');
  });
}

test('gives an identifier its document when Pagefind cannot load', async ({ page }) => {
  await page.route('**/pagefind/**', (route) => route.abort());
  const results = await search(page, 'REQ-0042');
  await expect(results).toHaveCount(1);
  await expect(results).toHaveAttribute('href', `${BASE}/${REQ_42}`);
});

test('shows an identifier before Pagefind answers, and keeps focus on it when the rest arrives', async ({ page }) => {
  let release = (): void => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route('**/pagefind/**', async (route) => {
    await released;
    await route.continue();
  });
  const results = await search(page, 'REQ-0042');
  await expect(results).toHaveCount(1);
  await page.keyboard.press('ArrowDown');
  await expect(results.first()).toBeFocused();
  release();
  await expect(results.nth(1)).toBeVisible();
  await expect(results.first()).toBeFocused();
  await expect(results.first()).toHaveAttribute('href', `${BASE}/${REQ_42}`);
});

test('takes an identifier away when the next query has none, before Pagefind answers', async ({ page }) => {
  // Never answered: the requests hang until the page closes.
  await page.route('**/pagefind/**', () => undefined);
  const results = await search(page, 'REQ-0042');
  await expect(results).toHaveCount(1);
  await page.getByRole('searchbox').fill('save states');
  await expect(results).toHaveCount(0);
});

test('says when the index cannot load, keeps an identifier, and searches once the index is back', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  // Pagefind's scripts load; the files of its index do not.
  const index = /\/pagefind\/(?!pagefind(-worker)?\.js)/;
  await page.route(index, (route) => route.abort());
  const results = await search(page, 'REQ-0042');
  const status = page.locator('[data-search-status]');
  const unavailable = 'Full-text search is not available on this page.';
  await expect(status).toHaveText(unavailable);
  await expect(results).toHaveCount(1);
  await page.getByRole('searchbox').fill('save states');
  await expect(results).toHaveCount(0);
  await expect(status).toHaveText(unavailable);
  expect(errors).toEqual([]);
  await page.unroute(index);
  await page.getByRole('searchbox').fill('save state');
  await expect(results.first()).toBeVisible();
});

test('has no accessibility fault with its results open', async ({ page }) => {
  const results = await search(page, 'emulator');
  await expect(results.locator('mark').first()).toBeVisible();
  await expectAccessible(page);
});

test('returns the focus to the button that was clicked, also where a click does not focus one', async ({ page }) => {
  await page.goto('404.html');
  // Safari does not focus a button that is clicked. Here a cancelled press has the same effect.
  await page.evaluate(() => {
    document.addEventListener('mousedown', (event) => {
      event.preventDefault();
    });
  });
  const dialog = page.getByRole('dialog');
  for (const button of [
    page.getByRole('main').getByRole('button'),
    page.getByRole('button', { name: 'Search', exact: true }),
  ]) {
    await button.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  }
});
