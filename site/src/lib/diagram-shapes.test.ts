import { describe, expect, it } from 'vitest';
import { isDiamond, isStadium, type Point } from './diagram-shapes';

/** Points around a box with round ends, 80 wide and 40 high, moved by `dx`. */
function stadium(dx = 0): Point[] {
  const cap = (centre: number, from: number): Point[] =>
    [0, 1, 2, 3, 4].map((step) => {
      const angle = from + (step * Math.PI) / 4;
      return { x: dx + centre + 20 * Math.cos(angle), y: 20 * Math.sin(angle) };
    });
  return [...cap(-20, Math.PI / 2), { x: dx, y: -20 }, ...cap(20, -Math.PI / 2), { x: dx, y: 20 }];
}

describe('isDiamond', () => {
  it('knows the four middles of the sides', () => {
    const points = [
      { x: 87, y: 0 },
      { x: 174, y: -87 },
      { x: 87, y: -174 },
      { x: 0, y: -87 },
    ];
    expect(isDiamond(points)).toBe(true);
  });

  it.each([
    ['a parallelogram', [-20, 0, 150, 0, 170, -39, 0, -39]],
    ['a trapezoid', [-18, 0, 168, 0, 150, -36, 0, -36]],
    ['a hexagon', [27, 0, 179, 0, 206, -47, 179, -94, 27, -94, 0, -47]],
    ['nothing', []],
  ])('is not %s', (_, flat) => {
    const points = flat.flatMap((x, at) => (at % 2 === 0 ? [{ x, y: flat[at + 1] ?? 0 }] : []));
    expect(isDiamond(points)).toBe(false);
  });
});

describe('isStadium', () => {
  it('knows a box with round ends, wherever it stands', () => {
    expect(isStadium(stadium())).toBe(true);
    expect(isStadium(stadium(300))).toBe(true);
  });

  it('is not a box, nor one that is round at one end, nor nothing', () => {
    const corners = [-40, 40].flatMap((x) => [-20, 20].map((y) => ({ x, y })));
    expect(isStadium(corners)).toBe(false);
    expect(isStadium([...stadium(), { x: -40, y: -20 }, { x: -40, y: 20 }])).toBe(false);
    expect(isStadium([])).toBe(false);
  });
});
