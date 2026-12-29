/** How far a roadmap is, from the items of its task lists: the state of each, their counts, and the counts in words. */
import { mdxToMdast, type MdastNode } from 'satteri';

/** The roadmap template, `docs/roadmap/_template.mdx`, says what each means and how an item is marked with it. */
export const ITEM_STATES = ['done', 'started', 'ready', 'waiting', 'deferred', 'dropped'] as const;
export type ItemState = (typeof ITEM_STATES)[number];

export interface Item {
  /** Such as `R1-32`. */
  id: string | undefined;
  state: ItemState;
}

export type Tally = Record<ItemState, number> & { total: number; closed: number };

/** An item's identifier, in parts: the letters of its roadmap, the number of its phase, its two digits. */
const ID = /\b([A-Z]{1,2})(\d+)-(\d{2})\b/;
const RANGE = new RegExp(`${ID.source}\\s+to\\s+${ID.source}`, 'g');
const EVERY_ID = new RegExp(ID.source, 'g');
/** From "Depends on" to the end of the sentence, over as many lines as it takes. */
const DEPENDS_ON = /\bDepends\s+on\s([\s\S]*?)(?:\.(?=\s|$)|\n\n|$)/g;
/** "every item of phases 1, 2, and 4", or "every item in phases 1 to 5". */
const PHASES = /\bevery item (?:of|in) phases? (\d+(?:(?:,? and |, | to )\d+)*)/g;

const DEFERRED = /^Deferred by the owner on\b/m;
const STARTED = /^Started on \d{4}-\d{2}-\d{2}\b/m;

interface RawItem {
  id: string | undefined;
  /** Its state by its own marks; undefined if it has none, and is ready or waiting. */
  marked: ItemState | undefined;
  text: string;
}

function childrenOf(node: MdastNode | undefined): readonly MdastNode[] {
  return node !== undefined && 'children' in node ? node.children : [];
}

const isItem = (node: MdastNode): boolean => node.type === 'listItem' && typeof node.checked === 'boolean';

/** The words of a node, with its line breaks and without its comments. An item inside it has words of its own. */
function textOf(node: MdastNode): string {
  if (node.type === 'text' || node.type === 'inlineCode') {
    return node.value;
  }
  if (node.type === 'break') {
    return '\n';
  }
  const isBlock = ['listItem', 'list', 'blockquote'].includes(node.type);
  return childrenOf(node)
    .filter((child) => !isItem(child))
    .map(textOf)
    .join(isBlock ? '\n\n' : '');
}

function markedState(item: MdastNode, text: string): ItemState | undefined {
  if (childrenOf(childrenOf(item)[0])[0]?.type === 'delete') {
    return 'dropped';
  }
  if ('checked' in item && item.checked === true) {
    return 'done';
  }
  if (DEFERRED.test(text)) {
    return 'deferred';
  }
  return STARTED.test(text) ? 'started' : undefined;
}

function rawItems(source: string): RawItem[] {
  const items: RawItem[] = [];
  const visit = (nodes: readonly MdastNode[]): void => {
    for (const node of nodes) {
      if (isItem(node)) {
        const text = textOf(node);
        const id = ID.exec(text);
        items.push({ id: id?.index === 0 ? id[0] : undefined, marked: markedState(node, text), text });
      }
      visit(childrenOf(node));
    }
  };
  visit(mdxToMdast(source).children);
  return items;
}

/** The letters of an identifier, and its number with the phase first, by which identifiers have an order. */
function partsOf(id: string): { letters: string; phase: number; number: number } | undefined {
  const [, letters, phase, digits] = ID.exec(id) ?? [];
  return letters === undefined
    ? undefined
    : { letters, phase: Number(phase), number: Number(`${phase ?? ''}${digits ?? ''}`) };
}

/** The phases a list such as "1, 2, and 4" or "1 to 5" names. */
function phasesIn(list: string): number[] {
  const single = [...list.matchAll(/\d+/g)].map(([number]) => Number(number));
  const ranges = [...list.matchAll(/(\d+) to (\d+)/g)].flatMap(([, first, last]) =>
    Array.from({ length: Math.max(0, Number(last) - Number(first) + 1) }, (_, step) => Number(first) + step),
  );
  return [...single, ...ranges];
}

/** Whether an item's text names, after "Depends on", one of the open items other than itself. */
function waitsFor(item: RawItem, open: ReadonlySet<string>): boolean {
  const own = item.id === undefined ? undefined : partsOf(item.id);
  const others = [...open].filter((id) => id !== item.id);
  return [...item.text.matchAll(DEPENDS_ON)].some(([, words = '']) => {
    const clause = words.replaceAll(/\s+/g, ' ');
    const named = new Set([...clause.matchAll(EVERY_ID)].map(([id]) => id));
    const ranges = [...clause.matchAll(RANGE)].map(([range]) => range.split(' to ').map(partsOf));
    // "Every item of phase 1" means this roadmap's, so an item with no identifier cannot say which.
    const phases = new Set([...clause.matchAll(PHASES)].flatMap(([, list = '']) => phasesIn(list)));
    return others.some((id) => {
      const other = partsOf(id);
      return (
        named.has(id) ||
        (other !== undefined &&
          ((other.letters === own?.letters && phases.has(other.phase)) ||
            ranges.some(
              ([first, last]) =>
                first?.letters === other.letters &&
                last?.letters === other.letters &&
                first.number <= other.number &&
                other.number <= last.number,
            )))
      );
    });
  });
}

/** Every checkbox item of every roadmap, by route, each with one state. Dependencies resolve across roadmaps. */
export function itemsOf(roadmaps: { route: string; source: string }[]): Map<string, Item[]> {
  const raw = roadmaps.map(({ route, source }) => ({ route, items: rawItems(source) }));
  const open = new Set(
    raw
      .flatMap(({ items }) => items)
      .filter(({ marked }) => marked === undefined || marked === 'started')
      .flatMap(({ id }) => id ?? []),
  );
  return new Map(
    raw.map(({ route, items }) => [
      route,
      items.map((item) => ({ id: item.id, state: item.marked ?? (waitsFor(item, open) ? 'waiting' : 'ready') })),
    ]),
  );
}

/** Counts by state; `total` leaves out dropped items; `closed` is done plus deferred. */
export function tally(items: Item[]): Tally {
  const counts = { done: 0, started: 0, ready: 0, waiting: 0, deferred: 0, dropped: 0 };
  for (const { state } of items) {
    counts[state] += 1;
  }
  return { ...counts, total: items.length - counts.dropped, closed: counts.done + counts.deferred };
}

/** The counts of each roadmap, by route. One with no items, or only dropped ones, has none. */
export function talliesOf(roadmaps: { route: string; source: string }[]): Map<string, Tally> {
  const tallies = [...itemsOf(roadmaps)].map(([route, items]) => [route, tally(items)] as const);
  return new Map(tallies.filter(([, { total }]) => total > 0));
}

/** "116 of 119 done · 3 deferred": done first, then each other state that is not zero, in the order of ITEM_STATES. */
export function summaryOf(counts: Tally, separator = ' · '): string {
  return [
    `${String(counts.done)} of ${String(counts.total)} done`,
    ...ITEM_STATES.filter((state) => state !== 'done' && counts[state] > 0).map(
      (state) => `${String(counts[state])} ${state}`,
    ),
  ].join(separator);
}
