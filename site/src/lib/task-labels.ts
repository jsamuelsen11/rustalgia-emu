/** Names the checkboxes of task lists, whose text sits beside them and not in a label a screen reader can find. */
import { defineHastPlugin } from 'satteri';

/** Gives each task list checkbox the name "Done" or "Not done". */
export const taskLabels = defineHastPlugin({
  name: 'task-labels',
  element: {
    filter: ['input'],
    visit(node, ctx) {
      if (node.properties['type'] === 'checkbox') {
        ctx.setProperty(node, 'ariaLabel', node.properties['checked'] === true ? 'Done' : 'Not done');
      }
    },
  },
});
