import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import mermaid from 'astro-mermaid';
import pagefind from 'astro-pagefind';
import { defineConfig } from 'astro/config';
import { BASE, docLinks } from './src/lib/doc-links';
import { DOCS_URL } from './src/lib/docs-source';
import { markedTerms, parseGlossary, termMarks } from './src/lib/glossary';
import { tableHeaders } from './src/lib/table-headers';
import { taskLabels } from './src/lib/task-labels';

// Mermaid's grey for the text on an arrow has too little contrast in the dark mode, so it takes the site's text colour.
const DIAGRAM_CSS = '.edgeLabel, .edgeLabel p, .edgeLabel span { color: var(--color-text); }';

const TERMS = markedTerms(parseGlossary(readFileSync(new URL('glossary/terms.mdx', DOCS_URL), 'utf8')));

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
  // MDX extends the markdown configuration by default, so `docLinks` and `termMarks` run on the documents.
  // Pagefind indexes dist/ after the build; only elements inside `data-pagefind-body` are indexed.
  // Mermaid redraws every diagram when `data-theme` changes on <html>, which the theme toggle sets.
  // `optimize` makes MDX write a task list's checkbox as `<input>`, not `<input/>`, which keeps the HTML check's
  // `void-style` rule passing. It leaves `h1` alone, because a folder guide's title is printed by `IndexHeading`.
  integrations: [
    mermaid({ autoTheme: true, enableLog: false, mermaidConfig: { themeCSS: DIAGRAM_CSS } }),
    mdx({ optimize: { ignoreElementNames: ['h1'] } }),
    pagefind(),
  ],
  markdown: {
    shikiConfig: {
      transformers: [
        {
          // The highlighter's theme writes comments in a grey with a contrast of 3.04 on its background; this has 4.77.
          // It matches one colour of the present theme, and goes when the theme becomes `css-variables`.
          name: 'readable-comments',
          tokens(lines) {
            for (const token of lines.flat()) {
              if (token.color?.toLowerCase() === '#6a737d') {
                token.color = '#8b949e';
              }
            }
          },
        },
      ],
    },
    processor: satteri({ mdastPlugins: [docLinks, termMarks(TERMS)], hastPlugins: [taskLabels, tableHeaders] }),
  },
});
