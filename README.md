# Rustalgia-EMU

<!-- Badges go here, above the banner. -->

![Rustalgia: a multi-console emulator written in Rust](docs/assets/banner.webp)

🦀 Rustalgia is an open-source, Rust-powered, multi-console emulator bringing generations of gaming back to life.
Built with a focus on accuracy, performance, modular architecture, and cross-platform support.
Relive the classics, rewritten in Rust. 🎮

Rustalgia is not affiliated with or endorsed by any console maker.
The names of the consoles belong to their owners.

Read the documents on the site, at <https://jsamuelsen11.github.io/rustalgia-emu/>.
They are MDX files, and GitHub shows those as source text.

## Status

Rustalgia is in its planning phase.
The repository holds documentation and the tooling that checks it; there is no emulator code yet.

## Repository layout

The [documentation guide](docs/index.mdx) explains the document types, their structure, and their status values.

| Path | Holds |
|---|---|
| `docs/glossary/` | What the documents mean by their terms of art |
| `docs/research/topics/` | Studies of policy, systems, techniques, hosts, and the Rust stack, grouped by subject |
| `docs/research/emulators/` | Studies of existing emulators, grouped by maker |
| `docs/research/spikes/` | Reports on throwaway experiments |
| `docs/requirements/` | One requirement per file, named `<category>/<subcategory>/REQ-NNNN-<slug>.mdx` |
| `docs/adr/` | Architecture decision records, named `NNNN-<slug>.mdx` |
| `docs/architecture/` | Overviews of the system, or of one part of it, that explain the ADRs, named `<name>.mdx` |
| `docs/playbooks/` | The steps for tasks that are done more than once, named `<slug>.mdx` |
| `docs/roadmap/` | Roadmaps, starting with the [project roadmap](docs/roadmap/project.mdx) |
| `docs/designs/` | Designs for work on the repository itself |
| `docs/plans/` | Implementation plans that carry out a design |
| `.config/` | Tool versions, tasks, git hooks, and every tool's configuration |
| `.claude/` | Project instructions for Claude Code, and the hook that blocks restricted sources |
| `.openidea/` | Shared OpenIDEA settings and run configurations for the mise tasks |
| `.github/` | CI workflows, Dependabot, issue and pull request templates, and contributor policies |

## Development

