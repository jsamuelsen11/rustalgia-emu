# Documentation Site Core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL:
> use superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publish every document under `docs/` as a page on GitHub Pages,
from a custom Astro site in `site/` that the hooks and CI check like everything else.

**Architecture:** An Astro project in `site/` loads `docs/` in place as one content collection
and renders each file through one document layout.
Small pure modules decide page addresses, navigation, and identifiers, and each has unit tests.
Every check is a mise task, called by Lefthook and by CI and by nothing else.

**Tech Stack:** Astro 7, `@astrojs/mdx`, `@astrojs/markdown-satteri`, `astro-mermaid` with Mermaid 12, Pagefind,
TypeScript 6.0, Vitest, pnpm, Prettier, ESLint, Stylelint, html-validate, lychee.

**Spec:** `docs/designs/2026-12-23-docs-site-design.md`

This is the first of three plans.
It covers steps 1 and 2 of the design's order of work: the spike, which is done, and the site on the Markdown files.
The second plan converts the documents to MDX.
The third adds the landing page, the index pages, backlinks, the glossary hover, and the final look.

## Contents

<!-- toc -->
- [Spike Results](#spike-results)
- [Tool Choices](#tool-choices)
- [Global Constraints](#global-constraints)
- [Review Focus](#review-focus)
- [File Structure](#file-structure)
- [Tasks](#tasks)
  - [Task 1: Toolchain and an empty site](#task-1-toolchain-and-an-empty-site)
  - [Task 2: Format, lint, type, and test tasks](#task-2-format-lint-type-and-test-tasks)
  - [Task 3: Load the documents and give each a page](#task-3-load-the-documents-and-give-each-a-page)
  - [Task 4: Rewrite links between documents](#task-4-rewrite-links-between-documents)
  - [Task 5: The document page](#task-5-the-document-page)
  - [Task 6: Search](#task-6-search)
  - [Task 7: Checks on the built site, and CI](#task-7-checks-on-the-built-site-and-ci)
  - [Task 8: Deploy, and tell people](#task-8-deploy-and-tell-people)
<!-- tocstop -->

## Spike Results

The spike ran on 2026-12-23 against a copy of `docs/` in a temporary folder, and was deleted afterwards.

- Astro 7.5.3 read `../docs` from a `site/` folder and built all 245 pages, in about 9 seconds.
- After a rough scripted conversion, all 256 files compiled as MDX; one needed an autolink replaced by hand.
- A link plugin written for Astro's own Markdown engine, as an `mdastPlugins` entry,
  produced correct addresses under the `/rustalgia-emu` prefix.
- All 67 Mermaid diagrams on 50 pages drew in light mode, and again after `data-theme` was set to `dark`.
- Search did not rank an identifier's own document first.
  Extra weight fixed `REQ-0042` but not `0009` or `R2-10`, so Task 6 adds an exact lookup of identifiers.
- Compiling all 256 files with the engine's `mdxToJs` function took 0.4 seconds, so the check fits a commit hook.
- lychee on the built site needs its documented recipe for a path prefix and for folder pages; Task 7 uses it.

## Tool Choices

The design requires the best tool for each kind of file, with the alternatives named.
Versions and status were read from official documentation and the npm registry on 2026-12-23.
No tool was compared by running it; Task 2 and Task 7 prove each one on this repository.

| Job | Choice | Weighed against |
|---|---|---|
| Format `.astro`, TypeScript, CSS | Prettier with `prettier-plugin-astro` | oxfmt, Biome, dprint with `markup_fmt` |
| Format JSON, YAML, TOML | dprint, as now | Prettier |
| Lint `.astro` and TypeScript | ESLint with the plugins named below | Biome, oxlint |
| Type check | `astro check` | `tsc` |
| Lint CSS | Stylelint | Biome |
| Format and lint MDX | rumdl, as now, and the MDX syntax check | Prettier, `eslint-plugin-mdx`, mdxlint |
| Markup of the built site | html-validate | pa11y-ci, Lighthouse CI |
| Links in the built site | lychee, as now | linkinator |
| Unit tests | Vitest | Node's test runner |
| Package manager | pnpm | npm, bun |

The reasons:

- **Prettier** has Astro's official plugin and formats the whole file. oxfmt is before 1.0,
  and Biome's Astro support is experimental.
- **dprint** stays the one owner of JSON, YAML, and TOML across the repository; Prettier ignores those files.
- **ESLint** with `eslint-plugin-astro`, `typescript-eslint`,
  and `eslint-plugin-jsx-a11y-x` is the only stable stack that lints the template,
  with accessibility rules. oxlint reads only script blocks.
- **`astro check`** is needed because `tsc` ignores `.astro` files.
- **Stylelint**, with `stylelint-config-standard` and `stylelint-config-html`, reads `<style>` in `.astro` files.
  Biome's support there is experimental.
- **rumdl** stays the owner for MDX.
  No formatter was found that documents MDX 3 support, and a second linter would repeat rumdl's rules.
- **html-validate** is offline and strict; Lighthouse gives scores, not failures.
- **lychee** documents an option for every need here; linkinator is the fallback if its anchor checks prove unreliable.
- **Vitest** is the test runner that Astro documents.
- **pnpm** blocks install scripts and brand-new releases by default, and Dependabot supports it.

Two limits follow from these choices:

- TypeScript is pinned to 6.0.x, because `astro check` and `typescript-eslint` do not yet accept TypeScript 7.
- Accessibility checks in a real browser, with axe, wait for the third plan, where the colours they test are final.

## Global Constraints

- The site's code is in `site/`; the documents stay in `docs/` and no document is edited by this plan.
- Only source is committed: `site/node_modules/`, `site/dist/`, and `site/.astro/` are ignored by git.
- The site is served under `/rustalgia-emu`; every generated link carries that prefix.
- A page's address mirrors its path under `docs/`, in lower case; `docs/README.md` is the exception, at `/guide/`.
- Every check is a mise task, run identically by Lefthook and by CI.
- Each rule has one owning tool; an overlapping rule in another tool is switched off.
- Being already installed, or easier to set up, is not a reason to choose a tool.
- Third-party tools carry Mermaid, search, and highlighting; a plugin must support Astro's own Markdown engine.
- Tool configuration goes in `.config/` unless the tool cannot read it from there.
  The site's Node tools load plugins from `site/node_modules`, so their configuration lives in `site/`.
- No line in any tracked text file exceeds 120 characters.
- `site/` is licensed GPL-3.0-or-later through `REUSE.toml`.
- Every new check is shown to fail on a deliberately broken sample before it is trusted.
- A file must be tracked by git before `mise run check` reads it; stage new files before running it.

## Review Focus

1. **A document with no frontmatter.**
   Folder guides, designs, and plans have none.
   Each must render with its first heading as the page title and with no status badge.
   Task 3 tests it.
2. **A link to a file that is not a page.**
   Templates, files outside `docs/`, and images are linked from documents.
   A link to a template or to a file outside `docs/` must go to that file on GitHub; an image must still load.
   Task 4 tests it.
3. **Two files whose addresses collide.**
   Lower-casing can map two paths to one address.
   The build must fail and name both files.
   Task 3 tests it.
4. **A reader without JavaScript.**
   Pages must read correctly in the light scheme, with working navigation, and show a diagram's source as text.
   Task 5 checks the built HTML for it.
5. **A narrow screen.**
   The sidebar, the outline, and the dropdowns must be reachable at 360 pixels wide.
   Task 5 checks it in a browser by hand, and records the result in the pull request.

## File Structure

| Path | Responsibility |
|---|---|
| `.config/mise.toml` | Adds Node and pnpm, and the tasks named below |
| `.config/mise/tasks/site/*` | One script for each `site:` task |
| `.config/mise/tasks/fmt/prettier` | Formats the site's code |
| `.config/mise/tasks/lint/eslint`, `lint/stylelint`, `lint/mdx` | The three new commit-time linters |
| `.config/lefthook.yml` | Adds the new format and lint jobs |
| `.config/dprint.json`, `typos.toml`, `editorconfig-checker.json` | Exclude `pnpm-lock.yaml` |
| `.github/workflows/ci.yml` | Adds the `site` job to `gate` |
| `.github/workflows/pages.yml` | Builds and deploys on a push to `main` |
| `.github/dependabot.yml` | Watches the site's packages |
| `REUSE.toml`, `.gitignore`, `.gitattributes` | Licence, ignored output, and the lockfile marked as generated |
| `site/package.json`, `site/pnpm-lock.yaml`, `site/pnpm-workspace.yaml` | Packages, scripts, and pnpm settings |
| `site/astro.config.ts` | Site address, prefix, engine plugins, integrations |
| `site/tsconfig.json`, `site/*.config.mjs`, `site/.htmlvalidate.json` | Tool configuration |
| `site/src/content.config.ts` | The `docs` collection and its frontmatter schema |
| `site/src/lib/routes.ts` | File path to page address |
| `site/src/lib/doc-links.ts` | The engine plugin that rewrites links between documents |
| `site/src/lib/nav.ts` | The top-bar sections, the sidebar tree, previous and next |
| `site/src/lib/doc-ids.ts` | Identifiers from file names, and the lookup map |
| `site/src/lib/*.test.ts` | Unit tests beside each module |
| `site/src/layouts/Base.astro`, `DocLayout.astro` | The page frame, and the document page |
| `site/src/components/*.astro` | The parts of the page, named in Tasks 5 and 6 |
| `site/src/styles/tokens.css`, `base.css` | The colour tokens for both modes, and the base styles |
| `site/src/pages/index.astro`, `[...slug].astro` | A placeholder landing page, and one page for each document |
| `site/scripts/check-mdx.mjs` | The MDX syntax check for named files |
| `site/tests/built.test.ts` | Assertions on the built site |
| `README.md`, `.github/CONTRIBUTING.md`, `.claude/CLAUDE.md` | Name the site, its tasks, and the build rule |

Task names that later work relies on: `site:install`, `site:build`, `site:types`, `site:test`, `site:html`,
`site:links`, `site`, `fmt:prettier`, `lint:eslint`, `lint:stylelint`, `lint:mdx`.

## Tasks

Tasks 1 to 4 make one pull request, Tasks 5 and 6 a second, and Tasks 7 and 8 a third.
Each pull request leaves `mise run check` passing.

### Task 1: Toolchain and an empty site

**Files:**

- Create: `site/package.json`, `site/pnpm-lock.yaml`, `site/pnpm-workspace.yaml`, `site/astro.config.ts`,
  `site/tsconfig.json`, `site/src/pages/index.astro`, `.config/mise/tasks/site/install`, `.config/mise/tasks/site/build`
- Modify: `.config/mise.toml`, `.config/mise.lock`, `.gitignore`, `.gitattributes`, `REUSE.toml`, `.config/dprint.json`,
  `.config/typos.toml`, `.config/editorconfig-checker.json`, `.config/mise/tasks/lint/vale`

**Interfaces:**

- Produces: `mise run site:install`, which runs `pnpm install --frozen-lockfile` in `site/`; `mise run site:build`,
  which depends on it and writes `site/dist/`.
- [ ] **Step 1: Add Node and pnpm to mise.**
      Node is the current 24 release line and pnpm is 12, both set to `latest` within those lines and locked.
- [ ] **Step 2: Create the project.**
      `astro.config.ts` sets `site`, `base: '/rustalgia-emu'`, and `trailingSlash: 'always'`.
      `tsconfig.json` extends `astro/tsconfigs/strictest`.
      TypeScript is pinned to `~6.0.3`. pnpm keeps its defaults for blocked install scripts and minimum release age;
      any package that needs a build script is listed by name, with the reason, in `pnpm-workspace.yaml`.
- [ ] **Step 3: Add `mise install` support.**
      The `postinstall` hook also runs `mise run site:install`.
- [ ] **Step 4: Ignore generated files, and exclude the lockfile.**
      `pnpm-lock.yaml` is excluded from dprint, typos, Vale, and editorconfig-checker, and marked `linguist-generated`.
- [ ] **Step 5: License `site/`.**
      Add `site/**` to the GPL-3.0-or-later override in `REUSE.toml`.
- [ ] **Step 6: Build.** `mise run site:build`.
      Expected: exit 0 and `site/dist/index.html` exists.
- [ ] **Step 7: Run every check.** `git add -A && mise run check`.
      Expected: exit 0.
- [ ] **Step 8: Commit.**
      `build: add the site toolchain and an empty astro site`

### Task 2: Format, lint, type, and test tasks

**Files:**

- Create: `site/prettier.config.mjs`, `site/.prettierignore`, `site/eslint.config.mjs`, `site/stylelint.config.mjs`,
  `site/vitest.config.ts`, `site/scripts/check-mdx.mjs`, `.config/mise/tasks/fmt/prettier`,
  `.config/mise/tasks/lint/eslint`, `.config/mise/tasks/lint/stylelint`, `.config/mise/tasks/lint/mdx`,
  `.config/mise/tasks/site/types`, `.config/mise/tasks/site/test`
- Modify: `.config/mise.toml`, `.config/lefthook.yml`, `site/package.json`

**Interfaces:**

- Consumes: `site:install`.
- Produces: the tasks `fmt:prettier`, `lint:eslint`, `lint:stylelint`, `lint:mdx`, `site:types`, `site:test`.
  Each commit-time task takes file paths as arguments and, with none, reads every tracked file it owns,
  like the existing tasks.
  `check-mdx.mjs <file>...` compiles each file with `mdxToJs` from `satteri`,
  prints `<file>:<line>:<column>: <message>` for each failure, and exits 1 if any file failed.
- [ ] **Step 1: Write proof samples** in a temporary folder outside the repository: an unformatted `.astro` file,
      an `.astro` file with an `<img>` that has no `alt`, a CSS file with an unknown property,
      a TypeScript file with a type error, and an `.mdx` file containing `<placeholder>` in prose.
- [ ] **Step 2: Add the configurations.**
      Prettier ignores JSON, YAML, TOML, and Markdown;
      ESLint uses the plugin's `recommended` and `jsx-a11y-strict` sets with `typescript-eslint`'s `strictTypeChecked`;
      Stylelint uses `stylelint-config-standard` and `stylelint-config-html/astro`.
      Where ESLint and Stylelint rules duplicate Prettier's formatting, the lint rule is switched off.
- [ ] **Step 3: Add the tasks**, and add `fmt:prettier` to `fmt` and `fmt:check`, and the three linters to `lint`.
- [ ] **Step 4: Prove failure.** Run each task on its sample.
      Expected: non-zero exit for all five, each naming the fault.
- [ ] **Step 5: Add the Lefthook jobs.**
      `prettier` formats staged `site/**/*.{astro,ts,mjs,css}` with `stage_fixed`;
      `eslint` and `stylelint` lint the same files; `mdx` checks staged `docs/**/*.mdx`.
- [ ] **Step 6: Run on the repository.**
      `git add -A && mise run check && mise run site:types && mise run site:test`.
      Expected: exit 0; Vitest reports no test files as a pass.
- [ ] **Step 7: Commit.**
      `build: add format, lint, type and test tasks for the site`

### Task 3: Load the documents and give each a page

**Files:**

- Create: `site/src/content.config.ts`, `site/src/lib/routes.ts`, `site/src/lib/routes.test.ts`,
  `site/src/pages/[...slug].astro`, `site/src/layouts/Base.astro`

**Interfaces:**

- Produces, from `routes.ts`: `routeFor(docPath: string): string`, where `docPath` is relative to `docs/`,
  and the result has no prefix; `isPage(docPath: string): boolean`, false for any `_template` file;
  `assertUniqueRoutes(docPaths: string[]): void`, which throws an error naming both files of a collision.
- Produces, from the collection: `data.title`, `data.status`, and `data.date`, each optional.
  `status` is one of `draft`, `approved`, `provisional`, `rejected`, `completed`, `superseded`, `retired`.
- [ ] **Step 1: Write the failing tests.**

```ts
expect(routeFor('adr/0009-put-every-core.md')).toBe('adr/0009-put-every-core/');
expect(routeFor('research/topics/techniques/R2-10-core-and-frontend.mdx'))
  .toBe('research/topics/techniques/r2-10-core-and-frontend/');
expect(routeFor('adr/README.md')).toBe('adr/');
expect(routeFor('adr/index.mdx')).toBe('adr/');
expect(routeFor('README.md')).toBe('guide/');
expect(routeFor('index.mdx')).toBe('guide/');
expect(isPage('adr/_template.md')).toBe(false);
expect(() => assertUniqueRoutes(['a/Note.md', 'a/note.md'])).toThrow(/a\/Note\.md.*a\/note\.md/);
```

- [ ] **Step 2: Run them.** `mise run site:test`.
      Expected: fail, `routeFor` is not defined.
- [ ] **Step 3: Implement `routes.ts`.**
- [ ] **Step 4: Define the collection.**
      The loader is `glob({ base: '../docs', pattern: ['**/*.{md,mdx}', '!**/_template.*'] })`,
      with `generateId` returning `routeFor` of the entry.
      The schema accepts a document with no frontmatter and rejects an unknown `status`.
- [ ] **Step 5: Render the pages.**
      `[...slug].astro` calls `assertUniqueRoutes`, then renders each entry inside `Base.astro`.
      The page title is `data.title`, or the text of the first level-one heading when there is no frontmatter.
- [ ] **Step 6: Run the tests and build.**
      `mise run site:test && mise run site:build`.
      Expected: tests pass; the count of `index.html` files under `site/dist/`, less the landing page,
      equals the count of `.md` files under `docs/` less the `_template.md` files.
- [ ] **Step 7: Prove failure.**
      In a scratch copy, give a document `status: finished`.
      Expected: the build fails and names the file and the field.
- [ ] **Step 8: Commit.**
      `feat: publish every document as a page`

### Task 4: Rewrite links between documents

**Files:**

- Create: `site/src/lib/doc-links.ts`, `site/src/lib/doc-links.test.ts`
- Modify: `site/astro.config.ts`

**Interfaces:**

- Consumes: `routeFor` and `isPage`.
- Produces: `rewriteLink(url: string, fromDocPath: string, base: string): string`, and `docLinks`,
  an `mdastPlugins` entry that applies it to `link` and `definition` nodes using `ctx.fileURL`.
  The repository's address on GitHub is one constant in this file.
- [ ] **Step 1: Write the failing tests**, with `base` as `/rustalgia-emu`.

```ts
const from = 'adr/0009-x.md';
expect(rewriteLink('../research/topics/R4-01-y.md#recommendation', from, base))
  .toBe('/rustalgia-emu/research/topics/r4-01-y/#recommendation');
expect(rewriteLink('0008-z.mdx', from, base)).toBe('/rustalgia-emu/adr/0008-z/');
expect(rewriteLink('README.md', from, base)).toBe('/rustalgia-emu/adr/');
expect(rewriteLink('../README.md#status', from, base)).toBe('/rustalgia-emu/guide/#status');
expect(rewriteLink('#context', from, base)).toBe('#context');
expect(rewriteLink('https://example.org/a.md', from, base)).toBe('https://example.org/a.md');
expect(rewriteLink('_template.md', from, base))
  .toMatch(/^https:\/\/github\.com\/.+\/blob\/main\/docs\/adr\/_template\.md$/);
expect(rewriteLink('../../.claude/hooks/source-guard.sh', from, base))
  .toMatch(/\/blob\/main\/\.claude\/hooks\/source-guard\.sh$/);
expect(rewriteLink('../assets/banner.webp', from, base)).toBe('../assets/banner.webp');
```

- [ ] **Step 2: Run them.**
      Expected: fail, `rewriteLink` is not defined.
- [ ] **Step 3: Implement**, and register `docLinks` through `satteri({ mdastPlugins: [docLinks] })` from
      `@astrojs/markdown-satteri`.
- [ ] **Step 4: Run the tests and build.**
      Expected: tests pass, and no `href` in `site/dist/` ends in `.md` or `.mdx` unless it starts with `https://`.
- [ ] **Step 5: Run every check and commit.**
      `feat: rewrite links between documents to page addresses`

### Task 5: The document page

**Files:**

- Create: `site/src/lib/nav.ts`, `site/src/lib/nav.test.ts`, `site/src/layouts/DocLayout.astro`,
  `site/src/components/TopBar.astro`, `Sidebar.astro`, `Outline.astro`, `Breadcrumbs.astro`, `StatusBadge.astro`,
  `PrevNext.astro`, `ThemeToggle.astro`, `site/src/styles/tokens.css`, `site/src/styles/base.css`
- Modify: `site/astro.config.ts`, `site/src/layouts/Base.astro`, `site/src/pages/[...slug].astro`,
  `site/src/pages/index.astro`

**Interfaces:**

- Consumes: the collection, and `routeFor`.
- Produces, from `nav.ts`: `SECTIONS`, the six top-bar entries in order, each with a `label`, an `href`, and `children`;
  `sectionOf(route: string): Section`; `sidebarFor(route: string, routes: DocRef[]): NavNode[]`,
  the tree for the route's section only;
  `neighbours(route: string, routes: DocRef[]): { prev?: DocRef; next?: DocRef }`, within one folder,
  in file-name order; `breadcrumbs(route: string): { label: string; href: string }[]`.
  `DocRef` is `{ route: string; title: string; status?: Status }`.

The sections, from the design:

| Label | Routes it holds | Dropdown |
|---|---|---|
| Overview | `guide/` | none |
| Requirements | `requirements/**` | one entry for each category folder |
| Architecture | `architecture/**`, `adr/**` | Overview, Decisions |
| Research | `research/**` | Topics, Emulators, Spikes |
| Project | `roadmap/**`, `designs/**`, `plans/**`, `playbooks/**` | Roadmaps, Designs, Plans, Playbooks |
| Glossary | `glossary/**` | none |

- [ ] **Step 1: Write the failing tests** for `nav.ts`: `sectionOf('adr/0009-x/').label` is `Architecture`;
      `sidebarFor` of an ADR lists `architecture/` and `adr/` routes and no `research/` route;
      `neighbours` of the first document in a folder has no `prev`, and never crosses into another folder;
      `breadcrumbs('adr/0009-x/')` is Architecture, Decisions, then the document;
      every route in a sample of the real paths belongs to exactly one section.
- [ ] **Step 2: Run them.** Expected: fail.
- [ ] **Step 3: Implement `nav.ts`.**
- [ ] **Step 4: Build the components and `DocLayout.astro`.**
      The layout matches the design's document page: the top bar with dropdowns that stop at the second level,
      the sidebar, the breadcrumbs, the status badge, the date, a link to the file on GitHub, the body,
      previous and next, and a sticky outline of level-two and level-three headings that marks the section in view.
      A document with no `status` shows no badge.
      The dropdown opens on click and on keyboard focus, and each top-bar entry is also a plain link.
- [ ] **Step 5: Add the two colour modes.**
      `tokens.css` holds the design's starting colours as custom properties,
      under `:root` for Warm paper and under `[data-theme='dark']` for Cozy night.
      A script in the document head sets `data-theme` before the first paint: the stored choice if there is one,
      otherwise `dark` when the system asks for it, otherwise `light`.
      `ThemeToggle` flips it and stores the choice under the key `theme`.
- [ ] **Step 6: Add Mermaid.**
      Register `astro-mermaid` with `autoTheme: true`, and keep `mermaid` within the 12.x line it supports.
- [ ] **Step 7: Check the built HTML.**
      Add to `site/tests/built.test.ts`, for the ADR 0009 page: the status badge reads `approved`;
      the sidebar holds a link to ADR 0010 and none to a research note;
      the outline's links equal the page's level-two and level-three heading ids; with scripts ignored,
      the `html` element has no `data-theme`, the navigation links are plain anchors,
      and each Mermaid block's source is present as text.
      For `designs/2026-12-23-docs-site-design/`: the title is the first heading and there is no badge.
- [ ] **Step 8: Check in a browser** at 1280 and at 360 pixels wide, in both modes:
      every part of the layout is reachable, and the diagrams on ADR 0009 redraw when the mode changes.
      Record what was seen in the pull request.
- [ ] **Step 9: Run every check and commit.**
      `feat: add the document page layout and navigation`

Styling here is structural: the tokens, the layout, and readable type.
The typefaces and the final look belong to the third plan, where the owner accepts them.

### Task 6: Search

**Files:**

- Create: `site/src/lib/doc-ids.ts`, `site/src/lib/doc-ids.test.ts`, `site/src/components/Search.astro`,
  `site/src/pages/doc-ids.json.ts`
- Modify: `site/astro.config.ts`, `site/src/components/TopBar.astro`, `site/src/layouts/DocLayout.astro`

**Interfaces:**

- Consumes: the collection, and `DocRef`.
- Produces: `docIdOf(docPath: string): string | undefined`,
  and `lookupIds(query: string, index: Record<string, DocRef[]>): DocRef[]`.
- [ ] **Step 1: Write the failing tests.**

```ts
expect(docIdOf('adr/0009-put-every-core.md')).toBe('0009');
expect(docIdOf('requirements/platforms/speed-floors/REQ-0042-run.md')).toBe('REQ-0042');
expect(docIdOf('research/topics/techniques/R2-10-core-and-frontend.md')).toBe('R2-10');
expect(docIdOf('roadmap/project.md')).toBeUndefined();
expect(lookupIds('req-0042', index)[0].route).toMatch(/req-0042/);
expect(lookupIds(' R2-10 ', index)[0].route).toMatch(/r2-10/);
expect(lookupIds('0009', index).map((d) => d.route)).toEqual([adr0009.route, req0009.route]);
expect(lookupIds('trait contract', index)).toEqual([]);
```

```text
  A bare four-digit query lists the ADR first and the requirement of the same number second.
```

- [ ] **Step 2: Run them.** Expected: fail.
- [ ] **Step 3: Implement `doc-ids.ts`,** and publish the lookup map as `doc-ids.json`.
- [ ] **Step 4: Index the site with Pagefind** through `astro-pagefind`.
      Only the document body is indexed; the navigation, the sidebar, and the outline are marked to be ignored.
- [ ] **Step 5: Build `Search.astro`** on Pagefind's JavaScript interface, with our own markup.
      It opens from the top bar and with Ctrl K or Command K, closes with Escape, and is usable from the keyboard.
      Results from `lookupIds` are pinned above Pagefind's results, and a document is never listed twice.
- [ ] **Step 6: Check in a browser** against a preview of the built site.
      Expected: `REQ-0042`, `0009`, and `R2-10` each list their own document first,
      and `trait contract` lists ADR 0009 first.
      These are the design's three identifiers; the owner repeats this check on the deployed site.
- [ ] **Step 7: Run every check and commit.**
      `feat: add search with exact lookup of identifiers`

### Task 7: Checks on the built site, and CI

**Files:**

- Create: `site/.htmlvalidate.json`, `.config/mise/tasks/site/html`, `.config/mise/tasks/site/links`
- Modify: `.config/mise.toml`, `.github/workflows/ci.yml`, `.github/dependabot.yml`, `site/tests/built.test.ts`

**Interfaces:**

- Consumes: `site:build`, `site:types`, `site:test`.
- Produces: `site:html`, `site:links`, and `site`, which depends on all five; `check` depends on `site`.
- [ ] **Step 1: Write proof samples** in a scratch copy: a document linking to a file that does not exist,
      one linking to a heading that does not exist, and a component that emits a duplicate `id`.
- [ ] **Step 2: Add `site:links`.**
      It runs lychee offline on `site/dist/` with `--include-fragments` and `--index-files index.html`,
      and resolves the prefix through a temporary folder holding a link named `rustalgia-emu` to `site/dist/`,
      passed as `--root-dir`.
      If lychee reports a false failure on a correct anchor, replace it with linkinator and say so in the pull request.
- [ ] **Step 3: Add `site:html`** with html-validate's recommended rules.
      A rule is switched off only when it reports on markup that Astro or Mermaid generates, with the reason beside it.
- [ ] **Step 4: Prove failure.**
      Expected: `site:links` fails on the first two samples and `site:html` on the third.
- [ ] **Step 5: Run on the repository.** `mise run site`.
      Expected: exit 0.
      A real dead link found in a document is fixed in the document, and listed in the pull request.
- [ ] **Step 6: Add the `site` job to CI** and to the `needs` list of `gate`.
      It runs `mise run site`.
- [ ] **Step 7: Watch the packages.**
      Add an `npm` entry for `/site` to Dependabot, with the same schedule and cooldown as the existing entry.
- [ ] **Step 8: Run every check and commit.**
      `ci: check the built site and require it to merge`

### Task 8: Deploy, and tell people

**Files:**

- Create: `.github/workflows/pages.yml`
- Modify: `README.md`, `.github/CONTRIBUTING.md`, `.claude/CLAUDE.md`, `.openidea/run.toml`

**Interfaces:**

- Consumes: `site:build`.
- [ ] **Step 1: Write the workflow.**
      On a push to `main`, and on manual dispatch, it runs `mise run site:build`,
      uploads `site/dist/` as the Pages artifact, and deploys it in the `github-pages` environment.
      Permissions are `contents: read` at the top, with `pages: write` and `id-token: write` on the deploy job only.
      Actions are pinned by commit with `mise run pin`.
- [ ] **Step 2: Lint the workflow.**
      `mise run lint:actionlint && mise run security:zizmor`.
      Expected: exit 0.
- [ ] **Step 3: Update the guides.**
      The README gains the site's address and the new tasks;
      the contributing guide and the Claude instructions say that `mise run check` builds the site and
      that a document must build.
- [ ] **Step 4: Run every check and commit.**
      `ci: deploy the site to github pages`
- [ ] **Step 5: Ask the owner** to set the Pages source to "GitHub Actions" in the repository settings, then to merge.
      After the merge, confirm that the deployed site answers at its address and that one link under the prefix works.
