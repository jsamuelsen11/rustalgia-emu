/** `glossary.json`: each term of the glossary under its slug, fetched by the card that shows a term's definition. */
import type { APIRoute } from 'astro';
import { getDocRecords } from '../lib/doc-refs';
import { GLOSSARY_ROUTE, parseGlossary } from '../lib/glossary';

export const GET: APIRoute = async () => {
  const glossary = (await getDocRecords()).find((record) => record.route === GLOSSARY_ROUTE);
  if (glossary === undefined) {
    throw new Error(`No document has the route ${GLOSSARY_ROUTE}`);
  }
  const terms = parseGlossary(glossary.source).map(({ slug, name, definition }) => [slug, { name, definition }]);
  return new Response(JSON.stringify(Object.fromEntries(terms)), {
    headers: { 'Content-Type': 'application/json' },
  });
};
