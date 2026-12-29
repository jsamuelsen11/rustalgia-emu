/**
 * Draws the diagrams again when the reader's typeface changes. Mermaid makes each box as large as its words are in
 * the typeface of the moment, so words that change typeface afterwards spill out of it. A chosen typeface may also
 * arrive after the page's first drawing, which is then made again.
 */
import { DEFAULTS } from '../lib/reader-settings';

const root = document.documentElement;
const diagrams = [...document.querySelectorAll('pre.mermaid')];

/** Resolves once no diagram is being drawn; a drawing that fails is marked as drawn too. */
const drawn = (): Promise<void> =>
  new Promise((resolve) => {
    const done = (): boolean => diagrams.every((diagram) => diagram.hasAttribute('data-processed'));
    if (done()) {
      resolve();
      return;
    }
    const observer = new MutationObserver(() => {
      if (done()) {
        observer.disconnect();
        resolve();
      }
    });
    for (const diagram of diagrams) {
      observer.observe(diagram, { attributeFilter: ['data-processed'] });
    }
  });

/**
 * The first family of the page's words. The one after it is a stand-in made from a typeface of the system, and where
 * the system lacks that, asking for both fails at once, before the file has come.
 */
const typeface = (): string => `1rem ${getComputedStyle(document.body).fontFamily.split(',')[0] ?? ''}`;
/**
 * What the diagrams say. A typeface comes as a file for each range of characters, so the files are asked for by these
 * words. The diagrams' tool keeps the source of a drawn diagram in `data-diagram`.
 */
const words = (): string =>
  diagrams.map((diagram) => diagram.getAttribute('data-diagram') ?? diagram.textContent).join('');

// One drawing at a time, so that two quick choices do not draw over each other.
let last = Promise.resolve();
const redraw = (): void => {
  last = last.then(async () => {
    await drawn();
    // A file that does not come leaves the stand-in typeface, which the drawing is then made for.
    await document.fonts.load(typeface(), words()).catch(() => []);
    // The diagrams' tool draws again when this attribute is written, also with the value it has.
    root.setAttribute('data-theme', root.dataset['theme'] ?? 'light');
  });
};

if (diagrams.length > 0) {
  new MutationObserver(([change]) => {
    if (change?.oldValue !== root.getAttribute('data-typeface')) {
      redraw();
    }
  }).observe(root, { attributeFilter: ['data-typeface'], attributeOldValue: true });
  // The page's own typeface is preloaded, and its pages are left to be drawn once.
  if (root.dataset['typeface'] !== DEFAULTS.typeface && !document.fonts.check(typeface(), words())) {
    redraw();
  }
}
