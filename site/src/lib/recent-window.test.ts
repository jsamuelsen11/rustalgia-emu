import { describe, expect, it } from 'vitest';
import {
  DEFAULT_WINDOW,
  daysBefore,
  documentsOf,
  FLOOR,
  inWindow,
  nextWindow,
  windowOf,
  WINDOWS,
} from './recent-window';

describe('documentsOf', () => {
  it('counts one document and several', () => {
    expect([0, 1, 2].map(documentsOf)).toEqual(['0 documents', '1 document', '2 documents']);
    expect(FLOOR).toBe(8);
  });
});

describe('daysBefore', () => {
  it('counts whole days, across months and years, and is negative for a later day', () => {
    expect(daysBefore('2026-03-01', '2026-02-28')).toBe(1);
    expect(daysBefore('2027-01-01', '2026-12-31')).toBe(1);
    expect(daysBefore('2026-12-28', '2026-12-28')).toBe(0);
    expect(daysBefore('2026-12-28', '2026-12-30')).toBe(-2);
    // The clocks of many places change between these two days.
    expect(daysBefore('2026-04-01', '2026-03-01')).toBe(31);
  });
});

describe('inWindow', () => {
  it('takes a day at most that many days old, and any later day', () => {
    expect(inWindow('2026-12-21', '2026-12-28', 7)).toBe(true);
    expect(inWindow('2026-12-20', '2026-12-28', 7)).toBe(false);
    expect(inWindow('2026-12-29', '2026-12-28', 7)).toBe(true);
  });
});

describe('windowOf', () => {
  it('gives the stored window when it is a choice, otherwise the default', () => {
    expect(WINDOWS.map((days) => windowOf(String(days)))).toEqual([7, 14, 30, 90]);
    expect(DEFAULT_WINDOW).toBe(7);
    for (const stored of ['3', null, '', '30 days', '030']) {
      expect(windowOf(stored), String(stored)).toBe(7);
    }
  });
});

describe('nextWindow', () => {
  it('gives the next wider window, and none after the widest', () => {
    expect(WINDOWS.map(nextWindow)).toEqual([14, 30, 90, undefined]);
  });
});
