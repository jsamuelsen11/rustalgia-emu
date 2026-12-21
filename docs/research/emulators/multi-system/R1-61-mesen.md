---
title: Mesen
subject: Mesen
roadmap_item: R1-61
status: approved
date: 2026-12-01
---

# Mesen

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [Parts and the console contract](#parts-and-the-console-contract)
  - [Threads](#threads)
  - [Time and synchronisation](#time-and-synchronisation)
  - [Processors and memory](#processors-and-memory)
  - [Coprocessors and firmware](#coprocessors-and-firmware)
  - [The debugger](#the-debugger)
  - [Video](#video)
  - [Audio](#audio)
  - [Save states, rewind, movies, and netplay](#save-states-rewind-movies-and-netplay)
  - [Tests and published results](#tests-and-published-results)
  - [Project history and practice](#project-history-and-practice)
  - [Legal findings](#legal-findings)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is what Mesen does, why it works, and what Rustalgia should learn from it.
The [family survey](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#nes-and-famicom-emulators) names it among
the respected open NES emulators, and it is known above all for its debugger.

Mesen is one C++ core and one C# frontend for seven system families: the NES, the SNES, the Game Boy line,
the Game Boy Advance, the PC Engine, the Master System line, and the WonderSwan.
It was almost wholly one person's work from 2014 to 2025; the original repository is an archive,
and the live project is the community fork [MesenCE][ce-repo], which this note reads.
It works because every system sits behind one small console contract.
Save states, rewind, run-ahead, movies, netplay, and a debugger with thirteen processor targets exist once,
above that contract.
Inside each core the main processor drives time: every bus access advances a clock and runs the other chips up to it,
with no threads, no coroutines, and no scheduler.

Four points matter most to Rustalgia.
The first is the debugger's design: its hooks are compiled into every build, cost one test when no tool is open,
and are joined by a second, side-effect-free build of nine of the processors
that predicts what an instruction will touch.
The second is the timing model, which reaches cycle accuracy with plain nested calls
and makes every frame boundary a clean save point.
The third is the test method: recorded runs compared by frame hash are cheap and serve every system,
but they compare Mesen with its own past, they see video only,
and the Game Boy Advance core has no check in CI because its tests need a BIOS that CI does not have.
The fourth is the cost of a single author and an unrecorded provenance: no issue tracker, no design documents,
embedded boot ROM images, bundled databases, and third-party libraries with no licence files.
The libraries' licences would have to be settled before the relicensing the maintainers want (inference).

## Scope

- Examined: [MesenCE][ce-repo] at commit `775651628f7c7339f22200746d80114ca6ba0deb` of branch `master`,
  and the archived [Mesen 2][m2-repo] at its last commit, `b9fa69ddc6d0a331fb103fdb5eef6904305703c2`,
  both on 2026-12-01.
  The code was read in MesenCE, the live project and the one the surveys quote;
  the two trees share 2,290 of about 2,360 paths (saved file listings, compared by name).
  Mesen 2 was read for prose and history only.
- Kinds of source: code and its comments; READMEs, the build and contribution guides, release notes, a changelog,
  pull request text, and GitHub metadata; the project site and its 0.9.9 manual; third-party result tables;
  and one forum thread, used only as a lead.
  Published results only: nothing was built or run.
- Licence and tier: GPL-3.0-or-later and open tier,
  as the [survey](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#nes-and-famicom-emulators)
  and the [register](../../../../.claude/hooks/source-register.txt) record.
  The code was read, apart from the paths below; none was copied or ported,
  and every description of Mesen's internals in this note was written after reading the implementation.
- Not examined, because [ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier)
  or the register closes them, in both repositories.
  They are code spans, not links, because a reader bound by ADR 0006 must not open them;
  what they are is described from prose, names, and sizes only.
  - Embedded boot ROM images: `Core/Gameboy/GbBootRom.*`.
  - Bundled data: the folder `UI/Dependencies`, `UI/Utilities/DipSwitchDefinitions.*`,
    `UI/Interop/FirmwareTypeExtensions.*`, and `UI/Utilities/FirmwareHelper.*`.
  - Bundled sound cores: `Utilities/Audio/ymfm` and `Core/Shared/Utilities/emu2413*`.
  - Bundled libraries, not studied: `Lua`, `SevenZip`, `Linux/libevdev`, `Linux/include`, `Sdl/include`,
    `Windows/DirectXTK`, `UI/ThirdParty`, and under `Utilities` the folders or files `HQX`, `xBRZ`, `Scale2x`,
    `KreedSaiEagle`, `NTSC`, `miniz`, `spng`, `kissfft`, `magic_enum`, `safe_ptr`, `sha1`, `md5`, `Audio/blip_buf`,
    `Audio/stb_vorbis`, `Audio/orfanidis_eq`, `Video/ZmbvCodec`, `Video/gif.h`, and the librashader headers.
    Of these, `Audio/blip_buf` is blip_buf 1.1.0 under LGPL-2.1
    or later by its header ([R2-06](../../topics/techniques/R2-06-audio.md#band-limited-step-synthesis)).
  - Also unopened: `Core/NES/BisqwitNtscFilter.*` and `Core/Shared/Video/DrawStringCommand.cpp`
    (font data),
    whose origins are not stated; the "BIOS" sections of the libretro documentation; nightly build downloads;
    the Emulation General Wiki's emulator pages, which the register closes;
    and `nesdev-org/MesenTests` and `nesdev-org/MesenAutoUpdate` beyond a README and one changelog file.
    Both state no licence (API metadata), ADR 0006's test for the closed tier.
- Skipped inside open files of MesenCE, under ADR 0006's rule on firmware and per-game data.
  These files are also written as code spans, since their unread parts may hold what a reader must not open.
  - `Core/SNES/Spc.h`, lines 57 to 122: the embedded boot program of the SNES sound processor,
    located by line lengths and never displayed.
  - `Core/SNES/BaseCartridge.cpp`: lines 257 to 340
    (coprocessor detection from header values, searched by keyword only),
    and line 576 to the end of that function
    (memory mappings chosen for single games; lines 576 to 600 were displayed before this was recognised,
    and nothing from them is recorded).
  - `Core/Gameboy/Gameboy.cpp`: lines 90 to 126 select the boot ROM and fall back to the closed embedded file;
    only lines 99 to 113 were read, and the rest of the file was not.
  - `Core/GBA/GbaConsole.cpp`: only lines 74 to 82, the BIOS load, were read.
  - `Core/Shared/FirmwareHelper.h`, 456 lines: read by outline and in four ranges
    (8 to 38, 128 to 132, 206 to 290, 367 to 404);
    what was shown holds file names and sizes that the user sees, and no bytes or hashes.
  - `Core/SNES/Coprocessors/CX4/Cx4.cpp`, 519 lines: searched by keyword only;
    eight lines that match a pattern of many hexadecimal values were not displayed, in case they are chip data.
    `Core/SNES/Coprocessors/DSP/NecDsp.cpp` and `ST018/St018.cpp` were read only in the lines that load firmware.
  - Not opened at all: `Core/GBA/GbaMemoryManager.cpp`, `Core/WS/WsConsole.cpp`, `Core/SMS/SmsConsole.cpp`,
    `Core/SMS/SmsMemoryManager.cpp`, `Core/PCE/PceConsole.cpp`, and the rest of the `CX4`, `DSP`, `ST018`, `BSX`,
    and `SufamiTurbo` coprocessor folders.
  - [`build.yml`][c-build-yml], lines 226 to 250, is a macOS code-signing step that names repository secrets;
    the file holds no secret value, and only the step's existence is recorded.
- How the claims were checked: four evidence gatherers each read their sources once;
  this writer worked from their reports alone and fetched nothing;
  three independent verifiers who saw only the note checked it;
  and a fix pass fetched each disputed source again and applied their findings.
  A file cited with "(observed)" was read by its comments and structure, not line by line.

## Architecture

### Parts and the console contract

The tree at the commit holds 1,099 files under `Core` and 887 under `UI` (listing, counted).
The UI is about as large as the emulation core, and 302 of its files are the debugger's windows.

```mermaid
flowchart TD
    UI["Frontend: C#, Avalonia, .NET 10<br/>windows, settings, debugger windows"]
    API["Interface layer: flat C functions<br/>over one emulator object"]
    SH["Shared layer: settings, save states, rewind,<br/>movies, netplay, cheats, video and audio pipeline"]
    DBG["Debugger: 13 processor targets,<br/>Lua scripts"]
    CON["Seven console cores"]
    HOST["Host back ends in the native library:<br/>video, audio, input"]
    UI --> API
    API --> SH
    API --> DBG
    SH --> CON
    CON -- hooks --> DBG
    SH --> HOST
```

- **Core.**
  One folder for each system, a shared folder, the debugger, and netplay.
  The NES core alone has 296 files of cartridge mappers (listing).
- **Interface layer.**
  A flat C interface over one global emulator object, split into eight files by concern: emulation, configuration,
  debugger, history, input, netplay, recording, and tests ([`EmuApiWrapper.cpp`][c-api]; listing).
  It also picks the renderer: Direct3D on Windows, OpenGL on Linux, and a software renderer on macOS or on request.
- **Frontend.**
  A C# program on Avalonia (listing: 160 `.axaml` files) and .NET 10 ([`COMPILING.md`][c-compiling]) that owns windows
  and settings.
  Everything that touches emulated state stays in the core (inference from the split of the interface files).
- **Host back ends.**
  Video, audio, and input for each host are compiled into the native library, not the frontend: the build puts the core,
  the bundled libraries, the host folder, and the interface layer into one shared library ([`makefile`][c-makefile]).
  The core can be built without the UI,
  which is what lets the [libretro port][lr-mesence] exist as a fork with one added folder
  (its metadata and root listing; inference).

A console implements about thirty operations ([`IConsole.h`][c-iconsole]).
The table groups them in the note's own arrangement.

| Group | What a console supplies |
|---|---|
| Life cycle | load a game file, answering success, failure, or "not my type"; reset; save battery |
| Running | run one frame, the only way the shared layer advances time |
| Identity and time | console type, region, its processor kinds, master clock value and rate, frame rate and count |
| Input and video | its control manager and its video filter |
| State | serialisation, and an optional check on states from another console type |
| Debugger | address translation both ways and a copy of its state |
| Extras | cheats, DIP switches, game hash, audio-track actions; mostly optional |

The contract has no call to run for a count of cycles or until a time; a frame is the unit.
Three users need something finer and each has its own side entrance: debugger stepping,
the second console of a linked pair, and the Super Game Boy (observed by the gatherers; only the last is cited, below).
A comment admits that on the SNES a long DMA can make one frame call cover more than a frame
([`SnesConsole.cpp`][c-snesconsole]).

In return the shared layer gives every console its services
as members of the one emulator object ([`Emulator.h`][c-emu-h]).
Each console registers its memory regions there by a shared type number, which is how the debugger finds them.
Input recorders and providers register there too, the seam that movies, netplay, and rewind use
(inference from the member list).

The shared layer is not closed over the systems.
On load it offers the file to the seven console classes in a fixed order, first by extension and then by signature,
so the shared file names every console ([`Emulator.cpp`][c-emu], observed).
Two consoles at once, as in the NES core's dual-console arcade mode or two linked Game Boys,
run as a main console that drives a second one.

### Threads

Emulation runs on one host thread, created when a game loads,
which loops over "run one frame" ([`Emulator.cpp`][c-emu]).
A second thread decodes the console's raw frame and a third presents it
([`VideoDecoder.cpp`][c-decoder], [`VideoRenderer.cpp`][c-renderer]).
No emulated chip has a host thread or a cooperative thread, and the listing has no file named for a recompiler, a fibre,
or a coroutine (searched by name: "jit", "recomp", "dynarec", "libco", "fiber", "corout";
the only matches are two precompiled-header files of the bundled 7-Zip library).

Another thread gains exclusive access by raising a counter.
The emulation thread tests it once a frame, releases its lock, and busy-waits until the counter returns to zero.
Outside the debugger, state is therefore read or changed from other threads only between frames (inference).

### Time and synchronisation

The main processor is the driver in every core.
It is an ordinary function that runs one instruction.
Each bus access or idle cycle inside it advances a clock or cycle counter,
in the processor's own file on the NES and through the memory manager in the other cores,
and runs the other components up to it by nested calls (the files in the table).
The frame loop executes instructions until the video unit reports a new frame.
There is no scheduler object and no event queue shared across cores (inference from the seven stepping paths read).

| Core | Unit of advance | Run at each unit | Source |
|---|---|---|---|
| NES | half a CPU cycle | video each half; each cycle: mapper hook, audio, pad writes | [1][c-nescpu], [8][c-nescon] |
| SNES | 2 master clocks | compare with the next line event; interrupt counters; flagged chips | [2][c-snesmem] |
| Game Boy | 2 clocks | timer, DMA every 4 clocks, serial, video | [3][c-gbmem] |
| Game Boy Advance | 1 CPU cycle | video, timers, prefetch unit, pending register updates | [4][c-gbamem-h] |
| PC Engine | 3 master clocks | timer, video, CD-ROM unit when present | [5][c-pcemem] |
| Master System | 1 to 6 CPU cycles | the memory manager's step, whose body was not read | [6][c-smscpu] |
| WonderSwan | 1 CPU cycle | cycle counter, video, audio | [7][c-wsmem-h] |

Sub-cycle ordering comes from splitting the bus access itself.
On the NES a CPU cycle is 12 master clocks on NTSC, 16 on PAL, and 15 on the Dendy clone,
and on NTSC the bus access falls after 5 clocks for a read and 7 for a write
(7 and 9 on PAL, 6 and 8 on the Dendy; calculated from the two halves).
The video unit is run to the master clock on both sides of the access,
so its three dots for each NTSC cycle land around it at master-clock precision ([`NesCpu.cpp`][c-nescpu]).
On the SNES an access costs 6, 8, or 12 master clocks by address region, from a table built at power-on,
and a read spends the cost less 4 clocks before the access and 4 after it ([`SnesMemoryManager.cpp`][c-snesmem]).
The PC Engine's step is chosen once for each configuration from four compile-time variants,
so the common case carries no tests ([`PceMemoryManager.cpp`][c-pcemem]).

Whether a component runs eagerly or lazily is decided component by component.

- The SNES video unit renders the current line only up to the present horizontal position,
  when one of its registers is touched or the line ends, in resumable passes ([`SnesPpu.cpp`][c-snesppu]).
- The SNES sound processor is caught up when the main processor touches the four ports
  and at the end of the frame ([`Spc.cpp`][c-spc]).
  This is exact because it is written as a resumable state machine:
  each call performs one bus cycle of the current instruction ([`Spc.Instructions.cpp`][c-spcins]).
- The NEC DSP chips run at the end of the frame or when accessed; the SA-1, Super FX, Cx4,
  and Super Game Boy are flagged at creation and synchronised on every 2-clock step
  (`Core/SNES/BaseCartridge.cpp`, the lines read).
  The SA-1 runs whole instructions of a second copy of the main processor's core
  until its cycle count reaches half the master clock ([`Sa1.cpp`][c-sa1]),
  so it overshoots by one instruction at most (inference).
- The Game Boy Advance and the NES step their video unit on every unit, because the coupling is tight.

Two clock ratios are floating-point numbers: the sound processor's,
whose counter is reset if it drifts more than 20 cycles, and the Super Game Boy's
([`Spc.cpp`][c-spc], [`SuperGameboy.cpp`][c-sgb]).
Identical replays then rest on identical floating-point results across hosts (inference).

The contrast with bsnes follows its study's account of
[time and synchronisation](../nintendo/R1-50-bsnes.md#time-and-synchronisation). bsnes gives each chip a cooperative
thread with its own stack; Mesen never suspends the main processor, and a lazily run processor keeps explicit step
counters. bsnes has to run its threads to a save point or copy their stacks to save state; in Mesen every frame boundary
is a save point (inference).
The price is that a component cannot interrupt the main processor in the middle of a bus access (inference),
and the SNES memory manager pays a flag test and an event comparison every 2 master clocks whether
or not anything is due.

### Processors and memory

Every processor read is an interpreter.
The NES uses a 256-entry table of handlers with a table of addressing modes ([`NesCpu.cpp`][c-nescpu]);
the Game Boy Advance two tables, of 4,096 entries for ARM and 256
for Thumb, with a modelled three-stage pipeline ([`GbaCpu.h`][c-gbacpu]).

Memory dispatch is fitted to each bus.
The NES keeps a handler object for every address of its 64 KiB space, with an open-bus handler
for unmapped ones ([`NesMemoryManager.cpp`][c-nesmem]).
The SNES keeps 4,096 handlers, one for each 4 KiB page of 256 banks ([`MemoryMappings.h`][c-snesmap]).
The Game Boy and PC Engine keep 256 page or bank pointers and send register pages to a function
([`GbMemoryManager.cpp`][c-gbmem], [`PceMemoryManager.h`][c-pcemem-h]); on the PC Engine that is bank `0xFF`.

Prefetch and wait states are separate small units with their own saved state.
The Game Boy Advance cartridge prefetch holds up to eight half-words and advances one clock for each CPU cycle
that leaves the cartridge bus free; a read of the address already being fetched waits only for the clocks that remain,
and any other address restarts it ([`GbaRomPrefetch.h`][c-prefetch]).
The WonderSwan processor has a 16-byte prefetch queue that honours wait states ([`WsCpuPrefetch.cpp`][c-wsprefetch]).
A to-do comment there says the debugger cannot see prefetch reads,
and two in [`WsMemoryManager.h`][c-wsmem-h] mark open bus as still to be done.

### Coprocessors and firmware

This section answers three questions the surveys left open.

**SNES coprocessors**
([R1-15, "Open questions"](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#open-questions)).
One folder holds twelve subfolders: `BSX`, `CX4`, `DSP`, `GSU`, `MSU1`, `OBC1`, `SA1`, `SDD1`, `SGB`, `SPC7110`,
`ST018`, and `SufamiTurbo` (listing).
None is high-level emulation of a chip's program
(inference: the chips that need firmware run a processor model, and the NEC DSP, Super FX, Cx4,
and ST018 have their own debugger and disassembler in the listing; the other folders were not read for this).
One NEC processor model serves the DSP-1, DSP-1B, DSP-2 to DSP-4, the ST010, and the ST011,
and the ST018 has an ARM model (`Core/SNES/Coprocessors/DSP/NecDsp.cpp`, lines 95 to 116; listing).
A coprocessor is one object that is both a memory handler
and a serialisable unit, with four optional operations ([`BaseCoprocessor.h`][c-coproc]).

Mesen does not fall back to high-level emulation.
For the seven NEC-based chips the loader takes the firmware from the end of the game image if it is appended there,
then from the user's file, then asks the frontend and tries once more (`Core/Shared/FirmwareHelper.h`).
If all fail, no coprocessor is created and the cartridge still loads, so the game starts and cannot work
(inference: the lines read do not refuse the load).
The ST018 is still created in that case, with its program memory left unfilled
(`Core/SNES/Coprocessors/ST018/St018.cpp`, lines 25 to 36).
The Cx4 asks for no file, and whether its data table is computed or built in was not examined.
The S-DD1, SPC7110, OBC1, SA-1, Super FX, and MSU-1 need no firmware; BS-X and Sufami Turbo need the user's BIOS.

**Game Boy Advance** ([R1-11](../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#multi-system-emulators)).
The user's 16 KiB BIOS is required in practice.
The loader looks for it, asks the frontend, and shows an error;
the console then starts with that region filled with zeros (`Core/GBA/GbaConsole.cpp`, lines 74 to 82).
No replacement or high-level BIOS exists, and CI skips every Game Boy Advance test for that reason (below).

**Super Game Boy** ([R1-10](../../topics/systems/nintendo/R1-10-game-boy-family.md#multi-system-emulators)).
It does not run without a user file.
Super Game Boy mode needs the SNES-side program, 256 KiB for the first model or 512 KiB for the second.
Without it the SNES-side load is refused and the game is offered to the plain Game Boy core, the next in the load order
(inference that it then runs as a plain Game Boy).
The Game Boy side's boot ROMs are optional user files;
when one is absent the core uses a built-in image from the closed `Core/Gameboy/GbBootRom.h`.
The mode itself reuses the whole Game Boy core.
The SNES cartridge owns an instance of it,
and the coprocessor runs its processor until its cycle count matches the SNES master clock times a ratio
that follows the clock-divider setting ([`SuperGameboy.cpp`][c-sgb]).

The loader's other entries are in the survey's
[firmware table](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware).

### The debugger

One shared debugger object owns the services that cross processors: scripts, memory dumps, access counters,
the code and data log, disassembly, labels, and trace files ([`Debugger.h`][c-debugger-h]).
Under it sit thirteen per-processor debuggers: the SNES main processor, its sound processor, the NEC DSP, SA-1,
Super FX, Cx4, ST018, and one each for the Game Boy, NES, PC Engine, Master System, Game Boy Advance, and WonderSwan.
Coprocessors are debug targets in their own right, with their own disassembler and trace logger.
Each per-processor debugger implements one interface and declares which features it supports, such as stepping back,
stepping by cycle, or changing the program counter ([`IDebugger.h`][c-idebugger], [`DebuggerFeatures.h`][c-dbgfeat]).
The UI can thus ask for the feature set instead of knowing each console (inference; the UI was not read).

**Hooks.**
Every processor, memory handler, and video unit calls a small set of notification points: instruction start,
memory read, memory write, a generic memory access, idle cycle, halted processor, video-memory read and write,
video cycle, and interrupt ([`Emulator.h`][c-emu-h]).
Each is specialised at compile time by processor kind and its body tests one pointer;
all but the interrupt hook are marked for forced inlining.
With no tool open the cost is one predictable branch for each event (inference).
The debugger object is created on request ([`Emulator.cpp`][c-emu]), which is when a tool is opened
(inference; the UI's callers were not read).
The write hook returns a flag, so the debugger can veto or alter a write, which frozen addresses and scripts use.
Inside the debugger the processor kind selects the concrete debugger without a virtual call,
at the price of a thirteen-way choice repeated in each hook of one central file
([`Debugger.cpp`][c-debugger], observed).
A break asked for by the user is honoured only between two instructions of the main processor,
so a state is always consistent.

**A side-effect-free twin of nine processors.**
The debugger compiles the processor's source a second time with a build flag set.
Under the flag, bus reads become peeks, writes are only logged, and time does not advance ([`NesCpu.cpp`][c-nescpu]).
Before an instruction runs, the debugger copies the real processor's state into the twin, executes one instruction,
and checks the logged accesses against breakpoints ([`NesDebugger.cpp`][c-nesdebugger]).
A read or write breakpoint can thus stop before the access has any effect, when a debugger setting asks for it.
Nine of the thirteen targets have such a twin: the seven consoles' main processors, the SNES sound processor,
and the ST018's ARM; the NEC DSP, Super FX, and Cx4 have none (listing).
The real processor carries no extra branches for it; the cost is build time and binary size (inference).

**Stepping back.**
It is built on rewind: the debugger rewinds to the previous history block, runs forward,
and stops at the target instruction, scanline, or frame, caching a state
for each instruction of the last stretch ([`StepBackManager.cpp`][c-stepback]).

**Tools.**
By file names, the core side has conditional breakpoints, an expression evaluator, trace loggers, a profiler,
a call stack, an event viewer, and viewers for tilemaps, tiles, sprites, and palettes; the UI adds an assembler,
a tile editor, and memory search (listing; these files were not read).
Symbol importers cover the debug files of the common assemblers and compilers for these systems,
and [2.1.0][m2-210] names "Integration with more compilers/assemblers (HuCC, PCEAS, SDCC, devkitARM)".

**Scripts.**
Lua scripts run inside the core under the debugger, with file and operating-system libraries opened only by a setting.
The interface has about 55 entry points ([`LuaApi.h`][c-luaapi]): memory access by region and width; callbacks on read,
write, and execute over an address range, and on emulator events; drawing on its own surface;
input reading and override; save states in memory; cheats; and the whole emulator state as a keyed table,
through the serialiser.

**Limit.**
When two consoles run at once, all hooks are disabled for the second.
The comment says this holds "until the debugger tools are able to handle debugging 2 identical consoles at the same
time" ([`Emulator.h`][c-emu-h]).

### Video

Rendering grain differs by core.

| Core | Grain | Source |
|---|---|---|
| NES | one dot at a time, with delays on register access modelled | [`NesPpu.cpp`][c-nesppu] (observed) |
| SNES | catch-up within the line; a register write splits the line | [`SnesPpu.cpp`][c-snesppu] |
| Game Boy | one dot at a time, with a pixel queue and a fetcher | [`GbPpu.cpp`][c-gbppu] (observed) |
| Game Boy Advance | catch-up within the line, layer by layer | [`GbaPpu.cpp`][c-gbappu] (observed) |
| PC Engine | catch-up at each video event or register access | [`PceVdc.cpp`][c-pcevdc] (observed) |
| Master System | one video cycle at a time | [`SmsVdp.cpp`][c-smsvdp] (observed) |
| WonderSwan | a whole line at horizontal blank | [`WsPpu.cpp`][c-wsppu] |

The WonderSwan core is the only one read that draws a full line at once,
so effects in the middle of a line cannot appear there (inference).

Every video unit writes a frame of 16-bit console values, not RGB (inference from the decoder's input).
The decoder thread then applies, in order: the console's own filter
(palette, emphasis, overscan),
rotation, the debugger's overlay, an optional software scaler, a scanline effect, and a hand-off to the rewind manager,
which decides which frame is shown ([`VideoDecoder.cpp`][c-decoder]).
The scalers and the three NTSC filter sets under `Utilities/NTSC` are bundled libraries named in Scope (listing).
The presenting thread wakes on a new frame or every 32 ms, so overlays update while paused,
and it keeps the emulator's own overlay apart from the script overlay,
which is not aspect-corrected so that script coordinates match game pixels ([`VideoRenderer.cpp`][c-renderer]).

MesenCE has since added an OpenGL renderer on Linux and shader presets through the librashader library,
fetched at build time; neither is in Mesen 2's listing or in the 2.2 release notes
(listings; searched the notes and the 2.2.0 changelog of the closed, unlinked `nesdev-org/MesenAutoUpdate` for "shader",
"opengl", "renderer").

An HD pack swaps the NES video unit for a variant that records, for every pixel, which tile and sprites produced it,
so that a filter can draw replacement art ([`HdNesPpu.h`][c-hdppu]).
The variant is a compile-time specialisation, so ordinary play pays nothing for it (inference).

### Audio

Each core has its own sound chip model and first-stage mixer,
and all push stereo 16-bit samples at a native rate into one shared mixer ([`SoundMixer.cpp`][c-mixer]).
The NES stage feeds time-stamped level changes to the bundled band-limited synthesis library and produces 96 kHz
([`NesSoundMixer.cpp`][c-nesmixer], observed).
The shared mixer resamples with Hermite interpolation,
after a fourth-order Butterworth low-pass at the output's Nyquist frequency when downsampling
([R2-06](../../topics/techniques/R2-06-audio.md#resamplers-windowed-sinc-polynomials-and-pre-filters)), mixes in extra
providers such as CD audio, applies an optional equaliser, reverb, and cross-feed, and hands the block to rewind,
recorders, and the host device.

A wall-clock frame limiter paces the loop,
and dynamic rate control keeps the audio buffer level against it
([R2-07](../../topics/techniques/R2-07-sync-and-latency.md#what-holds-the-loop-in-the-studied-emulators)).
The host sound manager measures latency as the gap between its read
and write positions, averaged over 60 frames ([`BaseSoundManager.cpp`][c-basesound]);
about three times a frame the resampler compares it with the target and, outside a band of 3 ms,
changes its ratio by at most 0.25 %, with a slow term
that drifts toward the sound card's true rate ([`SoundResampler.cpp`][c-resampler]).
It is switched off while recording, so that files keep the nominal rate, and when speed is not 100 %.

### Save states, rewind, movies, and netplay

**Serialiser.**
One routine in each component both saves and loads.
The format is keyed, not positional:
each field is stored under a dotted path made of its source name and its owners' names ([`Serializer.h`][c-serializer]).
On load every entry is indexed first and each field looks itself up.
A field missing from the file keeps its current value, and a stored value of another width is extended or truncated,
so adding, removing, reordering, or widening fields does not break old files.
The same declarations give a text form and an in-memory map that the Lua interface uses.

**Files and policy.**
A state file holds a signature, the emulator version, a format version, the console type, a compressed picture,
the game's name, and the serialised console ([`SaveStateManager.cpp`][c-ssm]).
A state from a newer emulator version is refused, and so is a format below a minimum;
at the commit the format is 4 and the minimum is 3 ([`SaveStateManager.h`][c-ssm-h]).
A console may accept a state from a related type by rewriting key paths:
the comment's example is a Super Game Boy state loaded in the Game Boy core ([`Emulator.cpp`][c-emu]).
No published policy on compatibility was found
(searched the four release notes and the 2.2.0 changelog for "save state", "compatib", "breaking";
the one match is about DMA timing); the policy is what the code does (inference).

**Run-ahead and rewind.**
Run-ahead is done once for every console: run a hidden frame, save a state in memory, run the visible frame,
and load the state back ([`Emulator.cpp`][c-emu]).
Rewind keeps a queue of blocks, each a state and the input log for up to 30 frames ([`RewindManager.h`][c-rewind-h]).
Every thirtieth block stores a full state and the others the bytewise difference from it,
all compressed at the fastest level, within a memory budget ([`RewindData.cpp`][c-rewinddata]).
Rewinding loads a block and runs its frames again from the recorded input ([`RewindManager.cpp`][c-rewind]).
The same history feeds a history viewer and the debugger's stepping back.

**Movies.**
A movie is a zip archive: an input log, the whole settings object, hashes of the game and any patch, active cheats,
and optionally a state or battery files ([`MovieRecorder.cpp`][c-movierec]);
a state is always embedded when power-on RAM is random
([R2-08](../../topics/techniques/R2-08-save-states.md#what-breaks-determinism)).
Playback follows a poll counter kept in the save state,
and lag is counted from game reads apart from host sampling
([R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#recording-the-polling-point-and-lag)).
Sync has needed fixes; the [2.2.0 notes][ce-220] list "Movies: Fixed problems with input movie sync,
particularly from the History Viewer".

**Netplay.**
A host runs the game and sends a joining client a full state; after
that only inputs travel ([`GameClientConnection.cpp`][c-netclient]).
The model is host-authoritative, not lockstep: the host never waits, uses each port's latest input,
and sends every client the inputs it used; a client replays them from a queue of 3 to 10 frames,
and the host re-sends a full state on a pause, reset, state load, cheat change,
or settings change ([R2-09](../../topics/techniques/R2-09-netplay.md#lockstep-and-host-authoritative-input)).
There is no rollback or prediction.

### Tests and published results

**Recorded tests.**
A recorded test is one archive: the test program, an input movie, a list of frame hashes,
and a picture of the last frame ([`RecordedRomTest.cpp`][c-recorded]).
Recording hashes every finished frame; replay plays the movie at full speed and counts the frames that differ.
The verdict has three values: passed, passed with warnings when some frames differed but the last one matched,
and failed.
Before both steps the test forces a fixed configuration, such as zeroed RAM and no run-ahead, so runs repeat.
It compares video only, and it compares Mesen with its own earlier output:
it detects regressions and proves nothing about hardware until a person has judged the recording (inference).

**Other runners.**
A second mechanism runs a program for 500 frames and reads up to eight bytes of memory, for Game Boy suites
([`TestApiWrapper.cpp`][c-testapi], [`RomTestHelper.cs`][c-romtest]).
A headless mode runs one program with Lua scripts and returns the script's stop code
as the exit code ([`TestRunner.cs`][c-testrunner]).
Neither tree has a unit-test project (both listings searched for "test").

**CI.**
Since 2026-05-30 a workflow builds a helper on Windows, checks out the separate repository `nesdev-org/MesenTests`,
runs the recorded tests, and uploads screenshots on failure ([`tests.yml`][c-tests-yml]).
It runs on every push and on pull requests from forks; no check is required, as the branch is unprotected
([R2-15](../../topics/techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge)).
A list compiled into the program skips the whole Game Boy Advance folder, six Game Boy tests,
and three Super Game Boy tests ([`TestApiWrapper.cpp`][c-testapi]).
By its comments the first cannot run without the BIOS, the second cannot use the official boot ROM,
and the third need the Super Game Boy program; that the project may not distribute these files is an inference.
Mesen 2 has the test code and no test workflow (listing).
The test repository states no licence (API metadata), so it is closed and is not linked.
By the recorded-test format each test bundles its program
(inference from [`RecordedRomTest.cpp`][c-recorded]; its README does not say, and its contents were not opened).

**Claims.**
Neither README claims accuracy (searched for "accura", "test", "hardware", "compatib").
Release notes give increments only: [2.1.1][m2-211] has "GBA: Several accuracy improvements
(based on test roms)",
naming none, and [2.2.0][ce-220] has "NES: Improved CPU/APU/PPU accuracy
(passes 11 more AccuracyCoin tests)", with no total.
[AccuracyCoin][accoin]'s README publishes no emulator results (searched for "mesen").

**Third-party results.**
The [TASVideos NES table][tas-nes], last edited 2026-09-15, gives Mesen 156 of 156, with no version,
and says of itself that it "may contain out of date information".
A full score there means agreement with the tests' expectations,
as [R1-15](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests) explains (secondary).
The TASVideos [SNES][tas-snes] and [Game Boy][tas-gb] tables have no Mesen row (searched).
The [HuC6280 single-step tests][sst-huc] are "Mesen-generated" and "only as good as Mesen": there Mesen is the oracle,
not the subject ([R1-26](../../topics/systems/other/R1-26-other-consoles-family.md#tests-and-published-results)).
No third-party table for Mesen's Game Boy Advance or WonderSwan cores was found in the sources read.

**How hardware behaviour enters.**
Pull requests show the route: test programs written against consoles, then matched.
[Pull request 56][pr-56] fixes an SNES fetch "to match hardware test results".
[Pull request 122][pr-122] replaces a model of sprite-memory corruption and lists what it still omits.
[Pull request 141][pr-141] turns a circuit-level description into behaviour and notes that it "has a performance cost".
[Pull request 133][pr-133], by the author of the tests it cites, lists nine items it does not address.
No capture rig or trace file appears; the evidence is test programs run by their authors (inference).

**Options.**
The core's defaults keep the accurate path with enhancements off: no sprite-limit removal, no overclock, no run-ahead,
and random RAM at power-on except on the Game Boy Advance ([`SettingTypes.h`][c-settings]).
With the NES limit removed, evaluation and the overflow fault run unchanged,
and the extra sprites are read through a path without side effects
([R2-04](../../topics/techniques/R2-04-video-2d.md#enhancements-and-the-hardware-path)).
The UI's own defaults were not read.
Hardware bugs that no game needs are switches that default to off,
and [pull request 122][pr-122] states the rule in one case: on where "it is required for a game",
otherwise "Recommended for developers".

### Project history and practice

Mesen began as a NES emulator, with releases from 0.5.3 in November 2016 to 0.9.9 in February 2020
([Mesen][mesen1], API); the copyright line of MesenCE's [README][c-readme] starts at 2014.
[Mesen-S][mesen-s], the separate SNES emulator, had four releases in 2019 and 2020;
its README says it "has been merged into Mesen".
Mesen 2's history starts with a 65816 commit in February 2019, so it grew from the Mesen-S tree (inference).
[2.1.0][m2-210], in May 2025, added the Game Boy Advance, the Master System line, the WonderSwan, and macOS;
its notes sum up changes "since the first release of 2.0.0 over 2 years ago".

The last code commit to Mesen 2 is dated 2025-07-15,
and its [README][m2-readme] now calls it "an archive of Mesen as it was around version 2.1.1 in mid-2025".
MesenCE was forked on 2026-02-13; no commit exists in either repository for the seven months between (API).
The [2.2.0 notes][ce-220] give the reason:
development moves to the fork "so it can continue whenever Sour is away from the project".
The author stayed: of 303 commits since the fork, 123 are the author's, from about 27 people in all (calculated).
Activity fell from 85 commits in April 2026 to 4 in November.

- **One author.**
  The contributors list of Mesen 2 credits 3,462 of 3,510 contributions to the author (API).
- **No tracker.**
  Neither repository has issues, discussions, or a wiki.
  The author wrote in 2024 that the issues tab is closed for lack of spare time to process reports
  ([Mesen 2 pull request 59][m2-pr-59]);
  reports go to one [forum thread][forum] of 1,543 posts and a chat server (lead).
- **Releases.**
  MesenCE has two, 2.2.0 and 2.2.1, a day apart in June 2026;
  the [README][c-readme] also offers development builds of each commit.
- **Rules.**
  The [contribution guide][c-contrib] dates from 2026-05-13.
  It warns that "Changes may be rejected if they cause a drop in maximum FPS", asks for test ROMs with changes,
  and says "AI-generated code is prohibited."
  A 1,900-line Android pull request was closed with "we're not interested in supporting Android at this time";
  the comment adds that the contributor had not asked first, names review effort and maintenance cost,
  and recalls that submissions must be human-written ([pull request 221][pr-221]).
- **Licence aim.**
  The guide says the maintainers are "interested in removing GPL code over time
  and potentially relicensing the emulator under a more permissive license, such as MIT",
  and asks that new contributions be under the MIT licence.
  That would need the author's agreement, agreement or rewriting for every earlier contributor,
  and removal of each bundled library that is not compatible (inference).
  Until then the whole stays GPL-3.0-or-later, and its tier does not change.
- **Toolchains and hosts.**
  A C++17 core and a C# UI need two build systems.
  The move to Avalonia 12 and .NET 10 rewrote the view-model layer,
  because the reactive library the UI used was deprecated, and the .NET 6 build was dropped
  ([pull request 142][pr-142]).
  The author says a macOS port "was impossible with the old UI toolkit"
  (a comment of 2026-06-24 on [pull request 189][pr-189], which is itself about the NES video unit).
  Builds are published for Windows, Linux on x64 and ARM64, and macOS; no phone
  or web target exists ([`build.yml`][c-build-yml]).

### Legal findings

These are recorded as risks, from names and sizes in the listing; none of the files was opened.

- `Core/Gameboy/GbBootRom.h`, 19,431 bytes, is by its name embedded Game Boy boot ROM images in a GPL repository,
  and the core uses it when the user supplies none.
  Whether they are original dumps or free replacements was not established.
  A GPL notice on a repository does not license an embedded boot image (inference).
- `Core/SNES/Spc.h` embeds the sound processor's boot program as a table (Scope).
- `UI/Dependencies` holds two cheat databases, a NES game database (by its name), and five small Satellaview files.
  No prose read states their origin or licence.
- No bundled library has a licence or notice file in the tree
  (both listings searched for licence, copying, notice, authors, credits, and readme files).
  Several are under GPL or LGPL terms (from memory), which the relicensing aim would have to remove.
- The test repository states no licence (API metadata) and bundles third-party test programs
  (inference from the recorded-test format and the suite names in the skip list of [`TestApiWrapper.cpp`][c-testapi]).

## What works well

- **One contract carries seven systems.**
  A console supplies a frame step, serialisation, clocks, address translation, and its memory regions,
  and inherits rewind, run-ahead, movies, netplay, and the debugger ([`IConsole.h`][c-iconsole]).
  The pay-off is in the history: three system families arrived in one release,
  after more than two years of work ([2.1.0][m2-210]).
- **Cycle accuracy without threads.**
  Time advances inside the bus access, ordering is explicit, and the main processor is never suspended,
  so every frame boundary is a clean state point ("Time and synchronisation").
- **A debugger that is nearly free when idle.**
  Hooks are specialised by processor kind, nearly all inlined, and test one pointer ([`Emulator.h`][c-emu-h]);
  the contribution guide defends the hot paths by rule.
- **Breaking before an access.**
  A second build of nine of the processors without side effects lets a breakpoint fire before the instruction runs,
  with no cost to the real processor ("The debugger").
- **Old states keep loading.**
  Keyed fields, tolerance for missing keys and changed widths,
  and key rewriting across console types let the code be refactored without breaking files
  ([`Serializer.h`][c-serializer]).
- **One state mechanism, many features.**
  Save states, run-ahead, rewind, the history viewer, stepping back, joining a netplay game,
  and a movie's start all use it, and rewind stays small through differences and fast compression.
- **A cheap regression net.**
  Record once, force the configuration, and compare every frame's hash:
  one mechanism serves every system and runs in CI on every push and on pull requests from forks,
  apart from the Game Boy Advance tests ([`tests.yml`][c-tests-yml]).

## What works poorly

- **The tests are self-referential and see video only.**
  The hashes come from Mesen's own output, so a test proves "same as before";
  audio and timing faults that leave the picture unchanged pass
  ([`RecordedRomTest.cpp`][c-recorded] hashes only the frame buffer and reads no audio,
  as [R2-06](../../topics/techniques/R2-06-audio.md#how-audio-is-tested) observed).
- **Firmware leaves holes in CI and in loading.**
  No Game Boy Advance test runs, and six Game Boy and three Super Game Boy tests are skipped, because they need a BIOS,
  the official boot ROM, or the Super Game Boy program,
  none of which the CI run has ([`TestApiWrapper.cpp`][c-testapi]).
  A game whose coprocessor file is absent starts and cannot work, in the lines read ("Coprocessors and firmware").
  The project treats that as a choice:
  on the [forum][forum] a member who speaks for it called refusing the load "inconvenient",
  and another poster guessed that the loader should say whether a file is mandatory (lead).
- **The shared layer names every system.**
  The loader lists seven console classes and the debugger chooses among thirteen processor kinds in every hook,
  so a new system edits shared files ([`Emulator.cpp`][c-emu], [`Debugger.cpp`][c-debugger]).
- **The frame is the only unit of running.**
  Finer control needed three separate side entrances, and a frame call can overrun on the SNES
  ("Parts and the console contract").
- **One keyed format serves fast and durable uses.**
  Every field stores its name and every load builds an index; run-ahead,
  which saves and loads through the same serialiser ([`Emulator.cpp`][c-emu]), pays this on every frame,
  at compression level 0 ([R2-08](../../topics/techniques/R2-08-save-states.md#run-ahead)).
  A renamed field silently keeps its current value (inference).
  No figure is published.
- **Knowledge sits in one person and one thread.**
  There is no tracker ("Project history and practice"), and no design document or list of known defects
  (listing searched for document files: only the README, the build and contribution guides, a SteamOS guide,
  the licence, and one readme of a build helper); the only manual describes [0.9.9][manual-emu], of 2020.
- **Provenance is unrecorded.**
  Embedded boot images, bundled databases, and libraries without licence files are legal risks,
  and the libraries' licences stand between the maintainers and the relicensing they want (inference; "Legal findings").

## Implications for Rustalgia

These are recommendations for the owner, who decides.
Roadmap items are those of the [research roadmap][phase2].

- **Console contract (R2-10).**
  Recommended: write the contract first and keep it as small as Mesen's, as a trait,
  with "run until a time" beside "run a frame", because Mesen had to add finer entrances three times.
  Keep the list of consoles in a registry outside the shared layer, and keep host back ends out of the core,
  since host code inside the native library makes any new host a change to it (inference).
- **Timing (R2-03).**
  Recommended as the first design to test for the 8-bit and 16-bit systems: the driver-processor model,
  with time advanced inside the bus access, laziness decided component by component,
  and a lazily run processor written as a resumable state machine.
  It gives save points without the work bsnes needs
  ([R1-50](../nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies)).
  Clock ratios should be integer pairs, not floating-point numbers.
  R2-03 compares it with a scheduler shared by every core.
- **Debugger (R2-14).**
  Recommended: fix the hook points before the first processor core is written: instruction, typed memory access,
  idle cycle, video cycle, and interrupt, statically dispatched, with a veto on writes.
  In Rust the side-effect-free twin is a generic bus parameter and not a second compile of a source file (inference).
  Let each debug target declare its features, and treat coprocessors as targets.
- **State (R2-08).**
  Recommended: version the durable format and name its fields, as Mesen does,
  and write down the compatibility promise that Mesen lacks.
  Keep the fast in-memory snapshot for run-ahead and rewind apart from that format, to avoid the cost of keys there.
  Rewind as periodic full states with compressed differences and a memory budget is worth reusing.
  Movies need a defined sync rule from the start state; Mesen's 2.2.0 notes record sync fixes and name no cause.
- **Verification (R2-15, R5-05).**
  Recommended: frame-hash record and replay as the regression layer, with a three-way verdict, an audio hash added,
  and metadata for each test in a file instead of in a skip list compiled into the program.
  Keep it apart from accuracy tests that use a suite's own pass signal, and run both in CI.
  Store references to test programs, with address, commit, and licence, and not the programs.
  Publish a results table for each suite and version.
- **Firmware (R2-12).**
  Recommended: decide how cores that depend on firmware are tested in CI before the first such core,
  and refuse a load with a clear message when required firmware is absent; this is Rustalgia's own choice,
  against the convenience Mesen prefers.
  Bundle no boot image, cheat table, or game database.
- **Audio and video (R2-06, R2-07).**
  Recommended: generation at each core's native rate, one shared mixer, resampling steered by measured latency,
  and a separate stream at the nominal rate for recording; frames stay as console values until a decode stage.
- **Project practice.**
  Mesen's history supports rules Rustalgia has: a tracker and written designs from the start, tests in the tree,
  the provenance of every bundled file recorded on entry, and the licence settled before contributors arrive.
  It argues for one more, recommended here: a measured speed benchmark in CI,
  since Mesen guards speed by a rule and no figure.

## Open questions

- What do the always-compiled debugger hooks and the SNES core's tests every 2 master clocks cost?
  No measurement is published (searched the READMEs, guides, release notes, and changelog);
  the benchmark of [R5-04][phase5] would answer it for Rustalgia's own design.
- What does MesenCE score on AccuracyCoin, and on Game Boy Advance and WonderSwan suites, today?
  The project publishes no totals; a run in [R5-05][phase5] would answer it.
- Do floating-point clock ratios replay to the same frames on every host?
  [R5-06][phase5] tests the property for Rustalgia's own core.
- Are the embedded Game Boy boot images original dumps or replacements?
  No permitted reading can answer it; a statement of origin by the project would.

## Sources

All sources were read on 2026-12-01.
MesenCE's files are fixed by commit `775651628f7c7339f22200746d80114ca6ba0deb`
and Mesen 2's by `b9fa69ddc6d0a331fb103fdb5eef6904305703c2`.
The closed paths and the partly read files named in Scope are not listed; they are cited in the text as code spans.

MesenCE repository, [nesdev-org/MesenCE][ce-repo]:

- Documents and build: [README][c-readme]; [`COMPILING.md`][c-compiling]; [contribution guide][c-contrib];
  [`makefile`][c-makefile]; [`build.yml`][c-build-yml]; [`tests.yml`][c-tests-yml].
- Structure: [`IConsole.h`][c-iconsole]; [`Emulator.h`][c-emu-h]; [`Emulator.cpp`][c-emu]; [`EmuApiWrapper.cpp`][c-api];
  [`BaseCoprocessor.h`][c-coproc]; [`Sa1.cpp`][c-sa1]; [`SuperGameboy.cpp`][c-sgb].
- Time, processors, and memory: [`NesCpu.cpp`][c-nescpu]; [`NesConsole.cpp`][c-nescon];
  [`NesMemoryManager.cpp`][c-nesmem]; [`SnesMemoryManager.cpp`][c-snesmem]; [`MemoryMappings.h`][c-snesmap];
  [`SnesConsole.cpp`][c-snesconsole]; [`Spc.cpp`][c-spc]; [`Spc.Instructions.cpp`][c-spcins];
  [`GbMemoryManager.cpp`][c-gbmem]; [`GbaMemoryManager.h`][c-gbamem-h]; [`GbaCpu.h`][c-gbacpu];
  [`GbaRomPrefetch.h`][c-prefetch]; [`PceMemoryManager.cpp`][c-pcemem]; [`PceMemoryManager.h`][c-pcemem-h];
  [`SmsCpu.cpp`][c-smscpu]; [`WsMemoryManager.h`][c-wsmem-h]; [`WsCpuPrefetch.cpp`][c-wsprefetch].
- Debugger: [`Debugger.h`][c-debugger-h]; [`Debugger.cpp`][c-debugger]; [`IDebugger.h`][c-idebugger];
  [`DebuggerFeatures.h`][c-dbgfeat]; [`NesDebugger.cpp`][c-nesdebugger]; [`StepBackManager.cpp`][c-stepback];
  [`LuaApi.h`][c-luaapi].
- Video and audio: [`NesPpu.cpp`][c-nesppu]; [`SnesPpu.cpp`][c-snesppu]; [`GbPpu.cpp`][c-gbppu];
  [`GbaPpu.cpp`][c-gbappu]; [`PceVdc.cpp`][c-pcevdc]; [`SmsVdp.cpp`][c-smsvdp]; [`WsPpu.cpp`][c-wsppu];
  [`VideoDecoder.cpp`][c-decoder]; [`VideoRenderer.cpp`][c-renderer]; [`HdNesPpu.h`][c-hdppu];
  [`SoundMixer.cpp`][c-mixer]; [`NesSoundMixer.cpp`][c-nesmixer]; [`SoundResampler.cpp`][c-resampler];
  [`BaseSoundManager.cpp`][c-basesound].
- State: [`Serializer.h`][c-serializer]; [`SaveStateManager.cpp`][c-ssm]; [`SaveStateManager.h`][c-ssm-h];
  [`RewindData.cpp`][c-rewinddata]; [`RewindManager.cpp`][c-rewind]; [`RewindManager.h`][c-rewind-h];
  [`MovieRecorder.cpp`][c-movierec]; [`GameClientConnection.cpp`][c-netclient].
- Tests and options: [`RecordedRomTest.cpp`][c-recorded]; [`TestApiWrapper.cpp`][c-testapi];
  [`RomTestHelper.cs`][c-romtest]; [`TestRunner.cs`][c-testrunner]; [`SettingTypes.h`][c-settings].
- Releases [2.2.0][ce-220] and 2.2.1; pull requests [56][pr-56], [122][pr-122], [133][pr-133], [141][pr-141],
  [142][pr-142], [189][pr-189] (a comment), and [221][pr-221];
  the commit list and repository metadata through the GitHub API; and the saved file listing at the commit.

Other sources:

- Mesen 2, [SourMesen/Mesen2][m2-repo]: [README][m2-readme]; releases [2.1.0][m2-210] and [2.1.1][m2-211];
  [pull request 59][m2-pr-59]; commit, contributor, and pull request lists; the saved file listing.
- [Mesen][mesen1] and [Mesen-S][mesen-s], READMEs and release lists, at their last commits, `e118095` and `1768b4f`;
  [libretro/mesence][lr-mesence], metadata, root folder names, and commit titles, at commit `10c91dd`.
- Mesen 2.2.0 changelog, the file `Mesen2.2.0_Changelog.txt` on branch `main` of `nesdev-org/MesenAutoUpdate`,
  and the README and metadata of `nesdev-org/MesenTests`.
  Both are code spans because the repositories state no licence and are closed; only this prose was read.
  No commit is pinned: the source guard refused their commit lists until they are registered (research log).
- [Mesen 0.9.9 manual, "Emulation Options"][manual-emu], last updated 2020-02-01.
- TASVideos, ["NES Accuracy Tests"][tas-nes], edited 2026-09-15; ["SNES Accuracy Tests"][tas-snes], edited 2014-10-27;
  and ["GB Accuracy Tests"][tas-gb], edited 2023-07-11.
- [AccuracyCoin][accoin], README at commit `20c6d23`; [SingleStepTests huc6280][sst-huc],
  README at commit `4ce378e04e243437e6f74dfe76c3cb7c70e45bf1`.
- [NESdev forum, "Mesen - Emulator"][forum], pages at posts 0, 1500, and 1530; a lead.
- This repository: the surveys [R1-15](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md),
  [R1-10](../../topics/systems/nintendo/R1-10-game-boy-family.md),
  [R1-11](../../topics/systems/nintendo/R1-11-game-boy-advance-family.md),
  and [R1-26](../../topics/systems/other/R1-26-other-consoles-family.md);
  and the study [R1-50](../nintendo/R1-50-bsnes.md).
  Cited by later corrections: [R2-04](../../topics/techniques/R2-04-video-2d.md),
  [R2-06](../../topics/techniques/R2-06-audio.md), [R2-07](../../topics/techniques/R2-07-sync-and-latency.md),
  [R2-08](../../topics/techniques/R2-08-save-states.md), [R2-09](../../topics/techniques/R2-09-netplay.md),
  [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md),
  and [R2-15](../../topics/techniques/R2-15-verifying-accuracy.md).

[accoin]: https://github.com/100thCoin/AccuracyCoin/blob/20c6d23db0595ebbb989d91507adab2020148eb8/README.md
[c-basesound]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Audio/BaseSoundManager.cpp
[c-api]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/InteropDLL/EmuApiWrapper.cpp
[c-build-yml]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/.github/workflows/build.yml
[c-compiling]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/COMPILING.md
[c-contrib]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/CONTRIBUTING.md
[c-coproc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/Coprocessors/BaseCoprocessor.h
[c-dbgfeat]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/DebuggerFeatures.h
[c-debugger]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/Debugger.cpp
[c-debugger-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/Debugger.h
[c-decoder]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Video/VideoDecoder.cpp
[c-emu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Emulator.cpp
[c-emu-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Emulator.h
[c-gbacpu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/GBA/GbaCpu.h
[c-gbamem-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/GBA/GbaMemoryManager.h
[c-gbappu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/GBA/GbaPpu.cpp
[c-gbmem]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Gameboy/GbMemoryManager.cpp
[c-gbppu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Gameboy/GbPpu.cpp
[c-hdppu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/HdPacks/HdNesPpu.h
[c-iconsole]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Interfaces/IConsole.h
[c-idebugger]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/IDebugger.h
[c-luaapi]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/LuaApi.h
[c-makefile]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/makefile
[c-mixer]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Audio/SoundMixer.cpp
[c-movierec]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Movies/MovieRecorder.cpp
[c-nescon]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesConsole.cpp
[c-nescpu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesCpu.cpp
[c-nesdebugger]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/Debugger/NesDebugger.cpp
[c-nesmem]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesMemoryManager.cpp
[c-nesmixer]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesSoundMixer.cpp
[c-nesppu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesPpu.cpp
[c-netclient]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Netplay/GameClientConnection.cpp
[c-pcemem]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/PCE/PceMemoryManager.cpp
[c-pcemem-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/PCE/PceMemoryManager.h
[c-pcevdc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/PCE/PceVdc.cpp
[c-prefetch]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/GBA/GbaRomPrefetch.h
[c-readme]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/README.md
[c-recorded]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RecordedRomTest.cpp
[c-renderer]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Video/VideoRenderer.cpp
[c-resampler]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Audio/SoundResampler.cpp
[c-rewind]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RewindManager.cpp
[c-rewind-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RewindManager.h
[c-rewinddata]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RewindData.cpp
[c-romtest]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/UI/Utilities/RomTestHelper.cs
[c-sa1]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/Coprocessors/SA1/Sa1.cpp
[c-serializer]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Serializer.h
[c-settings]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/SettingTypes.h
[c-sgb]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/Coprocessors/SGB/SuperGameboy.cpp
[c-smscpu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SMS/SmsCpu.cpp
[c-smsvdp]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SMS/SmsVdp.cpp
[c-snesconsole]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/SnesConsole.cpp
[c-snesmap]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/MemoryMappings.h
[c-snesmem]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/SnesMemoryManager.cpp
[c-snesppu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/SnesPpu.cpp
[c-spc]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/Spc.cpp
[c-spcins]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/Spc.Instructions.cpp
[c-ssm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/SaveStateManager.cpp
[c-ssm-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/SaveStateManager.h
[c-stepback]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/StepBackManager.cpp
[c-testapi]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/InteropDLL/TestApiWrapper.cpp
[c-testrunner]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/UI/Utilities/TestRunner.cs
[c-tests-yml]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/.github/workflows/tests.yml
[c-wsmem-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/WS/WsMemoryManager.h
[c-wsppu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/WS/WsPpu.cpp
[c-wsprefetch]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/WS/WsCpuPrefetch.cpp
[ce-220]: https://github.com/nesdev-org/MesenCE/releases/tag/2.2.0
[ce-repo]: https://github.com/nesdev-org/MesenCE
[forum]: https://forums.nesdev.org/viewtopic.php?t=24391
[lr-mesence]: https://github.com/libretro/mesence
[m2-210]: https://github.com/SourMesen/Mesen2/releases/tag/2.1.0
[m2-211]: https://github.com/SourMesen/Mesen2/releases/tag/2.1.1
[m2-pr-59]: https://github.com/SourMesen/Mesen2/pull/59
[m2-readme]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/README.md
[m2-repo]: https://github.com/SourMesen/Mesen2
[manual-emu]: https://www.mesen.ca/docs/configuration/emulation.html
[mesen-s]: https://github.com/SourMesen/Mesen-S
[mesen1]: https://github.com/SourMesen/Mesen
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[pr-122]: https://github.com/nesdev-org/MesenCE/pull/122
[pr-133]: https://github.com/nesdev-org/MesenCE/pull/133
[pr-141]: https://github.com/nesdev-org/MesenCE/pull/141
[pr-142]: https://github.com/nesdev-org/MesenCE/pull/142
[pr-189]: https://github.com/nesdev-org/MesenCE/pull/189
[pr-221]: https://github.com/nesdev-org/MesenCE/pull/221
[pr-56]: https://github.com/nesdev-org/MesenCE/pull/56
[sst-huc]: https://github.com/SingleStepTests/huc6280/blob/4ce378e04e243437e6f74dfe76c3cb7c70e45bf1/README.md
[tas-gb]: https://tasvideos.org/EmulatorResources/GBAccuracyTests
[tas-nes]: https://tasvideos.org/EmulatorResources/NESAccuracyTests
[tas-snes]: https://tasvideos.org/EmulatorResources/SNESAccuracyTests
