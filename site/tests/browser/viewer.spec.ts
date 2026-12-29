/** The viewer of a diagram: a button on each drawing opens a copy of it that can be panned and zoomed. */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { diagramsDrawn, expectAccessible } from './axe';

const ADR = 'adr/0009-put-every-core-behind-one-trait-contract-with-host-services/';

const expand = (page: Page): Locator => page.getByRole('button', { name: 'Expand diagram' });
const viewer = (page: Page): Locator => page.getByRole('dialog', { name: 'Diagram viewer' });
const copy = (page: Page): Locator => page.locator('dialog[data-diagram-viewer] .viewer-stage > svg');
const press = (page: Page, name: string): Promise<void> => viewer(page).getByRole('button', { name }).click();

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Where an element is once it has stopped: a move is made in the next frame, and may then take a while. */
async function boxOf(element: Locator): Promise<Box> {
  return element.evaluate(async (node) => {
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    // A move that another one replaces is cancelled, which rejects its promise; the new one is waited for in its turn.
    // One that keeps its effect once it has finished stays in the list, so only those that run count.
    const running = () => node.getAnimations().filter(({ playState }) => playState === 'running');
    for (let moves = running(); moves.length > 0; moves = running()) {
      await Promise.allSettled(moves.map((animation) => animation.finished));
    }
    const { x, y, width, height } = node.getBoundingClientRect();
    return { x, y, width, height };
  });
}

/** The scale of the copy: its width on screen over the drawing's own. */
async function scaleOf(page: Page): Promise<number> {
  const own = await copy(page).evaluate((svg) => (svg as SVGSVGElement).viewBox.baseVal.width);
  return (await boxOf(copy(page))).width / own;
}

function expectSameBox(actual: Box, expected: Box): void {
  for (const side of ['x', 'y', 'width', 'height'] as const) {
    expect(actual[side], side).toBeCloseTo(expected[side], 0);
  }
}

async function load(page: Page, route = 'guide/'): Promise<void> {
  await page.goto(route);
  await diagramsDrawn(page);
}

/** Opens the page's first diagram, and gives the box the drawing has when fitted. */
async function openViewer(page: Page, route?: string): Promise<Box> {
  await load(page, route);
  await expand(page).first().click();
  await expect(viewer(page)).toBeVisible();
  return boxOf(copy(page));
}

test('each drawn diagram has a button, which opens a copy of it with its controls', async ({ page }) => {
  await load(page, 'architecture/overview/');
  const panels = await page.locator('.prose pre.mermaid').count();
  expect(panels).toBeGreaterThan(1);
  await expect(page.locator('pre.mermaid [data-diagram-expand]')).toHaveCount(panels);
  await expect(expand(page)).toHaveCount(panels);
  await expect(page.locator('dialog[data-diagram-viewer]')).toHaveCount(0);
  await expand(page).last().click();
  await expect(viewer(page)).toBeVisible();
  await expect(copy(page)).toHaveCount(1);
  for (const name of ['Zoom in', 'Zoom out', 'Fit', 'Actual size', 'Close']) {
    await expect(viewer(page).getByRole('button', { name })).toBeVisible();
  }
  await expect(viewer(page)).toHaveAttribute('data-pagefind-ignore', '');
  // It covers the window.
  const window = page.viewportSize();
  expectSameBox(await boxOf(viewer(page)), { x: 0, y: 0, width: window?.width ?? 0, height: window?.height ?? 0 });
  await press(page, 'Close');
  await expect(viewer(page)).toBeHidden();
  await expect(expand(page).last()).toBeFocused();
  // A page has one dialog, whichever diagram it shows.
  await expand(page).first().click();
  await expect(page.locator('dialog[data-diagram-viewer]')).toHaveCount(1);
  await expect(copy(page)).toHaveCount(1);
});

test('the fitted drawing is whole and in the middle, and "Actual size" is its own', async ({ page }) => {
  const fitted = await openViewer(page);
  const stage = await boxOf(page.locator('.viewer-stage'));
  const middle = (box: Box): [number, number] => [box.x + box.width / 2, box.y + box.height / 2];
  expect(middle(fitted)[0]).toBeCloseTo(middle(stage)[0], 0);
  expect(middle(fitted)[1]).toBeCloseTo(middle(stage)[1], 0);
  // All of it is in sight, and it fills the stage one way, but for the room around it.
  expect(Math.min(stage.width - fitted.width, stage.height - fitted.height)).toBeCloseTo(32, 0);
  await press(page, 'Actual size');
  expect(await scaleOf(page)).toBeCloseTo(1, 3);
  const own = await boxOf(copy(page));
  expect(middle(own)[0]).toBeCloseTo(middle(stage)[0], 0);
  expect(middle(own)[1]).toBeCloseTo(middle(stage)[1], 0);
  await press(page, 'Fit');
  expectSameBox(await boxOf(copy(page)), fitted);
});

