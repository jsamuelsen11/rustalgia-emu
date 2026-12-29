import { describe, expect, it } from 'vitest';
import { usedIcons } from './diagram-icons';

const pack = {
  prefix: 'pack',
  width: 24,
  height: 24,
  icons: { file: { body: '<path/>' }, 'file-text': { body: '<g/>' }, spare: { body: '<g/>' } },
  aliases: { filed: { parent: 'file' } },
};
const diagram = (line: string): string => `Words.\n\n\`\`\`mermaid\nflowchart LR\n  ${line}\n\`\`\`\n`;

describe('usedIcons', () => {
  it('keeps the icons that the diagrams name, and the size of the pack', () => {
    const documents = [
      diagram('A@{ icon: "pack:file", label: "A" }'),
      diagram('B@{ icon: "pack:file-text" }') + diagram('C@{ icon: "pack:file" }'),
    ];
    expect(usedIcons(documents, pack)).toEqual({
      prefix: 'pack',
      width: 24,
      height: 24,
      icons: { file: { body: '<path/>' }, 'file-text': { body: '<g/>' } },
      aliases: {},
    });
  });

  it.each([
    ['tildes', '~~~mermaid', '~~~'],
    ['words after the language', '```mermaid title="Files"', '```'],
    ['a space before the language', '``` mermaid', '```'],
    ['a longer fence', '````mermaid', '````'],
    ['a quotation', '> ```mermaid', '> ```'],
    ['a list', '- ```mermaid', '  ```'],
    ['no end', '```mermaid', ''],
  ])('reads a block with %s', (_, start, end) => {
    const block = (id: string): string => `Words.\n\n${start}\nflowchart LR\n  A@{ icon: "pack:${id}" }\n${end}\n`;
    expect(Object.keys(usedIcons([block('file')], pack).icons)).toEqual(['file']);
    expect(() => usedIcons([block('absent')], pack)).toThrow('pack:absent');
  });

  it('reads on after a block, and takes no other language for a diagram', () => {
    const other = '~~~mermaid-like\npack:spare\n~~~\n';
    const documents = [`${other}${diagram('A@{ icon: "pack:file" }')}\n\`pack:spare\`\n`];
    expect(Object.keys(usedIcons(documents, pack).icons)).toEqual(['file']);
  });

  it('leaves out what stands outside a diagram', () => {
    expect(usedIcons(['Write `pack:spare`.\n\n```text\npack:spare\n```\n'], pack).icons).toEqual({});
  });

  it('stops at an icon that the pack does not have, and names it', () => {
    expect(() => usedIcons([diagram('A@{ icon: "pack:absent" }')], pack)).toThrow('pack:absent');
  });
});
