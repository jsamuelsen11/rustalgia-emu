/** The consoles in scope, kept by hand, and the check that keeps the list in step with the requirements. */
import type { DocRecord } from './doc-records';

export interface Console {
  /** The console's requirement. */
  id: string;
  name: string;
  maker: string;
}

/** The consoles, in the order to show them: makers in order of first appearance, then as listed. */
export const CONSOLES: Console[] = [
  { id: 'REQ-0005', name: 'Game Boy', maker: 'Nintendo' },
  { id: 'REQ-0006', name: 'Game Boy Color', maker: 'Nintendo' },
  { id: 'REQ-0007', name: 'Game Boy Advance', maker: 'Nintendo' },
  { id: 'REQ-0012', name: 'DS', maker: 'Nintendo' },
  { id: 'REQ-0016', name: '3DS', maker: 'Nintendo' },
  { id: 'REQ-0008', name: 'NES', maker: 'Nintendo' },
  { id: 'REQ-0013', name: 'SNES', maker: 'Nintendo' },
  { id: 'REQ-0015', name: 'Nintendo 64', maker: 'Nintendo' },
  { id: 'REQ-0023', name: 'GameCube', maker: 'Nintendo' },
  { id: 'REQ-0009', name: 'SG-1000', maker: 'Sega' },
  { id: 'REQ-0010', name: 'Master System', maker: 'Sega' },
  { id: 'REQ-0011', name: 'Game Gear', maker: 'Sega' },
  { id: 'REQ-0014', name: 'Genesis', maker: 'Sega' },
  { id: 'REQ-0018', name: 'Sega CD', maker: 'Sega' },
  { id: 'REQ-0019', name: '32X', maker: 'Sega' },
  { id: 'REQ-0020', name: 'Saturn', maker: 'Sega' },
  { id: 'REQ-0021', name: 'Dreamcast', maker: 'Sega' },
  { id: 'REQ-0017', name: 'PS1', maker: 'Sony' },
  { id: 'REQ-0024', name: 'PS2', maker: 'Sony' },
  { id: 'REQ-0022', name: 'PSP', maker: 'Sony' },
];

/** The requirements of the consoles' folder that are about something else than one console. */
export const NOT_CONSOLES: string[] = ['REQ-0001', 'REQ-0002', 'REQ-0003', 'REQ-0004'];

const FOLDER = '/consoles-and-models/';

function isTurnedDown({ status }: DocRecord): boolean {
  return status === 'rejected' || status === 'retired';
}

/** Throws, naming the requirement and what to do, when the two lists above do not fit the requirements. */
export function checkConsoles(records: DocRecord[]): void {
  const requirements = new Map(
    records.filter(({ kind }) => kind === 'requirement').map((record) => [record.id ?? record.docPath, record]),
  );
  const consoles = new Set(CONSOLES.map(({ id }) => id));
  for (const id of [...consoles, ...NOT_CONSOLES]) {
    const requirement = requirements.get(id);
    if (requirement === undefined) {
      throw new Error(`consoles.ts lists ${id}, which has no document; correct or remove the id there`);
    }
    if (consoles.has(id) && isTurnedDown(requirement)) {
      throw new Error(`${id} is ${requirement.status ?? ''}, so remove it from CONSOLES in consoles.ts`);
    }
  }
  const both = NOT_CONSOLES.find((id) => consoles.has(id));
  if (both !== undefined) {
    throw new Error(`${both} is in both lists of consoles.ts; remove it from one of them`);
  }
  for (const [id, requirement] of requirements) {
    const isListed = consoles.has(id) || NOT_CONSOLES.includes(id);
    if (requirement.docPath.includes(FOLDER) && !isListed && !isTurnedDown(requirement)) {
      throw new Error(`${id} is in neither list of consoles.ts; add it to CONSOLES or to NOT_CONSOLES there`);
    }
  }
}
