import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import mermaid from 'astro-mermaid';
import { defineConfig } from 'astro/config';
import { BASE, docLinks } from './src/lib/doc-links';

export default defineConfig({
  site: 'https://jsamuelsen11.github.io',
  base: BASE,
  trailingSlash: 'always',
  // MDX extends the markdown configuration by default, so `docLinks` also runs on .mdx documents.
  // Mermaid redraws every diagram when `data-theme` changes on <html>, which the theme toggle sets.
  integrations: [mermaid({ autoTheme: true }), mdx()],
  markdown: {
    processor: satteri({ mdastPlugins: [docLinks] }),
  },
});
