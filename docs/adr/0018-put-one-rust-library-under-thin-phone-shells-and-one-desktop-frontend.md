---
title: Put one Rust library under thin phone shells and one desktop frontend
status: provisional
date: 2026-12-17
---

# Put one Rust library under thin phone shells and one desktop frontend

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [One shared layer of Rust libraries on every host](#one-shared-layer-of-rust-libraries-on-every-host)
  - [SDL 3 as the shared layer](#sdl-3-as-the-shared-layer)
  - [A native shell for each platform](#a-native-shell-for-each-platform)
  - [A shared Rust frontend on desktops, and native shells on phones](#a-shared-rust-frontend-on-desktops-and-native-shells-on-phones)
- [Decision](#decision)
  - [The layers](#the-layers)
  - [Who owns what](#who-owns-what)
  - [The rules](#the-rules)
  - [What the phone runs decide](#what-the-phone-runs-decide)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

The host's shape decides which code is shared and which is written once per platform ([`R6-03`][r603-c6]).
[ADR 0008][adr8] names the modules: a Host library, Adapters, and Shells.
It left the exact line between the Host library and the Shells here,
and [ADR 0009][adr9] left which shell owns which service.
[ADR 0012][adr12] left the settings that only a shell knows, such as a touch layout.

This is the only candidate [`R6-03`][r603-c6] marks provisional, and the owner placed it last ([`R6-05`][r605-rec]).

Constraints:

- Every studied phone app but gopher64's is a native shell, even RetroArch's ([`R3-09`][r309-rec]).
- The Rust crates and SDL 3 both leave native work on phones ([`R3-09`][r309-rec]).
- Per-platform frontends drift apart in features
  (a lead from one emulator, carried by [`R3-09`][r309-opt]),
  and host-free cores aged well while tied frontends aged badly (inference, in [`R1-91`][r191-front]).
- [`R5-01`][s501-sum] built the Android side end to end on the Android emulator.
  The SwiftUI app was written but not built, and the owner deferred every phone run on 2026-12-13.
- Six open questions ask what this decision needs from the phones ([`R6-05`][r605-host]).
  R5-01's deferred steps, run on an iPhone and an Android phone, answer four.
  The owner decided on 2026-12-15 that the other two, display-link pacing and an overlay,
  are checked on Rustalgia's own first phone build.
- Seeds A-23 and A-24 are this ADR's, both provisional ([`R6-04`][r604-arch]).

Already decided, and not reopened here: the modules and their dependencies, with Shells depending on Adapters alone
([ADR 0008][adr8]);
media, firmware, and save data cross as bytes or as a virtual directory, never as a path
([ADR 0009][adr9]);
time from the host enters the time base only as input
([ADR 0010][adr10]);
the Host library alone stores settings in Rustalgia's apps ([ADR 0012][adr12]); and an adapter installs the panic hook
([ADR 0017][adr17]).

Left to design: the binding tools and packaging ([`R6-03`][r603-c6]); the graphics stack, the interface toolkit,
and the audio, window, and input libraries ([`R6-03`][r603-imp]);
which side opens the audio device on phones ([`R3-09`][r309-imp]); and each shell's screens.

## Options considered

The four are [`R3-09`][r309-opt]'s.
Each keeps the core and its contract in Rust.

### One shared layer of Rust libraries on every host

- **What:** one Rust frontend everywhere, phones included, over the Rust window, graphics, audio, and input crates.
- **For:** one language and one build on the desktops and the web.
- **Against:** on phones it stops short of insets, pickers, haptics, and phone gamepads.
- **Evidence:** TetaNES, dust, and MartyPC use it on desktops and the web; no studied emulator uses it on iOS.

### SDL 3 as the shared layer

- **What:** SDL 3 owns the window, life cycle, input, audio, and dialogs on every host.
- **For:** the most services on the most hosts in one dependency.
- **Against:** a C library in every build; SDL owns the activity, so a native interface around it is undocumented
  (inference, in R3-09); and it has no iOS file dialog.
- **Evidence:** jgenesis uses it, and PCSX2 and ares use it for input or audio.

### A native shell for each platform

- **What:** Swift on Apple hosts, Kotlin on Android, and a native program for each desktop, over a Rust library.
- **For:** full platform integration everywhere.
- **Against:** a shell per host in three or more languages, and frontends that drift apart.
- **Evidence:** DeSmuME and Snes9x have one per desktop; PPSSPP's Win32 shell is five times its SDL frontend
  (calculated, in R3-09).

### A shared Rust frontend on desktops, and native shells on phones

- **What:** one Rust frontend for Windows, Linux, macOS, and the web; a thin Swift shell and a thin Kotlin shell;
  all over one Rust library that holds the features.
- **For:** each phone gets its own life cycle, storage grants, input, and frame timing; desktops keep one codebase.
- **Against:** three codebases at the top, and work at each iOS release and, by inference, each Android release.
- **Evidence:** PPSSPP does this in part, in C++; Panda3DS has Swift and JNI bridges over one core.

## Decision

We will put one Rust library below every host of Rustalgia's own,
with a thin Swift shell and a thin Kotlin shell above it on phones,
and one Rust frontend above it on desktops and the web.
This is [`R3-09`][r309-rec]'s recommendation, as [`R6-03`][r603-c6] carries it.

**It is provisional.**
Two pieces of later work confirm it ([`R6-05`][r605-host]): R5-01's deferred device steps,
run on an iPhone and an Android phone, and the pacing and overlay checks on Rustalgia's first phone build.
Until then it may be built on.

### The layers

An arrow means "depends on", as in [ADR 0008][adr8].

```mermaid
flowchart TD
  subgraph shells[Shells]
    ios[Swift app: iOS and iPadOS]
    android[Kotlin app: Android]
    desktop[Rust frontend: Windows, Linux, macOS, and the web]
  end
  shells --> adapters[Adapters]
  adapters --> lib[Host library, with Session and Tools]
  adapters --> cores[Systems and Engines]
```

- **Hosts:** iOS and iPadOS take the Swift shell, and Android the Kotlin shell,
  with television builds through the same shells later.
  Windows and Linux take the Rust frontend; macOS, the web, and Linux handhelds take it
  as optional hosts ([`R3-09`][r309-imp]).
- **A libretro frontend is another project's host,** reached through its adapter
  ([ADR 0008][adr8]), with no shell of Rustalgia's and its own store of options ([ADR 0012][adr12]).
- **The Rust frontend also reaches the library through an adapter** ([ADR 0008][adr8]).
  That adapter is a Rust interface on desktops and the WebAssembly adapter on the web; the crate is design's
  (this ADR's reading).

### Who owns what

The table is [`R3-09`][r309-imp]'s, reworded.
It is the part the phone runs may change.
[ADR 0008][adr8]'s table of controllers and the interface stands beside it: menus, settings screens,
and touch controls are a shell's, and the picture and anything drawn over the game are the library's.

| Service | Shared Rust library | Desktop frontend | iOS shell | Android shell |
|---|---|---|---|---|
| Emulation, states, settings | Owns | - | - | - |
| Pacing and input mapping | Decides | Feeds display ticks and events | The same | The same |
| Picture | Draws | Gives a window | Gives a view | Gives a surface |
| Life cycle | Pauses, saves, resumes on request | Window events | Scenes, the save deadline | Activity, configuration |
| Frame timing | Takes a target time | Present modes, refresh rate | The display link | The frame callback |
| Sound | Mixes, resamples, buffers | The device stream | The audio session | Performance hints |
| Input devices | The packet a core reads | Pads and keys | Controllers and touch | Input events and touch |
| Files | Takes bytes and descriptors | Pickers and paths | Picker and bookmarks | Storage grants |
| Haptics and sensors | Asks | Pad rumble | The phone's haptics and motion | Vibrator and sensors |

### The rules

- **A feature lives in the shared library, and a shell stays thin** ([`R3-09`][r309-imp]).
- **A phone shell owns only the life cycle, frame timing, surfaces, storage grants, haptics, and native input** (A-24),
  with the screens [ADR 0008][adr8] gives it.
  A-24 does not name those screens, so its requirement file adds them and checks against the table above.
- **Emulation, states, and emulation settings are the same on every host** (A-23).
  A state saved on one host loads on every other that offers its system.
- **A shell decides nothing about emulation** (this ADR's line, from A-23 and A-24).
  It passes display ticks and events in, and the library decides when the core runs ([`R3-09`][r309-imp]).
- **A shell's own settings are stored by the Host library like any other,** and reach it through the shell's adapter
  ([ADR 0012][adr12]; this ADR's line).
  A shell never declares an emulation setting.
  Which touch layout is in use is a shell's setting; the layout format is one format, held by the library
  ([`R2-13`][r213-rec] recommends one format; its place is this ADR's).
- **A service that neither table names goes to the library,** unless only platform code can do it (this ADR's line).

### What the phone runs decide

The six questions, from [`R6-05`][r605-host]:

1. Whether the library's surface in SwiftUI and Compose presents at the display's rate without a copy.
2. Whether an overlay can sit over a native shell without a copy or added latency.
3. Whether SwiftUI or Compose can show a frame buffer the host owns without a copy.
4. Whether the SwiftUI app draws, plays, and survives its life cycle, and Swift 6 accepts the binding's output.
5. Whether the display link paces better than the core's own timer.
6. Whether the layering holds on an iPhone, and what the SwiftUI shell costs.

- **A "no" to any of the first four moves presentation from the library into the shell.**
  That changes this ADR's table and nothing in ADRs 0008 to 0011 or 0013 (inference, in R6-05).
  [ADR 0012][adr12] is unaffected as well, since no setting moves (this ADR's reading).
- **When both pieces of work are done,** this ADR becomes approved if the table stands,
  or is superseded by one with the changed table.

### Why

- Every studied phone app but one is a native shell,
  and both shared layers leave native work on phones ([`R3-09`][r309-rec]).
- On desktops one shared layer paid off for PCSX2,
  and PPSSPP shows phone shells can stay small beside a shared layer ([`R3-09`][r309-rec]).
- Features kept in the library avoid the drift reported of DeSmuME's frontends (a lead, in [`R3-09`][r309-opt]).

Revisit this if the phone runs answer "no" to more than a change of the table can absorb,
or if a shell grows features the library lacks.

## Consequences

- Easier: a feature is written once and reaches every host.
- Easier: each phone uses its platform's own life cycle, storage, and input, with no layer in between.
- Harder: three codebases at the top, in Swift, Kotlin, and Rust, each with work at its platform's releases.
- Harder: the library's interface has to suit both phone bridges and the desktop frontend.
- Given up: one language and one build for every host.
- Work created: the requirement files for A-23 and A-24, both provisional, with A-24 reworded as above.
- Work created: R5-01's device steps and the first phone build's two checks,
  with the result recorded by approving or superseding this ADR.
- Risk: the library cannot draw into a native view at the display's rate without a copy.
  Sign: a phone run shows a copy or a missed frame; presentation then moves into the shell.
- Risk: a shell collects features because adding them there is quicker.
  Sign: a feature that exists on one host only.

[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr12]: 0012-declare-settings-in-each-module-and-store-them-in-the-host-library.md
[adr17]: 0017-abort-on-panic-in-rustalgias-apps-after-a-recovery-save.md
[r191-front]: ../research/topics/synthesis/R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r213-rec]: ../research/topics/techniques/R2-13-input-and-peripherals.md#recommendation
[r309-opt]: ../research/topics/hosts/R3-09-cross-platform-layers.md#options-and-trade-offs
[r309-rec]: ../research/topics/hosts/R3-09-cross-platform-layers.md#recommendation
[r309-imp]: ../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r603-c6]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-6-host-layering
[r603-imp]: ../research/topics/synthesis/R6-03-early-decisions.md#implications-for-rustalgia
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r605-host]: ../research/topics/synthesis/R6-05-exit-review.md#host-layering-on-an-iphone
[r605-rec]: ../research/topics/synthesis/R6-05-exit-review.md#recommendation
[s501-sum]: ../research/spikes/R5-01-mobile-shells.md#summary
