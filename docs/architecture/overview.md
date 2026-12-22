---
title: Architecture overview
status: approved
date: 2026-12-21
---

# Architecture overview

## Contents

<!-- toc -->
- [Scope](#scope)
- [Overview diagram](#overview-diagram)
  - [The apps on each platform](#the-apps-on-each-platform)
- [Diagram parts](#diagram-parts)
  - [Contract](#contract)
  - [Processors](#processors)
  - [Components](#components)
  - [Systems](#systems)
  - [Engines](#engines)
  - [Session](#session)
  - [Tools](#tools)
  - [Host library](#host-library)
  - [Adapters](#adapters)
  - [Shells](#shells)
  - [Test harness](#test-harness)
- [Rules](#rules)
- [Walk-throughs](#walk-throughs)
  - [One frame, from a button press to the screen](#one-frame-from-a-button-press-to-the-screen)
  - [Saving and loading a state](#saving-and-loading-a-state)
  - [Plugging in a controller](#plugging-in-a-controller)
  - [Playing with touch controls on a phone](#playing-with-touch-controls-on-a-phone)
  - [Showing a settings screen](#showing-a-settings-screen)
  - [A game calls its console's system](#a-game-calls-its-consoles-system)
- [Decisions](#decisions)
- [Change log](#change-log)
<!-- tocstop -->

## Scope

This is the whole of Rustalgia's architecture in one place, for a reader who has not read the ADRs.
It shows the modules, what each one does, how they work together, and the decisions behind them.

It decides nothing.
Each ADR records one decision and is not rewritten once approved, so no ADR can hold the whole picture;
this document holds it, and a statement that an ADR decides links to that ADR.
What the ADRs leave open stays in the ADRs.
If this document and an ADR disagree, the ADR is right and this document has a defect.

Three words are used throughout, as [ADR 0009][adr9] defines them:

- A **core** is one emulated console.
- A **host** is whatever runs a core: Rustalgia's own app, an adapter for another program, a test, or another core.
- A **host service** is something asked of the host through the Contract.
  A core asks for the player's input or a place to put the picture; Session and Tools ask for files.

There is no emulator code yet.
Everything below describes what the ADRs have fixed for the code that will be written.

The walk-throughs show the modules working together.
A step, or its order, is fixed only where a bullet cites an ADR for it; the rest is one possible arrangement.
They are not a list of calls: the calls belong to the interface specifications, none of which is written yet.

## Overview diagram

Rustalgia is eleven modules ([ADR 0021][adr21], which replaces [ADR 0008][adr8] with one change).
A module is a group of crates with one job.
Nine of them fall into three bands, and the Contract is the vocabulary they share; the eleventh, the test harness,
stands beside the bands and is left out of the picture, as [ADR 0021][adr21]'s own diagram leaves it out.

```mermaid
flowchart BT
  subgraph machines [The emulated machines]
    Processors["Processors: the chips that run a game's code"]
    subgraph Components [Components: parts that more than one console uses]
      Chips["Video and sound chips, and media readers"]
      Runtime["The high-level system runtime, shared by consoles that run Rustalgia's own system software"]
    end
    Systems["Systems: one core for each console"]
    Engines["Engines: recompilers, faster than an interpreter"]
  end
  subgraph features [Features for every console]
    Session["Session: states, rewind, replays, and netplay"]
    Tools["Tools: the debugger and tracer"]
  end
  subgraph app [The application]
    HostLib["Host library: settings, pacing, picture, and sound"]
    Adapters["Adapters: put a build together, and face other languages"]
    Shells["Shells: the apps a user opens"]
  end
  Contract["Contract: the shared vocabulary"]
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

| Arrow | Means |
|---|---|
| Solid | The module at the tail may depend on the module at the head |
| Dotted | The module depends on the Contract |

How to read it, from [ADR 0021][adr21] unless a bullet cites another:

- The arrows, with two additions that are not drawn, are the complete list:
  a core may depend on a core it hosts or extends,
  and the test harness may depend on the seven modules outside the application.
  Any other dependency fails a check in CI, and nothing is implied by following two arrows.
- The bottom band is the consoles themselves.
  Components holds the one high-level system runtime that consoles running Rustalgia's own system software share,
  drawn as its own box; each console's own services stay in its core in Systems ([ADR 0020][adr20]).
  The middle band is what every console gets, written once.
  The top band is the app around them.
- Session, Tools, and the Host library never name a console.
  They reach a core only through the Contract, which is why one rewind serves every console.
- Only Adapters join a core, an engine, and the Host library into something that runs.
  A console that is offered is a line in each adapter that offers it ([ADR 0009][adr9]).

### The apps on each platform

The picture above shows the modules.
This one shows what the top band becomes on each platform ([ADR 0018][adr18], provisional until the phone runs).
An arrow means "depends on".

```mermaid
flowchart TD
  subgraph shells [Shells: one app for each kind of platform]
    ios["Swift app: iPhone and iPad"]
    android["Kotlin app: Android"]
    desktop["Rust frontend: Windows, Linux, macOS, and the web"]
  end
  shells --> adapters["Adapters: the bridge from each app to the shared code"]
  adapters --> lib["Host library, with Session and Tools"]
  adapters --> cores["Systems and Engines: the consoles, and their recompilers"]
```

Who does what, from the table in [ADR 0018][adr18], which is the part the phone runs may change:

| Job | Shared Rust library | Desktop frontend | iPhone and iPad app | Android app |
|---|---|---|---|---|
| Emulation, states, settings | Owns | - | - | - |
| Picture | Draws | Gives a window | Gives a view | Gives a surface |
| Frame timing | Takes a target time | Present modes, refresh rate | The display link | The frame callback |
| Sound | Mixes, resamples, buffers | The device stream | The audio session | Performance hints |
| Input devices | The packet a core reads | Pads and keys | Controllers and touch | Input events and touch |
| Pacing and input mapping | Decides | Feeds display ticks and events | The same | The same |
| Files | Takes bytes and descriptors | Pickers and paths | Picker and bookmarks | Storage grants |
| Life cycle | Pauses, saves, resumes on request | Window events | Scenes, the save deadline | Activity, configuration |
| Haptics and sensors | Asks | Pad rumble | Haptics and motion | Vibrator and sensors |

- Windows and Linux take the Rust frontend. macOS, the web, and Linux handhelds take it as optional hosts
  ([ADR 0018][adr18], provisional).
- Each phone gets a native app, so that it uses the platform's own life cycle, storage, input, and frame timing.
  The app is thin: a feature lives in the shared library, so it is written once and reaches every platform
  ([ADR 0018][adr18], provisional).
- Emulation, states, and emulation settings are the same on every platform.
  A state saved on one loads on every other that offers its console ([ADR 0018][adr18], provisional).
- Menus, the game library's screens, and settings screens belong to the app,
  which draws them from what the Host library holds; a phone's touch controls are the app's too.
  The game's picture, and anything drawn over it, belongs to the library
  ([ADR 0021][adr21]; the exact line is [ADR 0018][adr18]'s, provisional).
- A player on a phone uses the touch controls or a controller
  ([ADR 0018][adr18], provisional); both walk-throughs are below.
- What the screens look like, and which interface toolkit and graphics stack draw them, are not chosen:
  [ADR 0018][adr18] leaves them to design.

## Diagram parts

### Contract

The words every other module shares: what a host may ask of a core, what a core may ask of its host,
how time is counted, and how a setting is described.
It is shared vocabulary, not a layer: a module that uses one of its interfaces depends on it directly
([ADR 0021][adr21]).

**Example:** the time type, one count of a machine's master-clock ticks ([ADR 0010][adr10]).

**Does not:** depend on another module ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21], with its contents in [ADR 0009][adr9], [ADR 0010][adr10], and [ADR 0012][adr12].

### Processors

The chips that run a game's code, one crate for each processor family ([ADR 0021][adr21]).
Every processor has a plain interpreter,
which carries out one instruction at a time and is the reference that every faster engine is checked against
([ADR 0013][adr13]).

**Example:** a processor's plain interpreter; a cached interpreter, if one is written, lives here too
([ADR 0013][adr13]).

**Does not:** name a console or a recompiler; the Contract is the only module it may depend on ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21] and [ADR 0013][adr13].

### Components

The other chips and parts that more than one console can use: video and sound chips, the resampler and mixer,
and readers for game media ([ADR 0021][adr21]).
It also holds the one high-level system runtime that every console running Rustalgia's own system software shares:
call dispatch, service tests, the switch to a player's module, guest threads, kernel objects, files, memory, and text
([ADR 0020][adr20]).

**Example:** the resampler.
It lives here, and the Host library runs it, because a core gives out sound at its own native rate ([ADR 0009][adr9]).

**Does not:** depend on a console; the Contract is the only module it may depend on ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21]; the runtime by [ADR 0020][adr20].

### Systems

One core for each console.
A core owns its whole machine, built from processors and components, with the console's firmware services
([ADR 0021][adr21]); those services use the shared runtime in Components ([ADR 0020][adr20]).
It is a value that one thread owns at a time, and it shares nothing with any other core in the process
([ADR 0009][adr9]).

**Example:** the Game Boy core.
The intent is that it is the same crate when it runs alone and when the SNES core runs it for the Super Game Boy
([ADR 0009][adr9]).

**Does not:** open a file, read the host's clock, draw, play sound, or read a controller itself.
It asks its host for each through a host service ([ADR 0009][adr9]).

**Decided by:** [ADR 0021][adr21] and [ADR 0009][adr9]; its bus by [ADR 0007][adr7], its timing by [ADR 0010][adr10],
its state by [ADR 0011][adr11], and its boot by [ADR 0015][adr15].

### Engines

Faster ways to run a processor than an interpreter.
The module holds only what makes machine code for the host: recompilers and the crate that manages executable memory
([ADR 0013][adr13]).
An engine plugs into a processor, and an adapter hands it to a core when the build includes it,
so no core names a recompiler ([ADR 0021][adr21]).

**Example:** the executable-memory crate, the only crate with unsafe code on code pages ([ADR 0013][adr13]).

**Does not:** appear in an iPhone store build ([ADR 0013][adr13]).

**Decided by:** [ADR 0021][adr21] and [ADR 0013][adr13].

### Session

What a player can do with a running game on any console: save states, rewind, run-ahead, replays, netplay, cheats,
and achievements ([ADR 0021][adr21]).
Each is written once, against the Contract.

**Example:** rewind, which keeps snapshots of the core; a snapshot is a clone of the core, held in memory
([ADR 0011][adr11]).

**Does not:** name a console.
It also never looks inside a core's saved state, which stays opaque to it ([ADR 0021][adr21]; [ADR 0011][adr11]).

**Decided by:** [ADR 0021][adr21] and [ADR 0011][adr11].

### Tools

What a developer uses to look inside a running game: the debugger, the tracer, scripting, and the debugger protocol
([ADR 0021][adr21]).

**Example:** the debugger, which uses the Contract's one-instruction step ([ADR 0009][adr9]).

**Does not:** open a file or a socket itself.
Like Session, it gets them through host services that the Host library provides ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21].

### Host library

The shared part of the app: settings, the game library, pacing, input mapping, drawing the picture, and sound output
([ADR 0021][adr21]).
With Session and Tools it is part of the one Rust library under every app Rustalgia ships,
and a feature lives in that library so that every platform gets it ([ADR 0018][adr18], provisional).

**Example:** the settings store.
Every module declares its own settings, and in Rustalgia's own apps only the Host library stores them
([ADR 0012][adr12]).

**Does not:** name a console.
It calls whichever core an adapter gave it, through the Contract ([ADR 0021][adr21]).

**Decided by:** [ADR 0021][adr21], [ADR 0012][adr12], and [ADR 0018][adr18], which is provisional.

### Adapters

The edges where the shared code meets a shell or another program: the C interface, the bridges to the phone apps,
libretro, and WebAssembly ([ADR 0021][adr21]; [ADR 0016][adr16]).
An adapter is also where a build is put together: it joins the cores, the engines, and the Host library
([ADR 0021][adr21]).

**Example:** the libretro adapter, through which another project's frontend runs a Rustalgia core ([ADR 0018][adr18]).

**Does not:** name a processor crate; a core offers its own processor's interpreters ([ADR 0013][adr13]).

**Decided by:** [ADR 0021][adr21], [ADR 0009][adr9], and [ADR 0018][adr18].

### Shells

The apps a user opens: a Swift app for iOS and iPadOS, a Kotlin app for Android,
and one Rust frontend for desktops and the web ([ADR 0018][adr18]).
A shell owns what only the platform can do, such as the app's life cycle, the screen surface, file pickers,
and touch controls, and it draws the menus and settings screens from what the Host library holds
([ADR 0021][adr21]; [ADR 0018][adr18]).

**Example:** the touch controls on a phone ([ADR 0021][adr21]).

**Does not:** decide anything about emulation ([ADR 0018][adr18]).

**Decided by:** [ADR 0021][adr21] and [ADR 0018][adr18], which is provisional until the phone runs.

### Test harness

What proves the rest is right: the list of test suites, the runners, the harness for test vectors, and the fuzz targets
([ADR 0021][adr21]).
It may depend on the seven modules outside the application ([ADR 0021][adr21]).

**Example:** the fuzz target for the loader of state files, which treats every state file as untrusted input
([ADR 0011][adr11]).

**Does not:** need a firmware file to run the tests that a pull request must pass ([ADR 0016][adr16]).

**Decided by:** [ADR 0021][adr21] and [ADR 0016][adr16].

## Rules

These rules belong to no single module.
Each is one line here; the ADR holds the rule in full.

- **Dependencies run only where the module map lists them,** and CI fails any other ([ADR 0021][adr21]).
- **Nothing below Adapters holds process-wide state,** so several machines can run in one process ([ADR 0009][adr9]).
- **Each machine counts time in ticks of its own master clock,** as a whole number.
  No floating-point number carries time, and there is no unit shared by all consoles ([ADR 0010][adr10]).
- **Host time, seeds, and input are recorded.**
  The host's time, random seeds, and input enter only at load, at reset, or at a frame boundary ([ADR 0010][adr10]).
- **One thread owns a machine's state** ([ADR 0010][adr10]).
- **The same state and the same input always give the same result,** and four tests check it for every core
  ([ADR 0011][adr11]).
- **A state saved by any earlier release still loads** ([ADR 0011][adr11]).
- **A setting is handed to the module that declared it; no module looks one up** ([ADR 0012][adr12]).
- **The interpreter is the reference.**
  Every other engine must reach the same state and the same cycle count ([ADR 0013][adr13]).
- **Rustalgia holds no decryption code and no key,** and it accepts only games that are already plain
  ([ADR 0014][adr14]).
- **Rustalgia ships no maker's firmware.**
  It writes a firmware service of its own only by a fixed process that starts from hardware tests ([ADR 0015][adr15]).
- **The engineering rules are held by checks that a pull request must pass,** never by review alone:
  unsafe code only in named crates, every dependency locked and every new one read by a named person,
  one pinned compiler, and a test gate that needs no firmware ([ADR 0016][adr16]).
- **A panic is a bug, never a way to report a failure.**
  In the release build of Rustalgia's apps it ends the process, after a recovery save; test, fuzzing,
  and libretro builds catch it instead ([ADR 0017][adr17]).
- **A feature lives in the shared library, and a shell stays thin** ([ADR 0018][adr18], provisional).

## Walk-throughs

### One frame, from a button press to the screen

```mermaid
sequenceDiagram
  participant Shell
  participant Adapter
  participant Host as Host library
  participant Core
  participant Session
  Shell->>Adapter: a touch on button A, and a display tick
  Adapter->>Host: the same, as events
  Note over Host: maps the touch to the console's A button
  Note over Host: this frame's input is recorded at the frame boundary
  Host->>Core: run until the frame ends
  Core->>Host: asks for the input recorded for this frame
  Core->>Host: fills the sound buffer, at its native rate
  Core->>Host: fills the picture buffer
  Core-->>Host: the time reached, and the events met
  Host->>Session: the frame is done
  Session->>Core: take a snapshot, for rewind
  Note over Host: resamples and mixes the sound, and draws the picture
  Host-->>Adapter: the picture and sound to present
  Adapter-->>Shell: the frame is shown
```

- The shell reads the touch and passes it in with the display's ticks.
  The library, not the shell, decides when the core runs ([ADR 0018][adr18], provisional).
- The Host library turns a touch, a key, or a pad button into one of the console's buttons ([ADR 0021][adr21]).
- Input is recorded for each frame at the frame's boundary, and the core reads it at the emulated moment the game does
  ([ADR 0009][adr9]).
- The host runs a core until a target time, and "run one frame" is that same call ([ADR 0009][adr9]).
  The time is counted in master-clock ticks ([ADR 0010][adr10]).
- The host owns the picture and sound buffers, and the core fills them.
  The core's sound is at its native rate, and the Host library resamples it ([ADR 0009][adr9]).
- Every return from the run call is a point where a snapshot can be taken ([ADR 0010][adr10]).
  The host keeps one even when rewind is off, for the recovery save ([ADR 0017][adr17]).
- The diagram follows the one in [ADR 0021][adr21], which is an illustration there too.

### Saving and loading a state

Saving:

```mermaid
sequenceDiagram
  participant Shell
  participant Host as Host library
  participant Session
  participant Core
  Shell->>Host: the user asks to save, through an adapter
  Host->>Session: save a state
  Session->>Core: write your state, each field under its key
  Core-->>Session: the keyed state, with a version of its own
  Note over Session: puts a header and the host's own blocks around it
  Session->>Host: store this file, through a host service
  Host-->>Shell: saved
```

Loading:

```mermaid
sequenceDiagram
  participant Host as Host library
  participant Session
  participant Core
  Host->>Session: load this state
  Session->>Host: fetch the file, through a host service
  Note over Session: reads the header
  alt a newer format, or another game, system, model, or firmware path
    Session-->>Host: refused, with a message that names the field
  else the state can be used
    Note over Session,Core: the file is converted, if an older format wrote it
    Session->>Core: convert your keyed state, if an older version wrote it
    Note over Host,Core: the state's emulation settings are applied
    Session->>Core: restore
    Host->>Core: which settings are now in force?
  end
```

- There are two ways to capture a machine.
  A snapshot is a clone of the core, kept in memory for rewind, run-ahead, and rollback.
  A state file is written field by field under keys, so that it lasts across releases ([ADR 0011][adr11]).
- A state file holds a header, the core's keyed state, and blocks the host adds,
  such as the active cheats and a picture of the screen.
  The header names the format's version, the game, the system and its model, the core's version, the emulation settings,
  and which firmware path ran ([ADR 0011][adr11]).
- A game's own battery save is not in the state file.
  It is a separate file, so no change to states can cost it ([ADR 0011][adr11]).
  A firmware image is never copied into a state either ([ADR 0015][adr15]).
- Session owns the file, and the core converts its own keyed state, because Session names no console.
  On loading, the order is convert, apply the state's emulation settings, then restore ([ADR 0011][adr11]).
- Session reaches files through host services that the Host library provides ([ADR 0021][adr21]).
- A state brings its emulation settings as a whole set.
  The core holds the values in force, so after any restore the host reads them back from the core ([ADR 0012][adr12]).

### Plugging in a controller

```mermaid
sequenceDiagram
  participant Shell
  participant Adapter
  participant Host as Host library
  participant Core
  Note over Shell: the platform reports a new pad
  Shell->>Adapter: the pad, and later its button presses
  Adapter->>Host: the same, as events
  Note over Host: maps the pad's buttons to the buttons the core declared
  Note over Host: the input is recorded at the frame boundary
  Host->>Core: run until the frame ends
  Core->>Host: asks for the input recorded for this frame
```

- A shell reads the device: pads and keys on desktops, controllers and touch on phones ([ADR 0018][adr18], provisional).
- A core declares its inputs through the Contract
  ([ADR 0009][adr9]),
  and the Host library maps a pad, a keyboard, or a touch to them, with turbo, hold, and chords ([ADR 0021][adr21]).
- The core never sees the pad.
  It reads an input packet, and the console's own controller ports, as the game sees them, are part of the core,
  with shared peripherals in Components ([ADR 0021][adr21]).
- Rumble goes the other way: the library asks, and the shell drives the device ([ADR 0018][adr18], provisional).

### Playing with touch controls on a phone

```mermaid
sequenceDiagram
  participant Player
  participant Shell as Phone app
  participant Adapter
  participant Host as Host library
  participant Core
  Note over Shell: shows the touch controls, from the layout in use
  Player->>Shell: presses the on-screen A button
  Shell->>Adapter: the touch
  Adapter->>Host: the same, as an event
  Note over Host: maps the touch to the console's A button
  Host->>Core: run until the frame ends
  Core->>Host: asks for the input recorded for this frame
```

- The touch controls are the phone app's ([ADR 0021][adr21]), and the app reads the touch
  ([ADR 0018][adr18], provisional).
- The Host library maps the touch to one of the console's buttons.
  The same module maps a pad or a keyboard, with turbo, hold, and chords ([ADR 0021][adr21]).
- The core never sees the touch: it reads an input packet ([ADR 0021][adr21]) through a host service ([ADR 0009][adr9]).
  From there the frame runs as in the first walk-through.
- Which touch layout is in use is a setting of the app's, stored by the Host library like any other.
  The layout format is one format, held by the library ([ADR 0018][adr18], provisional).
  This document reads that as one way to describe a layout, not as one layout.
- Haptics go the other way: the library asks, and the app drives the phone ([ADR 0018][adr18], provisional).
- An iPhone takes a controller too, and this document reads Android's "input events" the same way.
  The iPhone app reads controllers and touch, and the Android app reads input events and touch
  ([ADR 0018][adr18], provisional); a controller follows the walk-through above.

### Showing a settings screen

```mermaid
sequenceDiagram
  participant Shell
  participant Host as Host library
  participant Core
  Core->>Host: declares its settings, as typed data
  Shell->>Host: asks for the declarations and the current values, through an adapter
  Note over Shell: draws the settings screen from them
  Shell->>Host: the user's change
  Note over Host: stores the value
  Host->>Core: hands the value to the core that declared it
```

- A core declares its settings as typed data through the Contract, and any shell draws them.
  A settings screen names no console ([ADR 0021][adr21]).
- Cores, Session, Tools, and the Host library all declare settings.
  In Rustalgia's own apps only the Host library stores them ([ADR 0012][adr12]).
- A shell gets the declarations and the current values from the store, and sends the user's changes back
  ([ADR 0012][adr12]).
- A value is handed to the module that declared it; no module looks one up ([ADR 0012][adr12]).
- A setting that changes emulation is an input: a change during a run enters at a frame boundary ([ADR 0012][adr12]).
- A new console's settings therefore appear on every platform with no change to an app ([ADR 0012][adr12]).

### A game calls its console's system

This walk-through rests on [ADR 0020][adr20] and on [ADR 0015][adr15].

```mermaid
sequenceDiagram
  participant CPU as Processor
  participant Core as The console's core, in Systems
  participant RT as The runtime, in Components
  participant Host as Host library
  CPU->>Core: the game makes a system call
  Core->>RT: the call's number, with access to registers and memory
  Note over RT: finds the number in the console's table, and traces the call
  alt the player supplied that module, already plain
    RT->>Core: run the player's module as code
  else Rustalgia's own service
    RT->>Core: run the console's own service
  else no service is written
    Note over RT: reports the unwritten call
  end
  Core->>RT: the service opens a save file
  RT->>Host: asks for the bytes, through a host service
  Host-->>RT: the bytes
  RT-->>Core: the result, its cost in ticks, and which path ran
  Core-->>CPU: the game continues
```

- The runtime holds what consoles share: dispatch, the switch to a player's module, threads, kernel objects, files,
  memory, and text; the console's crate holds its table and what each call does ([ADR 0020][adr20]).
- The switch works module by module, behind the firmware interface, and the path that ran is recorded
  ([ADR 0015][adr15]; [ADR 0020][adr20]).
- Files reach the runtime as bytes from the host, never as a path ([ADR 0009][adr9]).
- A call's cost is a chosen number of master-clock ticks
  ([ADR 0010][adr10]), and the runtime's objects are part of the machine's state ([ADR 0011][adr11]).

## Decisions

| Topic | Decision | Status | ADR |
|---|---|---|---|
| Bus for fixed memory maps | A matched decoder in safe code | approved | [0007][adr7] |
| Modules | Eleven, with listed dependencies and a shared runtime; replaces [0008][adr8] | approved | [0021][adr21] |
| Core boundary | One contract, with host services | approved | [0009][adr9] |
| Time | Master-clock ticks, for each machine | approved | [0010][adr10] |
| State | A clone in memory, a keyed format on disk | approved | [0011][adr11] |
| Settings | Declared by each module, stored in the Host library | approved | [0012][adr12] |
| Engines | An interpreter for every processor, one seam for others | approved | [0013][adr13] |
| Protected content | Plain or decrypted games only, and no keys | approved | [0014][adr14] |
| Firmware | One interface, and no maker's firmware shipped | approved | [0015][adr15] |
| Engineering rules | Held by required checks | approved | [0016][adr16] |
| Panics | Abort in the apps, after a recovery save | approved | [0017][adr17] |
| Host layering | One library, thin phone shells, one desktop frontend | provisional | [0018][adr18] |
| The 3DS and the PSP | Emulated from decrypted games, on Rustalgia's own system software | approved | [0019][adr19] |
| High-level system runtime | One, in Components, shared by the consoles that need one | approved | [0020][adr20] |

## Change log

- 2026-12-17: first version, covering [ADR 0007][adr7] to [ADR 0018][adr18].
- 2026-12-21: ADRs [0019][adr19], [0020][adr20], and [0021][adr21] approved; the runtime is no longer conditional.
- 2026-12-21: [ADR 0021][adr21] replaces [ADR 0008][adr8] as the module map, and is cited in its place;
  added [ADR 0019][adr19] and [ADR 0020][adr20]; the runtime under Components, in the module diagram,
  and in a new walk-through.

[adr7]: ../adr/0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[adr8]: ../adr/0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr21]: ../adr/0021-divide-rustalgia-into-eleven-modules-with-a-shared-system-runtime-in-components.md
[adr9]: ../adr/0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: ../adr/0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: ../adr/0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr12]: ../adr/0012-declare-settings-in-each-module-and-store-them-in-the-host-library.md
[adr13]: ../adr/0013-give-every-processor-an-interpreter-and-one-seam-for-other-engines.md
[adr14]: ../adr/0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md
[adr15]: ../adr/0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md
[adr16]: ../adr/0016-enforce-the-engineering-rules-with-required-checks.md
[adr17]: ../adr/0017-abort-on-panic-in-rustalgias-apps-after-a-recovery-save.md
[adr18]: ../adr/0018-put-one-rust-library-under-thin-phone-shells-and-one-desktop-frontend.md
[adr19]: ../adr/0019-emulate-the-3ds-and-the-psp-from-decrypted-games-on-rustalgias-own-system-software.md
[adr20]: ../adr/0020-share-one-high-level-system-runtime-among-the-consoles-that-need-one.md
