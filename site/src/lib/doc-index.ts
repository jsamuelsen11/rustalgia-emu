/** The index tables of four folder guides: which page has one, its columns, and its rows. */
import type { DocKind, DocRecord } from './doc-records';
import { summaryOf, talliesOf, type Tally } from './progress';
import { REQUIREMENT_KINDS, type RequirementKind } from './requirement-kinds';
import type { SortKind } from './row-sort';
import { STATUSES, type Status } from './status';

const LABELS = {
  id: 'Id',
  title: 'Title',
  category: 'Category',
  kind: 'Kind',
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
  kind: 'requirement-kind',
  priority: 'priority',
  folder: 'text',
  progress: 'natural',
  status: 'status',
  date: 'date',
};

export interface IndexRow extends Partial<Record<ColumnKey, string>> {
  route: string;
  title: string;
  /** The share of a roadmap's items that are closed, in parts of 10000, by which its progress sorts. */
  share?: string;
  kind?: RequirementKind;
  status?: Status;
}

export interface DocIndex {
  name: string;
  columns: { key: ColumnKey; label: string }[];
  rows: IndexRow[];
  /** The statuses the rows have, in the order of `STATUSES`. */
  statuses: { status: Status; count: number }[];
  /** The kinds the rows have, in the order of `REQUIREMENT_KINDS`; none where no row has a kind. */
  kinds: { kind: RequirementKind; count: number }[];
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
      columns: ['id', 'title', 'category', 'kind', 'priority', 'status', 'date'],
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

/** `counts` is a roadmap's. */
function rowOf(record: DocRecord, counts: Tally | undefined): IndexRow {
  const { route, title, id, category, requirementKind, priority, status, date } = record;
  return {
    route,
    title,
    folder: folderOf(record.docPath),
    ...(id === undefined ? {} : { id }),
    ...(category === undefined ? {} : { category }),
    ...(requirementKind === undefined ? {} : { kind: requirementKind }),
    ...(priority === undefined ? {} : { priority }),
    ...(counts === undefined
      ? {}
      : { progress: summaryOf(counts), share: String(Math.round((10_000 * counts.closed) / counts.total)) }),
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
  const own = records.filter((record) => record.kind === table.kind);
  const counts = table.kind === 'roadmap' ? talliesOf(own) : new Map<string, Tally>();
  const rows = own
    .toSorted((a, b) => direction * NUMERIC.compare(sortKey(a), sortKey(b)))
    .map((record) => rowOf(record, counts.get(record.route)));
  return {
    name: table.name,
    columns: table.columns.map((key) => ({ key, label: LABELS[key] })),
    rows,
    statuses: STATUSES.map((status) => ({
      status,
      count: rows.filter((row) => row.status === status).length,
    })).filter(({ count }) => count > 0),
    kinds: REQUIREMENT_KINDS.map((kind) => ({
      kind,
      count: rows.filter((row) => row.kind === kind).length,
    })).filter(({ count }) => count > 0),
  };
}
