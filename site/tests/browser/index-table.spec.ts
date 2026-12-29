/** The index tables: the filter, coming back to one, and the two-line rows of a phone. */
import { expect, test, type Page } from '@playwright/test';
import { expectAccessible } from './axe';

/** The rows a reader sees. The first row of the table is its header. */
const rows = (page: Page) => page.locator('[data-index] tbody tr:visible');
const text = (page: Page) => page.getByRole('searchbox', { name: 'Filter by text' });
const status = (page: Page) => page.getByRole('combobox', { name: 'Status' });
const count = (page: Page) => page.locator('[data-index]').getByRole('status');

/** The first row's text in a column, and its status: what a test asks for comes from the page, as documents change. */
const cell = (page: Page, column: 'id' | 'title') => rows(page).first().locator(`td.${column}`).innerText();
const statusOfFirst = async (page: Page) => (await rows(page).first().getAttribute('data-status')) ?? '';

const WIDTHS = [320, 640, 720, 960, 1024, 1280, 1440];

/** How far the table sticks out of its box sideways. */
const excess = (page: Page) =>
  page.locator('[data-index-scroller]').evaluate((element) => element.scrollWidth - element.clientWidth);

test('filters decisions by status, by text, and by both', async ({ page }) => {
  await page.goto('adr/');
  const total = await rows(page).count();
  await expect(count(page)).toHaveText(`${String(total)} of ${String(total)}`);

  await status(page).selectOption('superseded');
  await expect(count(page)).not.toHaveText(`${String(total)} of ${String(total)}`);
  const superseded = await rows(page).count();
  expect(superseded).toBeGreaterThan(0);
  await expect(rows(page).locator('.badge', { hasText: /^\s*superseded\s*$/ })).toHaveCount(superseded);
  await expect(count(page)).toHaveText(`${String(superseded)} of ${String(total)}`);
  // The list gives the same number beside the status.
  await expect(status(page).locator('option:checked')).toHaveText(`superseded (${String(superseded)})`);

  const id = await cell(page, 'id');
  const word = (await cell(page, 'title')).split(/\s+/)[0] ?? '';
  await text(page).fill(`${word.toUpperCase()} ${id}`);
  await expect(rows(page).filter({ hasText: id }).first()).toBeVisible();
  await expect(rows(page).filter({ hasNotText: id })).toHaveCount(0);
  await expect(rows(page).filter({ hasNotText: word })).toHaveCount(0);

  await text(page).fill('zzz');
  await expect(rows(page)).toHaveCount(0);
  await expect(count(page)).toHaveText('No documents match.');

  await text(page).fill('');
  await status(page).selectOption('');
  await expect(rows(page)).toHaveCount(total);
});

test('shows the rows that match its fields after going back to it', async ({ page }) => {
  await page.goto('adr/');
  const total = await rows(page).count();
  const [chosen, id] = [await statusOfFirst(page), await cell(page, 'id')];
  await status(page).selectOption(chosen);
  await text(page).fill(id);
  await expect(rows(page).filter({ hasNotText: id })).toHaveCount(0);
  await expect(count(page)).not.toHaveText(`${String(total)} of ${String(total)}`);
  const shown = await rows(page).allInnerTexts();
  const message = await count(page).innerText();
  await rows(page).first().getByRole('link').click();
  await expect(page).toHaveURL(/\/adr\/\d{4}-/);
  await page.goBack();
  // The address holds what was chosen.
  await expect(page).toHaveURL(`adr/?${new URLSearchParams({ q: id, status: chosen }).toString()}`);
  await expect(text(page)).toHaveValue(id);
  await expect(status(page)).toHaveValue(chosen);
  await expect(count(page)).toHaveText(message);
  expect(await rows(page).allInnerTexts()).toEqual(shown);
});

test('keeps its header in view, and at most 70% of the screen high', async ({ page }) => {
  await page.goto('requirements/');
  const table = page.getByRole('table', { name: 'All requirements' });
  const scroller = page.locator('[data-index-scroller]');
  await rows(page).last().getByRole('link').scrollIntoViewIfNeeded();
  expect(await scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const box = await scroller.boundingBox();
  const header = await table.getByRole('columnheader', { name: 'Title' }).boundingBox();
  const screen = page.viewportSize();
  if (box === null || header === null || screen === null) {
    throw new Error('The table is not on the screen');
  }
  expect(box.height).toBeLessThanOrEqual(screen.height * 0.7 + 1);
  expect(header.y).toBeGreaterThanOrEqual(box.y - 1);
  expect(header.y).toBeLessThan(box.y + 40);
  // The script for wide tables leaves this one alone.
  await expect(page.locator('[data-index] [tabindex]')).toHaveCount(0);
});

test('fits its box sideways at any width, with whole words in its cells', async ({ page }, info) => {
  test.skip(info.project.name !== 'light-wide', 'the test sets the widths itself');
  for (const route of ['requirements/', 'adr/', 'research/', 'roadmap/']) {
    await page.goto(route);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await excess(page), `${route} at ${String(width)}`).toBe(0);
    }
  }
  await page.goto('requirements/');
  // A value of one word is one line high: "emulation" is not cut in two.
  const { found, cut } = await page
    .locator('[data-index] :is(td.category, td.kind, td.priority)')
    .evaluateAll((cells) => {
      const single = cells.filter((element) => /^\w+$/.test(element.textContent.trim()));
      const broken = single.filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return new Set([...range.getClientRects()].map((box) => box.top)).size > 1;
      });
      return { found: single.length, cut: broken.map((element) => element.textContent.trim()) };
    });
  expect(found).toBeGreaterThan(0);
  expect(cut).toEqual([]);
});

