import { satteri } from '@astrojs/markdown-satteri';
import { defineConfig } from 'astro/config';
import { BASE, docLinks } from './src/lib/doc-links';

export default defineConfig({
  site: 'https://jsamuelsen11.github.io',
  base: BASE,
  trailingSlash: 'always',
  markdown: {
    processor: satteri({ mdastPlugins: [docLinks] }),
  },
});
