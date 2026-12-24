import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import eslintConfigPrettier from 'eslint-config-prettier';
import eslintPluginAstro from 'eslint-plugin-astro';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// Type-aware rules read the program that tsconfig.json describes. typescript-eslint's project service
// serves TypeScript files; astro-eslint-parser has no project service, so .astro files name the project.
const typedLanguageOptions = (parserOptions) => ({
  parserOptions: { tsconfigRootDir: import.meta.dirname, ...parserOptions },
});

export default defineConfig(
  globalIgnores(['dist/', '.astro/', 'node_modules/']),
  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  eslintPluginAstro.configs['flat/recommended'],
  eslintPluginAstro.configs['flat/jsx-a11y-strict'],
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: typedLanguageOptions({ projectService: true }),
  },
  {
    files: ['**/*.astro'],
    languageOptions: typedLanguageOptions({ project: true, extraFileExtensions: ['.astro'] }),
  },
  {
    // Astro types every template expression as `any`, so a `.map` that returns markup is an unsafe return by
    // construction. This rule cannot hold in a template; it still applies to the script of the component.
    files: ['**/*.astro'],
    rules: { '@typescript-eslint/no-unsafe-return': 'off' },
  },
  {
    // Scripts and configuration files in plain JavaScript run in Node and sit outside the TypeScript program.
    files: ['**/*.{js,jsx,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  // Last: switch off every rule that only decides layout, because Prettier owns layout.
  eslintConfigPrettier,
);
