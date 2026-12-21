---
title: Abort on panic in Rustalgia's apps, after a recovery save
status: approved
date: 2026-12-17
---

# Abort on panic in Rustalgia's apps, after a recovery save

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Unwind everywhere, with a guard at every export](#unwind-everywhere-with-a-guard-at-every-export)
  - [Abort everywhere](#abort-everywhere)
  - [Abort in Rustalgia's apps after a recovery save, and unwind elsewhere](#abort-in-rustalgias-apps-after-a-recovery-save-and-unwind-elsewhere)
- [Decision](#decision)
  - [What happens at a panic](#what-happens-at-a-panic)
  - [The panic rule](#the-panic-rule)
  - [The recovery save](#the-recovery-save)
  - [One choice R5-11 left to the owner](#one-choice-r5-11-left-to-the-owner)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

A panic is Rust's way of stopping at a bug, such as an index out of range.
A build either unwinds, which lets a caller catch the panic and carry on, or aborts, which ends the process.
The choice covers a whole program, so it is made once ([`R5-11`][s511-imp]).

The notes disagree, and [`R6-03`][r603-conf] hands the conflict to its ninth candidate.
[ADR 0016][adr16] took the rest of that candidate and left panics here,
with the items [ADR 0009][adr9] and [ADR 0011][adr11] left open: panics at the exports, and the recovery save.

Constraints:

- State after a core panic cannot be trusted ([`R5-01`][s501-imp]).
- A panic on the core thread under unwind left a running app with a dead core, and nothing told the user
  (tested locally, on the Android emulator, in [`R5-01`][s501-res]).
- A panic that reaches a C boundary aborts the process, since Rust 1.81 ([`R4-01`][r401-crates]).
- Catching a panic works only in a build that unwinds ([`R5-11`][s511-imp]),
  and a failed allocation aborts whatever the build (tested locally, there).
- In a build that aborts, the binding layers' own catches do nothing:
  a panic inside a JNI call aborts instead of becoming an exception (inference, in [`R5-01`][s501-imp]).
- The test harness needs unwinding ([`R4-10`][r410-run]),
  and the libretro crate TetaNES uses refuses to build under abort ([`R4-01`][r401-crates]).
- A panic must not unwind through code a recompiler made, unless unwind tables are registered
  (inference, in [`R4-08`][r408-unsafe]).
- An abort reaches Android's tombstone with the panic's message
  (inference, in [`R4-03`][r403-panic]),
  and Apple's crash report without it, unless the app records it (inference, in [`R4-02`][r402-life]).
- No note designs a recovery save ([`R6-03`][r603-eng]).
- Seeds A-31 and A-32 are this ADR's ([`R6-04`][r604-arch]; [ADR 0016][adr16]).

The owner chose abort in release builds on 2026-12-11 ([`R6-03`][r603-eng]).
The owner's review of 2026-12-14 added the rest ([`R6-03`][r603-rec]): shipped apps abort,
after a recovery save that flushes the battery save and keeps the last snapshot from before the panic; test, fuzzing,
and libretro builds unwind.
This ADR records that decision and writes the recovery save's rules.

Already decided, and not reopened here: a snapshot's layout holds for one run only,
so a state reaches disk through the keyed format ([ADR 0011][adr11]); battery saves stay in files of their own
([ADR 0011][adr11]);
no module below Adapters holds process-wide state, and an adapter may hold what its platform forces on it
([ADR 0009][adr9]); and a patched crate is pinned to a commit ([ADR 0016][adr16]).

Left to design: how often snapshots are kept and written, the files' places and names, the message's wording,
whether a recovery state is encoded ahead of time or in the hook, and how each shell reads the last exit's reason.

## Options considered

### Unwind everywhere, with a guard at every export

- **What:** every build unwinds; each export catches a panic, marks the core faulted, and never resumes it.
- **For:** the app stays open and can say what happened; one profile serves apps, tests, and libretro.
- **Against:** the app lives on beside state that cannot be trusted, and a missed guard is a silent dead core.
- **Evidence:** [`R2-10`][r210-imp], [`R4-02`][r402-rec], and [`R4-04`][r404-rec] recommend a guard at every export;
  R4-02's release profile unwinds, and [`R4-09`][r409-rec] keeps unwinding for the guards;
  TetaNES guards every export that can panic ([`R2-10`][r210-cross]).

### Abort everywhere

- **What:** every build ends the process at a panic.
- **For:** one rule, and no guard to forget.
- **Against:** tests cannot run, and a libretro core would end the frontend that loaded it.
- **Evidence:** jgenesis aborts in its distribution build ([`R4-09`][r409-prof]).

### Abort in Rustalgia's apps after a recovery save, and unwind elsewhere

- **What:** Rustalgia's own apps abort, after saving what was sound before the panic; test, fuzzing,
  and libretro builds unwind, with guards at their exports.
- **For:** no app runs on with a broken core, and the user keeps their progress.
- **Against:** two profiles, and a recovery save to design and test.
- **Evidence:** [`R5-01`][s501-imp] recommends abort in release; the owner chose it ([`R6-03`][r603-rec]).
  TetaNES aborts in its distribution build and unwinds in its libretro build
  ([`R4-09`][r409-prof]; [`R4-01`][r401-crates]).

## Decision

We will end the process at a panic in the release build of every app Rustalgia ships, after a recovery save,
and unwind in test, fuzzing, and libretro builds, where a guard at each export catches the panic.
This is the owner's decision, as [`R6-03`][r603-rec] records it.
It overrides, for Rustalgia's apps, [`R4-02`][r402-rec]'s unwinding release profile, [`R4-03`][r403-rec]'s dropped core,
and [`R4-09`][r409-rec]'s kept unwinding.
The rules of the recovery save are this ADR's where no source is given, since no note designs one.

### What happens at a panic

```mermaid
flowchart TD
  p[A panic, on any thread] --> b{Which build?}
  b -->|A release build of one of Rustalgia's apps| h[The panic hook runs]
  h --> r[Record the message and write the recovery save]
  r --> a[The process ends]
  a --> n[Next launch: report it and offer the recovery state]
  b -->|Libretro| g[The export's guard catches it]
  g --> f[The core is marked faulted and never run again]
  b -->|Tests and fuzzing| t[The harness reports the panic]
  x[A failure that runs no hook] --> a
```

### The panic rule

- **The release build of an app Rustalgia ships ends the process at a panic, on any thread** (A-31).
  It never continues with a core whose state cannot be trusted ([`R5-01`][s501-imp]).
  A-31's "shipped build" is read as that; the libretro core is shipped too, and A-31's own check exempts it.
- **Test, fuzzing, and libretro builds unwind** ([`R6-03`][r603-c9]).
  In a libretro build each export catches the panic and marks the core faulted, and a faulted core is never run again
  ([`R4-02`][r402-rec] gives this rule for exports).
  The frontend that loaded the core is another project's process, which Rustalgia does not end (this ADR's reason).
- **A panic is a bug, never a way to report a failure.**
  A bad file, a refused state, and a missing firmware image are errors that cross the contract
  ([ADR 0009][adr9]; the wording is this ADR's).
- **A reader of untrusted files must not panic on any input** (this ADR's line); fuzzing checks it
  ([`R4-10`][r410-fuzz]; [`R5-11`][s511-imp]).
- **A panic never unwinds through code a recompiler made:** a call from compiled code into Rust stops it at the boundary
  (inference, in [`R4-08`][r408-unsafe]).
  This binds the builds that unwind, and R4-08's exception for registered unwind tables is not taken up.
- **An adapter installs the panic hook and holds what the hook needs.**
  Both are process-wide, which [ADR 0009][adr9] allows an adapter where its platform forces it.

### The recovery save

- **It holds only what was sound before the panic**
  ([`R6-03`][r603-c9]; A-32):
  the last snapshot the host kept, and the battery save as it stood at the same return of the run call.
  Save data handed over during the run call that panicked is not used (this ADR's line).
- **The live core is never read after the panic.**
  The recovery state is made from the snapshot alone, in the keyed format
  ([ADR 0011][adr11]), so the next launch can load it.
- **The battery save is flushed to its own file,** as the owner decided
  ([`R6-03`][r603-c9]; A-32), and the copy it replaces is kept beside it (the kept copy is this ADR's).
- **The recovery state is a file of its own, marked as from a failed session.**
  It never replaces a save state the user made.
- **The next launch reports the panic and offers the recovery state.**
  It is loaded only when the user accepts it (A-32's check; "only when" is this ADR's).
- **The host keeps a snapshot for this even when rewind is off, and writes a recovery save from time to time,**
  since a failed allocation runs no hook ([`R6-03`][r603-c9]; A-32).
  A process the system ends runs none either (this ADR's addition).
- **The hook reaches what it needs without the thread that owns the core,** and covers every machine that is running.
  A panic may come from any thread, the owning one included ([ADR 0010][adr10]; this ADR's line).
- **The hook does a bounded amount of work.**
  If it fails or stalls, the process still ends, and the last periodic save stands (this ADR's line).
- **The panic's message is recorded in a local file the next launch can read**
  ([`R4-02`][r402-rec]; [`R5-01`][s501-imp]), which is also the crash file of seed P-04 ([`R6-04`][r604-priv]).

### One choice R5-11 left to the owner

[`R5-11`][s511-imp] found four panics in chd-rs that only decoding reaches, and gave four ways to deal with them:
a patched copy, decoding each disc once in a separate process, letting release builds unwind, or Rustalgia's own reader.
It recommends the patched copy, and no document records a choice.
This ADR takes the patched copy: where a dependency panics on bad input,
the cause is fixed in a patched copy pinned to a commit ([ADR 0016][adr16]), not caught.

### Why

- State after a core panic cannot be trusted,
  and an unwound panic leaves a live app with a dead core ([`R5-01`][s501-imp]).
- A save taken after the panic could carry the fault into the user's files; one from before it cannot
  (inference from [`R5-01`][s501-imp], in [`R6-03`][r603-c9]).
- The patched copy fixes the cause in four small checks and keeps the panic rule ([`R5-11`][s511-imp]).

Revisit this if the recovery save cannot be made reliable on a host,
or if a dependency that panics on bad input cannot be patched or replaced.

## Consequences

- Easier: a user who meets a bug keeps their battery save, and is offered a state from shortly before it.
- Easier: no guard can hide a panic in an app; the next launch names it.
- Harder: two build profiles, one that aborts and one that unwinds, and both must stay tested.
- Harder: every parser of untrusted files has to be free of panics, or patched,
  and each upstream release of a patched crate is merged by hand.
- Given up: an app that stays open after a core fails, as R4-02 and R4-03 recommended.
- Work created: the requirement files for A-31 and A-32;
  a test that forces a panic in a release build and checks the next launch; and the patched copy of chd-rs.
- Risk: keeping a snapshot when rewind is off costs time each frame, and no source measures a clone's cost
  ([ADR 0011][adr11]).
  Sign: a core's frame time rises with recovery on.
- Risk: the hook cannot write storage on some host, so only the periodic save exists there.
  The web is a likely case (from memory, not checked).
  Sign: the forced-panic test finds no fresh recovery save on that host.

[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr16]: 0016-enforce-the-engineering-rules-with-required-checks.md
[r210-cross]: ../research/topics/techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-imp]: ../research/topics/techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r401-crates]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#crates-features-and-targets
[r402-life]: ../research/topics/rust-stack/R4-02-rust-with-swift.md#life-cycle-memory-warnings-panics-and-errors
[r402-rec]: ../research/topics/rust-stack/R4-02-rust-with-swift.md#recommendation
[r403-panic]: ../research/topics/rust-stack/R4-03-rust-with-kotlin.md#panics-errors-and-crash-reports
[r403-rec]: ../research/topics/rust-stack/R4-03-rust-with-kotlin.md#recommendation
[r404-rec]: ../research/topics/rust-stack/R4-04-rust-with-c-and-cpp.md#recommendation
[r408-unsafe]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#unsafe-code-unwinding-and-debugging-generated-code
[r409-prof]: ../research/topics/rust-stack/R4-09-performance.md#build-profiles-and-code-generation
[r409-rec]: ../research/topics/rust-stack/R4-09-performance.md#recommendation
[r410-run]: ../research/topics/rust-stack/R4-10-testing.md#running-tests-in-rust-libtest-nextest-and-data-driven-harnesses
[r410-fuzz]: ../research/topics/rust-stack/R4-10-testing.md#what-the-emulators-fuzz-and-with-what-oracle
[r603-eng]: ../research/topics/synthesis/R6-03-early-decisions.md#engineering-rules
[r603-conf]: ../research/topics/synthesis/R6-03-early-decisions.md#where-the-notes-conflict
[r603-c9]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-9-engineering-rules
[r603-rec]: ../research/topics/synthesis/R6-03-early-decisions.md#recommendation
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-priv]: ../research/topics/synthesis/R6-04-seed-requirements.md#privacy-and-legal-limits
[s501-res]: ../research/spikes/R5-01-mobile-shells.md#results
[s501-imp]: ../research/spikes/R5-01-mobile-shells.md#implications-for-rustalgia
[s511-imp]: ../research/spikes/R5-11-fuzzing-a-file-parser.md#implications-for-rustalgia
