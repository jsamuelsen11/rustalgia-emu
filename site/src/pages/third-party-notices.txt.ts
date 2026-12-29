/**
 * `third-party-notices.txt`: the licence of each package the site depends on for the files its pages carry, as the
 * package gives it. The typefaces come first, then the packages in its scripts, the icons of diagrams among them, each
 * group by name. Vite and Rolldown are here for the small loading helpers their build writes into the site's scripts.
 * The first line says what is not covered yet.
 */
import type { APIRoute } from 'astro';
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

/** Each part's title, then the files the package gives for it. */
const NOTICES = [
  ['Atkinson Hyperlegible Next', atkinson],
  ['Jersey 25', jersey],
  ['Source Sans 3', sourceSans],
  ['Source Serif 4', sourceSerif],
  ['astro-mermaid', astroMermaid],
  ['Mermaid', mermaid, mermaidNotices],
  ['Pagefind', pagefind],
  ['Panzoom', panzoom],
  ['Pixelarticons', pixelarticons],
  ['Rolldown', rolldown],
  ['Vite', vite],
] as const;

const GAP =
  "Not covered yet: the packages bundled inside Mermaid's own files, such as D3 and KaTeX, have no notice here.";

export const GET: APIRoute = () => {
  const parts = NOTICES.map(([name, ...files]) => {
    const text = files.map((file) => file.trim()).join('\n\n');
    return `${name}\n${'='.repeat(name.length)}\n\n${text}\n`;
  });
  return new Response([GAP, ...parts].join('\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
