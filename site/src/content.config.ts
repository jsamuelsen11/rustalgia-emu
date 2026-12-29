import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { DOCS_URL, DOC_PATTERN } from './lib/docs-source';
import { REQUIREMENT_KINDS } from './lib/requirement-kinds';
import { routeFor } from './lib/routes';
import { STATUSES } from './lib/status';

// The words of docs/index.mdx, "Status". An unknown word fails the build and names the file and the field.
const status = z.enum(STATUSES);

// Every field is optional: folder guides, designs, and plans carry no frontmatter.
// Other fields (id, subcategory, roadmap_item, and so on) pass through untouched.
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
    category: z.string().optional(),
    kind: z.enum(REQUIREMENT_KINDS).optional(),
    priority: z.string().optional(),
  }),
});

export const collections = { docs };
