/** Tells two shapes of a flowchart by their outline, where Mermaid gives them the same names as other shapes. */
export interface Point {
  x: number;
  y: number;
}

/** The smallest box around the points. */
function boxOf(points: Point[]) {
  const xs = points.map(({ x }) => x);
  const ys = points.map(({ y }) => y);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [top, bottom] = [Math.min(...ys), Math.max(...ys)];
  return { width: right - left, height: bottom - top, middle: { x: (left + right) / 2, y: (top + bottom) / 2 } };
}

/** A diamond has four points, each at the middle of a side of its box. */
export function isDiamond(points: Point[]): boolean {
  const { middle } = boxOf(points);
  const near = (one: number, other: number): boolean => Math.abs(one - other) < 0.5;
  return points.length === 4 && points.every(({ x, y }) => near(x, middle.x) !== near(y, middle.y));
}

/** A stadium is a box whose two ends are half circles: each point is half its height from the line in its middle. */
export function isStadium(points: Point[]): boolean {
  const { width, height, middle } = boxOf(points);
  const radius = height / 2;
  const straight = width / 2 - radius;
  return (
    points.length > 0 &&
    points.every(({ x, y }) => {
      const past = Math.max(0, Math.abs(x - middle.x) - straight);
      return Math.abs(Math.hypot(past, y - middle.y) - radius) < 1;
    })
  );
}
