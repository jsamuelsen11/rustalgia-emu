import { describe, expect, it } from 'vitest';
import { assertUniqueRoutes, isPage, routeFor } from './routes';

describe('routeFor', () => {
  it('lower-cases a document path and ends it with a slash', () => {
    expect(routeFor('adr/0009-put-every-core.md')).toBe('adr/0009-put-every-core/');
    expect(routeFor('research/topics/techniques/R2-10-core-and-frontend.mdx')).toBe(
      'research/topics/techniques/r2-10-core-and-frontend/',
    );
  });

  it('gives a folder guide the address of its folder', () => {
    expect(routeFor('adr/README.md')).toBe('adr/');
    expect(routeFor('adr/index.mdx')).toBe('adr/');
  });

  it('puts the guide to the documents at guide/', () => {
    expect(routeFor('README.md')).toBe('guide/');
    expect(routeFor('index.mdx')).toBe('guide/');
  });
});

describe('isPage', () => {
  it('is false for a template', () => {
    expect(isPage('adr/_template.md')).toBe(false);
    expect(isPage('adr/0009-put-every-core.md')).toBe(true);
  });
});

describe('assertUniqueRoutes', () => {
  it('throws an error naming both files of a collision', () => {
    expect(() => {
      assertUniqueRoutes(['a/Note.md', 'a/note.md']);
    }).toThrow(/a\/Note\.md.*a\/note\.md/);
  });

  it('accepts distinct routes and skips templates', () => {
    expect(() => {
      assertUniqueRoutes(['a/one.md', 'a/two.md', 'a/_template.md', 'b/_template.md']);
    }).not.toThrow();
  });
});
