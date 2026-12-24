# A documentation site on GitHub Pages

- **Date:** 2026-12-23
- **Status:** Draft, awaiting owner approval
- **Scope:** A custom Astro site for the documents, their conversion to MDX, and the checks and instructions that change

## Contents

<!-- toc -->
- [Intent](#intent)
- [Goals](#goals)
- [Non-goals](#non-goals)
- [Anti-goals](#anti-goals)
- [Approaches](#approaches)
- [Design](#design)
  - [Stack](#stack)
  - [Where things live](#where-things-live)
  - [What converts](#what-converts)
  - [Site structure](#site-structure)
  - [Look](#look)
  - [Checks](#checks)
  - [Deployment](#deployment)
  - [Instructions and guides](#instructions-and-guides)
  - [Order of work](#order-of-work)
  - [Known limits and risks](#known-limits-and-risks)
- [Proof](#proof)
- [Left to the builder](#left-to-the-builder)
<!-- tocstop -->

## Intent

The repository holds about 255 documents and a million words, and more are coming.
Read as files on GitHub they are hard to move between, hard to search, and give a newcomer no place to start.

The owner wants a site where anyone can learn what Rustalgia is, what it must do, and how it is built.
It must be easy to move around and a pleasure to look at, and it is a personal project with no deadline,
so the owner wants creative control of the site and not a ready-made theme.

All other document work pauses until this is finished.
Success is that work then resumes on the new footing with nothing left to migrate.

Items marked **(call)** were decided by the design author.
Everything else was decided by the owner in conversation on 2026-12-23.

## Goals

- Every document under `docs/` is a page on a public GitHub Pages site, deployed from `main`.
- A reader can reach any document by search, by the navigation, or by links, and can move section to section in a page.
- The landing page says what the project is and how the documents are laid out.
- Every page whose document has a status shows it, so a reader knows what is current.
- The documents are MDX, and every check that gated a Markdown document gates the MDX one.
- A document that does not build into a page cannot reach `main`.
- The Claude instructions, templates, contracts, and guides describe the new layout,
  so an agent's next document is right.

## Non-goals

- Rendering the documents on github.com.
  MDX shows there as source text; the owner accepted this.
- Starlight or any other ready-made documentation theme.
- Writing our own renderer for Mermaid, search, or syntax highlighting.
  Third-party tools do these jobs.
- Changing what any document says.
  The conversion changes syntax and layout only.
- A preview site for each pull request.
- A custom domain, analytics, comments, or versioned documentation.

## Anti-goals

- A document that passes every check and still fails to build, or builds into a page with a dead link.
- A list, count, or table of contents that is kept by hand, has no check, and can go stale.
- Documents that an agent cannot write without knowing the site's code, such as ones that import components.
- A check that was dropped or loosened to make the conversion pass.
- Work resuming while some documents are still Markdown and some MDX.

## Approaches

Three ways to build it were weighed.

| Approach | Trade-off |
|---|---|
| Site first, convert after | The build exists first, so it tests every converted file. Small pull requests. |
| Convert first, then build | The conversion runs with nothing compiling its output, so MDX errors surface late. |
| Move the documents into the site | Astro's standard layout, but every path in the instructions and checks breaks. |

The owner chose to pause all other work and do everything now, and asked which approach best fits that.
**(call)** The first one, run to completion in one stretch: build the site on the Markdown files as they are,
then convert every document in one pass, then switch the checks and the instructions.
With work paused, the first approach loses its only cost, the period where both formats exist.
The third is kept as the fallback if the spike shows that `docs/` cannot be read in place.

## Design

### Stack

| Job | Tool | Note |
|---|---|---|
| Site framework | Astro, current major version | Content collections read `docs/` in place |
| Documents | MDX through Astro's MDX integration | |
| Search | Pagefind, through its maintained Astro integration | Index built after the site build |
| Mermaid | `astro-mermaid` | Draws in the browser and redraws when the mode changes |
| Code highlighting | Astro's built-in highlighter | |
| Hosting | GitHub Pages, deployed by GitHub Actions | Free for a public repository |

These facts were checked against the tools' official documentation and package pages on 2026-12-23:

- Astro 7 has its own Markdown engine.
  A plugin written for the older remark and rehype engine works only if the site switches back to that engine.
  **(call)** Prefer tools that support the new engine, and write small plugins of our own where none exists.
- The build-time Mermaid plugin, `rehype-mermaid`, has had no release since 2024,
  and its dark mode cannot follow a manual toggle.
  **(call)** That is why Mermaid draws in the browser.
  A diagram that does not parse is still caught before merge, by the existing merman check.
- Astro does not turn a relative link between two documents into a site address.
  **(call)** A small plugin of our own does it; the one published plugin is experimental.

The owner asked that third-party tools carry as much as they can.
The layout, the components, and the styling are ours.

### Where things live

- **(call)** The site's code is in `site/` at the repository root.
- The documents stay in `docs/`.
  No document moves to another folder.
- **(call)** Node and the package manager install through mise, with versions locked like every other tool.
  The site's own lockfile is committed.
- Only the site's source is committed.
  Its installed packages, its caches, and its built output are ignored by git;
  the build runs locally on demand and in GitHub Actions on every merge to `main`.
- `mise install` also installs the site's packages, so the hooks work on a fresh clone.
- **(call)** `site/` is licensed as code, GPL-3.0-or-later, by an entry in `REUSE.toml`.
  The documents keep their dual licence.

### What converts

Every file under `docs/` becomes `.mdx`, in one pass, by a script that is run once and not kept.

| Today | After | Reason |
|---|---|---|
| `<name>.md` | `<name>.mdx` | The owner chose MDX in the documents themselves |
| `README.md` folder guide | `index.mdx` | **(call)** It becomes the page for its folder |
| `_template.md` | `_template.mdx` | Still copied to start a document; not published as a page |
| `<!-- comment -->` | `{/* comment */}` | MDX has no HTML comments |
| `<placeholder>` and `{` in prose | Escaped, or put in code | MDX reads them as components and expressions |
| `<https://example.org>` | `[text](https://example.org)` | MDX has no autolinks |
| Link to `other.md` | Link to `other.mdx` | Links still point at files, so the link check still works on sources |
| The "Contents" section and its `toc` markers | Removed | **(call)** The site draws the outline from the headings |

These files stay Markdown, because GitHub reads them by name: the root `README.md`, everything under `.github/`,
`.claude/CLAUDE.md`, and the licence files.
The root README gains a link to the site.

- **(call)** Folder guides keep their tables and their wording.
  The contracts task already checks those tables against the files, so they cannot go stale,
  and they hold text that no field could rebuild, such as what each ADR decides.
  Those checks stay as they are.
- **(call)** Designs and plans keep their metadata lines under the title and gain no frontmatter.
  The status words have no row for them, and adding one is not part of this work.
- **(call)** Each document keeps its title heading as well as its `title` field.
  The contracts and the Markdown linter depend on both, and the page prints the title once.
- **(call)** Documents import nothing.
  The layout hands a short, fixed list of components to every document.
  The list starts empty and grows only when a document needs one.

### Site structure

The owner approved a wireframe of three layouts on 2026-12-23: the landing page, a document page, and an index page.

**Navigation** follows a learner's path, not the folder tree.
The top bar has six entries, and each opens a dropdown that stops at its second level.
The owner prefers the dropdown but does not require it; drop it if it cannot be made to work well on a phone.

| Top bar | Holds |
|---|---|
| Overview | What the project is, and the guide to the documents |
| Requirements | `requirements/`, by category and sub-category |
| Architecture | `architecture/`, and `adr/` as "Decisions" |
| Research | `research/topics/`, `research/emulators/`, `research/spikes/` |
| Project | `roadmap/`, `designs/`, `plans/`, `playbooks/` |
| Glossary | `glossary/` |

**(call)** A page's address mirrors its path under `docs/`, so only the navigation is curated.
There is one exception: the landing page is the site's root and is part of the site's code,
so the guide to the documents, `docs/index.mdx`, is published at `/guide/` and sits under "Overview".

The wireframe was a throwaway and is not kept; this section is the whole specification of the layouts.

**Landing page**, top to bottom:

1. The banner from the README, the one-line description, a "planning phase" tag, and two buttons.
2. The learner's path as five cards, each linking to its section: "What it is" to Overview,
   "What it must do" to Requirements, "How it is built" to Architecture, "Why" to Research,
   and "How the work is run" to Project.
3. A count of documents of each type, each linking to that type's index page.
4. Progress, drawn from the checkboxes in the roadmaps.
5. Recently changed documents, with their status.
6. The consoles in scope, as tiles grouped by maker, each linking to its requirement.
   **(call)** The site's code holds the list of requirement ids, with a display name and a maker for each.
   The build fails if a listed id does not exist,
   and if a requirement in `consoles-and-models/` is neither listed nor named as "not a console".
7. A footer: how the documents are written, the licence, the repository, and what the status words mean.

**Document page:**

- A top bar with the six entries, search, the light and dark toggle, and a link to the repository.
- A left sidebar listing the current top-bar section only.
- Breadcrumbs, the status badge, the date, and a link to the file on GitHub.
  A folder guide, a design, or a plan has no status field and shows no badge.
- A sticky outline on the right that marks the section being read.
  On a narrow screen it folds into a menu.
- "Cited by" at the foot: the documents that link to this one.
- Previous and next links.
- A glossary term shows its definition when the pointer rests on it.

**Index pages** exist for requirements, decisions, research notes, and roadmaps.
Each is a table built from frontmatter that can be filtered by status and by text.

**Search** opens from the top bar and from a key press.
An identifier such as `REQ-0042` or `0009` must find its document as the first result.

Everything the site's own code lists, counts, or links is generated at build time.

### Look

- Two modes of one scheme, both taken from the banner.
  "Warm paper" is light: a cream page, indigo text, rust-orange actions, purple accents.
  "Cozy night" is dark: an indigo page, cream text, orange actions, gold titles.
- Warm paper is designed first and is the default.
  A reader whose system asks for dark gets Cozy night, and the toggle overrides either and is remembered.
- **(call)** Headings and the logo use a retro display typeface; body text uses a plain, highly readable one.
- **(call)** Status colours are the same in both modes: green for `approved`, gold for `draft` and `provisional`,
  grey for `superseded`, `retired`, and `completed`, red for `rejected`.
- The builder shows the owner the styled landing page and one styled document page before the look is finished.
  The owner said that styling is the first thing people notice, so the look is the owner's to accept.

Starting colours, to be tuned:

| Role | Warm paper | Cozy night |
|---|---|---|
| Page | `#fbf5e6` | `#1b1533` |
| Panel | `#f5ecd6` | `#241c44` |
| Text | `#2a2140` | `#efe9dc` |
| Action | `#c8501a` | `#ff7a2f` |
| Accent | `#5b3f9e` | `#ffc94a` |

### Checks

Every existing check keeps its owner and its rule; only the files it reads change.
A trial on 2026-12-23 ran rumdl, Vale, typos, lychee, mdschema, and merman on an MDX copy of one ADR,
and all six read it.
That was one file, so each check is proven again on the whole set.

| Check | Change |
|---|---|
| rumdl format and lint | Reads `.mdx`; the "Contents" rule, MD073, is switched off |
| Line length | Reads `.mdx` |
| merman | Reads `.mdx` |
| Contracts | Filename patterns become `.mdx` and `index.mdx`; the "Contents" rule goes; every other rule stays |
| Vale, typos | Confirmed to treat `.mdx` as Markdown, not as plain text |
| lychee | Reads `.mdx` sources, and also the built site |
| REUSE | Covers `site/` |
| Lefthook | Every `*.md` pattern gains `*.mdx` |

New checks, each a mise task run by the hooks and by CI like the others:

| Check | Catches |
|---|---|
| Site build | A document that is not valid MDX, or frontmatter the site cannot read |
| Type check of the site's code | Errors in components and plugins |
| Links in the built site | A rewritten link or anchor that leads nowhere |
| Format and lint of the site's code | Style drift; one tool owns each rule |
| MDX syntax of each staged document | The same errors as the site build, at commit and in a moment |

- The site build joins the `needs` list of the `gate` job, so it is required to merge.
- **(call)** The build runs at push and in CI, not at commit, because it is too slow for a commit hook.
- The formatters and linters for the site's code, and for MDX, are the best available for each kind of file.
  Being already installed here, or being easier to set up, is not a reason to choose a tool.
  The plan names each choice with the alternatives it was weighed against.
- Dependabot watches the site's packages.

### Deployment

- A new workflow builds the site and deploys it to GitHub Pages on every push to `main`.
- Actions are pinned by commit, and the workflow passes actionlint and zizmor like the others.
- The site is served under the repository's name as a path,
  so every generated link and the search index carry that prefix.
- The owner sets the Pages source to "GitHub Actions" in the repository settings; the builder cannot.

### Instructions and guides

These change in the same pull request as the conversion, so they are never out of step with the files:

- `.claude/CLAUDE.md`: file names, the template name, and the rule that a document must build.
- `.claude/hooks/source-guard.sh` and its test: the path to ADR 0006.
- The guide to the documents: the conventions for MDX, the end of the "Contents" section,
  and how folder guides work now.
- Every `_template.mdx`: its copy instructions.
- The mdschema contracts and the contracts task.
- The root README, `CONTRIBUTING.md`, and the pull request template, where they name files or tasks.
- The shared run configurations in `.openidea/`.

This design and the existing designs and plans are converted with everything else.

### Order of work

1. A spike, thrown away afterwards, that settles the open points below.
2. The site, built on the Markdown files as they are, and deployed.
3. The conversion of every document, with the checks, contracts, templates, and instructions, in one pull request.
4. The features that depend on the conversion, and the final look.
5. The owner accepts the look, and document work resumes.

The spike must answer:

- Does Astro read MDX, images, and links from `docs/` while the site is in `site/`?
- Does our link plugin produce correct addresses under the repository's path prefix?
- Does search rank an identifier's own document first?
- Do all 51 files with Mermaid diagrams draw in both modes?

### Known limits and risks

- **The banner shows other companies' characters.**
  It is already public in the README, and the landing page makes it more prominent.
  This is recorded as a legal risk.
  The owner proposed the banner for the landing page and approved the wireframe that shows it, so it is the hero.
  If the owner later drops it, a new hero, a new logo, and a palette with another source are new work.
- A Mermaid diagram that parses but draws badly is not caught by any check.
- github.com shows the documents as source,
  so a reviewer reads a pull request's prose in the diff or builds the site locally.
- The site's packages are a new kind of dependency for the repository, with their own updates to review.

## Proof

- Each changed check is fed a deliberately broken MDX sample and must reject it.
- A document with invalid MDX fails the site build, and a pull request with that failure cannot merge.
- A document linking to a file that does not exist fails the link check, on the source and on the built site.
- After the conversion, the count of pages on the site equals the count of documents under `docs/`, less the templates.
- No document's prose changed: a comparison of the text before and after shows only the changes listed in this design.
- Searching for `REQ-0042`, `0009`, and `R2-10` returns each one's document first.
  The owner runs this test.
- `mise run check` passes on `main` after the last pull request.

## Left to the builder

- The package manager.
- Which formatters and linters to use, under the rule in "Checks".
- The typefaces, within the rule in "Look", and the final colour values.
- How backlinks, the glossary hover, and the roadmap progress are computed.
- The wording of the landing page, drawn from the README.
- Whether the conversion script handles every case or leaves a few files to fix by hand.
- Cache locations and the matching `.gitignore` entries.
- How the pull requests are split within each step of the order of work.
