/** `font-licences.txt`: the licence of each typeface the site serves, as its package gives it. */
import type { APIRoute } from 'astro';
import atkinson from '@fontsource-variable/atkinson-hyperlegible-next/LICENSE?raw';
import sourceSans from '@fontsource-variable/source-sans-3/LICENSE?raw';
import sourceSerif from '@fontsource-variable/source-serif-4/LICENSE?raw';
import jersey from '@fontsource/jersey-25/LICENSE?raw';

const LICENCES = [
  ['Jersey 25', jersey],
  ['Source Sans 3', sourceSans],
  ['Source Serif 4', sourceSerif],
  ['Atkinson Hyperlegible Next', atkinson],
] as const;

export const GET: APIRoute = () => {
  const parts = LICENCES.map(([name, licence]) => `${name}\n${'='.repeat(name.length)}\n\n${licence.trim()}\n`);
  return new Response(parts.join('\n\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