test('the buttons and keys zoom, from the fitted size to eight times its own', async ({ page }) => {
  const fitted = await openViewer(page);
  await press(page, 'Zoom in');
  expect((await boxOf(copy(page))).width).toBeGreaterThan(fitted.width * 1.2);
  await press(page, 'Fit');
  expectSameBox(await boxOf(copy(page)), fitted);

  for (const key of ['+', '=']) {
    await page.keyboard.press(key);
    const larger = await boxOf(copy(page));
    expect(larger.width, key).toBeGreaterThan(fitted.width * 1.2);
    expect(larger.height, key).toBeGreaterThan(fitted.height * 1.2);
    await page.keyboard.press('-');
    expectSameBox(await boxOf(copy(page)), fitted);
    await page.keyboard.press(key);
    await page.keyboard.press(key);
    await page.keyboard.press('0');
    expectSameBox(await boxOf(copy(page)), fitted);
  }

  await page.keyboard.press('-');
  expectSameBox(await boxOf(copy(page)), fitted);
  await press(page, 'Zoom out');
  expectSameBox(await boxOf(copy(page)), fitted);

  for (let step = 0; step < 20; step += 1) {
    await page.keyboard.press('+');
  }
  expect(await scaleOf(page)).toBeCloseTo(8, 2);
  await press(page, 'Zoom in');
  expect(await scaleOf(page)).toBeCloseTo(8, 2);
});

test('the arrow keys, a drag, and the wheel move and resize the drawing', async ({ page }) => {
  const fitted = await openViewer(page);
  await page.keyboard.press('+');
  const start = await boxOf(copy(page));
  // The view moves the way of the arrow, so the drawing moves against it.
  const moves = { ArrowRight: [-50, 0], ArrowDown: [0, -50], ArrowLeft: [50, 0], ArrowUp: [0, 50] } as const;
  let before = start;
  for (const [key, [x, y]] of Object.entries(moves)) {
    await page.keyboard.press(key);
    const after = await boxOf(copy(page));
    expectSameBox(after, { ...before, x: before.x + x, y: before.y + y });
    before = after;
  }

  const stage = await boxOf(page.locator('.viewer-stage'));
  const [left, top] = [stage.x + stage.width / 2, stage.y + stage.height / 2];
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + 60, top + 30, { steps: 5 });
  await page.mouse.up();
  const dragged = await boxOf(copy(page));
  expectSameBox(dragged, { ...before, x: before.x + 60, y: before.y + 30 });

  // What is under the pointer stays under it.
  const point = { x: left + 40, y: top - 20 };
  const under = (box: Box) => [(point.x - box.x) / box.width, (point.y - box.y) / box.height] as const;
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -200);
  await expect.poll(async () => (await boxOf(copy(page))).width).toBeGreaterThan(dragged.width);
  const zoomed = await boxOf(copy(page));
  expect(under(zoomed)[0]).toBeCloseTo(under(dragged)[0], 2);
  expect(under(zoomed)[1]).toBeCloseTo(under(dragged)[1], 2);
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await boxOf(copy(page))).width).toBeLessThan(zoomed.width);
  for (let turn = 0; turn < 20; turn += 1) {
    await page.mouse.wheel(0, 200);
  }
  await expect.poll(async () => (await boxOf(copy(page))).width).toBeCloseTo(fitted.width, 0);
});

test('two fingers that part enlarge the drawing', async ({ page }) => {
  const fitted = await openViewer(page);
  await page.locator('.viewer-stage').evaluate((stage) => {
    const { x, y, width, height } = stage.getBoundingClientRect();
    const send = (type: string, pointerId: number, offset: number): void => {
      const at = { clientX: x + width / 2 + offset, clientY: y + height / 2 };
      stage.dispatchEvent(new PointerEvent(type, { ...at, pointerId, pointerType: 'touch', bubbles: true }));
    };
    send('pointerdown', 1, -20);
    send('pointerdown', 2, 20);
    send('pointermove', 1, -100);
    send('pointermove', 2, 100);
    send('pointerup', 1, -100);
    send('pointerup', 2, 100);
  });
  expect((await boxOf(copy(page))).width).toBeGreaterThan(fitted.width * 1.1);
});

test('a window that changes size fits the drawing again', async ({ page }) => {
  const fitted = await openViewer(page);
  await page.keyboard.press('+');
  await page.setViewportSize({ width: 640, height: 480 });
  const inside = async () => {
    const [drawing, stage] = [await boxOf(copy(page)), await boxOf(page.locator('.viewer-stage'))];
    return Math.min(stage.width - drawing.width, stage.height - drawing.height);
  };
  await expect.poll(inside).toBeCloseTo(32, 0);
  expect((await boxOf(copy(page))).width).not.toBeCloseTo(fitted.width, 0);
});

