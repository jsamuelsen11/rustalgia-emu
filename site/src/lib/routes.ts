/** Where a document's page lives. Paths are relative to `docs/`; results carry no base prefix. */

const EXTENSION = /\.(?:md|mdx)$/i;
const FOLDER_GUIDE = /^(?:README|index)$/i;

/** True for every document that gets a page: a template is a starting point, not a document. */
export function isPage(docPath: string): boolean {
  const name = docPath.slice(docPath.lastIndexOf('/') + 1);
  return !name.startsWith('_template.');
}

/** The route of a document: lower case, ending in a slash; a folder guide takes its folder's address. */
export function routeFor(docPath: string): string {
  const withoutExtension = docPath.replace(EXTENSION, '');
  const cut = withoutExtension.lastIndexOf('/');
  const folder = withoutExtension.slice(0, cut + 1);
  const name = withoutExtension.slice(cut + 1);
  if (FOLDER_GUIDE.test(name)) {
    return folder === '' ? 'guide/' : folder.toLowerCase();
  }
  return `${folder}${name}/`.toLowerCase();
}

/** Throws when two documents would share a route, naming both files. Templates are skipped. */
export function assertUniqueRoutes(docPaths: string[]): void {
  const owners = new Map<string, string>();
  for (const docPath of docPaths.filter(isPage)) {
    const route = routeFor(docPath);
    const first = owners.get(route);
    if (first !== undefined) {
      throw new Error(`Two documents share the route "${route}": ${first} and ${docPath}`);
    }
    owners.set(route, docPath);
  }
}
