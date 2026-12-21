---
title: Requirements roadmap
status: draft
date: 2026-12-20
---

# Requirements roadmap

## Contents

<!-- toc -->
- [Goal](#goal)
- [Scope](#scope)
  - [What counts as a requirement](#what-counts-as-a-requirement)
  - [How items work](#how-items-work)
  - [The categories](#the-categories)
  - [The items](#the-items)
  - [Checks that wait for hardware](#checks-that-wait-for-hardware)
  - [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree)
  - [How a requirement is added or changed](#how-a-requirement-is-added-or-changed)
- [Milestones](#milestones)
  - [Phase 0: ground rules](#phase-0-ground-rules)
  - [Phase 1: what Rustalgia is](#phase-1-what-rustalgia-is)
  - [Phase 2: what it does, and how well](#phase-2-what-it-does-and-how-well)
  - [Phase 3: the review](#phase-3-the-review)
  - [Requirements that wait](#requirements-that-wait)
- [Out of scope](#out-of-scope)
- [Risks and open questions](#risks-and-open-questions)
<!-- tocstop -->

## Goal

Every requirement that can be written now is a file in `docs/requirements/`, approved or provisional,
and every requirement that waits is listed here with what brings it back.
Together the files say what Rustalgia must do, and how a release of it is verified.
It matters because stage 2 checks the architecture against these files, and stage 3 plans the build from them.

## Scope

- The 106 seed requirements of [R6-04][r604], each turned into a file, merged with another, or turned down.
- What the seeds lack: the consoles themselves, the host platforms, most of security, licensing, the basics of play,
  the game library, and how a release is verified and made.
- The requirements that wait, with what brings each back.
- How a requirement is added or changed once it is written.

This roadmap is stage 1 of the [project roadmap][project], and its items carry the letter `N`.
A **seed** is a candidate from R6-04, named as R6-04 names it, such as `F-01`.
A **wave** and a **stage** mean what the project roadmap says they mean.
The **milestones** are R6-04's: the pilot core, the first playable build, the first phone build,
the first build for a television or the web, and the first public release.

### What counts as a requirement

A requirement says what the system must do, or a limit it must keep.
How the system does it is design, and belongs to stage 2 and to the design of each wave.

The test: if two different designs could both satisfy a statement, it is a requirement.
If the statement picks the design, it is not.
"Every control is reachable with a controller alone" is a requirement; the layout of a settings screen is not.

Two things follow.

- There is no category for the user interface.
  What a player must be able to do is a feature, and what every interface must respect is player experience.
- Some seeds fail the test, mostly among R6-04's architecture rules, which often say how.
  An item turns such a seed down and names the ADR that holds the rule.
  If no ADR holds it, the item opens an issue for stage 2.

What the first public release includes is also not a requirement.
It is a decision among the requirements, and [P1-03][project] makes it.

### How items work

- An item produces every requirement file of its sub-categories that can be written now, in `docs/requirements/`,
  each started from the [template][req-tpl].
  It may take more than one pull request; the last one ticks the item here.
- Writing now is the rule.
  A requirement waits only if no other requirement, check, or shared code depends on it;
  the item then adds it to [Requirements that wait](#requirements-that-wait).
- A seed that passes the test above becomes one file.
  The pull request lists every seed of the item with its file, or with the reason it was merged, split, or turned down.
- An item is done when each of its files is merged as `approved` or `provisional`, or as `rejected`,
  and its entries in the waiting list are current.
- A requirement whose check needs a machine the project lacks is written now and proposed as `provisional`.
  It names the run or the decision that confirms it;
  [Checks that wait for hardware](#checks-that-wait-for-hardware) lists them.
- [ADRs 0007 to 0018][adrs] are not taken as fixed.
  Where a seed and an ADR disagree, the pull request puts the question to the owner,
  the requirement is written as the owner decides, and an issue records what [P2-01][project] must then correct.
- A `low` requirement may name a `high` one whose file a later item writes; it cites the seed until then.
- An item starts only when the items it depends on are done.
  Work found to belong to a later stage is recorded as an issue.

### The categories

There are eight categories, each about one part of the system or one limit on all of it.
Each has sub-categories, and every requirement has its home in one sub-category.

| Category | What it answers |
|---|---|
| Emulation | What the emulated machines must do |
| Features | What a player can do with a game |
| Player experience | How Rustalgia must feel to use, as outcomes that can be measured |
| Platforms | Where Rustalgia runs, and the floors it keeps on each device |
| Release and distribution | How a release is verified, made, and brought to a user |
| Testing | What the tests and measurements themselves must do |
| Project and engineering | Rules on how the code is written and where it comes from |
| Legal, privacy and security | Limits on the whole product |

### The items

A sub-category expected to pass about twelve files has an item of its own, so that no review grows too large.
The rest of a category is one item, or two where it would otherwise pass about twenty files.
N1-01 is the exception: its files are one for each console, alike in form, and it may take a pull request for each wave.
"Seeds" counts the seeds of R6-04 that fall in the item, and "Files" is an estimate of what the item produces.

| Item | Category | The item | Seeds | Files |
|---|---|---|---|---|
| N1-01 | Emulation | Consoles and models | 1 | 28 |
| N1-02 | Platforms | All of it | 11 | 20 |
| N1-03 | Legal, privacy and security | Legal limits | 10 | 17 |
| N1-04 | Legal, privacy and security | Privacy and security | 4 | 12 |
| N2-01 | Emulation | Processors, memory and timing | 11 | 15 |
| N2-02 | Emulation | Picture, sound, files and accessories | 5 | 20 |
| N2-03 | Features | States and saves | 8 | 13 |
| N2-04 | Features | Playing a game | 8 | 18 |
| N2-05 | Features | Rewind, cheats, online play and picture | 13 | 16 |
| N2-06 | Player experience | Accessibility and language | 10 | 13 |
| N2-07 | Player experience | Responsiveness and reliability | 10 | 15 |
| N2-08 | Testing | All of it | 5 | 10 |
| N2-09 | Project and engineering | All of it | 8 | 10 |
| N2-10 | Release and distribution | All of it | 2 | 12 |
| All | | | 106 | 219 |

The sub-categories of each item, the seeds in each, and what the seeds leave out:

- **N1-01, consoles and models.**
  Which consoles Rustalgia emulates, which models and regions of each, what it takes for one to count as running,
  and what a console that contains another must do (A-13).
  No seed says which consoles Rustalgia emulates.
  The item writes one requirement for each console of [R6-01][r601]'s seven waves,
  and one for each thing a later console asks of the shared code, such as playing from a disc or a second screen.
  The 3DS and the PSP are proposed as `provisional`; what confirms each is the owner's decision on its encryption,
  which R6-01 asks for.
- **N1-02, platforms.**
  - Supported devices: which phones, computers, and other hosts, and from which system versions.
    No seed.
  - Speed floors: Q-04 to Q-07.
    No seed states a desktop speed floor for waves 1 to 6; Q-05 only notes R6-02's desktop budget for the Dreamcast,
    3DS, and PSP.
  - Memory, size and idle floors: Q-12 to Q-16.
  - The same on every host: A-23 and A-24.
- **N1-03, legal limits.**
  What Rustalgia must never contain or do because of the law, and what its own licence asks of every build: P-05, P-06,
  P-08 to P-11, and P-14 to P-17.
  The seeds cover games, firmware, keys, makers' logos and services, dumping guides, and cheat lists.
  They miss the licence terms of a shipped build and names that are trade marks.
- **N1-04, privacy and security.**
  - Privacy: P-01, P-03, and P-04.
  - Security: P-02.
    No seed treats a file as untrusted input: a game, a state, a patch, or a cheat.
- **N2-01, processors, memory and timing.**
  What must hold of the emulated machine itself: the same result from the same input, several machines at once,
  a reference for every processor, and what a core lets a feature read or replay.
  A-01 to A-05, A-07, A-09, A-18, A-19, A-21, and A-22.
- **N2-02, picture, sound, files and accessories.**
  - Picture: what a console's video output must reproduce.
    No seed.
  - Sound: A-08.
  - Game files and firmware: which files Rustalgia reads, and how a game starts with or without firmware.
    F-12, P-07, P-12, and P-13.
  - Accessories: what the shared code needs for controllers and memory cards.
    No seed; a link between two machines is a feature, in N2-05.
- **N2-03, states and saves.**
  States, battery saves, and the promise that an old one still loads.
  F-01 to F-04, and A-14 to A-17.
  Seeds with homes elsewhere touch battery saves: A-16 here gives them a version, A-32 flushes one at a failure,
  and F-22 syncs them.
  None covers moving a save in or out by hand, or a save's safety when power or storage fails.
- **N2-04, playing a game.**
  - Starting and controlling a game: start from a file, pause, reset, and resume after a phone suspends the app.
    No seed; every other seed assumes these.
  - Controls: F-10, F-11, I-12, I-13, and I-15.
  - Speed: F-08 and I-14.
  - Library and settings: adding games, finding them, and changing settings.
    F-06.
- **N2-05, rewind, cheats, online play and picture.**
  - Rewind, run-ahead and replay: F-07, F-16, and F-17.
  - Cheats and tools: F-05, F-15, and F-19.
  - Achievements: F-18.
  - Online play, links and sync: F-13, F-14, and F-22.
  - Picture enhancements: F-09, F-20, and F-21.
- **N2-06, accessibility and language.**
  - Accessibility: I-01 to I-06, and I-16.
    The input aids R6-04 files with these, such as turbo and holds, have their home under controls in N2-04.
  - Language: I-09 to I-11.
    The seeds miss which languages ship.
- **N2-07, responsiveness and reliability.**
  - Responsiveness: Q-08 to Q-11, Q-18, and I-08.
  - Getting into a game: Q-17.
  - Operating it by controller, touch, and television remote: I-07.
  - Never losing progress: A-32.
  - Errors and recovery: A-31.
    The seeds give a failure message only for missing firmware, an encrypted image, and a mismatched state;
    none sets a general rule.
- **N2-08, testing.**
  - The accuracy gate: Q-01, Q-02, and A-30.
    No seed gives an accuracy aim for consoles graded Weak or for the PS2's graphics chip; W-12 holds that.
  - Determinism checks: A-06.
  - Performance measurement: Q-03.
  - Checks on real hardware: no seed.

  A requirement in another category says how it is checked.
  This category holds only what the tests and measurements themselves must do.
- **N2-09, project and engineering.**
  - Code rules: A-10 to A-12, A-25, and A-26.
  - Dependencies and the toolchain: A-27 to A-29.
  - Licences and copied code: the licences of dependencies, and code taken from elsewhere.
    No seed; A-27 covers only where a dependency is fetched from.

  A rule belongs here only if something can be checked against it; a schedule or a plan is not a requirement.
- **N2-10, release and distribution.**
  - Verifying a release: what must be shown before any release ships.
    No seed.
  - The release process: signing, versions, and what each build must carry.
    No seed.
  - Store builds: A-20.
  - Installing and updating: Q-19.

### Checks that wait for hardware

These requirements are written now, because the need is known and other work depends on it.
Only the check waits, so each is proposed as `provisional` and names its run, as [R6-05][r605] lists them.

| Run | Seeds whose check needs it | The machine arrives |
|---|---|---|
| The reference board | Q-04, Q-05, I-08 | Wave 1 |
| Test phones, and a Mac for the iPhone build | F-11, Q-06, Q-07, Q-15 to Q-17, A-20 | First phone build |
| The same | A-23, A-24, I-02, I-05 | First phone build |
| The same, for the phone half of a check | I-01, I-03, I-04, I-06, P-03 | First phone build |
| The latency rig | Q-08 | First phone build |
| A replay on four hosts, and frame hashes in CI | A-01 | First phone build; the workspace's CI |
| A television emulator at 1 GB, then a device | Q-12, Q-13 | First television build |
| A Play-certified phone | Q-19 | Before each Android release |

A check also needs its consoles to exist.
Q-05 is first checked in wave 2, Q-06 and Q-13 in wave 4, and Q-07 in wave 7, on a desktop too.
R6-05 gives no run for A-20; its place with the iPhone build is this roadmap's reading.

### Where a seed and an ADR already disagree

ADRs 0008 to 0018 were written after the seeds, and several say outright that a seed needs new words.
One comparison, made for this roadmap on 2026-12-20, found the cases below; each item checks its own seeds again.
"Stronger" means the ADR asks for more than the seed, and "narrower" that it asks for less.

| Seed | ADR | What differs | Item |
|---|---|---|---|
| F-12, P-13 | 0015 | The Dreamcast starts with no file as a `must` in the ADR; P-13 is `should` | N2-02 |
| F-12 | 0015 | Nintendo 64 games that use one lock-out chip are not supported | N2-02 |
| P-05 | 0014, 0015 | HTTPS and the Dreamcast's scrambling are not decryption code | N1-03 |
| P-06 | 0014, 0015 | A key is wider: values that authenticate, and lock-out chip values | N1-03 |
| P-08 | 0014 | Stronger: naming a tool counts as linking to it | N1-03 |
| P-10 | 0015 | Narrower: only Rustalgia's own code; a user's dump may draw a logo | N1-03 |
| P-16 | 0015 | Wider, to dumps; a patch the user supplies is allowed | N1-03 |
| P-04 | 0017 | The crash file is part of the panic rule, not a `should` | N1-04 |
| Q-11 | 0009 | The core reports one figure of five; the host measures the rest | N2-07 |
| A-12 | 0008 | A listed set of dependencies, not directions; the map changed | N2-09 |
| A-14, F-04 | 0011 | Two kinds of version; a conversion only when a meaning changes | N2-03 |
| A-15 | 0011 | An older core version converts; it is not refused | N2-03 |
| A-17 | 0011 | Stronger: a snapshot at any return of the run call | N2-03 |
| A-23 | 0018 | Narrower: emulation settings, and hosts that offer the console | N1-02 |
| A-24 | 0018 | The shells also own screens and touch controls | N1-02 |
| A-31 | 0017 | "Shipped build" means only the release build of Rustalgia's own apps | N2-07 |
| A-32 | 0017 | Only the recovery state is marked as from a failed session | N2-07 |

Eight weaker cases, on F-06, Q-02, Q-14, A-01, A-02, A-20, A-21, and the word "overlay" in I-02 and I-08,
are in [issue 249][i249], which keeps the whole list for P2-01.
The ADRs also fix rules that no seed states, such as a promise that old settings keep their meaning,
and a loader that treats every state file as untrusted;
an item writes one only if it passes the test under [What counts as a requirement](#what-counts-as-a-requirement).

### How a requirement is added or changed

Requirements are not frozen.
The [status rules][status] apply as follows.

- **Adding:** a new file with the next unused id, as `draft`; the owner approves it by merging.
  This can happen at any stage, in a normal pull request.
  If the requirement was waiting, the same pull request marks its entry in the waiting list.
- **A small correction:** made in place.
  It changes no result: a clearer sentence, a link, a dependency, or a note.
- **A material change:** a new file with a new id; the old one becomes `superseded` and links to the new one.
  A change is material when something that passed could now fail, or the reverse: the statement, a number,
  or an acceptance criterion.
  The same pull request updates every document that cites the old id.
- **Confirming:** a `provisional` requirement becomes `approved` when the run or the decision it names confirms it,
  or `superseded` or `rejected` if that changes it.
- **Dropping:** the owner sets `retired`, and the id is never reused.

The rules leave three points open; [Risks and open questions](#risks-and-open-questions) recommends an answer to each.

## Milestones

### Phase 0: ground rules

Done when the item is done.
Nothing else starts before it.

- [ ] **N0-01** A guide for the folder, `docs/requirements/README.md`: how ids are given, how a file records its seed,
      wave, milestone, category, and sub-category, the test for what counts as a requirement,
      and the rules above for changing one.

### Phase 1: what Rustalgia is

Done when every item that has not been dropped is done.
These four set the consoles, the hosts, and the limits that every later requirement refers to.

- [ ] **N1-01** Emulation: requirements for consoles and models.
      Depends on N0-01.
- [ ] **N1-02** Platforms: requirements for supported devices, the floors on each, and what is the same on every host.
      Depends on N0-01.
- [ ] **N1-03** Legal, privacy and security: requirements for legal limits.
      Depends on N1-01.
- [ ] **N1-04** Legal, privacy and security: requirements for privacy and security.
      Depends on N1-02.

### Phase 2: what it does, and how well

Done when every item that has not been dropped is done.

- [ ] **N2-01** Emulation: requirements for processors, memory and timing.
      Depends on N1-01.
- [ ] **N2-02** Emulation: requirements for picture, sound, game files and firmware, and accessories.
      Depends on N1-01, N1-03, and N2-01.
- [ ] **N2-03** Features: requirements for states and saves.
      Depends on N1-01 and N2-01.
- [ ] **N2-04** Features: requirements for playing a game: starting and controlling it, controls, speed,
      and the library and settings.
      Depends on N1-01 and N1-02.
- [ ] **N2-05** Features: requirements for rewind, run-ahead and replay, cheats and tools, achievements, online play,
      links and sync, and picture enhancements.
      Depends on N1-03, N1-04, N2-03, and N2-04.
- [ ] **N2-06** Player experience: requirements for accessibility and language.
      Depends on N1-02 and N2-04.
- [ ] **N2-07** Player experience: requirements for responsiveness, getting into a game, operating it,
      never losing progress, and errors and recovery.
      Depends on N1-02, N1-04, N2-03, and N2-04.
- [ ] **N2-08** Testing: requirements for the accuracy gate, determinism checks, performance measurement,
      and checks on real hardware.
      Depends on N1-01, N1-02, N2-01, and N2-03.
- [ ] **N2-09** Project and engineering: requirements for code rules, dependencies and the toolchain,
      and licences and copied code.
      Depends on N1-03 and N2-01.
- [ ] **N2-10** Release and distribution: requirements for verifying a release, the release process, store builds,
      and installing and updating.
      Depends on N1-02, N1-03, N1-04, and N2-08.

### Phase 3: the review

Done when the item is done.

- [ ] **N3-01** A review of the whole set: every seed has a file or a recorded reason, no two requirements conflict,
      every `low` requirement names the `high` one it serves, every requirement passes the test for one,
      and the waiting list is complete.
      Depends on every item of phases 1 and 2.

### Requirements that wait

Each entry waits because nothing written now depends on it.
An entry is not an item: it has no checkbox, and it does not hold back a phase.
The entries follow the order of the items; the item named with each keeps it current,
and the pull request that writes the requirement marks the entry.

- **W-01** (N1-01, for N2-02 too) What one console of waves 2 to 7 needs alone: its accessories, its own file formats,
  its models and regions, and its screen layouts.
  Safe because only that console's core uses it; what a console asks of the shared code is written now.
  Brought back by the design of its wave, in stage 5.
- **W-02** (N1-01) Consoles in no wave, such as the Atari 2600, the PC Engine, the Neo Geo, the home computers,
  the arcade boards, and the Wii.
  Safe because nothing is designed against them; R6-01 only suggests where most would go.
  Brought back when the development roadmap gives one a wave.
- **W-03** (N1-01) The encrypted consoles that R6-01 does not take up now, such as DSi mode, the Wii U, and the Vita.
  Safe because the limits on keys and decryption already bind every console.
  Brought back by the owner's decision on each one.
- **W-04** (N1-02) What one optional host needs alone, such as storage in a browser.
  Safe because no shared code depends on it, and the memory floors of Q-12 to Q-14 already bind those builds.
  Brought back by the first build for a television or the web.
- **W-05** (N2-10) Which of the PS1, Nintendo 64, Saturn, and Dreamcast an iPhone store build carries.
  Safe because each core already declares whether it needs a recompiler (A-22).
  Brought back by the phone runs of [R5-07][s507], with the first phone build.
- **W-06** (N1-02) A floor for the energy a phone uses during play; R6-02 leaves the figure to a phone measurement.
  Safe because Q-16 already forbids work while idle.
  Brought back by the phone runs, with the first phone build.
- **W-07** (N1-02) Which consoles a build for a 1 GB television carries, beyond Q-13.
  Safe because the floor of Q-12 is written now.
  Brought back by a measured build of each core, in its wave.
- **W-08** (N1-04) What a network feature may send, and how a peer is trusted: online play, achievements, and sync.
  Safe because every such feature is `could` with no wave, and P-01 and P-02 already bind them.
  Brought back when the development roadmap places the feature.
- **W-09** (N2-03, N2-04, N2-05) The numbers no note gives: how far rewind reaches back, how long a snapshot may take,
  and how fast fast-forward runs.
  Safe because the features are written now without them, and nothing else depends on the numbers.
  Brought back by measurements on the first playable build, in wave 1.
- **W-10** (N2-05) The detail of each `could` feature, such as online play, the link cable, the debugger, scripts,
  achievements, texture packs, and sync.
  Safe because each has its `could` requirement now.
  Brought back when the development roadmap places the feature; R6-04 puts upscaling and texture packs in wave 3.
- **W-11** (N2-06) Which languages ship after English.
  Safe because every string is translatable from the start (I-09).
  Brought back by the first translation offered, or by the release roadmap.
- **W-12** (N2-08) An accuracy aim for each console whose test suites R6-01 grades Weak,
  and for the PS2's graphics chip.
  Safe because Q-01 pins their results against regressions meanwhile.
  Brought back by a measurement in that console's wave.
- **W-13** (N2-10) What one store or route asks beyond the routes the seeds name, such as Google Play.
  Safe because what every release must show is written now.
  Brought back by the release roadmap.

Items N1-03, N2-01, N2-07, and N2-09 have nothing that waits.

## Out of scope

- Deciding how anything is built, including the screens and layout of the interface.
  That is stage 2, in ADRs and interface specifications, and the design of each wave.
- Deciding what the first public release includes.
  [P1-03][project] is that decision, made from the approved requirements.
- Changing an ADR or the architecture overview.
  A disagreement is recorded as an issue, and [P2-01][project] corrects it.
- The order of the consoles and what each wave contains.
  R6-01 proposes it, and the development roadmap confirms it.
- A policy on contributions from outside.
  R6-03 leaves that to an ADR before the first outside contribution.
- Schedules and plans.
  The roadmaps hold them.
- New research.
  A gap is closed from the notes of the research roadmap, or it becomes an entry in the waiting list.

## Risks and open questions

- **More than half the files have no seed behind them.**
  About 113 of 219 come from this roadmap's reading of what the seeds lack, not from R6-04.
  Each such file names the research note or ADR it rests on, or the pull request says that none does.
- **Many architecture seeds may fail the test for a requirement.**
  R6-04 wrote its 32 architecture rules as rules on the code, and the test turns down a rule that picks a design.
  The estimates above assume most pass; an item that turns many down says so, and the count falls.
- **Seeds and ADRs already disagree.**
  All but ADR 0007 were written after the seeds, and all before any requirement;
  [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree) lists the cases found.
  Each item puts its cases to the owner, and the issue it opens goes to P2-01.
- **The categories are untried.**
  Whether a need is a feature or a matter of player experience will be clear only once both hold requirements.
  The guide of N0-01 records each ruling, and a change of home is a small correction.
- **The size rule is a first guess.**
  Twelve files to a sub-category and twenty to an item are starting figures.
  An item that finds it is too large for one review is split in a normal pull request.
- **Limits that cut across parts are easy to under-cover.**
  Security, accessibility, and legal limits each keep one home so that each can be checked as a whole,
  and N3-01 looks for conflicts.
- **The waves are a target, not a commitment.**
  A requirement names its wave in its notes, never in its statement, so a change of order is a small correction.
- What makes a change to a requirement "material"?
  The status rules do not say.
  Recommended: the test under [How a requirement is added or changed](#how-a-requirement-is-added-or-changed),
  written into the guide of N0-01.
- Is a change of priority alone material?
  Recommended: no; it is made in place and approved by merging,
  because the need is unchanged and a new id would break every reference to it.
  This needs a line in the status rules of the [documentation guide][status].
- May the waiting list be edited once this roadmap is `completed`?
  The roadmap rules cover only an approved one.
  Recommended: yes, an entry is marked when its requirement is written, and nothing else changes.
  This needs a line in the [roadmap guide](README.md#changing-an-approved-roadmap).

[adrs]: ../adr/README.md
[i249]: https://github.com/jsamuelsen11/rustalgia-emu/issues/249
[project]: project.md
[r601]: ../research/topics/synthesis/R6-01-system-scope.md
[r604]: ../research/topics/synthesis/R6-04-seed-requirements.md
[r605]: ../research/topics/synthesis/R6-05-exit-review.md
[req-tpl]: ../requirements/_template.md
[s507]: ../research/spikes/R5-07-toy-recompiler.md
[status]: ../README.md#status