for (const route of ['guide/', 'architecture/overview/']) {
  test(`the copy looks like the drawing, and no id is in the page twice: /${route}`, async ({ page }) => {
    await openViewer(page, route);
    /** The colours and words of a drawing's parts, and where each label is, as parts of the drawing's box. */
    const look = (svg: Locator) =>
      svg.evaluate((drawing) => {
        const frame = drawing.getBoundingClientRect();
        return [...drawing.querySelectorAll('rect, path, polygon, circle, line, text, tspan, p, span')].map((part) => {
          const { fill, stroke, color, fontFamily, fontWeight } = getComputedStyle(part);
          const box = part.getBoundingClientRect();
          return {
            look: [part.localName, fill, stroke, color, fontFamily, fontWeight].join(' '),
            words: part.textContent,
            // A label behind the words has the colour of what it stands on, which differs.
            // A part that is only defined, such as an arrowhead, has no box, and so no place.
            at:
              box.width === 0 && box.height === 0
                ? ''
                : [(box.x - frame.x) / frame.width, box.width / frame.width, box.height / frame.height]
                    .map((share) => share.toFixed(2))
                    .join(' '),
          };
        });
      });
    const original = await look(page.locator('.prose pre.mermaid > svg').first());
    expect(original.length).toBeGreaterThan(5);
    expect(await look(copy(page))).toEqual(original);

    const ids = await page.evaluate(() => {
      const all = [...document.querySelectorAll('[id]')].map((element) => element.id);
      const drawing = document.querySelector('.viewer-stage > svg');
      const references = [drawing, ...(drawing?.querySelectorAll('*') ?? [])].flatMap((part) =>
        [...(part?.attributes ?? [])].flatMap(({ value }) => [...value.matchAll(/url\("?#([^)"]+)"?\)/g)]),
      );
      return {
        twice: all.filter((id, index) => all.indexOf(id) !== index),
        references: references.length,
        // Each arrowhead or other part that the copy names is its own.
        astray: references.map(([, id]) => id).filter((id) => !drawing?.querySelector(`#${CSS.escape(id ?? '')}`)),
      };
    });
    expect(ids.twice).toEqual([]);
    expect(ids.references).toBeGreaterThan(0);
    expect(ids.astray).toEqual([]);
  });
}

test('Escape closes the viewer, and the focus returns to the button', async ({ page }) => {
  await openViewer(page);
  await page.keyboard.press('Escape');
  await expect(viewer(page)).toBeHidden();
  await expect(expand(page)).toBeFocused();
  await expect(copy(page)).toHaveCount(0);
  // It opens again as it was at first.
  await page.keyboard.press('Enter');
  await expect(viewer(page)).toBeVisible();
  await expect(copy(page)).toHaveCount(1);
});

test('a change of mode closes the viewer, and the new drawing has a button', async ({ page }) => {
  await openViewer(page);
  const drawing = page.locator('.prose pre.mermaid > svg');
  const old = await drawing.getAttribute('id');
  await page.evaluate(() => {
    const root = document.documentElement;
    root.dataset['theme'] = root.dataset['theme'] === 'dark' ? 'light' : 'dark';
  });
  await expect(viewer(page)).toBeHidden();
  await expect(drawing).not.toHaveAttribute('id', old ?? '');
  await expect(expand(page)).toHaveCount(1);
  await expect(expand(page)).toBeFocused();
  await expand(page).click();
  await expect(copy(page)).toHaveAttribute('id', `view-${(await drawing.getAttribute('id')) ?? ''}`);
});

test('the script that pans and zooms is asked for only on the first press', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => {
    if (/panzoom/i.test(request.url())) {
      asked.push(request.url());
    }
  });
  await load(page);
  await expect(expand(page)).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(asked).toEqual([]);
  await expand(page).click();
  await expect(viewer(page)).toBeVisible();
  expect(asked).toHaveLength(1);
});

test('a reader who asks for reduced motion gets no transition', async ({ page }) => {
  const transition = () => copy(page).evaluate((svg) => (svg as SVGSVGElement).style.transition);
  await openViewer(page);
  await press(page, 'Zoom in');
  await boxOf(copy(page));
  expect(await transition()).toContain('transform');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const act of [() => press(page, 'Zoom in'), () => press(page, 'Fit'), () => page.keyboard.press('ArrowLeft')]) {
    await act();
    await boxOf(copy(page));
    expect(await transition()).toBe('none');
  }
});

test('the button covers none of the drawing, stays in view as it scrolls, and is not printed', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await load(page, ADR);
  const panel = page.locator('.prose pre.mermaid').first();
  const button = expand(page).first();
  const places = async () => {
    const [box, frame, drawing] = [await boxOf(button), await boxOf(panel), await boxOf(panel.locator('> svg'))];
    expect(box.y + box.height).toBeLessThanOrEqual(drawing.y);
    expect(box.x).toBeGreaterThanOrEqual(frame.x);
    expect(box.x + box.width).toBeLessThanOrEqual(frame.x + frame.width);
    // At the right of its box.
    expect(frame.x + frame.width - (box.x + box.width)).toBeLessThan(24);
  };
  expect(await panel.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(true);
  await places();
  await panel.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await places();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-diagram-expand]').first()).toBeHidden();
});

test('the page with the viewer open has no accessibility fault', async ({ page }) => {
  await openViewer(page);
  await expectAccessible(page);
});
