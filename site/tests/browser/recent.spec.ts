/** The landing page's "Recently changed" list: day by day, in a window counted back from the reader's day. */
import { expect, type Page, test } from '@playwright/test';
import { load } from 'cheerio';
import { BASE } from '../../src/lib/doc-links';
import { daysBefore } from '../../src/lib/recent-window';
import { expectAccessible } from './axe';

const DAY = 86_400_000;

// The reader's day is then the day of the time a test sets.
test.use({ timezoneId: 'UTC' });

const part = (page: Page) => page.locator('[data-part="recent"]');
const box = (page: Page) => page.getByRole('region', { name: 'Recently changed documents' });
const days = (page: Page) => part(page).locator('details[data-day]');
const shownDays = (page: Page) => part(page).locator('details[data-day]:visible');
const count = (page: Page) => part(page).getByRole('status');
const select = (page: Page) => page.getByRole('combobox', { name: 'Show the last' });
const wider = (page: Page) => part(page).getByRole('button');

const openAll = (page: Page) =>
  days(page).evaluateAll((all) => {
    for (const day of all) {
      day.setAttribute('open', '');
    }
  });

/** Every written day and the number of its entries, newest first. */
const written = (page: Page) =>
  days(page).evaluateAll((all) =>
    all.map((day) => ({ day: day.getAttribute('data-day') ?? '', entries: day.querySelectorAll('li').length })),
  );

/** Opens the landing page as a reader would whose day is `after` days after that of the newest document. */
async function visit(page: Page, after = 0): Promise<string> {
  await page.goto('');
  const newest = (await days(page).first().getAttribute('data-day')) ?? '';
  await page.clock.setFixedTime(new Date(Date.parse(`${newest}T12:00:00Z`) + after * DAY));
  await page.reload();
  return newest;
}

/** The newest of the days below, and the reader's day. */
const OWN_TODAY = '2026-06-30';
/**
 * How many days before it each one lies, and how many documents it has. There are days in and out of each window, and
 * the third is where the eight newest documents end, part-way.
 */
const OWN_DAYS = [
  { before: 0, entries: 3 },
  { before: 3, entries: 3 },
  { before: 6, entries: 4 },
  { before: 12, entries: 2 },
  { before: 25, entries: 3 },
  { before: 60, entries: 2 },
];

/**
 * Opens the landing page with the days above in place of the built ones, `after` days after the newest, so that the
 * dates of the documents make no difference. The entries and the markup of a day are the built ones.
 */
async function visitOwnDays(page: Page, after = 0): Promise<string> {
  await page.route(
    (url) => url.pathname === `${BASE}/`,
    async (route) => {
      const response = await route.fetch();
      const $ = load(await response.text());
      const built = $('[data-recent-box] details[data-day]');
      const items = built.find('li').toArray();
      expect(items.length, 'the page has entries to use').toBeGreaterThan(0);
      const list = $('[data-recent-box]').empty();
      let used = 0;
      for (const { before, entries } of OWN_DAYS) {
        const date = new Date(Date.parse(OWN_TODAY) - before * DAY).toISOString().slice(0, 10);
        const day = built.first().clone();
        day.attr('data-day', date);
        day.find('summary time').attr('datetime', date).text(date);
        if (before > 0) {
          day.removeAttr('open');
        }
        const documents = day.find('ul').empty();
        for (let entry = 0; entry < entries; entry += 1) {
          const item = $(items[used % items.length]).clone();
          // Each entry has an address of its own, so that a test can tell them apart.
          item.find('a').attr('href', `#entry-${String(used)}`);
          documents.append(item);
          used += 1;
        }
        list.append(day);
      }
      await route.fulfill({ response, body: $.html() });
    },
  );
  await page.clock.setFixedTime(new Date(Date.parse(`${OWN_TODAY}T12:00:00Z`) + after * DAY));
  await page.goto('');
  await expect(days(page)).toHaveCount(OWN_DAYS.length);
  return OWN_TODAY;
}

