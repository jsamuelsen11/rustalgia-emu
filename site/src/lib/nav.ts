/**
 * The site's navigation: the six top-bar sections, the sidebar of one section, previous and next, and breadcrumbs.
 * Routes are the ones `routeFor` returns: lower case, ending in a slash, with no base prefix.
 */
import type { Status } from './status';

export interface Link {
  label: string;
  href: string;
}

export interface Section extends Link {
  /** The route prefixes whose documents belong to this section. */
  roots: readonly string[];
  /** The second-level entries of its menu in the top bar, in order. */
  children: readonly Link[];
  /** When set, one more entry for each folder directly under this route is added from the routes. */
  categoriesOf?: string;
}

export interface DocRef {
  route: string;
  title: string;
  status?: Status;
}

export interface NavNode extends DocRef {
  children: NavNode[];
}

export const SECTIONS: readonly Section[] = [
  { label: 'Overview', href: 'guide/', roots: ['guide/'], children: [] },
  {
    label: 'Requirements',
    href: 'requirements/',
    roots: ['requirements/'],
    children: [],
    categoriesOf: 'requirements/',
  },
  {
    label: 'Architecture',
    href: 'architecture/',
    roots: ['architecture/', 'adr/'],
    children: [
      { label: 'Overview', href: 'architecture/' },
      { label: 'Decisions', href: 'adr/' },
    ],
  },
  {
    label: 'Research',
    href: 'research/',
    roots: ['research/'],
    children: [
      { label: 'Topics', href: 'research/topics/' },
      { label: 'Emulators', href: 'research/emulators/' },
      { label: 'Spikes', href: 'research/spikes/' },
    ],
  },
  {
    label: 'Project',
    href: 'roadmap/',
    roots: ['roadmap/', 'designs/', 'plans/', 'playbooks/'],
    children: [
      { label: 'Roadmaps', href: 'roadmap/' },
      { label: 'Designs', href: 'designs/' },
      { label: 'Plans', href: 'plans/' },
      { label: 'Playbooks', href: 'playbooks/' },
    ],
  },
  { label: 'Glossary', href: 'glossary/', roots: ['glossary/'], children: [] },
];

/** The section a route belongs to. A route that fits none is a mistake in this table, so it throws. */
export function sectionOf(route: string): Section {
  const section = SECTIONS.find((candidate) => candidate.roots.some((root) => route.startsWith(root)));
  if (section === undefined) {
    throw new Error(`The route "${route}" belongs to no top-bar section; add its folder to SECTIONS in nav.ts`);
  }
  return section;
}

/** "data-and-storage" becomes "Data and storage". */
function humanize(segment: string): string {
  const words = segment.replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function lastSegment(route: string): string {
  return route.split('/').filter(Boolean).at(-1) ?? route;
}

export interface MenuNode extends Link {
  children: MenuNode[];
}

/** The first level of a section's menu: its fixed entries that have a page, then its folders, when it lists them. */
function firstLevel(section: Section, routes: ReadonlySet<string>): Link[] {
  const fixed = section.children.filter((child) => routes.has(child.href));
  const root = section.categoriesOf;
  if (root === undefined) {
    return fixed;
  }
  const categories = [...routes]
    .filter((route) => route.startsWith(root) && route.split('/').length === root.split('/').length + 1)
    .sort()
    .map((route) => ({ label: humanize(lastSegment(route)), href: route }));
  return [...fixed, ...categories];
}

/**
 * The menu of a section, to `depth` levels in all. Below the first level it holds folders only, meaning pages with
 * pages below them, each under the nearest folder above it, sorted by route and named from its path.
 */
export function menuFor(section: Section, routes: readonly DocRef[], depth = 3): MenuNode[] {
  const known = new Set(routes.map((doc) => doc.route));
  const folders = new Set<string>();
  for (const route of known) {
    for (let above = folderOf(route); above !== ''; above = folderOf(above)) {
      if (known.has(above)) {
        folders.add(above);
      }
    }
  }
  const parentOf = (route: string): string => {
    let above = folderOf(route);
    while (above !== '' && !folders.has(above)) {
      above = folderOf(above);
    }
    return above;
  };
  const sorted = [...folders].sort();
  const below = (parent: string, level: number): MenuNode[] =>
    level > depth
      ? []
      : sorted
          .filter((route) => parentOf(route) === parent)
          .map((route) => ({ label: humanize(lastSegment(route)), href: route, children: below(route, level + 1) }));
  return firstLevel(section, known).map((link) => ({ ...link, children: below(link.href, 2) }));
}

/** The tree of one section: each document sits under the nearest folder guide above it. Files sort by name. */
export function sidebarFor(route: string, routes: readonly DocRef[]): NavNode[] {
  const section = sectionOf(route);
  const members = routes
    .filter((doc) => section.roots.some((root) => doc.route.startsWith(root)))
    .toSorted((a, b) => (a.route < b.route ? -1 : a.route > b.route ? 1 : 0));
  const nodes = new Map<string, NavNode>(members.map((doc) => [doc.route, { ...doc, children: [] }]));
  const roots: NavNode[] = [];
  for (const node of nodes.values()) {
    const parent = [...nodes.keys()]
      .filter((other) => other !== node.route && node.route.startsWith(other))
      .toSorted((a, b) => b.length - a.length)[0];
    (parent === undefined ? roots : (nodes.get(parent)?.children ?? roots)).push(node);
  }
  return roots;
}

/** True for a folder guide: a page that has other pages below it. */
function isGuide(route: string, routes: readonly DocRef[]): boolean {
  return routes.some((doc) => doc.route !== route && doc.route.startsWith(route));
}

function folderOf(route: string): string {
  return route.slice(0, route.slice(0, -1).lastIndexOf('/') + 1);
}

/** The documents before and after one, among the documents directly in its folder, in file-name order. */
export function neighbours(route: string, routes: readonly DocRef[]): { prev?: DocRef; next?: DocRef } {
  if (isGuide(route, routes)) {
    return {};
  }
  const folder = folderOf(route);
  const siblings = routes
    .filter((doc) => folderOf(doc.route) === folder && !isGuide(doc.route, routes))
    .toSorted((a, b) => (a.route < b.route ? -1 : a.route > b.route ? 1 : 0));
  const at = siblings.findIndex((doc) => doc.route === route);
  const prev = siblings[at - 1];
  const next = siblings[at + 1];
  return { ...(prev === undefined ? {} : { prev }), ...(next === undefined ? {} : { next }) };
}

/** The trail to a page: its section, the folders on the way, then the page, named by `title` when given. */
export function breadcrumbs(route: string, title?: string): Link[] {
  const section = sectionOf(route);
  const trail: Link[] = [{ label: section.label, href: section.href }];
  if (route === section.href) {
    return trail;
  }
  const segments = route.split('/').filter(Boolean);
  for (let depth = 1; depth < segments.length; depth += 1) {
    const href = `${segments.slice(0, depth).join('/')}/`;
    if (href === section.href) {
      continue;
    }
    const entry = section.children.find((child) => child.href === href);
    trail.push({ label: entry?.label ?? humanize(segments[depth - 1] ?? href), href });
  }
  trail.push({ label: title ?? humanize(lastSegment(route)), href: route });
  return trail;
}
