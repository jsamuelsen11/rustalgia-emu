import { posix } from 'node:path';
import { describe, expect, it } from 'vitest';
import { citedBy, linkedRoutes } from './backlinks';
import { kindOf, type DocRecord } from './doc-records';
import { routeFor } from './routes';

describe('linkedRoutes', () => {
  it('gives the route of each document linked, once, and counts no link in code', () => {
    const links = '[a](0008-z.mdx#x) [b](0008-z.mdx) `[c](0007-y.mdx)` [d](https://example.org) [e][r]';
    const source = `${links}\n\n[r]: index.mdx\n`;
    expect(linkedRoutes(source, 'adr/0009-x.mdx')).toEqual(['adr/0008-z/', 'adr/']);
  });

  it('leaves out a template and a file that is not a page', () => {
    const source = '[t](_template.mdx) [r](../../README.md) [i](a.png) [h](#here)';
    expect(linkedRoutes(source, 'adr/0009-x.mdx')).toEqual([]);
  });
});

/** A document whose text links to each path given, written from `docs/`. */
function record(docPath: string, links: string[]): DocRecord {
  const id = /^[a-z]+\/([A-Za-z]+-?\d+)/.exec(docPath)?.[1];
  return {
    route: routeFor(docPath),
    title: docPath,
    docPath,
    kind: kindOf(docPath),
    source: links.map((link) => `[x](${posix.relative(posix.dirname(docPath), link)})`).join(' '),
    ...(id === undefined ? {} : { id }),
  };
}

describe('citedBy', () => {
  it('is not given a document that links to itself', () => {
    const records = [record('adr/0001-a.mdx', ['adr/0001-a.mdx'])];
    expect(citedBy(records).get('adr/0001-a/')).toBeUndefined();
  });

  it('never lists a folder guide as citing, but may list a guide as cited', () => {
    const records = [record('adr/index.mdx', ['adr/0001-a.mdx']), record('adr/0001-a.mdx', ['adr/index.mdx'])];
    const map = citedBy(records);
    expect(map.get('adr/0001-a/')).toBeUndefined();
    expect(map.get('adr/')?.map((doc) => doc.docPath)).toEqual(['adr/0001-a.mdx']);
  });

  it('orders by kind (decision, requirement, architecture, research, then the rest), then id', () => {
    const target = 'adr/0001-a.mdx';
    const records = [
      record('adr/0001-a.mdx', []),
      record('designs/2026-12-23-d.mdx', [target]),
      record('research/topics/R2-10-x.mdx', [target]),
      record('research/topics/R2-02-x.mdx', [target]),
      record('architecture/overview.mdx', [target]),
      record('requirements/REQ-0002-y.mdx', [target]),
      record('adr/0002-b.mdx', ['adr/0001-a.mdx']),
    ];
    expect(
      citedBy(records)
        .get('adr/0001-a/')
        ?.map((doc) => doc.docPath),
    ).toEqual([
      'adr/0002-b.mdx',
      'requirements/REQ-0002-y.mdx',
      'architecture/overview.mdx',
      'research/topics/R2-02-x.mdx',
      'research/topics/R2-10-x.mdx',
      'designs/2026-12-23-d.mdx',
    ]);
  });
});
