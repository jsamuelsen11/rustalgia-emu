import { readFileSync } from 'node:fs';
import { load } from 'cheerio';
import { markdownToHtml, type MarkdownToHtmlResult } from 'satteri';
import { describe, expect, it } from 'vitest';
import { docLinks } from './doc-links';
import { DOCS_URL } from './docs-source';
import { EVERYDAY_WORDS, markedTerms, parseGlossary, termMarks, type Term } from './glossary';

const GLOSSARY = `# Glossary

## Scope

Words the sample uses.

## Terms

### BIOS

Code built into a console,
such as the one in \`GBATEK\`; code that only starts it is [firmware](#firmware).

- **Elsewhere:** something else.

### cycle

One period of a named clock.

### cycle accuracy

A property of one component.

It names the clock.

- **Basis:** a note.

### firmware

Code that a maker stores:

- in a chip
- on a disc

**Basis:** a note.

### save state

A snapshot of the *whole* system.
`;

const TERMS = parseGlossary(GLOSSARY);

/** Compiles a document that lies at `docs/<docPath>`, and gives its marked links and all its links. */
function compile(source: string, marks = termMarks(TERMS), docPath = 'adr/0001-x.mdx') {
  const { html } = markdownToHtml(source, {
    features: { gfm: true, smartPunctuation: true },
    fileURL: new URL(docPath, DOCS_URL),
    mdastPlugins: [marks],
    // The plugin has no async visitor, which the type of an entry does not say.
  }) as MarkdownToHtmlResult;
  const $ = load(html);
  return {
    text: $('body').text().trim(),
    links: $('a').length,
    marked: $('a.term')
      .map((_, link) => `${$(link).text()} -> ${$(link).attr('href') ?? ''}`)
      .get(),
  };
}

const to = (slug: string): string => `/rustalgia-emu/glossary/terms/#${slug}`;

describe('parseGlossary', () => {
  it('gives each entry its name, its slug, and its text before the first labelled line, as plain text', () => {
    expect(TERMS).toEqual([
      {
        name: 'BIOS',
        slug: 'bios',
        definition: 'Code built into a console, such as the one in GBATEK; code that only starts it is firmware.',
      },
      { name: 'cycle', slug: 'cycle', definition: 'One period of a named clock.' },
      {
        name: 'cycle accuracy',
        slug: 'cycle-accuracy',
        definition: 'A property of one component. It names the clock.',
      },
      { name: 'firmware', slug: 'firmware', definition: 'Code that a maker stores: in a chip on a disc' },
      { name: 'save state', slug: 'save-state', definition: 'A snapshot of the whole system.' },
    ]);
  });

  it('refuses an entry with no definition, naming it', () => {
    expect(() => parseGlossary('### tier\n\n- **Basis:** a note.\n')).toThrow(/"tier"/);
  });
});

describe('markedTerms', () => {
  const everyday = EVERYDAY_WORDS.map((name): Term => ({ name, slug: name, definition: 'x' }));

  it('leaves out the everyday words', () => {
    expect(markedTerms([...TERMS, ...everyday])).toEqual(TERMS);
  });

  it('throws when an everyday word is not in the glossary, naming the word', () => {
    expect(() => markedTerms([...TERMS, ...everyday.slice(1)])).toThrow(`"${EVERYDAY_WORDS[0] ?? ''}"`);
  });

  it('accepts the glossary of the site', () => {
    const terms = parseGlossary(readFileSync(new URL('glossary/terms.mdx', DOCS_URL), 'utf8'));
    expect(markedTerms(terms).length).toBe(terms.length - EVERYDAY_WORDS.length);
  });
});

describe('termMarks', () => {
  it('links only the first use of a term, and changes no word', () => {
    const { marked, text } = compile('A save state, then a save state.');
    expect(marked).toEqual([`save state -> ${to('save-state')}`]);
    expect(text).toBe('A save state, then a save state.');
  });

  it('finds the first use across paragraphs, lists, and tables', () => {
    expect(compile('- A **save state**.\n\n| A |\n|---|\n| save state, BIOS |\n\nThe BIOS.').marked).toEqual([
      `save state -> ${to('save-state')}`,
      `BIOS -> ${to('bios')}`,
    ]);
  });

  it('ignores case, a plural "s", and a line break inside a term', () => {
    expect(compile('Save states are kept.').marked).toEqual([`Save states -> ${to('save-state')}`]);
    expect(compile('It is a save\nstate.').marked).toEqual([`save\nstate -> ${to('save-state')}`]);
  });

  it('takes the longest name, also where that name is marked already', () => {
    expect(compile('A cycle accuracy claim.').marked).toEqual([`cycle accuracy -> ${to('cycle-accuracy')}`]);
    expect(compile('Cycle accuracy, and cycle accuracy.').marked).toHaveLength(1);
  });

  it('marks nothing in a heading, a link, or code', () => {
    for (const source of [
      '## Firmware',
      '## The *firmware*',
      '[firmware](x.mdx)',
      '[the **firmware**](x.mdx)',
      '[firmware][x]\n\n[x]: y.mdx',
      '`firmware`',
      '```text\nfirmware\n```',
    ]) {
      expect(compile(source).marked, source).toEqual([]);
    }
    expect(compile('## Firmware\n\nThe firmware.').marked).toEqual([`firmware -> ${to('firmware')}`]);
  });

  it("takes an author's link to an entry as the first use, when it comes first", () => {
    const entry = '../glossary/terms.mdx#firmware';
    for (const [link, rest] of [
      [`[firmware](${entry})`, ''],
      ["[the maker's code][fw]", `\n\n[fw]: ${entry}`],
      [`[firmware](${to('firmware')})`, ''],
    ] as const) {
      expect(compile(`The ${link}, then firmware, then a BIOS.${rest}`).marked, link).toEqual([
        `BIOS -> ${to('bios')}`,
      ]);
      expect(compile(`Some firmware, then the ${link}.${rest}`).marked, link).toEqual([
        `firmware -> ${to('firmware')}`,
      ]);
    }
    expect(compile('See the [glossary](../glossary/terms.mdx), then firmware.').marked).toHaveLength(1);
    expect(compile('See [another page](x.mdx#firmware), then firmware.').marked).toHaveLength(1);
  });

  it("knows an author's link also after `docLinks` rewrote it", () => {
    const source = 'The [code][fw], then firmware.\n\n[fw]: ../glossary/terms.mdx#firmware';
    expect(compile(source, [docLinks, termMarks(TERMS)]).marked).toEqual([]);
  });

  it('marks whole words only', () => {
    expect(compile("the firmwares' bioses").marked).toEqual([`firmwares -> ${to('firmware')}`]);
    expect(compile('bicycle, cycled, cycle2, cycle_x').marked).toEqual([]);
    expect(compile('A C-BIOS, a cycle-accurate core, and the BIOS.').marked).toEqual([`BIOS -> ${to('bios')}`]);
  });

  it('starts again for each document', () => {
    const marks = termMarks(TERMS);
    expect(compile('A save state.', marks).marked).toHaveLength(1);
    expect(compile('A save state.', marks).marked).toHaveLength(1);
  });

  it('marks nothing on a page of the glossary', () => {
    expect(compile('A save state.', termMarks(TERMS), 'glossary/terms.mdx').marked).toEqual([]);
  });
});
