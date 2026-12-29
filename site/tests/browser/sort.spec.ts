/** The index tables: sorting by any column, and the order and the filter in the page's address. */
import { expect, test, type Locator, type Page } from '@playwright/test';
import { STATUSES } from '../../src/lib/status';
import { expectAccessible } from './axe';

const PAGES = ['requirements/', 'adr/', 'research/', 'roadmap/'];

const rows = (page: Page) => page.locator('[data-index] tbody tr:visible');
const text = (page: Page) => page.getByRole('searchbox', { name: 'Filter by text' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Status' });
const sortBy = (page: Page) => page.getByRole('combobox', { name: 'Sort by' });
const reset = (page: Page) => page.locator('[data-index-filter]').getByRole('button', { name: 'Reset' });
const direction = (page: Page) => page.locator('[data-index-direction]');
const count = (page: Page) => page.locator('[data-index]').getByRole('status');
const heading = (page: Page, label: string) => page.locator('[data-index] th').getByRole('button', { name: label });

/** The links of the rows a reader sees, in order: they tell the rows apart. */
const links = (page: Page) =>
  rows(page)
    .locator('a')
    .evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute('href') ?? ''));

interface Row {
  link: string;
  cells: string[];
}

/** The columns and rows as the page has them. Call it before anything is sorted. */
async function read(page: Page) {
  // The script has run once the filter shows; with scripts off it never does.
  await expect(page.locator('[data-index-filter]')).toBeVisible();
  return page.locator('[data-index] table').evaluate((table: HTMLTableElement) => ({
    columns: [...table.querySelectorAll('th')].map((th) => ({
      label: th.textContent.trim(),
      key: th.dataset['key'] ?? '',
      shown: th.offsetParent !== null,
    })),
    rows: [...table.querySelectorAll<HTMLTableRowElement>('tbody tr')].map((tr) => ({
      link: tr.querySelector('a')?.getAttribute('href') ?? '',
      cells: [...tr.cells].map((td) => td.dataset['value'] ?? td.textContent.trim()),
    })),
  }));
}

const rankIn = (order: readonly string[]) => (a: string, b: string) => order.indexOf(a) - order.indexOf(b);
const numbers = new Intl.Collator('en', { numeric: true });
const words = new Intl.Collator('en');

/** How a column compares, said again here, so that the test does not use the code it checks. */
function comparison(key: string): (a: string, b: string) => number {
  if (key === 'priority') return rankIn(['must', 'should', 'could']);
  if (key === 'kind') return rankIn(['functional', 'quality', 'constraint']);
  if (key === 'status') return rankIn(STATUSES);
  if (key === 'id' || key === 'progress') return (a, b) => numbers.compare(a, b);
  // Dates are written year first, so their order as words is their order in time.
  return (a, b) => words.compare(a, b);
}

/** The links in the order a column should give: empty cells last, and ties as built. */
function expected(built: Row[], column: number, key: string, sign: 1 | -1) {
  const compare = comparison(key);
  return built
    .toSorted((a, b) => {
      const [x, y] = [a.cells[column] ?? '', b.cells[column] ?? ''];
      if (x === '' || y === '') return Number(x === '') - Number(y === '');
      return sign * compare(x, y);
    })
    .map((row) => row.link);
}

for (const route of PAGES) {
  test(`sorts ${route} by every heading that shows, both ways`, async ({ page }) => {
    await page.goto(route);
    const { columns, rows: built } = await read(page);
    expect(columns.filter((column) => column.shown).length).toBeGreaterThan(2);
    for (const [column, { label, key, shown }] of columns.entries()) {
      if (!shown) continue;
      for (const [sort, sign] of [
        ['ascending', 1],
        ['descending', -1],
      ] as const) {
        await heading(page, label).click();
        const sortedHeading = page.locator('[data-index] th[aria-sort]');
        await expect(sortedHeading).toHaveCount(1);
        await expect(sortedHeading).toHaveAttribute('aria-sort', sort);
        await expect(sortedHeading).toHaveAttribute('data-key', key);
        expect(await links(page), `${label}, ${sort}`).toEqual(expected(built, column, key, sign));
      }
    }
  });
}

