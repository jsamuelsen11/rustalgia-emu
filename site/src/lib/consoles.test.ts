import { describe, expect, it } from 'vitest';
import { CONSOLES, NOT_CONSOLES, NOT_PLANNED, POSSIBLE_LATER, SCOPE_NOTE, checkConsoles } from './consoles';
import type { DocRecord } from './doc-records';
import type { Status } from './status';

function requirement(id: string, status: Status = 'approved'): DocRecord {
  const docPath = `requirements/emulation/consoles-and-models/${id}-x.mdx`;
  return { id, status, docPath, route: `${docPath}/`, kind: 'requirement', title: id, source: '' };
}

const LISTED = [...CONSOLES.map(({ id }) => id), ...NOT_CONSOLES];
const OTHERS = [...POSSIBLE_LATER, ...NOT_PLANNED];

function note(id: string): DocRecord {
  const docPath = `research/topics/systems/x/${id}-x.mdx`;
  return { ...requirement(id), docPath, route: `${docPath}/`, kind: 'research' };
}

const records = [
  ...LISTED.map((id) => requirement(id)),
  ...[...new Set([SCOPE_NOTE, ...OTHERS.map((system) => system.note)])].map((id) => note(id)),
];
const [first] = CONSOLES;
const id = first?.id ?? '';

describe('checkConsoles', () => {
  it('passes when the two lists hold every requirement of the folder', () => {
    expect(() => {
      checkConsoles(records);
    }).not.toThrow();
  });

  it.each([id, NOT_CONSOLES[0] ?? ''])('rejects the listed id %s when it has no document', (missing) => {
    const rest = records.filter((record) => record.id !== missing);
    expect(() => {
      checkConsoles(rest);
    }).toThrow(new RegExp(`${missing}.*no document.*correct or remove`));
  });

  it('rejects a requirement of the folder that is in neither list', () => {
    expect(() => {
      checkConsoles([...records, requirement('REQ-9999')]);
    }).toThrow(/REQ-9999.*add it to CONSOLES or to NOT_CONSOLES/);
  });

  it.each(['rejected', 'retired'] as const)('rejects a listed console whose requirement is %s', (status) => {
    const changed = records.map((record) => (record.id === id ? requirement(id, status) : record));
    expect(() => {
      checkConsoles(changed);
    }).toThrow(new RegExp(`${id}.*${status}.*remove it from CONSOLES`));
  });

  it('rejects an id in both lists', () => {
    NOT_CONSOLES.push(id);
    try {
      expect(() => {
        checkConsoles(records);
      }).toThrow(new RegExp(`${id}.*both.*remove it from one`));
    } finally {
      NOT_CONSOLES.pop();
    }
  });

  it.each([POSSIBLE_LATER, NOT_PLANNED])('rejects a system whose research note has no document', (...systems) => {
    const { name, note: missing } = systems[0] ?? { name: '', note: '' };
    expect(() => {
      checkConsoles(records.filter((record) => record.id !== missing));
    }).toThrow(new RegExp(`links ${name} to ${missing}.*correct the note`));
  });

  it('rejects a system that links to a document of another kind', () => {
    const { name, note: other } = OTHERS[0] ?? { name: '', note: '' };
    const changed = records.map((record) => (record.id === other ? { ...record, kind: 'decision' as const } : record));
    expect(() => {
      checkConsoles(changed);
    }).toThrow(new RegExp(`links ${name} to ${other}.*no research note`));
  });

  it('rejects a missing note on the scope', () => {
    expect(() => {
      checkConsoles(records.filter(({ id: each }) => each !== SCOPE_NOTE));
    }).toThrow(new RegExp(`${SCOPE_NOTE}.*correct SCOPE_NOTE`));
  });

  it('rejects a system that is in two lists, as when it gets a requirement', () => {
    NOT_PLANNED.push({ note: OTHERS[0]?.note ?? '', name: first?.name ?? '', maker: 'x' });
    try {
      expect(() => {
        checkConsoles(records);
      }).toThrow(new RegExp(`${first?.name ?? ''} twice.*where it belongs`));
    } finally {
      NOT_PLANNED.pop();
    }
  });

  it('passes a turned-down requirement in neither list, and a requirement of another folder', () => {
    const elsewhere = { ...requirement('REQ-9997'), docPath: 'requirements/platforms/x/REQ-9997-x.mdx' };
    expect(() => {
      checkConsoles([...records, requirement('REQ-9999', 'rejected'), requirement('REQ-9998', 'retired'), elsewhere]);
    }).not.toThrow();
  });
});
