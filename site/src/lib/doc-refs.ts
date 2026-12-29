/** Every document as a `DocRef`, for the navigation, and as a `DocRecord`, for the lists. Built once per build. */
import { getCollection, render } from 'astro:content';
import { citedBy } from './backlinks';
import { docIdOf } from './doc-ids';
import { kindOf, type DocRecord } from './doc-records';
import { docPathOf } from './docs-source';
import type { DocRef } from './nav';
import { itemsOf, tally, type Tally } from './progress';

/** A document's title: its frontmatter, else its first heading, else its route. */
export function titleOf(route: string, title: string | undefined, headings: { depth: number; text: string }[]): string {
  return title ?? headings.find((heading) => heading.depth === 1)?.text ?? route;
}

let cached: Promise<DocRef[]> | undefined;
let cachedCitedBy: Promise<Map<string, DocRecord[]>> | undefined;
let cachedRecords: Promise<DocRecord[]> | undefined;
let cachedCounts: Promise<Map<string, Tally>> | undefined;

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

export function getDocRecords(): Promise<DocRecord[]> {
  cachedRecords ??= (async () => {
    const refs = new Map((await getDocRefs()).map((ref) => [ref.route, ref]));
    return (await getCollection('docs')).map((entry): DocRecord => {
      const ref = refs.get(entry.id);
      if (ref === undefined || entry.filePath === undefined || entry.body === undefined) {
        throw new Error(`The loader gave no title, file path, or text for ${entry.id}`);
      }
      const docPath = docPathOf(entry.filePath);
      const id = docIdOf(docPath);
      const { date, category, priority } = entry.data;
      return {
        ...ref,
        docPath,
        kind: kindOf(docPath),
        source: entry.body,
        ...(id === undefined ? {} : { id }),
        ...(date === undefined ? {} : { date: date.toISOString().slice(0, 10) }),
        ...(category === undefined ? {} : { category }),
        ...(priority === undefined ? {} : { priority }),
      };
    });
  })();
  return cachedRecords;
}

/** Who cites each route, worked out once per build from the links of every document. */
export function getCitedBy(): Promise<Map<string, DocRecord[]>> {
  cachedCitedBy ??= getDocRecords().then(citedBy);
  return cachedCitedBy;
}

/** The counts of each roadmap's items by state, by route. A roadmap with no items, or only dropped ones, has none. */
export function getRoadmapCounts(): Promise<Map<string, Tally>> {
  cachedCounts ??= getDocRecords().then((records) => {
    const items = itemsOf(records.filter(({ kind }) => kind === 'roadmap'));
    return new Map([...items].map(([route, own]) => [route, tally(own)] as const).filter(([, { total }]) => total > 0));
  });
  return cachedCounts;
}
