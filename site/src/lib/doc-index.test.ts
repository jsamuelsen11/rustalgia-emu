import { describe, expect, it } from 'vitest';
import { docIdOf } from './doc-ids';
import { indexFor, SORT_KINDS } from './doc-index';
import { kindOf, type DocRecord } from './doc-records';
import { routeFor } from './routes';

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

const records = [
  record('adr/index.mdx'),
  record('adr/0009-x.mdx', { title: 'Nine', status: 'approved', date: '2026-12-16' }),
  record('adr/0021-y.mdx', { status: 'superseded' }),
  record('requirements/platforms/speed/REQ-0042-x.mdx', {
    category: 'platforms',
    requirementKind: 'quality',
    priority: 'must',
  }),
  record('requirements/emulation/consoles/REQ-0005-x.mdx'),
  record('research/topics/hosts/R10-01-x.mdx', { status: 'draft' }),
  record('research/spikes/R5-02-x.mdx', { status: 'approved' }),
  record('research/emulators/sega/R1-52-x.mdx', { status: 'approved' }),
  record('research/topics/hosts/index.mdx'),
  record('roadmap/research.mdx', { source: '- [x] a\n- [ ] b\n' }),
  record('roadmap/project.mdx'),
];

const ids = (route: string) => indexFor(route, records)?.rows.map((row) => row.id);

describe('indexFor', () => {
  it('lists the documents of the kind, without the folder guides', () => {
    expect(ids('adr/')).toEqual(['0021', '0009']);
    expect(ids('requirements/')).toEqual(['REQ-0005', 'REQ-0042']);
  });

  it('orders identifiers by their numbers, not letter by letter', () => {
    expect(ids('research/')).toEqual(['R1-52', 'R5-02', 'R10-01']);
  });

  it('orders roadmaps by file name', () => {
    expect(indexFor('roadmap/', records)?.rows.map((row) => row.route)).toEqual([
      'roadmap/project/',
      'roadmap/research/',
    ]);
  });

  it('gives no table to any other page', () => {
    expect(indexFor('adr/0009-x/', records)).toBeUndefined();
    expect(indexFor('research/topics/hosts/', records)).toBeUndefined();
    expect(indexFor('designs/', records)).toBeUndefined();
  });

  it('names each table and its columns', () => {
    const shape = (route: string) => {
      const index = indexFor(route, records);
      return [index?.name, ...(index?.columns ?? []).map((column) => column.label)];
    };
    expect(shape('requirements/')).toEqual([
      'All requirements',
      'Id',
      'Title',
      'Category',
      'Kind',
      'Priority',
      'Status',
      'Date',
    ]);
    expect(shape('adr/')).toEqual(['All decisions', 'Id', 'Title', 'Status', 'Date']);
    expect(shape('research/')).toEqual(['All research notes', 'Id', 'Title', 'Folder', 'Status', 'Date']);
    expect(shape('roadmap/')).toEqual(['All roadmaps', 'Title', 'Progress', 'Status', 'Date']);
  });

  it('fills the cells from the document', () => {
    expect(indexFor('adr/', records)?.rows[1]).toMatchObject({ title: 'Nine', status: 'approved', date: '2026-12-16' });
    expect(indexFor('requirements/', records)?.rows[1]).toMatchObject({
      category: 'platforms',
      kind: 'quality',
      priority: 'must',
    });
    expect(indexFor('research/', records)?.rows.map((row) => row.folder)).toEqual([
      'emulators/sega',
      'spikes',
      'topics/hosts',
    ]);
    // A roadmap with no items has no progress to tell.
    expect(indexFor('roadmap/', records)?.rows.map((row) => row.progress)).toEqual([
      undefined,
      '1 of 2 done · 1 ready',
    ]);
  });

  it('gives a roadmap its counts in words, and sorts it by the share of its items that are closed', () => {
    const rows = indexFor('roadmap/', [
      record('roadmap/a.mdx', { source: '- [x] **A1-01** a\n- [ ] **A1-02** a\n      Depends on B1-01.\n' }),
      record('roadmap/b.mdx', { source: '- [ ] **B1-01** b\n' }),
      record('roadmap/c.mdx', { source: '- [x] c\n- [ ] c\n      Deferred by the owner on 2026-12-13.\n' }),
      record('roadmap/d.mdx'),
    ])?.rows;
    expect(rows?.map(({ progress, share }) => [progress, share])).toEqual([
      // Its open item waits for one of another roadmap.
      ['1 of 2 done · 1 waiting', '5000'],
      ['0 of 1 done · 1 ready', '0'],
      ['1 of 2 done · 1 deferred', '10000'],
      [undefined, undefined],
    ]);
  });

  it('counts the kinds present, and only where rows have one', () => {
    expect(indexFor('requirements/', records)?.kinds).toEqual([{ kind: 'quality', count: 1 }]);
    expect(indexFor('adr/', records)?.kinds).toEqual([]);
  });

  it('counts the statuses present, in the order of the status list', () => {
    expect(indexFor('research/', records)?.statuses).toEqual([
      { status: 'draft', count: 1 },
      { status: 'approved', count: 2 },
    ]);
  });
});

describe('SORT_KINDS', () => {
  it('says how each column compares', () => {
    expect(SORT_KINDS).toEqual({
      id: 'natural',
      title: 'text',
      category: 'text',
      kind: 'requirement-kind',
      priority: 'priority',
      folder: 'text',
      progress: 'natural',
      status: 'status',
      date: 'date',
    });
  });
});
