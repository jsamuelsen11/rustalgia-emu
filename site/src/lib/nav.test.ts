import { describe, expect, it } from 'vitest';
import { listDocuments } from './docs-source';
import {
  SECTIONS,
  breadcrumbs,
  menuFor,
  neighbours,
  sectionOf,
  sidebarFor,
  type DocRef,
  type MenuNode,
  type Section,
} from './nav';
import { routeFor } from './routes';

function section(label: string): Section {
  const found = SECTIONS.find((candidate) => candidate.label === label);
  if (found === undefined) {
    throw new Error(`No section named ${label}`);
  }
  return found;
}

const ref = (route: string): DocRef => ({ route, title: route });

const SAMPLE = [
  'guide/',
  'adr/',
  'adr/0009-x/',
  'adr/0010-y/',
  'adr/0011-z/',
  'architecture/',
  'architecture/overview/',
  'research/',
  'research/topics/',
  'research/topics/hosts/',
  'research/topics/hosts/r6-03/',
  'research/topics/hosts/r6-04/',
  'research/emulators/',
  'requirements/',
  'requirements/emulation/',
  'requirements/emulation/req-0001/',
  'requirements/features/',
  'plans/',
  'glossary/',
].map(ref);

describe('SECTIONS', () => {
  it('lists the six top-bar entries in order', () => {
    expect(SECTIONS.map((section) => section.label)).toEqual([
      'Overview',
      'Requirements',
      'Architecture',
      'Research',
      'Project',
      'Glossary',
    ]);
  });

  it('gives each dropdown the second-level entries of the design', () => {
    const labels = (name: string) => section(name).children.map((child) => child.label);
    expect(labels('Architecture')).toEqual(['Overview', 'Decisions']);
    expect(labels('Research')).toEqual(['Topics', 'Emulators', 'Spikes']);
    expect(labels('Project')).toEqual(['Roadmaps', 'Designs', 'Plans', 'Playbooks']);
    expect(labels('Overview')).toEqual([]);
    expect(labels('Glossary')).toEqual([]);
  });
});

describe('sectionOf', () => {
  it('puts decisions under Architecture', () => {
    expect(sectionOf('adr/0009-x/').label).toBe('Architecture');
    expect(sectionOf('architecture/overview/').label).toBe('Architecture');
  });

  it('places the guide, and the project folders', () => {
    expect(sectionOf('guide/').label).toBe('Overview');
    expect(sectionOf('designs/a/').label).toBe('Project');
    expect(sectionOf('playbooks/a/').label).toBe('Project');
  });

  it('throws for a route that fits no section', () => {
    expect(() => sectionOf('mystery/page/')).toThrow(/mystery/);
  });

  it('places every real document in exactly one section', async () => {
    const routes = (await listDocuments()).map(routeFor);
    expect(routes.length).toBeGreaterThan(200);
    for (const route of routes) {
      const owners = SECTIONS.filter((section) => section.roots.some((root) => route.startsWith(root)));
      expect(owners, route).toHaveLength(1);
      expect(sectionOf(route)).toBe(owners[0]);
    }
  });
});

