/** The colours of diagrams: one of each kind, so that a Mermaid upgrade that renames a part of a drawing is seen. */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { diagramsDrawn, expectAccessible } from './axe';

const IPAD = 'research/topics/hosts/r3-02-ios-platform/';
const TONES = ['rust', 'gold', 'violet', 'leaf', 'sky', 'neutral'] as const;
const CLASS_TONES = {
  actor: 'violet',
  store: 'gold',
  external: 'sky',
  core: 'leaf',
  risk: 'rust',
  muted: 'neutral',
} as const;

async function open(page: Page, route: string): Promise<void> {
  await page.goto(route);
  await diagramsDrawn(page);
}

/** The value of a colour token on this page, in the form that computed styles have. */
const token = (page: Page, name: string): Promise<string> =>
  page.evaluate((property) => {
    const probe = document.createElement('i');
    probe.style.color = `var(${property})`;
    // The reader's own colours would replace the token's.
    probe.style.setProperty('forced-color-adjust', 'none');
    document.body.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  }, name);

const fillOf = (shape: Locator): Promise<string> => shape.evaluate((element) => getComputedStyle(element).fill);
const edgeOf = (shape: Locator): Promise<string> => shape.evaluate((element) => getComputedStyle(element).stroke);

/** The outline of a node of the example, by the node's name in the diagram's source. */
const example = (page: Page, id: string): Locator =>
  page.locator(`.prose pre.mermaid .nodes [id*="-flowchart-${id}-"] :is(rect, path, polygon)`).first();

const groups = (page: Page): Locator => page.locator('.prose pre.mermaid').first().locator('.cluster > rect');

/** Draws the page's first diagram again from another source, for what no document has yet. */
const drawFrom = (page: Page, lines: string[]): Promise<void> =>
  page.evaluate((source) => {
    document.querySelector('.prose pre.mermaid')?.setAttribute('data-diagram', source);
    document.documentElement.setAttribute('data-theme', document.documentElement.dataset['theme'] ?? 'light');
  }, lines.join('\n'));

test('a node of each class has the fill of its tone, and a risk has a dashed edge', async ({ page }) => {
  await open(page, 'guide/');
  for (const [name, tone] of Object.entries(CLASS_TONES)) {
    const shape = page.locator(`.prose pre.mermaid .node.${name} > rect.label-container`);
    await expect(shape, name).toHaveCount(1);
    expect(await fillOf(shape), name).toBe(await token(page, `--diagram-${tone}-fill`));
    expect(await edgeOf(shape), name).toBe(await token(page, `--diagram-${tone}-edge`));
    const dashes = await shape.evaluate((element) => getComputedStyle(element).strokeDasharray);
    expect(dashes !== 'none', `${name}: ${dashes}`).toBe(name === 'risk');
  }
});

test('groups differ from each other, and each shape from a plain box', async ({ page }) => {
  await open(page, 'guide/');
  await expect(groups(page)).toHaveCount(2);
  expect(await fillOf(groups(page).first())).not.toBe(await fillOf(groups(page).last()));
  const plain = await fillOf(example(page, 'settings'));
  const shapes = { saves: 'gold', check: 'violet', pick: 'sky' };
  for (const [id, tone] of Object.entries(shapes)) {
    const fill = await fillOf(example(page, id));
    expect(fill, id).not.toBe(plain);
    expect(fill, id).toBe(await token(page, `--diagram-${tone}-fill`));
  }
});

test('a group is paler than a node of its own tone', async ({ page }) => {
  await open(page, 'guide/');
  const group = page.locator('.prose pre.mermaid .cluster[data-tone="sky"] > rect');
  await expect(group).toHaveCount(1);
  expect(await fillOf(group)).toBe(await token(page, '--diagram-sky-group'));
  // The node stands in that group.
  const [outer, inner] = [await group.boundingBox(), await example(page, 'screen').boundingBox()];
  expect(inner?.y).toBeGreaterThan(outer?.y ?? Infinity);
  expect(await fillOf(example(page, 'screen'))).toBe(await token(page, '--diagram-sky-fill'));
  expect(await fillOf(example(page, 'screen'))).not.toBe(await fillOf(group));
});

