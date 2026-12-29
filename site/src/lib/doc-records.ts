/** What the site knows of a document beyond its navigation entry: its kind, its identifier, its fields, its text. */
import type { DocRef } from './nav';
import type { RequirementKind } from './requirement-kinds';

export type DocKind =
  | 'guide'
  | 'requirement'
  | 'decision'
  | 'research'
  | 'roadmap'
  | 'architecture'
  | 'glossary'
  | 'design'
  | 'plan'
  | 'playbook';

export interface DocRecord extends DocRef {
  /** The document's file, relative to `docs/`. */
  docPath: string;
  kind: DocKind;
  /** The document's text, without its frontmatter. */
  source: string;
  /** The identifier its file name starts with, such as `REQ-0042`. */
  id?: string;
  /** `YYYY-MM-DD`. */
  date?: string;
  category?: string;
  /** A requirement's `kind` field; `kind` above is the sort of document. */
  requirementKind?: RequirementKind;
  priority?: string;
}

const KINDS = new Map<string | undefined, DocKind>([
  ['requirements', 'requirement'],
  ['adr', 'decision'],
  ['research', 'research'],
  ['roadmap', 'roadmap'],
  ['architecture', 'architecture'],
  ['glossary', 'glossary'],
  ['designs', 'design'],
  ['plans', 'plan'],
  ['playbooks', 'playbook'],
]);

/** The kind of a document, from its folder; `docPath` is relative to `docs/`. Every `index.mdx` is a guide. */
export function kindOf(docPath: string): DocKind {
  const segments = docPath.split('/');
  if (segments.at(-1) === 'index.mdx') {
    return 'guide';
  }
  const kind = KINDS.get(segments[0]);
  if (kind === undefined) {
    throw new Error(`${docPath} is in a folder with no kind; add its folder to KINDS in doc-records.ts`);
  }
  return kind;
}
