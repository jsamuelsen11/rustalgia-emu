/** Addresses on the site. A route is what `routeFor` returns; an address adds the prefix the site is served under. */
import { BASE, REPOSITORY } from './doc-links';

/** The address of a page. */
export function pageUrl(route: string): string {
  return `${BASE}/${route}`;
}

/** The address of a document's file on GitHub; `filePath` is relative to the repository root. */
export function sourceUrl(filePath: string): string {
  return `${REPOSITORY}/blob/main/${filePath}`;
}

export { REPOSITORY };