test('a rounded node has the tone of a start and stays round, and other shapes are plain', async ({ page }) => {
  await open(page, 'guide/');
  await drawFrom(page, ['flowchart LR', 'soft(Round) --> hexagon{{Hexagon}} --> lean[/Lean/]']);
  const round = example(page, 'soft');
  await expect(round).toHaveCount(1);
  expect(await fillOf(round)).toBe(await token(page, '--diagram-sky-fill'));
  await expect(round).not.toHaveCSS('rx', '0px');
  for (const id of ['hexagon', 'lean']) {
    expect(await fillOf(example(page, id)), id).toBe(await token(page, '--diagram-neutral-fill'));
  }
});

test('a plain box has a tint and an edge of its own', async ({ page }) => {
  await open(page, 'guide/');
  const plain = example(page, 'settings');
  expect(await fillOf(plain)).toBe(await token(page, '--diagram-neutral-fill'));
  expect(await fillOf(plain)).not.toBe(await token(page, '--color-raised'));
  expect(await edgeOf(plain)).toBe(await token(page, '--diagram-neutral-edge'));
  expect(await edgeOf(plain)).not.toBe(await token(page, '--color-edge'));
});

test('an icon is drawn from the pack, without a request to another host', async ({ page, baseURL }) => {
  const origin = new URL(baseURL ?? '').origin;
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).origin !== origin) {
      elsewhere.push(request.url());
    }
  });
  await open(page, 'guide/');
  const icon = page.locator('.prose pre.mermaid .icon-shape svg path');
  await expect(icon).toHaveCount(1);
  expect(await fillOf(icon)).toBe(await token(page, '--diagram-neutral-edge'));
  expect(elsewhere).toEqual([]);
});

test('a group inside a group is drawn over its fill, a step lighter', async ({ page }) => {
  await open(page, 'guide/');
  await drawFrom(page, ['flowchart LR', 'subgraph outer', 'subgraph within', 'one --> two', 'end', 'end']);
  const inner = page.locator('.prose pre.mermaid .cluster[data-inner] > rect');
  await expect(inner).toHaveCount(1);
  expect(await fillOf(inner)).toBe(await token(page, '--diagram-inner'));
  const opacity = await inner.evaluate((element) => Number(getComputedStyle(element).fillOpacity));
  expect(opacity).toBeGreaterThan(0);
  expect(opacity).toBeLessThan(1);
});

test('participants differ, and each lifeline matches its own', async ({ page }) => {
  await open(page, 'guide/');
  await drawFrom(page, ['sequenceDiagram', 'participant A', 'participant B', 'participant C', 'A->>B: x', 'B->>C: y']);
  const drawing = page.locator('.prose pre.mermaid > svg[aria-roledescription="sequence"]');
  await expect(drawing).toHaveCount(1);
  const read = await drawing.evaluate((svg) => {
    const style = (element: Element | null) => (element ? getComputedStyle(element) : undefined);
    return [...svg.querySelectorAll('line.actor-line')].map((line) => {
      const name = CSS.escape(line.getAttribute('name') ?? '');
      const boxes = [...svg.querySelectorAll(`rect.actor[name="${name}"]`)];
      return {
        fills: boxes.map((box) => style(box)?.fill),
        edges: [...boxes, line].map((element) => style(element)?.stroke),
      };
    });
  });
  expect(read).toHaveLength(3);
  expect(new Set(read.map(({ fills }) => fills[0])).size).toBe(read.length);
  for (const { fills, edges } of read) {
    // One box above the lifeline and one below it.
    expect(fills).toHaveLength(2);
    expect(new Set(fills).size).toBe(1);
    expect(new Set(edges).size).toBe(1);
  }
});

test('an activation matches its participant, also one inside another', async ({ page }) => {
  await open(page, 'architecture/overview/');
  await drawFrom(page, [
    'sequenceDiagram',
    'actor A',
    'participant B',
    'A->>+B: one',
    'B->>+B: two',
    'B-->>-B: three',
    'B-->>-A: four',
  ]);
  const drawing = page.locator('.prose pre.mermaid').first();
  await expect(drawing.locator('.activation0, .activation1')).toHaveCount(2);
  const box = drawing.locator('rect.actor[name="B"]').first();
  for (const bar of await drawing.locator('.activation0, .activation1').all()) {
    expect(await fillOf(bar)).toBe(await fillOf(box));
    expect(await edgeOf(bar)).toBe(await edgeOf(box));
  }
  const head = drawing.locator('.actor-man circle').first();
  expect(await fillOf(head)).toBe(await token(page, '--diagram-sky-fill'));
  expect(await fillOf(box)).toBe(await token(page, '--diagram-gold-fill'));
});

