# Requirements

## Purpose

This folder holds Rustalgia's requirements, one to a file.
Together they say what Rustalgia must do, and how a release of it is verified.
A requirement says what; how it is done is design, in the ADRs and the design of each wave.

The [requirements roadmap][roadmap] plans which files are written, and in what order.
This guide holds the rules every file follows, and the categories; each category's guide lists its sub-categories.

## Layout

A requirement sits in the folder of its category, and within it in the folder of its sub-category:
`<category>/<subcategory>/REQ-NNNN-<slug>.md`, started from [`_template.md`](_template.md).
The folder names are the values of the file's `category` and `subcategory`,
which the file also carries in its frontmatter (the owner's decisions of 2026-12-22 and 2026-12-23).

| Category | What it holds |
|---|---|
| [`emulation`](emulation/README.md) | What the emulated machines must do |
| [`features`](features/README.md) | What a player can do with a game |
| [`data-and-storage`](data-and-storage/README.md) | What Rustalgia keeps for the player, where, and how it stays safe |
| [`player-experience`](player-experience/README.md) | How Rustalgia must feel to use, as outcomes that can be measured |
| [`platforms`](platforms/README.md) | Where Rustalgia runs, the floors it keeps, and how it behaves on each host |
| [`release-and-distribution`](release-and-distribution/README.md) | How a release is verified, made, and brought to a user |
| [`testing`](testing/README.md) | What the tests and measurements themselves must do |
| [`project-and-engineering`](project-and-engineering/README.md) | How the code is written, where it comes from, and how the project is run |
| [`legal-privacy-and-security`](legal-privacy-and-security/README.md) | Limits on the whole product |

### Guides

Every folder has a guide, so a reader finds a sub-category's requirements in one list.

- **A category's guide lists its sub-categories:** each one's name, its folder, the roadmap item that writes it,
  and a link to its guide once it has one.
- **A sub-category's folder is made with its first requirement,** and brings its guide in the same pull request;
  the category guide's row then links to it.
- **A sub-category's guide lists its requirements,** each by id and title.
  The pull request that adds a requirement adds its row.
- **A folder has no limit on how many requirements it holds.**
  A sub-category that grows too large is split in a pull request of its own, started by the owner.

`mise run lint:contracts` fails a requirement whose `category` or `subcategory` differs from its folders,
whose sub-category is not a row of its category's guide, or whose folder's guide is missing or does not list it.

## Conventions

### Ids and filenames

- **An id is `REQ-NNNN`, the next unused number,** and says nothing about the category.
  So a requirement keeps its id when its home changes.
- **An id is fixed once its file is on `main`.**
  A pull request takes the next ids unused on `main`; if another pull request merges the same ids first,
  the later one renumbers its own files before it merges.
- **An id is never reused,** even for a file that is `rejected` or `retired`.
- **The filename never changes once merged,** even when the title does, so that links to it keep working.
  A file that moves to another home keeps its filename and moves to that home's folder;
  the pull request that moves it fixes every link to it, and the link check catches one it misses.
  The slug is a short form of the first title.

### What a file records

Each file records where it belongs in its frontmatter, and what it rests on in its text.

| Field or place | Holds |
|---|---|
| `category` | One of the nine categories, the name of the file's category folder |
| `subcategory` | One sub-category of that category, as its guide gives it; the name of the file's folder |
| `seeds` | The seeds of [R6-04][r604] the file comes from, such as `[F-01]`; left out when it comes from none |
| "Rationale" | A last line that starts `Source:` and links what the need rests on |

- **A requirement need not come from a seed.**
  The owner, an item, or later work may raise a need that no seed or research note holds;
  its file leaves `seeds` out and says what it rests on in its `Source:` line (the owner's decision of 2026-12-21).
- **A seed can lead to several files,** where it holds more than one need, and each lists it.
  Seeds merged into one file are all listed in it.
  A seed that is turned down is in no file; the pull request of its item records why.
- **A source is** a research note, a roadmap item, another requirement, or the owner's decision.
  A seed's file cites the notes behind the seed, as R6-04 gives them, not R6-04 alone.
- **A file that no research note supports says so** in the same line, beside any other source: "Source:
  no research note; the project's judgement", or "…; the owner's decision of" a day.
  Its pull request puts each such file to the owner by name.
- **An owner's decision is cited in words, with its day,** and not as a link to an issue.
  The file says what was decided, and "Notes" says which research note or ADR it departs from, if any.
  The pull request lists the decision under "Decisions for you", and the owner's merge of the approval is its record.
  A decision that is hard to reverse or that shapes later work also has an ADR, which "Notes" names.
  An issue is for a question that is still open.
- **A file never rests on an ADR, a guide, or a check** to say what is required.
  It may name one in "Notes" as where the rule is also held.
  Other documents cite requirements, not the reverse, unless a special need comes up.

### What counts as a requirement

A requirement says what the system must do, or a limit that the system or the project must keep.

**The test:** if two different designs could both satisfy the statement, it is a requirement.
If the statement picks the design, it is not; it is design, and belongs to stage 2.
A rule that an ADR or a check already holds is still written here, if it passes the test.

Three seeds, as worked examples.
They show the test; the item that owns each seed decides its file.

- **P-01 passes as it stands.**
  "Rustalgia must make no network request in a default session."
  A program with no network code, and a program whose network features are all off by default, both satisfy it.
  It becomes one file, in `legal-privacy-and-security`, `privacy`.
- **A-05 holds two needs, and says how.**
  "Settings must be split into those that change emulation and those that do not,
  and the first must travel with every state, replay, and netplay session."
  How settings are split is a design; the needs behind it are two, so it becomes two files.
  The first: "Rustalgia must state, for every setting, whether it can change an emulated result,
  and a setting stated not to must never change one."
  The second: "Every recording of play, whether a state, a replay, or an online session,
  must carry the settings that can change its emulated results."
  The second names three records but is one need, that a recording reproduces its run, so it stays one file.
- **A-12 says how, and is rewritten as the need behind it.**
  "Crates must depend on one another only in the directions of the module map."
  Crates and a module map are a design, from [ADR 0021][adr21].
  The need is that a console can be added without changing what serves every console:
  "Adding a console must not require a change to any feature that serves every console."
  A layered workspace, a plug-in system, or one repository for each console could each satisfy it.
  The module map stays the design that meets it, in ADR 0021.

When a seed is rewritten, the file says so in "Notes", and the item opens an issue if no ADR records the how.
This guide reads each example; the item that owns the seed may decide otherwise.

### Where a requirement belongs

Each requirement has one home: the sub-category whose question it answers.
These rulings hold until a later one replaces them; the pull request that makes a ruling adds it here.

- **There is no category for the user interface.**
  What a player can do is a feature; what every interface must respect is player experience.
- **Testing holds only what tests and measurements themselves must do.**
  A requirement in another category says how it is checked, in its own acceptance criteria.
- **Input aids, such as turbo and holds, live under `controls`.**
- **A later feature's detail, from RQ2-21, lives in the same sub-category as the feature.**
- **What one console alone needs lives under `console-own-needs`,** even
  where a need of several consoles would live elsewhere, such as `accessories` or `showing-the-picture`.
- **What the first public release includes is not a requirement.**
  [P1-03][project] decides it from these files.
- **No requirement names a wave.**
  When a thing is built is a plan, and the development roadmap holds it.

The roadmap's [list of shared subjects][roadmap-shared] says which item holds what where two touch.

**Sub-categories change by pull request.**
A value is the sub-category's name in lower case with hyphens, shortened where the name is long.
Adding, splitting, or renaming one changes its row in the category's guide, its folder,
and the `subcategory` of each of its files.
A rename changes no meaning, so it adds no "Change log" line; moving a file to another home does.

### Links, and saying a thing once

- **A file links only to what it needs, never to what needs it.**
  "Dependencies" lists the requirements this one depends on, each with one line on why.
  To find what depends on a file, search this folder for its id.
- **A `low` requirement names the one `high` requirement it serves,** as the first line of "Dependencies":
  "Serves `REQ-NNNN`: …", with the id linked to its file.
- **Until the `high` file exists, the line names its seed instead.**
  The item that writes the `high` file replaces each such seed with the link.
  That is the one edit adding a file makes to another file; it changes no meaning,
  so it sets no `date` and adds no "Change log" line.
  RQ3-01 fails any seed still standing in a "Serves" line.
- **A link is a relative Markdown link to the file,** so the link check catches a broken one.
- **A thing is said once.**
  Where two requirements would repeat the same words, one holds them and the other links to it.
  A term used by several goes in the [glossary][glossary], not in each file.

### Adding and changing a requirement

Requirements are [living documents][living]: edited in place, never replaced by a new file.
Only the owner approves, by merging.

- **Adding:** a new file with the next unused id, as `draft`, in any stage, in a normal pull request.
  If it was waiting for a decision, the same pull request marks its entry in the roadmap's list.
- **Changing:** the file is edited in place, whatever changes: its wording, a number, a criterion, or its priority.
  The change sets `date`, and adds a line to "Change log": the day, what changed, and why.
  The same pull request updates every document the change makes untrue.
- **Confirming:** a `provisional` requirement names, in its own text, the work that confirms it,
  and becomes `approved` when that work does.
  A check that recurs, such as one before each release, confirms it the first time it passes.
  If the work changes it, the file is changed as above.
- **Turning down and dropping:** the owner sets `rejected` on a file turned down,
  and `retired` on one that no longer applies.
  The file stays, and its id is never reused.

The "Change log" is a history, newest first, so its last line records the first version.
A fix of spelling or formatting adds no line.

[adr21]: ../adr/0021-divide-rustalgia-into-eleven-modules-with-a-shared-system-runtime-in-components.md
[glossary]: ../glossary/README.md
[living]: ../README.md#living-documents
[project]: ../roadmap/project.md
[r604]: ../research/topics/synthesis/R6-04-seed-requirements.md
[roadmap]: ../roadmap/requirements.md
[roadmap-shared]: ../roadmap/requirements.md#the-items
