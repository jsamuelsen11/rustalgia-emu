import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import mermaid from 'astro-mermaid';
import pagefind from 'astro-pagefind';
import { defineConfig } from 'astro/config';
import { BASE, docLinks } from './src/lib/doc-links';

export default defineConfig({
  site: 'https://jsamuelsen11.github.io',
  base: BASE,
  trailingSlash: 'always',
  // MDX extends the markdown configuration by default, so `docLinks` also runs on .mdx documents.
  // Pagefind indexes dist/ after the build; only elements inside `data-pagefind-body` are indexed.
  // Mermaid redraws every diagram when `data-theme` changes on <html>, which the theme toggle sets.
  integrations: [mermaid({ autoTheme: true }), mdx(), pagefind()],
  markdown: {
    processor: satteri({ mdastPlugins: [docLinks] }),
  },
});
