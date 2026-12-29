/** What the landing page shows of the documents: how many of each kind, the latest, and what their statuses mean. */
import { mdxToMdast } from 'satteri';
import type { DocKind, DocRecord } from './doc-records';
import { childrenOf, textOf } from './glossary';
import { FLOOR, inWindow } from './recent-window';
import { STATUSES, type Status } from './status';

interface KindCount {
  kind: DocKind;
  label: string;
  count: number;
  /** The route of the kind's index page or folder guide. */
  href: string;
}

/** The kinds in the order to show them, each with its name for one and for several, and its folder's route. */
const KINDS: readonly { kind: Exclude<DocKind, 'guide'>; one: string; many: string; folder: string }[] = [
  { kind: 'requirement', one: 'Requirement', many: 'Requirements', folder: 'requirements/' },
  { kind: 'architecture', one: 'Architecture overview', many: 'Architecture overviews', folder: 'architecture/' },
  { kind: 'decision', one: 'Decision', many: 'Decisions', folder: 'adr/' },
  { kind: 'research', one: 'Research note', many: 'Research notes', folder: 'research/' },
  { kind: 'glossary', one: 'Glossary', many: 'Glossaries', folder: 'glossary/' },
  { kind: 'roadmap', one: 'Roadmap', many: 'Roadmaps', folder: 'roadmap/' },
  { kind: 'design', one: 'Design', many: 'Designs', folder: 'designs/' },
  { kind: 'plan', one: 'Plan', many: 'Plans', folder: 'plans/' },
  { kind: 'playbook', one: 'Playbook', many: 'Playbooks', folder: 'playbooks/' },
];

function byRoute(a: DocRecord, b: DocRecord): number {
  return a.route < b.route ? -1 : a.route > b.route ? 1 : 0;
}

/** How many documents each kind has. Folder guides are not counted, and a kind with no documents is left out. */
export function countsByKind(records: DocRecord[]): KindCount[] {
  const routes = new Set(records.map(({ route }) => route));
  return KINDS.flatMap(({ kind, one, many, folder }) => {
    const members = records.filter((record) => record.kind === kind).toSorted(byRoute);
    const [first] = members;
    if (first === undefined) {
      return [];
    }
    // A folder without a guide has no page of its own, so its first document stands in.
    const href = routes.has(folder) ? folder : first.route;
    return [{ kind, label: members.length === 1 ? one : many, count: members.length, href }];
  });
}

/** Documents with a status, dated within `days` before `today`, newest first; never fewer than `floor`. */
export function recentWindow(records: DocRecord[], today: string, days = 90, floor = FLOOR): DocRecord[] {
  const dated = records
    .filter(
      (record): record is DocRecord & { date: string } => record.status !== undefined && record.date !== undefined,
    )
    .toSorted((a, b) => b.date.localeCompare(a.date) || byRoute(a, b));
  const inside = dated.filter(({ date }) => inWindow(date, today, days));
  // The newest come first, so those inside the window are the first of the list.
  return dated.slice(0, Math.max(inside.length, floor));
}

/** What each status means, from the first table in the "Status" section of `docs/index.mdx`. */
export function statusMeanings(guideSource: string): { status: Status; meaning: string }[] {
  const nodes = mdxToMdast(guideSource).children;
  const at = nodes.findIndex((node) => node.type === 'heading' && textOf(node) === 'Status');
  const heading = nodes[at];
  const depth = heading?.type === 'heading' ? heading.depth : 0;
  const rest = nodes.slice(at + 1);
  const end = rest.findIndex((node) => node.type === 'heading' && node.depth <= depth);
  const section = heading === undefined ? [] : rest.slice(0, end === -1 ? undefined : end);
  const table = section.find((node) => node.type === 'table');
  const rows = table === undefined ? [] : childrenOf(table).map((row) => childrenOf(row).map(textOf));
  return STATUSES.map((status) => {
    const meaning = rows.find(([word]) => word === status)?.[1];
    if (meaning === undefined || meaning === '') {
      throw new Error(`The table under "Status" in docs/index.mdx has no meaning for "${status}"; add its row there`);
    }
    return { status, meaning };
  });
}
