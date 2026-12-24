import mdx from '@astrojs/mdx';
import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { BASE, docLinks } from './src/lib/doc-links';

export default defineConfig({
  site: 'https://jsamuelsen11.github.io',
  base: BASE,
  trailingSlash: 'always',
  // MDX extends the markdown configuration by default, so `docLinks` also runs on .mdx documents.
  integrations: [mdx()],
  markdown: {
    processor: satteri({ mdastPlugins: [docLinks] }),
  },
});
