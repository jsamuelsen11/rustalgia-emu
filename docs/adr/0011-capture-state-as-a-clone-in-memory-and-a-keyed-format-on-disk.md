---
title: Capture state as a clone in memory and a keyed format on disk
status: approved
date: 2026-12-16
---

# Capture state as a clone in memory and a keyed format on disk

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Positional binary of the live types](#positional-binary-of-the-live-types)
  - [Versioned positional records, converted on load](#versioned-positional-records-converted-on-load)
  - [A keyed format with versions and migrations, used for everything](#a-keyed-format-with-versions-and-migrations-used-for-everything)
  - [A fast snapshot in memory, and a keyed format on disk](#a-fast-snapshot-in-memory-and-a-keyed-format-on-disk)
- [Decision](#decision)
  - [The two paths](#the-two-paths)
  - [What a state file holds](#what-a-state-file-holds)
  - [Loading](#loading)
  - [Determinism](#determinism)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

A save state is the whole of a running machine, captured so that play can continue from it.
Run-ahead captures one every frame and rewind one every few frames ([`R2-08`][r208-rewind]);
a state file has to load in later releases.
[ADR 0009][adr9] has capture and restore cross the contract and left their forms here,
and [ADR 0010][adr10] makes every return of the run call a point where a state can be taken.
The first core's layout decides whether its states can last, so this is settled before that core grows.

Constraints:

- Formats that must match one version exactly break often: Dolphin raised its state version about 15,
  and later about 10, times a year, each rise refusing every older state (calculated, in [`R2-08`][r208-fmt]).
- Three of 30 studied projects make a written promise on states (inference, counted, in [`R1-91`][r191-states]).
  All seven home-console studies ask for a versioned format, and three
  for one from the first format ([`R1-90`][r190-imp]).
- A clone of a core that owns all its state by value is a complete snapshot with no format and no version,
  valid inside one run (inference, in [`R2-08`][r208-clone]).
  A shared handle is copied as a handle, not as the device behind it
  (from memory, there), and progress held in a coroutine can be neither cloned nor written out (inference, there).
- Rollback needs the same state and input to give the same result on every machine,
  and anything that changes state counts as input ([`R2-08`][r208-det]).
- [`R6-04`][r604-imp] gives seeds A-14 to A-19 to the state format ([`R6-04`][r604-arch]),
  and [ADR 0010][adr10] handed on A-06, the rule in A-05 that emulation settings travel with a state,
  and A-01's requirement file.
  With them go the feature seeds F-01, F-02, and F-04 ([`R6-04`][r604-feat]).

Already decided, and not reopened here: capture and restore cross the contract, a frame is marked kept, replayed,
or speculative, and a core's state is an opaque block the core writes
([ADR 0009][adr9]);
host time, seeds, and thread timing enter only as recorded input, one thread writes a machine's state,
and no chip runs on its own stack ([ADR 0010][adr10]); durable states, rewind, run-ahead,
and replays live in the Session module ([ADR 0008][adr8]).

Left to the engineering-rules ADR: the recovery save after a panic, seed A-32.
Left to design: the encoding library, compression, the file's layout, encoding off the emulation thread,
and how many snapshots rewind keeps.

## Options considered

[`R2-08`][r208-opt] weighed four.

### Positional binary of the live types

- **What:** derive an encoding from the running structures and write fields in order, under one version that must match.
- **For:** the least code, fast writes, and completeness by construction when derived.
- **Against:** every field change, reorder, or enum change invalidates every older state.
- **Evidence:** used by jgenesis, Dolphin, bsnes, ares, and melonDS; Dolphin's break rate is above.

### Versioned positional records, converted on load

- **What:** plain records kept apart from the live objects, a version raised per release,
  and a loader that branches on it.
- **For:** compact files with a written history of every change; old states load.
- **Against:** a branch kept for ever for each change, and rewind still needs a separate fast route.
- **Evidence:** Ymir's file holds 112 version comparisons ([`R2-08`][r208-opt]).

### A keyed format with versions and migrations, used for everything

- **What:** each field written under its name, a format version apart from the release,
  and a conversion step only when a field's meaning changes.
- **For:** fields can be added, removed, reordered, and widened without a new version.
- **Against:** names cost space and time, and using it every frame pays that cost every frame, as Mesen does.
- **Evidence:** the only shape in the studies with a written, tested promise in Rust, TetaNES's ([`R2-08`][r208-opt]).

### A fast snapshot in memory, and a keyed format on disk

- **What:** two capture paths: a clone of the core for rewind, run-ahead, and rollback,
  and the keyed format above for files.
- **For:** the per-frame paths pay a copy, not an encoding, and the file format can change without touching rewind.
- **Against:** two paths to keep complete, and the core must own its state with no shared handles and no coroutines.
- **Evidence:** TetaNES moved run-ahead from an encoding to a clone,
  and jgenesis takes a partial clone and then encodes it on another thread ([`R2-08`][r208-clone]).

## Decision

We will capture a machine in two ways: a clone of the core, kept in memory, for what happens every frame or so;
and a keyed format with its own version, on disk, for what must last.
This is [`R2-08`][r208-rec]'s recommendation, as [`R6-03`][r603-c4] carries it.

### The two paths

```mermaid
flowchart LR
  core[A running core: a value that owns all its state]
  core -->|clone| snap[Snapshot in memory]
  snap --> fast[Rewind, run-ahead, rollback]
  core -->|write each field under its key| keyed[The core's keyed state]
  keyed --> file[State file: header, keyed state, and the host's own blocks]
  file --> slow[Save states and replays]
```

| | Snapshot | Durable state |
|---|---|---|
| What it is | A clone of the core | Each field under a key assigned once |
| Lives | In memory, for one run | In a file, across releases |
| Has a version | No | Yes, its own |
| Used by | Rewind, run-ahead, rollback | Save states, replays |
| Seed | A-17 | A-14 |

- **A core owns all its state by value,** with no shared handle, no coroutine, and no randomly seeded map,
  so that its clone is a complete snapshot ([`R2-08`][r208-imp]).
- **A snapshot can be taken at any return of the run call** ([ADR 0010][adr10]); A-17 asks for every frame boundary.
- **A snapshot is not a save state:** its layout holds for one run only,
  so a state reaches disk through the keyed path ([`R2-08`][r208-rec]).
  How the recovery save of A-32 does so is the engineering-rules ADR's.
- **A key is assigned once and never derived from the order of declaration** ([`R4-01`][r401-rec]).
- **A core gives a checksum of its state,** which the tests below and netplay compare each frame
  ([`R4-01`][r401-rec]; [`R6-03`][r603-state]).
  It is a crossing to add to the interface specification, as [ADR 0009][adr9] allows.

### What a state file holds

- **A header:** the format's version, the game, the system and its model, the core's version, the emulation settings,
  and the firmware path that ran, whether a dump, a direct boot, or a replacement (A-15).
- **The core's keyed state,** which stays opaque to Session.
- **Blocks the host adds,** such as the active cheats and achievement progress ([`R2-14`][r214-imp]),
  and a picture of the screen (F-02).
- **Battery saves are not in it.**
  They are separate files with a version of their own,
  so no change to the state format can cost a game's own save (A-16).
- **Emulation settings travel with every state, replay, and netplay session** (A-05; rule 6 of [`R2-08`][r208-rec]).

### Loading

```mermaid
flowchart TB
  open[Open a state file and read its header] --> newer{Written by a newer format?}
  newer -->|yes| refuse[Refuse, naming the field that differs]
  newer -->|no| same{Same game, system, model, and firmware path?}
  same -->|no| refuse
  same -->|yes| old{Older format, or older core state?}
  old -->|yes| convert[Convert]
  old -->|no| apply
  convert --> apply[Apply the state's emulation settings]
  apply --> restore[Restore the core]
```

- **Every older version converts on load,** with a conversion step for each older version,
  needed only when a field's meaning changes; a keyed format absorbs the rest ([`R2-08`][r208-opt]).
  [`R6-03`][r603-c4] asks a migration for every state change; this is R2-08's narrower rule.
- **The file's format has one version, apart from the release's.**
  Each core's keyed state carries a version of its own beside it, since cores change at different times
  (this ADR's line).
- **The promise:** Rustalgia loads every state saved by any earlier release, from the first format on
  ([`R6-03`][r603-c4]; F-04).
  CI loads a fixture of every earlier version and replays its recorded input to the expected checksum.
- **A state for another game, system, model, or firmware path is refused,** with a message naming the field,
  as is one from a newer format.
  A-15's check refuses on any differing field, which contradicts F-04 for the core's version,
  so here an older core version converts, and the state's emulation settings are applied in place of a refusal
  (this ADR's reading, for A-15's requirement file).
- **A core converts its own keyed state; Session owns the file around it.**
  Session names no system ([ADR 0008][adr8]), so a core's history of field changes stays with the core
  (this ADR's line).
- **A state file is untrusted input:** every length is bounded on load,
  and the loader is a fuzz target in the test harness ([`R1-90`][r190-areas], area 21; [ADR 0008][adr8]).

### Determinism

A state is only useful if the same state and the same input always give the same result (A-01).
[`R2-08`][r208-rec] gives nine rules for that, as its own inference from what breaks determinism.
[ADR 0010][adr10] states rules 1 to 3, on host time, the power-on seed, and one writing thread, and most of rule 7.
[ADR 0009][adr9] carries rule 8, on the kind of a frame, and the split in rule 6.
This ADR states the rest:

- **Rule 4:** no randomly seeded map, and no order of iteration, reaches emulated results or the encoding.
- **Rule 5:** no host transcendental function and no NaN payload reaches emulated results;
  where a game can observe a guest's floating-point rules, they are modelled in integers.
- **Rule 7:** progress inside an instruction is held in named fields, with no coroutine and no async state.
- **Rule 9, and A-06:** four tests run in the test gate for every core, from the first
  (inference, in [`R2-08`][r208-test]):
  rollback every frame; two processes with a checksum each frame; a run with and without a host mode such as pacing;
  and save, load, and compare with an uninterrupted run.

### Why

- Run-ahead captures every frame, and a clone costs a copy where a keyed encoding costs name work every time.
- A keyed format absorbs most field changes without a new version, and the rest get one conversion each,
  which keeps the promise affordable (inference).
- Keeping the two apart lets the file format change without touching rewind,
  and the core's layout change without breaking files.

Revisit this if a core's clone is too slow to take every frame, which no source measures ([`R2-08`][r208-open]),
or if the keyed format's cost on a real state after compression proves too high.

## Consequences

- Easier: rewind, run-ahead, and replays need nothing more from a core,
  and netplay adds only platform traits and a versioned link-driver state ([`R6-03`][r603-c4]).
- Easier: a field can be added to a core without breaking any saved state.
- Harder: a change to a field's meaning needs a conversion step and a fixture, kept for good.
- Harder: every core is written with its state owned by value and its progress in named fields;
  a design that would be natural with shared handles or coroutines is not available.
- Given up: one capture path, which would be less to keep complete; and positional encodings for files.
- Work created: the requirement files for A-01, A-05, A-06, A-14 to A-19, F-01, F-02, and F-04,
  with A-15's check reworded, and new requirements for rules 4, 5, and 7, which have no seed.
- Work created: the four determinism tests and the fixtures of old formats in the test gate,
  and the state file's layout in an interface specification.
- Unmeasured: how long a clone, a save, and a load take for each core ([`R2-08`][r208-open]).
- Risk: the two paths drift, and a field is cloned but not written, or the reverse.
  Sign: the save, load, and compare test fails while the rollback test passes.
- Risk: the promise is made before the format has met a second system.
  Sign: a conversion that cannot be written without the old core's code.
- Risk: floating-point results differ between hosts.
  Sign: checksums differ across hosts in R5-06's replay, which has not yet run; rule 5 narrows where it can happen.

[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[r190-areas]: ../research/topics/synthesis/R1-90-functional-area-map.md#the-functional-areas
[r190-imp]: ../research/topics/synthesis/R1-90-functional-area-map.md#implications-for-rustalgia
[r191-states]: ../research/topics/synthesis/R1-91-development-patterns.md#save-states-break-and-few-projects-promise-otherwise
[r208-fmt]: ../research/topics/techniques/R2-08-save-states.md#formats-and-how-long-their-states-last
[r208-clone]: ../research/topics/techniques/R2-08-save-states.md#snapshots-in-memory-clone-or-serialise
[r208-rewind]: ../research/topics/techniques/R2-08-save-states.md#rewind
[r208-det]: ../research/topics/techniques/R2-08-save-states.md#what-breaks-determinism
[r208-test]: ../research/topics/techniques/R2-08-save-states.md#how-determinism-is-tested
[r208-opt]: ../research/topics/techniques/R2-08-save-states.md#options-and-trade-offs
[r208-rec]: ../research/topics/techniques/R2-08-save-states.md#recommendation
[r208-imp]: ../research/topics/techniques/R2-08-save-states.md#implications-for-rustalgia
[r208-open]: ../research/topics/techniques/R2-08-save-states.md#open-questions
[r214-imp]: ../research/topics/techniques/R2-14-debugging-and-tools.md#implications-for-rustalgia
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r603-state]: ../research/topics/synthesis/R6-03-early-decisions.md#the-state-format
[r603-c4]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-4-the-state-format
[r604-feat]: ../research/topics/synthesis/R6-04-seed-requirements.md#features
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
