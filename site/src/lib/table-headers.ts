/** Says what each header cell of a table heads. Markdown has header cells only above columns. */
import { defineHastPlugin } from 'satteri';

/** Gives each header cell its scope. An empty one, the corner above the row names, becomes a plain cell. */
export const tableHeaders = defineHastPlugin({
  name: 'table-headers',
  element: {
    filter: ['th'],
    visit(node, ctx) {
      if (node.children.length === 0) {
        return { ...node, tagName: 'td' };
      }
      ctx.setProperty(node, 'scope', 'col');
      return undefined;
    },
  },
});
