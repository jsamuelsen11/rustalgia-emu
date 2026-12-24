import { describe, expect, it } from 'vitest';
import { listDocuments } from './docs-source';
import {
  SECTIONS,
  breadcrumbs,
  dropdownFor,
  neighbours,
  sectionOf,
  sidebarFor,
  type DocRef,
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

describe('dropdownFor', () => {
  it('derives one entry for each requirements category from the routes', () => {
    expect(dropdownFor(section('Requirements'), SAMPLE)).toEqual([
      { label: 'Emulation', href: 'requirements/emulation/' },
      { label: 'Features', href: 'requirements/features/' },
    ]);
  });

  it('leaves out an entry that has no page', () => {
    expect(dropdownFor(section('Project'), SAMPLE).map((link) => link.label)).toEqual(['Plans']);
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
