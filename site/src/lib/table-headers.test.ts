import { markdownToHtml } from 'satteri';
import { describe, expect, it } from 'vitest';
import { tableHeaders } from './table-headers';

describe('tableHeaders', () => {
  it('scopes a header cell to its column, and makes an empty one a plain cell', () => {
    const table = '| | Size |\n|---|---|\n| Slot | 4 |\n';
    const { html } = markdownToHtml(table, { features: { gfm: true }, hastPlugins: [tableHeaders] });
    expect(html.replace(/>\s+/g, '>')).toContain('<thead><tr><td></td><th scope="col">Size</th></tr></thead>');
  });
});
