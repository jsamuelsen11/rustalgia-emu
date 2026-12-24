// html-validate settings for the built site (site/dist), read by `mise run site:html`.
// The file is .mjs, not .json, so each change from the recommended rules can carry its reason.
// A rule is changed only for markup that a tool generates or for document content. Our own components are not
// exempt in principle, but a rule's options apply to every element, so a review must catch an inline style there.
export default {
  extends: ['html-validate:recommended'],
  rules: {
    // Astro's code highlighter (Shiki) writes each token's colours as a style attribute on <pre> and on every <span>,
    // for example style="color:#79B8FF;font-weight:bold" and style="background-color:#24292e;overflow-x: auto;".
    // Only the properties found in the built site are allowed (checked 2026-12-24 over every page); any other inline
    // style still fails. The list could shrink if Shiki's CSS-variable output (its `css-variables` theme) is used.
    // Custom properties stay allowed (the rule's default), which our StatusBadge uses.
    // astro-mermaid draws diagrams in the browser, so its styles are not in the built pages.
    'no-inline-style': [
      'error',
      { allowedProperties: ['color', 'background-color', 'overflow-x', 'font-weight', 'text-decoration'] },
    ],

    // Astro's heading slugger turns "1. App Store build" into the id "1-app-store-build...", which starts with a
    // digit. HTML 5 allows it; the strict HTML 4 rule does not. Relaxed mode checks only that every id is
    // non-empty and has no whitespace, so it applies to all ids, not just these.
    'valid-id': ['error', { relaxed: true }],

    // The owner's decision of 2026-12-24: keep this limit. A page title is the document's own title plus the site
    // name, and titles are document content (the longest is 101 characters), so the site does not shorten them.
    // Search results may truncate a long title.
    'long-title': ['error', { maxlength: 110 }],
  },
};
