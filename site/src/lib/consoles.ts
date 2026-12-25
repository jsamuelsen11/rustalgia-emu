/** The systems of the landing page, kept by hand, and the check that keeps them in step with the documents. */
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

/** The research note that weighs every system, and says which to take up. */
export const SCOPE_NOTE = 'R6-01';

/** A system that has no requirement, and so links to the research note that studied it. */
export interface OtherSystem {
  /** The research note's identifier. */
  note: string;
  name: string;
  /** Its maker, or the kind of system where there are many makers. */
  maker: string;
}

/**
 * Systems that wait for the owner to give them a place in the build order. They are those that R6-01 leaves for later
 * ("Tier 3") without calling them "not planned", and those that W-01 of the requirements roadmap names.
 * Left out are the PSX video recorder and the arcade boards built on a PC, as R6-01 says; the boards that it does not
 * name; and the Chihiro, whose console, the Xbox, is not planned.
 */
export const POSSIBLE_LATER: OtherSystem[] = [
  { note: 'R1-26', name: 'Virtual Boy', maker: 'Nintendo' },
  { note: 'R1-16', name: '64DD', maker: 'Nintendo' },
  { note: 'R1-15', name: 'Satellaview', maker: 'Nintendo' },
  { note: 'R1-17', name: 'Wii', maker: 'Nintendo' },
  { note: 'R1-18', name: 'PocketStation', maker: 'Sony' },
  { note: 'R1-26', name: 'Atari 2600', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'ColecoVision', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'PC Engine', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'Neo Geo', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'Jaguar', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: '3DO', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'Pippin', maker: 'Other consoles and handhelds' },
  { note: 'R1-15', name: 'SuFami Turbo', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'GP32', maker: 'Other consoles and handhelds' },
  { note: 'R1-26', name: 'N-Gage', maker: 'Other consoles and handhelds' },
  { note: 'R1-27', name: 'Commodore 64', maker: 'Home computers' },
  { note: 'R1-27', name: 'ZX Spectrum', maker: 'Home computers' },
  { note: 'R1-27', name: 'Amstrad CPC', maker: 'Home computers' },
  { note: 'R1-27', name: 'BBC Micro', maker: 'Home computers' },
  { note: 'R1-27', name: 'Atari 8-bit', maker: 'Home computers' },
  { note: 'R1-22', name: 'SC-3000', maker: 'Home computers' },
  { note: 'R1-27', name: 'Atari ST', maker: 'Home computers' },
  { note: 'R1-27', name: 'Amiga', maker: 'Home computers' },
  { note: 'R1-25', name: 'Neo Geo MVS', maker: 'Arcade' },
  { note: 'R1-25', name: 'ST-V', maker: 'Arcade' },
  { note: 'R1-25', name: 'NAOMI', maker: 'Arcade' },
  { note: 'R1-25', name: 'Triforce', maker: 'Arcade' },
  { note: 'R1-25', name: 'System 246', maker: 'Arcade' },
];

/** Systems that R6-01 calls "not planned", or advises not to take up now. The owner may still decide on each. */
export const NOT_PLANNED: OtherSystem[] = [
  { note: 'R1-12', name: 'DSi', maker: 'Nintendo' },
  { note: 'R1-17', name: 'Wii U', maker: 'Nintendo' },
  { note: 'R1-14', name: 'Switch', maker: 'Nintendo' },
  { note: 'R1-14', name: 'Switch 2', maker: 'Nintendo' },
  { note: 'R1-21', name: 'PS3', maker: 'Sony' },
  { note: 'R1-21', name: 'PS4', maker: 'Sony' },
  { note: 'R1-21', name: 'PS5', maker: 'Sony' },
  { note: 'R1-20', name: 'Vita', maker: 'Sony' },
  { note: 'R1-24', name: 'Xbox', maker: 'Microsoft' },
  { note: 'R1-24', name: 'Xbox 360', maker: 'Microsoft' },
  { note: 'R1-24', name: 'Xbox One', maker: 'Microsoft' },
  { note: 'R1-24', name: 'Xbox Series', maker: 'Microsoft' },
];

/** The requirements of the consoles' folder that are about something else than one console. */
export const NOT_CONSOLES: string[] = ['REQ-0001', 'REQ-0002', 'REQ-0003', 'REQ-0004'];

const FOLDER = '/consoles-and-models/';

function isTurnedDown({ status }: DocRecord): boolean {
  return status === 'rejected' || status === 'retired';
}

/** Throws, naming the document or system and what to do, when the lists above do not fit the documents. */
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
  const notes = new Set(records.filter(({ kind }) => kind === 'research').map(({ id }) => id));
  if (!notes.has(SCOPE_NOTE)) {
    throw new Error(`consoles.ts names ${SCOPE_NOTE}, which is no research note; correct SCOPE_NOTE there`);
  }
  const names = new Set(CONSOLES.map(({ name }) => name));
  for (const { name, note } of [...POSSIBLE_LATER, ...NOT_PLANNED]) {
    if (!notes.has(note)) {
      throw new Error(`consoles.ts links ${name} to ${note}, which is no research note; correct the note there`);
    }
    if (names.has(name)) {
      throw new Error(`consoles.ts lists ${name} twice; keep it only in the list where it belongs now`);
    }
    names.add(name);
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
