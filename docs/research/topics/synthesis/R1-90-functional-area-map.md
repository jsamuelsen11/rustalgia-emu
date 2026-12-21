---
title: Functional-area map
roadmap_item: R1-90
status: approved
date: 2026-12-02
---

# Functional-area map

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [The functional areas](#the-functional-areas)
  - [Technique by emulator and area](#technique-by-emulator-and-area)
  - [What the multi-system emulators share, and what they never share](#what-the-multi-system-emulators-share-and-what-they-never-share)
  - [What each system class adds](#what-each-system-class-adds)
  - [Verification, firmware, per-game data, and tools](#verification-firmware-per-game-data-and-tools)
  - [Where the core and frontend boundary falls](#where-the-core-and-frontend-boundary-falls)
- [Options and trade-offs](#options-and-trade-offs)
  - [One framework with shared components and per-system cores](#one-framework-with-shared-components-and-per-system-cores)
  - [A component library with independent cores](#a-component-library-with-independent-cores)
  - [Independent cores behind one frontend contract](#independent-cores-behind-one-frontend-contract)
  - [A host that bundles other projects' cores](#a-host-that-bundles-other-projects-cores)
  - [A device-model framework](#a-device-model-framework)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which functional areas every emulator has, which of them the emulators of many systems share,
and which they never share; it is the map that every phase 2 item depends on.

The 48 notes of phase 1 describe 23 areas: fifteen match the phase 2 items one for one,
and eight recur with no item of their own, among them coprocessors and nested systems, per-game data, machine models,
host threads, and the security of untrusted files.
The multi-system emulators share processor models, sound chips, the resampler and mixer,
a video chip's renderer where the same chip recurs, and the features above the frame call
(states, rewind, run-ahead, movies, netplay, and debuggers);
they never share the timing granularity, the memory map, each system's own video hardware, the cartridge hardware,
the firmware path, or the per-game data.

For Rustalgia, the core boundary, the state format, and the time base are designed once before the first system,
because the studies show each is expensive to retrofit, and nested systems shape the core contract now (inference).
A shared component library with independent cores behind one owned contract is the division the evidence favours;
the owner decides it, and whether phase 2 gains items for areas 16 to 18.

## Scope

- Question: what functional areas does an emulator have, what is shared across systems in the emulators of many systems,
  what is never shared, and where does the core end and the frontend begin?
- Covered: the areas and their techniques as the approved notes record them,
  read on 2026-12-01 at commit `0149d3e` of `main`: the studies R1-30 to R1-37, R1-40 to R1-44, R1-50 to R1-54,
  and R1-60 to R1-67; the family surveys R1-10 to R1-27;
  and the primers R1-01 to R1-04. [`R1-67`][s67] was read from pull request #128 at commit `1d94d86`
  and is linked by the path it will have on `main`.
  The catalogues R1-05 to R1-09 were not opened, because no question needed a count of systems.
  Left to other items: each area's design
  ([phase 2][ph2]), the authors' habits and regrets ([`R1-91`][synth]), and what users expect ([`R1-92`][synth]).
- How claims were checked: six evidence gatherers read the notes and reported with the section of each claim;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested each claim against the notes it links;
  a fix pass reread each disputed passage and applied the corrections.
  A claim that restates one note carries no marker, and a marker that note carries is kept;
  "(inference)" marks a pattern drawn across notes, with the notes named beside it, and a count says what was counted.
- Eleven studied projects were read from prose alone
  (DuckStation also from its fork's code):
  Gambatte, DeSmuME, DuckStation, PCSX-Redux, Flycast, Snes9x, MAME, BizHawk, Delta, Provenance, and gopher64,
  so their cells below are thinner by construction ([ADR 0006][adr6] sets the tiers; each study's Scope gives its own).
- Hazards: no external source was opened, no repository of an emulator or library was read, nothing was built or run,
  and the register is unchanged; so no closed path was examined, and each study's Scope lists those it did not open.
  Skipped under the hazard rule, as a precaution and with no hazard met: [`R1-03`][p03] lines 916 to 1001
  (boot chains, security processors, and system software that games call)
  and [`R1-04`][p04] lines 571 to 700 (operating systems, services, and security).
  Parts that the notes record only as existence
  (replacement firmware, high-level operating systems, keys, per-game data)
  are named here as existing, by link, and nothing of their content is carried.

## Findings

### The functional areas

Areas 1 to 15 match the [phase 2][ph2] items `R2-01` to `R2-15` in order.
Areas 16 to 23 recur in several studies as parts of an emulator, but no phase 2 item names them.

1. **Processor execution.**
   Running guest instructions: interpreters, cached interpreters, intermediate forms, and recompilers,
   and how an engine reports cycles.
   Its weight runs from a small cycle-exact interpreter for the Game Boy and NES to a recompiler
   that [`R1-14`][f14-code] calls "the largest single part" of a Switch emulator.
2. **Memory and buses.**
   Address decoding, wait states, open bus, mirrors, caches, and the fast paths that map guest memory onto host memory;
   [`R1-01`][p01-open] treats open bus and hardware faults as a modelled part in their own right.
3. **Time and scheduling.**
   How components advance and stay in step: a master clock, catch-up at each access, an event queue, slices,
   cooperative threads.
   Five of the six surveys [`R1-22`][f22] to [`R1-27`][f27] name it in their Implications, all but [`R1-24`][f24];
   only firmware (`R2-12`) and verification (`R2-15`), named in all six, appear more often
   (counted from those six sections).
4. **2D video.**
   Tile, sprite, and line hardware drawn in software, at the grain of a frame, a line, a dot, or a pixel FIFO.
5. **3D video and the host GPU.**
   Command decoding, guest graphics memory, translation of guest shaders or fixed pipelines into host shaders,
   and shader caches (inference in [`R1-03`][p03-gpu]),
   with a software renderer kept as the accuracy reference in several surveys
   ([`R1-13`][f13-ref]; [`R1-18`][f18-acc]; [`R1-20`][f20-hard]).
6. **Audio.**
   Sound chips and DSPs, mixing, and resampling to the host rate.
   Every system needs a resampler, and
   where sound feeds back into processor timing it cannot be rendered later from a log
   ([`R1-01`][p01-audio]; inference in that note).
7. **Pacing and sync.**
   Matching the console's frame rate to the host's display and audio device: limiters, dynamic rate control,
   time stretching, and latency.
   None of the Nintendo and Sony surveys
   ([`R1-10`][f10] to [`R1-21`][f21])
   gives it a section of its own, which makes it the thinnest of the fifteen areas there (inference).
8. **State, determinism, rewind, and run-ahead.**
   Capturing and restoring the whole machine, its format and versioning, and the features built from it.
9. **Netplay and links.**
   Link cables, local wireless, cabinet links, and play over a network by lockstep or rollback.
10. **The core and frontend boundary.**
    The contract between the emulated machine and its host program, and what each side owns.
11. **Media and storage formats.**
    Disc and cartridge images, battery saves, memory cards, and arcade sets.
12. **Firmware and system software.**
    Boot ROMs and BIOS images, replacements of them, and high-level emulation of an operating system;
    all such replacements are closed ([ADR 0006][adr6]), so this map names them only as existing.
13. **Input and peripherals.**
    Controllers, touch, motion, light guns, cameras, microphones, and accessories on cartridges.
14. **Debugging, tracing, cheats, scripting, and achievements.**
    Tools that inspect or alter the machine from outside.
15. **Verification.**
    Test programs with hardware oracles, frame comparison, recorded input replays, and compatibility lists.
16. **Coprocessors and nested systems.**
    Chips on cartridges and boards (the SNES coprocessors, the 32X, protection chips), and one system hosting another:
    the Super Game Boy, the Transfer Pak, PS1 mode in a PS2.
    Three of the four SNES studies run a whole Game Boy emulator inside the SNES one
    ([bsnes][s50-proc], [ares][s60-media], [Mesen][s61-cop]; Snes9x records no entry, [Snes9x][s51-cop]).
17. **Per-game data and configuration.**
    Game databases, overrides, hacks, and settings layers.
    Six of the seven home-console studies ship per-game data
    (DuckStation, PCSX2, Play, PPSSPP, Flycast, and Dolphin; none was found in the sections of PCSX-Redux read;
    counted from those studies' sections on it), as do [bsnes][s50-games] and [mGBA][s32-mem],
    and the Saturn and older N64 emulators of the surveys ([`R1-23`][f23]; [`R1-16`][f16]).
    [Where it persists](#verification-firmware-per-game-data-and-tools) is set out below.
18. **Models, revisions, and output.**
    Chip revisions, regions, and analogue models of colour, LCD, and sound output,
    recommended as selectable by [`R1-01`][p01-rec] and [`R1-22`][f22-impl].
19. **Enhancements.**
    Upscaling, widescreen, texture replacement, overclocking, and the like, which cut across timing
    ([DuckStation][s40-poor], [PCSX2][s42-video], [Flycast][s52-video]).
20. **Host threads inside the emulator.**
    Render, decode, present, and audio threads, and whether they can change results
    ([Dolphin][s53-threads], [Play][s43-threads], [Mesen][s61-threads]).
21. **Security of untrusted input.**
    Bounds on loaded states, patches, and network packets
    ([Snes9x][s51-state], from commit titles observed in that note; [RetroArch][s63-fe]).
22. **Keys, content, and online services.**
    Decryption of protected media and replacements for ended services.
    The surveys of encrypted families that take them up recommend decrypted input with no keys
    (inference from [`R1-12`][f12-rec], [`R1-13`][f13-rec], [`R1-17`][f17-rec], [`R1-20`][f20-rec],
    [`R1-21`][f21-rec] for the PS3, and [`R1-24`][f24-rec] for the 360); [`R1-14`][f14-rec] defers the Switch,
    and [`R1-04`][p04-online] recommends leaving online features out at first.
23. **The application layer.**
    Game library, metadata, sync, skins, store builds, and a licence inventory, which dominate the host studies
    ([Delta][s65-parts], [Provenance][s66-parts]).

### Technique by emulator and area

The tables give each study's technique in a phrase; each row cites its study once,
and "not stated" means the study could not learn it.
"Recompiler" covers every form of dynamic translation; "soft" is a software renderer;
"inferred" in a cell carries the study's own inference marker, and the processor, time,
and audio cells of the gopher64 row rest on inference in its study.
Rows are grouped by system class.

Handhelds, from the Game Boy to the 3DS:

| Study | Processor | Time | Video | Audio | State |
|---|---|---|---|---|---|
| [SameBoy][s30] (GB) | interpreter | catch-up at each access | dot; line fast path | band-limited | sections; BESS |
| [Gambatte][s31] (GB) | not stated | not stated | not stated | not stated | undocumented |
| [mGBA][s32] (GB, GBA) | interpreter | event scheduler | scanline; GL option | point sampled | PNG byte map |
| [SkyEmu][s33] (GB to DS) | shared ARM interpreter | catch-up per instruction | dot; DS lines | 48 kHz | raw image |
| [melonDS][s34] (DS) | interpreter and JIT | slot table, slices | soft, GL, compute 3D | resampled | tagged sections |
| [DeSmuME][s35] (DS) | interpreter, recompiler | undocumented | soft and GL 3D | user sync modes | undocumented |
| [Azahar][s36] (3DS) | Dynarmic, 2 interpreters | named events | GL, Vulkan, soft | HLE DSP or Teakra | object graph |
| [Panda3DS][s37] (3DS) | Dynarmic only | seven fixed events | GL, shader ladder | HLE DSP or Teakra | none |

Home consoles from the PlayStation to the Wii:

| Study | Processor | Time | Video | Audio | State |
|---|---|---|---|---|---|
| [DuckStation][s40] (PS1) | three engines | sorted events | GPU and soft | time stretch | hand-written, inferred |
| [PCSX-Redux][s41] (PS1) | interpreter, recompiler | cycle counter | soft and GL | not described | schema |
| [PCSX2][s42] (PS2) | recompiler each | polled event mask | GPU layer; soft | lazy SPU2 | one version |
| [Play][s43] (PS2) | recompiler only | fixed quanta | GL, Vulkan, D3D9 | shared SPU model | no version |
| [PPSSPP][s44] (PSP) | IR, five back ends | sorted list | GPU; soft reference | granular mixer | versioned parts |
| [Flycast][s52] (Dreamcast) | 4 recompilers | scheduler | 5 GPU back ends | DSP recompiled | versioned; deltas |
| [Dolphin][s53] (GC, Wii) | two recompilers | heap with lateness | GPU and soft | DSP, HLE or LLE | exact version |

The SNES, and the emulators of many systems built around their own cores:

| Study | Processor | Time | Video | Audio | State |
|---|---|---|---|---|---|
| [bsnes][s50] (SNES) | interpreter | cooperative threads | dot or line | DRC to 0.5 % | full; ring rewind |
| [Snes9x][s51] (SNES) | interpreter | lines moving to cycles | software lines | imported DSP | named blocks, inferred |
| [MAME][s54] (arcade) | shared-IR recompilers | slices to next timer | layouts; soft 3D | float streams | opt-in |
| [ares][s60] (20 systems) | N64 recompiler | coroutines; N64 queue | per chip; Vulkan | gated mixer | full; ring |
| [Mesen][s61] (7 families) | interpreters | driver processor | grain per core | shared mixer, DRC | keyed; deltas |
| [jgenesis][s62] (11 systems) | interpreters | loop per family | line, dot, FIFO | sinc resampler | derived |

Hosts of cores, where the core's own technique is not the host's:

| Study | Processor | Time | Video | Audio | State |
|---|---|---|---|---|---|
| [RetroArch][s63] | the core's | one frame per call | shader chain | sinc, DRC | opaque; delta rewind |
| [BizHawk][s64] | the core's | frame as unit | host pipeline | DRC always on | zip, opaque payload |
| [Delta][s65] | upstream's | upstream's | per wrapper | not published | upstream format |
| [Provenance][s66] | upstream's | upstream's | Metal filters | not published | per core; no rewind |

Single-system emulators in Rust ([`R1-67`][s67]):

| Study | Processor | Time | Video | Audio | State |
|---|---|---|---|---|---|
| [dust][s67-dust] (DS) | interpreter | fixed-slot queues | line 2D; wgpu 3D | mixing event | own derive |
| [gopher64][s67-gopher] (N64) | interpreter | events | parallel-rdp | queue-driven | rewind |
| [rustboyadvance-ng][s67-rbang] (GBA) | interpreter | binary heap | software lines | two channels | positional |
| [TetaNES][s67-teta] (NES) | interpreter | dot catch-up | dot | band-limited | versioned; rewind |
| [MartyPC][s67-marty] (PC) | microcode, inferred | catch-up per instruction | text or pixel | queue-driven | none |

Five patterns stand out (inference, each counted from the rows above and the sections they cite):

- **Recompilers.**
  The 26 emulators that run guest code themselves are the 21 single-project studies
  and the five Rust emulators of [`R1-67`][s67]; the four hosts are left out.
  A recompiler appears in 13 of them: melonDS, DeSmuME, Azahar, Panda3DS, all seven home-console studies, MAME,
  and ares.
  None of the emulators of 8-bit and 16-bit systems alone records one;
  Gambatte's study cannot say how its processor runs.
  Play and Panda3DS have no processor interpreter, nor does Lazuli for the PowerPC,
  the Rust emulator that Dolphin's study compares ([Dolphin][s53-lazuli]).
- **Time.**
  The studies keep time in seven shapes: catch-up at each access (SameBoy, TetaNES); catch-up after each instruction
  (SkyEmu, and MartyPC, whose timer, video, and sound devices also catch up on an access; [SkyEmu][s33-time];
  [MartyPC][s67-marty]); cooperative threads
  (bsnes, and ares outside the Nintendo 64);
  a driver processor that calls the rest (Mesen); an event queue or slot table
  (mGBA, melonDS, Azahar, Panda3DS, DuckStation, PPSSPP, Flycast, Dolphin, dust, and rustboyadvance-ng);
  a counter polled at branches (PCSX2, and PCSX-Redux by inference in its study); and slices or fixed quanta
  (MAME, Play). jgenesis uses three of these inside one project, by system family ([jgenesis][s62-time]).
  [`R1-67`][s67-cmp] reads the split as following the hardware (inference in that note).
- **A software reference renderer.**
  Six family surveys keep a software renderer as the accuracy reference beside the host-GPU path
  ([DS][f12-tech], [3DS][f13], [N64][f16], [PS1][f18], [PS2][f19], [PSP][f20]),
  and so do melonDS (by [`R1-12`][f12-tech]; its own study rests on a lead), Azahar, and PPSSPP;
  Play and Flycast have none.
- **State versioning.**
  Formats tolerant of change are recorded for SameBoy, Mesen, PPSSPP, and TetaNES;
  exact-match or unversioned formats for bsnes, ares, jgenesis, PCSX2, Play, Dolphin, and rustboyadvance-ng.
  Of the eight projects in [`R1-62`][s62] and [`R1-64`][s64] to [`R1-67`][s67] that have states,
  a format that survives upgrades is recorded only for TetaNES; dust's could not be read.
- **Instances.**
  One machine per process is recorded for bsnes, ares, Mesen, the libretro API, PCSX2, Dolphin, Azahar, and Panda3DS,
  several as inferences in their notes; mGBA and melonDS own all state per instance,
  and melonDS runs up to 16 consoles in one process ([mGBA][s32-mem]; [melonDS][s34-parts]).

### What the multi-system emulators share, and what they never share

The nine projects studied as serving many systems are bsnes
(through its higan heritage and the Super Game Boy),
ares, Mesen, MAME, jgenesis, RetroArch, BizHawk, Delta, and Provenance; they share in three different places.

**Processors and chips.** [ares][s60-parts] shares 19 processors and other chips in a component library under 20 cores;
its release notes credit fixes to one shared video chip
that each improved three systems ([ares][s60-well]). [jgenesis][s62-well] shares processors
because each processor crate depends only on its own bus interface,
so its ARM crate serves the GBA and a SNES coprocessor, and its Genesis, Sega CD, and 32X share one set of chips,
so a video-chip fix reaches all three (inference in that note).
[MAME][s54-parts] makes every processor, sound stream, and speaker a device,
with one recompiler intermediate language and one back end per host. [bsnes][s50-parts] reuses its 65816 for the SA-1,
and [SkyEmu][s33-cpu] its ARM interpreter for the GBA and DS because the system, not the processor, owns bus timing.
A processor is shared where it knows nothing of the system and sees memory through an access interface
(inference from [mGBA][s32-parts], [SkyEmu][s33-cpu], and [jgenesis][s62-well]).

**Features above the frame call.**
[Mesen][s61-parts] puts save states, rewind, run-ahead, movies, netplay,
and a debugger for 13 processors above a console contract of about thirty operations.
[RetroArch][s63-well] puts rewind, run-ahead, replay, rollback netplay, shaders, and pacing above about 190 cores.
[BizHawk][s64-well] gives every core the same tool layer through one host contract (mechanism inference in that note).
[Delta][s65-well] shares skins, states, and cheats above one wrapper per core;
[Provenance][s66-parts] shares skins and states across its three ways of hosting a core.
Rewind sits in one place above the cores in seven studies: bsnes, ares, RetroArch, BizHawk,
and jgenesis in the frontend, Mesen in a shared native layer, and MAME in the framework;
run-ahead is recorded for bsnes, ares, RetroArch, and Mesen
(counted from [bsnes][s50-state], [ares][s60-state], [RetroArch][s63-fe], [BizHawk][s64-rewind], [jgenesis][s62-state],
[Mesen][s61-state], and [MAME][s54-state]).
Mesen's one state path feeds saves, run-ahead, rewind, step-back, netplay join, and movie start ([Mesen][s61-well]),
and BizHawk's one state primitive feeds slots, rewind, the movie editor, branches, and its bot
([BizHawk][s64-well]; that note marks part of its list as inference).

**Hosts and back ends.**
Each multi-system project has one frontend with one set of video and audio drivers and settings for all its systems
(inference from the parts sections of the nine studies).
Across projects, Dynarmic serves Azahar and Panda3DS, Teakra the 3DS DSP ([`R1-13`][f13-low]) and,
by R1-12's recollection, melonDS's DSi DSP
(from memory in [`R1-12`][f12]), and paraLLEl-RDP most low-level N64 renderers ([`R1-16`][f16]).
Whole emulators are shared too: bsnes drives SameBoy as a library inside a coprocessor thread,
Mesen's SNES cartridge owns an instance of its Game Boy core,
and ares's N64 core includes its Game Boy core for the Transfer Pak
([bsnes][s50-proc]; [Mesen][s61-cop]; [ares][s60-parts]).

**What is shared only partly.**
A scheduler is shared by ares for every core but the Nintendo 64,
which left it for a catch-up loop with an event queue ([ares][s60-poor]);
mGBA shares the scheduler's code but gives each board its own instance ([mGBA][s32-time]).
Mesen shares no scheduler, and jgenesis none either; its study names the cost:
"Seven core families have seven loops and three techniques, so each new system starts again" ([jgenesis][s62-poor]).
[`R1-67`][s67-cmp] finds no timing or bus abstraction shared across systems in any of the six Rust emulators,
jgenesis included.
A video chip's renderer is shared where the same chip recurs, as in ares and jgenesis (above).

**What is never shared.**
No study records a shared timing granularity: ares's study finds
that "Granularity is each core's choice." ([ares][s60-time]), and Mesen keeps the timing unit, stepping path,
and memory dispatch per system ([Mesen][s61-time]), with the video grain and first-stage mixer per core
([Mesen][s61-video]; [Mesen][s61-audio]).
The memory map, each system's own video hardware, the cartridge mappers and coprocessors, the firmware path,
and the per-game data are per system in every multi-system study
(inference from [ares][s60-parts], [Mesen][s61-parts], [MAME][s54-parts], and [jgenesis][s62-parts]);
NES mappers alone are 296 files in Mesen ([Mesen][s61-parts]).
SNES coprocessor firmware is handled three ways in three open studies:
bsnes loads user files first with a high-level fallback, ares bundles images, and Mesen starts the game without the chip
(inference in that note)
([bsnes][s50-cop]; [ares][s60-media]; [Mesen][s61-cop]); the parts themselves are recorded there only as existing.

**What sharing costs.**
Each project names a cost of its own.
The higan model could not carry the Nintendo 64 and PlayStation, so ares holds two timing models ([ares][s60-poor]).
Mesen's shared layer names every system, so a new system edits shared files ([Mesen][s61-poor]).
MAME's scheduler is tuned, by the project's account,
for boards of many processors "at the expense of simpler hardware" ([MAME][s54-time]).
BizHawk's contract is uneven across cores in callbacks, tracing, and lag detection ([BizHawk][s64-poor]),
and Provenance's two hosting families split features such as achievements and online play ([Provenance][s66-poor]).
SkyEmu's shared frontend branches on the system about 60 times,
which its study reads as the cost of having no core interface ([SkyEmu][s33-drive]).
Snes9x, one core under many front ends, shows a cost of copies: its second processor implementations drifted,
and four libretro snapshot cores now carry fixes apart from it (inference in that note, [Snes9x][s51-poor]).
On the Game Boy suites, mGBA's results trail the dedicated leaders, so a shared core can cost per-system accuracy
(inference from [`R1-10`][f10-tests], one family only).

### What each system class adds

- **8-bit and 16-bit consoles, handhelds, and computers** add timing finer than an instruction,
  mappers and cartridge chips, revisions, and analogue output models
  ([`R1-01`][p01-rec]; [`R1-01`][p01-mem]; [`R1-22`][f22-hard]);
  the home computers add drives with their own processors, disk formats for copy protection
  (that these need flux-level images is from memory in that note), and chip contention ([`R1-27`][f27-hard]).
- **32-bit handhelds** add wait-state tables, cartridge prefetch, two processors kept in step on the DS,
  processor caches, and local wireless ([mGBA][s32-time]; [melonDS][s34-time]; [melonDS][s34-cpu]; [melonDS][s34-wifi]).
- **The fifth generation** adds several processors on shared memory, 3D with a software reference,
  CPU and GPU synchronisation with readback, caches that games depend on, and disc-drive mechanics
  ([`R1-16`][f16-impl]; [`R1-18`][f18-hard]; [`R1-23`][f23]).
- **The sixth generation** adds recompilers for several processors,
  a floating-point policy because host arithmetic differs,
  guest pipelines translated to host shaders with caches against compile stutter, DSP programs,
  and the Dreamcast's full MMU for its Windows CE games ([`R1-03`][p03-rec]; [PCSX2][s42-proc]; [`R1-23`][f23]).
  A free-running render thread can leak host timing into the game,
  and Dolphin's study records glitches that one project member called unfixable in a proposal
  that was closed unmerged ([Dolphin][s53-threads]).
- **Modern and operating-system-centred systems** make a high-level operating system the central part
  (inference in [`R1-04`][p04]),
  which [ADR 0006][adr6] closes wherever it sits, and add keys, shader translation and caches,
  coherence between CPU and GPU writes in shared memory, and native execution where the instruction sets match
  ([`R1-04`][p04-coh]; [`R1-14`][f14-hard]).
- **Arcade boards** add breadth, a machine description validated before a run, set formats, protection chips,
  I/O boards, and cabinet links ([MAME][s54-parts]; [`R1-25`][f25-hard]).
- **Phone and television hosts** add the rule that iOS and tvOS forbid recompilation, so Azahar added an interpreter,
  and Provenance's PS2 core ships in the store build though it cannot run there without one
  ([Azahar][s36-cpu]; [Provenance][s66-jit]).

### Verification, firmware, per-game data, and tools

These four areas have no shared design in any study, but the studies show the same habits across classes.

**Verification.**
Six of the seven home-console studies replay recorded GPU input without the game or the processor
(all but Flycast, which replays controller input into about 900 games).
The oracle is the emulator's own earlier output in DuckStation and PCSX2
(inference in both studies),
and in Dolphin and PPSSPP's frame tests; only PPSSPP is recorded running console-recorded results in CI,
and the PCSX-Redux study cannot say what its CI's guest tests check
([DuckStation][s40-tests]; [PCSX2][s42-tests]; [Dolphin][s53-tests]; [PPSSPP][s44-tests]; [PCSX-Redux][s41-tests]).
Among the handhelds, mGBA runs 272 frame-comparison tests with expected failures pinned,
SameBoy's CI checks six screenshot hashes, SkyEmu, melonDS, and Panda3DS run no emulation test in CI,
and no automated test is visible in DeSmuME's prose
([mGBA][s32-tests]; [SameBoy][s30-sum]; [SkyEmu][s33-tests]; [melonDS][s34-poor]; [Panda3DS][s37-poor];
[DeSmuME][s35-tools]).
Of bsnes, Snes9x, MAME, ares, Mesen, and RetroArch, only Mesen is recorded running emulation tests in CI
(Snes9x's and MAME's CI are known only from prose and badge names),
and bsnes has no test suite ([Mesen][s61-tests]; [bsnes][s50-tests]; [Snes9x][s51-tests]; [MAME][s54-tests]).
Suites with a hardware oracle exist for the Game Boy, GBA, NES, SNES, N64, PS1, PS2, PSP, and PS3
(the last walled),
and for the GameCube and Wii, run on a Wii
(one suite walled, one closed with results usable; [`R1-17`][f17-tests]);
none was found for the Switch, Wii U, Vita, PS4, or PS5
(counted from the test sections of [`R1-10`][f10] to [`R1-21`][f21]).
Single-step vectors generated by one emulator measure agreement with
that emulator, not with hardware ([`R1-01`][p01-rec]), and the open emulators check each other in a ring
(inference in [ares][s60-tests]): ares and Mesen generate such sets ([Mesen][s61-tests]).

**Firmware.**
Boot handling ranges from a post-boot start with no firmware ([`R1-01`][p01-rec]), through a user's dump,
to a shipped replacement, which [ADR 0006][adr6] closes wherever it sits ([`R1-15`][f15-fw]; [`R1-18`][f18-fw]).
As the generation rises the surveys' default moves from the user's dump toward high-level emulation
(inference from the Recommendation sections of [`R1-22`][f22] to [`R1-27`][f27] and [`R1-01`][p01] to [`R1-04`][p04]),
and every one of the twelve Nintendo and Sony surveys feeds [`R2-12`][ph2] (counted from their Implications sections).
A high-level replacement sets a ceiling: PPSSPP's cannot be finished by the project's own account,
and about half of the games reported for Play are playable ([PPSSPP][s44-poor]; [Play][s43-poor]).
Firmware also leaves holes in CI: Mesen skips its GBA tests, and the PS2 BIOS kept a test runner out of PCSX2's CI
([Mesen][s61-poor]; [PCSX2][s42-tests]).

**Per-game data.**
PCSX2's database holds 12,916 entries, 4,849 of them with a fix; PPSSPP keeps 1,482 exceptions;
Dolphin ships 1,887 files; Play ships 47 entries though it disclaims custom settings
([PCSX2][s42-db]; [PPSSPP][s44-sum]; [Dolphin][s53-parts]; [`R1-19`][f19-play]).
Such data persists in projects that lead on speed and is refused by those that lead on accuracy
(inference from [`R1-14`][f14], [`R1-16`][f16], [`R1-17`][f17], and [`R1-19`][f19]);
five home-console studies recommend that any such list be counted debt with a reason for each entry
(DuckStation, PCSX2, Play, PPSSPP, and Flycast).

**Debugging and tools.**
Reads without side effects are offered by Mesen, MAME, and ares, and Mesen's hooks cost one pointer test when idle
([Mesen][s61-well]; [MAME][s54-dbg]; [ares][s60-tests]).
PCSX-Redux can debug the processor only under its interpreter,
because its recompilers cannot be stopped at an arbitrary address and, by inference in that note,
keep the program counter only at block boundaries ([PCSX-Redux][s41-poor]).
SkyEmu's interpreter compares each instruction's registers against a trace log ([SkyEmu][s33-cpu]).
Achievements are offered by SkyEmu, Delta, Provenance
(for RetroArch cores only),
and gopher64, and in Delta and Provenance the hardcore mode turns states and cheats off
([SkyEmu][s33-goals]; [Delta][s65-states]; [Provenance][s66-play]; [gopher64][s67-gopher]).

### Where the core and frontend boundary falls

The studies agree on the middle of the line and differ at its edges.
Six handheld studies recommend keeping threads, pacing, and host input and output out of the core
(inference from the Implications sections of SameBoy, mGBA, SkyEmu, melonDS, Azahar, and Panda3DS).
The frontend supplies the window and graphics context, the audio device, input, file access, and settings storage;
the core owns machine state, timing, and save states
(inference from [PCSX2][s42-parts], [Dolphin][s53], [Play][s43-threads], and [PPSSPP][s44]).
libretro's documentation draws the same line: the frontend supplies everything specific to the host,
the core supplies the program, and a core may not sleep or use timers ([libretro][s63-api]).

The edges move from project to project:

- **Call unit.** bsnes, Mesen, libretro, Panda3DS, and rustboyadvance-ng return after one frame;
  jgenesis has no frame call and steps in small units
  ([bsnes][s50-parts]; [Panda3DS][s37-cf]; [rustboyadvance-ng][s67-rbang]; [jgenesis][s62-contract]).
  Mesen needed three side entrances for finer control, and libretro cannot report frames of varying length,
  so both studies recommend a call that runs until a given time beside the frame call
  ([Mesen][s61-impl]; [RetroArch][s63-impl]).
  TetaNES offers frame and instruction steps and a call that runs for a given number of seconds,
  and can stop between instructions and resume ([`R2-10`][r210-call]; [`R2-07`][r207-core]).
- **Rewind and run-ahead.**
  Rewind sits in the frontend in bsnes, RetroArch, BizHawk, and jgenesis, in a shared native layer in Mesen,
  and in the application in TetaNES, whose run-ahead is in the core's facade
  (inference from [bsnes][s50-parts], [Mesen][s61-parts], and [TetaNES][s67-teta]).
- **Host concerns in the core.**
  SameBoy keeps wall-clock pacing, sleeping, and file access in the core, SkyEmu's cores print and open files,
  and TetaNES's core owns file access ([SameBoy][s30-sum]; [SkyEmu][s33-drive]; [TetaNES][s67-teta]).
  File access can be avoided in both: SameBoy offers a buffer form beside each path form,
  and TetaNES's core does no file access of its own with no save directory set ([`R2-10`][r210-files]).
- **Frontends reaching inside.**
  Panda3DS's frontends set button states on the emulated operating system's input service
  and cast the renderer to its OpenGL type, and MartyPC's frontend reaches concrete devices
  ([Panda3DS][s37-cf]; [MartyPC][s67-marty]).
- **Shape of the contract.**
  It is a record of 88 operations in mGBA, about thirty operations in Mesen, 25 entry points in libretro,
  a tree of nodes with eleven callbacks in ares, generic parameters bound at compile time in jgenesis,
  and about thirty render actions of at most 64 bytes as the whole graphics boundary in Lazuli
  ([mGBA][s32-boundary]; [Mesen][s61-parts]; [libretro][s63-api]; [ares][s60-parts]; [jgenesis][s62-contract];
  [Dolphin][s53-lazuli]).
  The ares tree finds nodes by name at run time, so a misspelt name fails only when it runs (inference in that note).
- **Nested systems.**
  The boundary has to let one system host another: SameBoy offers a narrower boundary for SNES hosts,
  and the N64 survey needs a core that lets the processor wait for the display processor and read frames back
  ([SameBoy][s30-boundary]; [`R1-10`][f10-impl]; [`R1-16`][f16-impl]).

## Options and trade-offs

The studied projects divide an emulator for many systems in five ways.

### One framework with shared components and per-system cores

- **What:** a shared layer of state, debugger, and contract, and in ares a scheduler too,
  with each system a core built on it.
- **Costs:** the shared layer names every system or excludes the ones its model cannot carry;
  ares's Nintendo 64 left the shared scheduler, and Mesen's new systems edit shared files
  ([ares][s60-poor]; [Mesen][s61-poor]).
- **Gains:** a fix to a shared chip improves several systems, and new systems inherit the shared features:
  three families came to Mesen in one release, after more than two years of work ([ares][s60-well]; [Mesen][s61-well]).
- **Used by:** ares, Mesen (without a shared scheduler), and mGBA for two systems.

### A component library with independent cores

- **What:** processors and chips as separate units over a bus interface, with each system keeping its own loop and time.
- **Costs:** no shared model of time, so each new system starts its timing again ([jgenesis][s62-poor]).
- **Gains:** a processor is reused with no knowledge of the system ([jgenesis][s62-well]; [SkyEmu][s33-cpu]).
- **Used by:** jgenesis, SkyEmu for its ARM interpreter, and Play for its recompiler library ([Play][s43-rec]).

### Independent cores behind one frontend contract

- **What:** cores that each own their machine,
  behind one contract through which a host gives every core the same states, rewind, movies, tools, and netplay.
- **Costs:** the host relies on what each core declares and cannot check it,
  so states break and desyncs follow when a core falls short ([RetroArch][s63-poor]; [BizHawk][s64-poor]).
- **Gains:** one feature written once reaches every core
  (mechanism inference in that note); BizHawk enforces determinism from the host ([BizHawk][s64-well]).
- **Used by:** RetroArch through libretro, and BizHawk for its own cores.

### A host that bundles other projects' cores

- **What:** an application that wraps upstream emulators and adds a library, skins, sync, and store builds.
- **Costs:** accuracy is delegated, states follow upstream formats that strand users after an update, and Delta,
  Provenance, and BizHawk record unresolved licence conflicts
  (inference in the Delta and Provenance studies; conceded by BizHawk's licence file)
  ([Delta][s65-poor]; [Delta][s65-lic]; [Provenance][s66-lic]; [BizHawk][s64-lic]).
- **Gains:** per-core metadata drives the interface and licence inventory,
  and shared packages let three apps share one fix ([Provenance][s66-well]).
- **Used by:** Delta, Provenance, and BizHawk and RetroArch for their ported cores.

### A device-model framework

- **What:** every chip, bus, and board a device in a tree that a machine description assembles and validates.
- **Costs:** the scheduler favours boards of many processors over simple hardware,
  save states are opt-in per driver and unsupported for a large number of them,
  and the documentation is thin on the parts a map needs ([MAME][s54-time]; [MAME][s54-poor]; [MAME][s54-prose]).
- **Gains:** a device can exist many times in one machine, and breadth across more than a thousand boards
  ([MAME][s54-parts]; [`R1-25`][f25-hard]).
- **Used by:** MAME.

### Recommendation

The evidence favours the second option inside the third: a component library of processors, chips, the resampler,
and media readers, with independent cores behind one contract that Rustalgia owns and writes down
before its second core, and states, rewind, run-ahead, movies, and netplay built once above that contract.
A shared framework fixed a timing model that later systems did not fit in ares
and makes new systems edit shared files in Mesen, bundling other projects' cores carries unresolved licence conflicts,
and a device model answers a breadth that only arcade boards need (inference from the options above).
A time base in one unit and a versioned state format are still designed once for all systems,
as the home-console studies recommend (counted under Implications); the owner decides.

## Implications for Rustalgia

- **Each area has one study item, except eight.**
  Areas 1 to 15 go to [`R2-01`][ph2] to [`R2-15`][ph2] in order.
  Area 16 (coprocessors and nested systems) falls between [`R2-01`][ph2], [`R2-10`][ph2], and [`R2-12`][ph2]; 17
  (per-game data)
  and 18 (models and output) have no item, though [`R2-12`][ph2] and [`R2-15`][ph2] touch the first
  ([PPSSPP][s44-impl]; [Play][s43-impl]);
  19 (enhancements) belongs to [`R1-92`][synth]; 20 (host threads) touches [`R2-03`][ph2] and [`R4-01`][n401]; 21
  (untrusted input)
  is met by [`R4-10`][n410] and the fuzzing spike [`R5-11`][ph5], and in part by [`R2-08`][ph2] for state files
  ([DuckStation][s40-impl]; [Flycast][s52-impl]);
  22 (keys and services) goes to [`R6-01`][ph6]; 23
  (the application layer) spreads over [`R3-03`][ph3], [`R3-10`][ph3], and [`R4-13`][n413].
  This feeds a decision on whether [phase 2][ph2] gains items for areas 16 to 18 or folds them into existing ones.
- **Designed once for all systems, before the first:** the core contract and its call unit
  (area 10),
  the time base (3), the state format and its version policy (8), instance ownership with no process-wide state,
  and the place of rewind, run-ahead, and netplay above the core (8 and 9).
  The studies show each is costly to retrofit: ares left its shared scheduler for the Nintendo 64,
  Mesen added three side entrances to its frame call,
  melonDS gained per-instance objects only in 1.0rc and keeps some process-wide state
  (timing partly inference in that note),
  Azahar's clean-up is unfinished after seven years, and most recorded state formats are exact-match or unversioned
  (inference, counted under State versioning above)
  ([ares][s60-poor]; [Mesen][s61-poor]; [melonDS][s34-poor]; [Azahar][s36-poor]).
  This feeds [`R2-10`][ph2], [`R2-08`][ph2], and [`R4-01`][n401], and an ADR on the core boundary.
- **What the home-console studies ask of the time base and the state format.**
  Six of the seven recommend one master clock or scheduler
  (DuckStation, PCSX2, Play, PPSSPP, Flycast, Dolphin),
  and three want events saved by a stable name
  (DuckStation, PPSSPP, Dolphin);
  per-core granularity is the practice of ares and Mesen ([ares][s60-time]; [Mesen][s61-time]).
  All seven recommend a versioned state format; four also ask for a stated policy
  (DuckStation, PCSX-Redux, Flycast, Dolphin),
  and three ask for it from the first format (DuckStation, Play, Dolphin)
  (counted from their Implications sections: [DuckStation][s40-impl], [PCSX-Redux][s41-impl], [PCSX2][s42-impl],
  [Play][s43-impl], [PPSSPP][s44-impl], [Flycast][s52-impl], [Dolphin][s53-impl]).
  This feeds [`R2-03`][ph2] and [`R2-08`][ph2].
- **Designed once, used per system:** the processor and chip interface over a bus
  (1 and 2), the resampler and mixer (6), and the verification harness (15).
  The recommended division in [Options](#recommendation) depends on these interfaces, so [`R2-01`][ph2], [`R2-02`][ph2],
  and [`R2-15`][ph2] decide them for every class at once.
- **Can wait for a system:** the timing granularity of each core, renderers
  (4 and 5),
  mappers and coprocessors (16), the firmware path (12), and any per-game data (17),
  all of which every multi-system study keeps per system.
  These feed the per-system work after [`R6-01`][ph6].
- **Nested systems shape the contract early.**
  The Super Game Boy and Transfer Pak need one core to host another,
  so [`R2-10`][ph2] has to allow it even if those systems come late ([`R1-10`][f10-impl]; [`R1-16`][f16-impl]).
- **Hosts that bar recompilation set the processor area's floor.**
  All seven home-console studies recommend an interpreter as reference and fallback behind one engine contract,
  and Play's lack of one blocks hosts that forbid generated code ([Play][s43-poor]; [Azahar][s36-cpu]).
  This feeds [`R2-01`][ph2], [`R3-01`][ph3], and [`R4-08`][n408].

## Open questions

None.
Every question this map raised is either answered by the notes or is the subject of a later item named above.

## Sources

Every source is a note of this repository, read on 2026-12-01 at commit `0149d3e` of `main`, except R1-67,
read the same day from pull request #128 at commit `1d94d86`.

- Emulator studies: [SameBoy][s30], [Gambatte][s31], [mGBA][s32], [SkyEmu][s33], [melonDS][s34], [DeSmuME][s35],
  [Azahar][s36], [Panda3DS][s37], [DuckStation][s40], [PCSX-Redux][s41], [PCSX2][s42], [Play][s43], [PPSSPP][s44],
  [bsnes][s50], [Snes9x][s51], [Flycast][s52], [Dolphin][s53], [MAME][s54], [ares][s60], [Mesen][s61], [jgenesis][s62],
  [RetroArch and libretro][s63], [BizHawk][s64], [Delta][s65], [Provenance][s66],
  [single-system emulators in Rust][s67].
- Family surveys: [Game Boy][f10], [Game Boy Advance][f11], [DS][f12], [3DS][f13], [Switch][f14], [NES and SNES][f15],
  [Nintendo 64][f16], [GameCube, Wii, and Wii U][f17], [PlayStation 1][f18], [PlayStation 2][f19], [PSP and Vita][f20],
  [PlayStation 3, 4, and 5][f21], [Sega 8-bit and 16-bit][f22], [Saturn and Dreamcast][f23], [Xbox][f24], [arcade][f25],
  [other consoles][f26], [home computers][f27].
- Hardware primers: [8-bit and 16-bit][p01], [32-bit and 64-bit][p02], [sixth generation][p03], [modern][p04].
- Project documents: [ADR 0006][adr6]; the [research roadmap][ph2].
- Phase 2 studies, read on 2026-12-04 for the corrections of that day: [sync and latency][r207-core],
  [core and frontend][r210-call].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[synth]: ../../../roadmap/research.md#landscape-synthesis
[s30]: ../../emulators/nintendo/R1-30-sameboy.md#architecture
[s30-sum]: ../../emulators/nintendo/R1-30-sameboy.md#summary
[s30-boundary]: ../../emulators/nintendo/R1-30-sameboy.md#the-boundary-between-core-and-host
[s31]: ../../emulators/nintendo/R1-31-gambatte.md#architecture
[s32]: ../../emulators/nintendo/R1-32-mgba.md#architecture
[s32-parts]: ../../emulators/nintendo/R1-32-mgba.md#parts
[s32-boundary]: ../../emulators/nintendo/R1-32-mgba.md#the-boundary-between-core-and-frontend
[s32-time]: ../../emulators/nintendo/R1-32-mgba.md#time
[s32-mem]: ../../emulators/nintendo/R1-32-mgba.md#memory-and-cartridge-hardware
[s32-tests]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[s33]: ../../emulators/nintendo/R1-33-skyemu.md#architecture
[s33-goals]: ../../emulators/nintendo/R1-33-skyemu.md#project-and-goals
[s33-drive]: ../../emulators/nintendo/R1-33-skyemu.md#how-a-frontend-drives-a-core
[s33-time]: ../../emulators/nintendo/R1-33-skyemu.md#time-and-synchronisation
[s33-cpu]: ../../emulators/nintendo/R1-33-skyemu.md#processor-execution
[s33-tests]: ../../emulators/nintendo/R1-33-skyemu.md#tests-and-published-results
[s34]: ../../emulators/nintendo/R1-34-melonds.md#architecture
[s34-parts]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[s34-time]: ../../emulators/nintendo/R1-34-melonds.md#time-and-synchronisation
[s34-cpu]: ../../emulators/nintendo/R1-34-melonds.md#processor-execution-and-its-cost-model
[s34-wifi]: ../../emulators/nintendo/R1-34-melonds.md#wireless-and-debugging
[s34-poor]: ../../emulators/nintendo/R1-34-melonds.md#what-works-poorly
[s35]: ../../emulators/nintendo/R1-35-desmume.md#architecture
[s35-tools]: ../../emulators/nintendo/R1-35-desmume.md#tools
[s36]: ../../emulators/nintendo/R1-36-azahar.md#architecture
[s36-cpu]: ../../emulators/nintendo/R1-36-azahar.md#processor
[s36-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[s37]: ../../emulators/nintendo/R1-37-panda3ds.md#architecture
[s37-cf]: ../../emulators/nintendo/R1-37-panda3ds.md#core-and-frontends
[s37-poor]: ../../emulators/nintendo/R1-37-panda3ds.md#what-works-poorly
[s40]: ../../emulators/sony/R1-40-duckstation.md#architecture
[s40-tests]: ../../emulators/sony/R1-40-duckstation.md#tests-and-published-results
[s40-poor]: ../../emulators/sony/R1-40-duckstation.md#what-works-poorly
[s40-impl]: ../../emulators/sony/R1-40-duckstation.md#implications-for-rustalgia
[s41]: ../../emulators/sony/R1-41-pcsx-redux.md#architecture
[s41-tests]: ../../emulators/sony/R1-41-pcsx-redux.md#tests-and-published-results
[s41-poor]: ../../emulators/sony/R1-41-pcsx-redux.md#what-works-poorly
[s41-impl]: ../../emulators/sony/R1-41-pcsx-redux.md#implications-for-rustalgia
[s42]: ../../emulators/sony/R1-42-pcsx2.md#architecture
[s42-parts]: ../../emulators/sony/R1-42-pcsx2.md#parts-and-the-boundary
[s42-proc]: ../../emulators/sony/R1-42-pcsx2.md#processor-execution
[s42-video]: ../../emulators/sony/R1-42-pcsx2.md#video
[s42-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[s42-db]: ../../emulators/sony/R1-42-pcsx2.md#the-game-database
[s42-impl]: ../../emulators/sony/R1-42-pcsx2.md#implications-for-rustalgia
[s43]: ../../emulators/sony/R1-43-play.md#architecture
[s43-threads]: ../../emulators/sony/R1-43-play.md#threads-and-control
[s43-rec]: ../../emulators/sony/R1-43-play.md#the-recompiler-library
[s43-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[s43-impl]: ../../emulators/sony/R1-43-play.md#implications-for-rustalgia
[s44]: ../../emulators/sony/R1-44-ppsspp.md#architecture
[s44-sum]: ../../emulators/sony/R1-44-ppsspp.md#summary
[s44-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[s44-poor]: ../../emulators/sony/R1-44-ppsspp.md#what-works-poorly
[s44-impl]: ../../emulators/sony/R1-44-ppsspp.md#implications-for-rustalgia
[s50]: ../../emulators/nintendo/R1-50-bsnes.md#architecture
[s50-parts]: ../../emulators/nintendo/R1-50-bsnes.md#parts-and-the-boundary
[s50-proc]: ../../emulators/nintendo/R1-50-bsnes.md#processor-execution
[s50-cop]: ../../emulators/nintendo/R1-50-bsnes.md#coprocessors-hle-and-built-in-firmware
[s50-state]: ../../emulators/nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[s50-games]: ../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules
[s50-tests]: ../../emulators/nintendo/R1-50-bsnes.md#tests-and-published-results
[s51]: ../../emulators/nintendo/R1-51-snes9x.md#architecture
[s51-cop]: ../../emulators/nintendo/R1-51-snes9x.md#coprocessors-and-firmware
[s51-state]: ../../emulators/nintendo/R1-51-snes9x.md#how-state-is-saved
[s51-tests]: ../../emulators/nintendo/R1-51-snes9x.md#tests-and-published-results
[s51-poor]: ../../emulators/nintendo/R1-51-snes9x.md#what-works-poorly
[s52]: ../../emulators/sega/R1-52-flycast.md#architecture
[s52-video]: ../../emulators/sega/R1-52-flycast.md#how-video-is-produced
[s52-impl]: ../../emulators/sega/R1-52-flycast.md#implications-for-rustalgia
[s53]: ../../emulators/nintendo/R1-53-dolphin.md#architecture
[s53-parts]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[s53-threads]: ../../emulators/nintendo/R1-53-dolphin.md#threads-and-determinism
[s53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[s53-lazuli]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[s53-impl]: ../../emulators/nintendo/R1-53-dolphin.md#implications-for-rustalgia
[s54]: ../../emulators/multi-system/R1-54-mame.md#architecture
[s54-prose]: ../../emulators/multi-system/R1-54-mame.md#what-the-prose-can-and-cannot-show
[s54-parts]: ../../emulators/multi-system/R1-54-mame.md#parts-and-the-device-model
[s54-time]: ../../emulators/multi-system/R1-54-mame.md#how-time-advances
[s54-state]: ../../emulators/multi-system/R1-54-mame.md#how-state-is-saved-rewound-and-replayed
[s54-dbg]: ../../emulators/multi-system/R1-54-mame.md#debugger-scripting-and-tools
[s54-tests]: ../../emulators/multi-system/R1-54-mame.md#tests-and-published-results
[s54-poor]: ../../emulators/multi-system/R1-54-mame.md#what-works-poorly
[s60]: ../../emulators/multi-system/R1-60-ares.md#architecture
[s60-parts]: ../../emulators/multi-system/R1-60-ares.md#parts-and-the-boundary
[s60-time]: ../../emulators/multi-system/R1-60-ares.md#time-and-synchronisation
[s60-state]: ../../emulators/multi-system/R1-60-ares.md#save-states-rewind-and-run-ahead
[s60-media]: ../../emulators/multi-system/R1-60-ares.md#games-firmware-and-storage
[s60-tests]: ../../emulators/multi-system/R1-60-ares.md#tests-and-published-results
[s60-well]: ../../emulators/multi-system/R1-60-ares.md#what-works-well
[s60-poor]: ../../emulators/multi-system/R1-60-ares.md#what-works-poorly
[s61]: ../../emulators/multi-system/R1-61-mesen.md#architecture
[s61-parts]: ../../emulators/multi-system/R1-61-mesen.md#parts-and-the-console-contract
[s61-threads]: ../../emulators/multi-system/R1-61-mesen.md#threads
[s61-time]: ../../emulators/multi-system/R1-61-mesen.md#time-and-synchronisation
[s61-cop]: ../../emulators/multi-system/R1-61-mesen.md#coprocessors-and-firmware
[s61-video]: ../../emulators/multi-system/R1-61-mesen.md#video
[s61-audio]: ../../emulators/multi-system/R1-61-mesen.md#audio
[s61-state]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[s61-tests]: ../../emulators/multi-system/R1-61-mesen.md#tests-and-published-results
[s61-well]: ../../emulators/multi-system/R1-61-mesen.md#what-works-well
[s61-poor]: ../../emulators/multi-system/R1-61-mesen.md#what-works-poorly
[s61-impl]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[s62]: ../../emulators/multi-system/R1-62-jgenesis.md#architecture
[s62-parts]: ../../emulators/multi-system/R1-62-jgenesis.md#parts-and-ownership
[s62-contract]: ../../emulators/multi-system/R1-62-jgenesis.md#the-contract-between-a-core-and-a-frontend
[s62-time]: ../../emulators/multi-system/R1-62-jgenesis.md#time
[s62-state]: ../../emulators/multi-system/R1-62-jgenesis.md#state-rewind-and-saves
[s62-well]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-well
[s62-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[s63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#architecture
[s63-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-model-and-entry-points
[s63-fe]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-save-states-rewind-run-ahead-and-replay
[s63-well]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-well
[s63-poor]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly
[s63-impl]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#implications-for-rustalgia
[s64]: ../../emulators/multi-system/R1-64-bizhawk.md#architecture
[s64-rewind]: ../../emulators/multi-system/R1-64-bizhawk.md#rewind-and-tastudio
[s64-lic]: ../../emulators/multi-system/R1-64-bizhawk.md#licence-and-provenance
[s64-well]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-well
[s64-poor]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-poorly
[s65]: ../../emulators/multi-system/R1-65-delta.md#architecture
[s65-parts]: ../../emulators/multi-system/R1-65-delta.md#parts-and-the-core-boundary
[s65-states]: ../../emulators/multi-system/R1-65-delta.md#save-states
[s65-lic]: ../../emulators/multi-system/R1-65-delta.md#licence-position
[s65-well]: ../../emulators/multi-system/R1-65-delta.md#what-works-well
[s65-poor]: ../../emulators/multi-system/R1-65-delta.md#what-works-poorly
[s66]: ../../emulators/multi-system/R1-66-provenance.md#architecture
[s66-parts]: ../../emulators/multi-system/R1-66-provenance.md#parts-and-shared-packages
[s66-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[s66-play]: ../../emulators/multi-system/R1-66-provenance.md#skins-controllers-and-play-with-others
[s66-lic]: ../../emulators/multi-system/R1-66-provenance.md#licence-position
[s66-well]: ../../emulators/multi-system/R1-66-provenance.md#what-works-well
[s66-poor]: ../../emulators/multi-system/R1-66-provenance.md#what-works-poorly
[s67]: ../../emulators/multi-system/R1-67-rust-emulators.md#architecture
[s67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[s67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[s67-rbang]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[s67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[s67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[s67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[f10]: ../systems/nintendo/R1-10-game-boy-family.md
[f10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[f10-impl]: ../systems/nintendo/R1-10-game-boy-family.md#implications-for-rustalgia
[f11]: ../systems/nintendo/R1-11-game-boy-advance-family.md
[f12]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[f12-tech]: ../systems/nintendo/R1-12-nintendo-ds-family.md#techniques-across-the-family
[f12-rec]: ../systems/nintendo/R1-12-nintendo-ds-family.md#recommendation
[f13]: ../systems/nintendo/R1-13-nintendo-3ds-family.md
[f13-ref]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#what-makes-the-family-hard
[f13-low]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#low-level-emulators
[f13-rec]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[f14]: ../systems/nintendo/R1-14-nintendo-switch-family.md
[f14-hard]: ../systems/nintendo/R1-14-nintendo-switch-family.md#how-hard-the-family-is-to-emulate
[f14-code]: ../systems/nintendo/R1-14-nintendo-switch-family.md#where-guest-code-runs
[f14-rec]: ../systems/nintendo/R1-14-nintendo-switch-family.md#recommendation
[f15]: ../systems/nintendo/R1-15-nes-and-snes-family.md
[f15-fw]: ../systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[f16]: ../systems/nintendo/R1-16-nintendo-64-family.md
[f16-impl]: ../systems/nintendo/R1-16-nintendo-64-family.md#implications-for-rustalgia
[f17]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md
[f17-tests]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#tests-oracles-and-published-results
[f17-rec]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#recommendation
[f18]: ../systems/sony/R1-18-playstation-1-family.md
[f18-acc]: ../systems/sony/R1-18-playstation-1-family.md#emulators-that-put-accuracy-first
[f18-fw]: ../systems/sony/R1-18-playstation-1-family.md#how-firmware-is-handled
[f18-hard]: ../systems/sony/R1-18-playstation-1-family.md#how-hard-the-family-is-to-emulate
[f19]: ../systems/sony/R1-19-playstation-2-family.md
[f19-play]: ../systems/sony/R1-19-playstation-2-family.md#play
[f20]: ../systems/sony/R1-20-psp-and-vita-family.md
[f20-hard]: ../systems/sony/R1-20-psp-and-vita-family.md#how-hard-the-family-is-to-emulate
[f20-rec]: ../systems/sony/R1-20-psp-and-vita-family.md#recommendation
[f21]: ../systems/sony/R1-21-playstation-3-4-5-family.md
[f21-rec]: ../systems/sony/R1-21-playstation-3-4-5-family.md#recommendation
[f22]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md
[f22-hard]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[f22-impl]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#implications-for-rustalgia
[f23]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[f24]: ../systems/microsoft/R1-24-xbox-family.md
[f24-rec]: ../systems/microsoft/R1-24-xbox-family.md#recommendation
[f25]: ../systems/other/R1-25-arcade-family.md
[f25-hard]: ../systems/other/R1-25-arcade-family.md#how-hard-the-family-is-to-emulate
[f26]: ../systems/other/R1-26-other-consoles-family.md
[f27]: ../systems/other/R1-27-home-computers-family.md
[f27-hard]: ../systems/other/R1-27-home-computers-family.md#how-hard-the-family-is-to-emulate
[p01]: ../systems/overview/R1-01-primer-8-and-16-bit.md
[p01-mem]: ../systems/overview/R1-01-primer-8-and-16-bit.md#memory-buses-and-cartridges
[p01-open]: ../systems/overview/R1-01-primer-8-and-16-bit.md#open-bus-and-hardware-faults
[p01-audio]: ../systems/overview/R1-01-primer-8-and-16-bit.md#what-audio-asks-of-an-emulator
[p01-rec]: ../systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[p02]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[p03]: ../systems/overview/R1-03-primer-sixth-generation.md
[p03-gpu]: ../systems/overview/R1-03-primer-sixth-generation.md#what-host-gpu-emulation-needs-across-the-era
[p03-rec]: ../systems/overview/R1-03-primer-sixth-generation.md#recommendation
[p04]: ../systems/overview/R1-04-primer-modern.md#summary
[p04-online]: ../systems/overview/R1-04-primer-modern.md#online-services-1
[p04-coh]: ../systems/overview/R1-04-primer-modern.md#coherence-between-cpu-and-gpu-memory
[r207-core]: ../techniques/R2-07-sync-and-latency.md#what-pacing-asks-of-the-core
[r210-call]: ../techniques/R2-10-core-and-frontend.md#the-call-unit
[r210-files]: ../techniques/R2-10-core-and-frontend.md#files-firmware-and-settings
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
[n410]: ../rust-stack/R4-10-testing.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
