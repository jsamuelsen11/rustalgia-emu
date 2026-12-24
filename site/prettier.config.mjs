// Prettier owns Astro, TypeScript, JavaScript and CSS. dprint owns JSON, YAML and TOML,
// and rumdl owns Markdown and MDX; .prettierignore keeps Prettier off those files.
/** @type {import("prettier").Config} */
export default {
  printWidth: 120,
  singleQuote: true,
  plugins: ['prettier-plugin-astro'],
};
