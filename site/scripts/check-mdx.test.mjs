import { describe, expect, it } from 'vitest';
import { problemsIn } from './check-mdx.mjs';

describe('problemsIn', () => {
  it('accepts code, escapes, and comments', () => {
    expect(problemsIn('# T\n\nPlain `{x}` and \\{y\\} and \\<z\\>. {/* a note */}\n')).toEqual([]);
    expect(problemsIn('---\ntitle: T\n---\n\n# T\n\n{/* a note */}\n')).toEqual([]);
    expect(problemsIn('# T\n\n```js\nimport x from "y";\n```\n')).toEqual([]);
  });

  it('refuses an import or an export', () => {
    expect(problemsIn('import x from "./y.js"\n\n# T\n')[0]).toMatch(/import/);
    expect(problemsIn('export const a = 1\n\n# T\n')[0]).toMatch(/export/);
  });

  it('refuses an expression and says how to write a brace', () => {
    expect(problemsIn('# T\n\nUse {0} here.\n')[0]).toMatch(/\{0\}.*code/);
    expect(problemsIn('# T\n\n{1 + 1}\n')[0]).toMatch(/\{1 \+ 1\}.*code/);
    expect(problemsIn('# T\n\nAn empty {} pair.\n')[0]).toMatch(/\{\}.*code/);
  });

  it('refuses an expression between comments or in an attribute', () => {
    expect(problemsIn('# T\n\nSo {/* a */ 1 /* b */} here.\n')).toHaveLength(1);
    expect(problemsIn('# T\n\nSo {/* a */ /* b */} here.\n')).toEqual([]);
    expect(problemsIn('# T\n\nSo <b title={1 + 1}>x</b> here.\n')[0]).toMatch(/\{1 \+ 1\}.*code/);
    expect(problemsIn('# T\n\n<b {...x}>y</b>\n')[0]).toMatch(/\{\.\.\.x\}.*code/);
  });

  it('refuses a component or a tag, and says how to write one', () => {
    for (const [source, tag] of [
      ['# T\n\n<start/>\n', '<start/>'],
      ['# T\n\nUse <b>this</b>.\n', '<b>'],
      ['# T\n\n<Note title="x">\n\nText.\n\n</Note>\n', '<Note title="x">'],
      ['# T\n\nUse <>this</>.\n', '<>'],
    ]) {
      const problems = problemsIn(source);
      expect(problems, source).toHaveLength(1);
      expect(problems[0]).toMatch(/^3:\d+: .*put it in code/);
      expect(problems[0]).toContain(tag);
    }
    expect(problemsIn('# T\n\nUse <b>one</b>, <b>two</b>.\n').map((problem) => problem.split(' ')[0])).toEqual([
      '3:5:',
      '3:17:',
    ]);
  });

  it('gives the place of a problem whose text is also in code', () => {
    const place = (source) => problemsIn(source).map((problem) => problem.split(': ')[0]);
    expect(place('# T\n\nPress `<start/>`.\n\nPress <start/>.\n')).toEqual(['5:7']);
    expect(place('# T\n\n```jsx\n<start/>\n```\n\n<start/>\n')).toEqual(['7:1']);
    expect(place('# T\n\nWrite `{0}`, not {0}.\n')).toEqual(['3:18']);
  });

  it('quotes the whole opening tag, and only that', () => {
    const quoted = (source) => problemsIn(source).map((problem) => /^\d+:\d+: (.*) is read as/.exec(problem)?.[1]);
    expect(quoted('# T\n\nUse `a <b` then <b>c</b>.\n')).toEqual(['<b>']);
    expect(quoted('# T\n\nUse <b title="a > b">c</b>.\n')).toEqual(['<b title="a > b">']);
    expect(quoted('# T\n\nUse <b title={1 > 0}>c</b>.\n')).toEqual(['<b title={1 > 0}>']);
    expect(quoted('# T\n\n> <Note>\n> Text.\n> </Note>\n')).toEqual(['<Note>']);
  });

  it('says how to write a brace that does not parse', () => {
    expect(problemsIn('# T\n\nA lone { here.\n')[0]).toMatch(/^3:.*code/);
    expect(problemsIn('# T\n\nSend {"a": 1} here.\n')[0]).toMatch(/^3:.*code/);
    expect(problemsIn('# T\n\nA lone } here.\n')).toEqual([]);
  });

  it('reports every expression with its line', () => {
    const problems = problemsIn('---\ntitle: T\n---\n\n# T\n\nUse {0} here.\n\n{1 + 1}\n');
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^7:5: /);
    expect(problems[1]).toMatch(/^9:1: /);
  });

  it('reports a syntax error once', () => {
    expect(problemsIn('# T\n\nUse <placeholder> here.\n')).toHaveLength(1);
  });
});
