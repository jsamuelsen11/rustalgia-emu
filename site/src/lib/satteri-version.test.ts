import { readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/** The folder of the package that `from` resolves for `name`, found by walking up through `node_modules`. */
function packageFolder(from: string, name: string): string {
  const resolver = createRequire(from);
  for (const folder of resolver.resolve.paths(name) ?? []) {
    try {
      return realpathSync(join(folder, name));
    } catch {
      // Not in this folder; try the next one up.
    }
  }
  throw new Error(`${name} cannot be found from ${from}`);
}

function versionOf(folder: string): string {
  return (JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as { version: string }).version;
}

describe('satteri', () => {
  it('is the same copy for the site and for the engine that builds it', () => {
    const site = join(import.meta.dirname, '../../package.json');
    const engine = join(packageFolder(site, '@astrojs/markdown-satteri'), 'package.json');
    const direct = packageFolder(site, 'satteri');
    const inEngine = packageFolder(engine, 'satteri');
    // The MDX check and the link plugin load satteri from the site; the build loads it through the engine.
    // Two versions would let `lint:mdx` pass what the build rejects.
    expect(versionOf(direct)).toBe(versionOf(inEngine));
    expect(direct).toBe(inEngine);
  });
});
