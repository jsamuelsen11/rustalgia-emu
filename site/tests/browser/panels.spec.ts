/** The two side panels of a document: the list of pages on the left, and the outline on the right. */
import { expect, type Page, test } from '@playwright/test';
import { diagramsDrawn, expectAccessible } from './axe';

const ADR = 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/';
/** It has the widest diagrams of the decisions, and one that fits only when the panels are closed. */
const WIDE_DIAGRAMS = 'adr/0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies/';
/** Its title breaks in two very unequal lines when filled, and in two near equal ones when balanced. */
const LONG_TITLE = 'adr/0004-take-contributions-on-the-outbound-licence/';
const PANELS = [
  { name: 'sidebar', hide: 'Hide the list of pages', show: 'Show the list of pages' },
  { name: 'outline', hide: 'Hide the outline', show: 'Show the outline' },
] as const;
type Name = (typeof PANELS)[number]['name'];

const panel = (page: Page, name: Name) => page.locator(`details.${name}`);
const button = (page: Page, name: Name) => page.locator(`details.${name} > summary`);
const list = (page: Page, name: Name) => page.locator(`details.${name} > nav`);

/** Stores a choice before any page of the test loads, as an earlier visit would have. */
const stored = (page: Page, choice: Partial<Record<Name, string>>) =>
  page.addInitScript((entries) => {
    for (const [key, value] of entries) {
      localStorage.setItem(key, value);
    }
  }, Object.entries(choice));

const choices = (page: Page) => page.evaluate(() => [localStorage.getItem('sidebar'), localStorage.getItem('outline')]);

const boxOf = async (page: Page, selector: string) => {
  const box = await page.locator(selector).first().boundingBox();
  if (box === null) {
    throw new Error(`${selector} is not shown`);
  }
  return box;
};

/** The column of text beside both panels, 44rem or about 100 characters, and with the text width "Medium". */
const MEDIUM = 704;
/** The widest the column of text gets with a panel closed, where the reader has not chosen a width: 66rem. */
const TEXT = 1056;

/** The most characters on one line of a paragraph or a list item of the document. */
const longestLine = (page: Page) =>
  page.locator('.prose > p, .prose > :is(ul, ol) > li').evaluateAll((blocks) => {
    let longest = 0;
    for (const block of blocks) {
      const lines = new Map<number, number>();
      const texts = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const text = texts.currentNode.nodeValue ?? '';
        for (let at = 0; at < text.length; at += 1) {
          const range = document.createRange();
          range.setStart(texts.currentNode, at);
          range.setEnd(texts.currentNode, at + 1);
          const box = range.getClientRects()[0];
          if (box && box.width > 0) {
            // Code on a line is set smaller, so its top differs; the bottoms are within a few pixels.
            const line = Math.round(box.bottom / 14);
            lines.set(line, (lines.get(line) ?? 0) + 1);
          }
        }
      }
      longest = Math.max(longest, ...lines.values());
    }
    return longest;
  });

