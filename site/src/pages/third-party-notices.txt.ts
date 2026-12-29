/**
 * `third-party-notices.txt`: the licence of each package behind the files that the site's pages carry, as the package
 * gives it. The parts named here come first: the typefaces, then the packages in the scripts, the icons of diagrams
 * among them, each group by name. Vite and Rolldown are here for the small loading helpers their build writes into the
 * site's scripts. Every package that those scripts depend on follows, as it is installed.
 */
import { fileURLToPath } from 'node:url';
import type { APIRoute } from 'astro';
import { root } from 'astro:config/server';
import atkinson from '@fontsource-variable/atkinson-hyperlegible-next/LICENSE?raw';
import sourceSans from '@fontsource-variable/source-sans-3/LICENSE?raw';
import sourceSerif from '@fontsource-variable/source-serif-4/LICENSE?raw';
import jersey from '@fontsource/jersey-25/LICENSE?raw';
import astroMermaid from '../../node_modules/astro-mermaid/LICENSE?raw';
import mermaid from '../../node_modules/mermaid/LICENSE?raw';
import mermaidNotices from '../../node_modules/mermaid/THIRD_PARTY_NOTICES?raw';
// Pagefind's `LICENSE` is a folder. The other file in it is for the package's downloader, which no page carries.
import pagefind from '../../node_modules/pagefind/LICENSE/LICENSE?raw';
import panzoom from '../../node_modules/@panzoom/panzoom/MIT-License.txt?raw';
// The icons come from `@iconify-json/pixelarticons`, which has no licence file; this is the package they are made from.
import pixelarticons from '../../node_modules/pixelarticons/LICENSE?raw';
import rolldown from '../../node_modules/rolldown/LICENSE?raw';
import vite from '../../node_modules/vite/LICENSE.md?raw';
import { UNNAMED, installedTree, licenceNotice, packageAt } from '../lib/notices';

/** Each part's title, the package it is of, then the files the package gives for it. */
const NAMED = [
  ['Atkinson Hyperlegible Next', '@fontsource-variable/atkinson-hyperlegible-next', atkinson],
  ['Jersey 25', '@fontsource/jersey-25', jersey],
  ['Source Sans 3', '@fontsource-variable/source-sans-3', sourceSans],
  ['Source Serif 4', '@fontsource-variable/source-serif-4', sourceSerif],
  ['astro-mermaid', 'astro-mermaid', astroMermaid],
  ['Mermaid', 'mermaid', mermaid, mermaidNotices],
  ['Pagefind', 'pagefind', pagefind],
  ['Panzoom', '@panzoom/panzoom', panzoom],
  ['Pixelarticons', 'pixelarticons', pixelarticons],
  ['Rolldown', 'rolldown', rolldown],
  ['Vite', 'vite', vite],
] as const;

/** The packages whose own code runs in the browser. What they depend on may run there too. */
const IN_BROWSER = ['astro-mermaid', 'mermaid', 'pagefind', '@panzoom/panzoom'];

/** astro-mermaid's peer. It builds the pages, and astro-mermaid's part in the browser loads nothing of it. */
const BUILDS_PAGES = ['astro'];

const INTRODUCTION = `This list is built from the packages installed when the site was built: those named first, and
every package that the ones in the site's scripts depend on. It may name a package whose code the build left out.
Code that a package's authors copied into its files before they published it has a notice here only when that
package gives one, or when its source is itself in the list.

Known to be missing:
- The packages compiled into the published files of @mermaid-js/parser: langium, chevrotain-allstar, vscode-jsonrpc,
  vscode-languageserver-protocol, vscode-languageserver-types, vscode-languageserver-textdocument, and vscode-uri.
  Those files hold lodash-es too, which is in this list only because another package depends on it.
- The packages compiled into the published files of mermaid: fastdom and js-yaml.
- The Rust crates compiled into the WebAssembly of pagefind, which were not examined.`;

const part = (title: string, text: string): string => `${title}\n${'='.repeat(title.length)}\n\n${text}\n`;

export const GET: APIRoute = () => {
  const folderOf = (name: string): string => fileURLToPath(new URL(`node_modules/${name}`, root));
  const named = NAMED.map(([title, name, ...files]) => ({ title, files, ...packageAt(folderOf(name)) }));
  const folders = new Set(named.map(({ folder }) => folder));
  const others = installedTree(folderOf(''), IN_BROWSER.map(folderOf), BUILDS_PAGES).filter(
    ({ folder }) => !folders.has(folder),
  );
  const contents = [...named, ...others].map(
    ({ name, version, licence }) => `${name} ${version}: ${licence ?? UNNAMED}`,
  );
  const parts = [
    part('Contents', contents.join('\n')),
    ...named.map(({ title, files }) => part(title, files.map((file) => file.trim()).join('\n\n'))),
    ...others.map((each) => part(`${each.name} ${each.version}`, licenceNotice(each))),
  ];
  return new Response([INTRODUCTION, ...parts].join('\n\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
