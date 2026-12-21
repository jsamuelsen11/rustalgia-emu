---
title: Early decisions
roadmap_item: R6-03
status: provisional
date: 2026-12-15
---

# Early decisions

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What forces a decision early](#what-forces-a-decision-early)
  - [The module map](#the-module-map)
  - [The core boundary](#the-core-boundary)
  - [The time base](#the-time-base)
  - [The state format](#the-state-format)
  - [The execution engine's seam](#the-execution-engines-seam)
  - [Host layering](#host-layering)
  - [Protected content](#protected-content)
  - [Firmware](#firmware)
  - [Engineering rules](#engineering-rules)
  - [Where the notes conflict](#where-the-notes-conflict)
- [Options and trade-offs](#options-and-trade-offs)
  - [How the decisions are cut](#how-the-decisions-are-cut)
  - [Candidate 1: the module map](#candidate-1-the-module-map)
  - [Candidate 2: the core boundary](#candidate-2-the-core-boundary)
  - [Candidate 3: the time base](#candidate-3-the-time-base)
  - [Candidate 4: the state format](#candidate-4-the-state-format)
  - [Candidate 5: the execution engine's seam](#candidate-5-the-execution-engines-seam)
  - [Candidate 6: host layering](#candidate-6-host-layering)
  - [Candidate 7: protected content](#candidate-7-protected-content)
  - [Candidate 8: firmware](#candidate-8-firmware)
  - [Candidate 9: engineering rules](#candidate-9-engineering-rules)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which decisions Rustalgia's constraints force before the first core,
the Game Boy pilot of [`R6-01`][r601-rec], and writes each up as a candidate ADR.
It writes no ADR file: the roadmap's phase 6 produces candidates only, and the owner kept that rule on 2026-12-14.

The owner set the shape on 2026-12-14: ADRs fix only the minimal module map, the contracts between modules,
and the rules that no module's design can hold, and design documents add the rest.
Nine candidates follow from it: a module map; five contracts, for the core boundary, the time base, the state format,
the execution engine's seam, and host layering; and three rules, for protected content, firmware,
and engineering practice.
Eight rest on evidence the notes already hold; host layering is provisional,
because its phone evidence waits on deferred device runs.

Three findings matter most.
The notes agree on almost every point, but they conflict in five places that a contract has to settle:
the panic rule against the panic guards at each export, the audio rate at the boundary,
a page table against [ADR 0007][adr7]'s decoder, how one core hosts another, and the time unit of a run call.
Timing grain, state layout, and the owner of each piece of state are among the decisions the studied emulators most
regret making late (inference, in R1-91).
And the owner's four settled points (abort on panic after a recovery save, Miri for raw pointers,
a time budget per test ROM, and cargo-deny with the first manifest) sit in the engineering rules.
The owner settled six further points in review on 2026-12-14, listed under [Recommendation](#recommendation),
including three of the five conflicts.

The owner approved the note as provisional on 2026-12-15: it is confirmed once the SwiftUI shell runs on an iPhone,
in [`R5-01`][ph5]'s deferred device runs, which settles candidate 6.

## Scope

- Question: which decisions must be made before the first core, and what should each candidate ADR decide?
- Covered: the decisions that the first core, or a later wave built on it, would break if they were made wrong.
  Decisions that can wait are named under [Implications](#implications-for-rustalgia),
  each with the milestone that forces it.
- Left to other items: quality targets ([`R6-02`][ph6]), requirements ([`R6-04`][ph6]),
  and what the deferred device runs leave unknown ([`R6-05`][ph6]).
- Method: a synthesis of the repository's notes and ADRs on `main` at commit `3f808e5`,
  read on 2026-12-14 by three evidence gatherers, who reported each fact with its heading and marker, and by the writer.
  No outside source was opened, no repository was read, and nothing was built or run.
  The notes are the original texts here, so a claim that restates one note has no marker,
  and a marker a note gives its claim is carried through, as in "(inference, in R2-10)".
- The owner's inputs, given while the scope was set on 2026-12-14: the module, contract, and rule shape;
  candidates only, with no ADR file; and the four settled points, which the owner restated at the start.
  The panic rule dates from 2026-12-11, as [`R5-11`][s511-imp] records.
- Process calls: the four settled points sit in the engineering rules, since this shape has no separate ADR on hosts,
  though the owner first named one; binding tools and packaging,
  which [`R4-02`][r402-rec] and [`R4-03`][r403-rec] meant for that ADR, become design inside the host layer.
  Nothing here is legal advice.

## Findings

### What forces a decision early

[`R1-90`][r190-imp] lists what is designed once for all systems, before the first: the core contract and its call unit,
the time base, the state format and its version policy, instance ownership with no process-wide state,
and the place of rewind, run-ahead, and netplay above the core.
Each was costly to retrofit in a studied emulator: ares left its shared scheduler for the Nintendo 64,
Mesen added three side entrances to its frame call, melonDS gained per-instance objects only in 1.0rc,
and Azahar's clean-up of process-wide state is unfinished
([`R1-90`][r190-imp]; melonDS's timing is partly inference in its study).
[`R1-91`][r191-regret] counts timing grain, state layout, ownership, and licence as 11 of 25 recorded regrets,
each set early and by default (inference, in R1-91).

Rules force themselves differently: a rule on protected content or firmware binds the first line of code
that reads a game or boots one, and a rule on unsafe code
or dependencies binds the first `Cargo.toml` ([`R4-13`][r413-rec]).

What can wait for a system: each core's timing grain, renderers, mappers and coprocessors,
the firmware path of one system, and per-game data ([`R1-90`][r190-imp]).

### The module map

- [`R1-90`][r190-rec] weighed five ways to divide an emulator and favours a component library of processors, chips,
  the resampler, and media readers, with independent cores behind one contract that Rustalgia owns, and states, rewind,
  run-ahead, movies, and netplay built once above that contract.
  A shared framework fixed a timing model that later systems did not fit in ares (inference, in R1-90).
- [`R4-01`][r401-rec] gives the workspace eight groups: a contract crate, processor crates generic over their own bus,
  chip crates, one system crate per system owning its machine by value, recompiler crates outside the systems,
  settings crates, adapters, and test crates; processors and chips depend on the contract, systems on them,
  and adapters on systems.
  [`R4-12`][r412-rec] lays them out as one virtual workspace.
- jgenesis shares processor crates across its systems but no bus or scheduler ([`R4-01`][r401-share]),
  and its common crate carries host helpers, so a processor pulls them in with its contract (inference, in R4-01).
- [ADR 0007][adr7], approved, fixes the bus for fixed memory maps inside a system crate;
  it leaves out buses shared by two processors and a recompiler's page table.
- R1-91's six Rust emulators most often regret their ownership design (inference, in [`R1-91`][r191-imp]).

### The core boundary

- The studies agree on who owns what: the frontend owns the window, graphics context, audio device, input, files,
  and settings storage; the core owns machine state, timing, and save states (inference, in [`R1-90`][r190-where]).
- Frame-only contracts grew side entrances, and five notes recommend a call that runs until a time or an event,
  beside or beneath the frame call ([`R2-10`][r210-call]); R2-03 and R2-07 build the frame call on it.
- libretro has no instance handle, ares uses a process-wide pointer, and melonDS keeps a thread-local console
  (inference, in R1-34); jgenesis passes host services as generic parameters ([`R2-10`][r210-inst]).
- [`R2-10`][r210-imp] drafts this ADR's text: one core trait and one trait per host service;
  a run call to a target emulated time that returns the time reached and the events met;
  a core as a value owned by one thread, with no process-wide state; host time only through a clock service;
  typed settings split by whether they change emulation;
  a C ABI with an opaque handle and a panic guard on every export, and a libretro adapter.
- Two systems need one core to host another: the Super Game Boy, where a SNES hosts a Game Boy, and the Transfer Pak,
  where a Nintendo 64 does ([`R6-01`][r601-nest]; [`R1-90`][r190-imp]).
  R2-10's draft names no mechanism for it;
  SameBoy's libretro adapter holds two machines and steps whichever is behind in returned time ([`R2-10`][r210-dev]).
- The boundary also carries the input packet and polling point of [`R2-13`][r213-imp],
  the debug hooks and session modes of [`R2-14`][r214-imp], the audio contract of [`R2-06`][r206-imp],
  and settings as typed declarations that any shell renders ([`R3-10`][r310-imp]).
- No studied core enforces keeping host crates out; a cargo-deny ban list would make the rule a CI failure
  (inference, in [`R2-10`][r210-host]),
  and so would a build for a target with no host libraries ([`R4-01`][r401-crates]).
  [`R4-01`][r401-rec] leaves to the owner whether core crates build without the standard library.

### The time base

- [`R2-03`][r203-rec] recommends one unsigned 64-bit count per machine, in its master-clock ticks,
  with other oscillators converted at exact integer ratios, never through a float;
  a plain-data event queue of closed kinds, saved by stable kind, never by function pointer;
  catch-up at each access on a shared bus; and a run call to a stated time, each return a save point.
- Within one crystal the dividers are whole numbers, so a count in master clocks needs no fractions
  (inference, in [`R2-03`][r203-sys]).
- Host time, seeds, and input enter only at load, reset, or a frame boundary,
  and pacing changes only when the host sleeps ([`R2-03`][r203-imp]; [`R2-07`][r207-core]).
- Six of seven home-console studies recommend one master clock or scheduler ([`R1-90`][r190-imp]).
- The catch-up check cost 3 to 12 % in instructions on one SM83 core,
  within noise on wall time for two of three bus designs
  (tested locally, in [`R5-04`][s504-imp]); ADR 0007 places it at the top of the decode function.
- R4-01's run call targets master-clock ticks, while R4-08's engine runs to a processor cycle target
  ([`R4-01`][r401-rec]; [`R4-08`][r408-imp]); no note states how the two meet.

### The state format

- [`R2-08`][r208-rec] recommends two capture paths: a clone in memory of a core that owns its state by value,
  for rewind, run-ahead, and rollback;
  and a durable keyed format with its own version and a conversion step for each older version, with fixtures in CI,
  for save states and replays.
  Battery saves stay outside it with their own version.
- Exact-match version schemes break often: Dolphin bumped its version about 15, and later 10, times a year
  (calculated, in [`R2-08`][r208-fmt]); the formats that last append fields to length-prefixed sections or name them.
- Only 3 of 30 studied projects make a written promise on states
  (inference, counted, in [`R1-91`][r191-states]);
  all seven home-console studies ask for a versioned format, and three
  for one from the first format ([`R1-90`][r190-imp]).
- Determinism has to be a property of the first core ([`R2-08`][r208-rec]), with nine rules and four CI tests:
  rollback every frame, two processes with a checksum per frame, with and without a host mode, and save, load,
  and compare (inference from its findings, in R2-08).
- Netplay needs clone and restore at the interface, a checksum per frame,
  and no process-wide state ([`R2-09`][r209-imp]).
- [`R4-12`][r412-rec] gives the state format and the settings schema each its own version, apart from the application's.

### The execution engine's seam

- Every processor from the Game Boy to the DS can run interpreted
  (inference, in R2-01);
  the PSP and 3DS reach speed on iPhones as cached or IR interpreters by the projects' claims; the Nintendo 64, PS1,
  Saturn, and Dreamcast are unmeasured; and the GameCube, Wii, and PS2 need a recompiler ([`R2-01`][r201-sys]).
- [`R2-01`][r201-imp] and [`R4-08`][r408-imp] set the seam: a guest record shared by every engine, reachable by offset;
  a run call that charges cycles per block, plus a precise single step; code-write notices;
  fall-back to the interpreter per instruction; and each core declaring whether it needs, can use,
  or does not need a recompiler, detected at run time.
- R2-01 also asks for a page table of host pointers from the first core;
  ADR 0007 chose a matched decoder for fixed maps and left the recompiler's page table to [`R4-08`][r408-imp].
- No store build may recompile on iOS, and a dormant recompiler is a review risk,
  so the recompiler sits in its own crate behind a build feature
  that the store build never enables ([`R3-01`][r301-rec]).
- R5-07 measured a JIT 3.8 to 5.3 times faster than cached interpreters on a laptop,
  and Cranelift adds 1.3 MiB to an arm64 library (tested locally, in [`R5-07`][s507-sum]).

### Host layering

- [`R3-09`][r309-rec] recommends a Swift app and a Kotlin app, each a thin shell over the shared Rust library,
  and one Rust frontend for Windows, Linux, macOS, and the web.
  The shells own the life cycle, frame timing, surfaces, storage grants, haptics, and native input;
  the library owns the core, states, settings, pacing decisions, mapping, rendering, and mixing ([`R3-09`][r309-imp]).
- Every studied phone app but gopher64's is a native shell ([`R3-09`][r309-rec]),
  and host-free cores aged well while tied frontends aged badly (inference, in [`R1-91`][r191-front]).
- [`R5-01`][s501-imp] built the Android side end to end on the emulator; the SwiftUI app was written but not built,
  and every phone run was deferred on 2026-12-13 ([roadmap][ph5]).

### Protected content

- [`R0-02`][r002-rec] recommends taking up systems whose games are not encrypted first
  (its option 1),
  deciding encrypted systems one by one, and, where one is taken up, accepting decrypted input only,
  with no decryption code, no keys, and no links to tools (option 3's first variant).
  Every filing, judgment, and notice it found targets decryption at run time with keys the user supplies.
- It plans around United States law, with the United Kingdom and the European Union as a second check
  where they are stricter; the owner kept that baseline ([`R6-01`][r601-legal]).
- Whether a lock-out check on an unencrypted game is an access control is undecided,
  and only a court can decide it ([`R0-02`][r002-open]).
- The owner decided on 2026-12-13: unencrypted systems first; each encrypted system decided on its own, later;
  and the 3DS alone in wave 4, provisional until its encryption is decided ([`R6-01`][r601-rec]).
  R6-01 also recommends leaving the makers' online services out at first, as R1-04 does,
  and reads a DS dump whose secure area is decrypted as decrypted input, from R1-12; both are recommendations,
  not decisions ([`R6-01`][r601-rec]).

### Firmware

- [`R2-12`][r212-rec] recommends one firmware interface in each core with a class per system: no firmware,
  check and hand over, BIOS games call, no clean description, large unencrypted operating system, encrypted,
  and home computers.
  A replacement or high-level service is written only where hardware tests describe the behaviour,
  and the user's dump is optional when supplied.
  It ships no maker image, no image of unstated origin, and no other project's replacement; it draws no maker logo;
  and it writes no replacement until a replacement process is an ADR.
- [`R2-12`][r212-imp] gives that process six steps, from permitted sources to separate legal handling of fonts.
- [ADR 0006][adr6] puts every replacement BIOS and boot ROM in the closed tier.
- The owner chose on 2026-12-13 that the Dreamcast's target is Rustalgia's own replacement BIOS,
  so that users need no file, and that the descrambling question is a recorded risk ([`R6-01`][r601-rec]).
- Dreamcast executables are scrambled on the disc
  (tertiary, in [`R1-23`][r123-legal]);
  the statute counts descrambling a scrambled work as circumvention,
  and a high-level BIOS that boots a disc image descrambles it itself (inference, in R1-23).
  [`R1-23`][r123-rec] also recommends no automatic region patch; [`R2-12`][r212-rec] weighs neither question (observed).
- [`R2-12`][r212-rec]'s Dreamcast class is its own high-level emulation, its option 4; its option 3,
  a replacement image that runs on the guest processor, is a different route.

### Engineering rules

- **Unsafe code:** [`R4-13`][r413-rec] forbids it in the workspace,
  outside named exception crates that document their invariants and run under Miri where Miri reaches.
  Miri checks one execution and lacks most foreign interfaces, so it never reaches the iOS, Android, JNI,
  or libretro boundaries (inference, in [`R4-13`][r413-tools]).
  ADR 0007's safe decoder removes the raw-pointer bus from the exception list.
- **Dependencies:** [`R4-13`][r413-rec] recommends a committed lock file, crates.io only,
  cargo-deny on every pull request, cargo-vet with imported audits, and each new crate name confirmed by hand;
  [`R4-04`][r404-rec] binds a C library only where no Rust crate has the quality needed, and never from a core.
- **Toolchain:** an exact stable pinned, and one `rust-version`, the lowest of stable minus three, Debian sid,
  and the Flathub extension, never below what dependencies need, which is 1.97 today ([`R4-13`][r413-rec]).
- **Test gate:** a required, firmware-free gate from the first core,
  with a manifest recording each suite's oracle and expected failures ([`R2-15`][r215-imp]; [`R4-10`][r410-rec]).
  R5-05 found timeouts took 80 % of its run time at a 10 s budget,
  and recommends a budget per ROM a little above the longest finishing test (inference, in [`R5-05`][s505-imp]).
- **Panics:** the notes disagree.
  [`R2-10`][r210-imp], [`R4-02`][r402-rec], [`R4-03`][r403-rec], and [`R4-04`][r404-rec] catch panics at every export,
  and [`R4-09`][r409-rec] keeps unwinding in release for that reason; [`R5-01`][s501-imp] recommends abort in release,
  because state after a core panic cannot be trusted and an unwound panic leaves a live app with a dead core;
  and the owner chose abort in release builds on 2026-12-11 ([`R5-11`][s511-imp]).
  Tests need unwinding, and TetaNES's libretro crate refuses to build under abort
  ([`R4-10`][r410-rec]; [`R4-01`][r401-crates]).
  Under abort, a failed allocation and four chd-rs panics cannot be caught; R5-11 recommends a patched chd-rs
  ([`R5-11`][s511-imp]).
- No note designs a recovery save (searched: every note for "recovery save", "autosave", and "panic hook").

### Where the notes conflict

| Conflict | Between | Settled in |
|---|---|---|
| Abort on panic against a guard at every export | The owner, R5-01; R2-10, R4-02 to R4-04, R4-09 | Candidate 9 |
| Native-rate samples against a core that resamples | R2-10 and R2-07; R2-06 | Candidate 2 |
| A page table of host pointers from the first core | R2-01; ADR 0007 | Candidate 5 |
| No mechanism for one core hosting another | R1-90 and R6-01; R2-10 | Candidate 2 |
| Master-clock ticks against processor cycles | R4-01; R4-08 | Candidate 3 |

## Options and trade-offs

### How the decisions are cut

- **Many ADRs, one per area:** an ADR for each of R1-90's 23 areas and each library choice.
  Every choice is recorded, but most would be design detail frozen before any design exists.
- **One architecture ADR:** a single record of the whole structure.
  It reads in one place, but any change reopens all of it.
- **A minimal set:** a module map, the contracts between modules, and the rules no module can hold,
  with design adding the rest; this is the shape the owner chose on 2026-12-14.

Each candidate below follows the ADR template's parts in brief: context, options, the recommended decision,
and consequences, with its readiness.
"Ready" means the evidence is complete enough for the owner to decide now;
"provisional" means a named later result could change it.

### Candidate 1: the module map

- **Context:** the first core's crates fix where every later module plugs in,
  and a module boundary is the hardest thing to move (inference from [`R1-90`][r190-rec] and [`R4-01`][r401-rec]).
- **Options:** a shared framework (ares, Mesen); a component library with independent cores (jgenesis);
  independent cores behind one contract (libretro); a host
  that bundles other projects' cores; a device model (MAME) ([`R1-90`][r190-opt]).
- **Recommended decision:** we will build a component library with independent cores behind one contract
  that Rustalgia owns, in these modules, each a group of crates:

| Module | Holds | Functional areas |
|---|---|---|
| Contract | The core trait, host-service traits, time type, and event queue | 3, 10 |
| Processors | One crate per processor family, each generic over its own bus | 1 |
| Components | Video and sound chips, the resampler and mixer, and media readers | 4, 5, 6, 11 |
| Systems | One core per system, owning its machine by value, with its firmware services | 2, 12, 16 to 18 |
| Engines | Recompilers and the executable-memory crate, beside the interpreters | 1 |
| Session | Durable states, rewind, run-ahead, replays, netplay, cheats, achievements | 8, 9, 14 |
| Host library | Settings, game library, pacing, input mapping, rendering, audio output | 5, 7, 13, 23 |
| Adapters | The C ABI, the cold binding surface, libretro, and WebAssembly | 10 |
| Shells | The Swift and Kotlin apps and the desktop frontend | 23 |
| Tools | Debugger, tracer, and the debugger protocol | 14 |
| Test harness | The suite manifest, runners, vector harness, and fuzz targets | 15, 21 |

```mermaid
flowchart BT
  Processors --> Contract
  Components --> Contract
  Systems --> Processors
  Systems --> Components
  Engines --> Systems
  Session --> Contract
  HostLib[Host library] --> Session
  HostLib --> Components
  Adapters --> HostLib
  Adapters --> Systems
  Shells --> Adapters
  Tools --> Contract
  Tests[Test harness] --> Systems
```

- **The dependency rules:** an arrow points from a module to one it may use,
  and no module below the session layer uses one above it.
  The session layer and tools reach a core only through the contract, so they serve every system at
  once ([`R1-90`][r190-rec]).
  Areas 20 (host threads) and 22 (keys and services) are rules, carried by candidates 3 and 7;
  area 19 (enhancements) is per-system design.
- **Consequences:** a new system adds one systems crate and whatever processors and components it lacks;
  a change to the contract rebuilds every core, so it stays small ([`R4-12`][r412-imp]);
  ADR 0007 sits inside the systems module unchanged.
- **Readiness:** ready.

### Candidate 2: the core boundary

- **Context:** every core and every frontend is written against this contract,
  and the studied contracts that began frame-only grew side entrances ([`R2-10`][r210-call]).
- **Options:** a libretro-compatible API; Rustalgia's own Rust trait contract with a libretro adapter;
  per-capability traits; a C ABI of its own; a message protocol ([`R2-10`][r210-opt]).
- **Recommended decision:** we will adopt R2-10's draft,
  Rustalgia's own trait contract with per-capability host-service traits and adapters at the edge,
  and settle its two open points:
  - **Hosting:** a hosted core is a value owned by its host core, which implements the hosted core's host services
    (picture, sound, input, link)
    and drives it through the same run call, converting time by an exact ratio
    (inference from [`R2-10`][r210-dev] and [`R2-03`][r203-rec]).
  - **Audio:** the core emits samples at its native rate, stated as an exact ratio of its master clock,
    and the shared resampler and mixer of [`R2-06`][r206-imp] run in the host library, taking its rate correction;
    this keeps pacing out of the core, as [`R2-07`][r207-core] asks,
    and keeps the core's output deterministic (inference).
  - **Host crates:** the contract, processor, component, and system crates build without the standard library,
    so that a host service reached by mistake fails the build
    (inference from [`R2-10`][r210-host] and [`R4-01`][r401-crates]).
- **Consequences:** the Super Game Boy and Transfer Pak need no side entrance;
  a resampler fix never changes a state or a replay; the no-std rule costs each crate a little ceremony,
  and anything that needs a file or a clock has to come through a host service.
- **Readiness:** ready; the hosting mechanism is first tested by the SNES in wave 3 ([`R6-01`][r601-designs]).

### Candidate 3: the time base

- **Context:** timing grain is among the most regretted early choices, in C++ and Rust alike
  (inference, in [`R1-91`][r191-regret]).
- **Options:** cooperative threads; catch-up from a leading processor; lockstep per cycle;
  a global event scheduler with per-domain clocks; a per-system choice behind one contract;
  host threads for guest processors ([`R2-03`][r203-opt]).
- **Recommended decision:** we will adopt R2-03's per-system choice behind one contract:
  one unsigned 64-bit count of master-clock ticks per machine;
  exact integer ratios to every other clock in the same crystal, and a part on its own oscillator keeping its own count,
  converted with the remainder carried; a plain-data event queue saved by stable kind;
  a run call that runs until a target time or an event the caller asked for, and returns the time reached;
  and host time, seeds, and input entering only as inputs.
  An engine's cycle target is the run target divided by its processor's ratio,
  so the two units of [`R4-01`][r401-rec] and [`R4-08`][r408-imp] meet exactly (inference).
- **Consequences:** one thread owns all emulated state,
  and a helper thread may do only work the machine cannot observe ([`R2-03`][r203-imp]); a part on its own crystal,
  such as the SNES sound processor, needs a nominal rate chosen, which [`R2-03`][r203-open] leaves open.
- **Readiness:** ready.

### Candidate 4: the state format

- **Context:** every studied emulator with save states records a break, a format tied to memory layout, or no rule
  (inference, in [`R1-91`][r191-states]).
- **Options:** positional binary of live types; versioned positional records;
  a keyed format with versions and migrations; a fast snapshot plus a durable keyed format ([`R2-08`][r208-opt]).
- **Recommended decision:** we will use a clone of the machine as the snapshot in memory
  and a durable keyed format with its own version, conversion from every older version, fixtures in CI, and the game,
  model, core version, and emulation settings recorded with each state; battery saves keep a separate version;
  and a written compatibility promise holds from the first format.
  Determinism is a property of the first core, with R2-08's rules and its four tests in the test gate.
- **Consequences:** progress inside an instruction lives in named fields, never in coroutines ([`R2-08`][r208-rec]);
  every state change needs a migration and a fixture; rewind, run-ahead, and replays need nothing more from a core,
  and netplay adds only platform traits and a versioned link-driver state ([`R2-09`][r209-imp]).
- **Readiness:** ready.

### Candidate 5: the execution engine's seam

- **Context:** iPhone store builds may not recompile, and the GameCube and PS2 cannot reach speed without it
  ([`R3-01`][r301-rec]; [`R2-01`][r201-sys]).
- **Options:** a plain interpreter only; a cached or IR interpreter beside it; a recompiler per family;
  a shared IR recompiler; ahead-of-time translation ([`R2-01`][r201-opt]); and, for the back end, Cranelift,
  a hand-written emitter, or no recompiler ([`R4-08`][r408-opt]).
- **Recommended decision:** we will make every processor's interpreter the reference,
  give every core R4-08's six-part seam from the start, and have each core declare whether it needs, can use,
  or does not need a recompiler.
  Recompilers live in the engines module behind a build feature that store builds never enable,
  and the page table of host pointers that R2-01 asks for belongs to the engines, not to the first core's bus.
- **Consequences:** a system that needs a recompiler is left out of iPhone store builds by its declaration;
  the executable-memory crate is the only crate with unsafe code on code pages ([`R4-08`][r408-imp]).
- **Readiness:** ready; where the iPhone's interpreter line falls is [`R6-05`][ph6]'s, not this seam's.

### Candidate 6: host layering

- **Context:** the host's shape decides which code is shared and which is written
  once per platform ([`R3-09`][r309-rec]).
- **Options:** one shared layer of Rust libraries; SDL 3 as the shared layer; a native shell per platform;
  a shared Rust layer on desktop with native shells on phones ([`R3-09`][r309-opt]).
- **Recommended decision:** we will put a Rust library below every host,
  thin Swift and Kotlin shells above it on phones, and one Rust frontend on desktops and the web,
  with the services split as [`R3-09`][r309-imp] tables them.
  Binding tools and packaging are design within this layer.
- **Consequences:** features land once, in the library; each phone shell owns its life cycle and frame timing,
  which the time base meets only as input.
- **Readiness:** provisional, until the SwiftUI shell is built and run,
  which waits on [`R5-01`][s501-imp]'s deferred device runs.

### Candidate 7: protected content

- **Context:** encryption is the common fact in every console-emulator action found ([`R0-02`][r002-rec]).
- **Options:** emulate only unencrypted systems; require keys from the user; accept decrypted input only,
  or embed a published key ([`R0-02`][r002-opt]).
- **Recommended decision:** we will take up unencrypted systems first,
  decide each encrypted system on its own before it is built, and accept only decrypted input for any that is taken up,
  with no decryption code, no keys, no links to tools, and no dumping guides;
  the makers' online services stay out at first.
  The 3DS stays provisional in wave 4, as the owner decided ([`R6-01`][r601-rec]);
  a DS dump with a decrypted secure area counts as decrypted input, as R6-01 reads the evidence.
- **Consequences:** each encrypted system's decision is recorded beside this rule when it is made.
- **Risks, recorded as findings:** whether a lock-out check on an unencrypted game is an access control,
  which only a court can settle ([`R0-02`][r002-open]); and a notice against decrypted-input emulation,
  of which none has been found, which would move the PSP and 3DS out of the plan (inference, in [`R6-01`][r601-change]).
- **Readiness:** ready.

### Candidate 8: firmware

- **Context:** the first core boots without firmware,
  but its interface decides how every later system boots ([`R2-12`][r212-imp]).
- **Options:** the user's dump; direct boot from a documented state; Rustalgia's own replacement image;
  high-level emulation of system software; the maker's published files ([`R2-12`][r212-opt]).
- **Recommended decision:** we will adopt R2-12's firmware classes behind one interface, ship no maker image,
  no image of unstated origin, and no other project's replacement, draw no maker logo,
  and write no replacement until R2-12's six-step process is in force, as part of this decision.
  The Dreamcast's target, as the owner chose, is Rustalgia's own high-level BIOS, R2-12's class for it,
  not a replacement image run on the guest processor; following R1-23, Rustalgia applies no automatic region patch.
- **Consequences:** users of the first three classes supply nothing; systems with no clean description,
  such as the Sega CD and Saturn, need the user's dump.
- **Risks, recorded as findings:** a high-level Dreamcast BIOS that boots a disc image descrambles its executables,
  which the statute counts as circumvention
  (inference, in [`R1-23`][r123-legal]); and the fact of scrambling rests on a tertiary source.
- **Readiness:** ready.

### Candidate 9: engineering rules

- **Context:** these rules bind the first `Cargo.toml`,
  and the lint gate is the one check that does not depend on a reviewer noticing ([`R4-13`][r413-rec]).
- **Options:** for each rule, the pairs [`R4-13`][r413-rec] weighed
  (cargo-deny alone or with cargo-vet; a pinned toolchain or the latest;
  unsafe code forbidden outside named crates or allowed with review), and for panics, unwinding or abort in release.
- **Recommended decision:** we will adopt R4-13's recommendations and the owner's four points:
  - **Panics** (the owner's): shipped release builds abort on panic, after a recovery save; test, fuzzing,
    and libretro builds unwind, and the guards at each export stay for them.
    The recovery save flushes the battery save and keeps the last snapshot taken at a frame boundary before the panic,
    both marked as from a failed session, never a state captured after the panic (inference from [`R5-01`][s501-imp]).
  - **Miri** (the owner's): Miri runs on every crate with raw pointers; where it cannot reach a foreign interface,
    sanitisers and device tests carry the check ([`R4-13`][r413-tools]).
  - **Test budgets** (the owner's): the test manifest gives each ROM a time budget, a field added to R2-15's list.
  - **cargo-deny** (the owner's): it is added with the first `Cargo.toml`, with the rest of R4-13's supply chain;
    a patched crate is pinned to a commit.
  - The unsafe-code lint, the toolchain pin, and the firmware-free test gate follow R4-13 and R2-15.
- **Consequences:** a failed allocation still aborts with no hook, so the last periodic snapshot is the only recovery;
  the FFI crates need sanitiser jobs beside Miri; the libretro build carries its own profile.
- **Readiness:** ready.
  When written as files, the ADR template's one-decision rule may split this candidate into three ADRs:
  dependencies and unsafe code, the test gate, and panics (a process call).

### Recommendation

Write the nine candidates as the owner's ADRs once [`R6-05`][ph6] closes the research, in the order above,
because each later candidate builds on the module map and the core boundary.
Candidates 1 to 5 and 7 to 9 are ready; candidate 6 waits on the phone runs.
The four settled points are the owner's.
The owner reviewed the draft on 2026-12-14, one decision at a time, and decided:

- **Module map:** the eleven modules of candidate 1, with dependencies pointing one way.
- **Panics:** the recovery save flushes the battery save and keeps the last frame-boundary snapshot from
  before the panic, both marked as from a failed session, never the state after it; shipped apps abort, and test,
  fuzzing, and libretro builds unwind.
- **Dreamcast:** Rustalgia's own BIOS is a high-level BIOS, not a replacement image.
- **Hosting:** a host core owns the hosted core and acts as its host, through the same run call.
- **Audio:** the core emits native-rate samples, and resampling runs outside it, in the host library.
- **Core crates:** the contract, processor, component, and system crates build without the standard library.

The other resolutions, the engines' page table and the meeting of the two time units, are this note's recommendations,
and the owner decides them with the ADRs.

## Implications for Rustalgia

- **Decisions that design takes, with the milestone that forces each:**
  - by the first playable build, at the end of wave 1: the graphics stack ([`R4-05`][r405-rec]), the interface toolkit
    ([`R4-07`][r407-rec]), the audio, window, and input libraries ([`R4-06`][r406-rec]), and the binding tools and
    packaging ([`R4-02`][r402-rec]; [`R4-03`][r403-rec]);
  - by the first public release: the distribution routes ([`R3-03`][r303]; [`R3-06`][r306]), desktop packaging
    ([`R3-07`][r307]; [`R3-08`][r308]), and version numbering ([`R4-12`][r412-rec]);
  - by the first outside contribution: a policy on AI-assisted work
    and review by more than one person ([`R1-91`][r191-imp]), a rule rather than design, which becomes its own ADR then;
  - by wave 3: the shape of two processors on one bus, which [`R4-01`][r401-rec] leaves to the owner before the DS;
  - by wave 5: the media file contract for discs ([`R2-11`][r211]);
  - later: netplay ([`R2-09`][r209-imp]) and every per-system choice of timing grain, renderer, and mapper.
- **R6-02's targets** need the core boundary to report core time a frame ([`R4-09`][r409-imp]), the actual frame length,
  and dropped and repeated frames ([`R2-07`][r207-imp]); audio underruns are this note's addition (inference).
- **The seed requirements ([`R6-04`][ph6])** take each candidate's rule as a requirement, such as no process-wide state,
  no host service inside a core, and a state promise.
- **Owner choices still open:** the two remaining conflict resolutions, each candidate as a whole,
  and whether R6-01's order changes once the module map shows what adding a system takes.

## Open questions

- Does the host layering hold on an iPhone, and what does the SwiftUI shell cost?
  Only the deferred device runs of [`R5-01`][ph5] answer it; [`R6-05`][ph6] carries it.

## Sources

Every source is a note or ADR of this repository, read on 2026-12-14 at commit `3f808e5` of `main`.

- Roadmap: [Research roadmap][roadmap], phases 5 and 6.
- ADRs: [0006, Read sources by tier][adr6], [0007, Decode fixed memory maps with a matched decoder][adr7].
- Policy: [Legal baseline][r002] (`R0-02`).
- Family survey: [Sega Saturn and Dreamcast][r123] (`R1-23`).
- Synthesis: [Functional-area map][r190] (`R1-90`), [Development patterns][r191] (`R1-91`), [System scope][r601]
  (`R6-01`).
- Techniques: [CPU execution][r201] (`R2-01`), [Timing and scheduling][r203] (`R2-03`), [Audio][r206] (`R2-06`),
  [Sync and latency][r207] (`R2-07`), [Save states][r208] (`R2-08`), [Netplay][r209] (`R2-09`),
  [Core and frontend][r210] (`R2-10`), [Media formats][r211] (`R2-11`), [Firmware][r212] (`R2-12`),
  [Input and peripherals][r213] (`R2-13`), [Debugging and tools][r214] (`R2-14`), [Verifying accuracy][r215] (`R2-15`).
- Hosts: [iOS execution][r301] (`R3-01`), [iOS distribution][r303] (`R3-03`), [Android distribution][r306] (`R3-06`),
  [Linux][r307] (`R3-07`), [Windows][r308] (`R3-08`), [Cross-platform layers][r309] (`R3-09`), [User interface][r310]
  (`R3-10`).
- Rust stack: [Rust core architecture][r401] (`R4-01`), [Rust with Swift][r402] (`R4-02`), [Rust with Kotlin][r403]
  (`R4-03`), [Rust with C and C++][r404] (`R4-04`), [Graphics libraries][r405] (`R4-05`),
  [Audio, windowing, and input][r406] (`R4-06`), [User interface toolkits][r407] (`R4-07`),
  [Recompilation in Rust][r408] (`R4-08`), [Performance][r409] (`R4-09`), [Testing][r410] (`R4-10`),
  [Workspace and releases][r412] (`R4-12`), [Supply chain, MSRV, and unsafe code][r413] (`R4-13`).
- Spikes: [Mobile shells][s501] (`R5-01`), [Bus designs][s504] (`R5-04`), [Headless test ROM runner][s505] (`R5-05`),
  [Toy recompiler][s507] (`R5-07`), [Fuzzing a file parser][s511] (`R5-11`).

[roadmap]: ../../../roadmap/research.md
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr7]: ../../../adr/0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[r002]: ../policy/R0-02-legal-baseline.md
[r002-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[r002-open]: ../policy/R0-02-legal-baseline.md#open-questions
[r123]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[r123-legal]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#legal-exposure
[r190]: R1-90-functional-area-map.md
[r190-where]: R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[r190-rec]: R1-90-functional-area-map.md#recommendation
[r190-imp]: R1-90-functional-area-map.md#implications-for-rustalgia
[r191]: R1-91-development-patterns.md
[r191-regret]: R1-91-development-patterns.md#regrets-and-their-lessons
[r191-states]: R1-91-development-patterns.md#save-states-break-and-few-projects-promise-otherwise
[r191-front]: R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r191-imp]: R1-91-development-patterns.md#implications-for-rustalgia
[r601]: R6-01-system-scope.md
[r601-rec]: R6-01-system-scope.md#recommendation
[r601-legal]: R6-01-system-scope.md#legal-risk
[r601-nest]: R6-01-system-scope.md#systems-inside-systems
[r601-designs]: R6-01-system-scope.md#what-must-be-designed-before-the-first-system-and-which-system-tests-it
[r201]: ../techniques/R2-01-cpu-execution.md
[r201-sys]: ../techniques/R2-01-cpu-execution.md#which-systems-need-which-strategy
[r201-imp]: ../techniques/R2-01-cpu-execution.md#implications-for-rustalgia
[r203]: ../techniques/R2-03-timing-and-scheduling.md
[r203-sys]: ../techniques/R2-03-timing-and-scheduling.md#what-the-systems-ask-of-the-time-base
[r203-rec]: ../techniques/R2-03-timing-and-scheduling.md#recommendation
[r203-imp]: ../techniques/R2-03-timing-and-scheduling.md#implications-for-rustalgia
[r206]: ../techniques/R2-06-audio.md
[r206-imp]: ../techniques/R2-06-audio.md#implications-for-rustalgia
[r207]: ../techniques/R2-07-sync-and-latency.md
[r207-core]: ../techniques/R2-07-sync-and-latency.md#what-pacing-asks-of-the-core
[r208]: ../techniques/R2-08-save-states.md
[r208-fmt]: ../techniques/R2-08-save-states.md#formats-and-how-long-their-states-last
[r208-rec]: ../techniques/R2-08-save-states.md#recommendation
[r209]: ../techniques/R2-09-netplay.md
[r209-imp]: ../techniques/R2-09-netplay.md#implications-for-rustalgia
[r210]: ../techniques/R2-10-core-and-frontend.md
[r210-call]: ../techniques/R2-10-core-and-frontend.md#the-call-unit
[r210-inst]: ../techniques/R2-10-core-and-frontend.md#instances-and-process-wide-state
[r210-dev]: ../techniques/R2-10-core-and-frontend.md#devices-media-links-and-debuggers
[r210-host]: ../techniques/R2-10-core-and-frontend.md#keeping-host-crates-out-of-the-core
[r210-imp]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r211]: ../techniques/R2-11-media-formats.md
[r212]: ../techniques/R2-12-firmware.md
[r212-rec]: ../techniques/R2-12-firmware.md#recommendation
[r212-imp]: ../techniques/R2-12-firmware.md#implications-for-rustalgia
[r213]: ../techniques/R2-13-input-and-peripherals.md
[r213-imp]: ../techniques/R2-13-input-and-peripherals.md#implications-for-rustalgia
[r214]: ../techniques/R2-14-debugging-and-tools.md
[r214-imp]: ../techniques/R2-14-debugging-and-tools.md#implications-for-rustalgia
[r215]: ../techniques/R2-15-verifying-accuracy.md
[r215-imp]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[r301]: ../hosts/R3-01-ios-execution.md
[r301-rec]: ../hosts/R3-01-ios-execution.md#recommendation
[r303]: ../hosts/R3-03-ios-distribution.md
[r306]: ../hosts/R3-06-android-distribution.md
[r307]: ../hosts/R3-07-linux-platform.md
[r308]: ../hosts/R3-08-windows-platform.md
[r309]: ../hosts/R3-09-cross-platform-layers.md
[r309-rec]: ../hosts/R3-09-cross-platform-layers.md#recommendation
[r309-imp]: ../hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r310]: ../hosts/R3-10-user-interface.md
[r310-imp]: ../hosts/R3-10-user-interface.md#implications-for-rustalgia
[r401]: ../rust-stack/R4-01-rust-core-architecture.md
[r401-rec]: ../rust-stack/R4-01-rust-core-architecture.md#recommendation
[r401-share]: ../rust-stack/R4-01-rust-core-architecture.md#sharing-processors-and-chips-across-systems
[r402]: ../rust-stack/R4-02-rust-with-swift.md
[r402-rec]: ../rust-stack/R4-02-rust-with-swift.md#recommendation
[r403]: ../rust-stack/R4-03-rust-with-kotlin.md
[r403-rec]: ../rust-stack/R4-03-rust-with-kotlin.md#recommendation
[r404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[r404-rec]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#recommendation
[r405]: ../rust-stack/R4-05-graphics-libraries.md
[r405-rec]: ../rust-stack/R4-05-graphics-libraries.md#recommendation
[r406]: ../rust-stack/R4-06-audio-windowing-input.md
[r406-rec]: ../rust-stack/R4-06-audio-windowing-input.md#recommendation
[r407]: ../rust-stack/R4-07-ui-toolkits.md
[r407-rec]: ../rust-stack/R4-07-ui-toolkits.md#recommendation
[r408]: ../rust-stack/R4-08-recompilation-in-rust.md
[r408-imp]: ../rust-stack/R4-08-recompilation-in-rust.md#implications-for-rustalgia
[r409]: ../rust-stack/R4-09-performance.md
[r409-imp]: ../rust-stack/R4-09-performance.md#implications-for-rustalgia
[r410]: ../rust-stack/R4-10-testing.md
[r410-rec]: ../rust-stack/R4-10-testing.md#recommendation
[r412]: ../rust-stack/R4-12-workspace-and-releases.md
[r412-rec]: ../rust-stack/R4-12-workspace-and-releases.md#recommendation
[r412-imp]: ../rust-stack/R4-12-workspace-and-releases.md#implications-for-rustalgia
[r413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
[r413-rec]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md#recommendation
[r413-tools]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md#tools-that-check-unsafe-code
[s501]: ../../spikes/R5-01-mobile-shells.md
[s501-imp]: ../../spikes/R5-01-mobile-shells.md#implications-for-rustalgia
[s504]: ../../spikes/R5-04-bus-designs.md
[s504-imp]: ../../spikes/R5-04-bus-designs.md#implications-for-rustalgia
[s505]: ../../spikes/R5-05-headless-test-rom-runner.md
[s505-imp]: ../../spikes/R5-05-headless-test-rom-runner.md#implications-for-rustalgia
[s507]: ../../spikes/R5-07-toy-recompiler.md
[s511]: ../../spikes/R5-11-fuzzing-a-file-parser.md
[s511-imp]: ../../spikes/R5-11-fuzzing-a-file-parser.md#implications-for-rustalgia
[r190-opt]: R1-90-functional-area-map.md#options-and-trade-offs
[r210-opt]: ../techniques/R2-10-core-and-frontend.md#options-and-trade-offs
[r203-opt]: ../techniques/R2-03-timing-and-scheduling.md#options-and-trade-offs
[r203-open]: ../techniques/R2-03-timing-and-scheduling.md#open-questions
[r208-opt]: ../techniques/R2-08-save-states.md#options-and-trade-offs
[r201-opt]: ../techniques/R2-01-cpu-execution.md#options-and-trade-offs
[r408-opt]: ../rust-stack/R4-08-recompilation-in-rust.md#options-and-trade-offs
[r309-opt]: ../hosts/R3-09-cross-platform-layers.md#options-and-trade-offs
[r002-opt]: ../policy/R0-02-legal-baseline.md#options-and-trade-offs
[r212-opt]: ../techniques/R2-12-firmware.md#options-and-trade-offs
[r123-rec]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[r401-crates]: ../rust-stack/R4-01-rust-core-architecture.md#crates-features-and-targets
[r409-rec]: ../rust-stack/R4-09-performance.md#recommendation
[r207-imp]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r601-change]: R6-01-system-scope.md#what-would-change-the-order
[s507-sum]: ../../spikes/R5-07-toy-recompiler.md#summary
