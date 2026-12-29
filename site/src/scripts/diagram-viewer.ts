/**
 * Gives each drawn diagram an "Expand" button, which opens a copy of the drawing in a dialog that covers the window,
 * where it can be panned and zoomed. The package that does that is loaded on the first press, not with the page.
 */
import type { PanzoomObject } from '@panzoom/panzoom';

/** The largest scale, as a multiple of the drawing's own size. */
const MAX_SCALE = 8;
/** The room left around a fitted drawing, and how far an arrow key moves it, in CSS pixels. */
const ROOM = 16;
const STEP = 50;
const ARROWS: Record<string, [number, number]> = {
  // An arrow moves the view, as in a box that scrolls, so the drawing moves the other way.
  ArrowLeft: [STEP, 0],
  ArrowRight: [-STEP, 0],
  ArrowUp: [0, STEP],
  ArrowDown: [0, -STEP],
};
/** How words are set where a diagram was drawn; its boxes were measured for that. */
const TEXT_STYLES = [
  'font-family',
  'font-size',
  'font-weight',
  'letter-spacing',
  'line-height',
  'overflow-wrap',
  'text-align',
  'white-space',
  'word-spacing',
];

interface Viewer {
  dialog: HTMLDialogElement;
  stage: HTMLElement;
}

/** What the open dialog shows. */
interface Shown {
  panel: Element;
  source: SVGSVGElement;
  zoom: PanzoomObject;
  resizes: ResizeObserver;
  fit: () => void;
  actualSize: () => void;
}

let viewer: Viewer | undefined;
let shown: Shown | undefined;

/** Read at each move, as the reader may change it. A move without it has no transition. */
const animate = (): boolean => !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The drawing's own size. Some browsers give null for a drawing without a `viewBox`, whatever the type says. */
function sizeOf(svg: SVGSVGElement): DOMRect | undefined {
  const box = svg.viewBox.baseVal as DOMRect | null | undefined;
  return box?.width && box.height ? box : undefined;
}

/**
 * A copy of a drawing. A drawing's styles, arrowheads, and labels go by `id`, so each `id` in the copy gets a prefix,
 * and so does every reference to it. A prefix, because some styles match the end of an `id`.
 */
function copyOf(source: SVGSVGElement): SVGSVGElement {
  const copy = source.cloneNode(true) as SVGSVGElement;
  const parts = [copy, ...copy.querySelectorAll('*')];
  const ids = new Set(parts.map((part) => part.id).filter(Boolean));
  const escaped = [...ids].map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  // Each `#id` that is not the start of a longer name.
  const references = new RegExp(`#(${escaped.join('|')})(?![\\w-])`, 'g');
  const renamed = (text: string): string => text.replace(references, '#view-$1');
  for (const part of parts) {
    for (const { name, value } of [...part.attributes]) {
      if (name === 'id') {
        part.id = `view-${value}`;
      } else if (name === 'aria-labelledby' || name === 'aria-describedby') {
        const names = value.split(' ').map((id) => (ids.has(id) ? `view-${id}` : id));
        part.setAttribute(name, names.join(' '));
      } else if (value.includes('#')) {
        part.setAttribute(name, renamed(value));
      }
    }
    if (part.localName === 'style') {
      part.textContent = renamed(part.textContent);
    }
  }
  const styles = getComputedStyle(source);
  for (const property of TEXT_STYLES) {
    copy.style.setProperty(property, styles.getPropertyValue(property));
  }
  return copy;
}

function close(): void {
  viewer?.dialog.close();
}

/** Ends what `open` began, however the dialog was closed, and gives the diagram's button the focus. */
function closed(): void {
  if (!shown || !viewer) {
    return;
  }
  const { panel, zoom, resizes } = shown;
  shown = undefined;
  resizes.disconnect();
  zoom.destroy();
  viewer.stage.replaceChildren();
  panel.querySelector<HTMLButtonElement>('[data-diagram-expand]')?.focus({ preventScroll: true });
}

function zoomByKey(event: KeyboardEvent): void {
  // With one of these held the key is the browser's, such as for the size of the whole page.
  if (!shown || event.ctrlKey || event.metaKey || event.altKey) {
    return;
  }
  const { zoom, fit } = shown;
  const arrow = ARROWS[event.key];
  if (event.key === '+' || event.key === '=') {
    zoom.zoomIn({ animate: animate() });
  } else if (event.key === '-') {
    zoom.zoomOut({ animate: animate() });
  } else if (event.key === '0') {
    fit();
  } else if (arrow) {
    // A move is counted before the scale is applied to it.
    const scale = zoom.getScale();
    zoom.pan(arrow[0] / scale, arrow[1] / scale, { relative: true, animate: animate() });
  } else {
    return;
  }
  event.preventDefault();
}

