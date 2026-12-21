---
title: bsnes
subject: bsnes
roadmap_item: R1-50
status: approved
date: 2026-11-30
---

# bsnes

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [Parts and the boundary](#parts-and-the-boundary)
  - [Time and synchronisation](#time-and-synchronisation)
  - [Processor execution](#processor-execution)
  - [Coprocessors, HLE, and built-in firmware](#coprocessors-hle-and-built-in-firmware)
  - [Video](#video)
  - [Audio and frame pacing](#audio-and-frame-pacing)
  - [Save states, rewind, run-ahead, and movies](#save-states-rewind-run-ahead-and-movies)
  - [Games, options, and per-game rules](#games-options-and-per-game-rules)
  - [Tests and published results](#tests-and-published-results)
  - [Project history and governance](#project-history-and-governance)
  - [Corrections and additions to the family survey](#corrections-and-additions-to-the-family-survey)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

bsnes is the Super Nintendo (SNES; Super Famicom in Japan) emulator from which higan and ares descend
([family survey][s-snes]).
Its README says it "focuses on performance, features, and ease of use"
([README][b-readme], lines 6 to 8),
and its author, Near, wrote in the press that the family emulates every part of the console
but the picture processors to the clock cycle ([Ars Technica, 2021][ars2021]).
This note asks how the code reaches that, what the method costs, and what Rustalgia should take from it.

The answer is one cooperative thread for each chip that runs concurrently,
and one integer counter between each such chip and the CPU.
A chip is straight-line code that asks for time to pass in the middle of an instruction or a scanline,
and its position is kept on its own native stack.
Two chips are brought into step only when one can observe the other, and at a few forced points.
The accuracy is optional, though: as shipped, the renderer, the audio unit,
and the coprocessor timing all run on fast paths,
and 14 rules keyed on a game's title override the settings
for single games, 8 of them back to the accurate paths (counted).

Three points matter most to Rustalgia.

First, the clock model travels and the native stacks do not.
Because a chip's progress lives on a stack, a save state that outlives the run cannot be taken at an arbitrary instant.
The emulator has three ways of making one, two of which advance emulated time, plus overrides for single games,
and its tracker still holds an open report of a state that freezes the game on load.

Second, nothing in the repository tests the emulation.
The only dated scores found are a user's reports in the tracker against an outside suite: 48 of 64,
and then 124 of 147 on a later version of that suite (secondary).

Third, the answers to the two questions the survey left
for this study make parts of an open repository closed to Rustalgia.
Five folders hold high-level emulation (HLE) of coprocessors, and the sound processor's 64-byte boot ROM,
the Super Game Boy boot ROMs, and one coprocessor's data are built in.
The maintainer says the boot ROM images were included on the assumption that they were too small for copyright.

## Scope

- Examined: [bsnes][b-readme] at commit `d217a2c6a465959876c142076a526dac3c9329f4`, committed on 2026-11-25.
  Three areas of evidence were gathered on 2026-11-28 and one, on video, audio, and state, on 2026-11-30;
  Sources gives the date for each group.
- Sources: bsnes's source code, build files, CI workflow, in-tree documents, issues, pull requests,
  and repository metadata; a press article by its author; Near's own articles in a mirror, used as leads;
  the prose of ares and of one fork, for lineage; and one published table of test results.
  Files were read in the ranges cited, so a claim cited to a file rests on the lines named.
  Nothing was built or run, and only published results are used.
- Licence and tier: the [family survey][s-snes] and the [register][register] record them, and bsnes is open tier,
  so its code was read.
  Nothing is copied or ported, and every description here was written after reading the implementation.
  No code file of higan or ares was opened; ares has its own study, [R1-60][r1-60].
- Not examined, because the register closes them, and described here only from prose and from names in a file listing:
  the folders `bsnes/sfc/coprocessor/dsp1`, `dsp2`, `dsp4`, `st0010`, and `cx4`;
  `bsnes/sfc/coprocessor/hitachidsp/data-rom.cpp`; `bsnes/sfc/coprocessor/icd/boot-roms.cpp`;
  `bsnes/target-bsnes/resource/system/ipl.rom`, `bsnes/target-bsnes/resource/resource.cpp`,
  and `bsnes/target-libretro/resources.hpp`; the folder `bsnes/Database`; and the folder `bsnes/gb`,
  a bundled copy of SameBoy, which [R1-30][r1-30] studies.
  They hold coprocessor HLE, coprocessor data, boot ROM images, game and cheat data, and a second emulator.
  Also unopened: `bsnes.org`, which the register closes because it is not shown to be the project's site
  and its menu offers games; `bsnes.dev`, the project's former site, and `byuu.org` and `byuu.net`,
  the author's sites that the [manifest guide][b-manifest] links, none of which is in the register;
  the GitLab home of the bsnes-jg fork and the tracker of the MiSTer FPGA core, which are walled;
  and the test programs and other files attached to issues.
  None of these is a link, because a reader of this note must not open them.
  Issue 373 of bsnes is named without a link for the same reason:
  its page attaches what the file's name gives as a modified game image, which was not opened.
  [Issue 194][i-194] links the closed boot ROM files; those links were not followed.
- Skipped inside open files, under the hazard rule of [ADR 0006][adr6] (research log):
  - [`hacks.cpp`][p-hacks]: lines 12 to 56, the per-game list, were read for kinds and counts only,
    and no title or value is recorded; lines 72 to 85,
    a routine that patches the image of the Satellaview system software for one title,
    were not read past their heading comments, and only its existence is recorded.
    The [libretro target][l-program] has a routine of the same kind from line 633, seen by name only.
  - The [manifest guide][b-manifest], lines 33 to 54: an example entry copied from the closed game database,
    with a game's hash; nothing is recorded.
  - [`super-famicom.cpp`][b-heur]: only the index of sections was read;
    lines 323 to 425 (title handling) and 579 to 609 (identification of coprocessor firmware) were left unread.
  - [`game-rom.cpp`][p-game-rom], lines 14 to 93: the lookup of coprocessor firmware files by name,
    and the recognition of appended coprocessor ROMs by image size; only the kind of lookup is noted, and no size.
  - [`load.cpp`][b-cart-load]: only lines 361 to 616 were read, for which chips fall back to HLE;
    ROM sizes there are not recorded.
  - [`platform.cpp`][p-platform], lines 13 to 21:
    the routing that serves the sound processor's boot ROM from a built-in resource;
    only the fact that it is built in is used.
  - [`interface.cpp`][b-sfc-iface], lines 43 to 48: a colour ramp for the colour-emulation option; values not recorded.
  - [`SPC_DSP.cpp`][b-spcdsp], from line 21: only the licence header of this third-party audio core was read.
  - Seen and not recorded: [`smp.cpp`][b-smp], lines 44 to 45, and [`icd.cpp`][b-icd], lines 84 to 94,
    refer to the built-in boot ROM images and hold no bytes;
    a third party's comment in [issue 194][i-194] says in one sentence what the boot ROM does.
  - Two queries of the commit list were filtered by a closed path, to date the arrival of two boot ROM files.
    They returned commit titles only, and the result is not used here.
- How claims were checked: four evidence gatherers each read one area and confirmed each quotation against raw text.
  This note was written from their reports alone.
  Four independent verifiers who saw only the note then re-checked it,
  and a fix pass fetched each disputed source again and applied their findings.
  A claim with no marker rests on the file or page named beside it, read on the date Sources gives;
  markers follow the [research guide][guide].
  Near's articles in the mirror are leads, and a developer's comment is that person's statement, not project policy.

## Architecture

### Parts and the boundary

The repository's own guide lists the folders: an interface layer, image filters, a bundled SameBoy, heuristics,
the 7-Zip SDK, processor cores, the Super Famicom core, the desktop frontend, and a libretro target
([source guide][b-src-readme]).
Four libraries of the author's own sit at the root: a template library, a user-interface library,
a hardware layer for video, audio, and input, and a cooperative threading library
(saved listing; [`LICENSE.txt`][b-license], lines 20 to 40).

```mermaid
flowchart TD
    DESK["Desktop frontend: pacing, rewind, run-ahead, states, movies, patches"]
    LIBR["libretro target"]
    IFACE["Interface layer: two abstract interfaces, audio streams"]
    subgraph CORE["Super Famicom core: one console in a process"]
        CPU["CPU thread: 65816 core, bus, DMA, counters"]
        SMP["SMP thread: SPC700 core, with the audio DSP run inside it"]
        PPU["PPU thread: dot-based or scanline-based renderer"]
        COP["Coprocessor threads: SA-1, SuperFX, DSP processors, clocks, Super Game Boy bridge"]
    end
    GB["Bundled SameBoy, closed here"]
    DESK --> IFACE
    LIBR --> IFACE
    IFACE --> CORE
    CPU --- SMP
    CPU --- PPU
    CPU --- COP
    COP --> GB
```

The interface layer is a holdover from higan, in which many cores sat behind one interface: "bsnes only has one,
but the interface is still a good abstraction, so it's still here." (source guide, entry "emulator").
The processor cores are kept apart from the console for the same reason, and the 65816 core serves two chips,
the console's CPU and the SA-1 ([`wdc65816.hpp`][b-65816], lines 1 to 3).

Two abstract interfaces form the boundary.
Through the first the frontend calls the core: load, save, unload, ports and devices, power, reset, run,
serialise and unserialise, cheats, configuration by text key, and flags for frame skip and run-ahead
([`interface.hpp`][b-iface], lines 53 to 107).
Through the second the core calls the frontend: resolve a path, open a named file, load a game, deliver a video frame,
deliver an audio frame, and poll one input ([`platform.hpp`][b-platform], lines 16 to 24).

The core therefore owns no files: every ROM, save, and system file is asked of the frontend by name (inference).
The sound processor's boot ROM is asked for in the same way, and the core fails to load without it
([`smp.cpp`][b-smp], lines 32 to 38).

One call to run returns after one video frame.
Pacing, rewind, run-ahead, and automatic saving therefore live in the desktop frontend,
which drives the core from its toolkit's main loop ([`program.cpp`][p-program], lines 73 to 127).
The core is a set of global objects, one for each chip, so a process holds one console
(observed in each file read, as in [`system.cpp`][b-system], lines 5 to 8; the limit is an inference).

### Time and synchronisation

**Threads.**
Each chip that runs concurrently is a cooperative thread with its own native stack.
A thread's record holds its handle, a frequency, and a signed 64-bit clock ([`sfc.hpp`][b-sfc], lines 76 to 124).
A stack is 4 KiB times the size of a pointer, 32 KiB on a 64-bit host (calculated from line 78).

The threads are the CPU, the sound processor (SMP), one of the two PPUs, and one for each active coprocessor,
of twelve kinds ([`system.cpp`][b-system], lines 227 to 238).
The audio DSP is not a thread: the SMP runs it inline, after each of its own steps, until it has caught up
([`smp/timing.cpp`][b-smp-timing], lines 35 to 41; [`smp.cpp`][b-smp], lines 15 to 17).
Chips that act only when the CPU reads or writes them, the HLE chips among them, are not in the list
(inference from lines 197 to 238).

**The clock model.**
Every thread but the CPU's keeps one counter, which is its time relative to the CPU.
When the CPU advances, it subtracts its clocks times the other chip's frequency from that chip's counter;
when the other chip advances, it adds its own clocks times the CPU's frequency.
A negative counter means the chip is behind the CPU.
Scaling each side by the other's frequency compares two unrelated clock rates in integers, with no division
([`cpu/timing.cpp`][b-cpu-timing], lines 22 to 25 and 45 to 50; `smp/timing.cpp`, lines 35 to 37).
The PPU, which shares the master clock, is counted in unscaled clocks (line 46; [`ppu.cpp`][b-ppu], lines 46 to 59).
There is no central event queue, and no counter between two chips other than against the CPU,
so the CPU is the hub (inference).

**When threads switch.**
A switch is a direct jump from one chip's thread to another's, with no return through a dispatcher
(`sfc.hpp`, lines 51 to 54).

| From | To | Trigger | Source |
|---|---|---|---|
| CPU | SMP | the CPU touches the four sound ports and the SMP is behind | [`cpu/io.cpp`][b-cpu-io], lines 5 to 8 |
| CPU | PPU | the CPU touches PPU registers and the PPU is behind | `ppu/io.cpp`, three sites (observed) |
| CPU | coprocessor | after every bus step, unless coprocessor "Fast mode" is on | `cpu/timing.cpp`, lines 79 to 82 |
| CPU | all | the start of every scanline, forced | `cpu/timing.cpp`, lines 96 to 101 |
| SMP | CPU | the SMP touches its ports and is ahead | `smp/io.cpp`, lines 34 to 46 (observed) |
| SMP | CPU | the SMP's lead passes a fixed bound, forced | `smp/timing.cpp`, lines 39 to 40 |
| dot-based PPU | CPU | after every 2 master clocks, if not behind | [`ppu.cpp`][b-ppu], lines 42 to 59 |
| coprocessor | CPU | after each of its steps, if not behind | [`sa1.cpp`][b-sa1], lines 88 to 90 |

A chip that shares little with the CPU therefore runs far ahead or behind and is caught up only when the two touch.
Near's article says that with this catch-up bsnes "only has to synchronize the CPU
and APU a few thousand times a second, instead of millions of times a second"
([Near, "Cooperative Threading"][near-thread]; lead).
The forced switches keep a chip that never talks from being starved, by the comments at both sites.

**Leaving the core.**
In normal running the core returns to the frontend only at a frame event,
raised from the CPU's thread at the first line of vertical blank, after the PPU has been caught up.
A comment gives the reason: a game that polls input in its vertical-blank interrupt would otherwise race a PPU
that is not caught up (`cpu/timing.cpp`, lines 132 to 139).

**Cost, as stated.**
The threading library's notes give the cost of one switch against a plain function call:
about 6 times on amd64 and 10 on Windows, 15 through Windows fibers, 30 through the C library's non-local jumps,
and about 300 through the POSIX context interface ([`targets.md`][co-targets], lines 8 to 68).
Processor-specific back ends are listed for x86, amd64, PowerPC, PowerPC64, 32-bit ARM, and AArch64
([libco README][co-readme]); the notes give no figure for the two ARM ones.

Near's article names the gain, that a chip's position lives on its stack and no chip needs a hand-written state machine,
and the limit: two chips that share their whole address space switch at every step,
and threading then costs as much as a state machine or more (lead; no measurement is given).
Host threads are used in one place only, the fast renderer; the emulated chips run on one host core (inference).

### Processor execution

Every processor is interpreted; no recompiler was found (the processor folders in the listing hold none).

**The CPU.**
The 65816 core's instruction routines call three bus primitives that the owning chip supplies, read, write, and idle,
one call for each bus cycle ([`wdc65816.hpp`][b-65816], lines 9 to 18).
The console's CPU turns each bus cycle into 6, 8, or 12 master clocks, by address region and the fast-ROM setting.
A read spends all but the last 4 clocks, performs the access, and then spends 4; a write spends the whole cycle first
([`cpu/memory.cpp`][b-cpu-mem], lines 1 to 82).
The bus decodes the 24-bit space through two tables of 16 Mi entries,
a one-byte number for one of 255 handler pairs and a 32-bit offset for each address, 80 MiB in all
([`memory/memory.cpp`][b-bus], lines 23, 24, and 37; calculated),
the design that [R2-02](../../topics/techniques/R2-02-memory.md#how-the-studied-emulators-decode-addresses) reads in
ares.

Inside a step the CPU advances its horizontal and vertical counters 2 clocks at a time
and polls the two interrupt lines on alternate ticks ([`cpu/timing.cpp`][b-cpu-timing], lines 11 to 16 and 52 to 77).

**The dot-based PPU.**
In a visible line the dot-based PPU steps 2 master clocks at a time: sprite evaluation every 8 clocks,
background fetches every 4, and a pixel every 4 clocks ([`ppu/main.cpp`][b-ppu-main], lines 29 to 70 and 186 to 195).
A comment says that folding those routines into one would cost about 25 % of the whole emulator's speed,
through the L1 cache (lines 72 to 74).

**Coprocessors.**
The SA-1 runs the 65816 core in its own thread, at the CPU's frequency times an overclock setting, 100 % by default,
and 2 master clocks a step.
It switches to the CPU after each step if it is not behind
([`sa1.cpp`][b-sa1], lines 25 to 42, 88 to 118, and 132 to 136; [`configuration.hpp`][b-config-h], lines 59 to 61).
With coprocessor "Fast mode" on, which is the default
(`configuration.hpp`, lines 55 to 58),
the CPU does not switch to coprocessors after every bus step (`cpu/timing.cpp`, lines 30 to 33 and 79 to 82).
It still does so at scanline starts (lines 96 to 101) and, in the one wrapper searched for it,
when it reads or writes the SA-1's registers ([`sa1/io.cpp`][b-sa1-io], lines 2 and 104).

**The Super Game Boy.**
SameBoy is driven as a library inside one coprocessor thread.
Each pass asks it to run and converts the clocks it reports, and SameBoy calls back for each pixel,
line and frame resets, joypad writes, and audio samples ([`icd.cpp`][b-icd], lines 11 to 76).
[R1-30][r1-30] describes SameBoy itself.

### Coprocessors, HLE, and built-in firmware

This section answers the two questions the [survey][s-open] left for this study.

**Which folders hold coprocessor HLE.**
Five folders under `bsnes/sfc/coprocessor`, named `dsp1`, `dsp2`, `dsp4`, `st0010`, and `cx4`
(folder names in the saved listing; none was opened).
Three open files confirm the reading of the names.
The coprocessor index includes those five beside the low-level wrappers
([`coprocessor.cpp`][b-coproc], lines 22 to 26),
the state routine lists the same five as components of their own
([`serialization.cpp`][b-serial], lines 76 to 80),
and the loader falls back to them ([`load.cpp`][b-cart-load], lines 404 to 616, read for the decision only).
No HLE folder exists by name for the DSP-3, the ST011, or the ST018.

| Chip | Low-level emulation | HLE in bsnes | Without the user's files |
|---|---|---|---|
| DSP-1 and 1B, DSP-2, DSP-4 | NEC processor core | yes | HLE |
| ST010 | NEC processor core | yes | HLE |
| DSP-3, ST011 | NEC processor core | none | an error for the missing file; no HLE |
| ST018 | ARM processor core | none | an error for the missing file; no HLE |
| Cx4 | Hitachi processor core | yes | low-level, with built-in data |

For the chips with no HLE the loader asks for the file as a required one, and the frontend shows an error for it
(`load.cpp`, lines 379 to 393, 531 to 534, and 599 to 602; [`platform.cpp`][p-platform], lines 90 to 92).
What the game does after that was not traced.

The settings text states the order: "When unchecked, HLE will only be used when LLE firmware is missing.", and,
of the "Prefer HLE" option, "When checked, less accurate HLE emulation will always be used when available."
([`enhancements.cpp`][s-enh], lines 121 to 123).
So low-level emulation (LLE) is the default, HLE is the fallback, and the project itself calls its HLE less accurate.

LLE takes the chip's ROM images from the user,
either appended to the game file or as files in a firmware folder beside the program
([`game-rom.cpp`][p-game-rom], lines 14 to 93; kind of lookup only).
The release packaging creates that folder empty, so the project ships no such file ([workflow][b-ci], lines 96 to 99).

The Cx4 is the exception.
Its program is part of the game's ROM,
and for its data the loader uses the user's file if there is one and otherwise a copy built into the program
(`load.cpp`, lines 444 to 456).
That copy is the closed file `bsnes/sfc/coprocessor/hitachidsp/data-rom.cpp` (name in the listing; not opened).

**Whether bsnes carries the sound unit's boot ROM.** It does.
The desktop program serves it to the core from a built-in resource
([`platform.cpp`][p-platform], lines 13 to 21),
and the listing shows the image as `bsnes/target-bsnes/resource/system/ipl.rom`,
with generated files that embed it in both targets (names only; none was opened).
The maintainer wrote on 2021-07-09 that bsnes "has always included a binary of the 64-byte SNES initial-program loader
ROM", "assuming (without the advice of a lawyer, so far as I can tell) that it was too small to be copyrighted"
([issue 194][i-194]).
By that statement it is a copy of the original and not a replacement; the file was not opened to confirm it.

The same comment says the 256-byte Super Game Boy boot ROMs were built in later on the same reasoning;
the file is `bsnes/sfc/coprocessor/icd/boot-roms.cpp` (name only).
The issue asks to make them optional and has been open since 2021, with the maintainer's reply:
"I'm inclined to leave things the way they are until somebody provides firm evidence one way or the other."

**The legal risk, as a finding.**
The project's position rests on an argument from size that its own maintainer does not vouch for,
and a GPL notice on the repository does not license images that the project did not write (inference).
[`LICENSE.txt`][b-license] says nothing about the boot ROM images, the game database, the cheat database, or the shaders
(observed: it holds two notices only).
For Rustalgia these files are firmware, closed under [ADR 0006][adr6], and never to be read or shipped.

### Video

bsnes carries two PPU implementations, and the scanline-based one is the default
([`configuration.hpp`][b-config-h], lines 37 to 49).
The dot-based one lands a register write at the dot where it happens, as "Processor execution" describes.

The fast renderer does no work for single dots.
On each visible line it advances to one configurable point in the line,
takes a snapshot of the register set and the palette for that line, and goes to the end of the line
([`ppu-fast/ppu.cpp`][b-fast], lines 81 to 100; [`line.cpp`][b-fast-line], lines 28 to 38).
The snapshots are rendered together at the end of the visible frame,
in parallel through OpenMP when eight or more lines are queued (`line.cpp`, lines 4 to 26).
That works because each line owns a copy of its inputs, and it is the README's "Multi-threaded PPU graphics renderer".

What the fast renderer cannot show is any change to PPU state inside a scanline (inference from the design).
The comments on the per-game list name the kinds: mid-scanline effects, a fault in its colour mathematics,
a pseudo-high-resolution use, a sprite change in mid-frame, and remnants after a transition
([`hacks.cpp`][p-hacks], lines 12 to 26; kinds only).
[Issue 79][i-79], open since 2020-10-22, asks for the colour blending to be fixed so that two entries can go.
Only the fast renderer carries HD Mode 7 and an option, off by default, that raises both per-line sprite bounds to 128,
which changes the overflow flags a game can read
([R2-04](../../topics/techniques/R2-04-video-2d.md#enhancements-and-the-hardware-path); inference there).

### Audio and frame pacing

The audio DSP is a third-party core, blargg's snes_spc 0.9.0, under LGPL-2.1-or-later by its header,
behind a small wrapper ([`SPC_DSP.cpp`][b-spcdsp], lines 1 to 17; [`dsp.cpp`][b-dsp], lines 1 to 29).
The wrapper runs it one step at a time in the accurate mode, or 32 steps a call in "Fast mode", the default
(`dsp.cpp`, lines 10 to 17; [`configuration.hpp`][b-config-h], lines 50 to 54).

The DSP emits at about 32 kHz, the interface layer resamples each stream to the frontend's rate and mixes them
(`dsp.cpp`, line 51; `bsnes/emulator/audio`, two files; observed),
and the audio layer passes the frame to one of eleven drivers ([audio layer][r-audio], lines 117 to 186).

**Dynamic rate control.**
For every output frame the audio layer reads how full the driver's buffer is, from 0 to 1,
and sets the input rate of a second resampler to the nominal rate scaled between 0.5 % below and 0.5 % above,
so that the buffer is steered towards half full (audio layer, lines 121 to 139).
It needs a driver that reports its fill level
(lines 76 to 80);
by the settings tooltip that means OSS, XAudio2, or waveOut, with a 60 Hz display for NTSC games and 50 Hz
for PAL ([R2-07](../../topics/techniques/R2-07-sync-and-latency.md#bridging-a-display-that-runs-at-another-rate)).
The drivers page offers two presets, "Adaptive Sync" and "Dynamic Rate Control"
([R2-07](../../topics/techniques/R2-07-sync-and-latency.md#what-holds-the-loop-in-the-studied-emulators)).
Host and console clocks never match, so with a fixed ratio either video or audio has to stutter
([Near, "Dynamic Rate Control"][near-drc]; lead).

**Pacing.**
The frontend sets the core's output rate to the driver's rate plus a user-set skew in hertz,
and multiplies it by the speed setting when audio alone paces the emulator ([`audio.cpp`][p-audio], lines 50 to 63).
Blocking on the audio device is then the pacing mechanism (inference).
[Issue 26][i-26], open since 2020-06-03,
reports the frame rate held below 60 with one user's USB headset when audio synchronisation is on,
on every audio driver tried.

### Save states, rewind, run-ahead, and movies

**The problem.**
A thread's progress is in its native stack, which is not portable,
so a state can only be written when every thread stands at a known point
([Near, "Cooperative Serialization"][near-serial]; lead, confirmed by the files below).
Each thread's outer loop passes such a save point once an iteration: once an instruction for the processors,
once a scanline for the PPUs ([`cpu.cpp`][b-cpu], lines 27 to 32; [`ppu.cpp`][b-ppu], lines 61 to 66).

**Three methods.**

| Method | Used for | How | Property |
|---|---|---|---|
| Fast synchronised | disk states | run to the CPU's save point, then each other thread alone to its own | time moves |
| Strict synchronised | disk states | each thread in turn to its save point; restarts if one had to yield | time moves |
| Unsynchronised | rewind, run-ahead | the fields and a raw copy of every thread's stack | exact; one run only |

Sources: [`system.cpp`][b-system], lines 25 to 107; [`serialization.cpp`][b-serial], lines 1 to 24 and 52 to 100.
The strict method brings the sound processor to its save point twice, before and after the CPU.
That a stack copy holds for one run of the process only is an inference; Near's article says the same,
since the stack cannot be put back at the same address in a later run (lead).

A setting selects between the two synchronised methods.
The core overrides it to strict for two titles that, by its comment, "periodically deadlock" under the fast method,
and for the Super Game Boy (`system.cpp`, lines 26 to 31).
The Super Game Boy was added in 2025, after states were "sometimes corrupted" ([pull request 358][pr-358]).
Loading such a state first powers the system on, which recreates every thread at its entry, and then reads the data
(`serialization.cpp`, lines 45 to 46).

Exact coprocessor timing is also switched off while a state is made.
The [pull request, 330][pr-330], merged in September 2024, gives the reason:
"the accurate coprocessor synching interferes with the save-state creation,
leading to the game crashing or (worse) the emulator freezing"; it says the cause was not understood,
and that the fix came from the bsnes-jg fork.

The unsynchronised method is offered only
when the threading library keeps a thread's whole context inside the stack buffer it was given;
otherwise bsnes silently uses a synchronised method
(`serialization.cpp`, lines 1 to 6 and 90 to 97; [`usage.md`][co-usage], lines 129 to 139).

**The format.**
A core state has a header of a signature, the total size, a version string, a 512-byte description, and two flags,
synchronised and fast renderer.
Every component follows in a fixed order, with coprocessors only if the cartridge has them
(`serialization.cpp`, lines 8 to 20 and 52 to 100).
Loading fails unless the signature, the size, the version string, and the fast-renderer flag all match (lines 40 to 43).
So there is no migration between versions, and a state made with one renderer cannot be loaded with the other.
The format's version, 115.1, is separate from the program's, 115, and changes only with the layout
([`emulator.hpp`][b-emu], lines 31 to 38).

**Run-ahead and rewind.**
With run-ahead of N frames, each host frame costs N + 1 emulated frames, of which only the last is shown,
and one in-memory state, taken after the first and restored at the end ([`program.cpp`][p-program], lines 106 to 119).
During hidden frames the fast renderer skips drawing and the audio wrapper drops its samples
(`ppu-fast/ppu.cpp`, line 84; [`dsp.cpp`][b-dsp], lines 19 to 28).
The setting runs from 0 to 4 frames (`enhancements.cpp`, lines 5 to 18).

For rewind the program keeps a ring of in-memory states, taken every 10 to 60 frames, up to 10 to 320 of them,
whole and uncompressed ([`rewind.cpp`][p-rewind], lines 1 to 42; the two ranges are in [`settings/emulator.cpp`][s-emu],
lines 93 to 131).

**Movies.**
A movie file holds a four-character signature, an optional starting state,
and then one 16-bit value for every input the core polls
([`movies.cpp`][p-movies], lines 25 to 64 and 84 to 113; [`platform.cpp`][p-platform], lines 260 to 276).
It has no header for the game, the settings, or the version.
[Issue 46][i-46], open since 2020-07-16,
reports that loading a state while recording keeps the earlier inputs and desynchronises playback.

### Games, options, and per-game rules

**Describing a game.**
A game's board, memories, and coprocessors come from a manifest, whose sources are, in order, the bundled database,
a manifest file beside the ROM, and heuristic analysis of the ROM file ([manifest guide][b-manifest], lines 13 to 22).
The ROM is hashed with SHA-256 after soft patching and after any copier header is removed,
and a database match replaces any manifest and marks the game verified ([`game.cpp`][p-game], lines 84 to 141).

**Options.**
The shipped settings file and the core's defaults agree
([`settings.bml`][b-settings], lines 62 to 88; [`configuration.hpp`][b-config-h], lines 30 to 64).

| Option, by its label | Default | What it trades |
|---|---|---|
| PPU "Fast mode" | on | the scanline-based renderer for the dot-based one |
| DSP "Fast mode" | on | the audio unit in blocks of 32 steps, not one at a time |
| Coprocessors "Fast mode" | on | delayed synchronisation of coprocessors |
| "Prefer HLE" | off | HLE even when the chip's ROM files are present |
| "Fast math", "No VRAM blocking", "Echo shadow RAM" | off | faults of older emulators, copied on request |

Sources: [`enhancements.cpp`][s-enh], lines 28 to 133; [`compatibility.cpp`][s-compat], lines 5 to 57.

The shipped default is the fast path on all three axes.
A user who wants the accuracy that Near described has to turn three options off,
so the press statement describes what bsnes can do, not how it runs as shipped (inference).
The faults of older emulators are opt-in and labelled.
Of one, the panel says: "Not only is this extremely inaccurate to real hardware,
it also hurts the speed of the fast PPU." (`compatibility.cpp`, line 42).

**Per-game rules.**
When a game loads, the desktop program compares the title in its internal header, and for some rules its region,
with a built-in list, and overrides the user's settings before power-on ([`hacks.cpp`][p-hacks], lines 1 to 70).
The counts below were made from the file; no title or value is recorded.

| Kind of rule | Rules | Title strings |
|---|---|---|
| Force the dot-based renderer | 5 | 6 |
| Force the accurate audio mode | 3 | 3 |
| Move the point in the line where the fast renderer takes its snapshot | 4 | 6 |
| Make power-on memory constant, only when "Hotfixes" is on | 2 | 2 |

No rule turns a fast mode on: eight select an accurate path, four move a timing point of the fast renderer,
and the two under "Hotfixes" make power-on memory constant (observed).
The settings text calls the default for that memory "the most accurate representation of a real SNES"
and offers the constant setting for compatibility
([`compatibility.cpp`][s-compat], lines 6 to 14), so those two trade fidelity for a game that works.
The rules match a title string, not a checksum, and the libretro target repeats the list
([`program.cpp`][l-program], lines 225 to 274; observed).

Per-game conditions also sit inside the core, keyed on the same title field: two for the save method,
one adjustment of the audio clock, one memory initialisation, and one preset of the audio DSP's registers,
the last three under "Hotfixes" ([`system.cpp`][b-system], lines 27 to 29 and 141 to 146; [`cpu.cpp`][b-cpu],
lines 97 to 104; [`dsp.cpp`][b-dsp], lines 67 to 73).

Near called the snapshot positions "unsatisfying per-game hacks",
and wrote of the guessed PPU timings that after any change nobody can feasibly retest the library of about 3,500 games
for regressions ([Ars Technica, 2021][ars2021]).
That this is why the list stays is an inference.

### Tests and published results

**What the project claims.**
The README does not use the word "accuracy", and makes no claim of a compatibility percentage
([README][b-readme], read whole).
The strongest statements are Near's, in the press.
Barring unusual peripherals, Near wrote, "every officially licensed SNES title is fully playable,
and no game is known to have any glaring issues" ([Ars Technica, 2021][ars2021]).
On accuracy: "Today, we enjoy cycle-level accuracy for nearly every component of the SNES.
The sole exception is the PPUs".

The cause Near gave for the exception is that the PPUs' internal order of operations and latching is guessed;
the dot-based renderer differs from hardware by one to four pixels in places (same article).
No list of games backs the claim: the repository holds none
(searched: the listing for names with "compat" or "test", the README, the documents, and the release notes).

**How the project tests.** The repository holds no test suite.
The saved listing of 2,185 paths was searched for "test" and for the names of CI services, outside `bsnes/gb`;
the only hits are the one workflow and four example files of the threading library, three programs and a header.
The workflow compiles on Ubuntu, Windows, macOS, and FreeBSD, uploads the binaries, and republishes the nightly release;
no step runs the emulator ([workflow][b-ci], lines 1 to 158; observed).

Near's method was test programs run on a console,
which align to the PPU's counters and then step by a chosen number of clock cycles ([Ars Technica, 2021][ars2021]).
The article does not say where those programs are kept, and none is in the repository.

Today test programs arrive from outside, as attachments to issues; none was downloaded.
A contributor declined a per-game rule that would make a maker's test program pass under the fast renderer,
because the program is then knowingly run on the less accurate path ([issue 180][i-180], 2021-05-13).
The test passes on the dot-based renderer (issue body).

**Published results.**

| Suite | Result | Source |
|---|---|---|
| TASVideos SNES table, 59 tests | higan v094: 59; no row for bsnes | [TASVideos][tas-snes], last edited 2014-10-27 |
| Frame timing test, 64 tests | "48 out of 64 in accuracy mode" | a user, [issue 406][i-406], 2026-10-22 |
| A later version, 147 tests | "Newest bsnes dev build passes 124/147" | the same user, [issue 409][i-409], 2026-11-25 |

The TASVideos table is twelve years old, and 50 of its 59 tests run only from the maker's or a game's code,
so only its totals are cited, as the [survey][s-tests] does.
The frame timing test comes from a developer of the MiSTer SNES core, with console results in that project's tracker,
which is walled and was not opened, so both scores are a user's reports (secondary).
They are for different versions of the suite and are not comparable.

[Pull request 407][pr-407], merged in November 2026 and in the commit examined,
corrected interrupt timing after the first report; its author says the change follows behaviour documented in MesenCE.
No bsnes score for gilyon's or undisbeliever's suites was found
(searched: 395 issue and pull-request titles, the README, the documents, the release notes,
and the last 100 commit titles).

**The PPU since 2021.**
[Issue 387][i-387], opened on 2026-05-23, reports that transistor-level simulations of both PPU chips now exist;
no maintainer has replied, and none of the last 100 commit titles names that work.
So the exception stands at the commit examined (inference).

### Project history and governance

**History.**
The project began on 2004-10-14 as bsnes, was renamed higan in 2012, and was revived as bsnes on 2019-02-22;
ares forked from higan on 2020-03-25 ([ares, "About"][ares-about]).

The organisation and the repository were created on 2020-03-20, the day v115 was published (GitHub metadata).
Two days later the author's commit made it a group project:
"Convert bsnes into a group project and relicense it to GPLv3 or later." (commit list, 2020-03-22).

**Releases and people.**
Release v115, whose whole note reads "byuu's final release", is the only numbered release.
Everything since is a rolling pre-release, rebuilt on every push to the main branch;
the one read was "bsnes nightly 2026-11-25" ([releases][b-releases]; [workflow][b-ci], lines 55 to 158).
The maintainer wrote in 2023 of wanting stable tags, without expecting to have the time to make them
([issue 270][i-270]).

One person merges ([pull request 407][pr-407]'s metadata; commit list),
and one fix for corrupted Super Game Boy states waited a month for review ([pull request 358][pr-358]).

The project has no website.
A commit message of 2025-07-13 says: "The registration for bsnes.dev has lapsed a long time ago,
the GitHub repo is effectively the website now."
No file read names `bsnes.org`, which supports the register's closure of it.

**Forks.**
The fork bsnes-jg describes itself as a fork of v115, and its list of changes reads as a commentary on bsnes:
"Removal of accuracy-reducing hacks and unnecessary code" ([bsnes-jg README][jg-readme]).
Fixes flow back from it: the state fix of pull request 358 and the interrupt fix of pull request 407.

**Licences.**
The main licence is GPL version 3 or later, and the four own libraries carry the ISC text
([`LICENSE.txt`][b-license], lines 1 to 40).

**The toolkit and the build.**
By the listing the user-interface library has 647 files, the template library 216, and the hardware layer 58,
against 200 for the Super Famicom core and 62 for the processor cores, so it is larger than the emulator (counted).
Its upkeep lags its platforms: Qt 4 support was removed only on 2025-08-30, and GTK 2 on 2025-09-03 (commit messages).

### Corrections and additions to the family survey

- The [survey][s-open]'s question on HLE folders is answered for bsnes under "Coprocessors, HLE, and built-in firmware":
  five folders, and no HLE for the DSP-3, the ST011, or the ST018.
- Its question on the sound unit's boot ROM is answered for bsnes in the same place: a built-in copy,
  by the maintainer's statement, where the [survey][s-firmware] inferred a copy or a replacement.
  The Super Game Boy boot ROMs and the Cx4's data are built in as well, which its firmware table does not show.
- The survey gives the latest nightly as 2026-05-23; the releases list showed one of 2026-11-25.
- The survey's "no current per-emulator SNES result table" stands, with the two tracker reports added.

## What works well

- **Relative integer clocks.**
  One counter for each chip, scaled by the other side's frequency, compares unrelated clock rates with no division
  (read in [`cpu/timing.cpp`][b-cpu-timing] and [`smp/timing.cpp`][b-smp-timing]).
- **Catch-up when chips can observe each other, plus a forced catch-up.**
  The CPU and a chip are brought into step at accesses to shared registers, at every scanline,
  and when a lead passes a bound, which is a small rule
  (read in the files of the table under "Time and synchronisation")
  and cuts switches for loosely coupled chips (inference; [Near's article][near-thread] says the same, a lead).
  Folding the audio DSP into the sound processor's thread removes one unit from scheduling altogether.
- **A narrow two-way boundary with one frame for each call.**
  The core owns no files and returns at vertical blank after the PPU is caught up,
  so two frontends share it and rewind and run-ahead sit outside it
  (read in [`interface.hpp`][b-iface], [`platform.hpp`][b-platform], and [`program.cpp`][p-program]).
- **Run-ahead and rewind from two small core features.**
  An exact in-memory state and a flag that suppresses video and audio on hidden frames are all the core supplies
  (read in `program.cpp`, [`rewind.cpp`][p-rewind], and [`dsp.cpp`][b-dsp]).
- **Dynamic rate control.**
  A second resampler is steered by the driver's fill level, within half a percent
  (read in the [audio layer][r-audio]),
  and the [README][b-readme] credits it, with adaptive sync, for audio and video staying in step (line 35).
- **HLE and the faults of older emulators are labelled and opt-in, and no rule for one game turns a fast mode on.**
  LLE comes first with HLE as a stated fallback, and the faults of older emulators are separate switches.
  Of the 14 rules, eight force an accurate mode, four move a timing point,
  and two hotfixes make power-on memory constant.
  A database match by hash separates verified dumps from guesses
  (read in [`enhancements.cpp`][s-enh], [`compatibility.cpp`][s-compat], [`hacks.cpp`][p-hacks],
  and [`game.cpp`][p-game]).

## What works poorly

- **A save state that outlives the run cannot be taken at an arbitrary instant.**
  Progress lives on native stacks, so the core runs on to save points, which moves time and can put threads out of step.
  It has needed three methods, overrides for two titles and the Super Game Boy,
  and a workaround whose cause its author records as not understood
  (read in [`system.cpp`][b-system] and [`serialization.cpp`][b-serial]; [pull request 330][pr-330]).
  A report of a state that freezes the game on load is open, made against v115 and not a nightly
  (issue 373 of bsnes, of 2025-10-31; no link, as Scope explains).
  In it the bsnes-jg author remarks: "Ah yes, the wonders of coroutines."
- **Exact snapshots depend on the threading back end, and states do not travel.**
  The stack-copy method is valid in one process run
  ([Near, "Cooperative Serialization"][near-serial]; lead)
  and only on back ends that keep the context in the stack buffer;
  elsewhere rewind and run-ahead silently use the method that moves time
  (read in `serialization.cpp` and [`usage.md`][co-usage]).
  A disk state is refused across format versions and across the two renderers, with no migration,
  and a movie that starts from a state inherits that (inference).
  An open [pull request, 400][pr-400], says a short or malformed state file can reach the loader without bounds checks.
- **No automated test covers emulation.**
  CI only builds (read in the [workflow][b-ci]).
  The method was one author's console programs and users' reports, and nothing of it is in the repository.
  A reset defect reported in 2022 was traced in [issue 235][i-235] to v071,
  the release that made the accuracy profile the default; it is fixed in bsnes-jg and ares and still open in bsnes.
  That it went unnoticed for years is an inference from the version numbers.
- **The shipped configuration is not the accurate one.**
  The three fast modes are on by default, the fast renderer cannot show changes inside a scanline,
  and its known faults stay open ([issue 79][i-79]; [issue 180][i-180]).
  Tightly coupled chips switch constantly under the thread model, which is why the fast modes exist (inference).
- **Per-game rules are code, keyed on a title string, in three places.**
  The desktop frontend, the libretro target, and the core each hold some
  (read in [`hacks.cpp`][p-hacks], the [libretro target][l-program], and `system.cpp`).
  A modified game can share or lose a title (inference),
  and Near called the snapshot positions "unsatisfying per-game hacks" ([Ars Technica, 2021][ars2021]).
- **Firmware sits in the tree on an untested theory, and the licence file is silent on it and on the databases.**
  The boot ROM images are built in on an argument from size
  ([issue 194][i-194]); [`LICENSE.txt`][b-license] holds two notices only.
  Three chips have no HLE, and the README does not tell a user which files a game needs (read whole).
- **One person merges, the toolkit is private, and no numbered release has appeared since 2020.**
  The toolkit is larger than the emulator (counted) and dropped Qt 4 and GTK 2 only in 2025
  (commit messages),
  years after those toolkits were retired
  (from memory);
  the parallel renderer's worker threads are reported to spin on every core while idle
  ([issue 254][i-254], open since 2022), and a packager has only v115 or a nightly ([issue 270][i-270]).

## Implications for Rustalgia

These are recommendations; the owner decides, and they feed the [phase 2][phase2] notes.

- **Take the clock model, and write chips as explicit state machines.**
  Recommended for [R2-03][phase2]: integer clocks relative to one hub, catch-up when one chip can observe another,
  and a forced catch-up at a fixed interval.
  Not recommended: native-stack threads.
  They cost bsnes its save-state design, and Rust has no stable stackful coroutines
  (from memory),
  so the approach would need unsafe assembly, and a copied stack would be unsound for Rust values on it (inference).
  [R1-30][r1-30] records the same lazy catch-up built on resumable state machines.
- **Fix the snapshot contract before the scheduling model.**
  The study shows that settling it afterwards costs three methods and rules for single games.
  Recommended for [R2-08][phase2] and [R2-10][phase2]:
  one call that captures the machine at any instant without advancing time, deterministic from the first core;
  a switch for hidden frames that skips rendering and audio output; and rewind and run-ahead in the frontend.
- **Design the state and movie formats for change.**
  Recommended for [R2-08][phase2] and [R2-11][phase2]: a format version apart from the program's,
  a stated migration rule, lengths validated on every read, and a movie header with the game's identity, the settings,
  and the core version.
- **Keep the tests in the repository from the first core.** bsnes shows
  that accuracy without a harness cannot be defended against regressions.
  Recommended for [R2-15][phase2] and [R5-05][phase5]: the accurate path as the reference in tests,
  and a dated result for each suite and version, since scores against different versions do not compare.
  The frame timing test is a candidate acceptance suite for SNES timing;
  it is published in the tracker of the MiSTer SNES core, which is walled,
  and has to be evaluated under [ADR 0006][adr6] first.
- **If a fast path is offered, say which one ships, and keep rules for single games as data.**
  Recommended for [R2-04][phase2]: per-line snapshots of the renderer's inputs, so that lines render in parallel;
  rules keyed on a content hash, held in data, counted, and allowed only to raise accuracy.
- **Ship no firmware, and tell the user what each chip needs.** bsnes's order is the user's chip files first
  and HLE second; the [survey][s-rec] recommends Rustalgia's own HLE as the default with LLE from the user's images
  as an option, and this study gives no reason to change that.
  The DSP-3, the ST011, and the ST018 have no HLE in bsnes, so the ST011 and ST018 stay with LLE,
  as the survey proposes, and the DSP-3 joins them, which the survey left possible.
  For the sound unit's boot ROM the survey's recommendation of a replacement stands, for [R2-12][phase2]:
  bsnes's built-in copy is the practice to avoid, and none of the closed folders may be read.
- **Steer audio from the buffer's fill level.**
  Recommended for [R2-06][phase2] and [R2-07][phase2]: a resampling ratio adjusted within a small cap,
  with the fill level exposed by the audio back end's interface.
- **Avoid the project risks.**
  Recommended: no private toolkit, versioned releases from the start, and more than one person able to merge.

## Open questions

- How does bsnes score on gilyon's and undisbeliever's suites, on each renderer and audio mode?
  No score is published; a run in the test runner of [R5-05][phase5] would answer it.
- What does a switch between cooperative threads cost on ARM64 hosts?
  The library's notes give no figure for them; a measurement in [phase 5][phase5] would answer it.
- Do the transistor-level simulations of the PPU chips close the gap that Near described?
  Nothing read applies them to bsnes; the studies [R1-60][r1-60] and [R1-61][r1-61] and [R2-04][phase2] would answer it.

## Sources

Files of bsnes are pinned to the commit that Scope gives.
The sources under "Video, audio, and state" were read on 2026-11-30, and every other source on 2026-11-28.
The fix pass read each disputed passage again on 2026-11-30.

Repository notes and files:

- [R1-15, "NES and SNES: family survey"][s-snes]; [R1-30, "SameBoy"][r1-30]; [research guide][guide]; [ADR 0006][adr6];
  [research roadmap][phase2]; [source register][register].

bsnes, project documents, structure, and timing:

- [README][b-readme]; [`bsnes/README.md`][b-src-readme]; [`LICENSE.txt`][b-license];
  [`docs/how-to/manifest.md`][b-manifest]; [`.github/workflows/build.yml`][b-ci]; [`extras/settings.bml`][b-settings];
  [`libco/README.md`][co-readme]; [`libco/doc/targets.md`][co-targets]; [`libco/doc/usage.md`][co-usage];
  and the saved file listing of the repository at the commit (names only).
- Under `bsnes/emulator`: [`emulator.hpp`][b-emu]; [`interface.hpp`][b-iface]; [`platform.hpp`][b-platform].
- Under `bsnes/sfc`: [`sfc.hpp`][b-sfc]; [`system/system.cpp`][b-system]; [`system/serialization.cpp`][b-serial];
  [`interface/configuration.hpp`][b-config-h]; [`cpu/cpu.cpp`][b-cpu]; [`cpu/timing.cpp`][b-cpu-timing];
  [`cpu/memory.cpp`][b-cpu-mem]; [`memory/memory.cpp`][b-bus]
  (read 2026-12-04);
  [`cpu/io.cpp`][b-cpu-io]; [`smp/smp.cpp`][b-smp]; [`smp/timing.cpp`][b-smp-timing]; [`ppu/ppu.cpp`][b-ppu];
  [`ppu/main.cpp`][b-ppu-main]; [`coprocessor/coprocessor.cpp`][b-coproc]; [`coprocessor/sa1/sa1.cpp`][b-sa1];
  [`coprocessor/sa1/io.cpp`][b-sa1-io]
  (searched; read 2026-11-30);
  [`coprocessor/icd/icd.cpp`][b-icd]; [`cartridge/load.cpp`][b-cart-load]
  (lines 361 to 616); and `ppu/io.cpp` and `smp/io.cpp`, searched only.
- [`bsnes/processor/wdc65816/wdc65816.hpp`][b-65816].
- Under `bsnes/target-bsnes`: [`program/program.cpp`][p-program]; [`program/hacks.cpp`][p-hacks]
  (lines 1 to 70);
  [`program/platform.cpp`][p-platform]; [`program/game-rom.cpp`][p-game-rom]; [`settings/enhancements.cpp`][s-enh];
  [`settings/compatibility.cpp`][s-compat]; [`settings/emulator.cpp`][s-emu] (read 2026-11-30).
- [`bsnes/target-libretro/program.cpp`][l-program] (searched, not read through).

bsnes, video, audio, and state:

- Under `bsnes/sfc`: [`ppu-fast/ppu.cpp`][b-fast]; [`ppu-fast/line.cpp`][b-fast-line];
  [`interface/interface.cpp`][b-sfc-iface]; [`dsp/dsp.cpp`][b-dsp]; [`dsp/SPC_DSP.cpp`][b-spcdsp]
  (header only); and `bsnes/emulator/audio`, two files.
- Under `bsnes/target-bsnes/program`: [`audio.cpp`][p-audio]; [`rewind.cpp`][p-rewind]; [`movies.cpp`][p-movies];
  [`game.cpp`][p-game].
- [`ruby/audio/audio.cpp`][r-audio]; [`bsnes/heuristics/super-famicom.cpp`][b-heur] (index only).
- Near's articles in the mirror, each a lead: ["Dynamic Rate Control"][near-drc] (2019-10-01);
  ["Cooperative Serialization"][near-serial] (2019-10-17), also read on 2026-11-28.
- Issues [26][i-26], [46][i-46], [79][i-79], and 373 (no link, as Scope explains); pull request [400][pr-400].

bsnes, tracker and metadata (descriptions and comments, through the GitHub API):

- Issues [180][i-180], [194][i-194], [235][i-235], [254][i-254], [270][i-270], [387][i-387], [406][i-406],
  and [409][i-409].
- Pull requests [330][pr-330], [358][pr-358], and [407][pr-407].
- [Releases][b-releases], tags, the commit list with its messages, and the titles of 395 issues and pull requests.

Press, lineage, and results:

- Near, ["How SNES emulators got a few pixels from complete perfection"][ars2021], Ars Technica, page dated 2021-06-28,
  a republication.
- Near, ["Cooperative Threading"][near-thread], in the mirror (2019-10-17); a lead.
- [ares, "About"][ares-about], undated page.
- [bsnes-jg README][jg-readme], in the libretro mirror at commit `d8be08a` (2026-02-21); read again on 2026-11-30.
- [TASVideos, "SNESAccuracy Tests"][tas-snes], last edited 2014-10-27.

[guide]: ../../README.md#claim-status
[register]: ../../../../.claude/hooks/source-register.txt
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r1-30]: R1-30-sameboy.md
[r1-60]: ../multi-system/R1-60-ares.md
[r1-61]: ../multi-system/R1-61-mesen.md
[s-snes]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#snes-and-super-famicom-emulators
[s-firmware]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[s-tests]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[s-rec]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#recommendation
[s-open]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#open-questions
[b-readme]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/README.md
[b-src-readme]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/README.md
[b-license]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/LICENSE.txt
[b-manifest]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/docs/how-to/manifest.md
[b-ci]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/.github/workflows/build.yml
[b-settings]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/extras/settings.bml
[co-readme]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/libco/README.md
[co-targets]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/libco/doc/targets.md
[co-usage]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/libco/doc/usage.md
[b-emu]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/emulator/emulator.hpp
[b-iface]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/emulator/interface.hpp
[b-platform]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/emulator/platform.hpp
[b-sfc]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/sfc.hpp
[b-system]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/system/system.cpp
[b-serial]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/system/serialization.cpp
[b-config-h]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/interface/configuration.hpp
[b-sfc-iface]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/interface/interface.cpp
[b-cpu]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/cpu/cpu.cpp
[b-cpu-timing]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/cpu/timing.cpp
[b-cpu-mem]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/cpu/memory.cpp
[b-bus]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/memory/memory.cpp
[b-cpu-io]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/cpu/io.cpp
[b-smp]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/smp/smp.cpp
[b-smp-timing]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/smp/timing.cpp
[b-dsp]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/dsp/dsp.cpp
[b-spcdsp]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/dsp/SPC_DSP.cpp
[b-ppu]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu/ppu.cpp
[b-ppu-main]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu/main.cpp
[b-fast]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/ppu.cpp
[b-fast-line]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/line.cpp
[b-65816]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/processor/wdc65816/wdc65816.hpp
[b-coproc]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/coprocessor/coprocessor.cpp
[b-sa1]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/coprocessor/sa1/sa1.cpp
[b-sa1-io]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/coprocessor/sa1/io.cpp
[s-emu]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/settings/emulator.cpp
[b-icd]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/coprocessor/icd/icd.cpp
[b-cart-load]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/cartridge/load.cpp
[b-heur]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/heuristics/super-famicom.cpp
[p-program]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/program.cpp
[p-platform]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/platform.cpp
[p-game]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/game.cpp
[p-game-rom]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/game-rom.cpp
[p-hacks]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/hacks.cpp
[p-audio]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/audio.cpp
[p-rewind]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/rewind.cpp
[p-movies]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/movies.cpp
[s-enh]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/settings/enhancements.cpp
[s-compat]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/settings/compatibility.cpp
[l-program]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-libretro/program.cpp
[r-audio]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/ruby/audio/audio.cpp
[b-releases]: https://github.com/bsnes-emu/bsnes/releases
[i-26]: https://github.com/bsnes-emu/bsnes/issues/26
[i-46]: https://github.com/bsnes-emu/bsnes/issues/46
[i-79]: https://github.com/bsnes-emu/bsnes/issues/79
[i-180]: https://github.com/bsnes-emu/bsnes/issues/180
[i-194]: https://github.com/bsnes-emu/bsnes/issues/194
[i-235]: https://github.com/bsnes-emu/bsnes/issues/235
[i-254]: https://github.com/bsnes-emu/bsnes/issues/254
[i-270]: https://github.com/bsnes-emu/bsnes/issues/270
[i-387]: https://github.com/bsnes-emu/bsnes/issues/387
[i-406]: https://github.com/bsnes-emu/bsnes/issues/406
[i-409]: https://github.com/bsnes-emu/bsnes/issues/409
[pr-330]: https://github.com/bsnes-emu/bsnes/pull/330
[pr-358]: https://github.com/bsnes-emu/bsnes/pull/358
[pr-400]: https://github.com/bsnes-emu/bsnes/pull/400
[pr-407]: https://github.com/bsnes-emu/bsnes/pull/407
[ars2021]: https://arstechnica.com/gaming/2021/06/how-snes-emulators-got-a-few-pixels-from-complete-perfection/
[near-thread]: https://archive.ares-emu.net/near.sh/articles/design/cooperative-threading.html
[near-serial]: https://archive.ares-emu.net/near.sh/articles/design/cooperative-serialization.html
[near-drc]: https://archive.ares-emu.net/near.sh/articles/audio/dynamic-rate-control.html
[ares-about]: https://ares-emu.net/about
[jg-readme]: https://github.com/libretro/bsnes-jg/blob/d8be08a6c0def2fd3af37944f0fe2cdf79a326f0/README
[tas-snes]: https://tasvideos.org/EmulatorResources/SNESAccuracyTests