This repository uses [mise](https://mise.jdx.dev/) to install its tools and run its checks.
The only thing to install by hand is mise.

### Setup

```sh
mise install
```

This installs every tool at the version recorded in `.config/mise.lock` and installs the git hooks.

### Tasks

| Command | Does |
|---|---|
| `mise run fmt` | Rewrites files with every formatter |
| `mise run fmt:check` | Fails if a formatter would change a file |
| `mise run lint` | Runs every linter, including internal link checks |
| `mise run links` | Checks internal and external links |
| `mise run site` | Builds the site and checks its types, tests, markup, links, wording, and pages in a browser |
| `mise run site:browser` | Tests the built site in a browser; the first run downloads one of about 300 MB |
| `mise run site:preview` | Builds the site and serves it at `http://localhost:4321/rustalgia-emu/` |
| `mise run security` | Scans for secrets and audits the CI workflows |
| `mise run check` | Runs every pull request check except the title; it writes only ignored build output |
| `mise run pin` | Pins GitHub Actions to commit SHAs |
| `mise run label-pr` | Sets a pull request's labels; needs `GH_REPO` and `PR_NUMBER` |

Each tool also has its own task, such as `mise run lint:vale`.
Run `mise tasks` to list them.

### What gets checked

| Check | Tool |
|---|---|
| Markdown and MDX formatting and lint | rumdl |
| Markdown and MDX line length, including tables and code blocks | `lint:line-length` |
| MDX syntax, with no imports, expressions, or components | `lint:mdx` |
| Mermaid diagrams parse | merman |
| Document structure | mdschema, through `lint:contracts` |
| Prose | Vale |
| Spelling | typos |
| Links and heading anchors | lychee |
| YAML, JSON, and TOML formatting | dprint |
| Whitespace, line endings, and line length | editorconfig-checker |
| Shell scripts | shellcheck, shfmt |
| The site in a browser: accessibility, search, tables, menus, the outline, and glossary cards | Playwright with axe |
| The source guard's behaviour and the register's format | `lint:guard` |
| CI workflows | actionlint, zizmor |
| Secrets | betterleaks |
| Commit messages and pull request titles | committed |

No line in a tracked text file may be longer than 120 characters.

### Document structure

Every document under `docs/` is an MDX file and must match a structure contract.
The exemptions are `docs/designs/` and `docs/plans/`, which hold free-form design documents and plans.
A contract fixes the folder, the frontmatter fields, and the order of the sections for one type of document.
The contracts live in `.config/mdschema/`.

A document in the wrong folder, with a missing or extra section, or with an unknown frontmatter field fails the check.
A new type of document needs a new contract in the same change.

### Glossary terms on the site

The site links the first use of each [glossary](docs/glossary/terms.mdx) term on a page to its entry,
and shows the definition in a card.
No document marks a term itself.

Everyday words are left out by the list `EVERYDAY_WORDS` in `site/src/lib/glossary.ts`.
Add a new term to it when the documents use the word mostly in another sense, or on nearly every page.
A term that is renamed or removed in the glossary must change there too, or the build fails.

### Git hooks

| Hook | Runs |
|---|---|
| pre-commit | Formatters, then linters, then security scans, on the staged files |
| commit-msg | The commit message check |
| pre-push | `mise run check`, and a secret scan of the commits being pushed |

Formatters fix what they can and stage the result.
Do not skip the hooks with `--no-verify`; CI runs the same checks and blocks the merge.

### Commits and pull requests

Commit messages and pull request titles follow [Conventional Commits](https://www.conventionalcommits.org/),
with a lower-case subject of at most 72 characters:

```text
docs: add research note on cycle-accurate timing
```

Changes reach `main` through pull requests.
Pull requests are squash-merged, so the title becomes the commit on `main`.

### Working with Claude Code

AI agents write most of this repository, driven and reviewed by the owner.
Project instructions for Claude are in [`.claude/CLAUDE.md`](.claude/CLAUDE.md).

Recommended plugins:

| Plugin | Why |
|---|---|
| Superpowers | The brainstorm, plan, and build workflow behind `docs/designs/` and `docs/plans/` |
| Context7 | Current documentation for libraries and tools, used during technology research |
| GitHub | Pull requests, review threads, and repository settings from inside a session |

Superpowers is the one the repository's process depends on.
Install plugins with the `/plugin` command in Claude Code.

### Continuous integration

Each pull request runs the `format`, `lint`, `security`, `site`, and `pr-title` jobs.
`lint` checks internal links and heading anchors; it does not fetch external pages.
The `gate` job passes when all of them succeed, and it is the one check a merge requires.
A weekly job, `.github/workflows/links.yml`, checks external links,
so a site that refuses or times out never blocks a pull request.
Run `mise run links` to check them locally.

A push to `main` runs `.github/workflows/pages.yml`, which builds the site and deploys it to GitHub Pages.

A separate `label` job sets each pull request's labels: the kind of change from its title, the areas from its files,
`controls` when it touches `.github/`, `.config/`, or `.claude/`,
and `needs-owner` when its description lists a decision for the owner.
Run it by hand with `mise run label-pr`.

## License

Rustalgia is licensed under the GNU General Public License, version 3 or
(at your option) any later version (`GPL-3.0-or-later`).
See [LICENSE](LICENSE).
[LICENSE-EXCEPTIONS](LICENSE-EXCEPTIONS) adds a permission to convey Rustalgia through app stores,
and declines any trade mark right in the name.

The project's own documents, the source register, and the configuration are also available, at your option,
under the Creative Commons Attribution-ShareAlike 4.0 licence (`GPL-3.0-or-later OR CC-BY-SA-4.0`).
Quotations in the documents stay under their sources' terms.
[REUSE.toml](REUSE.toml) declares each file's licence in SPDX form, and `mise run lint:reuse` checks it.

The decisions are recorded in ADRs [0002](docs/adr/0002-license-under-gpl-3-0-or-later.mdx),
[0003](docs/adr/0003-permit-conveying-through-app-stores.mdx),
[0004](docs/adr/0004-take-contributions-on-the-outbound-licence.mdx),
and [0005](docs/adr/0005-dual-license-the-project-documents.mdx).
