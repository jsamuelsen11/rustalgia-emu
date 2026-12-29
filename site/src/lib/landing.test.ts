import { describe, expect, it } from 'vitest';
import { docIdOf } from './doc-ids';
import { kindOf, type DocRecord } from './doc-records';
import { countsByKind, recentWindow, statusMeanings } from './landing';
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

describe('recentWindow', () => {
  const dated = (number: number, date: string, more: Partial<DocRecord> = {}): DocRecord =>
    record(`adr/${String(number).padStart(4, '0')}-a.mdx`, { status: 'approved', date, ...more });
  const ids = (records: DocRecord[]): (string | undefined)[] => records.map(({ id }) => id);
  const today = '2026-12-28';

  it('takes a document 90 days old, and not one a day older', () => {
    const records = [dated(1, '2026-09-29'), dated(2, '2026-09-28')];
    expect(ids(recentWindow(records, today, 90, 0))).toEqual(['0001']);
    expect(ids(recentWindow(records, today, undefined, 0))).toEqual(['0001']);
  });

  it('gives the eight newest when fewer are in the window', () => {
    const inside = [1, 2, 3].map((number) => dated(number, `2026-12-0${String(number)}`));
    const older = Array.from({ length: 20 }, (_, at) => dated(at + 10, `2026-01-${String(at + 1).padStart(2, '0')}`));
    expect(ids(recentWindow([...older, ...inside], today))).toEqual([
      '0003',
      '0002',
      '0001',
      '0029',
      '0028',
      '0027',
      '0026',
      '0025',
    ]);
  });

  it('gives every document in the window, however many, and no older one', () => {
    const inside = Array.from({ length: 12 }, (_, at) => dated(at + 1, '2026-12-20'));
    expect(recentWindow([...inside, dated(99, '2026-01-01')], today)).toHaveLength(12);
  });

  it('gives only documents with a status and a date, newest first, then by route', () => {
    const records = [
      dated(1, '2026-12-01'),
      dated(3, '2026-12-20', { status: 'draft' }),
      dated(2, '2026-12-20'),
      record('adr/0004-d.mdx', { date: '2026-12-24' }),
      record('adr/0005-e.mdx', { status: 'draft' }),
    ];
    expect(ids(recentWindow(records, today))).toEqual(['0002', '0003', '0001']);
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