/** The dialog of the page, made when the first diagram is opened. */
function makeViewer(): Viewer {
  const dialog = document.createElement('dialog');
  dialog.dataset['diagramViewer'] = '';
  dialog.dataset['pagefindIgnore'] = '';
  dialog.setAttribute('aria-label', 'Diagram viewer');
  const bar = document.createElement('div');
  bar.className = 'viewer-bar';
  const stage = document.createElement('div');
  stage.className = 'viewer-stage';
  const actions: [string, () => void][] = [
    ['Zoom in', () => shown?.zoom.zoomIn({ animate: animate() })],
    ['Zoom out', () => shown?.zoom.zoomOut({ animate: animate() })],
    ['Fit', () => shown?.fit()],
    ['Actual size', () => shown?.actualSize()],
    ['Close', close],
  ];
  for (const [name, action] of actions) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button';
    button.textContent = name;
    button.addEventListener('click', action);
    bar.append(button);
  }
  dialog.append(bar, stage);
  dialog.addEventListener('close', closed);
  dialog.addEventListener('keydown', zoomByKey);
  // On the whole dialog, so that a wheel over the toolbar does not scroll the page behind it.
  dialog.addEventListener('wheel', (event) => shown?.zoom.zoomWithWheel(event), { passive: false });
  document.body.append(dialog);
  return { dialog, stage };
}

async function open(panel: Element): Promise<void> {
  const { default: Panzoom } = await import('@panzoom/panzoom');
  // Read after the load: the diagram may have been drawn again, and a second press may have opened it.
  const source = panel.querySelector<SVGSVGElement>(':scope > svg');
  const size = source && sizeOf(source);
  if (!source || !size || shown) {
    return;
  }
  viewer ??= makeViewer();
  const { dialog, stage } = viewer;
  const copy = copyOf(source);
  const { width, height } = size;
  copy.style.width = `${String(width)}px`;
  copy.style.height = `${String(height)}px`;
  copy.style.maxWidth = 'none';
  stage.replaceChildren(copy);
  dialog.showModal();

  let room = '';
  let fitted = 1;
  /** Puts the drawing's middle on the stage's, where the package measures from, and finds the scale that fits. */
  const place = (): void => {
    const { clientWidth, clientHeight } = stage;
    room = `${String(clientWidth)} ${String(clientHeight)}`;
    copy.style.marginLeft = `${String((clientWidth - width) / 2)}px`;
    copy.style.marginTop = `${String((clientHeight - height) / 2)}px`;
    fitted = Math.min((clientWidth - 2 * ROOM) / width, (clientHeight - 2 * ROOM) / height, MAX_SCALE);
  };
  place();
  // `canvas` lets a drag start anywhere on the stage, not only on the drawing.
  const zoom = Panzoom(copy, { canvas: true, maxScale: MAX_SCALE, minScale: fitted, startScale: fitted });
  /** The fitted size is the smallest, so zooming out stops there. */
  const fit = (): void => {
    zoom.setOptions({ minScale: fitted });
    zoom.reset({ animate: animate(), startScale: fitted });
  };
  /** A small drawing is fitted by enlarging it, so its own size is then below the fitted one. */
  const actualSize = (): void => {
    zoom.setOptions({ minScale: Math.min(fitted, 1) });
    zoom.reset({ animate: animate(), startScale: 1 });
  };
  // A window that changes, as when a phone is turned, fits the drawing again.
  const resizes = new ResizeObserver(() => {
    if (room !== `${String(stage.clientWidth)} ${String(stage.clientHeight)}`) {
      place();
      fit();
    }
  });
  resizes.observe(stage);
  shown = { panel, source, zoom, resizes, fit, actualSize };
}

/** The button, in a row of its own above the drawing, so that it covers none of it. */
function expandRow(panel: Element): HTMLElement {
  const row = document.createElement('div');
  row.className = 'diagram-actions';
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'button';
  button.dataset['diagramExpand'] = '';
  button.innerHTML =
    '<span class="icon" aria-hidden="true"></span>' +
    '<span class="label">Expand<span class="visually-hidden"> diagram</span></span>';
  button.addEventListener('click', () => void open(panel));
  row.append(button);
  return row;
}

function addButton(panel: Element): void {
  const svg = panel.querySelector<SVGSVGElement>(':scope > svg');
  // Adding the row changes the panel's children again; the second time there is nothing left to do.
  if (svg && sizeOf(svg) && !panel.querySelector(':scope > .diagram-actions')) {
    panel.prepend(expandRow(panel));
  }
  // A change of mode or of typeface draws the diagram again, and what is shown is then out of date.
  if (shown?.panel === panel && shown.source !== svg) {
    close();
  }
}

for (const panel of document.querySelectorAll('.prose pre.mermaid')) {
  // A change of mode draws every diagram again, and the drawing replaces all that the panel holds.
  new MutationObserver(() => {
    addButton(panel);
  }).observe(panel, { childList: true });
  addButton(panel);
}
