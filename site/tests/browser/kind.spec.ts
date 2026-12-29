/** The kind of a requirement: its column, its list, its place in the address, and on the requirement's page. */
import { readdirSync, readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './axe';

const KINDS = ['functional', 'quality', 'constraint'];

const rows = (page: Page) => page.locator('[data-index] tbody tr:visible');
const kindList = (page: Page) => page.getByRole('combobox', { name: 'Kind' });
const count = (page: Page) => page.locator('[data-index]').getByRole('status');
const total = (page: Page) => page.locator('[data-index] tbody tr').count();

test('has a "Kind" column between the category and the priority', async ({ page }) => {
  await page.goto('requirements/');
  const keys = await page.locator('[data-index] th').evaluateAll((cells) => cells.map((cell) => cell.dataset['key']));
  expect(keys).toEqual(['id', 'title', 'category', 'kind', 'priority', 'status', 'date']);
  const values = await page.locator('[data-index] td.kind').allTextContents();
  expect(values).toHaveLength(await total(page));
  expect([...new Set(values.map((value) => value.trim()))].toSorted()).toEqual(KINDS.toSorted());
});

test('narrows the requirements by kind, and "Reset" clears it', async ({ page }) => {
  await page.goto('requirements/');
  const all = await total(page);
  const built = await page.locator('[data-index] td.kind').allTextContents();
  const counted = (kind: string) => built.filter((value) => value.trim() === kind).length;
  await expect(kindList(page).locator('option')).toHaveText([
    `any (${String(all)})`,
    ...KINDS.map((kind) => `${kind} (${String(counted(kind))})`),
  ]);
  for (const kind of KINDS) {
    await kindList(page).selectOption(kind);
    const wanted = counted(kind);
    await expect(rows(page)).toHaveCount(wanted);
    await expect(count(page)).toHaveText(`${String(wanted)} of ${String(all)}`);
    expect([...new URL(page.url()).searchParams]).toEqual([['kind', kind]]);
  }
  await expectAccessible(page);
  await page.locator('[data-index-filter]').getByRole('button', { name: 'Reset' }).click();
  await expect(kindList(page)).toHaveValue('');
  await expect(count(page)).toHaveText(`${String(all)} of ${String(all)}`);
  expect(new URL(page.url()).search).toBe('');
});

test('narrows by the kind together with the status and the text', async ({ page }) => {
  await page.goto('requirements/?kind=constraint');
  const links = page.locator('[data-index] tbody tr:visible a');
  const ofKind = await links.count();
  const status = (await rows(page).first().getAttribute('data-status')) ?? '';
  const wanted = await page.locator(`[data-index] tbody tr[data-kind="constraint"][data-status="${status}"]`).count();
  await page.getByRole('combobox', { name: 'Status' }).selectOption(status);
  await expect(rows(page)).toHaveCount(wanted);
  await expect(page.locator(`[data-index] tbody tr:visible:not([data-status="${status}"])`)).toHaveCount(0);
  await expect(page.locator('[data-index] tbody tr:visible:not([data-kind="constraint"])')).toHaveCount(0);

  await page.getByRole('combobox', { name: 'Status' }).selectOption('');
  const id = (await rows(page).first().locator('td.id').textContent())?.trim() ?? '';
  await page.getByRole('searchbox', { name: 'Filter by text' }).fill(id);
  await expect(rows(page).locator('td.id')).toHaveText([id]);
  expect(ofKind).toBeGreaterThan(1);
  // The same text finds nothing under another kind.
  await kindList(page).selectOption('functional');
  await expect(rows(page).filter({ has: page.locator('td.id', { hasText: id }) })).toHaveCount(0);
});

test('keeps the kind in the address, and after "Back"', async ({ page }) => {
  await page.goto('requirements/?kind=constraint');
  await expect(kindList(page)).toHaveValue('constraint');
  const shown = await rows(page).count();
  expect(shown).toBeLessThan(await total(page));
  await expect(count(page)).toHaveText(`${String(shown)} of ${String(await total(page))}`);
  await rows(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/req-\d+-/);
  await page.goBack();
  await expect(page).toHaveURL('requirements/?kind=constraint');
  await expect(kindList(page)).toHaveValue('constraint');
  await expect(rows(page)).toHaveCount(shown);
});

test('takes no notice of a kind it does not know', async ({ page }) => {
  await page.goto('requirements/?kind=nonsense');
  const all = await total(page);
  await expect(count(page)).toHaveText(`${String(all)} of ${String(all)}`);
  await expect(kindList(page)).toHaveValue('');
  await expect(kindList(page).locator('option:checked')).toHaveText(/^any \(/);
});

test('offers no kind on an index whose rows have none', async ({ page }) => {
  await page.goto('adr/?kind=quality');
  await expect(page.locator('[data-index-filter]')).toBeVisible();
  await expect(kindList(page)).toHaveCount(0);
  const all = await total(page);
  await expect(count(page)).toHaveText(`${String(all)} of ${String(all)}`);
});

test('shows the kinds and no list without scripts', async ({ browser, baseURL, viewport }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '', viewport });
  const page = await context.newPage();
  await page.goto('requirements/');
  await expect(page.locator('[data-index-kind]')).toHaveCount(1);
  await expect(page.locator('[data-index-kind]')).toBeHidden();
  await expect(rows(page)).toHaveCount(await total(page));
  // A narrow table hides the column, as it hides the priority.
  if ((viewport?.width ?? 0) >= 1280) {
    await expect(rows(page).first().locator('td.kind')).toBeVisible();
  }
  await context.close();
});

test('leaves a title room beside both panels without scripts', async ({ browser, baseURL }, info) => {
  test.skip(!info.project.name.endsWith('wide'), 'only a wide screen has side panels beside the table');
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: baseURL ?? '',
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  await page.goto('requirements/');
  for (const panel of ['sidebar', 'outline']) {
    await expect(page.locator(`details.${panel} > nav`)).toBeVisible();
  }
  await expect(page.locator('[data-index] th.category')).toBeHidden();
  await expect(page.locator('[data-index] th.date')).toBeHidden();
  // 14rem, about 30 characters.
  expect((await page.locator('[data-index] th.title').boundingBox())?.width).toBeGreaterThanOrEqual(224);
  const scroller = page.locator('[data-index-scroller]');
  expect(await scroller.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  await context.close();
});

test("shows a requirement's kind and priority on its page", async ({ page }) => {
  await page.goto('requirements/?kind=constraint');
  await rows(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/req-\d+-/);
  // A route is the file's path in lower case.
  const route = new URL(page.url()).pathname.replace(/\/$/, '').split('/').slice(-3).join('/');
  const docs = new URL('../../../docs/requirements/', import.meta.url);
  const file = readdirSync(docs, { recursive: true, encoding: 'utf8' }).find((name) =>
    name.toLowerCase().endsWith(`${route}.mdx`),
  );
  const source = readFileSync(new URL(file ?? '', docs), 'utf8');
  const priority = /^priority: (\w+)$/m.exec(source)?.[1] ?? '';
  await expect(page.locator('.meta')).toContainText('Kind: constraint');
  await expect(page.locator('.meta')).toContainText(`Priority: ${priority}`);
});
