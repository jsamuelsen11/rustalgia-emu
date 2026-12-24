// Astro defines JSX.Element as `any`, which makes every template expression that returns markup an unsafe return
// for type-aware lint. This is the fix eslint-plugin-astro documents: give the element type a real definition.
import 'astro/astro-jsx';

declare global {
  namespace JSX {
    type Element = HTMLElement;
  }
}
