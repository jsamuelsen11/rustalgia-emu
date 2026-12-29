import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installedTree, licenceNotice, packageAt } from './notices';

/** A folder with a project in it, and the project's `node_modules`. */
let root = '';
let modules = '';

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'notices-')));
  modules = join(root, 'project', 'node_modules');
});

afterEach(() => {
  rmSync(root, { recursive: true });
});

/** Installs a package as pnpm does: its real folder in the store, with links beside it to what it depends on. */
function install(name: string, version: string, manifest: object = {}, links: Record<string, string> = {}): string {
  const beside = join(modules, '.pnpm', `${name.replace('/', '+')}@${version}`, 'node_modules');
  const folder = join(beside, name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name, version, license: 'MIT', ...manifest }));
  for (const [link, target] of Object.entries(links)) {
    mkdirSync(dirname(join(beside, link)), { recursive: true });
    symlinkSync(target, join(beside, link));
  }
  return folder;
}

const labels = (roots: string[], skipped?: string[]): string[] =>
  installedTree(modules, roots, skipped).map(({ name, version }) => `${name} ${version}`);

describe('installedTree', () => {
  it('follows links to every package, once for each version, also around a circle', () => {
    const old = install('leaf', '1.0.0');
    const recent = install('leaf', '2.0.0');
    const middle = install('@scope/middle', '1.0.0', { dependencies: { leaf: '1', top: '1' } }, { leaf: old });
    const top = install(
      'top',
      '1.0.0',
      { dependencies: { '@scope/middle': '1', leaf: '2' } },
      { '@scope/middle': middle, leaf: recent },
    );
    symlinkSync(top, join(middle, '../../top'));
    expect(labels([top])).toEqual(['@scope/middle 1.0.0', 'leaf 1.0.0', 'leaf 2.0.0', 'top 1.0.0']);
  });

  it('follows a peer and an optional dependency where they are installed, and no optional peer', () => {
    const [peer, extra, unused] = [install('peer', '1.0.0'), install('extra', '1.0.0'), install('unused', '1.0.0')];
    const top = install(
      'top',
      '1.0.0',
      {
        optionalDependencies: { extra: '1', 'other-system': '1' },
        peerDependencies: { peer: '1', absent: '1', unused: '1' },
        peerDependenciesMeta: { unused: { optional: true } },
      },
      { peer, extra, unused },
    );
    expect(labels([top])).toEqual(['extra 1.0.0', 'peer 1.0.0', 'top 1.0.0']);
    expect(labels([top], ['peer'])).toEqual(['extra 1.0.0', 'top 1.0.0']);
  });

  it('takes no package from a folder above the project', () => {
    const beside = join(root, 'node_modules', 'stray');
    mkdirSync(beside, { recursive: true });
    writeFileSync(join(beside, 'package.json'), JSON.stringify({ name: 'stray', version: '1.0.0', license: 'MIT' }));
    expect(labels([install('one', '1.0.0', { optionalDependencies: { stray: '1' } })])).toEqual(['one 1.0.0']);
    expect(labels([install('two', '1.0.0', { peerDependencies: { stray: '1' } })])).toEqual(['two 1.0.0']);
    const three = install('three', '1.0.0', { dependencies: { stray: '1' } });
    expect(() => labels([three])).toThrow(/^stray, which .* is not installed$/);
    // The project's own folder is the last one searched.
    symlinkSync(install('stray', '2.0.0'), join(modules, 'stray'));
    expect(labels([three])).toEqual(['stray 2.0.0', 'three 1.0.0']);
  });

  it('fails on a dependency that is not installed', () => {
    const top = install('top', '1.0.0', { dependencies: { gone: '1' } });
    expect(() => installedTree(modules, [top])).toThrow(/^gone, which .* depends on, is not installed$/);
  });
});

describe('licenceNotice', () => {
  const noticeOf = (manifest: object, files: Record<string, string>): string => {
    const folder = install('one', '1.0.0', manifest);
    for (const [file, text] of Object.entries(files)) {
      writeFileSync(join(folder, file), `${text}\n`);
    }
    return licenceNotice(packageAt(folder));
  };

  it.each(['LICENSE', 'licence', 'License.md', 'license.txt', 'COPYING', 'LICENSE-MPL', 'MIT-License.txt'])(
    'gives the text of %s',
    (file) => {
      expect(noticeOf({}, { [file]: 'The words' })).toBe('Licence: MIT\n\nThe words');
    },
  );

  it('gives every licence file, then the notices, and no code', () => {
    const files = { NOTICE: 'notice', 'LICENSE-B': 'b', LICENSE: 'a', 'license-update.mjs': 'code', 'README.md': 'x' };
    expect(noticeOf({}, files)).toBe('Licence: MIT\n\na\n\nb\n\nnotice');
  });

  it('says so when there is no licence file', () => {
    expect(noticeOf({}, {})).toBe('Licence: MIT\n\nThe package has no licence file.');
  });

  it('reads the old forms of the field', () => {
    const old = { license: undefined, licenses: [{ type: 'MIT' }, { type: 'Apache-2.0' }] };
    expect(noticeOf(old, {})).toMatch(/^Licence: MIT OR Apache-2\.0\n/);
    expect(noticeOf({ license: { type: 'ISC' } }, {})).toMatch(/^Licence: ISC\n/);
  });

  it('gives the text of a licence that package.json does not name', () => {
    expect(noticeOf({ license: undefined }, { license: 'The words' })).toBe(
      'Licence: not named in its package.json, see its text\n\nThe words',
    );
  });

  it.each([undefined, null, 'UNLICENSED'])('fails on a package without a licence: %s', (license) => {
    expect(() => noticeOf({ license }, {})).toThrow('one 1.0.0 declares no licence and has no licence file');
  });
});