test('a drawing keeps its tones when it is drawn again', async ({ page }) => {
  await open(page, 'guide/');
  const tones = () =>
    page
      .locator('.prose pre.mermaid > svg')
      .first()
      .evaluate((svg) => [...svg.querySelectorAll('[data-tone]')].map((part) => part.getAttribute('data-tone')));
  const before = await tones();
  expect(before.length).toBeGreaterThan(0);
  const old = await page.locator('.prose pre.mermaid > svg').first().getAttribute('id');
  const other = await page.evaluate(() => (document.documentElement.dataset['theme'] === 'dark' ? 'light' : 'dark'));
  await page.evaluate((theme) => {
    document.documentElement.setAttribute('data-theme', theme);
  }, other);
  await expect(page.locator('.prose pre.mermaid > svg').first()).not.toHaveAttribute('id', old ?? '');
  expect(await tones()).toEqual(before);
  const risk = page.locator('.prose pre.mermaid .node.risk > rect.label-container');
  expect(await fillOf(risk)).toBe(await token(page, '--diagram-rust-fill'));
});

test('a state takes a class', async ({ page }) => {
  await open(page, IPAD);
  await drawFrom(page, ['stateDiagram-v2', '[*] --> Broken', 'Broken:::risk --> [*]']);
  // The drawing of the document has a state of this class too, so the new one is known by its name.
  const state = page.locator('.prose pre.mermaid .node.risk', { hasText: 'Broken' }).locator('> rect.label-container');
  await expect(state).toHaveCount(1);
  expect(await fillOf(state)).toBe(await token(page, '--diagram-rust-fill'));
});

test('the arrowheads of a state diagram have the colour of its lines', async ({ page }) => {
  await open(page, IPAD);
  const drawing = page.locator('.prose pre.mermaid > svg.statediagram').first();
  const line = drawing.locator('path.transition').first();
  const accent = await token(page, '--color-accent');
  expect(await edgeOf(line)).toBe(accent);
  const used = await line.evaluate((path) => /#([^")]+)/.exec(getComputedStyle(path).markerEnd)?.[1] ?? '');
  const heads = await drawing.locator(`marker[id="${used}"] path`).all();
  expect(heads).toHaveLength(1);
  for (const head of heads) {
    expect(await fillOf(head)).toBe(accent);
    expect(await edgeOf(head)).toBe(accent);
  }
});

test('a state has the look of a plain box', async ({ page }) => {
  await open(page, IPAD);
  const state = page.locator('.prose pre.mermaid .node.statediagram-state > rect.label-container').first();
  expect(await fillOf(state)).toBe(await token(page, '--diagram-neutral-fill'));
  expect(await edgeOf(state)).toBe(await token(page, '--diagram-neutral-edge'));
  await expect(state).toHaveCSS('rx', '0px');
});

for (const route of ['guide/', 'architecture/overview/', IPAD]) {
  test(`in the colours of the reader no box has a tone: /${route}`, async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await open(page, route);
    const tones = await Promise.all(
      TONES.flatMap((tone) =>
        ['fill', 'edge', ...(tone === 'neutral' ? [] : ['group'])].map((part) =>
          token(page, `--diagram-${tone}-${part}`),
        ),
      ),
    );
    expect(new Set(tones).size).toBe(tones.length);
    const colours = await page
      .locator('.prose pre.mermaid :is(.node, .cluster, .actor-man) :is(rect, path, polygon, circle), rect.actor')
      .evaluateAll((parts) => parts.flatMap((part) => [getComputedStyle(part).fill, getComputedStyle(part).stroke]));
    expect(colours.length).toBeGreaterThan(0);
    expect(colours.filter((colour) => tones.includes(colour))).toEqual([]);
  });
}

test('the page with the example diagram has no accessibility fault', async ({ page }) => {
  await open(page, 'guide/');
  await expectAccessible(page);
});
