import { markdownToHtml } from 'satteri';
import { describe, expect, it } from 'vitest';
import { taskLabels } from './task-labels';

describe('taskLabels', () => {
  it('names each checkbox of a task list by its state', () => {
    const { html } = markdownToHtml('- [x] one\n- [ ] two\n', { features: { gfm: true }, hastPlugins: [taskLabels] });
    const boxes = html.match(/<input[^>]*>/g) ?? [];
    expect(boxes).toHaveLength(2);
    expect(boxes[0]).toContain('aria-label="Done"');
    expect(boxes[1]).toContain('aria-label="Not done"');
  });
});
