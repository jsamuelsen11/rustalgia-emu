/** Browser tests of the built site in dist/, run by `mise run site:browser`, which builds first. */
import { defineConfig } from '@playwright/test';
import { BASE } from './src/lib/doc-links';

const ORIGIN = 'http://localhost:4322';
const WIDE = { viewport: { width: 1280, height: 800 } };
const PHONE = { viewport: { width: 360, height: 740 }, hasTouch: true };

// When another check fails, mise ends this run with SIGTERM. Playwright would then stop at once and leave its server
// behind, holding the port; on SIGINT it stops the server first. Worker processes read this file too and need nothing.
if (process.env['TEST_WORKER_INDEX'] === undefined) {
  process.once('SIGTERM', () => {
    process.kill(process.pid, 'SIGINT');
  });
}

export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  forbidOnly: process.env['CI'] !== undefined,
  workers: 4,
  // Generous, because `mise run check` runs these beside every other check.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: 'dot',
  use: { baseURL: `${ORIGIN}${BASE}/` },
  projects: [
    { name: 'light-wide', use: { ...WIDE, colorScheme: 'light' } },
    { name: 'light-phone', use: { ...PHONE, colorScheme: 'light' } },
    { name: 'dark-wide', use: { ...WIDE, colorScheme: 'dark' } },
    { name: 'dark-phone', use: { ...PHONE, colorScheme: 'dark' } },
  ],
  webServer: {
    // Under an AI agent, `astro preview` goes to the background unless it ignores its lock.
    command: 'pnpm exec astro preview --ignore-lock --port 4322',
    url: `${ORIGIN}${BASE}/guide/`,
    // A server left over from an earlier run could serve an older build, so it is an error and is never tested.
    reuseExistingServer: false,
  },
});
