import { describe, expect, it } from 'vitest';
import { compareCells, readState, sortRows, writeState, type Direction, type SortKind } from './row-sort';

const STATUSES = ['draft', 'approved', 'superseded'];

const sorted = (kind: SortKind, ...values: string[]) => values.toSorted((a, b) => compareCells(kind, a, b, STATUSES));

describe('compareCells', () => {
  it('compares the numbers in identifiers and shares as numbers', () => {
    expect(sorted('natural', 'R10-01', 'R2-01')).toEqual(['R2-01', 'R10-01']);
    expect(sorted('natural', '10000', '975')).toEqual(['975', '10000']);
  });

  it('orders priorities and statuses by rank, not by alphabet', () => {
    expect(sorted('priority', 'could', 'must', 'should')).toEqual(['must', 'should', 'could']);
    expect(sorted('status', 'superseded', 'approved', 'draft')).toEqual(STATUSES);
  });

  it('orders the kinds of a requirement as the contract lists them', () => {
    const kinds = sorted('requirement-kind', 'constraint', 'functional', 'quality');
    expect(kinds).toEqual(['functional', 'quality', 'constraint']);
  });

  it('orders dates and words', () => {
    expect(sorted('date', '2026-12-01', '2026-11-30')).toEqual(['2026-11-30', '2026-12-01']);
    expect(sorted('text', 'bus', 'Audio')).toEqual(['Audio', 'bus']);
  });
});

describe('sortRows', () => {
  const rows = ['b', '', 'a', 'b'].map((word, position) => ({ cells: { word }, position }));
  const order = (direction: Direction) =>
    sortRows(rows, 'word', 'text', direction, STATUSES).map((row) => row.position);

  it('puts an empty cell last, and keeps the built order of a tie, in both directions', () => {
    expect(order('asc')).toEqual([2, 0, 3, 1]);
    expect(order('desc')).toEqual([0, 3, 2, 1]);
  });

  it('leaves the rows it was given as they were', () => {
    order('asc');
    expect(rows.map((row) => row.position)).toEqual([0, 1, 2, 3]);
  });
});

describe('the address', () => {
  const columns = ['id', 'date'];

  it('drops a column and a direction it does not know', () => {
    expect(readState('?sort=nope&dir=sideways&q=a+b', ['id'])).toEqual({ dir: 'asc', q: 'a b', status: '', kind: '' });
  });

  it('is written back as it was read', () => {
    const search = '?sort=date&dir=desc&q=bus&status=draft&kind=quality';
    expect(writeState(readState(search, columns))).toBe(search);
  });

  it('leaves the defaults out', () => {
    expect(writeState({ dir: 'asc', q: '', status: '', kind: '' })).toBe('');
    expect(writeState({ dir: 'desc', q: '', status: '', kind: '' })).toBe('');
    expect(writeState({ sort: 'id', dir: 'asc', q: '', status: '', kind: '' })).toBe('?sort=id');
  });
});
