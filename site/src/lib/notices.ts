/** The installed packages behind a page's scripts, found through `node_modules`, and what each says of its licence. */
import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

interface Manifest {
  name: string;
  version: string;
  license?: string | { type?: string };
  licenses?: { type?: string }[];
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
}

export interface InstalledPackage {
  /** Its real folder, not a link to it. */
  folder: string;
  name: string;
  version: string;
  /** The licence its `package.json` declares, if it does. */
  licence: string | undefined;
}

const manifestOf = (folder: string): Manifest =>
  JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as Manifest;

function declaredLicence({ license, licenses }: Manifest): string | undefined {
  const names = [license, ...(licenses ?? [])].map((each) => (typeof each === 'object' ? each.type : each));
  // npm's word for a package that nobody may use is no licence.
  return names.filter((name) => name && name !== 'UNLICENSED').join(' OR ') || undefined;
}

export function packageAt(folder: string): InstalledPackage {
  const manifest = manifestOf(folder);
  return {
    folder: realpathSync(folder),
    name: manifest.name,
    version: manifest.version,
    licence: declaredLicence(manifest),
  };
}

/** The folder that Node would load `name` from for a file in `from`: the nearest `node_modules` that has it. */
function resolvePackage(from: string, name: string): string | undefined {
  for (let folder = from; ; folder = dirname(folder)) {
    const candidate = join(folder, 'node_modules', name);
    if (existsSync(join(candidate, 'package.json'))) {
      return realpathSync(candidate);
    }
    if (folder === dirname(folder)) {
      return undefined;
    }
  }
}

/**
 * The packages in `roots` and all they depend on, by name and version, each version once. A peer or an optional
 * dependency counts when it is installed. `skipped` names packages that are not followed.
 */
export function installedTree(roots: readonly string[], skipped: readonly string[] = []): InstalledPackage[] {
  const found = new Map<string, InstalledPackage>();
  const waiting = roots.map((root) => realpathSync(root));
  // The list grows as it is read.
  for (const folder of waiting) {
    if (found.has(folder)) {
      continue;
    }
    found.set(folder, packageAt(folder));
    const { dependencies = {}, optionalDependencies = {}, peerDependencies = {}, ...rest } = manifestOf(folder);
    const peers = Object.keys(peerDependencies).filter((name) => !rest.peerDependenciesMeta?.[name]?.optional);
    for (const name of new Set([...Object.keys(dependencies), ...Object.keys(optionalDependencies), ...peers])) {
      if (skipped.includes(name)) {
        continue;
      }
      const target = resolvePackage(folder, name);
      if (target !== undefined) {
        waiting.push(target);
      } else if (name in dependencies && !(name in optionalDependencies)) {
        throw new Error(`${name}, which ${folder} depends on, is not installed`);
      }
    }
  }
  const byLabel = new Map([...found.values()].map((each) => [`${each.name} ${each.version}`, each]));
  return [...byLabel].sort(([one], [other]) => (one < other ? -1 : 1)).map(([, each]) => each);
}

const LICENCE_FILE = /^(?:[\w.]+-)?(?:licen[sc]e|copying)(?:[-.][\w.-]+)?$/i;
const NOTICE_FILE = /^(?:notice|third[-_]?party[-_]?(?:notices?|licen[sc]es?))(?:\.\w+)?$/i;
const CODE_FILE = /\.(?:[cm]?[jt]s|json|map|html)$/i;

/** The texts of the files at the top of a package that match, in the order of their names. */
function textsIn(folder: string, pattern: RegExp): string[] {
  return readdirSync(folder, { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name) && !CODE_FILE.test(entry.name))
    .map(({ name }) => name)
    .sort()
    .map((name) => readFileSync(join(folder, name), 'utf8').trim());
}

/** For a package whose `package.json` names no licence, while it does have a licence file. */
export const UNNAMED = 'not named in its package.json, see its text';

/**
 * What a package says of its licence: the name it declares, then its licence files and its notices for others.
 * It is an error when there is neither a name nor a file.
 */
export function licenceNotice({ folder, name, version, licence }: InstalledPackage): string {
  const texts = textsIn(folder, LICENCE_FILE);
  if (licence === undefined && texts.length === 0) {
    throw new Error(`${name} ${version} declares no licence and has no licence file`);
  }
  return [
    `Licence: ${licence ?? UNNAMED}`,
    ...(texts.length > 0 ? texts : ['The package has no licence file.']),
    ...textsIn(folder, NOTICE_FILE),
  ].join('\n\n');
}
