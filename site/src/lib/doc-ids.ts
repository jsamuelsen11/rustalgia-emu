/**
 * Document identifiers: ADR numbers (`0009`), requirements (`REQ-0042`), and research items (`R2-10`).
 * The identifier of a document is the start of its file name; the index maps a normalised identifier to documents.
 */
import type { DocRef } from './nav';

const PATTERNS = [/^(\d{4})-/, /^(REQ-\d{4})-/, /^(R\d+-\d+)-/];

/** The identifier a document's file name starts with, or undefined. `docPath` is relative to `docs/`. */
export function docIdOf(docPath: string): string | undefined {
  const folders = docPath.split('/');
  const name = folders.pop() ?? '';
  for (const [position, pattern] of PATTERNS.entries()) {
    // A bare number names an ADR only inside the decisions folder, where it is a number and not a date.
    if (position === 0 && folders[0] !== 'adr') {
      continue;
    }
    const found = pattern.exec(name)?.[1];
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

/** The key under which a query finds an identifier: lower case, no surrounding space. */
function normalise(text: string): string {
  return text.trim().toLowerCase();
}

/** Maps each normalised identifier to the documents that carry it. Documents without one are left out. */
export function buildIdIndex(documents: { docPath: string; ref: DocRef }[]): Record<string, DocRef[]> {
  const index: Record<string, DocRef[]> = {};
  for (const { docPath, ref } of documents) {
    const id = docIdOf(docPath);
    if (id !== undefined) {
      (index[normalise(id)] ??= []).push(ref);
    }
  }
  return index;
}

/** The documents whose identifier is the query. A bare four-digit number lists the ADR, then the requirement. */
export function lookupIds(query: string, index: Record<string, DocRef[]>): DocRef[] {
  const key = normalise(query);
  const keys = /^\d{4}$/.test(key) ? [key, `req-${key}`] : [key];
  return keys.flatMap((candidate) => (Object.hasOwn(index, candidate) ? (index[candidate] ?? []) : []));
}
