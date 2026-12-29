import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DOCS_URL } from './docs-source';
import { ITEM_STATES, itemsOf, summaryOf, tally, type Item } from './progress';

/** The items of one roadmap. */
const read = (source: string): Item[] => itemsOf([{ route: 'a/', source }]).get('a/') ?? [];
const statesOf = (source: string) => read(source).map(({ state }) => state);
/** The state of the first item of a roadmap whose item D1-02 is the only other one that is open. */
const stateWith = (text: string) =>
  statesOf(`- [ ] **D1-09** Work.\n      ${text}\n- [x] **D1-01** Done.\n- [ ] **D1-02** Open.\n`)[0];

describe('the state of an item', () => {
  it.each([
    ['- [ ] ~~**D1-01** Dropped.~~', 'dropped'],
    ['- [x] ~~**D1-01** Dropped.~~', 'dropped'],
    ['- [x] **D1-01** Ticked.', 'done'],
    ['- [ ] **D1-01** Set aside.\n      Deferred by the owner on 2026-12-13: no phone.', 'deferred'],
    ['- [ ] **D1-01** Begun.\n      Started on 2026-12-29.', 'started'],
    ['- [ ] **D1-01** Blocked.\n      Depends on D1-02.\n- [ ] **D1-02** Open.', 'waiting'],
    ['- [ ] **D1-01** Free.', 'ready'],
  ])('%j is %s', (source, state) => {
    expect(read(source)[0]).toEqual({ id: 'D1-01', state });
  });

  it('is the first that fits', () => {
    expect(stateWith('Deferred by the owner on 2026-12-13.\n      Started on 2026-12-01.')).toBe('deferred');
    expect(stateWith('Depends on D1-02.\n      Started on 2026-12-01.')).toBe('started');
    expect(statesOf('- [x] a\n      Deferred by the owner on 2026-12-13.')).toEqual(['done']);
  });

  it('stays done where only a part was deferred', () => {
    expect(statesOf('- [x] **D1-01** a\n      Device runs deferred by the owner on 2026-12-13: no Mac.')).toEqual([
      'done',
    ]);
  });

  it('takes a mark only from the start of a line, and "Started on" only with a day', () => {
    expect(stateWith('Device runs deferred by the owner on 2026-12-13.')).toBe('ready');
    expect(stateWith('It was Deferred by the owner on 2026-12-13.')).toBe('ready');
    expect(stateWith('Started on the wrong foot.')).toBe('ready');
    expect(stateWith('{/* Started on 2026-12-29. */}')).toBe('ready');
  });

  it('keeps the marks of an item inside another apart from its own', () => {
    expect(statesOf('- [ ] a\n  - [ ] b\n    Started on 2026-12-29.\n')).toEqual(['ready', 'started']);
    expect(statesOf('- [ ] a\n  - Started on 2026-12-29.\n')).toEqual(['started']);
  });
});

