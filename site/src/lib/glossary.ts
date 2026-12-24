/** The glossary's terms, and the plugin that links the first use of each on a page to its entry. */
import { defineMdastPlugin, mdxToMdast, type MdastNode, type MdastPluginEntry } from 'satteri';
import { BASE, docPathOf, rewriteLink } from './doc-links';

export interface Term {
  name: string;
  /** The id of the entry's heading. */
  slug: string;
  /** The entry's text before its first labelled line, as plain text. */
  definition: string;
}

/** The glossary's page. An entry's address adds `#` and its slug. */
export const GLOSSARY_ROUTE = 'glossary/terms/';

/** The address of an entry, but for its slug. */
const ENTRY = `${BASE}/${GLOSSARY_ROUTE}#`;

/**
 * Terms the site does not mark, because the documents use the word mostly in another sense, or on nearly every page.
 * "Provenance" is also the name of an emulator, and most simulators here are the ones for iOS.
 * Each must be a term of the glossary: the build fails when one is renamed there and not here.
 */
export const EVERYDAY_WORDS = [
  'accuracy',
  'core',
  'dump',
  'emulator',
  'finding',
  'host',
  'hub',
  'image',
  'item',
  'lead',
  'option',
  'prose',
  'provenance',
  'reader',
  'simulator',
  'spike',
  'tier',
  'writer',
];

export function childrenOf(node: MdastNode): readonly MdastNode[] {
  return 'children' in node ? node.children : [];
}

const BLOCKS = new Set(['paragraph', 'list', 'listItem']);

/** The words of a node, without their formatting. */
export function textOf(node: MdastNode): string {
  if ('value' in node) {
    return node.value;
  }
  // Inline parts carry their own spaces; blocks do not.
  return childrenOf(node)
    .map((child) => (BLOCKS.has(child.type) ? `${textOf(child)} ` : textOf(child)))
    .join('');
}

/** True for a block that begins with a label, such as "- **See also:** ...". */
function isLabelled(node: MdastNode): boolean {
  const first = childrenOf(node)[0];
  return first !== undefined && (first.type === 'strong' ? textOf(first).endsWith(':') : isLabelled(first));
}

/** The id the site gives a heading with this text. The tests of the built pages compare the two. */
function slugOf(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** The entries of the glossary, which are its level-three headings, in their order. */
export function parseGlossary(source: string): Term[] {
  // The page sets typographic quotes, so the card does too.
  const nodes = mdxToMdast(source, { features: { smartPunctuation: true } }).children;
  return nodes.flatMap((node, at) => {
    if (node.type !== 'heading' || node.depth !== 3) {
      return [];
    }
    const name = textOf(node);
    const rest = nodes.slice(at + 1);
    const end = rest.findIndex((next) => next.type === 'heading' || isLabelled(next));
    const definition = (end === -1 ? rest : rest.slice(0, end)).map(textOf).join(' ').replace(/\s+/g, ' ').trim();
    if (definition === '') {
      throw new Error(`The glossary's entry "${name}" has no definition before its first labelled line`);
    }
    return [{ name, slug: slugOf(name), definition }];
  });
}

/** The terms the site marks: all but the everyday words. */
export function markedTerms(terms: Term[]): Term[] {
  const names = new Set(terms.map((term) => term.name));
  for (const word of EVERYDAY_WORDS) {
    if (!names.has(word)) {
      throw new Error(`EVERYDAY_WORDS has "${word}", which is not a term of the glossary; rename or remove it there`);
    }
  }
  return terms.filter((term) => !EVERYDAY_WORDS.includes(term.name));
}

/**
 * Matches any of the terms as whole words, in either case, with or without a plural "s"; group 1 is the name.
 * A hyphen joins a word to another: a CD-ROM is no ROM, and "cycle-accurate" is not a cycle.
 */
function patternFor(terms: Term[]): RegExp {
  const names = terms
    .map((term) => term.name)
    // The first alternative that matches wins, so longer names come first.
    .sort((a, b) => b.length - a.length)
    // A line may break inside a name.
    .map((name) => name.split(' ').map(RegExp.escape).join('\\s+'));
  return new RegExp(`(?<![\\p{L}\\p{N}_-])(${names.join('|')})s?(?![\\p{L}\\p{N}_-])`, 'giu');
}

/**
 * An entry of `mdastPlugins` that links the first use of each term to the glossary, with the class `term`.
 * Headings, links, and code are left alone, and so are the pages of the glossary itself.
 * An author's link to an entry is a use too: when it comes first, the term is not linked again.
 */
export function termMarks(terms: Term[]): MdastPluginEntry {
  const slugs = new Map(terms.map((term) => [term.name.toLowerCase(), term.slug]));
  const pattern = patternFor(terms);
  // The engine calls this once for each document, so each has its own `seen`.
  return ({ fileURL }) => {
    const docPath = docPathOf(fileURL);
    if (docPath.startsWith('glossary/')) {
      return undefined;
    }
    const seen = new Set<string>();
    const see = (url: string): void => {
      // An address that `docLinks` has rewritten stays as it is.
      const address = rewriteLink(url, docPath, BASE);
      if (address.startsWith(ENTRY)) {
        seen.add(address.slice(ENTRY.length));
      }
    };
    // The addresses of links written as `[text][label]`, which stand at the end of a document.
    const definitions = new Map<string, string>();
    return defineMdastPlugin({
      name: 'term-marks',
      before(root) {
        for (const node of root.children) {
          if (node.type === 'definition') {
            definitions.set(node.identifier, node.url);
          }
        }
      },
      link(node) {
        see(node.url);
      },
      linkReference(node) {
        see(definitions.get(node.identifier) ?? '');
      },
      text(node, ctx) {
        for (let up = ctx.parent(node) as MdastNode | undefined; up !== undefined; up = ctx.parent(up)) {
          if (up.type === 'heading' || up.type === 'link' || up.type === 'linkReference') {
            return;
          }
        }
        const parts: MdastNode[] = [];
        let from = 0;
        for (const match of node.value.matchAll(pattern)) {
          const slug = slugs.get((match[1] ?? '').toLowerCase().replace(/\s+/g, ' '));
          if (slug === undefined || seen.has(slug)) {
            continue;
          }
          seen.add(slug);
          parts.push(
            { type: 'text', value: node.value.slice(from, match.index) },
            {
              type: 'link',
              url: `${ENTRY}${slug}`,
              children: [{ type: 'text', value: match[0] }],
              data: { hProperties: { className: ['term'] } },
            },
          );
          from = match.index + match[0].length;
        }
        if (parts.length > 0) {
          ctx.replaceNode(node, [...parts, { type: 'text', value: node.value.slice(from) }]);
        }
      },
    });
  };
}
