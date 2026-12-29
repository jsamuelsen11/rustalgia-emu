/**
 * The colours of diagrams, which Mermaid takes as `themeCSS`: it puts these rules after its own and limits them to the
 * drawing. A diagram takes the site's colours and its text typeface, in place of the ones of Mermaid's two themes. The
 * colours are custom properties, so they hold in both modes. `!important` is for what Mermaid writes on the elements
 * themselves.
 *
 * A box takes a tone by the class its author gives it, or by `data-tone`, which diagram-tones.ts writes for its
 * shape, its group, or its participant. One with neither is neutral.
 *
 * Mermaid's names are not a public contract. These hold in the drawings of Mermaid 12.4:
 * - `.node` is a node of a flowchart or a state diagram, and has the author's classes too. Its outline is a `rect`,
 *   `polygon`, `circle`, or `path`. Some outlines are two paths, one that is filled and has `stroke="none"`, and one
 *   that is the line.
 * - `.icon-shape` is a node with an icon. It is no `.node`. Paths directly in its groups are the box behind the icon,
 *   with "none" or "transparent" for a part that is not drawn. The icon takes `color`, which Mermaid sets on a group.
 * - `.cluster` is a group of a flowchart, and `.statediagram-cluster` a state with states in it, which has a second
 *   `rect`, `.inner`, below its title.
 * - `.actor` is a participant's box, also its words when it is a `text`; `.actor-man` is a stick figure. `.actor-line`
 *   is a lifeline, and `.activation0`, `.activation1`, and `.activation2` are its activations by depth.
 * - `marker` with an id that has `-barbEnd` is an arrowhead of a state diagram. It is no `.marker`.
 */
import { TURNS } from './diagram-turns';

const DIAGRAM_CLASSES = ['actor', 'store', 'external', 'core', 'risk', 'muted'] as const;

type Tone = (typeof TURNS)[number] | 'neutral';

const CLASS_TONES: Record<(typeof DIAGRAM_CLASSES)[number], Tone> = {
  actor: 'violet',
  store: 'gold',
  external: 'sky',
  core: 'leaf',
  risk: 'rust',
  muted: 'neutral',
};

const setTone = (tone: Tone): string =>
  `{ --box-fill: var(--diagram-${tone}-fill); --box-edge: var(--diagram-${tone}-edge); }`;
/** A group is paler than a box, so that a box of its own tone stands out from it. */
const setGroupTone = (
  tone: Tone,
): string => `.cluster[data-tone="${tone}"], .statediagram-cluster[data-tone="${tone}"] {
    --box-fill: var(--diagram-${tone}-group);
  }`;

const FILL = 'var(--box-fill, var(--diagram-neutral-fill))';
const EDGE = 'var(--box-edge, var(--diagram-neutral-edge))';

// The classes come after the shapes, and win.
const TONE_RULES = [
  ...TURNS.map((tone) => `[data-tone="${tone}"] ${setTone(tone)}`),
  ...TURNS.map(setGroupTone),
  ...DIAGRAM_CLASSES.map((name) => `:is(.node, .icon-shape).${name} ${setTone(CLASS_TONES[name])}`),
].join('\n  ');

/** A browser leaves the colours inside a drawing alone, so the reader's own are named here for each token in use. */
const SYSTEM_COLOURS = [
  ...[...TURNS, 'neutral'].flatMap((tone) => [`--diagram-${tone}-fill: Canvas`, `--diagram-${tone}-edge: CanvasText`]),
  ...TURNS.map((tone) => `--diagram-${tone}-group: Canvas`),
  ...['--diagram-inner', '--color-panel', '--color-sunken'].map((name) => `${name}: Canvas`),
  ...['--color-text', '--color-edge', '--color-accent'].map((name) => `${name}: CanvasText`),
].join('; ');

export const DIAGRAM_CSS = `
  ${TONE_RULES}
  .node :is(rect, polygon, circle, path), .actor:not(text, .node, .icon-shape), .actor-man :is(circle, line, path),
  .stateGroup rect {
    fill: ${FILL} !important; stroke: ${EDGE} !important; stroke-width: 2px !important; filter: none !important;
  }
  .node g.label-container { filter: none !important; }
  .node path[stroke="none"] { stroke: none !important; }
  .statediagram-state rect, rect.actor { rx: 0 !important; ry: 0 !important; }
  .node.risk :is(rect, polygon, circle, path) { stroke-dasharray: 6 4; }
  .icon-shape > g { color: ${EDGE} !important; }
  .icon-shape > g > path:not([fill="none"], [fill="transparent"]) { fill: ${FILL} !important; }
  .icon-shape > g > path:not([stroke="none"]) { stroke: ${EDGE} !important; stroke-width: 2px !important; }
  .icon-shape.risk > g > path { stroke-dasharray: 6 4; }
  .cluster rect, .statediagram-cluster rect {
    fill: ${FILL} !important; stroke: ${EDGE} !important; stroke-dasharray: 4 4; filter: none !important;
  }
  .statediagram-cluster rect.inner { fill: none !important; }
  [data-inner] rect:not(.inner) { fill: var(--diagram-inner) !important; fill-opacity: var(--diagram-inner-opacity); }
  .nodeLabel, .cluster-label, .cluster-label span, .label, .label text, .stateLabel, text.actor > tspan,
  .sectionTitle, .sectionTitle > tspan,
  .messageText, .loopText, .loopText > tspan, .noteText, .noteText > tspan, .labelText, .labelText > tspan,
  .edgeLabel, .edgeLabel p, .edgeLabel span {
    color: var(--color-text) !important; fill: var(--color-text) !important; stroke: none !important;
  }
  .cluster-label, .cluster-label span { font-weight: 700; }
  .edgeLabel, .edgeLabel p, .edgeLabel rect, .labelBkg {
    background-color: var(--color-panel) !important; fill: var(--color-panel); opacity: 1;
  }
  .icon-shape :is(.labelBkg, p) { background-color: transparent !important; }
  .flowchart-link, .edgePath path, .transition, .messageLine0, .messageLine1, .actor-line, .loopLine {
    stroke: var(--color-accent) !important; stroke-width: 2px !important;
  }
  .actor-line { stroke: ${EDGE} !important; }
  .marker, .marker path, .arrowheadPath, #arrowhead path, [id$="arrowhead"] path, marker[id*="-barbEnd"] path {
    fill: var(--color-accent) !important; stroke: var(--color-accent) !important;
  }
  .note, .labelBox, .statediagram-note path {
    fill: var(--color-sunken) !important; stroke: var(--color-edge) !important;
  }
  .statediagram-note path[stroke="none"] { stroke: none !important; }
  .activation0, .activation1, .activation2 { fill: ${FILL} !important; stroke: ${EDGE} !important; }
  @media (forced-colors: active) {
    * { ${SYSTEM_COLOURS}; }
  }
`;
