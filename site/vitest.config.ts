import { defineConfig } from 'vitest/config';

// The default run is the unit tests beside the source. The tests of the built site, under tests/,
// need a build first and get their own project when they are added.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    passWithNoTests: true,
  },
});