describe('what an item depends on', () => {
  it.each([
    '[x] **D1-02** Done.',
    '[ ] ~~**D1-02** Dropped.~~',
    '[ ] **D1-02** a\n      Deferred by the owner on 2026-12-13.',
  ])('is not held back by - %j', (other) => {
    expect(statesOf(`- [ ] **D1-01** a\n      Depends on D1-02.\n- ${other}`)[0]).toBe('ready');
  });

  it('may be started, and holds the item back until it is done', () => {
    const other = '- [ ] **D1-02** a\n      Started on 2026-12-29.';
    expect(statesOf(`- [ ] **D1-01** a\n      Depends on D1-02.\n${other}`)[0]).toBe('waiting');
  });

  it.each([
    'Depends on D1-01, D1-02.',
    'Depends on D1-01 and D1-02.',
    'Depends on D1-01,\n      D1-05, and D1-02.',
    'Depends on D1-01, and on the waves of D1-02 that D1-01 names.',
    'Depends on D1-01 to D1-03.',
    'Depends on D0-07 to\n      D2-01.',
    'Depends on `D1-02`.',
    'Words before it. Depends on D1-02.',
    'Depends on every item of phase 1.',
    'Depends on every item in phases 1 and 2.',
    'Depends on every item of phases 0, 1, and 2.',
    'Depends on every item of phases 0, 2, and 1.',
    'Depends on every item in phases 0 to 3.',
    'It is late. Depends\n      on D1-02.',
  ])('is read from %j', (text) => {
    expect(stateWith(text)).toBe('waiting');
  });

  it.each([
    'Depends on D1-01.',
    'Depends on D8-88.',
    'Depends on D1-03 to D1-08.',
    'Depends on the weather.',
    'Depends on every item of phases 2 and 3.',
    'Depends on D1-01.\n      It ends before D1-02 starts.',
    'The rest depends on D1-02.',
    'Depends on D1-09.',
  ])('does not hold it back: %j', (text) => {
    expect(stateWith(text)).toBe('ready');
  });

  it('takes a phase of more than one digit', () => {
    const roadmap = (text: string) =>
      read(`- [ ] **D11-01** a\n      ${text}\n- [ ] **D10-02** b\n- [x] **D1-01** c\n- [x] **D2-01** d`)[0];
    for (const text of ['D10-02', 'D2-01 to D10-03', 'every item of phase 10', 'every item in phases 2 to 10']) {
      expect(roadmap(`Depends on ${text}.`), text).toEqual({ id: 'D11-01', state: 'waiting' });
    }
    expect(roadmap('Depends on every item of phases 1 and 2.')?.state).toBe('ready');
  });

  it('is found in another roadmap, and a phase only in its own', () => {
    const items = itemsOf([
      {
        route: 'a/',
        source:
          '- [ ] **D1-01** a\n      Depends on DX2-01.\n- [ ] **D3-01** a\n      Depends on every item of phase 2.',
      },
      { route: 'b/', source: '- [ ] **DX2-01** b' },
    ]);
    expect(items.get('a/')?.map(({ state }) => state)).toEqual(['waiting', 'ready']);
    expect(items.get('b/')).toEqual([{ id: 'DX2-01', state: 'ready' }]);
  });
});

describe('itemsOf', () => {
  it('reads every item with a checkbox, and gives no id to one that has none', () => {
    expect(read('- [x] a\n  - [x] inside\n- [ ] keeps ~~some~~ words\n- plain\n')).toEqual([
      { id: undefined, state: 'done' },
      { id: undefined, state: 'done' },
      { id: undefined, state: 'ready' },
    ]);
  });

  it('reads nothing in code or in a comment', () => {
    expect(read('```md\n- [ ] example\n```\n')).toEqual([]);
    expect(read('{/*\n- [ ] example\n*/}\n')).toEqual([]);
  });

  it('gives each item of the real roadmaps one state', () => {
    const roadmaps = ['project', 'requirements', 'research'].map((name) => ({
      route: name,
      source: readFileSync(new URL(`roadmap/${name}.mdx`, DOCS_URL), 'utf8'),
    }));
    const items = itemsOf(roadmaps);
    for (const { route, source } of roadmaps) {
      const found = items.get(route) ?? [];
      expect(found.length, route).toBeGreaterThan(0);
      expect(found.length, route).toBe(source.match(/^ *- \[[ x]\] /gm)?.length);
      expect(
        found.filter(({ id }) => id === undefined),
        route,
      ).toEqual([]);
      const counts = tally(found);
      expect(
        ITEM_STATES.reduce((sum, state) => sum + counts[state], 0),
        route,
      ).toBe(found.length);
    }
  });
});

describe('tally and summaryOf', () => {
  const countsOf = (counts: Partial<Record<Item['state'], number>>) =>
    tally(ITEM_STATES.flatMap((state) => Array<Item>(counts[state] ?? 0).fill({ id: undefined, state })));

  it('leaves dropped items out of the total, and closes the done and the deferred', () => {
    expect(countsOf({ done: 3, started: 1, waiting: 2, deferred: 2, dropped: 4 })).toEqual({
      done: 3,
      started: 1,
      ready: 0,
      waiting: 2,
      deferred: 2,
      dropped: 4,
      total: 8,
      closed: 5,
    });
  });

  it('says the counts in words, and leaves out a state with none', () => {
    expect(summaryOf(countsOf({ done: 116, deferred: 3 }))).toBe('116 of 119 done · 3 deferred');
    expect(summaryOf(countsOf({ done: 4, started: 1, ready: 2, waiting: 6 }))).toBe(
      '4 of 13 done · 1 started · 2 ready · 6 waiting',
    );
    expect(summaryOf(countsOf({ ready: 1, dropped: 2 }))).toBe('0 of 1 done · 1 ready · 2 dropped');
    expect(summaryOf(countsOf({ ready: 1, dropped: 2 }), ', ')).toBe('0 of 1 done, 1 ready, 2 dropped');
  });
});