test('fits its box sideways whatever words a title has', async ({ page }, info) => {
  test.skip(info.project.name !== 'light-wide', 'the test sets the widths itself');
  await page.goto('requirements/');
  for (const title of [
    'Support internationalization configuration',
    'Replace SetUnhandledExceptionFilterForTheWholeProcess_and_RestoreItAfterwards',
  ]) {
    await rows(page)
      .first()
      .getByRole('link')
      .evaluate((link, words) => {
        link.textContent = words;
      }, title);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      expect(await excess(page), `"${title}" at ${String(width)}`).toBe(0);
    }
  }
});

test('prints every row, and no filter', async ({ page }) => {
  await page.goto('requirements/');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-index-filter]')).toBeHidden();
  const hidden = await page.locator('[data-index-scroller]').evaluate((element) => ({
    overflow: getComputedStyle(element).overflowY,
    below: element.scrollHeight - element.clientHeight,
  }));
  expect(hidden).toEqual({ overflow: 'visible', below: 0 });
});

test('gives a row two lines on a phone, and stays a table', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('phone'), 'only a narrow screen has two-line rows');
  await page.goto('requirements/');
  const row = page.getByRole('table', { name: 'All requirements' }).getByRole('row').nth(1);
  await expect(row.getByRole('cell')).toHaveCount(3);
  const [id, title, badge] = await Promise.all(
    [0, 1, 2].map((position) => row.getByRole('cell').nth(position).boundingBox()),
  );
  if (!id || !title || !badge) {
    throw new Error('The row is not on the screen');
  }
  expect(Math.abs(id.y - badge.y)).toBeLessThan(5);
  expect(title.y).toBeGreaterThanOrEqual(id.y + id.height - 1);
});

test('shows how far each roadmap is in the rows of a phone', async ({ page }, info) => {
  test.skip(!info.project.name.endsWith('phone'), 'only a narrow screen has two-line rows');
  await page.goto('roadmap/');
  const table = page.getByRole('table', { name: 'All roadmaps' });
  await expect(table.getByRole('columnheader')).toHaveText(['Title', 'Progress', 'Status']);
  const all = await rows(page).all();
  expect(all.length).toBeGreaterThan(0);
  for (const row of all) {
    // Read out in this order: the title, the progress in full, the status.
    await expect(row.getByRole('cell')).toHaveCount(3);
    await expect(row.getByRole('cell').nth(0).getByRole('link')).toBeVisible();
    await expect(row.getByRole('cell').nth(1)).toHaveAccessibleName(/^\d+ of \d+ done( · \d+ [a-z]+)*$/);
    await expect(row.getByRole('cell').nth(2).locator('.badge')).toBeVisible();
    const [title, progress, badge] = await Promise.all(
      [0, 1, 2].map((position) => row.getByRole('cell').nth(position).boundingBox()),
    );
    if (!title || !progress || !badge) {
      throw new Error('The row is not on the screen');
    }
    // The progress is beside the status and above the title.
    expect(progress.x + progress.width).toBeLessThanOrEqual(badge.x);
    expect(title.y).toBeGreaterThanOrEqual(progress.y + progress.height - 1);
  }
  // The progress takes at most two lines on the narrowest of the phones.
  await page.setViewportSize({ width: 360, height: 740 });
  const lines = await page
    .locator('[data-index] td.progress')
    .evaluateAll((cells) =>
      cells.map((element) => element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)),
    );
  expect(Math.max(...lines)).toBeLessThanOrEqual(2.1);
  expect(await excess(page)).toBe(0);
  await expectAccessible(page);
});

test('finds a roadmap by the words of its progress', async ({ page }) => {
  await page.goto('roadmap/');
  const progress = (await rows(page).first().locator('td.progress').innerText()).trim();
  await text(page).fill(progress);
  // The words may stand in another row too, so the test asks only for this one.
  await expect(count(page)).toHaveText(/^\d+ of \d+$/);
  await expect(rows(page).filter({ hasText: progress })).not.toHaveCount(0);
});

test('has no accessibility fault with a filter set', async ({ page }) => {
  await page.goto('requirements/');
  await status(page).selectOption(await statusOfFirst(page));
  await text(page).fill('REQ');
  await expect(count(page)).toHaveText(/^\d+ of \d+$/);
  await expect(rows(page).first()).toBeVisible();
  await expectAccessible(page);
});

test('shows every row and no filter without scripts', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL: baseURL ?? '' });
  const page = await context.newPage();
  await page.goto('roadmap/');
  await expect(rows(page)).toHaveCount(await page.locator('[data-index] tbody tr').count());
  await expect(rows(page).first()).toBeVisible();
  await expect(page.locator('[data-index-filter]')).toBeHidden();
  await context.close();
});
