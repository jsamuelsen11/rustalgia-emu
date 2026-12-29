/** The contrasts that tokens.css promises, computed from the file itself, in both modes. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('tokens.css', import.meta.url), 'utf8').replaceAll(/\/\*[\s\S]*?\*\//g, '');

/** The tokens one rule sets. */
function tokensOf(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  if (start === -1) {
    throw new Error(`tokens.css has no rule for ${selector}`);
  }
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  const tokens: Record<string, string> = {};
  for (const [, name = '', value = ''] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) {
    tokens[name] = value;
  }
  return tokens;
}

const light = tokensOf(':root');
const MODES = { light, dark: { ...light, ...tokensOf("[data-theme='dark']") } };

type Colour = [red: number, green: number, blue: number];

/** A token's colour, each part from 0 to 1. */
function colourOf(tokens: Record<string, string>, name: string): Colour {
  const value = tokens[name] ?? '';
  const alias = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
  if (alias !== undefined) {
    return colourOf(tokens, alias);
  }
  const digits = /^#([\da-f]{3}|[\da-f]{6})$/.exec(value)?.[1];
  if (digits === undefined) {
    throw new Error(`${name} is not a colour this test reads: ${value}`);
  }
  const hex = digits.length === 3 ? digits.replaceAll(/./g, '$&$&') : digits;
  const [red = 0, green = 0, blue = 0] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  return [red, green, blue];
}

/** The relative luminance of a colour, as WCAG 2 defines it. */
function luminance(colour: Colour): number {
  const [red = 0, green = 0, blue = 0] = colour.map((part) =>
    part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastOf(one: Colour, other: Colour): number {
  const [low = 0, high = 0] = [luminance(one), luminance(other)].toSorted((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
}

const contrast = (tokens: Record<string, string>, one: string, other: string): number =>
  contrastOf(colourOf(tokens, one), colourOf(tokens, other));

const SURFACES = ['--color-sunken', '--color-page', '--color-panel', '--color-raised'];
const CODE = Object.keys(light).filter((name) => /^--astro-code-(foreground|token-)/.test(name));
const STATUSES = Object.keys(light).filter((name) => /^--status-\w+$/.test(name));
const GROUP_TONES = ['rust', 'gold', 'violet', 'leaf', 'sky'];
const DIAGRAM_TONES = [...GROUP_TONES, 'neutral'];
const GROUPS = GROUP_TONES.map((tone) => `--diagram-${tone}-group`);
/** How many groups may stand inside each other within the outer one, as tokens.css says. */
const INNER_DEPTH = 3;

/** Every pair, as what is drawn, what it is drawn on, and the least contrast. */
const PAIRS: [string, string, number][] = [
  // Words. No link stands on the sunken surface, so the action colour is not promised there.
  ...['--color-text', '--color-muted', '--color-accent', '--color-action-text', ...CODE].flatMap((words) =>
    SURFACES.filter((surface) => !(words === '--color-action-text' && surface === '--color-sunken')).map(
      (surface): [string, string, number] => [words, surface, 4.5],
    ),
  ),
  // Marks and edges.
  ...['--color-action', '--color-edge'].flatMap((mark) =>
    SURFACES.map((surface): [string, string, number] => [mark, surface, 3]),
  ),
  // The labels of buttons and badges.
  ['--color-on-action', '--color-action', 4.5],
  ...STATUSES.map((status): [string, string, number] => [`${status}-text`, status, 4.5]),
  // Diagrams: the words in a box, and its edge, in a document's panel, in the viewer, which has the page's colour, and
  // in a group of any tone. An icon has the colour of the edge and stands on the fill.
  ...DIAGRAM_TONES.flatMap((tone): [string, string, number][] => [
    ['--color-text', `--diagram-${tone}-fill`, 4.5],
    ...['--color-page', '--color-panel', `--diagram-${tone}-fill`, ...GROUPS].map(
      (surface): [string, string, number] => [`--diagram-${tone}-edge`, surface, 3],
    ),
  ]),
  // The words of a group.
  ...GROUPS.map((group): [string, string, number] => ['--color-text', group, 4.5]),
];

describe.each(Object.entries(MODES))('the %s mode', (_, tokens) => {
  it.each(PAIRS)('has %s on %s at %d or more', (drawn, surface, least) => {
    expect(contrast(tokens, drawn, surface)).toBeGreaterThanOrEqual(least);
  });

  it.each(GROUP_TONES)('keeps the words of the groups inside a %s group at 4.5 or more', (tone) => {
    const percent = /^(\d+)%$/.exec(tokens['--diagram-inner-opacity'] ?? '')?.[1];
    const opacity = Number(percent) / 100;
    expect(opacity).toBeGreaterThan(0);
    const overlay = colourOf(tokens, '--diagram-inner');
    const blend = (under: number, over: number): number => under * (1 - opacity) + over * opacity;
    let [red, green, blue] = colourOf(tokens, `--diagram-${tone}-group`);
    for (let depth = 1; depth <= INNER_DEPTH; depth += 1) {
      [red, green, blue] = [blend(red, overlay[0]), blend(green, overlay[1]), blend(blue, overlay[2])];
      const least = contrastOf(colourOf(tokens, '--color-text'), [red, green, blue]);
      expect(least, `${String(depth)} deep`).toBeGreaterThanOrEqual(4.5);
    }
  });
});

it('gives each diagram tone colours of its own in each mode', () => {
  const names = [
    ...DIAGRAM_TONES.flatMap((tone) => [`--diagram-${tone}-fill`, `--diagram-${tone}-edge`]),
    ...GROUP_TONES.map((tone) => `--diagram-${tone}-group`),
  ];
  for (const tokens of [light, tokensOf("[data-theme='dark']")]) {
    expect(new Set(names.map((name) => tokens[name] ?? '')).size).toBe(names.length);
  }
});

it('reads the tokens it means to, and computes the two ends of the scale', () => {
  expect(CODE.length).toBeGreaterThan(5);
  expect(STATUSES).toContain('--status-approved');
  expect(MODES.dark['--color-page']).not.toBe(light['--color-page']);
  expect(contrast({ '--a': '#000', '--b': '#ffffff' }, '--a', '--b')).toBeCloseTo(21, 5);
});