test('puts must before should, and identifiers in the order of their numbers', async ({ page }) => {
  await page.goto('requirements/');
  const { columns, rows: built } = await read(page);
  if (columns.some((column) => column.key === 'priority' && column.shown)) {
    await heading(page, 'Priority').click();
  } else {
    await sortBy(page).selectOption('priority');
  }
  await expect(rows(page).first().locator('td.priority')).toHaveText('must');

  await heading(page, 'Id').click();
  const column = columns.findIndex(({ key }) => key === 'id');
  const ids = built.map((row) => row.cells[column] ?? '').toSorted((a, b) => numbers.compare(a, b));
  await expect(rows(page).locator('td.id')).toHaveText(ids);
});

test('keeps the order and the filter in the address', async ({ page }) => {
  await page.goto('requirements/');
  const total = await rows(page).count();
  const chosen = (await rows(page).first().getAttribute('data-status')) ?? '';
  await heading(page, 'Id').click();
  await expect(count(page)).toHaveText(`${String(total)} of ${String(total)}, by id, ascending`);
  await heading(page, 'Id').click();
  await status(page).selectOption(chosen);
  await text(page).fill('REQ');
  const shown = await rows(page).count();
  // The line named the order when it changed, and a filter does not change it.
  await expect(count(page)).toHaveText(`${String(shown)} of ${String(total)}`);
  const address = new URL(page.url());
  expect([...address.searchParams]).toEqual([
    ['sort', 'id'],
    ['dir', 'desc'],
    ['q', 'REQ'],
    ['status', chosen],
  ]);
  const order = await links(page);

  // The address alone brings the table back, in a fresh tab, where the order is new and is named.
  const message = `${String(shown)} of ${String(total)}, by id, descending`;
  const other = await page.context().newPage();
  await other.goto(address.href);
  await expect(count(other)).toHaveText(message);
  await expect(text(other)).toHaveValue('REQ');
  await expect(status(other)).toHaveValue(chosen);
  expect(await links(other)).toEqual(order);
  await other.close();

  // And "Back" from a document does.
  await rows(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/req-\d+-/);
  await page.goBack();
  await expect(count(page)).toHaveText(message);
  expect(await links(page)).toEqual(order);
});

test('names the order of dates by their age', async ({ page }) => {
  await page.goto('adr/?sort=date&dir=desc');
  const total = await rows(page).count();
  await expect(count(page)).toHaveText(`${String(total)} of ${String(total)}, by date, newest first`);
  await page.goto('adr/?sort=date');
  await expect(count(page)).toHaveText(`${String(total)} of ${String(total)}, by date, oldest first`);
});

test('restores the built order and clears the address on "Reset"', async ({ page }) => {
  await page.goto('research/');
  const built = await links(page);
  const total = built.length;
  await heading(page, 'Title').click();
  await text(page).fill('a');
  const chosen = (await rows(page).first().getAttribute('data-status')) ?? '';
  expect(chosen).not.toBe('');
  await status(page).selectOption(chosen);
  await expect(status(page)).toHaveValue(chosen);
  expect(await links(page)).not.toEqual(built);
  await reset(page).click();
  await expect(count(page)).toHaveText(`${String(total)} of ${String(total)}`);
  await expect(text(page)).toHaveValue('');
  await expect(status(page)).toHaveValue('');
  await expect(page.locator('[data-index] th[aria-sort]')).toHaveCount(0);
  expect(await links(page)).toEqual(built);
  expect(new URL(page.url()).search).toBe('');
});

test('takes no notice of parameters it does not know', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('adr/');
  const built = await links(page);
  await page.goto('adr/?sort=nope&dir=sideways&status=nope');
  await expect(count(page)).toHaveText(`${String(built.length)} of ${String(built.length)}`);
  await expect(status(page)).toHaveValue('');
  await expect(page.locator('[data-index] th[aria-sort]')).toHaveCount(0);
  expect(await links(page)).toEqual(built);
  expect(errors).toEqual([]);
});

