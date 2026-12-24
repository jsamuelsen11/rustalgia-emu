import { describe, expect, it } from 'vitest';
import { progressOf } from './progress';

describe('progressOf', () => {
  it('counts the items of task lists, and leaves out the ones struck through', () => {
    expect(progressOf('- [x] a\n- [ ] b\n- [ ] ~~dropped~~\n')).toEqual({ done: 1, total: 2 });
    expect(progressOf('- [x] a\n  - [x] inside\n- [ ] keeps ~~some~~ words\n- plain\n')).toEqual({ done: 2, total: 3 });
  });

  it('counts nothing in code or in a comment', () => {
    expect(progressOf('```md\n- [ ] example\n```\n')).toEqual({ done: 0, total: 0 });
    expect(progressOf('{/*\n- [ ] example\n*/}\n')).toEqual({ done: 0, total: 0 });
  });
});
