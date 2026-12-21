---
title: The boundary between core and frontend
roadmap_item: R2-10
status: approved
date: 2026-12-02
---

# The boundary between core and frontend

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [The call unit](#the-call-unit)
  - [Instances and process-wide state](#instances-and-process-wide-state)
  - [Frames, audio, and input](#frames-audio-and-input)
  - [Files, firmware, and settings](#files-firmware-and-settings)
  - [States, memory regions, and session modes](#states-memory-regions-and-session-modes)
  - [Devices, media, links, and debuggers](#devices-media-links-and-debuggers)
  - [Errors, threads, and versioning](#errors-threads-and-versioning)
  - [Crossing languages and hosts](#crossing-languages-and-hosts)
  - [Binding tools and their licences](#binding-tools-and-their-licences)
  - [Keeping host crates out of the core](#keeping-host-crates-out-of-the-core)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. A libretro-compatible core API as the contract](#1-a-libretro-compatible-core-api-as-the-contract)
  - [2. A Rust trait contract of Rustalgia's own, with a libretro adapter](#2-a-rust-trait-contract-of-rustalgias-own-with-a-libretro-adapter)
  - [3. Per-capability traits beside a small core](#3-per-capability-traits-beside-a-small-core)
  - [4. A C ABI of Rustalgia's own](#4-a-c-abi-of-rustalgias-own)
  - [5. A message protocol](#5-a-message-protocol)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks where the boundary between Rustalgia's cores and its frontends should sit, what shape it should take,
and what has to cross it.

The answer the evidence favours is a contract written in Rust and owned by Rustalgia:
a core is a plain value with no process-wide state,
advanced by a call that runs until an emulated time and returns the time reached,
with host services handed in as typed parameters, output written into buffers the host owns,
and optional capabilities declared in a table that CI tests.
A C ABI with an opaque handle, a libretro adapter, and WebAssembly bindings are adapters over that contract,
not the contract itself.

Three points matter most to Rustalgia.
Contracts whose only unit is the frame paid for it later: Mesen grew three side entrances,
TetaNES changed its frame call, and libretro has no way to report frames of varying length
(SameBoy's author, secondary, and an inference in the libretro study),
so the call unit is fixed before the first core. libretro's single numbered channel grew from 36 to 100 requests with
its version held at 1, which shows both how far capability probing carries a C ABI and what it costs in untyped growth.
And Swift, Kotlin, and the web reach Rust most cheaply through few coarse calls, one owning thread per machine,
and buffers the host owns, which the contract can make easy from the start (inference from the hosts' guidance).

The note recommends the contract shape, call unit, ownership, versioning, and the list of what crosses;
the owner decides, and an ADR on the core boundary follows.

## Scope

- Question: where should the boundary between Rustalgia's cores and its frontends sit, and what should cross it?
- Covered: the call unit, instance ownership, what crosses for video, audio, input, files, firmware, settings, states,
  memory, devices, media, links, and debuggers, errors, threads, versioning, language bridges to Swift, Kotlin, C,
  and the web, and how host libraries are kept out of a core.
  Left to other items: the Rust architecture of a core ([`R4-01`][n401]), the language bridges in depth
  ([`R4-02`][n402], [`R4-03`][n403], [`R4-04`][n404]),
  the cross-platform layer ([`R3-09`][ph3]), firmware policy ([`R2-12`][ph2]), input devices ([`R2-13`][ph2]),
  debuggers and achievements ([`R2-14`][ph2]), and every measurement ([`R5-01`, `R5-02`][ph5]).
- Builds on the approved notes by link and does not repeat them: the map [`R1-90`][r90-bound],
  the feature baseline [`R1-92`][r92-core], the development patterns [`R1-91`][r91-front],
  the libretro study [`R1-63`][r63], and the studies of SameBoy, mGBA, melonDS, DeSmuME, Azahar, Panda3DS, PPSSPP,
  Dolphin, MAME, ares, Mesen, jgenesis, BizHawk, Delta, Provenance, and the Rust emulators.
  Each study's Scope gives its sources, tiers, and closed parts.
  The phase 2 studies `R2-02` to `R2-08` were read from their open pull requests;
  they are linked to the [roadmap][ph2] until they reach `main`,
  because a link to a file not yet on `main` fails the link check.
- Outside sources, read on 2026-12-02 by tier under [ADR 0006][adr6] and the [register][reg]: open-tier code,
  pinned and described at the level of parts, of RetroArch's libretro header
  (four versions),
  mGBA, SameBoy, ares, jgenesis, TetaNES, rustboyadvance-ng, Lazuli, PPSSPP, Dolphin, and DolphiniOS;
  open-tier prose of MAME and Provenance documentation; and prose of sources not yet in the register,
  for which the pull request proposes lines: the RetroAchievements documentation, the rcheevos README, the GDB manual,
  the READMEs and guides of UniFFI, cbindgen, swift-bridge, flutter_rust_bridge, jni-rs, and wasm-bindgen,
  the Swift documentation, and the Rust documentation; crate pages on docs.rs and crates.io;
  Android's developer documentation; the cargo-deny book.
  No reader session was used: the open-tier contracts cover every point,
  and BizHawk's walled core interfaces would add only detail on one option.
  Blocked (research log): the guard refused repository metadata and commit look-ups for rcheevos,
  the six binding crates, cargo-deny, and the Rust reference, which are not in the register,
  so their READMEs are cited on the default branch with the crate version as the version.
- Not examined: the paths the register closes in the repositories read,
  among them RetroArch's `deps/rcheevos/src/rhash/hash_encrypted*` and `core_signing_keys`, mGBA's `src/gba/hle-bios`,
  SameBoy's boot ROM folder (`bootroms` in the register), ares's `mia/firmware` and `ares/n64/pif/hle`,
  Lazuli's `crates/ipl-hle`, `crates/lazuli/src/system/ipl`, `crates/lazuli/src/system/os`,
  and `crates/lazuli/src/system/exi`, PPSSPP's `Core/HLE`, Dolphin's `Source/Core/Core/IOS` and `Source/Core/Core/HLE`,
  and DolphiniOS's copies of them; also libretro core information files, RetroAchievements hash pages,
  `wiki.provenance-emu.com/getting-started/bios-requirements`
  (a firmware guide by its title, so not linked), and, as a precaution, Dolphin's `Source/Android/jni/WiiUtils.cpp`.
  Skipped under the hazard rule inside an open file: Lazuli's `crates/lazuli/src/system.rs` at `87038b2`,
  lines 101 to 116 and 162 to 243, boot paths that stand in for the console's boot program
  (closed per [`R1-53`][r53-scope]); only lines 30 to 100 were read.
  No other hazard was met; one entry of Dolphin's Android interface boots the console's system menu,
  and only its existence is recorded.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again and applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file.

## Findings

### What the approved notes already settle

[`R1-90`][r90-bound] fixes the middle of the line: the frontend owns the window, graphics context, audio device, input,
files, and settings storage; the core owns machine state, timing, and save states (an inference in that note).
It also records the contract shapes (88 operations in mGBA, about thirty in Mesen, 25 entry points in libretro,
a node tree with eleven callbacks in ares, generic parameters in jgenesis),
and recommends independent cores behind one contract that Rustalgia owns ([`R1-90`, "Recommendation"][r90-rec]).
[`R1-63`][r63-impl] recommends Rustalgia's own boundary with a libretro adapter as "a thin, lossy client of it",
and lists what to keep and change from libretro.
[`R1-64`][r64-impl] recommends writing the contract down before the second core, with state, memory domains,
input-poll reporting, video, audio, and settings as required services and a table of optional ones.
[`R1-92`][r92-core] names the features that constrain core design: one exact snapshot, determinism, several instances,
memory regions, and a frame that runs without output.
The findings below add what those notes leave open.

### The call unit

libretro's run call runs one video frame, and no request returns control in mid-frame
([`R1-63`][r63-lim]; [libretro.h][hdr] lines 10000 to 10010).
The frontend owns real time: a frame-time callback tells the core the host time since the last run,
or a fixed value when the frontend steps frames or runs slowly ([libretro.h][hdr] lines 1105 to 1120).

Other contracts offer more than one unit. mGBA's core record holds run one frame, run to the next batch of events,
and step one instruction, and reports frame counter, cycles per frame, and clock rate
([core.h][mgba-core] lines 101 to 120; observed).
SameBoy's host pulls one processor step
and gets back the emulated time used ([`R1-30`][r30-bound]). jgenesis has no frame call:
its one advance call ticks a small amount of time and reports whether a frame was rendered
([frontend.rs][jg-front] lines 386 to 420; [`R1-62`][r62-contract]).
TetaNES offers frame and instruction steps, a call that runs for a given number of seconds and returns the cycles used,
and, behind its unstable feature, frame and scanline calls with a stop condition
([control_deck.rs][teta-deck] lines 1423 to 1429, 1578 to 1579, and 1739 to 1740; observed).
ares lists run among seven root operations ([`R1-60`][r60-parts]) and reports progress to the frontend as events: step,
frame, power, synchronise, fast-forward on and off, and shutdown
([platform.hpp][ares-plat] lines 5 to 14; observed); what one run covers in time was not established.
MAME's scheduler runs by timers and slices, with no frame call at the device level (inference from [`R1-54`][r54-time]).

The frame-only contracts paid later.
Mesen gave debugger stepping, the second console of a linked pair, and the Super Game Boy each a side entrance
([`R1-61`][r61-parts]; observed in that study),
and a long SNES DMA can make one frame call cover more than a frame ([`R1-61`][r61-poor]).
SameBoy's author writes that the libretro API cannot handle a variable frame rate correctly
([`R1-30`][r30-poor]; secondary).
TetaNES core 0.15.0 (2026-08-06) made a breaking change so that its frame call clocks at most one NES frame and reports
whether to continue ([TetaNES core changelog][teta-log] lines 243 to 244; observed).
Azahar's libretro core measured one to two frames more input lag than its own build ([`R1-36`][r36-poor]);
the link to the frame model is this note's inference.

Five notes recommend a call that runs until a time or event, beside or beneath the frame call
([`R1-63`][r63-impl]; [`R1-61`][r61-impl]; [`R1-32`][r32-impl]; `R2-03` and `R2-07` on the [roadmap][ph2]).
`R2-03` and `R2-07` add that it returns the emulated time reached, with a frame call built on it,
and `R2-03` that any overshoot is bounded and reported, no chip is suspended, and no host work is pending at a return.

### Instances and process-wide state

libretro has no instance handle in any entry point or callback,
so two machines need two loaded copies of the library ([`R1-63`][r63-lim]).
Mesen is one global object behind a flat C interface ([`R1-61`][r61-parts]);
ares keeps each core as a namespace of global chips and reaches the frontend through one process-wide pointer
([`R1-60`][r60-parts]; [platform.hpp][ares-plat] line 30; observed).
melonDS refactored to run several instances in one process in 1.0rc (2024-11-21), after starting as global state
(inference in that study),
and still keeps a thread-local current console and one multiplayer transport
([`R1-34`][r34-parts]; inference in that study from the files named).

The per-instance designs fit linked play. mGBA's core record carries its own processor, board, scheduler, debugger,
configuration, and clock source ([core.h][mgba-core] lines 37 to 54; observed),
and runs up to four cores in lockstep in one process ([`R1-32`][r32-other]).
SameBoy lets the host own an instance's memory or supply allocators, and gives every instance a user-data pointer
([gb.h][sb-gb] lines 881 to 904 and 941 to 942; observed),
though one random seed is shared by every instance ([`R1-30`][r30-poor]). jgenesis passes the frontend's four services
as generic parameters of the advance call, so the core holds no reference to the host between calls
([frontend.rs][jg-front] lines 401 to 414; observed); instances are plain values (inference).
TetaNES keeps everything emulated in one container value, and run-ahead copies it ([`R1-67`][r67-teta]).

### Frames, audio, and input

| Project | Video | Audio | Input |
|---|---|---|---|
| libretro | core passes a frame, or draws to a host target | core pushes 16-bit stereo | core polls, then asks |
| mGBA | host supplies a pixel buffer or texture | host drains the core's buffer | host sets a key mask |
| SameBoy | host supplies the buffer and a colour-packing function | one stereo sample at a time | host sets keys |
| ares | callback per screen node | callback per stream node | callback when the core reads a device |
| jgenesis | sink takes the frame, rate, and options | sink takes 64-bit float samples | core asks when it reads |
| TetaNES | caller takes the frame after a call | caller takes the samples | caller sets input before a call |

Sources for the table: [`R1-63`][r63-io]; [core.h][mgba-core] lines 72 to 86 and 112; [`R1-30`][r30-bound];
[platform.hpp][ares-plat] lines 16 to 28; [frontend.rs][jg-front] lines 187 to 223 and 331 to 333; [`R1-67`][r67-teta].

Frame memory is owned differently: mGBA and SameBoy write into a host buffer,
libretro and jgenesis lend a pointer or slice for the length of a call,
and jgenesis's native driver sends a raw pointer across threads and blocks
until drawn ([`R1-62`][r62-threads]). libretro's only per-frame shape data is geometry and an aspect ratio;
the header has no slot for field parity or per-line width (searched [libretro.h][hdr] for "interlac" and "field").
`R2-04` asks for native values at native resolution with pixel aspect, line widths, field parity, signal phase,
and screen layout per frame, and a repeat signal;
jgenesis already sends pixel aspect and filter parameters with each frame ([`R1-62`][r62-contract]).
Panda3DS's frontends cast the renderer to its OpenGL type,
so a renderer change touches nearly every frontend ([`R1-37`][r37-poor]).

libretro timing is two floating-point numbers assumed constant,
and a full change may reset the frontend's drivers ([`R1-63`][r63-io]). jgenesis's core takes the output rate
as a setting, SameBoy's host gives a rate, and mGBA keeps resampling outside the core
([`R1-62`][r62-contract]; [`R1-30`][r30-bound]; [`R1-32`][r32-bound]).
`R2-07` recommends native-rate samples with a count per batch,
and frame period and audio rate as exact ratios of the master clock.

libretro does not fix when in the frame the poll happens ([`R1-63`][r63-io]). ares
and jgenesis ask the host at the moment the core reads the device, which makes a lag frame visible
(inference; [`R1-64`][r64-time]), and BizHawk added input finer than a frame later, core by core ([`R1-64`][r64-impl]).
`R2-07` asks for input pulled at the emulated moment of the read with a report of what was read,
and `R2-03` for input entering only at a frame boundary;
both hold if a frame's input is recorded at the boundary and read when the game reads it (inference).

MAME keeps host input in its OS-dependent layer, not exposed to emulation code,
and maps host devices to emulated port fields through a port manager
([MAME input system][mame-input], "Input provider modules" and "I/O port manager").

### Files, firmware, and settings

libretro gives a system directory for firmware or cached data, which may be absent, a save directory,
and a file-system interface granted by version
([libretro.h][hdr] lines 867 to 882, 1326 to 1358, and 1744 to 1759).
mGBA loads ROM, saves, firmware, patches, and symbols through virtual file objects, never a path,
with path helpers outside the core record ([core.h][mgba-core] lines 88 to 99, 157, and 179 to 210; observed).
SameBoy offers a path form and a buffer form for each file kind, and asks the host for a boot ROM by kind
([gb.h][sb-gb] lines 944 to 958 and 977 to 978; observed).
ares asks the host for a virtual directory per node
([platform.hpp][ares-plat] line 19).
jgenesis's save store moves bytes under a file extension and propagates errors, so the core never sees a path
([frontend.rs][jg-front] lines 225 to 259; inference for the last point).
TetaNES's core can do its own file access, but with no save directory set it "performs no filesystem access of its own"
([control_deck.rs][teta-deck] line 212).
Since 2023 melonDS's frontend loads firmware images and hands them to the core,
which reports firmware writes instead of writing files ([`R1-34`][r34-parts]).
SameBoy's wall-clock pacing, sleeping, and file access live in its core,
and only pacing and sleeping can be compiled out ([`R1-30`][r30-poor]).

Settings take four forms: libretro's string options declared by the core and shown by the frontend,
with at most 128 values each and three generations side by side
([libretro.h][hdr] lines 2340 to 2389 and 8632; [`R1-63`][r63-ver]);
mGBA's layered key-value tables, whose common record mixes emulation settings with window size, shader, and video sync
([config.h][mgba-cfg] lines 15 to 62; observed);
ares's typed setting nodes found by name
([node.hpp][ares-node] lines 27 to 34; [`R1-60`][r60-parts]);
and one typed configuration per core in jgenesis and TetaNES, reloaded live in jgenesis
([frontend.rs][jg-front] line 423; [control_deck.rs][teta-deck] lines 184 to 232).
BizHawk splits each core's settings into those that a movie stores because they affect determinism and those
that do not, and a wrongly classed setting is a named cause of desync ([`R1-64`][r64-impl]).

### States, memory regions, and session modes

libretro's state is an opaque block whose size may not grow between load and unload,
with quirks for incomplete or variable states and five contexts that say what a state is for,
and a core can learn whether a frame is kept, replayed, or speculative ([`R1-63`][r63-state]).
Its replay rule is "Effects already emitted for this frame should not be emitted again."
([libretro.h][hdr] lines 7769 to 7872).
`R2-08` asks the interface to carry the frame kind, output suppression, recorded host inputs, and the settings split.
RetroAchievements calls storing hit counts in states "highly recommended"
([hardcore requirements][ra-hc], section A),
and RetroArch's achievements client already stores its progress there ([`R1-63`][r63-ach]);
the state container therefore needs room for frontend blocks (inference).

libretro exposes memory as host pointers: five fixed regions and a map of descriptors with flags for constant,
big-endian, kinds of RAM, and access size ([libretro.h][hdr] lines 522 to 551 and 5324 to 5430; observed).
Nothing in the map offers a read routine,
so registers whose reads have side effects cannot appear (inference). rcheevos says some consoles are not
yet fully supported because they "may require a memory map or some way to uniquely identify games"
([rcheevos README][rcheevos], "Console identifiers").
BizHawk gives each core its own memory domains ([`R1-64`][r64-tools]); Mesen, MAME,
and ares offer reads without side effects, and Mesen's hooks cost one pointer test when idle ([`R1-90`][r90-tools]);
`R2-02` puts a flag for a real access or a debugger's look into the bus contract.

Session modes switch features off together.
RetroAchievements' hardcore mode blocks state loading, rewind, slow motion, frame advance, and cheats,
requires a full reset to enter, and prohibits memory editors, debuggers, and recorded input playback
([hardcore requirements][ra-hc], sections B and G).
It requires a unique user agent naming the emulator and its version,
and strongly advises adding the core and its version when the emulator has several cores
(section C).
libretro's packet interface disables pausing, slow motion, fast forward, rewind,
and state loading while two players are linked ([libretro.h][hdr] lines 2592 to 2595).

### Devices, media, links, and debuggers

libretro's disk-control interface lets the frontend open the tray, choose an image by index, and add images,
and its second version adds an initial image and a label per image
([libretro.h][hdr] lines 930 to 952 and 7280 to 7530; observed);
no other studied contract has a media-swap operation
(searched the notes for "disk control", "disc swap", "swap discs", and "m3u": besides `R1-63`, the matches in `R1-18`,
`R1-27`, and `R1-67` are not contract operations, and PCSX-Redux's disc swap in `R1-41` is a script command).
Its rumble call takes port, motor, and strength, returns only whether it was honoured,
and carries no emulated time stamp ([libretro.h][hdr] lines 6929 to 6966; observed),
so replayed frames depend on the replay rule above (inference). mGBA's host devices are small interfaces: clock,
rotation, rumble, camera, and light sensor,
and the clock mode is saved with states ([`R1-32`][r32-bound]). melonDS asks the host for camera frames,
microphone samples, and add-on input ([`R1-34`][r34-parts]).
SameBoy returns rumble strength, log text, and printer output as events ([`R1-30`][r30-bound]).

libretro's packet interface leaves connection to the frontend and is limited to the run call and its own callbacks
([libretro.h][hdr] lines 7552 to 7653).
SameBoy's libretro adapter holds two machines and steps whichever is behind in returned time ([`R1-30`][r30-time]).

No libretro request serves a debugger ([`R1-63`][r63-lim]).
The GDB manual's minimum for a remote stub is a reason for halting, register and memory reads and writes, and continue,
with step where hardware helps ([GDB remote overview][gdb]; paraphrased), so a core needs a stop reason,
side-effect-free access, and run control (inference).
The gdbstub crate 0.7.10 has the integrator supply a connection and a target that reads and writes registers and memory
and starts and stops execution ([gdbstub][gdbstub], "Getting Started"; observed). jgenesis offers a second step whose
hooks are chosen at compile time, so the normal step carries no checks ([`R1-62`][r62-threads]).

### Errors, threads, and versioning

libretro's load returns true or false with no reason;
errors reach the player through a timed message for "important status messages, such as errors",
and developers through a log ([libretro.h][hdr] lines 2102 to 2123 and 10069 to 10079). mGBA and SameBoy return booleans
or integers ([core.h][mgba-core] lines 88 to 110; [gb.h][sb-gb] lines 944 to 958). jgenesis returns a typed error from
every sink, generic over the sinks' errors so nothing is boxed in the core ([frontend.rs][jg-front] lines 187 to 259 and
391 to 414); TetaNES has one error type with twelve kinds ([control_deck.rs][teta-deck] lines 76 to 125; counted).

Thread rules are comments in libretro, per request ([libretro.h][hdr] lines 1147 to 1148 and 3705 to 3727; observed).
SameBoy's debug builds record the running thread and assert against calls from another
([gb.h][sb-gb] lines 1034 to 1052; observed), and a thread-safe input call still failed once ([`R1-30`][r30-poor]).
Mesen, jgenesis, and TetaNES each run emulation on one thread that other threads reach between frames or over channels
([`R1-61`][r61-threads]; [`R1-62`][r62-threads]; [`R1-67`][r67-teta]);
ares runs emulation on a worker thread apart from the GUI ([`R1-60`][r60-parts]).

libretro's version is 1, and avoiding a rise is a design goal "at all costs"
([libretro.h][hdr] lines 86 to 96); growth comes through new request numbers on one channel.

| RetroArch point | Date | Header lines | Requests | Experimental-flag lines |
|---|---|---|---|---|
| [1.0.0.3-beta][hdr-2014] | 2014-10-27 | 1,926 | 36 | 3 |
| [v1.7.0][hdr-2017] | 2017-12-25 | 2,323 | 44 | 9 |
| [v1.14.0][hdr-2022] | 2022-12-12 | 3,937 | 71 | 17 |
| [master][hdr] | 2026-12-02 | 10,164 | 100 | 40 |

The table counts request names in each copy, leaving out the two flag masks, which reproduces `R1-63`'s 100 for master;
the same 25 entry points appear in all four, so growth came only through the channel (calculated).
The rate rose: 8 requests in three years to 2017, 27 in five to 2022, 29 in four to 2026 (calculated from the table).
A user report says core versions are not raised when compatibility breaks ([`R1-63`][r63-poor]).

jgenesis's contract file changed in 48 commits from 2024-09-18 to 2026-11-16,
among them audio rate as a frontend setting, input turned into a source the core polls,
the emulator moved to its own thread, and render options moved into the per-frame call;
ten titles concern the state version (observed and counted from the [commit list][jg-commits]).
All cores change with the contract in one commit, which a single workspace absorbs (inference).
TetaNES 1.0.0 (2026-11-24) drew its stable line "at the console's case",
put the emulated components behind an unstable feature that the 1.0 stability promise sets apart,
and made growing types non-exhaustive
([TetaNES core changelog][teta-log] lines 10 to 36; observed); 27 of its 36 breaking entries fall in 0.15.0 (counted).

The Cargo SemVer guide says "It is a breaking change to add a non-defaulted item to a trait.",
and offers default items and sealed traits as mitigations ([SemVer compatibility][semver]).
Rust's own type layout "can be changed with each compilation",
so separately built Rust binaries must meet through C-compatible types
([type layout][layout]; inference for the consequence).
abi_stable 0.11.3 offers tables of functions extensible in minor versions with layout checks at load time,
but has had no release since 2023-10-12 ([abi_stable][abi-stable]; crates.io).

### Crossing languages and hosts

Swift imports C with no setup, while C++ interoperability needs a switch and "is an actively evolving feature"
([Swift and C++][swift-cxx]).
On Android, Kotlin reaches native code through JNI, whose environment pointer is per thread and cannot be shared
([JNI tips][jni-tips], "JavaVM and JNIEnv"); the [jni crate][jni-docs] implements native methods in Rust.
UniFFI's Kotlin bindings call through JNA, not JNI ([`R4-03`][p403-uniffi]);
jni 0.22 catches panics in native methods by default ([`R4-03`][p403-jni]).
Android ranks its JNI advice: minimise marshalling, avoid asynchronous native-managed traffic,
and minimise the threads that touch JNI
([JNI tips][jni-tips], "General tips");
its FAQ prefers a direct byte buffer for shared bitmaps and samples when neither approach wins outright.
A Rust panic reaching a boundary that does not unwind aborts,
and a foreign exception entering Rust is undefined behaviour
([Rustonomicon FFI][nomicon]; narrowed in [`R4-04`][r404-unwind]);
TetaNES guards every export that can panic ([`R1-67`][r67-teta]).

The shells of the studied apps show where the line sits in practice.
PPSSPP's Android surface is one C++ file with 47 native functions and six call sites back into Java,
two of them class-loader look-ups; messages upward are string pairs in a locked queue drained once a frame
([app-android.cpp][pp-and] lines 279 to 1934; calls at 247, 288, 537, 554, 1707, and 1774;
queue at 309 to 311 and 1739 to 1775; counted).
Its iOS shell is Objective-C++ only, over the shared application layer every port uses
([ViewController.mm][pp-ios]; [`R1-44`][r44-parts]).
Dolphin's Android side has 53 native functions, 19 host functions of the core, and 51 Kotlin declarations;
an alert from native code blocks the emulation thread until the user answers
([MainAndroid.cpp][dol-main]; [NativeLibrary.kt][dol-kt] lines 485 to 520; counted).
DolphiniOS runs work for the core's host thread on one serial queue
([HostQueue.mm][dios-queue] lines 14 to 60; observed).
rustboyadvance-ng serves five frontends from one build, run-frame, borrow-frame, set-keys, and save-bytes surface,
and 58 of its 78 unsafe lines sit in the JNI frontend ([`R1-67`][r67-rbang]).

### Binding tools and their licences

| Crate | Version | What it does | Licence |
|---|---|---|---|
| [uniffi][uniffi] | 0.33.0 | Kotlin, Swift, and others from one definition | MPL-2.0 |
| [cbindgen][cbindgen] | 0.29.4 | C headers for a hand-written C API | MPL-2.0 |
| [swift-bridge][swiftbridge] | 0.1.59 | Swift and C sides from one bridge module | Apache-2.0 or MIT |
| [flutter_rust_bridge][frb] | 2.13.0 | Dart bindings, for Flutter and plain Dart | MIT |
| [jni][jni-rs] | 0.22.4 | hand-written JNI glue | MIT or Apache-2.0 |
| [wasm-bindgen][wasm-bindgen] | 0.2.130 | JavaScript glue for WebAssembly | MIT or Apache-2.0 |

Licences are the crates.io field of the newest stable version, read on 2026-12-02.
UniFFI is used in Firefox for Android and iOS, and is "a long way from a 1.0 release" ([UniFFI README][uniffi]).
It serialises strings, records, and sequences into a byte buffer
([UniFFI lifting][uniffi-lift]);
its zero-copy byte slice flows only into Rust
([UniFFI bytes][uniffi-bytes]; 0.33.0 adds a mutable borrow that fills a host buffer in place: [`R4-02`][r402-uniffi]);
and it rejects objects whose methods take a mutable borrow, since foreign code may call from any thread
([UniFFI objects][uniffi-obj]).
So a frame returned per call is copied,
and a single-threaded core needs a lock or queue on the facade (inference). swift-bridge claims no serialisation
or cloning but has no slices yet, and needs Swift 6.0 ([swift-bridge][swiftbridge]). cbindgen calls its development
"largely adhoc" ([cbindgen][cbindgen]). wasm-bindgen takes borrowed number slices as parameters but cannot return them
([number slices][wb-slices]), and the Rust web frontends pull frames from JavaScript ([`R1-67`][r67]).

Legal risks, recorded as findings.
MPL-2.0 enters a GPL-3.0 work unless a file carries Exhibit B ([`R0-03`][r03-deps]);
no UniFFI or cbindgen file was searched for that notice, and neither README states the licence of generated code
(searched both for "licen"),
so a generated Swift or Kotlin file may stay under MPL-2.0 with its notice (inference). libretro's header is MIT apart
from RetroArch's GPL-3.0 ([`R1-63`][r63-lic]), and static or store builds of RetroArch link cores of mixed licences
([`R1-63`][r63-hist]; inference in that study).
A C ABI does not exempt a linking frontend from the GPL (from memory: the FSF's view on linking).

### Keeping host crates out of the core

No core read depends on a window or graphics library ([`R1-67`][r67-cmp]),
but none enforces the rule. jgenesis keeps SDL3, wgpu, and egui under its frontend folder,
and its CI's web build catches a host crate only in the four core families the web frontend includes
([rust.yml][jg-ci]; [`R1-62`][r62-parts]; inference for the gap).
TetaNES lints its core alone on three hosts and the workspace for WebAssembly
([ci.yml][teta-ci] lines 50 to 126);
its CI also checks that the libretro library exports all 25 symbols and that the information file is well formed,
because "a capability claimed there and missing from the core is a feature that silently fails in use."
(lines 180 to 203 and 286 to 306).
rustboyadvance-ng's core still pulls in a command-line parser without its debugger feature, which no CI step catches
([`R1-67`][r67-rbang]; [build.yml][rbng-ci]; inference for the gap).
cargo-deny can deny named crates and allow only listed wrappers to depend on them
([cargo-deny bans][deny]), which would make the rule a CI failure (inference; not tested).
Panda3DS's information file lists save states its core refuses ([`R1-37`][r37-poor]).

## Options and trade-offs

The options differ in what Rustalgia's cores implement; options 2 to 5 can each carry a libretro adapter.
No studied emulator runs its core in a separate operating-system process
(searched every note for "separate process", "out of process", "inter-process", "IPC", and "two-process";
the hits were hardware links, a console's system services, and RetroArch's two-process netplay test,
which runs whole frontends, not a core, in a second process ([`R1-63`][r63-tests])).

### 1. A libretro-compatible core API as the contract

- **What:** every core implements libretro's entry points and requests directly,
  and Rustalgia's frontends are libretro frontends.
- **Costs:** the frame as the only unit, rates assumed constant, no instance handle,
  an untyped channel that grew to 100 requests, thread rules in comments, and memory only as host pointers
  ([`R1-63`][r63-lim]; [growth table](#errors-threads-and-versioning)).
- **Gains:** about thirty frontends at once, and frontend features such as rewind, run-ahead,
  and netplay with no work per core ([`R1-63`][r63-well]).
- **Used by:** every libretro core; mGBA, SameBoy, and TetaNES carry it as an adapter instead.

### 2. A Rust trait contract of Rustalgia's own, with a libretro adapter

- **What:** one required core trait with time, state, and identity, host services passed in as typed generic parameters,
  and adapters for libretro, C, and the web built over it.
- **Costs:** a breaking change reaches every core: jgenesis's contract file changed in 48 commits in about two years,
  some of them breaking, such as input made a polled source and render options moved into the frame call,
  and one workspace absorbed them ([jgenesis commits][jg-commits]); a published surface needs sealed traits, defaults,
  and non-exhaustive types ([SemVer compatibility][semver]); the libretro adapter is lossy.
- **Gains:** static dispatch and unboxed typed errors ([`R1-62`][r62-contract]); no globals; several units of time,
  as TetaNES's concrete facade offers ([control_deck.rs][teta-deck]); the compiler checks the contract.
- **Used by:** jgenesis; TetaNES with a concrete Rust facade, no trait,
  and host data passed between calls ([`R1-67`][r67-teta]); mGBA's and SameBoy's C records play the same part in C.

### 3. Per-capability traits beside a small core

- **What:** option 2 split so that each host service
  (render, audio, input, disk, debug) is its own trait, absent or a do-nothing implementation where a host lacks it.
- **Costs:** more interfaces to keep aligned; without a written table, which core supplies which service drifts,
  as BizHawk's "few exceptions" show ([`R1-64`][r64-impl]; secondary).
- **Gains:** one capability changes without touching the others; a missing service needs no stub logic
  ([render.rs][laz-render] lines 243 to 249; observed).
- **Used by:** Lazuli's six host modules
  ([modules.rs][laz-mod]; [system.rs][laz-sys] lines 52 to 59),
  mGBA's host devices, and Provenance's optional-capability module ([`R1-66`][r66-parts]; observed in that study).

### 4. A C ABI of Rustalgia's own

- **What:** an opaque handle on every call, documented thread affinity, and versioned sub-interfaces,
  as the primary contract, with Rust cores behind it.
- **Costs:** every type must be C-compatible, since Rust layout is unstable
  ([type layout][layout]);
  panics must be caught at each export
  ([Rustonomicon FFI][nomicon]);
  growth by capability probing would likely repeat libretro's curve (inference); abi_stable,
  the Rust-to-Rust alternative, has had no release since 2023 ([abi_stable][abi-stable]).
- **Gains:** cores built apart from frontends; Swift imports C directly
  ([Swift and C++][swift-cxx]), and JNI native methods can be written as C-compatible functions ([jni crate][jni-docs]).
- **Used by:** libretro, mGBA, and SameBoy as C interfaces, libretro without a handle ([`R1-63`][r63-lim]);
  melonDS and Dolphin use C++ host functions bound at link time ([`R1-34`][r34-parts]; [`R1-53`][r53-host]).

### 5. A message protocol

- **What:** commands and events as bounded values on channels between threads or processes.
- **Costs:** every readback is a round trip; jgenesis's capacity-one frame channel ties emulation speed to presentation
  ([`R1-62`][r62-threads]; inference in that study); none of the examples versions its messages (inference).
- **Gains:** serialisable and thread-agnostic; a renderer or recorder can sit on another thread
  ([render.rs][laz-render] lines 221 to 240: one action of at most 64 bytes; observed).
- **Used by:** Lazuli's render actions, jgenesis's thread channels, and rustboyadvance-ng's debugger channel
  ([`R1-53`][r53-lazuli]; [`R1-67`][r67-rbang]); no studied core uses one as its whole boundary.

### Recommendation

The evidence favours option 2 with option 3's split for host services, option 5 only inside a frontend,
and option 4 and option 1 as adapters at the edge; the owner decides, and an ADR on the core boundary records it.
The reasons: frame-only contracts grew side entrances ([`R1-61`][r61-parts]);
global state limited ares to one machine of each kind
(inference in [`R1-60`][r60-parts]),
held melonDS to one until 1.0rc (inference in [`R1-34`][r34-parts]),
and makes libretro load a second copy for a second machine ([`R1-63`][r63-lim]);
a single untyped channel grew from 36 to 100 requests;
and jgenesis's generic Rust contract uses static calls with unboxed errors ([`R1-62`][r62-contract])
and was absorbed in one workspace (inference).
The draft's shape, call unit, ownership, versioning,
and what crosses are under [Implications](#implications-for-rustalgia).

## Implications for Rustalgia

- **The ADR on the core boundary** takes this draft, which follows the [Recommendation](#recommendation):

  ```mermaid
  flowchart TB
    core["Core: a plain value, no globals"]
    contract["Rust contract: core trait and service traits"]
    native["Native frontends in Rust"]
    cabi["C ABI with an opaque handle"]
    retro["libretro adapter"]
    web["WebAssembly bindings"]
    hosts["Swift, Kotlin, and C hosts"]
    core --- contract
    contract --- native
    contract --- cabi
    contract --- retro
    contract --- web
    cabi --- hosts
  ```

  - **Shape:** one required core trait and one trait per host service, bound as generic parameters so calls are static;
    inside the workspace no version number, since cores and frontends compile together.
  - **Call unit:** run until a target emulated time, returning the time reached and the events met,
    with frame-completed among them; a one-instruction step for debuggers; "run one frame" as a wrapper.
  - **Ownership:** a core is a value owned by one thread at a time, with no process-wide state;
    the host owns frame and audio buffers and the core fills them; state is an opaque block the core writes.
  - **Versioning:** the published surfaces
    (the C ABI, the state format, the libretro adapter)
    carry separate versions of contract, core, and state, with capability queries instead of one API number,
    and non-exhaustive types from their first release.
  - **Host to core:** input recorded per frame and read at the emulated moment; media as bytes or a virtual directory,
    never a path; firmware as bytes on request;
    typed settings split into those that affect emulation and those that do not;
    host time only through a clock service whose mode is saved.
  - **Core to host:** frames of native values with per-frame metadata;
    samples at a native rate stated as an exact ratio; each frame's actual length; the inputs read;
    typed errors and a separate user-message channel; device outputs stamped with emulated time;
    memory regions with side-effect-free reads; a debugger stop reason, register and memory access, and run control;
    link packets; identity (core version, game hash, settings, firmware).
  - **Both ways:** state save and load with a frame kind
    (kept, replayed, speculative) and output suppression, and room in the container for frontend blocks.
- **Rust architecture ([`R4-01`][n401])** inherits no process-wide state, generic host services with static dispatch,
  a run-until-time call, and an explicit rule that no host crate enters a core,
  enforced by a cargo-deny ban with the frontends as the only wrappers or by a core build
  for a target with no host libraries ([Keeping host crates out](#keeping-host-crates-out-of-the-core)).
- **Swift and Kotlin ([`R4-02`][n402], [`R4-03`][n403])** meet the core through few coarse calls,
  one owning thread per machine with other calls posted to it, buffers the host owns
  (direct buffers on Android),
  and typed events drained by the host, never blocking the core on the user interface
  ([Crossing languages and hosts](#crossing-languages-and-hosts)).
  Before adopting UniFFI or cbindgen,
  search their runtime sources for MPL's Exhibit B and keep the notices of generated files.
- **C, C++, and libretro ([`R4-04`][n404])** get a C ABI with an opaque handle and a panic guard on every export,
  and an in-tree libretro adapter tested as TetaNES does, plus a test that each declared capability works
  ([Keeping host crates out](#keeping-host-crates-out-of-the-core)).
- **The cross-platform layer ([`R3-09`][ph3])** sits entirely on the frontend side: window, graphics context,
  audio device, input devices, files, and pacing; the core sees only the services the contract defines.
- **The binding spike ([`R5-02`][ph5])** measures the C ABI against UniFFI on the same core, per call and per frame,
  including any copy of a returned frame, which the findings infer UniFFI makes.

## Open questions

- What does a call cost through UniFFI, against a hand-written C ABI, for a frame and a batch of samples on a phone?
  Only a run can answer it; [`R5-02`][ph5] measures it.
- Can a host-owned frame buffer be shown by SwiftUI and Compose without a copy?
  [`R5-01`][ph5] can show it.

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version.
The approved notes were read at commit `77258ce` of `main`.

- Notes of this repository: [`R1-90`][r90-bound], [`R1-91`][r91-front], [`R1-92`][r92-core], [`R0-03`][r03-deps],
  and the studies of [SameBoy][r30-bound], [mGBA][r32-bound], [melonDS][r34-parts], [Azahar][r36-poor],
  [Panda3DS][r37-poor], [PPSSPP][r44-parts], [Dolphin][r53-lazuli], [MAME][r54-time], [ares][r60-parts],
  [Mesen][r61-parts], [jgenesis][r62-contract], [RetroArch and libretro][r63], [BizHawk][r64-impl],
  [Provenance][r66-host], and [the Rust emulators][r67]; `R2-02` to `R2-08` from their open pull requests,
  linked through the [roadmap][ph2].
- Open-tier code, pinned: RetroArch [libretro.h][hdr] and its copies of [2014][hdr-2014], [2017][hdr-2017],
  and [2022][hdr-2022]; mGBA [core.h][mgba-core] and [config.h][mgba-cfg]; SameBoy [gb.h][sb-gb];
  ares [platform.hpp][ares-plat] and [node.hpp][ares-node]; jgenesis [frontend.rs][jg-front], [rust.yml][jg-ci],
  and the [commit list of frontend.rs][jg-commits]; TetaNES [control_deck.rs][teta-deck], [ci.yml][teta-ci],
  and the [core changelog][teta-log]; rustboyadvance-ng [build.yml][rbng-ci]; Lazuli [modules.rs][laz-mod],
  [system.rs][laz-sys] (lines 30 to 100 only), and [render.rs][laz-render];
  PPSSPP [app-android.cpp][pp-and] and [ViewController.mm][pp-ios];
  Dolphin [MainAndroid.cpp][dol-main] and [NativeLibrary.kt][dol-kt]; DolphiniOS [HostQueue.mm][dios-queue].
- Open-tier prose: [MAME input system][mame-input].
- Prose of sources proposed for the register: [RetroAchievements hardcore requirements][ra-hc]
  (last updated 2026-12-01);
  [rcheevos README][rcheevos] (default branch); [GDB remote overview][gdb]
  (current manual);
  [UniFFI README][uniffi], [lifting and lowering][uniffi-lift], [byte buffers][uniffi-bytes], and [objects][uniffi-obj]
  (the "latest" guide);
  the READMEs of [cbindgen][cbindgen], [swift-bridge][swiftbridge], [flutter_rust_bridge][frb], [jni-rs][jni-rs],
  and [wasm-bindgen][wasm-bindgen], and the wasm-bindgen [number slices][wb-slices] page, each on its default branch;
  [Swift and C++][swift-cxx]; the Rust documentation: [Rustonomicon FFI][nomicon], [type layout][layout],
  and [SemVer compatibility][semver].
- Registered as other: [jni crate][jni-docs] 0.22.4, [gdbstub][gdbstub] 0.7.10,
  and [abi_stable][abi-stable] 0.11.3 on docs.rs; crate records on crates.io; [JNI tips][jni-tips]
  (last updated 2026-10-23); the [cargo-deny bans][deny] page.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r90-bound]: ../synthesis/R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[r90-rec]: ../synthesis/R1-90-functional-area-map.md#recommendation
[r90-tools]: ../synthesis/R1-90-functional-area-map.md#verification-firmware-per-game-data-and-tools
[r91-front]: ../synthesis/R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r30-bound]: ../../emulators/nintendo/R1-30-sameboy.md#the-boundary-between-core-and-host
[r30-time]: ../../emulators/nintendo/R1-30-sameboy.md#how-time-advances
[r30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[r32-bound]: ../../emulators/nintendo/R1-32-mgba.md#the-boundary-between-core-and-frontend
[r32-other]: ../../emulators/nintendo/R1-32-mgba.md#other-features
[r32-impl]: ../../emulators/nintendo/R1-32-mgba.md#implications-for-rustalgia
[r34-parts]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[r36-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[r37-poor]: ../../emulators/nintendo/R1-37-panda3ds.md#what-works-poorly
[r44-parts]: ../../emulators/sony/R1-44-ppsspp.md#parts-and-ownership
[r53-host]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[r53-lazuli]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[r53-scope]: ../../emulators/nintendo/R1-53-dolphin.md#scope
[r54-time]: ../../emulators/multi-system/R1-54-mame.md#how-time-advances
[r60-parts]: ../../emulators/multi-system/R1-60-ares.md#parts-and-the-boundary
[r61-parts]: ../../emulators/multi-system/R1-61-mesen.md#parts-and-the-console-contract
[r61-threads]: ../../emulators/multi-system/R1-61-mesen.md#threads
[r61-poor]: ../../emulators/multi-system/R1-61-mesen.md#what-works-poorly
[r61-impl]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[r62-parts]: ../../emulators/multi-system/R1-62-jgenesis.md#parts-and-ownership
[r62-contract]: ../../emulators/multi-system/R1-62-jgenesis.md#the-contract-between-a-core-and-a-frontend
[r62-threads]: ../../emulators/multi-system/R1-62-jgenesis.md#frontends-and-threads
[r63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[r63-lic]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-licence-of-the-header
[r63-ver]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-versioning-and-the-environment-channel
[r63-io]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-content-timing-video-audio-and-input
[r63-state]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-serialisation-and-what-a-state-is-for
[r63-lim]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-limits-of-the-contract
[r63-ach]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-content-achievements-and-security
[r63-tests]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#tests-and-published-results
[r63-hist]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#project-history-and-practice
[r63-well]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-well
[r63-poor]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly
[r63-impl]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#implications-for-rustalgia
[r64-time]: ../../emulators/multi-system/R1-64-bizhawk.md#how-time-advances
[r64-tools]: ../../emulators/multi-system/R1-64-bizhawk.md#tools-and-scripting
[r64-impl]: ../../emulators/multi-system/R1-64-bizhawk.md#implications-for-rustalgia
[r66-host]: ../../emulators/multi-system/R1-66-provenance.md#how-a-core-is-hosted
[r66-parts]: ../../emulators/multi-system/R1-66-provenance.md#parts-and-shared-packages
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[r67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[r67-rbang]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[hdr]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[hdr-2014]: https://github.com/libretro/RetroArch/blob/f06ff82000b596679e1b35a77e4a97933654b3f5/libretro.h
[hdr-2017]: https://github.com/libretro/RetroArch/blob/0a2b44273da17d1b2372cd16469bb74791f7ac95/libretro-common/include/libretro.h
[hdr-2022]: https://github.com/libretro/RetroArch/blob/ad89b0c655fc1d25adfcdf40268e95c5d0391111/libretro-common/include/libretro.h
[mgba-core]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/include/mgba/core/core.h
[mgba-cfg]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/include/mgba/core/config.h
[sb-gb]: https://github.com/LIJI32/SameBoy/blob/ea667ad79aa28409f034b1fd6da7304e1844750d/Core/gb.h
[ares-plat]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/platform.hpp
[ares-node]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/node.hpp
[jg-front]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/frontend.rs
[jg-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[jg-commits]: https://github.com/jsgroth/jgenesis/commits/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/frontend.rs
[teta-deck]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/control_deck.rs
[teta-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[teta-log]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/CHANGELOG.md
[rbng-ci]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/.github/workflows/build.yml
[laz-mod]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/modules.rs
[laz-sys]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/system.rs
[laz-render]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/modules/render.rs
[pp-and]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/jni/app-android.cpp
[pp-ios]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/ios/ViewController.mm
[dol-main]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/jni/MainAndroid.cpp
[dol-kt]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/NativeLibrary.kt
[dios-queue]: https://github.com/oatmealdome/dolphin-ios/blob/7cac54161659421ed95c2cd1c0b0746539a4cd38/Source/iOS/Library/HostQueue.mm
[mame-input]: https://docs.mamedev.org/techspecs/inputsystem.html
[ra-hc]: https://docs.retroachievements.org/general/hardcore-compliance-requirements.html
[rcheevos]: https://github.com/RetroAchievements/rcheevos
[gdb]: https://sourceware.org/gdb/current/onlinedocs/gdb.html/Overview.html
[gdbstub]: https://docs.rs/gdbstub/0.7.10/gdbstub/
[uniffi]: https://github.com/mozilla/uniffi-rs
[uniffi-lift]: https://mozilla.github.io/uniffi-rs/latest/internals/lifting_and_lowering.html
[uniffi-bytes]: https://mozilla.github.io/uniffi-rs/latest/types/bytes.html
[uniffi-obj]: https://mozilla.github.io/uniffi-rs/latest/types/interfaces.html
[cbindgen]: https://github.com/mozilla/cbindgen
[swiftbridge]: https://github.com/chinedufn/swift-bridge
[frb]: https://github.com/fzyzcjy/flutter_rust_bridge
[jni-rs]: https://github.com/jni-rs/jni-rs
[jni-docs]: https://docs.rs/jni/0.22.4/jni/
[wasm-bindgen]: https://github.com/wasm-bindgen/wasm-bindgen
[wb-slices]: https://wasm-bindgen.github.io/wasm-bindgen/reference/types/number-slices.html
[swift-cxx]: https://www.swift.org/documentation/cxx-interop/
[jni-tips]: https://developer.android.com/training/articles/perf-jni
[nomicon]: https://doc.rust-lang.org/nomicon/ffi.html
[layout]: https://doc.rust-lang.org/reference/type-layout.html
[semver]: https://doc.rust-lang.org/cargo/reference/semver.html
[abi-stable]: https://docs.rs/abi_stable/0.11.3/abi_stable/
[deny]: https://embarkstudios.github.io/cargo-deny/checks/bans/cfg.html
[r404-unwind]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#panics-exceptions-and-unwinding
[r402-uniffi]: ../rust-stack/R4-02-rust-with-swift.md#uniffis-swift-output
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
[n402]: ../rust-stack/R4-02-rust-with-swift.md
[n403]: ../rust-stack/R4-03-rust-with-kotlin.md
[n404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[p403-jni]: ../rust-stack/R4-03-rust-with-kotlin.md#hand-written-jni-with-the-jni-crate
[p403-uniffi]: ../rust-stack/R4-03-rust-with-kotlin.md#uniffis-kotlin-output
