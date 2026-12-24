// html-validate settings for the built site (site/dist), read by `mise run site:html`.
// The file is .mjs, not .json, so each change from the recommended rules can carry its reason.
// A rule is changed only for markup that a tool generates or for document content, never for our own components.
export default {
  extends: ['html-validate:recommended'],
  rules: {
    // Astro's code highlighter (Shiki) writes the colours of every highlighted token as a style attribute on
    // <pre> and on each <span> (for example style="color:#79B8FF;font-weight:bold"). The rule cannot be limited
    // to those elements. Our own components use inline styles only for custom properties, which the rule allows.
    'no-inline-style': 'off',

    // Astro's heading slugger turns "1. App Store build" into the id "1-app-store-build...", which starts with a
    // digit. HTML 5 allows it; the strict HTML 4 rule does not. Relaxed mode keeps every other id check.
    'valid-id': ['error', { relaxed: true }],

    // The title of a page is the document's own title plus the site name. Many ADR and research titles are one
    // sentence (the longest page title is 101 characters), and documents are not edited for the site.
    'long-title': ['error', { maxlength: 110 }],
  },
};
