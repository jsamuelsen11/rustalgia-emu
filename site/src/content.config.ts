import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { DOCS_URL, DOC_PATTERN } from './lib/docs-source';
import { routeFor } from './lib/routes';

// The words of docs/README.md, "Status". An unknown word fails the build and names the file and the field.
const status = z.enum(['draft', 'approved', 'provisional', 'rejected', 'completed', 'superseded', 'retired']);

// Every field is optional: folder guides, designs, and plans carry no frontmatter.
// Other fields (id, category, roadmap_item, and so on) pass through untouched.
const docs = defineCollection({
  loader: glob({
    base: DOCS_URL,
    pattern: DOC_PATTERN,
    generateId: ({ entry }) => routeFor(entry),
  }),
  schema: z.looseObject({
    title: z.string().optional(),
    status: status.optional(),
    date: z.coerce.date().optional(),
  }),
});

export const collections = { docs };