/** The written days at most `window` days before `today`, and the count line they call for. */
async function inside(page: Page, today: string, window: number) {
  const found = (await written(page)).filter(({ day }) => daysBefore(today, day) <= window);
  const entries = found.reduce((sum, day) => sum + day.entries, 0);
  const noun = entries === 1 ? 'document' : 'documents';
  return { days: found.map(({ day }) => day), line: `${String(entries)} ${noun} in the last ${String(window)} days` };
}

const shownNames = (page: Page) => shownDays(page).evaluateAll((all) => all.map((day) => day.getAttribute('data-day')));

function errorsOf(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  return errors;
}

test('shows the days of the last week, and says how many documents they hold', async ({ page }) => {
  const today = await visitOwnDays(page);
  await expect(select(page)).toHaveValue('7');
  const week = await inside(page, today, 7);
  // Some days are older than a week, so some are left out.
  expect((await written(page)).length).toBeGreaterThan(week.days.length);
  expect(await shownNames(page)).toEqual(week.days);
  await expect(count(page)).toHaveText(week.line);
  await expect(wider(page)).toHaveCount(0);
});

test('opens the newest day only, and each summary gives its day and its count', async ({ page }) => {
  await visit(page);
  const all = await written(page);
  expect(all.length).toBeGreaterThan(1);
  await expect(days(page).first()).toHaveAttribute('open', '');
  await expect(part(page).locator('details[data-day][open]')).toHaveCount(1);
  await expect(days(page).locator('summary')).toHaveText(
    all.map(({ day, entries }) => `${day} · ${String(entries)} ${entries === 1 ? 'document' : 'documents'}`),
  );
  await expect(days(page).first().locator('summary time')).toHaveAttribute('datetime', all[0]?.day ?? 'none');
});

test('shows a wider window when one is chosen, and holds the choice after a reload', async ({ page }) => {
  const today = await visitOwnDays(page);
  const week = await inside(page, today, 7);
  const month = await inside(page, today, 30);
  expect(month.days.length).toBeGreaterThan(week.days.length);
  await select(page).selectOption({ label: '30 days' });
  for (const when of ['at once', 'after a reload']) {
    if (when === 'after a reload') {
      await page.reload();
    }
    await expect(select(page), when).toHaveValue('30');
    expect(await shownNames(page), when).toEqual(month.days);
    await expect(count(page), when).toHaveText(month.line);
  }
});

test('offers the next wider window when a window holds nothing, and lists the eight newest', async ({ page }) => {
  await visitOwnDays(page, 200);
  const eight = (
    await part(page)
      .locator('li a')
      .evaluateAll((all) => all.map((link) => link.getAttribute('href')))
  ).slice(0, 8);
  expect(eight).toHaveLength(8);
  for (const [window, next] of [
    [7, 14],
    [14, 30],
    [30, 90],
    [90, undefined],
  ] as const) {
    await expect(select(page)).toHaveValue(String(window));
    await expect(count(page)).toHaveText(`Nothing changed in the last ${String(window)} days.`);
    await expect(shownDays(page).first()).toHaveAttribute('open', '');
    // A closed day hides its entries, so each is opened to see what the reader can see of it.
    await openAll(page);
    const links = part(page).locator('li:visible a');
    await expect(links).toHaveCount(8);
    expect(await links.evaluateAll((all) => all.map((link) => link.getAttribute('href')))).toEqual(eight);
    // The counts of the summaries are those of the entries seen under them.
    let cut = false;
    for (const day of await shownDays(page).all()) {
      const seen = await day.locator('li:visible').count();
      await expect(day.locator('summary')).toContainText(`· ${String(seen)} document`);
      cut ||= (await day.locator('li').count()) > seen;
    }
    // Only a day the floor cuts part-way tests that a hidden entry is not seen.
    expect(cut, 'the floor of eight cuts no day part-way').toBe(true);
    if (next === undefined) {
      await expect(wider(page)).toHaveCount(0);
    } else {
      await wider(page)
        .filter({ hasText: `Show ${String(next)} days` })
        .click();
      // The button that was pressed is gone or changed, so the focus goes to the list of windows.
      await expect(select(page)).toBeFocused();
    }
  }
});

