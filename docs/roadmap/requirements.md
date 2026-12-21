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
  - [How items work](#how-items-work)
  - [The categories](#the-categories)
  - [Checks that wait for hardware](#checks-that-wait-for-hardware)
  - [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree)
  - [How a requirement is added or changed](#how-a-requirement-is-added-or-changed)
- [Milestones](#milestones)
  - [Phase 0: ground rules](#phase-0-ground-rules)
  - [Phase 1: what Rustalgia is](#phase-1-what-rustalgia-is)
  - [Phase 2: what it does, and how well](#phase-2-what-it-does-and-how-well)
  - [Phase 3: the first release, and the review](#phase-3-the-first-release-and-the-review)
  - [Requirements that wait](#requirements-that-wait)
- [Out of scope](#out-of-scope)
- [Risks and open questions](#risks-and-open-questions)
<!-- tocstop -->

## Goal

Every requirement that can be written now is a file in `docs/requirements/`, approved or provisional,
and every requirement that waits is listed here with what brings it back.
Together the files say what the first public release must include: its consoles, platforms, and features.
It matters because stage 2 checks the architecture against these files, and stage 3 plans the build from them.

## Scope

- The 106 seed requirements of [R6-04][r604], each turned into a file, merged with another, or turned down.
- What the seeds lack: the consoles themselves, the host platforms, security, licensing, distribution,
  the app around the game, and the first public release.
- The requirements that wait, with what brings each back.
- How a requirement is added or changed once it is written.

This roadmap is stage 1 of the [project roadmap][project], and its items carry the letter `N`.
A **seed** is a candidate from R6-04, named as R6-04 names it, such as `F-01`.
A **wave** and a **stage** mean what the project roadmap says they mean.
The **milestones** are R6-04's: the pilot core, the first playable build, the first phone build,
the first build for a television or the web, and the first public release.

### How items work

- An item produces every requirement file of its category that can be written now, in `docs/requirements/`,
  each started from the [template][req-tpl].
  It may take more than one pull request; the last one ticks the item here.
- Writing now is the rule.
  A requirement waits only if no other requirement, check, or shared code depends on it;
  the item then adds it to [Requirements that wait](#requirements-that-wait).
- A seed becomes one file.
  The pull request lists every seed of the category with its file, or with the reason it was merged, split,
  or turned down.
- An item is done when each of its files is merged as `approved` or `provisional`, or as `rejected`,
  and its entries in the waiting list are current.
- A requirement whose check needs a machine the project lacks is written now and proposed as `provisional`.
  It names the run that confirms it; [Checks that wait for hardware](#checks-that-wait-for-hardware) lists them.
- [ADRs 0007 to 0018][adrs] are not taken as fixed.
  Where a seed and an ADR disagree, the pull request puts the question to the owner,
  the requirement is written as the owner decides, and an issue records what [P2-01][project] must then correct.
- An item starts only when the items it depends on are done.
  Work found to belong to a later stage is recorded as an issue.

### The categories

Each category is one item.
"Seeds" counts the seeds of R6-04 that fall in the category, and "Files" is an estimate of what the item produces.

| Item | Category | Seeds | Which seeds | Files |
|---|---|---|---|---|
| N1-01 | Consoles and games | 3 | F-12, P-12, P-13 | 30 |
| N1-02 | Platforms and devices | 0 | None | 12 |
| N1-03 | Legal and licensing limits | 11 | P-05 to P-11, P-14 to P-17 | 19 |
| N1-04 | Privacy and security | 4 | P-01 to P-04 | 12 |
| N2-01 | Play features | 21 | F-01 to F-11, F-13 to F-22 | 31 |
| N2-02 | The app and the game library | 1 | I-07 | 14 |
| N2-03 | Accessibility and translation | 14 | I-01 to I-06, I-09 to I-16 | 17 |
| N2-04 | Accuracy and performance | 19 | Q-01 to Q-18, I-08 | 25 |
| N2-05 | Architecture rules | 32 | A-01 to A-32 | 50 |
| N2-06 | Distribution and updates | 1 | Q-19 | 10 |
| N3-01 | The first public release | 0 | None | 5 |
| All | | 106 | | 225 |

What each covers, and what the seeds leave out of it:

- **Consoles and games:** which consoles Rustalgia emulates, what it takes for one to count as running,
  which game files it reads, and what firmware each needs.
  No seed says which consoles Rustalgia emulates.
  The item writes one requirement for each console of [R6-01][r601]'s seven waves,
  and one for each thing a later console asks of the shared code, such as playing from a disc or a second screen.
  The 3DS and the PSP are proposed as `provisional`, until the owner decides each one's encryption, as R6-01 asks.
- **Platforms and devices:** which phones, computers, and other hosts Rustalgia runs on, from which system versions,
  and with which controllers, keyboards, and touch screens.
  No seed lists the hosts; the seeds name a phone, a desktop, a television, or the web only where a floor needs one.
  The seeds on controllers and touch (F-10, F-11, I-07) keep their homes with the feature each serves.
- **Legal and licensing limits:** what Rustalgia must never contain or do because of the law,
  and what its own licence asks of every build.
  The seeds cover games, firmware, keys, makers' logos and services, dumping guides, and cheat lists.
  They miss the licence terms of a shipped build, the licences of dependencies, copied code,
  and names that are trade marks.
- **Privacy and security:** what Rustalgia may learn or send about its user,
  and how it stays safe from a hostile file or peer.
  The seeds cover privacy, and HTTPS for every request.
  No seed treats a file as untrusted input: a game, a state, a patch, or a cheat.
- **Play features:** what a player can do with a running game.
  The seeds cover states, cheats, rewind, filters, and the later features.
  They miss the basics every seed assumes: start a game from a file, keep its battery save, pause, reset,
  and resume after the phone suspends the app.
- **The app and the game library:** everything around the game: adding games, the library, settings screens, menus,
  moving through them with a controller, moving saves in and out, and messages when something fails.
  One seed has its home here.
- **Accessibility and translation:** how a player who uses a screen reader, larger text, one hand,
  or another language uses Rustalgia, with the input aids R6-04 files here: turbo, holds, chords, and slow motion.
  The seeds cover it well; they miss which languages ship.
- **Accuracy and performance:** how correct, fast, small, and steady Rustalgia must be, with a number for each.
  The seeds cover accuracy, speed, latency, memory, size, battery, and startup.
  They miss a desktop speed floor for waves 1 to 6, the aim [R6-02][r602] gives consoles whose suites are partial,
  and the safety of a save when power or storage fails.
- **Architecture rules:** rules the code must keep whatever it does, each serving a need of a user or of the project.
  The seeds cover them; the ADRs written since add rules that no seed states.
- **Distribution and updates:** how Rustalgia reaches a user and is kept up to date: stores, direct downloads, signing,
  and what each build must carry.
  One seed has its home here.
- **The first public release:** which consoles, platforms, features, and routes the first public release must include,
  and the bar it must pass.
  No seed says what the release contains; nine wave-1 seeds are first checked at it.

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
| F-12, P-13 | 0015 | The Dreamcast starts with no file as a `must` in the ADR; P-13 is `should` | N1-01 |
| F-12 | 0015 | Nintendo 64 games that use one lock-out chip are not supported | N1-01 |
| P-05 | 0014, 0015 | HTTPS and the Dreamcast's scrambling are not decryption code | N1-03 |
| P-06 | 0014, 0015 | A key is wider: values that authenticate, and lock-out chip values | N1-03 |
| P-08 | 0014 | Stronger: naming a tool counts as linking to it | N1-03 |
| P-10 | 0015 | Narrower: only Rustalgia's own code; a user's dump may draw a logo | N1-03 |
| P-16 | 0015 | Wider, to dumps; a patch the user supplies is allowed | N1-03 |
| P-04 | 0017 | The crash file is part of the panic rule, not a `should` | N1-04 |
| Q-11 | 0009 | The core reports one figure of five; the host measures the rest | N2-04 |
| A-12 | 0008 | A listed set of dependencies, not directions; the map changed | N2-05 |
| A-14, F-04 | 0011 | Two kinds of version; a conversion only when a meaning changes | N2-05 |
| A-15 | 0011 | An older core version converts; it is not refused | N2-05 |
| A-17 | 0011 | Stronger: a snapshot at any return of the run call | N2-05 |
| A-23 | 0018 | Narrower: emulation settings, and hosts that offer the console | N2-05 |
| A-24 | 0018 | The shells also own screens and touch controls | N2-05 |
| A-31 | 0017 | "Shipped build" means only the release build of Rustalgia's own apps | N2-05 |
| A-32 | 0017 | Only the recovery state is marked as from a failed session | N2-05 |

Eight weaker cases, on F-06, Q-02, Q-14, A-01, A-02, A-20, A-21, and the word "overlay" in I-02 and I-08,
are in [issue 249][i249], which keeps the whole list for P2-01.
The ADRs also fix rules that no seed states, such as a promise that old settings keep their meaning,
and a loader that treats every state file as untrusted; the item of each rule's category writes them.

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
- **Confirming:** a `provisional` requirement becomes `approved` when the run it names confirms it,
  or `superseded` or `rejected` if the run changes it.
- **Dropping:** the owner sets `retired`, and the id is never reused.

The rules leave three points open; [Risks and open questions](#risks-and-open-questions) recommends an answer to each.

## Milestones

### Phase 0: ground rules

Done when the item is done.
Nothing else starts before it.

- [ ] **N0-01** A guide for the folder, `docs/requirements/README.md`: how ids are given, how a file records its seed,
      wave, and milestone, how the files are indexed by category, and the rules above for changing one.

### Phase 1: what Rustalgia is

Done when every item that has not been dropped is done.
These four set the consoles, the hosts, and the limits that every later requirement refers to.

- [ ] **N1-01** Requirements for consoles and games.
      Depends on N0-01.
- [ ] **N1-02** Requirements for platforms and devices.
      Depends on N0-01.
- [ ] **N1-03** Requirements for legal and licensing limits.
      Depends on N1-01.
- [ ] **N1-04** Requirements for privacy and security.
      Depends on N1-02.

### Phase 2: what it does, and how well

Done when every item that has not been dropped is done.

- [ ] **N2-01** Requirements for play features.
      Depends on N1-01 and N1-03.
- [ ] **N2-02** Requirements for the app and the game library.
      Depends on N1-02 and N2-01.
- [ ] **N2-03** Requirements for accessibility and translation.
      Depends on N1-02 and N2-02.
- [ ] **N2-04** Requirements for accuracy and performance.
      Depends on N1-01 and N1-02.
- [ ] **N2-05** Requirements for architecture rules, each naming the need it serves.
      Depends on N1-01, N1-02, and N2-01.
- [ ] **N2-06** Requirements for distribution and updates.
      Depends on N1-02, N1-03, and N1-04.

### Phase 3: the first release, and the review

Done when both items are done.
N3-01 is what [P1-03][project] asks for.

- [ ] **N3-01** Requirements for the first public release: its consoles, platforms, features, and routes,
      and the bar it must pass.
      Depends on every item of phases 1 and 2.
- [ ] **N3-02** A review of the whole set: every seed has a file or a recorded reason, no two requirements conflict,
      every `low` requirement names the `high` one it serves, and the waiting list is complete.
      Depends on N3-01.

### Requirements that wait

Each entry waits because nothing written now depends on it.
An entry is not an item: it has no checkbox, and it does not hold back a phase.
The item of its category keeps it current, and the pull request that writes the requirement marks the entry.

**Consoles and games** (N1-01)

- **W-01** What one console of waves 2 to 7 needs alone: its accessories, its own file formats, its models and regions,
  and its screen layouts.
  Safe because only that console's core uses it; what a console asks of the shared code is written now.
  Brought back by the design of its wave, in stage 5.
- **W-02** Consoles in no wave, such as the Atari 2600, the PC Engine, the Neo Geo, the home computers,
  the arcade boards, and the Wii.
  Safe because nothing is designed against them; R6-01 only suggests where most would go.
  Brought back when the development roadmap gives one a wave.
- **W-03** The encrypted consoles that R6-01 does not take up now, such as DSi mode, the Wii U, and the Vita.
  Safe because the limits on keys and decryption already bind every console.
  Brought back by the owner's decision on each one.

**Platforms and devices** (N1-02)

- **W-04** What one optional host needs alone, such as a television remote or storage in a browser.
  Safe because the memory floors of Q-12 to Q-14 already bind those builds.
  Brought back by the first build for a television or the web.
- **W-05** Which of the PS1, Nintendo 64, Saturn, and Dreamcast an iPhone store build carries.
  Safe because each core already declares whether it needs a recompiler (A-22).
  Brought back by the phone runs of [R5-07][s507], with the first phone build.

**Privacy and security** (N1-04)

- **W-06** What a network feature may send, and how a peer is trusted: online play, achievements, and sync.
  Safe because every such feature is `could` with no wave, and P-01 and P-02 already bind them.
  Brought back when the development roadmap places the feature.

**Play features** (N2-01)

- **W-07** The numbers no note gives: how far rewind reaches back, how long a snapshot may take,
  and how fast fast-forward runs.
  Safe because the features are written now without them, and nothing else depends on the numbers.
  Brought back by a measurement of the snapshot on the first playable build, in wave 1.
- **W-08** The detail of each `could` feature, such as online play, the link cable, the debugger, scripts, achievements,
  texture packs, and sync.
  Safe because each has its `could` requirement now, with the architecture rules that keep it possible.
  Brought back when the development roadmap places the feature; R6-04 puts upscaling and texture packs in wave 3.

**Accessibility and translation** (N2-03)

- **W-09** Which languages ship after English.
  Safe because every string is translatable from the start (I-09).
  Brought back by the first translation offered, or by the release roadmap.

**Accuracy and performance** (N2-04)

- **W-10** An accuracy aim for each console whose test suites R6-01 grades Weak, and for the PS2's graphics chip.
  Safe because Q-01 pins their results against regressions meanwhile.
  Brought back by a measurement in that console's wave.
- **W-11** A floor for the energy a phone uses during play; R6-02 leaves the figure to a phone measurement.
  Safe because Q-16 already forbids work while idle.
  Brought back by the phone runs, with the first phone build.
- **W-12** Which consoles a build for a 1 GB television carries, beyond Q-13.
  Safe because the floor of Q-12 is written now.
  Brought back by a measured build of each core, in its wave.

**Architecture rules** (N2-05)

- **W-13** Rules that follow from what [R6-03][r603] leaves to design: how two processors share a bus,
  how a disc is read, and online play.
  Safe because R6-03 finds that each can wait for its wave; the need itself, such as playing from a disc,
  is written now in N1-01.
  Brought back by the design or the ADR that settles each.

**Distribution and updates** (N2-06)

- **W-14** Routes after the first release, such as Google Play and other stores.
  Safe because the routes of the first release are written now.
  Brought back by the release roadmap.

Legal and licensing limits, the app and the game library, and the first public release have nothing that waits.

## Out of scope

- Deciding how anything is built.
  That is stage 2, in ADRs and interface specifications.
- Changing an ADR or the architecture overview.
  A disagreement is recorded as an issue, and [P2-01][project] corrects it.
- The order of the consoles and what each wave contains.
  R6-01 proposes it, and the development roadmap confirms it.
- Rules for how the project is run, such as a policy on contributions.
  R6-03 leaves that to an ADR before the first outside contribution.
- Requirements for releases after the first.
  The release roadmap covers them.
- New research.
  A gap is closed from the notes of the research roadmap, or it becomes an entry in the waiting list.

## Risks and open questions

- **More than half the files have no seed behind them.**
  About 119 of 225 come from this roadmap's reading of what the seeds lack, not from R6-04.
  Each such file names the research note or ADR it rests on, or the pull request says that none does.
- **Seeds and ADRs already disagree.**
  All but ADR 0007 were written after the seeds, and all before any requirement;
  [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree) lists the cases found.
  Each item puts its cases to the owner, and the issue it opens goes to P2-01.
- **Categories overlap.**
  A requirement on a save file could sit in four of them.
  Each requirement has one home, the guide of N0-01 indexes it, and N3-02 looks for conflicts.
- **The waves are a target, not a commitment.**
  A requirement names its wave in its notes, never in its statement, so a change of order is a small correction.
- **The count is an estimate.**
  An item that finds twice its estimate is split in a normal pull request.
- **P1-03 depends on P1-02, but its content is an item here.**
  N3-01 and the completion of this roadmap land together, so both project items are ticked in turn.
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
[r602]: ../research/topics/synthesis/R6-02-quality-targets.md
[r603]: ../research/topics/synthesis/R6-03-early-decisions.md
[r604]: ../research/topics/synthesis/R6-04-seed-requirements.md
[r605]: ../research/topics/synthesis/R6-05-exit-review.md
[req-tpl]: ../requirements/_template.md
[s507]: ../research/spikes/R5-07-toy-recompiler.md
[status]: ../README.md#status
