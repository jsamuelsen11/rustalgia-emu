/**
 * The icons that the site carries for its diagrams. The whole pack is about 250 kB, and astro-mermaid writes the icons
 * into a script that every page loads, so only those that a document's diagram names are kept.
 */
import type { IconifyJSON } from '@iconify-json/pixelarticons';

/**
 * A block of a diagram, with backticks or tildes, which may be in a list or a quotation. It ends at a fence as long as
 * its first, or with the document.
 */
const DIAGRAM =
  /^[ \t>]*(?:(?:[-*+]|\d+[.)])[ \t]+)?(`{3,}|~{3,})[ \t]*mermaid(?:[ \t].*)?\n[\s\S]*?(?:^[ \t>]*\1|$(?![\s\S]))/gm;

/** The part of a pack that the diagrams of these documents use. An icon that the pack does not have is an error. */
export function usedIcons(documents: string[], pack: IconifyJSON): IconifyJSON {
  const icons: IconifyJSON['icons'] = {};
  for (const document of documents) {
    for (const [diagram] of document.matchAll(DIAGRAM)) {
      for (const [name, id = ''] of diagram.matchAll(new RegExp(`\\b${pack.prefix}:([\\w-]+)`, 'g'))) {
        const icon = pack.icons[id];
        if (icon === undefined) {
          throw new Error(`A diagram names the icon ${name}, which the pack does not have.`);
        }
        icons[id] = icon;
      }
    }
  }
  return { ...pack, icons, aliases: {} };
}