describe('menuFor', () => {
  const DEEP = [
    ...SAMPLE,
    ...['research/topics/systems/', 'research/topics/systems/nintendo/', 'research/topics/systems/nintendo/r2-01/'].map(
      ref,
    ),
  ];
  const firstLevel = (nodes: MenuNode[]) => nodes.map(({ label, href }) => ({ label, href }));
  const all = (nodes: MenuNode[]): string[] => nodes.flatMap((node) => [node.href, ...all(node.children)]);
  const under = (nodes: MenuNode[], href: string): MenuNode[] =>
    nodes.find((node) => node.href === href)?.children ?? [];

  it('has at its first level the fixed entries that have a page, then the categories of the routes', () => {
    const entry = (label: string, href: string) => ({ label, href });
    const expected: Record<string, { label: string; href: string }[]> = {
      Overview: [],
      Requirements: [entry('Emulation', 'requirements/emulation/'), entry('Features', 'requirements/features/')],
      Architecture: [entry('Overview', 'architecture/'), entry('Decisions', 'adr/')],
      Research: [entry('Topics', 'research/topics/'), entry('Emulators', 'research/emulators/')],
      Project: [entry('Plans', 'plans/')],
      Glossary: [],
    };
    for (const each of SECTIONS) {
      expect(firstLevel(menuFor(each, SAMPLE)), each.label).toEqual(expected[each.label]);
    }
  });

  it('nests each folder under the folder above it, and lists no single document', () => {
    const menu = menuFor(section('Research'), DEEP);
    const topics = under(menu, 'research/topics/');
    expect(topics.map((node) => node.href)).toEqual(['research/topics/hosts/', 'research/topics/systems/']);
    expect(under(topics, 'research/topics/systems/')).toEqual([
      { label: 'Nintendo', href: 'research/topics/systems/nintendo/', children: [] },
    ]);
    expect(all(menu)).not.toContain('research/topics/systems/nintendo/r2-01/');
    expect(all(menu)).not.toContain('research/topics/hosts/r6-03/');
  });

  it('stops at the depth it is given', () => {
    const menu = menuFor(section('Research'), DEEP, 2);
    expect(all(menu)).toContain('research/topics/systems/');
    expect(all(menu)).not.toContain('research/topics/systems/nintendo/');
  });

  it('cuts off, by default, a folder one level deeper than the menu reaches', () => {
    const deeper = 'research/topics/systems/nintendo/handhelds/';
    const routes = [...DEEP, ...[deeper, `${deeper}r2-02/`].map(ref)];
    expect(all(menuFor(section('Research'), routes))).toContain('research/topics/systems/nintendo/');
    expect(all(menuFor(section('Research'), routes))).not.toContain(deeper);
    expect(all(menuFor(section('Research'), routes, 4))).toContain(deeper);
  });

  it('puts a folder under the nearest folder that has a page', () => {
    const routes = [...SAMPLE, ...['research/topics/a/b/', 'research/topics/a/b/c/'].map(ref)];
    const topics = under(menuFor(section('Research'), routes), 'research/topics/');
    expect(topics.map((node) => node.href)).toEqual(['research/topics/a/b/', 'research/topics/hosts/']);
  });

  it('names a folder below the first level from its path, not from the title of its page', () => {
    const routes = [...SAMPLE, { route: 'research/topics/rust-stack/', title: 'A long title of a page' }];
    routes.push(ref('research/topics/rust-stack/r4-01/'));
    const topics = under(menuFor(section('Research'), routes), 'research/topics/');
    expect(topics.map((node) => node.label)).toEqual(['Hosts', 'Rust stack']);
  });
});

describe('sidebarFor', () => {
  it('lists the architecture and decision routes of an ADR, and no research route', () => {
    const flat = (nodes: ReturnType<typeof sidebarFor>): string[] =>
      nodes.flatMap((node) => [node.route, ...flat(node.children)]);
    const routes = flat(sidebarFor('adr/0009-x/', SAMPLE));
    expect(routes).toContain('architecture/');
    expect(routes).toContain('adr/0010-y/');
    expect(routes.some((route) => route.startsWith('research/'))).toBe(false);
  });

  it('nests a document under its folder guide', () => {
    const tree = sidebarFor('research/topics/hosts/r6-03/', SAMPLE);
    expect(tree.map((node) => node.route)).toEqual(['research/']);
    const topics = tree[0]?.children.find((node) => node.route === 'research/topics/');
    expect(topics?.children[0]?.route).toBe('research/topics/hosts/');
    expect(topics?.children[0]?.children.map((node) => node.route)).toEqual([
      'research/topics/hosts/r6-03/',
      'research/topics/hosts/r6-04/',
    ]);
  });
});

describe('neighbours', () => {
  it('gives the first document of a folder no previous one', () => {
    expect(neighbours('adr/0009-x/', SAMPLE)).toEqual({ next: ref('adr/0010-y/') });
  });

  it('gives the last document no next one', () => {
    expect(neighbours('adr/0011-z/', SAMPLE)).toEqual({ prev: ref('adr/0010-y/') });
  });

  it('never crosses into another folder', () => {
    expect(neighbours('research/topics/hosts/r6-04/', SAMPLE)).toEqual({ prev: ref('research/topics/hosts/r6-03/') });
  });

  it('gives a folder guide none', () => {
    expect(neighbours('adr/', SAMPLE)).toEqual({});
  });
});

describe('breadcrumbs', () => {
  it('runs from the section through Decisions to the document', () => {
    expect(breadcrumbs('adr/0009-x/', 'Put every core behind one trait')).toEqual([
      { label: 'Architecture', href: 'architecture/' },
      { label: 'Decisions', href: 'adr/' },
      { label: 'Put every core behind one trait', href: 'adr/0009-x/' },
    ]);
  });

  it('names a folder from its path when it is not a dropdown entry', () => {
    expect(breadcrumbs('requirements/emulation/req-0001/', 'REQ').map((crumb) => crumb.label)).toEqual([
      'Requirements',
      'Emulation',
      'REQ',
    ]);
  });

  it('is only the section for the section page itself', () => {
    expect(breadcrumbs('research/', 'Research')).toEqual([{ label: 'Research', href: 'research/' }]);
  });
});
