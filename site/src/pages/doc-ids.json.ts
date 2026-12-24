/** `doc-ids.json`: the identifier lookup map, fetched by the search dialog to pin a document by its identifier. */
import type { APIRoute } from 'astro';
import { buildIdIndex } from '../lib/doc-ids';
import { getDocRecords } from '../lib/doc-refs';

export const GET: APIRoute = async () => {
  // The map holds only what the dialog shows, not the whole record.
  const documents = (await getDocRecords()).map(({ docPath, route, title, status }) => ({
    docPath,
    ref: { route, title, ...(status === undefined ? {} : { status }) },
  }));
  return new Response(JSON.stringify(buildIdIndex(documents)), {
    headers: { 'Content-Type': 'application/json' },
  });
};
