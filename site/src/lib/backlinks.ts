/** Which documents cite which: the links of every document, turned around. */
import { mdxToMdast, type MdastNode } from 'satteri';
import { BASE, rewriteLink } from './doc-links';
import type { DocKind, DocRecord } from './doc-records';

const PREFIX = `${BASE}/`;

function childrenOf(node: MdastNode): readonly MdastNode[] {
  return 'children' in node ? node.children : [];
}

/**
 * The routes of the documents a source links to, each once, in the order first met.
 * It counts links and reference definitions, not text in code; a link to a template or to a file with no page is no
 * citation. A fragment is dropped. `docPath` is the document holding the links, relative to `docs/`.
 */
export function linkedRoutes(source: string, docPath: string): string[] {
  const routes = new Set<string>();
  const visit = (nodes: readonly MdastNode[]): void => {
    for (const node of nodes) {
      if (node.type === 'link' || node.type === 'definition') {
        const address = rewriteLink(node.url, docPath, BASE);
        if (address.startsWith(PREFIX)) {
          routes.add(address.slice(PREFIX.length).replace(/[#?].*$/, ''));
        }
      }
      visit(childrenOf(node));
    }
  };
  visit(mdxToMdast(source).children);
  return [...routes];
}

const KIND_ORDER: readonly DocKind[] = ['decision', 'requirement', 'architecture', 'research'];

/** The kinds in `KIND_ORDER` first, in that order; every other kind shares the rank after them. */
function rank(kind: DocKind): number {
  const found = KIND_ORDER.indexOf(kind);
  return found === -1 ? KIND_ORDER.length : found;
}

/** Puts R2-01 before R10-01. */
const NUMERIC = new Intl.Collator('en', { numeric: true });

/**
 * For each route, the documents that link to it, ordered by kind and then by id (a document with none, by file).
 * A folder guide never counts as citing, because it lists its whole folder, and no document cites itself.
 */
export function citedBy(records: DocRecord[]): Map<string, DocRecord[]> {
  const map = new Map<string, DocRecord[]>();
  for (const record of records) {
    if (record.kind === 'guide') {
      continue;
    }
    for (const route of linkedRoutes(record.source, record.docPath)) {
      if (route !== record.route) {
        map.set(route, [...(map.get(route) ?? []), record]);
      }
    }
  }
  for (const citing of map.values()) {
    citing.sort((a, b) => rank(a.kind) - rank(b.kind) || NUMERIC.compare(a.id ?? a.docPath, b.id ?? b.docPath));
  }
  return map;
}
