---
title: Requirements roadmap
status: approved
date: 2026-12-21
---

# Requirements roadmap

## Contents

<!-- toc -->
- [Goal](#goal)
- [Scope](#scope)
  - [What counts as a requirement](#what-counts-as-a-requirement)
  - [How items work](#how-items-work)
  - [The categories](#the-categories)
  - [What the research adds to the seeds](#what-the-research-adds-to-the-seeds)
  - [Checks that wait for hardware](#checks-that-wait-for-hardware)
  - [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree)
  - [Written now, confirmed later](#written-now-confirmed-later)
  - [How a requirement is added or changed](#how-a-requirement-is-added-or-changed)
- [Milestones](#milestones)
  - [The items](#the-items)
  - [Phase 0: ground rules](#phase-0-ground-rules)
  - [Phase 1: what Rustalgia is](#phase-1-what-rustalgia-is)
  - [Phase 2: what it does, and how well](#phase-2-what-it-does-and-how-well)
  - [Phase 3: the review](#phase-3-the-review)
  - [Phase 4: how it is all tested](#phase-4-how-it-is-all-tested)
  - [Requirements that wait for a decision](#requirements-that-wait-for-a-decision)
- [Out of scope](#out-of-scope)
- [Risks and open questions](#risks-and-open-questions)
<!-- tocstop -->

## Goal

Every requirement that can be written now is a file in `docs/requirements/`, approved or provisional,
and the few that cannot be written until the owner decides something are listed here with that decision.
Together the files say what Rustalgia must do, and how a release of it is verified.
It matters because stage 2 checks the architecture against these files, and stage 3 plans the build from them.

## Scope

- The 106 seed requirements of [R6-04][r604], each turned into a file, merged with another, or turned down.
- What the seeds lack, found by a check of every research note:
  [What the research adds to the seeds](#what-the-research-adds-to-the-seeds) says how.
- What is written now and confirmed later, and the few requirements that wait for a decision of the owner.
- How a requirement is added or changed once it is written.

This roadmap is stage 1 of the [project roadmap][project], and its items carry the letters `RQ`.
A **seed** is a candidate from R6-04, named as R6-04 names it, such as `F-01`.
A **wave** and a **stage** mean what the project roadmap says they mean.
The **milestones** are R6-04's: the pilot core, the first playable build, the first phone build,
the first build for a television or the web, and the first public release.
A requirement is **high** when a user or the project needs it, and **low** when it is a detail that serves a high one.
Its priority is **must**, **should**, or **could**, as the [template][req-tpl] defines them.
A **floor** is a figure the product must meet, and an **aim** is the better figure it works toward.
A **provisional** requirement is accepted and safe to build on, and names later work that will confirm it.

The subsections below are working detail.
Changing them is a normal pull request, and does not count as a change of Scope under the [roadmap guide](README.md).

### What counts as a requirement

The [folder guide][guide-test] holds the test, with worked examples from the seeds,
and the rulings on where each requirement belongs.
In short: a requirement says what, and design says how.
A seed that says how is rewritten as the need behind it; the how is left to stage 2,
and the item opens an issue if no ADR records it.

### How items work

- An item produces every requirement file of its sub-categories that can be written now, in `docs/requirements/`,
  each started from the [template][req-tpl].
  It may take more than one pull request; the last one ticks the item here.
- Everything that can be written is written now, so that nothing has to be remembered later.
  A requirement that later work may change, such as a late console's own needs or a figure nobody has measured,
  is proposed as `provisional` and names the work that confirms it;
  [Written now, confirmed later](#written-now-confirmed-later) lists them.
  A requirement waits only when it cannot be stated until the owner decides something;
  the item then adds it to [Requirements that wait for a decision](#requirements-that-wait-for-a-decision).
- Each seed of the item becomes files, or is merged or turned down, as the [folder guide][guide] says.
  The pull request lists every seed of the item with its file, or with the reason it was merged, split, or turned down.
- An item is done when each of its files is merged as `approved` or `provisional`, or as `rejected`,
  its entries in the list of requirements that wait for a decision are current, and the issue it settles,
  named with the item under [Milestones](#milestones), is closed.
- A requirement whose check needs a machine the project lacks is also written now and proposed as `provisional`.
  It names the run that confirms it; [Checks that wait for hardware](#checks-that-wait-for-hardware) lists them.
- [ADRs 0007 to 0021][adrs] are not taken as fixed.
  Where a seed disagrees with an ADR or with a research note, the pull request puts the question to the owner,
  and the requirement is written as the owner decides.
  Where an ADR holds a rule that no seed states, the item writes the need behind it, or records why none is needed.
  The issue an item settles lists its cases of all three kinds.
  The item ticks each case there, and notes on [issue 249][i249] what [P2-01][project] must then correct.
- An item starts only when the items it depends on are done.
  Work found to belong to a later stage is recorded as an issue.

### The categories

There are nine categories, each about one part of the system or one limit on all of it,
and every requirement has its home in one sub-category.
The [folder guide][guide-index] lists each category and what it answers, and each category's guide its sub-categories.

### What the research adds to the seeds

R6-04 distilled its seeds from the other notes, and left much out.
On 2026-12-20 nine readers went through all 116 research notes and listed every need a note implies.
They found about 1,900 candidate needs before duplicates were removed, and about 1,200 of those had no seed.
The list was a check on this roadmap and was not kept; each item reads the notes of its sub-categories again.

The check added the Data and storage category, the sub-categories on how Rustalgia behaves on a host, diagnostics,
and larger estimates for release, testing, and game files.

The research is silent on some needs a player would expect.
An item writes these as the [folder guide][guide] says for a file that no note supports:

- Defaults for settings, resetting them, and moving them to another device (RQ2-11).
- A disk that fills or is removed during play (RQ1-05).
- State slots, their names, and saving automatically (RQ2-03).
- Scanning a library (RQ2-04), and matching saves to a game whose file was renamed (RQ2-12).
- Restoring from a backup (RQ1-05), and what an uninstall leaves behind (RQ2-14).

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
| A device of each host, where the project lacks one | No seed: REQ-0025 to REQ-0032 | First build for each host |

A check also needs its consoles to exist.
Q-05 is first checked in wave 2, Q-06 and Q-13 in wave 4, and Q-07 in wave 7, on a desktop too.
R6-05 gives no run for A-20; its place with the iPhone build is this roadmap's reading.

### Where a seed and an ADR already disagree

ADRs 0008 to 0018 were written after the seeds, and several say outright that a seed needs new words.
One comparison, made for this roadmap on 2026-12-20, found the cases below; each item checks its own seeds again.
"Stronger" means the ADR asks for more than the seed, and "narrower" that it asks for less.

| Seed | ADR | What differs | Item |
|---|---|---|---|
| F-12, P-13 | 0015 | The Dreamcast starts with no file as a `must` in the ADR; P-13 is `should` | RQ2-16 |
| F-12 | 0015 | Nintendo 64 games that use one lock-out chip are not supported | RQ2-16 |
| P-05 | 0014, 0015 | HTTPS and the Dreamcast's scrambling are not decryption code | RQ1-03 |
| P-06 | 0014, 0015 | A key is wider: values that authenticate, and lock-out chip values | RQ1-03 |
| P-08 | 0014 | Stronger: naming a tool counts as linking to it | RQ1-03 |
| P-10 | 0015 | Narrower: only Rustalgia's own code; a user's dump may draw a logo | RQ1-03 |
| P-16 | 0015 | Wider, to dumps; a patch the user supplies is allowed | RQ1-03 |
| P-04 | 0017 | The crash file is part of the panic rule, not a `should` | RQ1-04 |
| Q-11 | 0009 | The core reports one figure of five; the host measures the rest | RQ2-07 |
| A-12 | 0008, 0021 | A listed set of dependencies, not directions; the map changed | RQ2-09 |
| A-14, F-04 | 0011 | Two kinds of version; a conversion only when a meaning changes | RQ2-03 |
| A-15 | 0011 | An older core version converts; it is not refused | RQ2-03 |
| A-17 | 0011 | Stronger: a snapshot at any return of the run call | RQ2-03 |
| A-23 | 0018 | Narrower: emulation settings, and hosts that offer the console | RQ1-02 |
| A-24 | 0018 | The shells also own screens and touch controls | RQ1-02 |
| A-31 | 0017 | "Shipped build" means only the release build of Rustalgia's own apps | RQ2-07 |
| A-32 | 0017 | Only the recovery state is marked as from a failed session | RQ2-07 |

Eight weaker cases, on F-06, Q-02, Q-14, A-01, A-02, A-20, A-21, and the word "overlay" in I-02 and I-08,
are in [issue 249][i249], which keeps the whole list for P2-01.
Each item that owns a case has a sub-issue of that issue, or of [issue 251][i251], listing its cases;
the item names it under [Milestones](#milestones).
The ADRs also fix rules that no seed states, such as a promise that old settings keep their meaning,
and a loader that treats every state file as untrusted;
an item writes one only if it passes the [folder guide's test][guide-test].

### Written now, confirmed later

These requirements are written now though later work may change them.
Each is proposed as `provisional` and names what confirms it; a change is then an edit in place.

| What is written | Item | Confirmed by |
|---|---|---|
| What one console of waves 2 to 7 needs alone | RQ2-20 | The design of its wave, in stage 5 |
| What one optional host needs alone | RQ1-02 | The first build for a television or the web |
| Which consoles an iPhone store build carries | RQ2-14 | The phone runs of [R5-07][s507] |
| Which consoles a 1 GB television build carries, beyond Q-13 | RQ1-02 | A measured build of each core, in its wave |
| What a network feature may send, and how a peer is trusted | RQ1-04 | The design of each feature |
| The detail of each `could` feature | RQ2-21 | The design of each feature |
| A floor for the energy a phone uses in play | RQ1-02 | The phone runs, with the first phone build |
| The oldest Linux, macOS, tvOS, and browsers supported | RQ1-02 | The first build for each host |
| A speed floor for every console on a computer | RQ1-02 | The first record of each console on that computer |
| How far rewind reaches, a snapshot's time, fast-forward's speed | RQ2-03 to RQ2-05 | A measurement in wave 1 |

The last four need a figure that no research note gives.
The item proposes one, says in the file that it is a first figure, and the measurement replaces it.

### How a requirement is added or changed

A requirement is a living document: it is changed in place, and it keeps a change log.
That is the owner's decision of 2026-12-21; RQ0-03 changed the [rules for living documents][living] to allow it,
and the [folder guide][guide-change] says how a requirement is added, changed, confirmed, and dropped.

## Milestones

### The items

A sub-category expected to pass about twelve files has an item of its own, so that no review grows too large.
The rest of a category is split so that an item stays near twenty-five files.
RQ2-21 is a third: one group of files for each feature.
The estimates of RQ2-10, RQ2-18, and RQ2-19 are the least certain of those the check produced,
and each is split again once its size is known.
RQ1-01 and RQ2-20 are the exceptions: their files are alike in form, one console after another,
and each may take a pull request for each wave.
The estimates of RQ4-01 and RQ4-02 are guesses: no check of the research stands behind them.
"Seeds" counts the seeds of R6-04 that fall in the item, and "Files" is an estimate of what the item produces.

| Item | Category | The item | Seeds | Files |
|---|---|---|---|---|
| RQ1-01 | Emulation | Consoles and models | 0 | 30 |
| RQ1-02 | Platforms | Devices and floors | 11 | 26 |
| RQ1-03 | Legal, privacy and security | Legal limits | 10 | 24 |
| RQ1-04 | Legal, privacy and security | Privacy and security | 4 | 17 |
| RQ1-05 | Data and storage | Files and storage | 0 | 25 |
| RQ2-01 | Emulation | Processors, memory and timing | 12 | 15 |
| RQ2-02 | Emulation | Picture, sound and accessories | 1 | 16 |
| RQ2-03 | Features | States and saves | 8 | 14 |
| RQ2-04 | Features | Playing a game | 7 | 23 |
| RQ2-05 | Features | Rewind, cheats, online play and picture | 13 | 17 |
| RQ2-06 | Player experience | Accessibility and language | 10 | 13 |
| RQ2-07 | Player experience | Responsiveness, reliability and support | 10 | 21 |
| RQ2-08 | Testing | Accuracy, determinism and speed | 5 | 21 |
| RQ2-09 | Project and engineering | Code and dependencies | 8 | 20 |
| RQ2-10 | Release and distribution | Verifying and making a release | 0 | 25 |
| RQ2-11 | Data and storage | Settings | 1 | 15 |
| RQ2-12 | Data and storage | Game identity and console storage | 0 | 16 |
| RQ2-13 | Platforms | Life cycle, heat and memory | 0 | 12 |
| RQ2-14 | Release and distribution | Stores, installing and updating | 2 | 22 |
| RQ2-15 | Testing | What runs, on which devices, with what | 0 | 18 |
| RQ2-16 | Emulation | Game files and firmware | 4 | 22 |
| RQ2-17 | Platforms | Display and sound on the host | 0 | 18 |
| RQ2-18 | Project and engineering | Sources and provenance | 0 | 35 |
| RQ2-19 | Project and engineering | Running the project | 0 | 30 |
| RQ2-20 | Emulation | Each console's own needs | 0 | 70 |
| RQ2-21 | Features | The later features in detail | 0 | 30 |
| RQ4-01 | Testing | Kinds of test | 0 | 10 |
| RQ4-02 | Testing | Tests for every console, and for some | 0 | 12 |
| All | | | 106 | 617 |

The sub-categories of each item, the seeds in each, and what the seeds leave out:

- **RQ1-01, consoles and models.**
  Which consoles Rustalgia emulates and which it will not, which models and regions of each,
  what it takes for one to count as running, and what a console that contains another must do.
  No seed says which consoles Rustalgia emulates.
  Each requirement says that Rustalgia emulates a console, and what counts as running it.
  It does not say when the console is built ([folder guide][guide-home]).
  Each also says that the console meets the test requirements that apply to it; RQ4-02 writes those.
  The item writes one requirement for each console [R6-01][r601] proposes for its seven waves,
  and one for each thing a later console asks of the shared code, such as playing from a disc or a second screen.
  How the encryption of the 3DS and of the PSP is handled is decided in [ADR 0019][adr19], from RQ0-02.
- **RQ1-02, devices and floors.**
  - Supported devices: which phones, computers, and other hosts, and from which system versions.
    No seed.
  - Speed floors: Q-04 to Q-07.
    No seed states a desktop speed floor for waves 1 to 6; Q-05 only notes R6-02's desktop budget for the Dreamcast,
    3DS, and PSP.
  - Memory, size and idle floors: Q-12, and Q-14 to Q-16.
    The item adds a floor for the energy a phone uses in play.
  - Which consoles a 1 GB television build carries: Q-13, for the 3DS and the PSP.
    The item adds the other consoles.
  - What one optional host needs alone, such as storage in a browser.
    No seed.
  - The same on every host: A-23 and A-24.
- **RQ1-03, legal limits.**
  What Rustalgia must never contain or do because of the law, and what its own licence asks of every build: P-05, P-06,
  P-08 to P-11, and P-14 to P-17.
  The seeds cover decryption code, keys, firmware images, makers' logos and services, dumping guides, region patches,
  and cheat lists.
  They miss a rule against shipping a game, the licence terms of a shipped build, patents in media formats,
  the project's own name and marks, a statement that it is not affiliated with any maker, and game artwork.
- **RQ1-04, privacy and security.**
  - Privacy: P-01, P-03, and P-04.
  - Security: P-02.
    No seed treats a file as untrusted input: a game, a state, a patch, or a cheat.
  - What a network feature may send, and how a peer is trusted: online play, achievements, and sync.
    Beyond P-01 to P-03 here, and P-14 and P-15 in RQ1-03, no seed.
- **RQ1-05, files and storage.** No seed.
  - Where things live: games, saves, states, firmware, and settings on each host, by that host's rules.
  - Reaching the player's files: a folder the player grants, and access that is revoked or lost.
  - Missing, moved, and damaged files, and storage that fills or is removed.
  - Lasting data kept apart from caches the system may delete.
  - Backup, and moving data in and out.
- **RQ2-01, processors, memory and timing.**
  What must hold of the emulated machine itself: the same result from the same input, several machines at once,
  a reference for every processor, what each core declares about itself, a console held inside another,
  and what a core lets a feature read or replay.
  A-01 to A-05, A-07, A-09, A-13, A-18, A-19, A-21, and A-22.
- **RQ2-02, picture, sound and accessories.**
  - Picture: what a console's video output must reproduce.
    No seed.
  - Sound: A-08.
  - Accessories: what the shared code needs for controllers, memory cards, rumble, sensors, a microphone, and a camera,
    and what is plugged into each port.
    No seed; a link between two machines is a feature, in RQ2-05.
- **RQ2-03, states and saves.**
  States, battery saves, and the promise that an old one still loads.
  F-01 to F-04, and A-14 to A-17.
  Three seeds touch battery saves: A-16 here gives them a version, A-32 in RQ2-07 flushes one at a failure,
  and F-22 in RQ2-05 syncs them.
  None covers slots and names for states, saving automatically, or a save's safety when power fails.
- **RQ2-04, playing a game.**
  - Starting and controlling a game: the first run, starting from a file, pause, reset,
    and what the menu in a game must offer.
    No seed; every other seed assumes these.
  - Controls: F-10, F-11, I-12, I-13, and I-15.
    The seeds miss a mapping that works with no setup, controllers that come and go, shortcuts,
    and entering text with a controller.
  - Speed: F-08 and I-14.
  - Library: adding games, finding them, and what is shown for each.
    No seed.
- **RQ2-05, rewind, cheats, online play and picture.**
  - Rewind, run-ahead and replay: F-07, F-16, and F-17.
  - Cheats and tools: F-05, F-15, and F-19.
  - Achievements: F-18.
  - Online play, links and sync: F-13, F-14, and F-22.
  - Picture enhancements: F-09, F-20, and F-21.
- **RQ2-06, accessibility and language.**
  - Accessibility: I-01 to I-06, and I-16.
    The input aids R6-04 files with these live under controls in RQ2-04, as the [folder guide][guide-home] rules.
  - Language: I-09 to I-11.
    The seeds miss which languages ship.
- **RQ2-07, responsiveness, reliability and support.**
  - Responsiveness: Q-08 to Q-11, Q-18, and I-08.
  - Getting into a game: Q-17.
  - Operating it by controller, touch, and television remote: I-07.
  - Never losing progress: A-32.
  - Errors and recovery: A-31.
    The seeds give a failure message only for missing firmware, an encrypted image, and a mismatched state;
    none sets a general rule.
  - Diagnostics and support: what a player can hand over with a bug report, and a list of how well each game runs.
    No seed.
- **RQ2-08, accuracy, determinism and speed.**
  - The accuracy gate: Q-01, Q-02, and A-30.
    Q-01 pins consoles graded Weak, and the PS2's graphics chip, against regressions with no pass aim,
    as the owner adopted in [R6-02][r602]; the solution is to measure first.
    The item adds a requirement that each such console is given an accuracy aim, from a measurement of its suites,
    before the console is called done; the aim is then added to the same file.
  - Determinism checks: A-06.
  - Performance measurement: Q-03.
    Q-04 and Q-05, in RQ1-02, name the board and the method; this item holds what the measurement itself must do.

  What else belongs in Testing is ruled in the [folder guide][guide-home].
- **RQ2-09, code and dependencies.**
  - Code rules: A-10 to A-12, A-25, and A-26.
  - Dependencies and the toolchain: A-27 to A-29.
  - Licences and copied code: the licences of dependencies, and code taken from elsewhere.
    No seed; A-27 covers only where a dependency is fetched from.
- **RQ2-10, verifying and making a release.** No seed.
  - Verifying a release: what must be shown before any release ships.
  - The release process: versions, signing and the custody of keys, the source offered beside every build,
    builds that can be reproduced, and what each build must carry.
- **RQ2-11, settings.**
  - How settings are layered: for everything, for one console, and for one game.
    F-06.
  - Defaults, resetting, and carrying settings across an update.
    No seed.
  - Settings of a console: its region, its model, and the settings a console keeps in its own memory.
    No seed.
- **RQ2-12, game identity and console storage.** No seed.
  - Telling which game a file is, and what kind of save it uses.
  - Data about particular games: whether Rustalgia ships any, and what it may hold.
  - Memory cards and a console's own storage: sharing a card between games, and managing what is on it.
- **RQ2-13, life cycle, heat and memory.**
  No seed has its home here; Q-16, in RQ1-02, forbids work while idle and aims at play without thermal throttling.
  - The app's life cycle: being sent to the background, suspended, or ended by the system; rotation and resizing;
    a call or another interruption.
  - Heat, and a system that runs short of memory.
- **RQ2-14, stores, installing and updating.**
  - Store builds: A-20.
    The seeds miss the rules of each store and the upkeep each asks every year,
    and which consoles an iPhone store build carries.
  - Installing and updating: Q-19.
- **RQ2-15, what runs, on which devices, with what.** No seed has its home here.
  Q-02, Q-03, A-06, A-28, and A-30, in RQ2-08 and RQ2-09, each name one check on every change;
  this item writes what they leave out.
  - What is built and tested on every change, and what before a release.
  - Device coverage, and checks on real hardware.
  - Hostile input: testing every reader of a file with malformed data.
  - Test content: where test programs come from, and their licences.
- **RQ2-16, game files and firmware.**
  Which files Rustalgia reads, and how a game starts with or without firmware.
  F-12, P-07, P-12, and P-13.
  The seeds miss discs, games on several discs, archives, patches, and firmware as a file the player supplies:
  recognising it, and warning when it is the wrong one.
- **RQ2-17, display and sound on the host.**
  No seed has its home here; Q-10, in RQ2-07, limits the sound buffer on a desktop.
  - Showing the picture: shape, scaling, full screen, and the layout of a console with two screens.
  - Graphics that differ by device: a floor, and what happens on a device below it or with a faulty driver.
  - Sound devices: choosing one, losing one, and sharing sound with other apps.
- **RQ2-18, sources and provenance.** No seed.
  - What may be read, and how a source is judged before it is opened.
  - Who wrote what: the record of a contribution, and what is disclosed when a tool wrote it.
  - The checks that guard these rules, and what they must never let through.
- **RQ2-19, running the project.** No seed.
  - Contributions: the terms a contributor accepts.
  - Money, hosting, and answering a request to take something down.
  - How a document cites, quotes, and states what was verified.

  The research holds several hundred rules for RQ2-18 and RQ2-19, and ADRs and checks already hold many.
  Each is still written as a requirement if it passes the test, since the requirements stand apart from other documents.
  A rule belongs here only if something can be checked against it; a schedule or a plan is not a requirement.
- **RQ2-20, each console's own needs.** No seed.
  What one console of waves 2 to 7 needs that no other does: its accessories, its own file formats,
  its models and regions, and its screen layouts.
  All are proposed as `provisional`, since the design of a console's wave may change them.
- **RQ2-21, the later features in detail.** No seed.
  What each `could` feature must do once it is built: online play, the link cable, the debugger, scripts, achievements,
  run-ahead, input recording, upscaling, texture packs, and sync.
  RQ2-05 writes one requirement for each feature; this item writes the rest, all proposed as `provisional`.
- **RQ4-01, kinds of test.** No seed.
  Which kinds of test Rustalgia has, and what each must cover: unit tests; component tests,
  such as the interface against a stand-in for the code behind it, and that code against a stand-in for the interface;
  tests against a live dependency; and performance tests.
  The item also settles whether contract tests apply, since they check an interface to something outside Rustalgia.
  The owner raised this need on 2026-12-22; no research note was read for it.
- **RQ4-02, tests for every console, and for some.** No seed.
  The base set of tests that every console must pass, and the tests that only some consoles, or one, must pass.
  The console files of RQ1-01 say, of tests, only that a console meets the test requirements that apply to it;
  this item writes those requirements.

Where two items touch the same subject, this is which holds what:

- **A build's licence duties:** RQ1-03 holds what the licence asks, RQ2-09 the licences of dependencies,
  and RQ2-10 how a release shows it has met them.
- **Copied code:** RQ2-09 holds the rule on code in the tree; RQ2-18 holds what may be read and who wrote what.
- **Money:** RQ2-19 holds it.
- **Models and regions:** RQ1-01 says which exist, RQ2-11 how the player chooses one,
  and RQ2-20 what one console alone needs.
- **Memory cards:** RQ2-02 holds the emulated device, and RQ2-12 what is on a card as the player's data.
- **Two screens:** RQ1-01 holds that the shared code allows a second screen, RQ2-17 how a layout is shown on a host,
  and RQ2-20 one console's own layouts.
- **File formats:** RQ2-16 holds the formats several consoles share, and RQ2-20 a format only one console uses.
- **Crashes:** RQ1-04 holds what crash data may contain and where it goes; RQ2-07 what a player can hand over.
- **Losing progress:** RQ2-07 holds the promise; RQ1-05, RQ2-03, and RQ2-13 each hold the cases in their own area.
- **Checks on hardware:** RQ2-08 holds the hardware a speed measurement runs on, and RQ2-15 which devices are covered.
- **Tests:** RQ2-08 holds the accuracy gate, the determinism checks, and the performance measurement;
  RQ2-15 holds when tests run, on which devices, and with what content; RQ4-01 holds the kinds of test,
  and RQ4-02 which tests a console must pass.
  RQ4-01 says that performance tests exist and what they cover; RQ2-08 says what a measurement must do.
- **Which consoles a build carries:** RQ1-02 holds the television build, and RQ2-14 the iPhone store build.

### Phase 0: ground rules

Done when all three items are done.

- [x] **RQ0-01** A guide for the folder, [`docs/requirements/README.md`](../requirements/README.md): how ids are given,
      how a file records its seed, category, and sub-category, the test for what counts as a requirement,
      and the rules above for changing one.
      Depends on RQ0-03.
- [x] **RQ0-02** The owner has decided how the encryption of the 3DS and of the PSP is handled,
      from the options [R6-01][r601] sets out.
      [ADR 0019][adr19] records it.
- [x] **RQ0-03** The rules allow a living requirement, in a pull request of its own,
      done ahead of this roadmap's approval at the owner's request:
      the [documentation guide][living] lists requirements as living documents,
      the template and its contract gain a "Change log" section,
      and the [roadmap guide](README.md#changing-an-approved-roadmap) lets an entry of a list of work
      that waits be marked once this roadmap is `completed`.

### Phase 1: what Rustalgia is

Done when every item that has not been dropped is done.
These five set the consoles, the hosts, the limits, and the places for data that every later requirement refers to.

- [x] **RQ1-01** Emulation: requirements for consoles and models.
      Depends on RQ0-01 and RQ0-02.
- [x] **RQ1-02** Platforms: requirements for supported devices, the floors on each, what one optional host needs,
      and what is the same on every host.
      Depends on RQ0-01 and RQ1-01.
      Settles [issue 253][i253].
- [ ] **RQ1-03** Legal, privacy and security: requirements for legal limits.
      Depends on RQ1-01.
      Settles [issue 254][i254].
- [ ] **RQ1-04** Legal, privacy and security: requirements for privacy and security.
      Depends on RQ1-02.
      Settles [issue 255][i255].
- [ ] **RQ1-05** Data and storage: requirements for files and storage.
      Depends on RQ1-02.

### Phase 2: what it does, and how well

Done when every item that has not been dropped is done.

- [ ] **RQ2-01** Emulation: requirements for processors, memory and timing.
      Depends on RQ1-01.
      Settles [issue 256][i256].
- [ ] **RQ2-02** Emulation: requirements for picture, sound, and accessories.
      Depends on RQ1-01 and RQ2-01.
      Settles [issue 257][i257].
- [ ] **RQ2-03** Features: requirements for states and saves.
      Depends on RQ1-01, RQ1-05, RQ2-01, and RQ2-12.
      Settles [issue 258][i258].
- [ ] **RQ2-04** Features: requirements for playing a game: starting and controlling it, controls, speed,
      and the library.
      Depends on RQ1-01, RQ1-02, RQ1-03, RQ1-05, RQ2-12, and RQ2-16.
- [ ] **RQ2-05** Features: requirements for rewind, run-ahead and replay, cheats and tools, achievements, online play,
      links and sync, and picture enhancements.
      Depends on RQ1-03, RQ1-04, RQ2-02, RQ2-03, and RQ2-04.
- [ ] **RQ2-06** Player experience: requirements for accessibility and language.
      Depends on RQ1-02 and RQ2-04.
      Settles [issue 259][i259].
- [ ] **RQ2-07** Player experience: requirements for responsiveness, getting into a game, operating it,
      never losing progress, errors and recovery, and diagnostics and support.
      Depends on RQ1-02, RQ1-04, RQ2-03, and RQ2-04.
      Settles [issue 260][i260].
- [ ] **RQ2-08** Testing: requirements for the accuracy gate, determinism checks, and performance measurement.
      Depends on RQ1-01, RQ1-02, RQ1-03, RQ2-01, and RQ2-03.
      Settles [issue 261][i261].
- [ ] **RQ2-09** Project and engineering: requirements for code rules, dependencies and the toolchain,
      and licences and copied code.
      Depends on RQ1-03 and RQ2-01.
      Settles [issue 262][i262].
- [ ] **RQ2-10** Release and distribution: requirements for verifying a release and for the release process.
      Depends on RQ1-03, RQ1-04, RQ2-08, RQ2-09, and RQ2-15.
- [ ] **RQ2-11** Data and storage: requirements for settings.
      Depends on RQ1-05, RQ2-01, and RQ2-12.
      Settles [issue 263][i263].
- [ ] **RQ2-12** Data and storage: requirements for game identity, data about particular games, memory cards,
      and a console's own storage.
      Depends on RQ1-01, RQ1-03, RQ1-05, RQ2-02, and RQ2-16.
- [ ] **RQ2-13** Platforms: requirements for the app's life cycle, heat, and low memory.
      Depends on RQ1-02 and RQ2-03.
- [ ] **RQ2-14** Release and distribution: requirements for store builds, installing, and updating.
      Depends on RQ1-02, RQ1-03, RQ1-04, and RQ2-10.
      Settles [issue 264][i264].
- [ ] **RQ2-15** Testing: requirements for what runs on each change and before a release, device coverage,
      hostile input, and test content.
      Depends on RQ1-02, RQ1-03, RQ1-04, and RQ2-08.
      Settles [issue 265][i265].
- [ ] **RQ2-16** Emulation: requirements for game files and firmware.
      Depends on RQ1-01, RQ1-03, and RQ1-05.
      Settles [issue 266][i266].
- [ ] **RQ2-17** Platforms: requirements for display and sound on the host.
      Depends on RQ1-02 and RQ2-02.
- [ ] **RQ2-18** Project and engineering: requirements for what may be read, who wrote what,
      and the checks that guard both.
      Depends on RQ1-03.
- [ ] **RQ2-19** Project and engineering: requirements for contributions, money and hosting,
      requests to take something down, and how a document cites.
      Depends on RQ1-03 and RQ2-18.
      Settles [issue 267][i267].
- [ ] **RQ2-20** Emulation: requirements for what each console of waves 2 to 7 needs alone.
      Depends on RQ1-01, RQ2-02, RQ2-11, RQ2-12, RQ2-16, and RQ2-17.
- [ ] **RQ2-21** Features: requirements for the detail of each `could` feature.
      Depends on RQ1-04 and RQ2-05.

### Phase 3: the review

Done when the item is done.

- [ ] **RQ3-01** A review of the whole set: every seed has a file or a recorded reason, no two requirements conflict,
      every `low` requirement names the `high` one it serves, every requirement passes the test for one,
      and the list of requirements that wait for a decision is complete.
      Depends on every item of phases 1, 2, and 4.

### Phase 4: how it is all tested

Done when every item that has not been dropped is done.
The owner added this phase on 2026-12-22.
It is written after phases 1 and 2, because a test checks a requirement that must exist first, and before the review:
ids are never renumbered, so the review keeps its place as phase 3 and waits for this phase.

- [ ] **RQ4-01** Testing: requirements for the kinds of test, and what each must cover.
      Depends on every item of phases 1 and 2.
- [ ] **RQ4-02** Testing: requirements for the tests every console must pass, and the tests only some must pass.
      Depends on RQ4-01.

### Requirements that wait for a decision

These cannot be stated until the owner decides something, so `provisional` does not fit them.
An entry is not an item: it has no checkbox, and it does not hold back a phase.
The pull request that writes the requirement marks the entry.

- **W-01** (RQ1-01) Consoles in no wave, such as the Atari 2600, the PC Engine, the Neo Geo, the home computers,
  the arcade boards, and the Wii.
  Waits for the owner to give one a wave, in the development roadmap.
  RQ1-01 wrote a requirement for each of the 20 consoles in a wave (REQ-0005 to REQ-0024), and none for these.
  The owner also left these to wait on 2026-12-22: the 64DD, the Satellaview, and the SuFami Turbo,
  add-ons with games of their own.
  The console files name what else they leave here: the SC-3000, the PocketStation,
  and the arcade boards built on the Saturn, the Dreamcast, the GameCube, and the PS2.
- **W-02** (RQ1-01) The encrypted consoles that R6-01 does not take up now, such as DSi mode, the Wii U, and the Vita.
  Waits for the owner's decision on each one; the limits on keys and decryption already bind every console.
  RQ1-01 wrote none; REQ-0012 says the DSi is not a model of the DS and waits here.
- **W-03** (RQ2-06) Which languages ship after English.
  Waits for the owner to choose them; every string is translatable from the start (I-09).
- **W-04** (RQ2-14) What a store asks where no research note covers it, such as Google Play.
  Waits for the owner to choose the store, in the release roadmap.
- **W-05** (RQ1-02) Hosts that RQ1-02 wrote no requirement for: the Linux systems of small Arm handhelds, Fire TV,
  the televisions of Samsung and LG, the Xbox, and the Vision Pro.
  Waits for the owner to take one up; the owner named the hosts to support on 2026-12-23 (REQ-0025 to REQ-0033).
  R3-12 recommends against an Xbox build,
  and R3-07 recommends the small Arm handhelds only once the cores that fit them exist.

## Out of scope

- Deciding how anything is built, including the screens and layout of the interface.
  That is stage 2, in ADRs and interface specifications, and the design of each wave.
- Deciding what the first public release includes.
  [P1-03][project] is that decision, made from the approved and provisional requirements.
- Changing an ADR or the architecture overview.
  A disagreement is recorded as an issue, and [P2-01][project] corrects it.
- The order of the consoles and what each wave contains.
  R6-01 proposes it, and the development roadmap confirms it.
- The stores and the checks of one particular release.
  The release roadmap plans those; the requirements say what any release must meet.
- Schedules and plans.
  The roadmaps hold them.
- New research.
  A gap is closed from the notes of the research roadmap, or the requirement is written with no note behind it.

## Risks and open questions

- **About five files in six have no seed behind them.**
  By estimate, about 489 of 617 come from the check of the research notes, and 22 from the owner's addition of phase 4,
  not from R6-04.
  Each such file names the research note it rests on, or says that none does and puts the need to the owner.
  The check of the research was coarse.
  Its readers skimmed some notes, their lists were not compared with the notes line by line,
  and the lists were not kept.
  An item reads its notes again; the estimates above show relative size only.
- **The research and the seeds disagree in places.**
  The check met six cases, listed in [issue 251][i251],
  among them the rate at which a core emits sound (A-08) and what a build does at a panic (A-31).
  Each item puts its cases to the owner, as it does for a seed and an ADR.
- **Requirements that stand alone will repeat what ADRs say.**
  ADRs 0001 to 0018 were written first, and many hold rules that now become requirements too.
  Where the two differ, the requirement is written as the owner decides and [P2-01][project] corrects the ADR.
- **Many architecture seeds may fail the test for a requirement.**
  R6-04 wrote its 32 architecture rules as rules on the code, and the test asks for the need behind each.
  Several seeds may share one need, so an item may write fewer files than it has seeds; it says which seeds merged.
- **Seeds and ADRs already disagree.**
  All but ADR 0007 were written after the seeds, and all before any requirement;
  [Where a seed and an ADR already disagree](#where-a-seed-and-an-adr-already-disagree) lists the cases found.
  Each item puts its cases to the owner, and the issue it opens goes to P2-01.
- **The categories are untried.**
  Whether a need is a feature or a matter of player experience will be clear only once both hold requirements.
  The guide of RQ0-01 records each ruling, and a change of home is a small correction.
  The size rule is a first guess too.
  Twelve files to a sub-category and twenty-five to an item are starting figures.
  An item that finds it is too large for one review is split in a normal pull request.
- **Limits that cut across parts are easy to under-cover.**
  Security, accessibility, and legal limits each keep one home so that each can be checked as a whole,
  and RQ3-01 looks for conflicts.
- **The waves are a target, not a commitment.**
  No requirement names a wave ([folder guide][guide-home]), so a change of order changes no requirement.

[adrs]: ../adr/README.md
[adr19]: ../adr/0019-emulate-the-3ds-and-the-psp-from-decrypted-games-on-rustalgias-own-system-software.md
[i249]: https://github.com/jsamuelsen11/rustalgia-emu/issues/249
[i251]: https://github.com/jsamuelsen11/rustalgia-emu/issues/251
[i253]: https://github.com/jsamuelsen11/rustalgia-emu/issues/253
[i254]: https://github.com/jsamuelsen11/rustalgia-emu/issues/254
[i255]: https://github.com/jsamuelsen11/rustalgia-emu/issues/255
[i256]: https://github.com/jsamuelsen11/rustalgia-emu/issues/256
[i257]: https://github.com/jsamuelsen11/rustalgia-emu/issues/257
[i258]: https://github.com/jsamuelsen11/rustalgia-emu/issues/258
[i259]: https://github.com/jsamuelsen11/rustalgia-emu/issues/259
[i260]: https://github.com/jsamuelsen11/rustalgia-emu/issues/260
[i261]: https://github.com/jsamuelsen11/rustalgia-emu/issues/261
[i262]: https://github.com/jsamuelsen11/rustalgia-emu/issues/262
[i263]: https://github.com/jsamuelsen11/rustalgia-emu/issues/263
[i264]: https://github.com/jsamuelsen11/rustalgia-emu/issues/264
[i265]: https://github.com/jsamuelsen11/rustalgia-emu/issues/265
[i266]: https://github.com/jsamuelsen11/rustalgia-emu/issues/266
[i267]: https://github.com/jsamuelsen11/rustalgia-emu/issues/267
[project]: project.md
[r601]: ../research/topics/synthesis/R6-01-system-scope.md
[r602]: ../research/topics/synthesis/R6-02-quality-targets.md
[r604]: ../research/topics/synthesis/R6-04-seed-requirements.md
[r605]: ../research/topics/synthesis/R6-05-exit-review.md
[req-tpl]: ../requirements/_template.md
[s507]: ../research/spikes/R5-07-toy-recompiler.md
[living]: ../README.md#living-documents
[guide]: ../requirements/README.md
[guide-test]: ../requirements/README.md#what-counts-as-a-requirement
[guide-home]: ../requirements/README.md#where-a-requirement-belongs
[guide-index]: ../requirements/README.md#layout
[guide-change]: ../requirements/README.md#adding-and-changing-a-requirement