test.describe('beside the document', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) <= 960, 'a narrow window folds the panels');

  for (const { name, hide, show } of PANELS) {
    test(`the ${name} closes and opens by mouse, under a pointer that stays`, async ({ page }) => {
      await page.goto(ADR);
      await expect(list(page, name)).toBeVisible();
      await expect(button(page, name)).toHaveAccessibleName(hide);
      const open = await button(page, name).boundingBox();
      await button(page, name).hover();
      await page.mouse.down();
      await page.mouse.up();
      await expect(list(page, name)).toBeHidden();
      await expect(button(page, name)).toHaveAccessibleName(show);
      await expect(button(page, name)).toBeFocused();
      expect(await button(page, name).boundingBox()).toEqual(open);
      // The other one is left as it is.
      for (const other of PANELS.filter((each) => each.name !== name)) {
        await expect(list(page, other.name)).toBeVisible();
      }
      await page.mouse.down();
      await page.mouse.up();
      await expect(list(page, name)).toBeVisible();
      await expect(button(page, name)).toHaveAccessibleName(hide);
    });

    test(`the ${name} closes and opens by keyboard, and keeps the focus`, async ({ page }) => {
      await page.goto(ADR);
      await button(page, name).focus();
      for (const [key, state] of [
        ['Enter', false],
        ['Space', true],
      ] as const) {
        await page.keyboard.press(key);
        await expect(list(page, name)).toBeVisible({ visible: state });
        await expect(button(page, name)).toBeFocused();
      }
    });

    test(`the choice for the ${name} holds after a reload and on another page`, async ({ page }) => {
      await page.goto(ADR);
      await button(page, name).click();
      await expect(list(page, name)).toBeHidden();
      await page.reload();
      await expect(list(page, name)).toBeHidden();
      await page.goto('research/');
      await expect(list(page, name)).toBeHidden();
      await button(page, name).click();
      await expect(list(page, name)).toBeVisible();
      await page.goto(ADR);
      await expect(list(page, name)).toBeVisible();
    });
  }

  test('a closed panel never shows open: the page has it closed before any script file runs', async ({ page }) => {
    await stored(page, { sidebar: 'closed', outline: 'closed' });
    // Only the scripts written in the page itself are left, and those run before what follows them is drawn.
    await page.route('**/*.js', (route) => route.abort());
    await page.goto(ADR);
    for (const { name } of PANELS) {
      await expect(list(page, name)).toBeHidden();
    }
    const early = await boxOf(page, '.doc');
    await page.unroute('**/*.js');
    await page.reload();
    await diagramsDrawn(page);
    const late = await boxOf(page, '.doc');
    expect([late.x, late.width]).toEqual([early.x, early.width]);
  });

  test('storage that throws means open, and the buttons still work', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', (error) => errors.push(error));
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get: () => {
          throw new DOMException('blocked', 'SecurityError');
        },
      });
    });
    await page.goto(ADR);
    const { width } = await boxOf(page, '.doc');
    for (const { name } of PANELS) {
      await expect(list(page, name)).toBeVisible();
      await button(page, name).click();
      await expect(list(page, name)).toBeHidden();
    }
    expect((await boxOf(page, '.doc')).width).toBeGreaterThan(width);
    expect(errors).toEqual([]);
  });

  test('a page the browser kept takes the newer choice when the reader goes back to it', async ({ page }) => {
    await page.goto(ADR);
    await page.evaluate(() => {
      localStorage.setItem('outline', 'closed');
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await expect(list(page, 'outline')).toBeHidden();
    await expect(list(page, 'sidebar')).toBeVisible();
    // A value the site never stores means open, as it does when the page loads.
    await page.evaluate(() => {
      localStorage.setItem('outline', 'no such choice');
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await expect(list(page, 'outline')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-outline', 'open');
  });

  test('beside both panels text is the size of table text and fills the column', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(ADR);
    const paragraph = await boxOf(page, '.prose > p');
    const prose = await boxOf(page, '.prose');
    expect(Math.abs(paragraph.x + paragraph.width - (prose.x + prose.width))).toBeLessThanOrEqual(4);
    const size = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((element) => getComputedStyle(element).fontSize);
    expect(await size('.prose > p')).toBe(await size('.prose td'));
  });

  test('with the sidebar closed text grows with the document, to 66rem at the most', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stored(page, { sidebar: 'closed' });
    await page.goto(ADR);
    const paragraph = await boxOf(page, '.prose > p');
    const doc = await boxOf(page, '.doc');
    expect(paragraph.width).toBeGreaterThan(MEDIUM + 100);
    expect(paragraph.width).toBeLessThanOrEqual(TEXT);
    expect(Math.abs(paragraph.width - Math.min(doc.width, TEXT))).toBeLessThanOrEqual(1);
    expect(Math.abs(paragraph.x + paragraph.width / 2 - (doc.x + doc.width / 2))).toBeLessThanOrEqual(4);
  });

  test('medium text keeps its width with the sidebar closed, in the middle of the document', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await stored(page, { sidebar: 'closed' });
    await page.addInitScript(() => {
      localStorage.setItem('text-width', 'medium');
    });
    await page.goto(ADR);
    const paragraph = await boxOf(page, '.prose > p');
    const doc = await boxOf(page, '.doc');
    expect(Math.abs(paragraph.width - MEDIUM)).toBeLessThanOrEqual(1);
    expect(Math.abs(paragraph.x + paragraph.width / 2 - (doc.x + doc.width / 2))).toBeLessThanOrEqual(4);
  });

  test('the document takes the freed room, and its text and title keep to the column of text', async ({ page }) => {
    for (const width of [961, 1280, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(ADR);
      await page.evaluate(() => {
        localStorage.clear();
      });
      await page.reload();
      const widths = [(await boxOf(page, '.doc')).width];
      // The design has about 100 characters to a line: 120 is a ceiling over that, not the target.
      expect(await longestLine(page)).toBeLessThan(120);
      for (const { name } of PANELS) {
        await button(page, name).click();
        await expect(list(page, name)).toBeHidden();
        const doc = await boxOf(page, '.doc');
        expect(doc.width, `at ${String(width)}`).toBeGreaterThan((widths.at(-1) ?? 0) + 50);
        widths.push(doc.width);
        // The first paragraph is as wide as the heading above it: as the document, or the limit.
        const text = Math.min(doc.width, TEXT);
        const { x } = await boxOf(page, '.prose > h1');
        for (const selector of ['.prose > p', '.prose > h1', '.prose > h2']) {
          const box = await boxOf(page, selector);
          expect(Math.abs(box.width - text), selector).toBeLessThanOrEqual(1);
          expect(Math.abs(box.x - x), selector).toBeLessThanOrEqual(1);
        }
        // The text is half as wide again at the most, and so is the ceiling on its lines.
        expect(await longestLine(page)).toBeLessThan(180);
        const beyond = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(beyond).toBeLessThanOrEqual(0);
      }
      // With both closed the column stands in the middle of the window, and so does the column of text in it.
      const middle = (await page.evaluate(() => document.documentElement.clientWidth)) / 2;
      for (const selector of ['.doc', '.prose > h2']) {
        const box = await boxOf(page, selector);
        expect(Math.abs(box.x + box.width / 2 - middle), `${selector} at ${String(width)}`).toBeLessThanOrEqual(1);
      }
    }
  });

  for (const { name } of PANELS) {
    test(`the text and the title take the column of text with only the ${name} closed`, async ({ page }) => {
      await stored(page, { [name]: 'closed' });
      await page.goto(ADR);
      const { width } = await boxOf(page, '.doc');
      expect(width).toBeGreaterThan(MEDIUM);
      expect((await boxOf(page, '.prose > p')).width).toBeGreaterThan(MEDIUM);
      for (const selector of ['.prose > p', '.prose > h1']) {
        expect(Math.abs((await boxOf(page, selector)).width - Math.min(width, TEXT)), selector).toBeLessThanOrEqual(1);
      }
    });
  }

  test('a long title fills its line when a panel is closed', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    // A column of the same width open and closed, so that only the way the title breaks can change.
    await page.addInitScript(() => {
      localStorage.setItem('text-width', 'medium');
    });
    const firstLine = () =>
      page.locator('.prose > h1').evaluate((title) => {
        const range = document.createRange();
        range.selectNodeContents(title);
        const boxes = [...range.getClientRects()];
        const top = Math.min(...boxes.map((box) => box.top));
        return Math.max(...boxes.filter((box) => box.top < top + 5).map((box) => box.right)) - (boxes[0]?.left ?? 0);
      });
    await page.goto(LONG_TITLE);
    // Balanced beside the panels, and filled with one closed, in a column of the same width.
    const balanced = await firstLine();
    for (const { name } of PANELS) {
      await button(page, name).click();
    }
    expect(await firstLine()).toBeGreaterThan(balanced + 150);
    expect(await firstLine()).toBeGreaterThan(0.75 * MEDIUM);
  });

  test('a wide table takes the freed room and stays centred on the text, and a small one starts with it', async ({
    page,
  }) => {
    await stored(page, { sidebar: 'closed', outline: 'closed' });
    // What is wider than the text needs room beside it, which text of 66rem leaves only on the widest page.
    await page.addInitScript(() => {
      localStorage.setItem('text-width', 'medium');
    });
    for (const width of [961, 1280, 1600]) {
      await page.setViewportSize({ width, height: 900 });
      const wide = { TABLE: 0, PRE: 0 };
      const beyond = { TABLE: 0, PRE: 0 };
      for (const route of ['research/emulators/sega/r1-52-flycast/', 'research/spikes/r5-02-binding-costs/']) {
        await page.goto(route);
        const doc = await boxOf(page, '.doc');
        const text = await boxOf(page, '.prose > h2');
        const blocks = page.locator('.prose > :is(table, pre:not(.mermaid))');
        expect(await blocks.count()).toBeGreaterThan(0);
        for (const { kind, box } of await blocks.evaluateAll((each) =>
          each.map((block) => ({
            kind: block.tagName as 'TABLE' | 'PRE',
            box: block.getBoundingClientRect().toJSON() as DOMRect,
          })),
        )) {
          // Its frame is drawn 2 pixels outside it.
          expect(box.x).toBeGreaterThanOrEqual(doc.x + 1.9);
          expect(box.x + box.width).toBeLessThanOrEqual(doc.x + doc.width - 1.9);
          // Wider than the 44rem a document has beside both panels.
          if (box.width > 704) {
            wide[kind] += 1;
          }
          if (box.width > text.width) {
            beyond[kind] += 1;
            expect(Math.abs(box.x + box.width / 2 - (text.x + text.width / 2))).toBeLessThanOrEqual(1);
          } else {
            expect(Math.abs(box.x - 2 - text.x)).toBeLessThanOrEqual(1);
          }
        }
      }
      // Counted apart: a table wraps its words, so it can stay narrow where code, which does not, grows.
      expect(wide.TABLE, `tables at ${String(width)}`).toBeGreaterThan(0);
      expect(wide.PRE, `code at ${String(width)}`).toBeGreaterThan(0);
      // At 961 there is little room beside the text, so nothing need be wider than it.
      if (width > 961) {
        expect(beyond.TABLE, `tables beyond the text at ${String(width)}`).toBeGreaterThan(0);
        expect(beyond.PRE, `code beyond the text at ${String(width)}`).toBeGreaterThan(0);
      }
    }
  });

  test('a diagram grows into the freed room, and one that then fits no longer scrolls', async ({ page }) => {
    await page.goto(WIDE_DIAGRAMS);
    await diagramsDrawn(page);
    const diagrams = page.locator('.prose pre.mermaid');
    const states = () =>
      diagrams.evaluateAll((each) =>
        each.map((element) => ({
          width: element.clientWidth,
          scrolls: element.scrollWidth > element.clientWidth,
          named: element.matches('[tabindex="0"][role="region"]'),
        })),
      );
    await expect.poll(async () => (await states()).some(({ named }) => named)).toBe(true);
    const before = await states();
    for (const { name } of PANELS) {
      await button(page, name).click();
    }
    await expect.poll(async () => (await states()).every(({ scrolls, named }) => scrolls === named)).toBe(true);
    const after = await states();
    expect(after.filter(({ scrolls }) => scrolls).length).toBeLessThan(before.filter(({ scrolls }) => scrolls).length);
    for (const [position, { width }] of after.entries()) {
      expect(width).toBeGreaterThan((before[position]?.width ?? 0) + 200);
    }
  });

  test('a narrow window folds both panels, and a wide one brings the choice back', async ({ page }) => {
    await page.goto(ADR);
    await button(page, 'sidebar').click();
    await page.setViewportSize({ width: 960, height: 800 });
    for (const { name } of PANELS) {
      await expect(panel(page, name)).not.toHaveAttribute('open');
      // Opened and folded there, it is not a choice for the wide window.
      await button(page, name).click();
      await expect(list(page, name)).toBeVisible();
    }
    await button(page, 'outline').click();
    expect(await choices(page)).toEqual(['closed', null]);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(list(page, 'sidebar')).toBeHidden();
    await expect(list(page, 'outline')).toBeVisible();
    expect(await choices(page)).toEqual(['closed', null]);
  });

  test('the outline still marks the section being read after it was closed', async ({ page }) => {
    await page.goto(ADR);
    await diagramsDrawn(page);
    await button(page, 'outline').click();
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    await button(page, 'outline').click();
    await expect(page.locator('.outline a').last()).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.outline a[aria-current]')).toHaveCount(1);
  });

  test('at the end of a page both buttons stay where they were, below the top bar', async ({ page }) => {
    for (const route of [ADR, 'requirements/emulation/consoles-and-models/req-0005-emulate-the-game-boy/']) {
      await page.goto(route);
      await diagramsDrawn(page);
      for (const height of [800, 600]) {
        await page.setViewportSize({ width: 1280, height });
        for (const state of ['open', 'closed']) {
          await page.evaluate(() => {
            window.scrollTo(0, document.documentElement.scrollHeight);
          });
          const bar = await boxOf(page, '.topbar');
          for (const { name } of PANELS) {
            const box = await boxOf(page, `details.${name} > summary`);
            const where = `${name}, ${state}, ${String(height)} high, ${route}`;
            // It sticks a rem below the bar, and has a margin of 2 pixels for its frame.
            expect(Math.abs(box.y - (bar.y + bar.height + 18)), where).toBeLessThanOrEqual(1);
          }
          for (const { name } of PANELS) {
            // A click at its centre reaches it, and opens or closes it for the next round.
            await button(page, name).click({ timeout: 3000 });
            await expect(list(page, name)).toBeVisible({ visible: state === 'closed' });
          }
        }
      }
    }
  });

  test('the button stays in sight while a long list scrolls', async ({ page }) => {
    await page.goto('requirements/emulation/consoles-and-models/req-0005-emulate-the-game-boy/');
    const before = await button(page, 'sidebar').boundingBox();
    const scrolled = await list(page, 'sidebar').evaluate((nav) => {
      nav.scrollTop = 200;
      return nav.scrollTop;
    });
    expect(scrolled).toBe(200);
    expect(await button(page, 'sidebar').boundingBox()).toEqual(before);
    const { y, height } = await boxOf(page, 'details.sidebar > nav');
    expect(y + height).toBeLessThanOrEqual(800);
  });

  test('has no accessibility fault with the panels closed', async ({ page }) => {
    await stored(page, { sidebar: 'closed', outline: 'closed' });
    await page.goto(ADR);
    for (const { name } of PANELS) {
      await expect(list(page, name)).toBeHidden();
      await expect(button(page, name)).toBeVisible();
    }
    await expectAccessible(page);
  });

  test('in the colours of the reader each button has an edge and a picture', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.goto(ADR);
    for (const { name } of PANELS) {
      await expect(button(page, name)).toHaveCSS('border-top-style', 'solid');
      const [picture, text] = await button(page, name)
        .locator('.icon')
        .evaluate((icon) => [getComputedStyle(icon).backgroundColor, getComputedStyle(document.body).color]);
      expect(picture).toBe(text);
    }
  });
});

