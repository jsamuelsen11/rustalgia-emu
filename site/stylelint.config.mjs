// Stylelint 16 and later ship no formatting rules, so Prettier is the only owner of CSS layout.
/** @type {import("stylelint").Config} */
export default {
  extends: ['stylelint-config-standard', 'stylelint-config-html/astro'],
  overrides: [
    {
      // Colours are named in src/styles/tokens.css alone, so that each has a value for both modes.
      files: ['**/*.astro', '**/base.css'],
      rules: {
        'color-named': 'never',
        'color-no-hex': true,
        'function-disallowed-list': [
          ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'light-dark'],
          { message: 'Name the colour in src/styles/tokens.css (function-disallowed-list)' },
        ],
      },
    },
  ],
};
