/**
 * Keeps the words of a diagram readable. Mermaid shrinks a drawing until it fits its box, whatever that does to its
 * words. This gives each drawing the least width at which its smallest words are still `READABLE` pixels high; below
 * that width the box scrolls sideways, as a wide table does. base.css applies the width, on a screen only.
 */

/** In CSS pixels. Mermaid draws its words at 16; four fifths of that still reads easily, and saves some scrolling. */
const READABLE = 13;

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

function setLeastWidth(panel: Element): void {
  const svg = panel.querySelector<SVGSVGElement>(':scope > svg');
  const words = svg ? smallestWords(svg) : undefined;
  if (svg && words !== undefined) {
    // Never more than its own width: a drawing with small words is not enlarged.
    const scale = Math.min(1, READABLE / words);
    svg.style.setProperty('--least-width', `${String(svg.viewBox.baseVal.width * scale)}px`);
  }
}

for (const panel of document.querySelectorAll('.prose pre.mermaid')) {
  // A change of mode draws every diagram again, as a new element.
  new MutationObserver(() => {
    setLeastWidth(panel);
  }).observe(panel, { childList: true });
  setLeastWidth(panel);
}
