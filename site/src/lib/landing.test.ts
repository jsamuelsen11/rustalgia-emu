import { describe, expect, it } from 'vitest';
import { docIdOf } from './doc-ids';
import { kindOf, type DocRecord } from './doc-records';
import { countsByKind, recentDocs, statusMeanings } from './landing';
import { routeFor } from './routes';
import { STATUSES } from './status';

function record(docPath: string, more: Partial<DocRecord> = {}): DocRecord {
  const id = docIdOf(docPath);
  return {
    docPath,
    route: routeFor(docPath),
    kind: kindOf(docPath),
    title: docPath,
    source: '',
    ...(id === undefined ? {} : { id }),
    ...more,
  };
}

describe('countsByKind', () => {
  it('counts the documents of each kind, without folder guides, and leaves out a kind with none', () => {
    const records = [
      record('index.mdx'),
      record('adr/index.mdx'),
      record('adr/0001-a.mdx'),
      record('requirements/index.mdx'),
      record('requirements/x/REQ-0001-a.mdx'),
      record('requirements/x/REQ-0002-b.mdx'),
      record('plans/index.mdx'),
    ];
    expect(countsByKind(records)).toEqual([
      { kind: 'requirement', label: 'Requirements', count: 2, href: 'requirements/' },
      { kind: 'decision', label: 'Decision', count: 1, href: 'adr/' },
    ]);
  });

  it('links a kind whose folder has no guide to its first document', () => {
    const records = [record('playbooks/b.mdx'), record('playbooks/a.mdx')];
    expect(countsByKind(records).map(({ href }) => href)).toEqual(['playbooks/a/']);
  });
});

describe('recentDocs', () => {
  const records = [
    record('adr/0001-a.mdx', { status: 'approved', date: '2026-12-01' }),
    record('adr/0003-c.mdx', { status: 'draft', date: '2026-12-20' }),
    record('adr/0002-b.mdx', { status: 'approved', date: '2026-12-20' }),
    record('adr/0004-d.mdx', { date: '2026-12-24' }),
    record('adr/0005-e.mdx', { status: 'draft' }),
  ];

  it('gives the documents with a status, newest first, then by route, and one without a date last', () => {
    expect(recentDocs(records, 9).map(({ id }) => id)).toEqual(['0002', '0003', '0001', '0005']);
  });

  it('gives no more than the limit', () => {
    expect(recentDocs(records, 1).map(({ id }) => id)).toEqual(['0002']);
  });
});

describe('statusMeanings', () => {
  const row = (status: string): string => `| \`${status}\` | What ${status} means. | The owner |\n`;
  const guide = (statuses: readonly string[]): string =>
    '# Guide\n\n| Status | Meaning |\n|---|---|\n| `draft` | Another table. |\n\n### Status\n\nWords.\n\n' +
    `| Status | Meaning | Who |\n|---|---|---|\n${statuses.map(row).join('')}` +
    '\n| Type | `draft` |\n|---|---|\n| ADR | yes |\n\n### Dates\n';

  it('reads each status and its meaning from the table under "Status", in the order of the status list', () => {
    expect(statusMeanings(guide(STATUSES.toReversed()))).toEqual(
      STATUSES.map((status) => ({ status, meaning: `What ${status} means.` })),
    );
  });

  it('throws, naming the status, when one has no row', () => {
    expect(() => statusMeanings(guide(STATUSES.filter((status) => status !== 'retired')))).toThrow(/"retired"/);
    expect(() => statusMeanings('# Guide\n')).toThrow(/"draft"/);
  });

  it('reads no table of a later section', () => {
    const elsewhere = guide(STATUSES).replace('Words.', 'Words.\n\n### Elsewhere');
    expect(() => statusMeanings(elsewhere)).toThrow(/"draft"/);
    const under = guide(STATUSES).replace('Words.', 'Words.\n\n#### The words');
    expect(statusMeanings(under)).toHaveLength(STATUSES.length);
  });
});
