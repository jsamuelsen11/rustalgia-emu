import { describe, expect, it } from 'vitest';
import { matches } from './row-filter';

describe('matches', () => {
  const row = { text: 'REQ-0005 Emulate the Game Boy emulation', status: 'approved', kind: 'quality' };

  it('finds every word of the query, in any order and any case', () => {
    expect(matches(row, 'game  EMULATE', '', '')).toBe(true);
    expect(matches(row, 'req-0005', '', '')).toBe(true);
    expect(matches(row, 'saturn', '', '')).toBe(false);
    expect(matches(row, 'game saturn', '', '')).toBe(false);
  });

  it('wants the status too, when one is chosen', () => {
    expect(matches(row, 'game', 'approved', '')).toBe(true);
    expect(matches(row, 'game', 'draft', '')).toBe(false);
  });

  it('wants the kind too, when one is chosen', () => {
    expect(matches(row, 'game', '', 'quality')).toBe(true);
    expect(matches(row, 'game', 'approved', 'constraint')).toBe(false);
  });

  it('lets a row through that has both the status and the kind', () => {
    expect(matches(row, 'game', 'approved', 'quality')).toBe(true);
    expect(matches(row, 'game', 'draft', 'quality')).toBe(false);
  });

  it('lets every row through when nothing is asked', () => {
    expect(matches(row, ' ', '', '')).toBe(true);
  });
});
