/** Scans pages with axe. `A11Y_ALL=1` scans every page in dist/ in place of `PAGES`, which takes several minutes. */
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { globSync } from 'tinyglobby';
import { expectAccessible } from './axe';

/** One page or more of each kind, by its address under the site's base. */
const PAGES = [
  // The landing page.
  '',
  '404.html',
  'guide/',
  'adr/',
  'requirements/',
  'research/',
  'roadmap/',
  'roadmap/research/',
  'glossary/terms/',
  'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/',
  'research/topics/rust-stack/r4-02-rust-with-swift/',
  // On a phone it has a table wider than the screen.
  'research/emulators/sega/r1-52-flycast/',
  // It has highlighted code with comments.
  'research/spikes/r5-02-binding-costs/',
  'requirements/emulation/consoles-and-models/req-0005-emulate-the-game-boy/',
  'designs/2026-12-23-docs-site-design/',
];

function everyPage(): string[] {
  const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
  return globSync('**/*.html', { cwd: dist })
    .map((file) => file.replace(/(^|\/)index\.html$/, '$1'))
    .sort();
}

for (const route of process.env['A11Y_ALL'] === '1' ? everyPage() : PAGES) {
  test(`has no accessibility fault: /${route}`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expectAccessible(page);
  });
}

test('has no accessibility fault with the list of citing documents open: /adr/0006', async ({ page }) => {
  await page.goto('adr/0006-read-sources-by-tier-under-a-compatibility-test/');
  await page.locator('.cited-by details > summary').click();
  await expect(page.locator('.cited-by details')).toHaveAttribute('open', '');
  await expectAccessible(page);
});
