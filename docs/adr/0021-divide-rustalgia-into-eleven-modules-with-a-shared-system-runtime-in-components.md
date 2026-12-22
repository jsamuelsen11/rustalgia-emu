---
title: Divide Rustalgia into eleven modules, with a shared system runtime in Components
status: approved
date: 2026-12-21
---

# Divide Rustalgia into eleven modules, with a shared system runtime in Components

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [One shared framework, with each system built on it](#one-shared-framework-with-each-system-built-on-it)
  - [A component library, with each system on its own](#a-component-library-with-each-system-on-its-own)
  - [Independent cores behind one contract](#independent-cores-behind-one-contract)
  - [A component library, with independent cores behind a contract Rustalgia owns](#a-component-library-with-independent-cores-behind-a-contract-rustalgia-owns)
- [Decision](#decision)
  - [The modules](#the-modules)
  - [The dependency rules](#the-dependency-rules)
  - [What differs from ADR 0008](#what-differs-from-adr-0008)
  - [What differs from R6-03's drawing](#what-differs-from-r6-03s-drawing)
  - [Where controllers and the interface sit](#where-controllers-and-the-interface-sit)
  - [Where the seeds land](#where-the-seeds-land)
  - [One frame, as an illustration](#one-frame-as-an-illustration)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

This ADR replaces [ADR 0008][adr8], which it restates in full with one change.
[ADR 0020][adr20] puts one high-level system runtime, shared by the consoles that run Rustalgia's own system software,
in Components, while ADR 0008's tables give every firmware service to Systems.
An approved ADR is never rewritten, and the owner chose on 2026-12-21 to replace ADR 0008 now,
not to leave the change for P2-01 ([issue 249][i249]).
The rest of this Context is ADR 0008's.

Rustalgia has no code yet, and the first core's crates fix where every later part plugs in.
A module boundary is the hardest thing to move later
(inference, in [`R6-03`][r603-c1]),
and the six Rust emulators studied most often regret their ownership design (inference, in [`R1-91`][r191-imp]).
Each later architecture decision builds on the module map and the core boundary,
so this one is written first ([`R6-03`][r603-rec]).

A module here is a group of crates with one job.
This ADR fixes the modules and which module may depend on which.
The contracts between them, and the rules on content and engineering, are the ADRs that follow.

Constraints:

- States, rewind, run-ahead, movies, and netplay are built once, above one contract,
  for every system ([`R1-90`][r190-rec]).
- A new system must not edit shared files, as Mesen's do ([`R1-90`][r190-opt]),
  or meet a shared timing model it does not fit, as ares's Nintendo 64 did (inference, in [`R1-90`][r190-rec]).
- The frontend owns the window, graphics context, audio device, input, files, and settings storage;
  the core owns machine state, timing, and save states (inference, in [`R1-90`][r190-where]).
- No store build for the iPhone may contain a recompiler ([`R3-01`][r301-rec]).
- [ADR 0007][adr7] fixes the bus for fixed memory maps inside a system's crate.
- [`R6-04`][r604-imp] gives seeds A-08 to A-13 to the module map and the core boundary together ([`R6-04`][r604-arch]).
  Of these the map is the reference for A-12, crates depend only in the map's directions.
  For the others it names the modules each rule applies to, and the ADR on the core boundary states the rule: A-08,
  resampling outside the core; A-09, several machines in one process; A-10, no standard library; A-11,
  host services only through the contract; and A-13, a core that contains another system.
- The map must also allow A-20 and A-22, a build with no recompiler.

Already decided, and not reopened here: the runtime and what it holds ([ADR 0020][adr20]).
The owner chose on 2026-12-14 ([`R6-03`][r603-rec]):

- the eleven modules of R6-03's first candidate;
- that the contract, processor, component, and system crates build without the standard library;
- that a core hosting another system owns it;
- that a core emits sound at its native rate, and resampling runs outside it, in the host library.

## Options considered

The options for the map are [ADR 0008][adr8]'s, restated.
Whether to replace ADR 0008 now or leave it for P2-01 was the owner's choice, and is not weighed again.

[`R1-90`][r190-opt] found five ways to divide an emulator for many systems.
Two are not weighed here: bundling other projects' cores, which carries unresolved licence conflicts,
and a device-model framework, whose breadth only arcade boards need (inference, in [`R1-90`][r190-rec]).

### One shared framework, with each system built on it

- **What:** a shared layer of state, debugger, and contract, in ares a scheduler too, with every system a core on top.
- **For:** a fix to a shared chip improves several systems, and a new system inherits the shared features.
- **Against:** the shared layer names every system, or shuts out the ones its model cannot carry.
- **Evidence:** ares's Nintendo 64 left the shared scheduler,
  and Mesen's new systems edit shared files ([`R1-90`][r190-opt]).

### A component library, with each system on its own

- **What:** processors and chips as separate units over a bus interface; each system keeps its own loop and time.
- **For:** a processor is reused with no knowledge of the system around it.
- **Against:** no shared model of time, so each new system starts its timing again;
  and no layer above the systems to hold a shared feature (this ADR's reading).
- **Evidence:** jgenesis carries eleven systems this way ([`R4-01`][r401-rec]),
  and shares no bus trait and no scheduler ([`R4-01`][r401-share]).

### Independent cores behind one contract

- **What:** cores that each own their machine,
  behind one contract through which a host gives every core the same states, rewind, movies, tools, and netplay.
- **For:** a feature written once reaches every core (mechanism inference, in [`R1-90`][r190-opt]).
- **Against:** the host relies on what each core declares and cannot check it.
- **Evidence:** states break and desyncs follow
  when a libretro core falls short of what it declares ([`R1-90`][r190-opt]).

### A component library, with independent cores behind a contract Rustalgia owns

- **What:** the second option inside the third: reusable processors and chips below, one core per system,
  one contract that Rustalgia writes, and the shared features above the contract.
- **For:** reuse below the contract and one implementation of each feature above it,
  with no shared layer that a new system has to fit or edit.
- **Against:** the contract is designed before the second core exists, and almost every module depends on it.
- **Evidence:** [`R1-90`][r190-rec] favours it on the three options above
  (inference, there); [`R4-01`][r401-rec] gives the same shape as a Rust workspace.

## Decision

We will build a component library with independent cores behind one contract that Rustalgia owns,
in eleven modules whose allowed dependencies are listed below.

### The modules

| Module | Holds | Areas |
|---|---|---|
| Contract | The core trait, host-service traits, time type, and event queue | 3, 10 |
| Processors | One crate per processor family, each generic over its own bus | 1 |
| Components | Video and sound chips, the resampler and mixer, media readers, the system runtime | 4 to 6, 11, 12 |
| Systems | One core per system, owning its machine by value, with its own firmware services | 2, 12, 16 to 18 |
| Engines | Recompilers and the executable-memory crate, beside the interpreters | 1 |
| Session | Durable states, rewind, run-ahead, replays, netplay, cheats, achievements | 8, 9, 14 |
| Tools | Debugger, tracer, scripting, and the debugger protocol | 14 |
| Host library | Settings, game library, pacing, input mapping, rendering, audio output | 5, 7, 13, 23 |
| Adapters | The C ABI, the cold binding surface, libretro, and WebAssembly | 10 |
| Shells | The Swift and Kotlin apps and the desktop frontend | 23 |
| Test harness | The suite manifest, runners, vector harness, and fuzz targets | 15, 21 |

The table is [`R6-03`][r603-c1]'s, with scripting, which [`R1-90`][r190-areas] puts in area 14, named under Tools,
and with area 12, firmware and system software, split as [ADR 0020][adr20] decides:
what more than one console's system needs is in Components, and what is one console's own is in its core.
The areas are R1-90's functional areas.
Areas 20, host threads, and 22, keys and services, are rules that later ADRs carry; area 19, enhancements,
is each system's design ([`R6-03`][r603-c1]).

The modules fall into three bands, with the contract between them.
A solid arrow points from a module to one it may depend on; a dotted arrow is a dependency on the contract.

```mermaid
flowchart BT
  subgraph machines [The emulated machines]
    Processors
    subgraph Components
      Chips[Chips and media readers]
      Runtime[High-level system runtime]
    end
    Systems
    Engines
  end
  subgraph features [Features for every system]
    Session
    Tools
  end
  subgraph app [The application]
    HostLib[Host library]
    Adapters
    Shells
  end
  Contract
  Systems --> Processors
  Systems --> Components
  Engines --> Processors
  HostLib --> Session
  HostLib --> Tools
  HostLib --> Components
  Adapters --> HostLib
  Adapters --> Systems
  Adapters --> Engines
  Shells --> Adapters
  Processors -.-> Contract
  Components -.-> Contract
  Systems -.-> Contract
  Engines -.-> Contract
  Session -.-> Contract
  Tools -.-> Contract
  HostLib -.-> Contract
  Adapters -.-> Contract
```

The test harness stands beside the bands and is left out of the drawing.

### The dependency rules

A crate may depend only on crates of its own module and of the modules listed for it.
A dependency that is not listed fails a check in CI, and nothing is implied by following two arrows
(the owner's choice of 2026-12-16).

| Module | May depend on |
|---|---|
| Contract | Nothing |
| Processors | Contract |
| Components | Contract |
| Systems | Contract, Processors, Components, and a system it hosts or extends |
| Engines | Contract, Processors |
| Session | Contract |
| Tools | Contract |
| Host library | Contract, Session, Tools, Components |
| Adapters | Contract, Host library, Systems, Engines |
| Shells | Adapters |
| Test harness | Contract, Processors, Components, Systems, Engines, Session, Tools |

- **The contract is shared vocabulary, not a layer.**
  A module that implements or calls one of its traits depends on it directly.
- **No shortcuts.**
  A module that needs something from a module it may not name gets it through a module it may name,
  which offers it on purpose.
- **Above the contract, no module names a system.**
  Session, Tools, and the Host library reach a core only through the contract, so each serves every system at once
  ([`R1-90`][r190-rec]; [`R6-03`][r603-c1]).
  Only Adapters join a system, an engine, and the Host library into something that runs.
- **A system may depend on a system it hosts or extends,** never in a circle:
  the SNES on the Game Boy for the Super Game Boy, and the Sega CD on the Genesis ([`R6-01`][r601-nest]).
- **Engines plug into processors.**
  The notes disagree: [`R4-01`][r401-rec] draws recompilers depending on systems,
  and [`R4-08`][r408-imp] has the system pick its engine.
  Here an engine depends on the processor crate whose seam it fills,
  and an adapter gives it to a system when the build enables it, so no core crate names a recompiler
  (the owner's choice of 2026-12-16).
  Whether a cached or intermediate-form interpreter sits in Processors or in Engines is the engine-seam ADR's.
- **Four modules build without the standard library:** Contract, Processors, Components,
  and Systems ([`R6-03`][r603-rec]).
  They are also the modules that the core-boundary ADR's rule on host services, seed A-11, binds.
- **Only the application band and the test harness depend on a crate that reaches the operating system.**
  Session and Tools get files, sockets, and clocks through the contract's host services,
  which the Host library implements; the one exception is the executable-memory crate in Engines ([`R4-08`][r408-imp]).
  No note states this for Session and Tools; it is this ADR's rule.

### What differs from ADR 0008

- Components also holds the high-level system runtime, and Systems holds each console's own firmware services
  ([ADR 0020][adr20]).
- Area 12 is listed under Components as well as Systems.
- Nothing else: every module, arrow, and rule is ADR 0008's.

### What differs from R6-03's drawing

The owner approved R6-03's eleven modules with its diagram of thirteen arrows.
The list above keeps the modules and changes the arrows, because the drawing could not be checked as it stood:

- Engines depend on Processors, not on Systems, and Adapters depend on Engines; nothing used Engines before.
- The Host library depends on Tools; nothing used Tools before.
- The test harness depends on seven modules, not on Systems alone:
  its fuzz targets and vector harness reach below and beside the systems.
- A system may depend on a system it hosts or extends.
- Each dependency on the contract is listed, where the drawing implied most of them.

### Where controllers and the interface sit

No module is named for input or for the interface, because each is split across the contract.
The split follows [`R6-03`][r603-core] and [`R6-03`][r603-host];
the exact line between the Host library and the Shells is the host-layering ADR's,
and is provisional until the iPhone runs.

| Part | Module |
|---|---|
| A console's controller ports and peripherals, as the game sees them | Systems, with shared ones in Components |
| The input packet a core reads, and the settings a core declares | Contract |
| Mapping a pad, keyboard, or touch to emulated buttons; turbo, hold, and chords | Host library |
| Reading the device itself, and haptics, on phones | Shells |
| Menus, the game library's screens, and settings screens | Shells, drawing what the Host library holds |
| Touch controls on phones | Shells |
| The picture, filters, and anything drawn over the game | Host library |
| Translations and accessibility | Shells and the Host library, each for what it draws |

A settings screen names no system: a core declares its settings as typed data through the contract,
and any shell renders them ([`R6-03`][r603-core]).

### Where the seeds land

A check of this ADR's own: every feature and interface seed of [`R6-04`][r604-feat] has a module to hold it.

| Module | Seeds |
|---|---|
| Session | F-01 to F-05, F-07, F-13, F-14, F-16 to F-18 |
| Tools | F-15, F-19 |
| Host library | F-06, F-08 to F-10, F-22; I-12 to I-15 |
| Shells, over the Host library | F-11; I-01 to I-11, I-16 |
| Systems | F-12, F-20, F-21 |

### One frame, as an illustration

This shows the modules at work and decides nothing;
the calls belong to the ADRs on the core boundary and on host layering.
The Host library holds no system by name: it calls whichever core an adapter gave it, through the contract.

```mermaid
sequenceDiagram
  participant Shell
  participant Adapter
  participant Host as Host library
  participant Session
  participant System
  Shell->>Adapter: a touch on button A
  Adapter->>Host: an input event
  Host->>System: run until the frame ends, with A held
  System-->>Host: a picture, sound, and the time reached
  Host->>Session: the frame is done
  Session->>System: take a snapshot, for rewind
  Host-->>Adapter: the picture and sound to present
  Adapter-->>Shell: the frame is shown
```

### Why

- Features above the contract are written once, and processors and chips below it are reused,
  which no other option gives together.
- A new system fits no shared loop and edits no shared file, the two costs the framework studies record.
- Every rule is a missing arrow, so a machine can check it;
  no studied core enforces even the rule that keeps host crates out ([`R2-10`][r210-host]).

Revisit this if a feature of the session cannot be written above the contract for some system,
or if the ADR on host layering, which waits on the iPhone runs, needs a module this map lacks ([`R6-05`][r605-host]).

## Consequences

- Easier: a new system adds one group of crates in Systems, and whatever processors and components it lacks.
  Nothing above the contract changes.
- Easier: the iPhone store build's check is one question, whether an adapter enabled an engine (A-20, A-22).
- Harder: almost every module depends on the contract, so a change there rebuilds every core.
  [`R4-12`][r412-imp] asks the core-boundary ADR to keep it small.
- Harder: each system brings its own timing model, the cost [`R1-90`][r190-opt] records for a component library.
  The time base in the contract limits it, and is the third ADR.
- Given up: a dependency that is not listed needs a new ADR that replaces this one, since an approved ADR is not edited.
- Unchanged: [ADR 0015][adr15] still says firmware services sit in Systems;
  the difference is noted on [issue 249][i249], and P2-01 corrects it.
- R6-01's order: the map gives no reason to change the waves (inference).
  Wave 1 needs every module but Engines, and Tools only as far as the test harness uses a tracer.
  Wave 2 may bring the first dependency of one system on another, the Game Boy Advance on the Game Boy for its games;
  wave 3 brings the first hosted core; wave 7 brings the first recompiler ([`R6-01`][r601-nest]; [`R6-01`][r601-rec]).
  The order stays provisional until the ADR on the core boundary shows what a core must implement.
- Work created: a CI job that compares each crate's dependencies with the table, and the requirement file for A-12;
  A-08 to A-11 and A-13 wait for the core-boundary ADR.
  The eight ADRs that follow come in [`R6-05`][r605-rec]'s order.
  The workspace's folders, which [`R4-12`][r412-rec] sketches, are design,
  as is the layout of each system's settings crates inside Systems.
- Unchanged: [ADR 0007][adr7] sits inside Systems.
  ADR 0008 was the first of the records that stand in for the core-architecture ADR it refers to.
- Risk: the contract grows because so many modules reach it.
  Sign: a change to the contract for the sake of one system.
- Risk: a module passes another module's types through to dodge the list.
  Sign: a crate that re-exports a whole crate of another module.
- Risk: the Host library, Adapters, and Shells split differently once the SwiftUI shell runs on an iPhone.
  Sign: the host-layering ADR moves a service between them; the modules stay (inference, in [`R6-05`][r605-host]).

[adr7]: 0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr15]: 0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md
[adr20]: 0020-share-one-high-level-system-runtime-among-the-consoles-that-need-one.md
[i249]: https://github.com/jsamuelsen11/rustalgia-emu/issues/249
[r190-areas]: ../research/topics/synthesis/R1-90-functional-area-map.md#the-functional-areas
[r190-where]: ../research/topics/synthesis/R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[r190-opt]: ../research/topics/synthesis/R1-90-functional-area-map.md#options-and-trade-offs
[r190-rec]: ../research/topics/synthesis/R1-90-functional-area-map.md#recommendation
[r191-imp]: ../research/topics/synthesis/R1-91-development-patterns.md#implications-for-rustalgia
[r210-host]: ../research/topics/techniques/R2-10-core-and-frontend.md#keeping-host-crates-out-of-the-core
[r301-rec]: ../research/topics/hosts/R3-01-ios-execution.md#recommendation
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r401-share]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#sharing-processors-and-chips-across-systems
[r408-imp]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#implications-for-rustalgia
[r412-rec]: ../research/topics/rust-stack/R4-12-workspace-and-releases.md#recommendation
[r412-imp]: ../research/topics/rust-stack/R4-12-workspace-and-releases.md#implications-for-rustalgia
[r601-nest]: ../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-rec]: ../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r603-c1]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-1-the-module-map
[r603-rec]: ../research/topics/synthesis/R6-03-early-decisions.md#recommendation
[r603-core]: ../research/topics/synthesis/R6-03-early-decisions.md#the-core-boundary
[r603-host]: ../research/topics/synthesis/R6-03-early-decisions.md#host-layering
[r604-feat]: ../research/topics/synthesis/R6-04-seed-requirements.md#features
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
[r605-rec]: ../research/topics/synthesis/R6-05-exit-review.md#recommendation
[r605-host]: ../research/topics/synthesis/R6-05-exit-review.md#host-layering-on-an-iphone
