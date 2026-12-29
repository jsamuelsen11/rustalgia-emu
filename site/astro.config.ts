import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { icons } from '@iconify-json/pixelarticons';
import mermaid from 'astro-mermaid';
import pagefind from 'astro-pagefind';
import { defineConfig, fontProviders } from 'astro/config';
import { DIAGRAM_CSS } from './src/lib/diagram-css';
import { usedIcons } from './src/lib/diagram-icons';
import { BASE, docLinks } from './src/lib/doc-links';
import { DOCS_URL, listDocuments } from './src/lib/docs-source';
import { markedTerms, parseGlossary, termMarks } from './src/lib/glossary';
import { tableHeaders } from './src/lib/table-headers';
import { taskLabels } from './src/lib/task-labels';

const TERMS = markedTerms(parseGlossary(readFileSync(new URL('glossary/terms.mdx', DOCS_URL), 'utf8')));

// The icons that the diagrams name. `astro dev` reads them when it starts, so a new one shows after a restart.
const DOCUMENTS = (await listDocuments()).map((path) => readFileSync(new URL(path, DOCS_URL), 'utf8'));
const ICONS = usedIcons(DOCUMENTS, icons);

const SOURCE_SANS = {
  provider: fontProviders.npm({ remote: false }),
  name: 'Source Sans 3 Variable',
  cssVariable: '--font-body',
  options: { package: '@fontsource-variable/source-sans-3' },
  weights: ['200 900'] as [string],
  subsets: ['latin', 'latin-ext'] as [string, string],
  fallbacks: ['sans-serif'] as [string],
};

/**
 * The Latin and Latin Extended files of a typeface, upright and italic, from its installed package. `subsets` picks
 * them by comments in the package's stylesheet, and the packages of the two typefaces a reader can choose have none, so
 * they are named here instead. Each keeps the range of characters that the stylesheet gives it.
 */
function latinFaces(typeface: string, weight: string) {
  const name = `@fontsource-variable/${typeface}`;
  const faceOf = (style: 'normal' | 'italic', subset: string) => {
    const sheet = `node_modules/${name}/${style === 'normal' ? 'wght' : 'wght-italic'}.css`;
    const file = `files/${typeface}-${subset}-wght-${style}.woff2`;
    const rules = readFileSync(new URL(sheet, import.meta.url), 'utf8').split('@font-face');
    const range = /unicode-range:\s*([^;]+);/.exec(rules.find((rule) => rule.includes(file)) ?? '')?.[1];
    if (range === undefined) {
      throw new Error(`${sheet} gives no range of characters for ${file}`);
    }
    const src: [string] = [`${name}/${file}`];
    return { weight, style, src, unicodeRange: range.split(/,\s*/) as [string, ...string[]] };
  };
  return [
    faceOf('normal', 'latin-ext'),
    faceOf('normal', 'latin'),
    faceOf('italic', 'latin-ext'),
    faceOf('italic', 'latin'),
  ] as const;
}

export default defineConfig({
  site: 'https://jsamuelsen11.github.io',
  base: BASE,
  trailingSlash: 'always',
  // `astro dev` serves files of site/ only, unless told otherwise; the landing page's banner is in docs/assets/.
  vite: {
    server: {
      fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('assets/', DOCS_URL))] },
    },
  },
  // Every typeface comes from an installed package, and `remote: false` keeps the build off the network. Each gets a
  // stand-in of much the same measurements, made from a system typeface, so little moves when it arrives. The text
  // typeface has a file for its italic and so two entries; Astro warns that the package has no italic, because it reads
  // the upright file's.
  fonts: [
    {
      provider: fontProviders.npm({ remote: false }),
      name: 'Jersey 25',
      cssVariable: '--font-display',
      options: { package: '@fontsource/jersey-25' },
      weights: [400],
      styles: ['normal'],
      subsets: ['latin'],
      fallbacks: ['sans-serif'],
    },
    {
      ...SOURCE_SANS,
      styles: ['normal'],
    },
    {
      ...SOURCE_SANS,
      styles: ['italic'],
      options: { ...SOURCE_SANS.options, file: 'wght-italic.css' },
    },
    // The two typefaces a reader can choose in place of the text typeface.
    {
      provider: fontProviders.local(),
      name: 'Source Serif 4 Variable',
      cssVariable: '--font-serif',
      options: { variants: [...latinFaces('source-serif-4', '200 900')] },
      fallbacks: ['serif'],
    },
    {
      provider: fontProviders.local(),
      name: 'Atkinson Hyperlegible Next Variable',
      cssVariable: '--font-legible',
      options: { variants: [...latinFaces('atkinson-hyperlegible-next', '200 800')] },
      fallbacks: ['sans-serif'],
    },
  ],
  // MDX extends the markdown configuration by default, so `docLinks` and `termMarks` run on the documents.
  // Pagefind indexes dist/ after the build; only elements inside `data-pagefind-body` are indexed.
  // Mermaid redraws every diagram when `data-theme` changes on <html>, which the theme toggle sets.
  // `optimize` makes MDX write a task list's checkbox as `<input>`, not `<input/>`, which keeps the HTML check's
  // `void-style` rule passing. It leaves `h1` alone, because a folder guide's title is printed by `IndexHeading`.
  integrations: [
    mermaid({
      autoTheme: true,
      enableLog: false,
      iconPacks: [{ name: ICONS.prefix, icons: ICONS }],
      mermaidConfig: { fontFamily: 'var(--font-body)', themeCSS: DIAGRAM_CSS },
    }),
    mdx({ optimize: { ignoreElementNames: ['h1'] } }),
    pagefind(),
  ],
  markdown: {
    // The highlighter writes custom properties, which tokens.css sets for both modes.
    shikiConfig: { theme: 'css-variables' },
    processor: satteri({ mdastPlugins: [docLinks, termMarks(TERMS)], hastPlugins: [taskLabels, tableHeaders] }),
  },
});
