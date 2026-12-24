/** How far a roadmap is, from the checkboxes of its task lists. */
import { mdxToMdast, type MdastNode } from 'satteri';

function childrenOf(node: MdastNode | undefined): readonly MdastNode[] {
  return node !== undefined && 'children' in node ? node.children : [];
}

/** Counts the items with a checkbox. An item that starts struck through was dropped, and is left out. */
export function progressOf(source: string): { done: number; total: number } {
  let done = 0;
  let total = 0;
  const count = (nodes: readonly MdastNode[]): void => {
    for (const node of nodes) {
      if (node.type === 'listItem' && typeof node.checked === 'boolean') {
        const dropped = childrenOf(node.children[0])[0]?.type === 'delete';
        if (!dropped) {
          total += 1;
          done += node.checked ? 1 : 0;
        }
      }
      count(childrenOf(node));
    }
  };
  count(mdxToMdast(source).children);
  return { done, total };
}