test('shows every entry of a day again once a window holds something', async ({ page }) => {
  await visit(page, 20);
  await expect(count(page)).toHaveText('Nothing changed in the last 7 days.');
  await select(page).selectOption({ label: '30 days' });
  const all = await written(page);
  await expect(part(page).locator('li[hidden]')).toHaveCount(0);
  await expect(days(page).first().locator('summary')).toContainText(`· ${String(all[0]?.entries)} `);
});

test('counts back from the day where the reader is, not from that of another zone', async ({ browser, baseURL }) => {
  // Fourteen hours ahead of UTC: noon UTC is already the next day there.
  const context = await browser.newContext({ timezoneId: 'Pacific/Kiritimati', ...(baseURL ? { baseURL } : {}) });
  const page = await context.newPage();
  await visit(page, 7);
  await expect(count(page)).toHaveText('Nothing changed in the last 7 days.');
  await context.close();
});

test('takes a stored value that is not a window as the default, without an error', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    localStorage.setItem('recent-days', '3');
  });
  const today = await visit(page);
  await expect(select(page)).toHaveValue('7');
  await expect(count(page)).toHaveText((await inside(page, today, 7)).line);
  expect(errors).toEqual([]);
});

test('works without an error when storage is blocked', async ({ page }) => {
  const errors = errorsOf(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  const today = await visit(page);
  await select(page).selectOption({ label: '30 days' });
  await expect(count(page)).toHaveText((await inside(page, today, 30)).line);
  expect(errors).toEqual([]);
});

test('scrolls in a box that a keyboard can reach, and is accessible', async ({ page }) => {
  await visit(page);
  await select(page).selectOption({ label: '90 days' });
  await openAll(page);
  const [scroll, client] = await box(page).evaluate((element) => [element.scrollHeight, element.clientHeight]);
  expect(scroll).toBeGreaterThan(client);
  await expect(box(page)).toHaveAttribute('tabindex', '0');
  await box(page).focus();
  await expect(box(page)).toBeFocused();
  await page.keyboard.press('PageDown');
  await expect.poll(() => box(page).evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expectAccessible(page);
});

test('has an edge where forced colours take its frame away', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('');
  await expect(box(page)).toHaveCSS('border-top-width', '1px');
  await expect(box(page)).toHaveCSS('border-top-style', 'solid');
});

test('takes the focus only while there is something to scroll', async ({ page }) => {
  // Long after the newest document only the eight are listed, over one day or up to eight, as their dates fall.
  await visit(page, 200);
  // Only the newest day is open, and it may hold too few of the eight to overflow; all eight open do.
  await openAll(page);
  await expect(box(page)).toHaveAttribute('tabindex', '0');
  // So that the dates make no difference, every day but the first is hidden and that one closed: one line is left.
  const hidden = await page.evaluate(() => {
    const [first, ...others] = document.querySelectorAll<HTMLDetailsElement>('[data-part="recent"] details[data-day]');
    first?.removeAttribute('open');
    const shown = others.filter((day) => !day.hidden);
    for (const day of shown) {
      day.hidden = true;
    }
    return shown.map((day) => day.getAttribute('data-day') ?? '');
  });
  await expect(box(page)).not.toHaveAttribute('tabindex');
  // All eight again, which overflow the box however they are split into days.
  for (const day of hidden) {
    await part(page)
      .locator(`details[data-day="${day}"]`)
      .evaluate((element) => {
        element.removeAttribute('hidden');
      });
  }
  await openAll(page);
  await expect(box(page)).toHaveAttribute('tabindex', '0');
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('shows every written day, with no window control, in the scrolling box', async ({ page }) => {
    await page.goto('');
    await expect(select(page)).toBeHidden();
    await expect(shownDays(page)).toHaveCount(await days(page).count());
    await expect(days(page).first()).toHaveAttribute('open', '');
    const [scroll, client] = await box(page).evaluate((element) => [element.scrollHeight, element.clientHeight]);
    expect(scroll).toBeGreaterThan(client);
  });
});
