/**
 * Writes the tone of each part of a drawing that its structure gives one, as `data-tone`: groups and participants take
 * the tones in turn, and a shape has its own. diagram-css.ts holds the colours, and what the names here mean. Mermaid
 * does not say in a drawing which shape a node has or whose an activation is, so both are read from where things are.
 */
import { isDiamond, isStadium, type Point } from '../lib/diagram-shapes';
import { TURNS } from '../lib/diagram-turns';

const turn = (index: number): string => TURNS[index % TURNS.length] ?? TURNS[0];

const pointsAlong = (path: SVGPathElement): Point[] => {
  const length = path.getTotalLength();
  return Array.from({ length: 40 }, (_, step) => path.getPointAtLength((length * step) / 40));
};

/** A cylinder is a store, a diamond is a choice, and a rounded or stadium shape is a start or an end. */
function toneOfShape(node: Element): string | undefined {
  // A cylinder is one path; the other shapes made of paths have a group around them.
  if (node.querySelector(':scope > path.label-container.outer-path')) {
    return 'gold';
  }
  const polygon = node.querySelector<SVGPolygonElement>(':scope > polygon.label-container');
  if (polygon && isDiamond([...polygon.points])) {
    return 'violet';
  }
  const round = node.querySelector(':scope > rect.label-container')?.getAttribute('rx') ?? '0';
  const path = node.querySelector<SVGPathElement>(':scope > g.label-container.outer-path > path');
  return Number(round) > 0 || (path && isStadium(pointsAlong(path))) ? 'sky' : undefined;
}

function setShapes(svg: SVGSVGElement): void {
  for (const node of svg.querySelectorAll<SVGElement>('.node')) {
    const tone = toneOfShape(node);
    if (tone) {
      node.dataset['tone'] = tone;
    }
  }
}

/** Groups are beside each other in a drawing, also one that is inside another, so that is seen by their boxes. */
function setGroups(svg: SVGSVGElement): void {
  const groups = [...svg.querySelectorAll<SVGElement>('.cluster, .statediagram-cluster')].map((group) => ({
    group,
    box: (group.querySelector('rect') ?? group).getBoundingClientRect(),
  }));
  for (const [index, { group, box }] of groups.entries()) {
    group.dataset['tone'] = turn(index);
    const isInner = groups.some(
      ({ group: other, box: outer }) =>
        other !== group &&
        outer.left < box.left &&
        outer.right > box.right &&
        outer.top < box.top &&
        outer.bottom > box.bottom,
    );
    if (isInner) {
      group.dataset['inner'] = '';
    }
  }
}

/** A participant's words are centred on its lifeline, and an activation is on it, or a little to its right. */
function setParticipants(svg: SVGSVGElement): void {
  const lines = [...svg.querySelectorAll<SVGLineElement>('line.actor-line')]
    .map((line) => ({ line, x: line.x1.baseVal.value }))
    .sort((one, other) => one.x - other.x);
  const toneAt = (x: number): string => {
    const distances = lines.map((each) => Math.abs(each.x - x));
    return turn(distances.indexOf(Math.min(...distances)));
  };
  if (lines.length === 0) {
    return;
  }
  for (const { line, x } of lines) {
    line.dataset['tone'] = toneAt(x);
  }
  for (const words of svg.querySelectorAll('text.actor')) {
    if (words.parentElement) {
      words.parentElement.dataset['tone'] = toneAt(Number(words.getAttribute('x')));
    }
  }
  for (const bar of svg.querySelectorAll<SVGRectElement>('rect:is(.activation0, .activation1, .activation2)')) {
    bar.dataset['tone'] = toneAt(bar.x.baseVal.value + bar.width.baseVal.value / 2);
  }
}

function setTones(panel: Element): void {
  const svg = panel.querySelector<SVGSVGElement>(':scope > svg');
  if (!svg) {
    return;
  }
  if (svg.matches('.flowchart')) {
    setShapes(svg);
  }
  setGroups(svg);
  setParticipants(svg);
}

for (const panel of document.querySelectorAll('.prose pre.mermaid')) {
  // A change of mode draws every diagram again, as a new element.
  new MutationObserver(() => {
    setTones(panel);
  }).observe(panel, { childList: true });
  setTones(panel);
}
