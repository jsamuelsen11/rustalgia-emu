/** The sorting of the index tables, and its place in the address. It runs in the browser, like the filter. */
import { REQUIREMENT_KINDS } from './requirement-kinds';

export type SortKind = 'text' | 'natural' | 'date' | 'status' | 'priority' | 'requirement-kind';

export type Direction = 'asc' | 'desc';

export interface SortRow {
  /** The plain value of each cell, by column. */
  cells: Record<string, string>;
  /** Where the row stands in the built table. */
  position: number;
}

const WORDS = new Intl.Collator('en');
/** Puts R2-01 before R10-01. */
const NUMBERS = new Intl.Collator('en', { numeric: true });
const PRIORITIES = ['must', 'should', 'could'];

/** A value that the order does not name comes after all that it does. */
function rank(order: readonly string[], value: string): number {
  const place = order.indexOf(value);
  return place === -1 ? order.length : place;
}

/** Ascending order of two cells that both have text. `statuses` is the order for the `status` kind. */
export function compareCells(kind: SortKind, a: string, b: string, statuses: readonly string[]): number {
  switch (kind) {
    case 'natural':
      return NUMBERS.compare(a, b);
    case 'date':
      return Date.parse(a) - Date.parse(b);
    case 'status':
      return rank(statuses, a) - rank(statuses, b);
    case 'priority':
      return rank(PRIORITIES, a) - rank(PRIORITIES, b);
    case 'requirement-kind':
      return rank(REQUIREMENT_KINDS, a) - rank(REQUIREMENT_KINDS, b);
    case 'text':
      return WORDS.compare(a, b);
  }
}

/** A new array. An empty cell comes last in both directions; a tie keeps `position` order. */
export function sortRows<T extends SortRow>(
  rows: readonly T[],
  key: string,
  kind: SortKind,
  direction: Direction,
  statuses: readonly string[],
): T[] {
  const sign = direction === 'asc' ? 1 : -1;
  return rows.toSorted((first, second) => {
    const a = first.cells[key] ?? '';
    const b = second.cells[key] ?? '';
    const order =
      a === '' || b === '' ? Number(a === '') - Number(b === '') : sign * compareCells(kind, a, b, statuses);
    return order || first.position - second.position;
  });
}

export interface TableState {
  sort?: string;
  dir: Direction;
  q: string;
  status: string;
  kind: string;
}

/** Reads the five parameters. A `sort` not in `columns`, or a `dir` that is neither word, is dropped. */
export function readState(search: string, columns: readonly string[]): TableState {
  const parameters = new URLSearchParams(search);
  const sort = parameters.get('sort');
  return {
    ...(sort !== null && columns.includes(sort) ? { sort } : {}),
    dir: parameters.get('dir') === 'desc' ? 'desc' : 'asc',
    q: parameters.get('q') ?? '',
    status: parameters.get('status') ?? '',
    kind: parameters.get('kind') ?? '',
  };
}

/** The query string for a state, with defaults left out; `''` for the built order with no filter. */
export function writeState(state: TableState): string {
  const parameters = new URLSearchParams();
  if (state.sort !== undefined) {
    parameters.set('sort', state.sort);
    // The built order has no direction.
    if (state.dir === 'desc') {
      parameters.set('dir', state.dir);
    }
  }
  if (state.q !== '') {
    parameters.set('q', state.q);
  }
  if (state.status !== '') {
    parameters.set('status', state.status);
  }
  if (state.kind !== '') {
    parameters.set('kind', state.kind);
  }
  const query = parameters.toString();
  return query === '' ? '' : `?${query}`;
}
