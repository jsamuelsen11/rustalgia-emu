# Requirements

## Purpose

This folder holds Rustalgia's requirements, one to a file.
Together they say what Rustalgia must do, and how a release of it is verified.
A requirement says what; how it is done is design, in the ADRs and the design of each wave.

The [requirements roadmap][roadmap] plans which files are written, and in what order.
This guide holds the rules every file follows, and the index of every file by category.

## Layout

Every file sits at the top of this folder, named `REQ-NNNN-<slug>.md`, and starts from [`_template.md`](_template.md).
There are no subfolders: a file's category and sub-category, its home, are in its frontmatter,
so moving a requirement to another home changes one field and never its path.

### Index

The index lists every requirement under its sub-category, so a reader finds all of one sub-category in one table row.
The pull request that adds a file, or changes its sub-category, updates its row,
and `mise run lint:contracts` fails when a file's `subcategory` is not in the index, sits under another category,
or the index does not list the file.
Each table gives a sub-category's name, the value its files carry in `subcategory`, the roadmap item that writes it,
and its files.
A sub-category with more files than one row holds goes on in the next row, which repeats only the value.

#### Emulation

`category: emulation`.
What the emulated machines must do.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Consoles and models | `consoles-and-models` | RQ1-01 | [REQ-0001](REQ-0001-play-a-game-with-no-set-up.md), [REQ-0002](REQ-0002-join-a-console-to-another.md), [REQ-0003](REQ-0003-play-a-game-from-a-disc.md), [REQ-0004](REQ-0004-show-every-screen-of-a-console.md) |
| | `consoles-and-models` | | [REQ-0005](REQ-0005-emulate-the-game-boy.md), [REQ-0006](REQ-0006-emulate-the-game-boy-color.md), [REQ-0007](REQ-0007-emulate-the-game-boy-advance.md), [REQ-0008](REQ-0008-emulate-the-nes.md) |
| | `consoles-and-models` | | [REQ-0009](REQ-0009-emulate-the-sg-1000.md), [REQ-0010](REQ-0010-emulate-the-master-system.md), [REQ-0011](REQ-0011-emulate-the-game-gear.md), [REQ-0012](REQ-0012-emulate-the-ds.md) |
| | `consoles-and-models` | | [REQ-0013](REQ-0013-emulate-the-snes.md), [REQ-0014](REQ-0014-emulate-the-genesis.md), [REQ-0015](REQ-0015-emulate-the-nintendo-64.md), [REQ-0016](REQ-0016-emulate-the-3ds.md) |
| | `consoles-and-models` | | [REQ-0017](REQ-0017-emulate-the-ps1.md), [REQ-0018](REQ-0018-emulate-the-sega-cd.md), [REQ-0019](REQ-0019-emulate-the-32x.md), [REQ-0020](REQ-0020-emulate-the-saturn.md) |
| | `consoles-and-models` | | [REQ-0021](REQ-0021-emulate-the-dreamcast.md), [REQ-0022](REQ-0022-emulate-the-psp.md), [REQ-0023](REQ-0023-emulate-the-gamecube.md), [REQ-0024](REQ-0024-emulate-the-ps2.md) |
| Processors, memory and timing | `processors-memory-and-timing` | RQ2-01 | None yet |
| Picture | `picture` | RQ2-02 | None yet |
| Sound | `sound` | RQ2-02 | None yet |
| Accessories | `accessories` | RQ2-02 | None yet |
| Game files and firmware | `game-files-and-firmware` | RQ2-16 | None yet |
| Each console's own needs | `console-own-needs` | RQ2-20 | None yet |

#### Features

`category: features`.
What a player can do with a game.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| States and saves | `states-and-saves` | RQ2-03 | None yet |
| Starting and controlling a game | `starting-and-controlling` | RQ2-04 | None yet |
| Controls | `controls` | RQ2-04 | None yet |
| Speed | `speed` | RQ2-04 | None yet |
| Library | `library` | RQ2-04 | None yet |
| Rewind, run-ahead and replay | `rewind-run-ahead-and-replay` | RQ2-05, RQ2-21 | None yet |
| Cheats and tools | `cheats-and-tools` | RQ2-05, RQ2-21 | None yet |
| Achievements | `achievements` | RQ2-05, RQ2-21 | None yet |
| Online play, links and sync | `online-play-links-and-sync` | RQ2-05, RQ2-21 | None yet |
| Picture enhancements | `picture-enhancements` | RQ2-05, RQ2-21 | None yet |

#### Data and storage

`category: data-and-storage`.
What Rustalgia keeps for the player, where, and how it stays safe.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Where things live | `where-things-live` | RQ1-05 | None yet |
| Reaching the player's files | `reaching-the-players-files` | RQ1-05 | None yet |
| Missing, moved and damaged files, and full or removed storage | `missing-and-damaged-files` | RQ1-05 | None yet |
| Lasting data and caches | `lasting-data-and-caches` | RQ1-05 | None yet |
| Backup, and moving data in and out | `backup-and-moving-data` | RQ1-05 | None yet |
| How settings are layered | `settings-layers` | RQ2-11 | None yet |
| Defaults, resetting, and settings across an update | `settings-defaults` | RQ2-11 | None yet |
| Settings of a console | `console-settings` | RQ2-11 | None yet |
| Telling which game a file is, and what kind of save it uses | `game-identity` | RQ2-12 | None yet |
| Data about particular games | `game-data` | RQ2-12 | None yet |
| Memory cards and a console's own storage | `memory-cards-and-console-storage` | RQ2-12 | None yet |