test.describe('on a phone', () => {
  test.skip(({ viewport }) => (viewport?.width ?? 0) > 960, 'a wide window shows the panels beside the document');

  test('both panels fold, whatever the stored choice, and the page does not jump', async ({ page }) => {
    await stored(page, { sidebar: 'open', outline: 'closed' });
    await page.addInitScript(() => {
      const moved: string[] = [];
      Object.assign(window, { moved });
      new PerformanceObserver((entries) => {
        for (const entry of entries.getEntries()) {
          // The top bar moves the whole page when its typeface arrives, which is not the panels' doing.
          for (const { node } of (entry as unknown as { sources: { node: Node | null }[] }).sources) {
            if (node instanceof Element && node.matches('.doc, .side, .toc')) {
              moved.push(node.className);
            }
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(ADR);
    await diagramsDrawn(page);
    for (const { name } of PANELS) {
      await expect(list(page, name)).toBeHidden();
      await expect(button(page, name)).toBeVisible();
    }
    expect(await page.evaluate(() => (window as unknown as { moved: string[] }).moved)).toEqual([]);
    for (const [name, label] of [
      ['sidebar', 'Architecture pages'],
      ['outline', 'On this page'],
    ] as const) {
      await expect(button(page, name)).toHaveAccessibleName(label);
      // Words kept for a screen reader only are a pixel wide.
      expect((await button(page, name).getByText(label).boundingBox())?.width).toBeGreaterThan(50);
    }
    await button(page, 'outline').click();
    await expect(list(page, 'outline')).toBeVisible();
    expect(await choices(page)).toEqual(['open', 'closed']);
  });
});

test('without scripts both panels show in full, and a wide window has no button', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, ...(baseURL === undefined ? {} : { baseURL }) });
  const page = await context.newPage();
  for (const width of [360, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(ADR);
    for (const { name } of PANELS) {
      await expect(list(page, name)).toBeVisible();
      await expect(button(page, name)).toBeVisible({ visible: width === 360 });
    }
  }
  await context.close();
});

test('a page without an outline or a sidebar has no button for it', async ({ page }) => {
  await page.goto('no-such-page/');
  await expect(page.locator('details.sidebar, details.outline')).toHaveCount(0);
});

test('paper has no button', async ({ page }) => {
  await page.goto(ADR);
  await page.emulateMedia({ media: 'print' });
  for (const width of [700, 1280]) {
    await page.setViewportSize({ width, height: 1000 });
    for (const { name } of PANELS) {
      await expect(button(page, name)).toBeHidden();
    }
  }
});
