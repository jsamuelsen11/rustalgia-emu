/**
 * Folds the `<details data-fold>` panels on a narrow screen and opens them on a wide one.
 * The server renders them open, so without scripts every panel shows in full.
 */
const NARROW = window.matchMedia('(max-width: 60rem)');

function apply(): void {
  for (const panel of document.querySelectorAll<HTMLDetailsElement>('details[data-fold]')) {
    panel.open = !NARROW.matches;
  }
}

apply();
NARROW.addEventListener('change', apply);
