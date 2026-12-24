import { describe, expect, it } from 'vitest';
import { CONSOLES, NOT_CONSOLES, checkConsoles } from './consoles';
import type { DocRecord } from './doc-records';
import type { Status } from './status';

function requirement(id: string, status: Status = 'approved'): DocRecord {
  const docPath = `requirements/emulation/consoles-and-models/${id}-x.mdx`;
  return { id, status, docPath, route: `${docPath}/`, kind: 'requirement', title: id, source: '' };
}

const LISTED = [...CONSOLES.map(({ id }) => id), ...NOT_CONSOLES];
const records = LISTED.map((id) => requirement(id));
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

  it('passes a turned-down requirement in neither list, and a requirement of another folder', () => {
    const elsewhere = { ...requirement('REQ-9997'), docPath: 'requirements/platforms/x/REQ-9997-x.mdx' };
    expect(() => {
      checkConsoles([...records, requirement('REQ-9999', 'rejected'), requirement('REQ-9998', 'retired'), elsewhere]);
    }).not.toThrow();
  });
});
