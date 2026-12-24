/** The accessibility scan, for any test that has brought a page to the state it wants checked. */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

/** Waits until every Mermaid diagram on the page has become a drawing. One that fails to draw fails the test. */
export async function diagramsDrawn(page: Page): Promise<void> {
  await expect(page.locator('pre.mermaid:not(:has(> svg))'), 'diagrams not drawn').toHaveCount(0);
}

/** Fails, naming each rule and the elements that break it, unless axe finds no violation on the page as it stands. */
export async function expectAccessible(page: Page): Promise<void> {
  await diagramsDrawn(page);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const faults = violations.map(({ id, help, nodes }) => ({
    rule: id,
    help,
    elements: nodes.map((node) => `${node.target.join(' ')}: ${node.failureSummary ?? ''}`),
  }));
  expect(faults).toEqual([]);
}
