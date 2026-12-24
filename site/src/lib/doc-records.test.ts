import { describe, expect, it } from 'vitest';
import { kindOf } from './doc-records';

describe('kindOf', () => {
  it('reads the kind from the folder', () => {
    expect(kindOf('adr/0009-x.mdx')).toBe('decision');
    expect(kindOf('research/topics/hosts/R3-01-x.mdx')).toBe('research');
    expect(kindOf('designs/2026-12-23-x.mdx')).toBe('design');
  });

  it('calls every index a guide', () => {
    expect(kindOf('adr/index.mdx')).toBe('guide');
    expect(kindOf('index.mdx')).toBe('guide');
  });

  it('throws for a folder it does not know, naming the path', () => {
    expect(() => kindOf('recipes/soup.mdx')).toThrow(/recipes\/soup\.mdx/);
    expect(() => kindOf('constructor/soup.mdx')).toThrow(/constructor\/soup\.mdx/);
  });
});
