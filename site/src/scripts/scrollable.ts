/**
 * Lets a keyboard reach a table or a diagram that is wider than its box, so the arrow keys can scroll it.
 * One that fits takes no focus, so Tab does not stop where there is nothing to do.
 * An index table is left out: its own box scrolls, and the links in it take the focus.
 * A table keeps its own role: `role="region"` on it would hide its rows and columns from a screen reader.
 */
const KINDS = [
  { selector: '.prose table:not([data-index] table)', name: 'Table', role: undefined },
  { selector: '.prose pre.mermaid', name: 'Diagram', role: 'region' },
];

/** The text of the last heading before the panel. */
function headingBefore(panel: Element): string | undefined {
  return [...document.querySelectorAll('.prose :is(h1, h2, h3, h4, h5, h6)')]
    .findLast((heading) => heading.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING)
    ?.textContent.trim();
}

function watch(panel: HTMLElement, label: string, role: string | undefined): void {
  const update = (): void => {
    if (panel.scrollWidth > panel.clientWidth) {
      panel.tabIndex = 0;
      panel.setAttribute('aria-label', label);
      if (role !== undefined) {
        panel.setAttribute('role', role);
      }
    } else {
      panel.removeAttribute('tabindex');
      panel.removeAttribute('aria-label');
      if (role !== undefined) {
        panel.removeAttribute('role');
      }
    }
  };
  // The box changes with the screen; what is in it changes when a diagram is drawn, and drawn again for a new mode.
  const sizes = new ResizeObserver(update);
  const observeAll = (): void => {
    sizes.disconnect();
    for (const element of [panel, ...panel.children]) {
      sizes.observe(element);
    }
  };
  new MutationObserver(observeAll).observe(panel, { childList: true });
  observeAll();
}

for (const { selector, name, role } of KINDS) {
  for (const [position, panel] of document.querySelectorAll<HTMLElement>(selector).entries()) {
    // The number keeps labels apart when one heading has two.
    const label = [`${name} ${String(position + 1)}`, headingBefore(panel)].filter(Boolean).join(': ');
    watch(panel, label, role);
  }
}
