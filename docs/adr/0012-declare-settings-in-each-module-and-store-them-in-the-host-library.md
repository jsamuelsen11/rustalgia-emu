---
title: Declare settings in each module and store them in the Host library
status: approved
date: 2026-12-16
---

# Declare settings in each module and store them in the Host library

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [One configuration module that every module reads](#one-configuration-module-that-every-module-reads)
  - [Strings declared by the core](#strings-declared-by-the-core)
  - [One typed record for each core, owned by the frontend](#one-typed-record-for-each-core-owned-by-the-frontend)
  - [Typed declarations from each module, stored in one place, and handed down](#typed-declarations-from-each-module-stored-in-one-place-and-handed-down)
- [Decision](#decision)
  - [Who declares, who stores, who uses](#who-declares-who-stores-who-uses)
  - [The layers](#the-layers)
  - [Settings that change emulation](#settings-that-change-emulation)
  - [Versions](#versions)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

A setting is a value the user may change: a core's accuracy level, the length of rewind, the sound latency.
Earlier ADRs settled parts of this, and none treats settings as a whole.
This ADR is not one of [`R6-03`][r603-rec]'s nine candidates; the owner added it on 2026-12-16.
It is decided now because the first core declares settings, and their keys and classes are fixed from then on.

The notes hold less on settings than on the other decisions.
Where a rule below is this ADR's own, it says so.

Constraints:

- The studied emulators hold settings in four forms: strings a core declares and a frontend shows, in libretro;
  layered key-value tables, in mGBA, whose common record mixes emulation settings with window size and video sync;
  typed nodes found by name, in ares; and one typed record for each core, in jgenesis
  and TetaNES ([`R2-10`][r210-files]).
- BizHawk splits each core's settings by whether they affect determinism,
  and a wrongly classed setting is a named cause of desync ([`R2-10`][r210-files]).
- Dolphin's Android app repeats each setting by hand in Kotlin, about 200 booleans ([`R4-07`][r407-phone]).
- Nine of twelve popular emulators, one in part, keep settings or a database for each game
  (inference, counted, in [`R1-92`][r192-base]);
  seed F-06 asks for the user's settings for each game ([`R6-04`][r604-feat]).
- Seed A-23 asks for the same settings on every host, checked by both phone shells rendering the same list;
  it is provisional, with the host-layering ADR ([`R6-04`][r604-arch]).
- [`R4-12`][r412-rec] gives the settings schema its own version, apart from the application's and the state format's.

Already decided, and not reopened here: the Host library holds settings
([ADR 0008][adr8]);
a core publishes its settings as typed declarations that any shell renders, split by whether they change emulation,
and nothing below Adapters holds process-wide state
([ADR 0009][adr9]);
emulation settings travel with every state, replay, and netplay session, and a loaded state's are applied
([ADR 0011][adr11]).

Left to other ADRs: an engine's settings, with the engine seam; settings a shell alone knows, such as a touch layout,
with host layering; what is chosen at build time, with the engineering rules; and the application's version,
with the versioning ADR that [`R4-12`][r412-imp] plans.
Left to design: the file's format and place, each setting, the settings screens, the fields of a declaration,
the layers beyond those named below, and the layout of settings crates ([ADR 0008][adr8]).
Not decided: whether Rustalgia ships corrections for particular games.

## Options considered

[`R2-10`][r210-files] records four forms.
Two are weighed here as it gives them, ares's typed nodes are close to the fourth option,
and the first option is the design this ADR was asked about.

### One configuration module that every module reads

- **What:** a shared store of all settings, which any module asks for a value when it needs one.
- **For:** one place for storage, checks, and defaults; the least wiring.
- **Against:** every module depends on it, and a core that reads it during a run takes an input nothing recorded
  (this ADR's analysis).
- **Evidence:** no note records this form as such; mGBA's common record, which mixes emulation settings with host ones,
  is the nearest ([`R2-10`][r210-files]).

### Strings declared by the core

- **What:** a core declares each option as a name and a list of string values; the frontend shows and stores them.
- **For:** any frontend can show any core's options with no code for that core.
- **Against:** the values are untyped, and libretro carries three generations of the form side by side.
- **Evidence:** libretro, with at most 128 values an option ([`R2-10`][r210-files]).

### One typed record for each core, owned by the frontend

- **What:** each core has a configuration type; the frontend builds it and hands it over.
- **For:** typed, checked by the compiler, and handed down, never looked up.
- **Against:** a frontend that builds each core's type needs code for each core,
  which [`R3-10`][r310-imp] asks to avoid.
- **Evidence:** jgenesis, which reloads it live, and TetaNES ([`R2-10`][r210-files]).
  [`R4-01`][r401-rec] draws settings crates of this kind.

### Typed declarations from each module, stored in one place, and handed down

- **What:** each module declares the settings it understands as typed data; one module stores every value;
  values reach a module only when its host hands them over.
- **For:** a shell renders any module's settings with no code for it, storage has one owner,
  and every value a core uses is one its host gave it and can record.
- **Against:** a declaration type to design, and more wiring than a shared store.
- **Evidence:** for cores, [`R2-10`][r210-imp] recommends typed, split settings at the contract,
  [`R3-10`][r310-imp] typed declarations that any shell renders, and [`R4-07`][r407-rec] each setting declared once
  (inference there).
  Extending it to Session, Tools, and the Host library is this ADR's.

## Decision

We will have each module declare its own settings as typed data, have the Host library alone store them,
and have a host hand values down; no module looks a setting up.

### Who declares, who stores, who uses

The arrows show where data flows, not which module depends on which.

```mermaid
flowchart TB
  subgraph declare[Declare their settings as typed data]
    core[A core, through the contract]
    session[Session]
    tools[Tools]
    hostown[The Host library's own]
  end
  store[Host library: the one settings store]
  shell[Shells, through Adapters: draw the settings screens]
  file[Settings file]
  core -->|declarations| store
  session -->|declarations| store
  tools -->|declarations| store
  hostown -->|declarations| store
  store <-->|read and write| file
  store -->|declarations and current values| shell
  shell -->|the user's changes| store
  store -->|values handed down| use[The module that declared them]
```

- **The declaration type lives in the Contract module,** so every module can declare and none learns of another
  ([ADR 0008][adr8]).
  It is plain data, to keep the contract crate small ([`R4-12`][r412-imp]).
- **A declaration gives each setting a stable key and its class,** whether it changes emulation or not
  ([ADR 0009][adr9]).
  A key is assigned once, as a state's keys are ([ADR 0011][adr11]).
  The other fields are design's; [`R4-07`][r407-rec] suggests a type, a default,
  and whether it may change while running.
- **Cores, Session, Tools, and the Host library declare.**
  A core that hosts another publishes the hosted core's declarations and hands its values on (this ADR's line).
- **In Rustalgia's own applications, only the Host library reads or writes stored settings** ([ADR 0008][adr8]).
  It checks each stored value against its declaration; a value that fails falls back to the default and is reported.
  A stored key that no module in the build declares is kept untouched, since a build may hold fewer systems.
- **Other hosts hand values down the same way.**
  Under libretro the frontend stores a core's options and the adapter hands them on;
  a test runner hands values in directly ([ADR 0009][adr9] lists the hosts).
- **No module asks a store for a setting.**
  A value is handed to the module that declared it, when it is created or by a call,
  because a value a core looks up is an input nothing recorded (this ADR's reason).
- **Declarations reach a shell through its adapter,** and a shell draws what it is given (A-23, provisional).

### The layers

```mermaid
flowchart LR
  d[Declared default] --> g[The user's global value]
  g --> p[The user's value for this game]
  p --> v[The value handed down]
```

The last layer that holds a value wins.

- **The Host library resolves the layers:** the declared default, the user's global value,
  and the user's value for one game (F-06).
  The order is this ADR's.

### Settings that change emulation

- **A setting that changes emulation is an input.**
  A change during a run enters at a frame boundary and is recorded, like every other input
  ([ADR 0010][adr10]; this ADR's application of it).
  A replay therefore carries setting changes, not only the settings it began with.
- **A state, a replay, or a netplay session brings its emulation settings as a whole set**
  ([ADR 0011][adr11]), which replaces the layers for those settings until the session ends.
  A key the set lacks takes the value the core's own conversion gives it, never the user's current value,
  so an old state runs as it was saved (this ADR's line).
- **The core holds the value in force.**
  A handed value becomes part of the core's state, so a rewind or a load can change it;
  after any restore the host reads the settings back from the core (this ADR's line).
- **A setting of the other kind may change at any time,** and never changes a checksum (A-05).
- **A wrong class is a defect in the module that declared it;** A-05's check, run for each setting, finds it.

### Versions

- **The settings schema has a version of its own** ([`R4-12`][r412-rec]).
- **Values are stored under their stable keys,** so adding or removing a setting needs no new version.
- **A change to a setting's meaning needs a conversion step, written by the module that declared it,**
  as a core converts its own state ([ADR 0011][adr11]); the Host library owns the file around the values.
- **The promise:** a value saved by any earlier release keeps its meaning when loaded,
  with a fixture of each old version in CI (this ADR's).
  [`R4-12`][r412-rec] keeps the application at `0.y.z` until such a promise exists for states and settings.

### Why

- A core that looks a setting up takes an input no replay holds; a value handed over can be recorded.
- One store gives one place to check, layer, and convert, without a module that every other depends on.
- Declarations are why a new system adds no work to any shell, as [ADR 0008][adr8] requires.

Revisit this if a setting has to be shared by two modules that cannot both be handed it,
or if the declaration type cannot describe a setting a system needs.

## Consequences

- Easier: a new system's settings appear in every shell with no shell change.
- Easier: a replay or a netplay session carries its emulation settings without a list kept by hand.
- Harder: every setting needs a declaration and a class before it can exist,
  and a module cannot read a setting where it is convenient.
- Harder: a core's settings follow the core through rewind and loads,
  so a settings screen can show a value the user did not choose.
- Work created: the declaration type, the store,
  and the calls that return a restored core's settings and a loaded session's set, in an interface specification;
  the requirement file for F-06; and a test of A-05's check for every declared setting.
- Risk: the declaration type grows a case for each odd setting.
  Sign: a core that needs a settings screen of its own.
- Risk: a setting is classed as not changing emulation and does.
  Sign: A-05's check fails, or a replay desyncs after a setting change.
- Risk: the line between the Host library and the shells moves when the host-layering ADR is written.
  Sign: a shell needs a setting no module declares.

[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[r192-base]: ../research/topics/synthesis/R1-92-feature-baseline.md#the-baseline-what-nearly-every-popular-emulator-has
[r210-files]: ../research/topics/techniques/R2-10-core-and-frontend.md#files-firmware-and-settings
[r210-imp]: ../research/topics/techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r310-imp]: ../research/topics/hosts/R3-10-user-interface.md#implications-for-rustalgia
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r407-phone]: ../research/topics/rust-stack/R4-07-ui-toolkits.md#native-phone-screens-over-a-rust-model
[r407-rec]: ../research/topics/rust-stack/R4-07-ui-toolkits.md#recommendation
[r412-rec]: ../research/topics/rust-stack/R4-12-workspace-and-releases.md#recommendation
[r412-imp]: ../research/topics/rust-stack/R4-12-workspace-and-releases.md#implications-for-rustalgia
[r603-rec]: ../research/topics/synthesis/R6-03-early-decisions.md#recommendation
[r604-feat]: ../research/topics/synthesis/R6-04-seed-requirements.md#features
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
