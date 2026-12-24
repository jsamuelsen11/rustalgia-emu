# Documentation Site MDX Conversion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL:
> use superpowers:subagent-driven-development (recommended)
> or superpowers:executing-plans to implement this plan task-by-task.
> Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Convert every document under `docs/` to MDX in one pull request, with every check, instruction,
and link moved to the new files and no document's wording lost.

**Architecture:** The checks first learn to read `.mdx` beside `.md`, each proven on a broken sample.
A script that is not kept then renames and converts every document, in one commit with the rules that name the files.
A comparison of the built site before and after proves that the text is unchanged.
The instructions are rewritten by hand in a later commit, so the two kinds of change are reviewed apart.

**Tech Stack:** Python 3 for the one-time script; rumdl, mdschema, merman, lychee, Vale, typos, Lefthook,
and mise as now; Astro 7 with `@astrojs/mdx` and `satteri`.

**Spec:** `docs/designs/2026-12-23-docs-site-design.md`

This is the second of three plans, and covers step 3 of the design's order of work.
The first, `docs/plans/2026-12-23-docs-site-core.md`, built the site.
The third adds the landing page, the index pages, backlinks, the glossary hover, and the final look.

## Contents

<!-- toc -->
- [Dry Run Results](#dry-run-results)
- [Tool Choices](#tool-choices)
- [Global Constraints](#global-constraints)
- [Review Focus](#review-focus)
- [File Structure](#file-structure)
- [Tasks](#tasks)
  - [Task 1: The checks read MDX](#task-1-the-checks-read-mdx)
  - [Task 2: Convert the documents](#task-2-convert-the-documents)
  - [Task 3: The instructions](#task-3-the-instructions)
  - [Task 4: After the merge](#task-4-after-the-merge)
<!-- tocstop -->

## Dry Run Results

A trial on 2026-12-24 converted a copy of the repository outside it, ran the checks there, and was deleted.
There were 257 files under `docs/`, 11 of them templates.

- After conversion and formatting the site built the same 247 pages: 246 documents and the landing page.
  Every page kept its heading ids and its sequence of elements.
- The only words that changed on any page were file names and one autolink.
- The script changed 6,377 links, 44 link texts that repeat a file's path, 24 paths in code, and 1 autolink.
  No document had an HTML comment, a bare `<placeholder>`, or a bare brace outside code, apart from the `toc` markers.
- 209 "Contents" sections matched the normal shape.
  ADR 0019 and ADR 0020 have the opening marker, no list, and no `tocstop`, which MD073 does not report today.
- Longer link addresses made 30 paragraphs in 20 files need a new line break, which `mise run fmt` made.
- `site:html` failed 320 times on `void-style`, because MDX writes a task list's checkbox as `<input/>`.
  Setting `optimize: true` on the MDX integration writes `<input>`, and the check passed with its rules unchanged.
- An `import` line and an expression such as `{1 + 1}` pass every check.
  The page then shows `2`, or holds an import that the design forbids.
  Task 1 closes this gap.
- `{name}` and `<Name />` pass `lint:mdx`, and the site build rejects them.
- Git follows 239 of the renames.
  18 folder guides, which are mostly links, change too much to be followed,
  so `git log --follow` stops at the conversion.

## Tool Choices

No tool is added.
These facts come from the tools' documentation or built-in help, read on 2026-12-24, and from the trial.

| Tool | Fact | Consequence |
|---|---|---|
| rumdl 0.3.4 | It detects MDX by name only if no flavour is set; ours is `gfm` | Add `[per-file-flavor]` for `.mdx` |
| Vale 3.27.0 | It parses MDX itself from 3.18.0 | No change |
| typos 1.52.2 | Its Markdown type includes `*.mdx` | No change |
| lychee 0.24.2 | Its default extensions include `mdx` | Only the file list changes |
| merman 0.10.0 | `lint --markdown` accepts `.mdx` | Only the file list changes |
| mdschema | It read `.mdx` files in the trial; its help does not mention them | Only the contracts change |
| `@astrojs/mdx` | `optimize` is a speed setting that may leave HTML unescaped | Task 2 compares pages with it on |

## Global Constraints

- Everything is one pull request, and each commit passes the hooks.
- Every file under `docs/` except `docs/assets/` becomes `.mdx`; `README.md` becomes `index.mdx`,
  and `_template.md` becomes `_template.mdx`.
- These stay Markdown: the root `README.md`, everything under `.github/`, `.claude/CLAUDE.md`, and the licence files.
- No document's wording, `status`, or `date` changes in the conversion.
- The conversion and comparison scripts, the proof samples,
  and the baseline stay outside the repository and are deleted at the end.
- Every check keeps its rules.
  Only MD073 and the "Contents" rules go, as the design says.
- Documents import nothing and use no components.
- A path in code or plain text is updated when it names a file that exists.
  Existing designs and plans are the exception: the owner decided on 2026-12-24 that they keep such paths as written.
  Their links are updated like any other.
- No line in any tracked text file exceeds 120 characters.
- `git add -A` comes before `mise run check`, which reads only tracked files.
- Never run `pnpm install`, or a task that depends on it, in a copy whose `node_modules` is a symlink.

## Review Focus

1. **A brace in ordinary prose.**
   `{0}` compiles, builds, and loses its braces on the page.
   The commit must be refused, with a message that says how to write it.
   Task 1 tests it.
2. **A new document written the old way.**
   A `.md` file, a `README.mdx`, or a `.MDX` file under `docs/` must be refused with a message naming the right form.
   Task 2 tests it.
3. **A path that belongs to another project.**
   Research notes cite files such as `docs/kernel.md` in other repositories.
   These must not change.
   Task 2 tests it.
4. **An unusual "Contents" section.**
   ADR 0019 and ADR 0020 have no closing marker, and the script must not delete text up to a later one.
   Task 2 tests it.
5. **A script or agent that still asks for the old names.**
   No instruction, template, or configuration may name a document by its old path.
   Task 3 searches for them.

## File Structure

| Path | Responsibility in this plan |
|---|---|
| `docs/**` | Every document, converted |
| `.config/rumdl.toml` | MDX flavour for `.mdx`; MD073 and its exemptions removed |
| `.config/mise/tasks/fmt/rumdl`, `lint/rumdl`, `lint/line-length`, `lint/merman`, `links` | Read `.md` and `.mdx` |
| `.config/mise/tasks/lint/contracts` | New file names; the "Contents" check removed |
| `.config/mdschema/*.yml` | The "Contents" heading removed; comments name the new files |
| `.config/lefthook.yml` | Each `**/*.md` pattern becomes `**/*.{md,mdx}` |
| `.editorconfig` | `.mdx` joins the Markdown section |
| `site/scripts/check-mdx.mjs`, `check-mdx.test.mjs` | Also refuses imports, exports, and expressions |
| `site/vitest.config.ts` | The `unit` project also reads `scripts/**/*.test.mjs` |
| `site/astro.config.ts` | `optimize: true` for MDX |
| `site/src/lib/routes.ts`, `docs-source.ts`, `doc-links.ts`, and their tests | Documents are `.mdx` only |
| `site/tests/built.test.ts` | The path and source link of ADR 0009 |
| `.claude/CLAUDE.md`, `README.md`, `.github/CONTRIBUTING.md`, `.github/ISSUE_TEMPLATE/*.yml` | New names and rules |
| `.claude/hooks/source-guard.sh`, `source-register.txt` | The path to ADR 0006, and one comment |
| `LICENSE-EXCEPTIONS`, `.gitignore`, `.config/lychee.toml` | A path or a comment |
| `.config/vale/styles/Rustalgia/Terms.yml` | A path in a comment |

These need no edit; Task 3 confirms it: `.openidea/`, `.github/PULL_REQUEST_TEMPLATE.md`, `REUSE.toml`,
`.config/vale.ini`, `.config/typos.toml`, and `.claude/hooks/source-guard.test.sh`, which does not name the ADR's path.

## Tasks

Tasks 1 to 3 are one pull request.
Its title is `docs: convert every document to mdx`.
Task 4 runs after the owner merges it.

### Task 1: The checks read MDX

**Files:**

- Create: `site/scripts/check-mdx.test.mjs`
- Modify: `.config/rumdl.toml`, `.config/lefthook.yml`, `.editorconfig`, `site/scripts/check-mdx.mjs`,
  `site/vitest.config.ts`, and the five task scripts named in "File Structure"

**Interfaces:**

- Produces: tasks that, with no arguments, read every tracked `.md` and `.mdx` file.
- Produces, exported from `check-mdx.mjs`: `problemsIn(source: string): string[]`, empty for a valid document.
  The file still runs as a command, with the same output format and exit code.
- [ ] **Step 1: Write the proof samples** in the `docs/` folder of a scratch clone outside the repository,
      one fault in each `.mdx` file: a table row with a missing cell; a table row of 130 characters;
      a Mermaid block with an unclosed `[[`; a link to a missing file; a link to a missing heading;
      a word that the Filler style refuses; a misspelled word; `<placeholder>` in prose.
      The clone runs its own `mise run site:install`.
      Set `MISE_TRUSTED_CONFIG_PATHS` to its path, so mise reads its tasks.
- [ ] **Step 2: See which tasks miss the new files.**
      Run `git add -A` in the clone, then each task with no arguments.
      Expected: `lint:rumdl`, `lint:line-length`, `lint:merman`, and `links -- --offline` pass,
      because they list only `.md`.
- [ ] **Step 3: Change the file lists, the Lefthook patterns, `.editorconfig`, and the rumdl flavour.**
      In `lint/merman`, the `case` pattern changes too, or named `.mdx` files are skipped.
- [ ] **Step 4: Write the failing tests for `problemsIn`.**

```js
expect(problemsIn('# T\n\nPlain `{x}` and \\{y\\} and \\<z\\>. {/* a note */}\n')).toEqual([]);
expect(problemsIn('---\ntitle: T\n---\n\n# T\n\n{/* a note */}\n')).toEqual([]);
expect(problemsIn('# T\n\n```js\nimport x from "y";\n```\n')).toEqual([]);
expect(problemsIn('import x from "./y.js"\n\n# T\n')[0]).toMatch(/import/);
expect(problemsIn('export const a = 1\n\n# T\n')[0]).toMatch(/export/);
expect(problemsIn('# T\n\nUse {0} here.\n')[0]).toMatch(/\{0\}.*code/);
expect(problemsIn('# T\n\n{1 + 1}\n')[0]).toMatch(/\{1 \+ 1\}.*code/);
expect(problemsIn('# T\n\nUse <placeholder> here.\n')).toHaveLength(1);
```

- [ ] **Step 5: Run them.** `mise run site:test`.
      Expected: fail, `problemsIn` is not exported.
- [ ] **Step 6: Implement `problemsIn`.**
      Pass `mdxToJs` a plugin from `defineMdastPlugin` with visitors for `mdxjsEsm`, `mdxFlowExpression`,
      and `mdxTextExpression`; an expression that holds only a comment is allowed.
      Each message quotes the source and says to put it in code or escape it.
      These nodes carry no position in `satteri` 0.11.7, so the reported line is that of the first match in the file.
- [ ] **Step 7: Prove failure.**
      Copy the changed files into the clone, and run the owning task there on each sample by name.
      Expected: every one exits non-zero and names the fault: `lint:rumdl`, `lint:line-length`, `lint:merman`,
      `links -- --offline` twice, `lint:vale`, `lint:typos`, and `lint:mdx`, in the order of Step 1.
- [ ] **Step 8: Run every check and commit.**
      `build: read mdx in every document check`

### Task 2: Convert the documents

**Files:**

- Rename and modify: every file under `docs/` except `docs/assets/`
- Modify: `.config/rumdl.toml`, `.config/mise/tasks/lint/contracts`, `.config/mdschema/*.yml`, `site/astro.config.ts`,
  the site modules and tests named in "File Structure",
  and every link or path to a document in a tracked file outside `docs/`

**Conversion rules,** which apply everywhere but in fenced code:

- Each tracked `.md` file under `docs/` is renamed with `git mv`, by the rule in "Global Constraints".
- A "Contents" section is removed from its heading to `tocstop`.
  If another `##` heading comes before `tocstop`, only the "Contents" heading and the `toc` marker are removed.
- A relative link, inline or in a reference definition, whose path resolves to a renamed file gets the new name.
  Its folder and its `#fragment` stay.
- Link text that is exactly the path of the link's target changes with it.
- A code span that is exactly the path of a renamed file, starting at `docs/`, gets the new name,
  except in files under `docs/designs/` and `docs/plans/`.
- `<https://example.org>` becomes `[https://example.org](https://example.org)`.

**Contract changes:**

- `lint/contracts` uses `.mdx`, `index.mdx`, and `_template.mdx` in every pattern and message.
  It refuses `.md`, `.MD`, `.markdown`, and `.MDX` files under `docs/`: "must use the lower-case .mdx extension".
- The "Contents" check of designs and plans goes, with the function `first_section`, which nothing else uses.
- The "Contents" heading goes from the eight contracts in `.config/mdschema/` that hold it.
- The MD073 section and the two glossary exemptions go from `.config/rumdl.toml`; MD073 is off unless enabled.

**Interfaces:**

- Consumes: the tasks of Task 1.
- Produces: `docs/**/*.mdx`, and nothing else under `docs/` but `docs/assets/`.
- [ ] **Step 1: Keep a baseline.**
      Run `mise run site:build`, and copy `site/dist/` to a temporary folder outside the repository.
- [ ] **Step 2: Write the conversion script** in the temporary folder, by the conversion rules above.
      It prints a count for each rule, and every file that still holds `<!--`, a bare `<`, or a bare brace outside code.
- [ ] **Step 3: Try the script on a small folder** outside the repository, made a git repository for `git mv`.
      Expected, each checked by reading the result: a link to `docs/kernel.md` on another project's site is unchanged;
      `[a](../README.md#status)` becomes `[a](../index.mdx#status)`;
      a "Contents" section with no `tocstop` loses two lines and no text;
      a `README.md` link in a code block is unchanged.
- [ ] **Step 4: Run it on `docs/`.**
      Expected: counts close to those in "Dry Run Results", with this plan added, and nothing left over to fix by hand.
      Fix by hand any file it lists.
- [ ] **Step 5: Make the contract changes** listed above.
- [ ] **Step 6: Update the paths outside `docs/`** in the files that link to or name a document,
      so the link check passes.
      `git grep -nE 'docs/[^ )]*\.md\b' -- ':!docs' ':!site'` lists them.
      In `.claude/hooks/source-guard.test.sh`, matches are other projects' addresses and stay.
- [ ] **Step 7: Make the site read MDX only.**
      Change the unit tests first: `routeFor('adr/index.mdx')` is `adr/`, `routeFor('index.mdx')` is `guide/`,
      and `rewriteLink('_template.mdx', from, base)` ends in `/blob/main/docs/adr/_template.mdx`.
      Tests for `.md` documents move to `.mdx`, and one is added:
      `rewriteLink('0008-z.md', from, base)` returns `0008-z.md`, so `site:links` reports it.
      Then `DOC_PATTERN` is `['**/*.mdx', '!**/_template.*']`, the extension patterns match `.mdx` only,
      and the folder guide's name is `index`.
      `built.test.ts` looks for ADR 0009's `.mdx` file.
- [ ] **Step 8: Set `mdx({ optimize: true })`,** with a comment saying that it keeps `void-style` passing.
      Leave `site/.htmlvalidate.mjs` as it is.
- [ ] **Step 9: Format, then build.**
      `mise run fmt && git add -A && mise run site`.
      Expected: exit 0.
- [ ] **Step 10: Compare the site with the baseline,** with a script in the temporary folder
      that uses the site's `cheerio`.
      For each page it takes `.prose`, less the baseline's "Contents" heading and the list after it,
      and compares the words, the ids of the headings, the sequence of element names, and the link addresses.
      It prints every difference, not the first on each page.
      Expected: the same set of pages, ids, and elements; every changed word is a file name,
      and every changed address is a `_template.mdx` on GitHub.
      Read the whole list, which was under 100 lines in the trial, and put it in the pull request.
- [ ] **Step 11: Compare the templates,** which are not pages.
      Read `git diff --cached -M --word-diff -- 'docs/**/_template.*'`.
      Expected: only the changes in the conversion rules.
- [ ] **Step 12: Count.**
      The `index.html` files under `site/dist/`, less the landing page,
      equal `git ls-files 'docs/*.mdx' | grep -vc '/_template\.mdx$'`,
      and `git ls-files docs | grep -v '^docs/assets/' | grep -vc '\.mdx$'` prints 0.
- [ ] **Step 13: Prove failure** in a scratch clone, with one fault at a time.
      `lint:contracts` rejects each of these copies of an ADR, placed in `docs/adr/`: `0099-x.md`, `0098-x.MDX`,
      `README.mdx`, `no-number.mdx`, one with its "Decision" section missing, one with a "Contents" section,
      and one with an unknown frontmatter field.
      It also rejects a requirement whose folder has no `index.mdx`,
      and an unticked roadmap item whose note is approved.
      `site:build` rejects a document that holds `{name}`, and one that holds `<Name />`.
      `links -- --offline` and `site:links` both reject a link to a missing `.mdx` file.
- [ ] **Step 14: Run every check and commit.**
      `docs: convert every document to mdx`

### Task 3: The instructions

**Files:**

- Modify: `docs/index.mdx`, the folder guides under `docs/`, every `_template.mdx`, `.claude/CLAUDE.md`, `README.md`,
  `.github/CONTRIBUTING.md`, `.gitignore`, `.config/mdschema/folder-guide.yml`

**What the "MDX" section of the guide says:**

- A document ends in `.mdx`, a folder's guide is `index.mdx`, and a template is `_template.mdx`.
- In prose, `<` and `{` go in code, or are written `\<` and `\{`.
- A comment is `{/* like this */}`; a web address is `[text](https://example.org)`, never in angle brackets.
- Code goes in a fenced block, because MDX reads an indented one as a paragraph.
- A document imports nothing and uses no components.
  The layout can hand components to every document, and that list is empty today.
- A link names the file, with `.mdx`; the site turns it into the page's address.
- No list of contents is written: the site draws the outline from the headings.
- `mise run lint:mdx` checks the syntax, and `mise run site:preview` shows the page.

**What changes outside `docs/`:**

- `.claude/CLAUDE.md`: the names of designs, plans, and templates; `docs/index.mdx` as the guide;
  and the rule that a document is MDX, follows the guide's "MDX" section, and must build.
- `README.md` and `.github/CONTRIBUTING.md`: the file name patterns, that documents are MDX,
  and that they are read on the site, because GitHub shows their source.
  The root README already links to the site; the link stays.
- `.gitignore`: the comment on `.md` says that the README and the files under `.github/` use it.
- `.config/mdschema/folder-guide.yml`: its comment names `index.mdx`.

**Interfaces:**

- Consumes: the file names of Task 2.
- [ ] **Step 1: Rewrite the guide to the documents,** `docs/index.mdx`.
      The section "Contents section" goes, and a section "MDX" with the rules above takes its place.
- [ ] **Step 2: Rewrite the templates.**
      Each file name in the copy instructions ends in `.mdx`.
      The step that keeps the "Contents" section now says to delete everything between the title,
      or the metadata lines under it, and the first section.
      The design and plan templates name that section: "Intent" and "Global Constraints".
- [ ] **Step 3: Correct the folder guides,** where they give a file name pattern or name `README.md`: `designs/`,
      `plans/`, `adr/`, `requirements/`, and `research/`, and any other that Step 5 finds.
- [ ] **Step 4: Rewrite the files outside `docs/`,** as listed above.
- [ ] **Step 5: Search for old names.**
      Run `git grep -nE '\.md\b|toc -->|"Contents"' -- ':!docs/research/**/R*' ':!docs/designs/2*' ':!docs/plans/2*'`.
      Expected: every line left names a file that is still Markdown, a file in another project,
      a task pattern that reads both kinds, or a test sample.
      Confirm that the files listed under "File Structure" as needing no edit hold no old name.
- [ ] **Step 6: Follow the instructions once.**
      In a scratch clone, copy `docs/adr/_template.mdx` to a new ADR by its own steps,
      and run `mise run lint:contracts`, `mise run lint:mdx`, and `mise run lint:rumdl` on it.
      Expected: exit 0 for all three.
- [ ] **Step 7: Run every check and commit.** `git add -A && mise run check`.
      Expected: exit 0.
      `docs: describe the mdx layout in the guides and templates`
- [ ] **Step 8: Delete** the scratch clones, the baseline, the samples, and both scripts.
      Keep the text that the pull request quotes.
- [ ] **Step 9: Open the pull request** by the template, and stop.
      It lists every change under `.config/`, `.claude/`, and `.github/` with its reason, the counts,
      the list from Task 2 Step 10, each sample with the message that refused it,
      and the 18 guides whose history git does not follow.
      It tells the reviewer to read Task 3's commit closely and to treat Task 2's as mechanical.

### Task 4: After the merge

**Files:** none in the repository.

- [ ] **Step 1: Check the deployed site.**
      Expected: `/rustalgia-emu/guide/`, one ADR, and one requirement answer,
      and "View the file on GitHub" on each opens an `.mdx` file.
- [ ] **Step 2: List the open issues that name a document by its old path.** There were 21 on 2026-12-24.
      The owner decided on that day that they are updated, and that closed issues and merged pull requests are not.
- [ ] **Step 3: Prepare each new body** in a temporary folder.
      Only a path that names a converted file changes, by the renaming rule, and only if the new file exists on `main`.
      A link to a fixed commit still works and stays.
      Print the changed lines of each issue, before and after, and check that nothing else differs.
- [ ] **Step 4: Update the issues** with `gh api -X PATCH repos/<owner>/<repo>/issues/<n> -F body=@<file>`,
      after `test -s <file>`, because an empty file would erase the issue.
      Expected: the search of Step 2 finds none, and each issue keeps its labels and its state.
- [ ] **Step 5: Delete the temporary folder,** and tell the owner that document work can resume after the third plan.
