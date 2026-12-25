/** `font-licences.txt`: the licence of each typeface the site serves, as its package gives it. */
import type { APIRoute } from 'astro';
import sourceSans from '@fontsource-variable/source-sans-3/LICENSE?raw';
import jersey from '@fontsource/jersey-25/LICENSE?raw';

const LICENCES = [
  ['Jersey 25', jersey],
  ['Source Sans 3', sourceSans],
] as const;

export const GET: APIRoute = () => {
  const parts = LICENCES.map(([name, licence]) => `${name}\n${'='.repeat(name.length)}\n\n${licence.trim()}\n`);
  return new Response(parts.join('\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
