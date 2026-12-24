/** Where the documents are and which files are one: the collection loader and the route check both read this. */
import { fileURLToPath } from 'node:url';
import { glob } from 'tinyglobby';

/** The `docs/` folder, found from this file and not from the working directory. */
export const DOCS_URL = new URL('../../../docs/', import.meta.url);

/** The files of `docs/` that are documents. A template is not a document. */
export const DOC_PATTERN = ['**/*.mdx', '!**/_template.*'];

/** The paths of all documents, relative to `docs/`, found with the options the collection loader uses. */
export async function listDocuments(): Promise<string[]> {
  const paths = await glob(DOC_PATTERN, { cwd: fileURLToPath(DOCS_URL), expandDirectories: false });
  return paths.sort();
}

/** A collection entry's file path, which is relative to `site/`, as a path relative to `docs/`. */
export function docPathOf(filePath: string): string {
  const prefix = '../docs/';
  if (!filePath.startsWith(prefix)) {
    throw new Error(`${filePath} is not a file of docs/`);
  }
  return filePath.slice(prefix.length);
}
