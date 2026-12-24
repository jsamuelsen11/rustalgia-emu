import { describe, expect, it } from 'vitest';
import { rewriteLink } from './doc-links';

const base = '/rustalgia-emu';
const from = 'adr/0009-x.md';

describe('rewriteLink', () => {
  it('points a link to another document at its page, keeping the anchor', () => {
    expect(rewriteLink('../research/topics/R4-01-y.md#recommendation', from, base)).toBe(
      '/rustalgia-emu/research/topics/r4-01-y/#recommendation',
    );
    expect(rewriteLink('0008-z.mdx', from, base)).toBe('/rustalgia-emu/adr/0008-z/');
  });

  it('spells an anchor as the heading ids are, without characters the slugger drops', () => {
    expect(rewriteLink('#nec-cd-rom²-and-pc-fx', from, base)).toBe('#nec-cd-rom-and-pc-fx');
    expect(rewriteLink('#nec-cd-rom%C2%B2-and-pc-fx', from, base)).toBe('#nec-cd-rom-and-pc-fx');
    expect(rewriteLink('0008-z.md#a-cd-rom²', from, base)).toBe('/rustalgia-emu/adr/0008-z/#a-cd-rom');
  });

  it('points a folder guide at its folder, and the root guide at /guide/', () => {
    expect(rewriteLink('README.md', from, base)).toBe('/rustalgia-emu/adr/');
    expect(rewriteLink('../README.md#status', from, base)).toBe('/rustalgia-emu/guide/#status');
  });

  it('leaves anchors and absolute addresses alone', () => {
    expect(rewriteLink('#context', from, base)).toBe('#context');
    expect(rewriteLink('https://example.org/a.md', from, base)).toBe('https://example.org/a.md');
  });

  it('sends templates and files outside docs/ to GitHub', () => {
    expect(rewriteLink('_template.md', from, base)).toMatch(
      /^https:\/\/github\.com\/.+\/blob\/main\/docs\/adr\/_template\.md$/,
    );
    expect(rewriteLink('../../.claude/hooks/source-guard.sh', from, base)).toMatch(
      /\/blob\/main\/\.claude\/hooks\/source-guard\.sh$/,
    );
  });

  it('leaves other files inside docs/ as given', () => {
    expect(rewriteLink('../assets/banner.webp', from, base)).toBe('../assets/banner.webp');
  });

  it('works the same from an MDX document', () => {
    const mdx = 'adr/0009-x.mdx';
    expect(rewriteLink('0008-z.mdx', mdx, base)).toBe('/rustalgia-emu/adr/0008-z/');
    expect(rewriteLink('index.mdx', mdx, base)).toBe('/rustalgia-emu/adr/');
    expect(rewriteLink('../index.mdx#status', mdx, base)).toBe('/rustalgia-emu/guide/#status');
  });
});
