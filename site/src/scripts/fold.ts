/**
 * Folds the side panels, `<details data-panel>`, on a narrow screen, and on a wide one keeps the reader's choice for
 * each. Base.astro and SidePanel.astro set the first state while the page is read; this follows what happens later.
 * The server renders the panels open, so without scripts each shows in full.
 */
const NARROW = window.matchMedia('(max-width: 60rem)');
/** `data-sidebar` and `data-outline` on it are the choices, and base.css sets the columns by them. */
const choices = document.documentElement.dataset;
const panels = [...document.querySelectorAll<HTMLDetailsElement>('details[data-panel]')].map((panel) => ({
  panel,
  name: panel.dataset['panel'] ?? '',
}));

function apply(): void {
  for (const { panel, name } of panels) {
    panel.open = !NARROW.matches && choices[name] !== 'closed';
  }
}

NARROW.addEventListener('change', apply);

// This runs before the browser draws again, so the columns change together with the panel.
const opened = new MutationObserver(() => {
  for (const { panel, name } of panels) {
    // On a narrow screen a panel opens for the moment only. A state equal to the choice was set by `apply`.
    if (NARROW.matches || panel.open === (choices[name] !== 'closed')) {
      continue;
    }
    const choice = panel.open ? 'open' : 'closed';
    choices[name] = choice;
    try {
      localStorage.setItem(name, choice);
    } catch {
      // Storage can be blocked; the choice then lasts for this page only.
    }
  }
});
for (const { panel } of panels) {
  opened.observe(panel, { attributeFilter: ['open'] });
}

// A page the browser kept whole, for the Back button, still has the choices of when it was left.
window.addEventListener('pageshow', (event) => {
  if (!event.persisted) {
    return;
  }
  try {
    for (const { name } of panels) {
      choices[name] = localStorage.getItem(name) === 'closed' ? 'closed' : 'open';
    }
  } catch {
    // Storage can be blocked; the choices then stay as they are.
  }
  apply();
});
