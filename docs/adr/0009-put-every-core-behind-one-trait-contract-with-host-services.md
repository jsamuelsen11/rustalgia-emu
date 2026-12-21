---
title: Put every core behind one trait contract with host services
status: approved
date: 2026-12-16
---

# Put every core behind one trait contract with host services

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [A libretro-compatible API as the contract](#a-libretro-compatible-api-as-the-contract)
  - [A Rust trait contract of Rustalgia's own, with a trait for each host service](#a-rust-trait-contract-of-rustalgias-own-with-a-trait-for-each-host-service)
  - [A C ABI of Rustalgia's own as the contract](#a-c-abi-of-rustalgias-own-as-the-contract)
  - [A message protocol](#a-message-protocol)
- [Decision](#decision)
  - [The shape](#the-shape)
  - [The call unit](#the-call-unit)
  - [Ownership](#ownership)
  - [What a core may not reach](#what-a-core-may-not-reach)
  - [What crosses](#what-crosses)
  - [One core inside another](#one-core-inside-another)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

[ADR 0008][adr8] puts a Contract module between the emulated machines and everything that serves them.
This ADR decides what that contract is: what a core offers, what it may ask of its host, and who owns what.
Every core and every frontend is written against it, so the first core cannot start without it.

A core here is one emulated system, a crate group in the Systems module.
A host is whatever runs a core: the Host library with Session and Tools, an adapter, a test runner, or another core.
A host service is something asked of the host through the contract.
A core asks for input and a place to put a picture; Session and Tools ask for files, sockets, and clocks
([ADR 0008][adr8]).

Constraints:

- Mesen's frame-only contract grew a side entrance each for debugger stepping, a linked console, and the Super Game Boy;
  five notes recommend a call that runs until a time or an event ([`R2-10`][r210-call]).
- A contract with process-wide state limits how many machines run:
  libretro loads a second copy of a core for a second machine, and melonDS gained instances only in 1.0rc
  ([`R2-10`][r210-rec]; the melonDS point is an inference carried there).
- The Super Game Boy and the Transfer Pak need one core to host another ([`R6-01`][r601-nest]).
- No sleep, host clock, or pacing sits inside the core ([`R2-07`][r207-imp]),
  and host time and randomness enter only as recorded input ([`R2-08`][r208-rec]).
- No studied core enforces keeping host crates out ([`R2-10`][r210-host]).
- [`R6-04`][r604-imp] gives seeds A-08 to A-13 to the module map and this ADR ([`R6-04`][r604-arch]).
  This ADR states the rule for A-08, A-09, A-10, A-11, and A-13.
  It also names the crossings that A-02, A-03, A-05, A-17 to A-19, and Q-11 rest on, which later ADRs specify.

Already decided, and not reopened here:

- The modules and their dependencies ([ADR 0008][adr8]).
- The owner's choices of 2026-12-14 ([`R6-03`][r603-rec]): a host core owns the hosted core and acts as its host,
  through the same run call; a core emits native-rate samples, and resampling runs in the host library;
  and the contract, processor, component, and system crates build without the standard library.

Left to later ADRs: the unit of emulated time and the event queue
(time base);
the forms of a snapshot and of a durable state
(state format);
the engine's plug-in point, and a core's declaration of whether it needs a recompiler
(engine seam); which shell owns which service (host layering); and panics at the exports (engineering rules).
Session modes belong to the Session module.
The shape of two processors on one bus is the owner's to choose ([`R4-01`][r401-rec]), by wave 3 ([`R6-03`][r603-imp]).

## Options considered

[`R2-10`][r210-opt] weighed five contracts.
Its third, a trait for each host service, is a way of cutting the second, and is folded into it here.

### A libretro-compatible API as the contract

- **What:** every core implements libretro's entry points, and Rustalgia's frontends are libretro frontends.
- **For:** about thirty frontends at once, and rewind, run-ahead, and netplay with no work per core.
- **Against:** the frame is the only unit, rates are assumed constant, there is no instance handle,
  and memory is exposed only as host pointers.
- **Evidence:** its one untyped channel grew from 36 requests to 100 in twelve years
  ([`R2-10`][r210-ver], calculated there).

### A Rust trait contract of Rustalgia's own, with a trait for each host service

- **What:** one core trait for time, state, and identity; each host service its own trait,
  passed to the core as a typed parameter; adapters for C, libretro, and the web built over it.
- **For:** the compiler checks the contract; calls are static and errors typed; a core holds no global;
  one service changes without touching the others.
- **Against:** a breaking change reaches every core, and more interfaces have to be kept aligned.
- **Evidence:** jgenesis's contract file changed in 48 commits in about two years, and one workspace absorbed them
  ([`R2-10`][r210-opt]; the absorbing is an inference there).

### A C ABI of Rustalgia's own as the contract

- **What:** an opaque handle on every call and versioned sub-interfaces, with Rust cores behind it.
- **For:** cores can be built apart from frontends, and Swift imports C directly.
- **Against:** every type must be C-compatible, and growth by capability probing would likely repeat libretro's curve
  (inference, in [`R2-10`][r210-opt]).
- **Evidence:** Rust's own type layout may change with each compilation,
  so separately built Rust binaries meet through C-compatible types
  (inference for the consequence, in [`R2-10`][r210-ver]).

### A message protocol

- **What:** commands and events as bounded values on channels between threads or processes.
- **For:** serialisable, and indifferent to threads.
- **Against:** every readback is a round trip.
- **Evidence:** no studied core uses one as its whole boundary ([`R2-10`][r210-opt]).

## Decision

We will put every core behind one Rust trait contract that Rustalgia owns: a core trait that the host calls,
and one trait for each host service that the core calls, with the C ABI, libretro,
and WebAssembly as adapters at the edge.
This is [`R2-10`][r210-imp]'s draft, with the three points the owner settled on 2026-12-14 ([`R6-03`][r603-c2]).

### The shape

An arrow shows who calls whom, not which way the data moves: a core calls the input service, and input comes back.

```mermaid
flowchart LR
  subgraph hostside [A host]
    calls["Calls the core trait: the Host library, Session, Tools, an adapter, a test runner, or a host core"]
    serves["Implements the host services: the Host library, a test runner, or a host core"]
  end
  subgraph coreside [A core: one system]
    impl[Implements the core trait]
    asks[Calls the host services]
  end
  calls -->|run, step, snapshot, restore, read memory, settings, identity| impl
  asks -->|picture, sound, input, media, firmware, save data, clock, link| serves
```

- **One core trait, and one trait for each host service.**
  A service a host lacks is absent or does nothing; the contract keeps a table of which are required,
  and a test checks that each capability a core declares works ([`R2-10`][r210-opt]; [`R2-10`][r210-imp]).
- **Host services are typed parameters of the call,** so the calls on the hot path are static,
  and a core holds no reference to its host between calls ([`R2-10`][r210-inst]).
  How an adapter holds several systems at once is design (this ADR's line).
- **Inside the workspace the contract has no version number,** since cores and hosts compile together.
  The published surfaces, which are the C ABI, the libretro adapter, and the state format,
  carry separate versions of contract, core, and state, with capability queries in place of one number,
  and types that can grow from their first release.
  The C ABI gives every instance an opaque handle.

### The call unit

```mermaid
sequenceDiagram
  participant Host
  participant Core
  participant Services as Host services
  Host->>Core: run until emulated time T
  Core->>Services: read the input recorded for this frame
  Core->>Services: fill the sound buffer, at my native rate
  Core->>Services: fill the picture buffer
  Core-->>Host: the time reached, and the events met
```

- **A core runs until a target emulated time** and returns the time it reached and the events it met,
  a completed frame among them.
- **A one-instruction step** exists beside it, for debuggers.
- **"Run one frame" is a wrapper** over the run call, not a second entrance.
- The unit of time, whether a run may also stop at a requested event,
  and the rules at a return belong to the time-base ADR.

### Ownership

- **A core is a value, owned by one thread at a time.**
  Other threads post requests to the thread that owns it.
- **A core holds no process-wide state** (A-09), so two cores in one process share nothing.
  This ADR extends the rule to every module below Adapters, which no note states;
  an adapter may hold what its platform forces on it, as libretro's lack of a handle does.
- **The host owns the picture and sound buffers;** the core fills them.
- **A core's state is an opaque block that the core writes.**
  Capture and restore cross the contract; the state-format ADR decides their forms.

### What a core may not reach

- **A core reaches files, clocks, picture, sound, and input only through host services** (A-11).
  The rule binds the four modules that build without the standard library: Contract, Processors, Components,
  and Systems (A-10).
- **Two checks enforce it,** the checks of A-10 and A-11 ([`R6-04`][r604-arch]):
  CI builds those crates for a target with no standard library,
  and a dependency ban fails a core crate that depends on a host crate
  (the ban is an untested inference, in [`R2-10`][r210-host]).
- **Media, firmware, and save data cross as bytes or as a virtual directory, never as a path.**
- **Host time enters only through a clock service whose mode is saved,** so a run can be repeated.
- **Input is recorded for each frame at the boundary, and read at the emulated moment the game reads it.**
  This meets both [`R2-07`][r207-imp]'s read at the emulated moment and [`R2-03`][r203-rec]'s entry at a frame boundary
  (inference, in [`R2-10`][r210-io]).

### What crosses

The starting set, from [`R2-10`][r210-imp]'s draft and the notes [`R6-03`][r603-core] lists.
The interface specification keeps the full list and may add to it within the rules above;
a crossing that breaks one of those rules needs a new ADR.

| Direction | Crosses |
|---|---|
| Host to core | Recorded input; a power-on seed; setting values |
| Host to core, on request | Media, firmware, and save data; the clock |
| Core to host | Declarations of its settings and inputs; identity |
| Core to host | Pictures at native values with their metadata; native-rate samples; each frame's actual length |
| Core to host | The inputs read; typed errors and a separate channel of messages for the user; typed events |
| Core to host | Device outputs stamped with emulated time; link packets; save data to keep |
| Core to host | Memory by region, with reads that have no side effect |
| Core to host | For a debugger: a stop reason, registers and memory, and run control |
| Both ways | Snapshot and restore; a frame marked kept, replayed, or speculative; output switched off |

- **Sound:** a core emits samples at its native rate, stated as an exact ratio of its master clock,
  and resampling runs in the Host library (A-08; the owner's choice).
  [`R2-06`][r206-imp] had the core resample; a resampler fix now never changes a state or a replay ([`R6-03`][r603-c2]).
- **Settings:** a core publishes its settings as typed declarations, which any shell renders,
  split into those that change emulation and those that do not ([`R6-03`][r603-core]; A-05).
- **Identity:** the core version, the game's hash, the settings, and which firmware ran.
- **Frame reports:** of Q-11's figures, a core reports each frame's actual length.
  Core time, dropped and repeated frames, and audio underruns are measured by the host around the run call,
  since a core has no host clock and owns no output.
  Q-11's words "the core must report" become "the core boundary", as [`R6-03`][r603-imp] has it (this ADR's reading).

### One core inside another

```mermaid
flowchart TB
  host[Host library] -->|run until T| snes[SNES core]
  snes -->|owns, as a value| gb[Game Boy core]
  snes -->|run until T, converted by an exact ratio| gb
  gb -->|picture, sound, input, link| snes
```

A hosted core is a value its host core owns.
The host core implements the hosted core's host services and drives it through the same run call,
converting time by an exact ratio (A-13; the owner's choice; mechanism an inference, in [`R6-03`][r603-c2]).
The intent, which no note states, is that the Game Boy core is the same crate alone and inside the SNES.
The Transfer Pak follows the same pattern with a Nintendo 64 as the host.

### Why

- A run to a time, with the frame as a wrapper, needs no side entrance for a debugger, a linked console,
  or a hosted core, the three that Mesen's frame-only contract added later.
- Values with no global state give several machines in one process, for link play, netplay, run-ahead,
  and tests ([`R1-92`][r192-core]).
- Bytes, a clock service, and recorded input make a run repeatable and keep the host out of the core,
  and the two checks make that a build failure in place of a review comment.

Revisit this if a system cannot be driven by a run to a time, or if separately built cores become a goal,
which would make the C ABI the contract.

## Consequences

- Easier: states, rewind, run-ahead, replays, netplay, and tools are written once against the core trait.
- Easier: a core runs headless in a test with do-nothing services.
- Harder: a breaking change to the contract reaches every core in the same pull request.
- Harder: a core that wants a file or a clock has to be given a service for it,
  and the no-standard-library rule costs each crate some ceremony ([`R6-03`][r603-c2]).
- Given up: cores built and shipped apart from Rustalgia, and libretro as more than a lossy adapter.
- What adding a system takes: a crate group in Systems that implements the core trait, declares its settings and inputs,
  and calls the host services, with whatever processors and components it lacks,
  and a line in each adapter that offers it ([ADR 0008][adr8]).
- R6-01's order: the contract gives no reason to change the waves (inference).
  Hosting is first tested by the SNES in wave 3
  (inference, in [`R6-01`][r601-designs]),
  and the module map and this ADR are the two records R6-01's confirmation waits on ([`R6-05`][r605-imp]).
  Confirming or changing the order is the owner's.
- Work created: the requirement files for A-08 to A-11 and A-13, with Q-11 reworded;
  the interface specification for the contract; the two CI checks; and the time-base ADR,
  which fixes the unit this ADR's run call counts in.
- Risk: the contract grows a second entrance.
  Sign: a call other than run and step that advances emulated time.
- Risk: a host service becomes a general escape hatch.
  Sign: a service that passes a path, a handle, or a callback the core keeps between calls.
- Risk: hosting is untested until wave 3,
  and no note says how a hosted core's native-rate sound reaches the host beside its host core's own.
  Sign: the SNES needs a call into the Game Boy core that the contract lacks, or resamples inside a core.

[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[r192-core]: ../research/topics/synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r203-rec]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#recommendation
[r206-imp]: ../research/topics/techniques/R2-06-audio.md#implications-for-rustalgia
[r207-imp]: ../research/topics/techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r208-rec]: ../research/topics/techniques/R2-08-save-states.md#recommendation
[r210-call]: ../research/topics/techniques/R2-10-core-and-frontend.md#the-call-unit
[r210-inst]: ../research/topics/techniques/R2-10-core-and-frontend.md#instances-and-process-wide-state
[r210-io]: ../research/topics/techniques/R2-10-core-and-frontend.md#frames-audio-and-input
[r210-ver]: ../research/topics/techniques/R2-10-core-and-frontend.md#errors-threads-and-versioning
[r210-host]: ../research/topics/techniques/R2-10-core-and-frontend.md#keeping-host-crates-out-of-the-core
[r210-opt]: ../research/topics/techniques/R2-10-core-and-frontend.md#options-and-trade-offs
[r210-rec]: ../research/topics/techniques/R2-10-core-and-frontend.md#recommendation
[r210-imp]: ../research/topics/techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r601-nest]: ../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-designs]: ../research/topics/synthesis/R6-01-system-scope.md#what-must-be-designed-before-the-first-system-and-which-system-tests-it
[r603-core]: ../research/topics/synthesis/R6-03-early-decisions.md#the-core-boundary
[r603-c2]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-2-the-core-boundary
[r603-rec]: ../research/topics/synthesis/R6-03-early-decisions.md#recommendation
[r603-imp]: ../research/topics/synthesis/R6-03-early-decisions.md#implications-for-rustalgia
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
[r605-imp]: ../research/topics/synthesis/R6-05-exit-review.md#implications-for-rustalgia
