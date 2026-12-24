/** Every document as a `DocRef`, for the navigation. Built once per build. */
import { getCollection, render } from 'astro:content';
import type { DocRef } from './nav';

/** A document's title: its frontmatter, else its first heading, else its route. */
export function titleOf(route: string, title: string | undefined, headings: { depth: number; text: string }[]): string {
  return title ?? headings.find((heading) => heading.depth === 1)?.text ?? route;
}

let cached: Promise<DocRef[]> | undefined;

export function getDocRefs(): Promise<DocRef[]> {
  cached ??= (async () => {
    const entries = await getCollection('docs');
    return Promise.all(
      entries.map(async (entry): Promise<DocRef> => {
        const headings = entry.data.title === undefined ? (await render(entry)).headings : [];
        const { status } = entry.data;
        return {
          route: entry.id,
          title: titleOf(entry.id, entry.data.title, headings),
          ...(status === undefined ? {} : { status }),
        };
      }),
    );
  })();
  return cached;
}
