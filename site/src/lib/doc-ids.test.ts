import { describe, expect, it } from 'vitest';
import { buildIdIndex, docIdOf, lookupIds } from './doc-ids';
import type { DocRef } from './nav';

const ref = (route: string, title: string): DocRef => ({ route, title });

const adr0009 = ref('adr/0009-put-every-core/', 'Put every core in a crate');
const adr0008 = ref('adr/0008-fix-the-module-map/', 'Fix the module map');
const req0009 = ref('requirements/platforms/req-0009-boot-fast/', 'Boot fast');
const req0042 = ref('requirements/platforms/speed-floors/req-0042-run/', 'Run the 8 and 16 bit systems');
const r210 = ref('research/topics/techniques/r2-10-core-and-frontend/', 'Core and frontend');

const index = buildIdIndex([
  { docPath: 'adr/0008-fix-the-module-map.mdx', ref: adr0008 },
  { docPath: 'adr/0009-put-every-core.mdx', ref: adr0009 },
  { docPath: 'requirements/platforms/REQ-0009-boot-fast.mdx', ref: req0009 },
  { docPath: 'requirements/platforms/speed-floors/REQ-0042-run.mdx', ref: req0042 },
  { docPath: 'research/topics/techniques/R2-10-core-and-frontend.mdx', ref: r210 },
  { docPath: 'roadmap/project.mdx', ref: ref('roadmap/project/', 'Project') },
]);

describe('docIdOf', () => {
  it('reads the identifier from a file name', () => {
    expect(docIdOf('adr/0009-put-every-core.mdx')).toBe('0009');
    expect(docIdOf('requirements/platforms/speed-floors/REQ-0042-run.mdx')).toBe('REQ-0042');
    expect(docIdOf('research/topics/techniques/R2-10-core-and-frontend.mdx')).toBe('R2-10');
    expect(docIdOf('research/spikes/R5-02-binding-costs.mdx')).toBe('R5-02');
  });

  it('gives nothing to a document without an identifier', () => {
    expect(docIdOf('roadmap/project.mdx')).toBeUndefined();
    expect(docIdOf('designs/2026-12-23-docs-site-design.mdx')).toBeUndefined();
    expect(docIdOf('adr/index.mdx')).toBeUndefined();
  });
});

describe('lookupIds', () => {
  it('finds a document by identifier, ignoring case and spaces', () => {
    expect(lookupIds('req-0042', index)[0]?.route).toMatch(/req-0042/);
    expect(lookupIds(' R2-10 ', index)[0]?.route).toMatch(/r2-10/);
  });

  it('lists the ADR first and the requirement second for a bare number', () => {
    expect(lookupIds('0009', index).map((d) => d.route)).toEqual([adr0009.route, req0009.route]);
  });

  it('finds nothing for a query that is not an identifier', () => {
    expect(lookupIds('trait contract', index)).toEqual([]);
    expect(lookupIds('', index)).toEqual([]);
    expect(lookupIds('9999', index)).toEqual([]);
    expect(lookupIds('constructor', index)).toEqual([]);
  });
});
