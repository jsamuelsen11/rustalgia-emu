/**
 * Keeps the words of a diagram readable. Mermaid shrinks a drawing until it fits its box, whatever that does to its
 * words. This tells base.css two widths of each drawing: the one at which its smallest words are 13 CSS pixels high,
 * and the one at which they are 11. base.css chooses from them when a diagram scrolls sideways in its box, as a wide
 * table does.
 */
const WORD_SIZES = [13, 11];

/** The size of the smallest words in a drawing, before it is scaled, or undefined for a drawing without words. */
function smallestWords(svg: SVGSVGElement): number | undefined {
  const sizes: number[] = [];
  const texts = document.createTreeWalker(svg, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const parent = texts.currentNode.parentElement;
    if (parent && texts.currentNode.nodeValue?.trim() && !parent.closest('style, title, desc')) {
      sizes.push(parseFloat(getComputedStyle(parent).fontSize));
    }
  }
  return sizes.length === 0 ? undefined : Math.min(...sizes);
}

function setWidths(panel: Element): void {
  const svg = panel.querySelector<SVGSVGElement>(':scope > svg');
  // Some browsers give null for a drawing without a `viewBox`, whatever the type says; such a drawing is left alone.
  const width = (svg?.viewBox.baseVal as DOMRect | null | undefined)?.width;
  const words = svg ? smallestWords(svg) : undefined;
  if (svg && width && words) {
    for (const size of WORD_SIZES) {
      // Never more than its own width: a drawing with small words is not enlarged.
      svg.style.setProperty(`--width-at-${String(size)}`, `${String(width * Math.min(1, size / words))}px`);
    }
  }
}

for (const panel of document.querySelectorAll('.prose pre.mermaid')) {
  // A change of mode draws every diagram again, as a new element.
  new MutationObserver(() => {
    setWidths(panel);
  }).observe(panel, { childList: true });
  setWidths(panel);
}
