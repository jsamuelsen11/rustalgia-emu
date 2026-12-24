/** `doc-ids.json`: the identifier lookup map, fetched by the search dialog to pin a document by its identifier. */
import { getCollection } from 'astro:content';
import type { APIRoute } from 'astro';
import { buildIdIndex } from '../lib/doc-ids';
import { getDocRefs } from '../lib/doc-refs';

/** A collection entry's file path is relative to `site/`; the identifier is read from the path under `docs/`. */
const DOCS_PREFIX = '../docs/';

export const GET: APIRoute = async () => {
  const refs = new Map((await getDocRefs()).map((ref) => [ref.route, ref]));
  const documents = (await getCollection('docs')).flatMap((entry) => {
    const ref = refs.get(entry.id);
    if (ref === undefined || entry.filePath?.startsWith(DOCS_PREFIX) !== true) {
      return [];
    }
    return [{ docPath: entry.filePath.slice(DOCS_PREFIX.length), ref }];
  });
  return new Response(JSON.stringify(buildIdIndex(documents)), {
    headers: { 'Content-Type': 'application/json' },
  });
};
