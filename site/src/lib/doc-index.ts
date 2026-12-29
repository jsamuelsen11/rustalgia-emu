/** The index tables of four folder guides: which page has one, its columns, and its rows. */
import type { DocKind, DocRecord } from './doc-records';
import { itemsOf, tally } from './progress';
import type { SortKind } from './row-sort';
import { STATUSES, type Status } from './status';

const LABELS = {
  id: 'Id',
  title: 'Title',
  category: 'Category',
  priority: 'Priority',
  folder: 'Folder',
  progress: 'Progress',
  status: 'Status',
  date: 'Date',
} as const;

export type ColumnKey = keyof typeof LABELS;

/** How the values of each column compare. */
export const SORT_KINDS: Record<ColumnKey, SortKind> = {
  id: 'natural',
  title: 'text',
  category: 'text',
  priority: 'priority',
  folder: 'text',
  progress: 'natural',
  status: 'status',
  date: 'date',
};

export interface IndexRow extends Partial<Record<ColumnKey, string>> {
  route: string;
  title: string;
  status?: Status;
}

export interface DocIndex {
  name: string;
  columns: { key: ColumnKey; label: string }[];
  rows: IndexRow[];
  /** The statuses the rows have, in the order of `STATUSES`. */
  statuses: { status: Status; count: number }[];
}

interface Table {
  kind: DocKind;
  name: string;
  columns: readonly ColumnKey[];
  newestFirst?: boolean;
}

const TABLES = new Map<string, Table>([
  [
    'requirements/',
    {
      kind: 'requirement',
      name: 'All requirements',
      columns: ['id', 'title', 'category', 'priority', 'status', 'date'],
    },
  ],
  ['adr/', { kind: 'decision', name: 'All decisions', columns: ['id', 'title', 'status', 'date'], newestFirst: true }],
  ['research/', { kind: 'research', name: 'All research notes', columns: ['id', 'title', 'folder', 'status', 'date'] }],
  ['roadmap/', { kind: 'roadmap', name: 'All roadmaps', columns: ['title', 'progress', 'status', 'date'] }],
]);

/** Puts R2-01 before R10-01. */
const NUMERIC = new Intl.Collator('en', { numeric: true });

/** A document without an identifier sorts by its file name. */
function sortKey(record: DocRecord): string {
  return record.id ?? record.docPath;
}

/** The folders between a kind's own folder and the file: `topics/hosts` for `research/topics/hosts/R3-01-x.mdx`. */
function folderOf(docPath: string): string {
  return docPath.split('/').slice(1, -1).join('/');
}

function rowOf(record: DocRecord): IndexRow {
  const { route, title, id, category, priority, status, date } = record;
  const { done, total } = tally(record.kind === 'roadmap' ? (itemsOf([record]).get(route) ?? []) : []);
  return {
    route,
    title,
    folder: folderOf(record.docPath),
    ...(id === undefined ? {} : { id }),
    ...(category === undefined ? {} : { category }),
    ...(priority === undefined ? {} : { priority }),
    ...(total === 0 ? {} : { progress: `${String(done)} of ${String(total)}` }),
    ...(status === undefined ? {} : { status }),
    ...(date === undefined ? {} : { date }),
  };
}

/** The table that belongs on a page, or undefined for a page that has none. */
export function indexFor(route: string, records: DocRecord[]): DocIndex | undefined {
  const table = TABLES.get(route);
  if (table === undefined) {
    return undefined;
  }
  const direction = table.newestFirst === true ? -1 : 1;
  const rows = records
    .filter((record) => record.kind === table.kind)
    .toSorted((a, b) => direction * NUMERIC.compare(sortKey(a), sortKey(b)))
    .map(rowOf);
  return {
    name: table.name,
    columns: table.columns.map((key) => ({ key, label: LABELS[key] })),
    rows,
    statuses: STATUSES.map((status) => ({
      status,
      count: rows.filter((row) => row.status === status).length,
    })).filter(({ count }) => count > 0),
  };
}
