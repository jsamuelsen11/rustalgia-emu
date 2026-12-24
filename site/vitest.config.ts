import { defineConfig } from 'vitest/config';

// Two projects. `unit` is the tests beside the source and the scripts, and needs nothing built:
// `vitest run --project unit`.
// `built` reads the HTML in dist/, so `mise run site:test` builds first.
export default defineConfig({
  test: {
    passWithNoTests: true,
    projects: [
      { test: { name: 'unit', include: ['src/**/*.test.ts', 'scripts/**/*.test.mjs'] } },
      { test: { name: 'built', include: ['tests/**/*.test.ts'] } },
    ],
  },
});
