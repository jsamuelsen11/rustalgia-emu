import { describe, expect, it } from 'vitest';
import { assertUniqueRoutes, isPage, routeFor } from './routes';

describe('routeFor', () => {
  it('lower-cases a document path and ends it with a slash', () => {
    expect(routeFor('adr/0009-put-every-core.mdx')).toBe('adr/0009-put-every-core/');
    expect(routeFor('research/topics/techniques/R2-10-core-and-frontend.mdx')).toBe(
      'research/topics/techniques/r2-10-core-and-frontend/',
    );
  });

  it('gives a folder guide the address of its folder', () => {
    expect(routeFor('adr/index.mdx')).toBe('adr/');
  });

  it('puts the guide to the documents at guide/', () => {
    expect(routeFor('index.mdx')).toBe('guide/');
  });
});

describe('isPage', () => {
  it('is false for a template', () => {
    expect(isPage('adr/_template.mdx')).toBe(false);
    expect(isPage('adr/0009-put-every-core.mdx')).toBe(true);
  });
});

describe('assertUniqueRoutes', () => {
  it('throws an error naming both files of a collision', () => {
    expect(() => {
      assertUniqueRoutes(['a/Note.mdx', 'a/note.mdx']);
    }).toThrow(/a\/Note\.mdx.*a\/note\.mdx/);
  });

  it('accepts distinct routes and skips templates', () => {
    expect(() => {
      assertUniqueRoutes(['a/one.mdx', 'a/two.mdx', 'a/_template.mdx', 'b/_template.mdx']);
    }).not.toThrow();
  });
});