test('sorts by a hidden column from the "Sort by" list of a phone', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('phone'), 'only a narrow table hides columns');
  await page.goto('requirements/');
  const { columns, rows: built } = await read(page);
  expect(columns.filter((column) => !column.shown).length).toBeGreaterThan(0);
  await expect(sortBy(page).locator('option')).toHaveText(['default order', ...columns.map((column) => column.label)]);
  // The built order has no direction to turn.
  await expect(direction(page)).toBeDisabled();
  /** What tells a reader whether a button can be pressed, once any change of colour is finished. */
  const look = (button: Locator) =>
    button.evaluate(async (element) => {
      await Promise.all(element.getAnimations().map((animation) => animation.finished));
      const { color, cursor, boxShadow } = getComputedStyle(element);
      return { color, cursor, boxShadow };
    });
  const live = await look(reset(page));
  const dead = await look(direction(page));
  expect(live.cursor).toBe('pointer');
  expect(dead.cursor).toBe('default');
  expect(dead.color).not.toBe(live.color);
  expect(dead.boxShadow).not.toBe(live.boxShadow);
  // Under the pointer the live one changes and the disabled one does not.
  await reset(page).hover();
  expect(await look(reset(page))).not.toEqual(live);
  await direction(page).hover();
  expect(await look(direction(page))).toEqual(dead);

  const column = columns.findIndex(({ key }) => key === 'date');
  await sortBy(page).selectOption({ label: 'Date' });
  await expect(direction(page)).toHaveText('Oldest first');
  expect(await links(page)).toEqual(expected(built, column, 'date', 1));
  await direction(page).click();
  await expect(direction(page)).toHaveText('Newest first');
  await expect(count(page)).toHaveText(/, by date, newest first$/);
  expect(await links(page)).toEqual(expected(built, column, 'date', -1));
  await expectAccessible(page);

  await sortBy(page).selectOption({ label: 'default order' });
  expect(await links(page)).toEqual(built.map((row) => row.link));
  expect(new URL(page.url()).search).toBe('');
});

test('needs no "Sort by" list where every heading shows', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('wide'), 'only a wide table shows every column');
  await page.goto('adr/?sort=date&dir=desc');
  await expect(sortBy(page)).toBeHidden();
  await expect(direction(page)).toBeHidden();
  await expectAccessible(page);
});

for (const panel of ['sidebar', 'outline']) {
  test(`hides two columns beside both panels, until the ${panel} closes`, async ({ page }, info) => {
    test.skip(!info.project.name.endsWith('wide'), 'only a wide screen has side panels beside the table');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('requirements/');
    const date = page.locator('[data-index] th.date');
    const category = page.locator('[data-index] th.category');
    await expect(date).toBeHidden();
    await expect(category).toBeHidden();
    for (const label of ['Category', 'Date']) {
      await expect(sortBy(page).locator('option', { hasText: label })).toHaveCount(1);
    }
    await sortBy(page).selectOption({ label: 'Category' });
    await expect(count(page)).toHaveText(/, by category, ascending$/);
    await sortBy(page).selectOption({ label: 'Date' });
    await expect(count(page)).toHaveText(/, by date, oldest first$/);

    // A hidden column is still text to filter by.
    const all = await rows(page).count();
    await text(page).fill('emulation');
    await expect.poll(() => rows(page).count()).toBeLessThan(all);
    const found = await rows(page).locator('td.category').allTextContents();
    expect(found.map((value) => value.trim())).toContain('emulation');
    // No title or other cell need hold the word: every row of the category is among those found.
    const inCategory = page.locator('[data-index] tbody tr:has(td.category:text-is("emulation"))');
    await expect(rows(page).and(inCategory)).toHaveCount(await inCategory.count());

    await page.evaluate((name) => {
      localStorage.setItem(name, 'closed');
    }, panel);
    await page.reload();
    await expect(date).toBeVisible();
    await expect(category).toBeVisible();
    await expect(sortBy(page)).toBeHidden();
  });
}

test('leaves a title room in a table with one panel closed', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('wide'), 'only a wide screen has side panels beside the table');
  for (const panel of ['sidebar', 'outline']) {
    await page.goto('requirements/');
    await page.evaluate((name) => {
      localStorage.clear();
      localStorage.setItem(name, 'closed');
    }, panel);
    await page.reload();
    await expect(page.locator('[data-index-filter]')).toBeVisible();
    for (const width of [1024, 1100, 1200, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const title = page.locator('[data-index] th.title');
      // 14rem, about 30 characters.
      await expect
        .poll(async () => (await title.boundingBox())?.width, `the ${panel} closed at ${String(width)}`)
        .toBeGreaterThanOrEqual(224);
      // Either every heading shows, or the list sorts by those that do not.
      await expect(sortBy(page)).toBeVisible({ visible: !(await page.locator('[data-index] th.date').isVisible()) });
    }
  }
});

test('has plain headings and the built order without scripts', async ({ page, browser, baseURL }) => {
  await page.goto('adr/');
  const built = await links(page);
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '' });
  const plain = await context.newPage();
  await plain.goto('adr/?sort=title&q=zzz');
  await expect(plain.locator('[data-index] th').first()).toBeVisible();
  await expect(plain.locator('[data-index] th button')).toHaveCount(0);
  expect(await links(plain)).toEqual(built);
  await context.close();
});