#### Player experience

`category: player-experience`.
How Rustalgia must feel to use, as outcomes that can be measured.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Accessibility | `accessibility` | RQ2-06 | None yet |
| Language | `language` | RQ2-06 | None yet |
| Responsiveness | `responsiveness` | RQ2-07 | None yet |
| Getting into a game | `getting-into-a-game` | RQ2-07 | None yet |
| Operating it by controller, touch, and television remote | `operating-it` | RQ2-07 | None yet |
| Never losing progress | `never-losing-progress` | RQ2-07 | None yet |
| Errors and recovery | `errors-and-recovery` | RQ2-07 | None yet |
| Diagnostics and support | `diagnostics-and-support` | RQ2-07 | None yet |

#### Platforms

`category: platforms`.
Where Rustalgia runs, the floors it keeps, and how it behaves on each host.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Supported devices | `supported-devices` | RQ1-02 | None yet |
| Speed floors | `speed-floors` | RQ1-02 | None yet |
| Memory, size and idle floors | `memory-size-and-idle-floors` | RQ1-02 | None yet |
| Which consoles a 1 GB television build carries | `television-build-consoles` | RQ1-02 | None yet |
| What one optional host needs alone | `optional-hosts` | RQ1-02 | None yet |
| The same on every host | `same-on-every-host` | RQ1-02 | None yet |
| The app's life cycle | `life-cycle` | RQ2-13 | None yet |
| Heat and low memory | `heat-and-low-memory` | RQ2-13 | None yet |
| Showing the picture | `showing-the-picture` | RQ2-17 | None yet |
| Graphics that differ by device | `graphics-by-device` | RQ2-17 | None yet |
| Sound devices | `sound-devices` | RQ2-17 | None yet |

#### Release and distribution

`category: release-and-distribution`.
How a release is verified, made, and brought to a user.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Verifying a release | `verifying-a-release` | RQ2-10 | None yet |
| The release process | `release-process` | RQ2-10 | None yet |
| Store builds | `store-builds` | RQ2-14 | None yet |
| Installing and updating | `installing-and-updating` | RQ2-14 | None yet |

#### Testing

`category: testing`.
What the tests and measurements themselves must do.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| The accuracy gate | `accuracy-gate` | RQ2-08 | None yet |
| Determinism checks | `determinism-checks` | RQ2-08 | None yet |
| Performance measurement | `performance-measurement` | RQ2-08 | None yet |
| What runs on each change and before a release | `what-runs-when` | RQ2-15 | None yet |
| Device coverage | `device-coverage` | RQ2-15 | None yet |
| Hostile input | `hostile-input` | RQ2-15 | None yet |
| Test content | `test-content` | RQ2-15 | None yet |
| Kinds of test | `kinds-of-test` | RQ4-01 | None yet |
| Tests for every console, and for some | `console-tests` | RQ4-02 | None yet |

#### Project and engineering

`category: project-and-engineering`.
Rules on how the code is written, where it comes from, and how the project is run.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Code rules | `code-rules` | RQ2-09 | None yet |
| Dependencies and the toolchain | `dependencies-and-toolchain` | RQ2-09 | None yet |
| Licences and copied code | `licences-and-copied-code` | RQ2-09 | None yet |
| What may be read | `what-may-be-read` | RQ2-18 | None yet |
| Who wrote what | `who-wrote-what` | RQ2-18 | None yet |
| The checks that guard both | `guarding-checks` | RQ2-18 | None yet |
| Contributions | `contributions` | RQ2-19 | None yet |
| Money, hosting, and takedown requests | `money-hosting-and-takedowns` | RQ2-19 | None yet |
| How a document cites and states what was verified | `citing-and-verifying` | RQ2-19 | None yet |

#### Legal, privacy and security

`category: legal-privacy-and-security`.
Limits on the whole product.

| Sub-category | `subcategory` | Item | Files |
|---|---|---|---|
| Legal limits | `legal-limits` | RQ1-03 | None yet |
| Privacy | `privacy` | RQ1-04 | None yet |
| Security | `security` | RQ1-04 | None yet |
| What a network feature may send, and how a peer is trusted | `network-features` | RQ1-04 | None yet |

## Conventions

### Ids and filenames

- **An id is `REQ-NNNN`, the next unused number,** and says nothing about the category.
  So a requirement keeps its id when its home changes.
- **An id is fixed once its file is on `main`.**
  A pull request takes the next ids unused on `main`; if another pull request merges the same ids first,
  the later one renumbers its own files before it merges.
- **An id is never reused,** even for a file that is `rejected` or `retired`.
- **The filename never changes once merged,** even when the title does, so that links to it keep working.
  The slug is a short form of the first title.

### What a file records

Each file records where it belongs in its frontmatter, and what it rests on in its text.

| Field or place | Holds |
|---|---|
| `category` | One of the nine categories, as the index gives it |
| `subcategory` | One sub-category of that category, as the index gives it |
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
Adding, splitting, or renaming one changes its index row and the `subcategory` of each of its files.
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
