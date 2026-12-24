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

test('has no accessibility fault with its results open', async ({ page }) => {
  const results = await search(page, 'emulator');
  await expect(results.locator('mark').first()).toBeVisible();
  await expectAccessible(page);
});
