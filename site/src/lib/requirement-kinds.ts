/**
 * The kinds of a requirement, in the order they sort. `.config/mdschema/requirement.yml` holds the same list, and
 * docs/requirements/index.mdx defines each.
 */
export const REQUIREMENT_KINDS = ['functional', 'quality', 'constraint'] as const;

export type RequirementKind = (typeof REQUIREMENT_KINDS)[number];
