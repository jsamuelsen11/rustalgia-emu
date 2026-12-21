---
title: ares
subject: ares
roadmap_item: R1-60
status: approved
date: 2026-12-01
---

# ares

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [Parts and the boundary](#parts-and-the-boundary)
  - [Time and synchronisation](#time-and-synchronisation)
  - [Processor execution](#processor-execution)
  - [Video](#video)
  - [Audio and pacing](#audio-and-pacing)
  - [Save states, rewind, and run-ahead](#save-states-rewind-and-run-ahead)
  - [Games, firmware, and storage](#games-firmware-and-storage)
  - [Tests and published results](#tests-and-published-results)
  - [Project history and practice](#project-history-and-practice)
  - [Corrections and additions to the surveys](#corrections-and-additions-to-the-surveys)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is what [ares][a-repo] does, why it works,
and what Rustalgia should learn from it. ares is the multi-system descendant of bsnes and higan,
which the [SNES survey][s-snes] places on the accuracy line and the [Nintendo 64 survey][s-n64] recommends
as the open study for that console.

ares is 20 system cores over one small shared layer: a scheduler of cooperative threads with absolute clocks,
a tree of nodes that describes each machine to a generic frontend, 19 shared processors, a loader,
and four house libraries.
It inherits the method that [R1-50](../nintendo/R1-50-bsnes.md) describes for bsnes and generalises it
for many machines.
Its Nintendo 64 core then leaves that method:
the CPU drives the other devices through a catch-up loop and an event queue,
two recompilers sit beside their interpreters, the signal processor runs at the low level only,
and a bundled copy of paraLLEl-RDP is the only renderer.
It works because chips are written once as straight-line code and reused,
and because Nintendo 64 work is checked against n64-systemtest,
a suite whose successor the [survey][s-n64-tests] records with hardware as its oracle (secondary).

Four points matter most to Rustalgia.
The first is timing: the project says that higan's model could not carry its newer systems,
so one tree holds two timing models, and what generalised was the common clock unit, not the coroutines.
The second is state: progress kept on thread stacks gives exact rewind inside one run and save states
that the project lead says are not safe to rely on across versions.
The third is testing: no workflow runs a test, one suite gave 1 failure or 40 by build type,
and the open emulators generate each other's test vectors.
The fourth is legal: the tree holds 55 firmware images whose origin no prose states,
bar one release note of 2022 on the MSX2 images, and decryption code and an arcade database derived from MAME.
None of it may be copied, and the practice is no precedent.

## Scope

- Examined: ares at commit `1875ec6ec4942e162b1ac84ed482dc8d960ed69f` of branch master, committed 2026-11-29,
  six months after its last release, v148 of 2026-05-30.
  Everything was read on 2026-12-01.
  The shared framework and the Nintendo 64 core are studied in depth,
  and the other cores only for what the sharing shows.
- Kinds of source: code and its comments, the README and licence file, the in-tree debugger readme, CI workflows,
  release notes, issues and pull requests, GitHub metadata, the project's site,
  and the READMEs of three SingleStepTests sets.
  Published results only: nothing was built or run.
  The wiki was not opened.
- Licence and tier: ISC with a BSD-3-Clause section for parts derived from MAME, and open tier,
  as the [SNES survey][s-snes] and the [register][register] record.
  The code was read, apart from the closed paths below, and nothing is copied or ported.
  Every description of ares's internals here was written after reading the implementation.
  Of higan, only repository metadata was used.
- Not examined, because [ADR 0006][adr6] closes replacement system software and the register closes decryption code,
  per-game data, bundled firmware, and unevaluated third-party code:
  - MAME-derived or arcade: `ares/ng/cartridge/board` except its base and plain ROM board files;
    `ares/fc/cartridge/board/vs/protection.*`; `mia/medium/mame.*`, `arcade.*`, and `neo-geo.*`; `tools/mamedb`;
    `scripts/update-arcade-rom-db.sh`; and `ares/n64/aleck64/game-config`.
  - Game data: `mia/Database`, and `mia/medium/nintendo-64.*` and `mega-drive.*`.
  - Firmware and boot: `ares/System`, `mia/Firmware`, `ares/n64/pif/hle.*`, and `ares/n64/cic`.
  - Frontend: `desktop-ui/emulator` except its base files, and `desktop-ui/settings/firmware.*`.
  - Third-party code: `thirdparty`.
  - These are code spans, not links, because a reader bound by ADR 0006 must not open them.
    What they hold is described from prose, names, and sizes only.
- Not opened, though open: the bundled paraLLEl-RDP under `ares/n64/vulkan/parallel-rdp`;
  the rest of `ares/n64/rdp` and of `ares/n64/pif`; `nall/nall/recompiler/amd64`;
  and the four binary test programs under `tests/i8080/tests`.
- Skipped inside open files, under the hazard rule of ADR 0006 (research log).
  A code span in this list is an open file that supports no other claim here.
  - [`n64/cpu/cpu.cpp`][a-n64-cpu] L206-L229: power-on register values that may stand in for boot state; seen,
    and nothing recorded.
  - [`ppu-performance/ppu.cpp`][a-sfc-perf] L157-L171: a list of titles; only its existence is recorded.
  - [`vulkan.cpp`][a-vulkan] L85-L90: a table of RDP command lengths, left out as a listing.
  - [`medium.cpp`][a-medium]: scanned for structure; the database lookup at L93-L170 is reported by purpose.
  - [`super-famicom.cpp`][a-mia-sfc], read through a keyword filter: L565-L576, a special case for one title,
    and L763-L880, detection of firmware appended to a ROM image, were not read.
  - [`i8080.cpp`][a-t-8080] L17-L33 and L55-L62: a stand-in for two entry points of a home computer's operating system,
    inside a test harness; described in one clause.
  - [The debugger readme][a-gdb] L141-L226 was not read, and no code example in it is used.
  - [`fds.cpp`][a-fds] and `mia/medium/famicom-disk-system.cpp` were read by keyword filter only;
    no BIOS handling was seen.
  - Four system files, for the Super Famicom, Mega Drive, PC Engine, and Nintendo 64,
    were searched for their option handlers only.
  - No section that reimplements a BIOS, firmware, or system software, and no key or firmware data,
    was met in the files opened.
- Not opened from [issue 2509][i-2509]: its body attaches the reporter's own homebrew test program,
  and links that program's source and chat messages.
  Only the issue text was read; it is linked because it holds no commercial game.
- How the claims were checked: four evidence gatherers each read one area, fetching files one at a time.
  The writer wrote from their reports alone.
  Three independent verifiers, who saw only the note, then checked it,
  and a fix pass fetched each disputed source again and applied their findings.
  The fix pass also recounted the commit figures from the saved list.
- Reading the markers: a claim that cites a linked file, with no marker, was read in that file at the commit above,
  and one that cites a page, an issue, or a pull request was read in that text.
  Other claims carry the markers of the [research guide][guide].
  Counts "from the listing" were made on a saved file listing of the commit and are (observed).

## Architecture

### Parts and the boundary

The [README][a-readme] (L72-L81) names seven parts.
By files (counted from the listing): the cores and shared components 2,174, the GUI toolkit hiro 795,
third-party code 258, the standard-library replacement nall 238, the loader mia 156, the frontend 119,
the host driver layer ruby 38, and the coroutine library libco 14.
There is no docs folder.

```mermaid
flowchart TD
  UI["desktop-ui: generic frontend, one object per system"]
  GUI["hiro: GUI toolkit"]
  HOST["ruby: host video, audio, and input drivers"]
  MIA["mia: loader, game databases, bundled firmware"]
  TREE["Node tree and eleven frontend callbacks"]
  SCHED["Shared scheduler on libco coroutines"]
  CORES["The other cores, on the shared scheduler"]
  N64["Nintendo 64 core: CPU-driven loop and event queue"]
  COMP["Shared components: 19 processors and other chips"]
  RDP["paraLLEl-RDP, bundled, on Vulkan"]
  UI --- GUI
  UI --- HOST
  UI --- MIA
  UI --- TREE
  TREE --- CORES
  TREE --- N64
  SCHED --- CORES
  COMP --- CORES
  COMP --- N64
  N64 --- RDP
```

**Shared layer.**
The layer under every core is 80 files: scheduler and thread, the node tree, memory and debug helpers,
and the platform interface.
A component library of 278 files holds 19 processors and shared sound, video, memory, clock, and SCSI chips
(counted from the listing).
There are 20 core folders.
The Nintendo 64 folder is the largest, with 345 files, of which 188 are the bundled renderer;
the Saturn folder is a five-file stub.
The [site][s-home] marks eight systems Experimental, among them the PlayStation, and says such systems "are supported,
but are not yet recommended for everyday use".

**The boundary is a tree.**
A core exposes a list of the machine variants it can be and a call that builds one ([`n64.hpp`][a-n64-hpp], L44-L46).
The root node carries seven operations: title, run, power, save, unload, serialise, and unserialise
([`node/system.hpp`][a-node-system], L1-L29).
Everything else is found by walking the tree: ports and peripherals, screens, audio streams, inputs, settings,
and debugger views ([`node/node.hpp`][a-node], L1-L46).
The frontend supplies one object with eleven callbacks, among them node attached and detached, the files for a node,
a video frame, audio ready, an input poll, and a cheat lookup ([`platform.hpp`][a-platform], L16-L28).
A screen or stream becomes known to the frontend when its node is attached,
so one frontend serves every core without screens of its own for each (inference).
Nodes are found by name and cast at run time
([`node/object.hpp`][a-object], L112-L135), so a misspelt name fails at run time (inference).

**State is global for each core.**
Each core is a namespace of global chip objects with its own copy of the scheduler,
so a process holds at most one machine of each kind (inference), as [R1-50][b-parts] found for bsnes.
The Nintendo 64 core includes the Game Boy core to reuse its cartridges for the Transfer Pak (`n64.hpp`, L38-L41).

**Loader and frontend.** mia turns a file, a ZIP, or a folder into a "pak", a virtual directory of named files,
which the core receives through a frontend callback ([`pak.cpp`][a-pak]; [`ui platform.cpp`][a-ui-platform], L25-L27).
The [about page][s-about] calls mia "a game analyzer driven by databases and heuristics".
A game's description is looked up in a database by SHA-256
([`medium.cpp`][a-medium], L93-L142),
and the heuristics are the fallback (inference). mia includes the core layer's header
([`mia.hpp`][a-mia-h], L25),
and the frontend keeps one object for each system
(from file names in the listing; those files are closed),
so a system's definition is spread over core, loader, and frontend (inference).
Emulation runs on a worker host thread apart from the GUI ([`program.cpp`][a-program], L66-L110).

### Time and synchronisation

[R1-50][b-time] describes the bsnes scheduler; this section records what differs.

| Point | bsnes (R1-50) | ares shared scheduler |
|---|---|---|
| Clock | signed counter for each chip, relative to the CPU | unsigned 64-bit absolute clock for each thread |
| Hub | the CPU; no comparison between two other chips | none; any thread compares with any other |
| Rates | cross-multiplied frequencies, exact | a scalar for each thread, truncated |
| Registry | fixed list | threads register and leave at run time |
| Thread stack | 32 KiB | 128 KiB on a 64-bit host (calculated) |

**Common unit.**
One emulated second is 2^63 - 1 units,
and a thread's step is its clock count times that constant divided by its frequency
([`thread.hpp`][a-thread-h], L4; [`thread.cpp`][a-thread], L31-L34 and L68-L70).
The division truncates: for a 21.5 MHz chip the rate error is below one part in 4 × 10^11 (calculated).
A thread synchronises with another by switching to it while the other's clock is behind, repeatedly,
because one switch "does not guarantee it will catch up before switching back" (L72-L91).
Ties are broken by offsetting each clock by the thread's identifier,
and the smallest clock is subtracted from all on each exit to the host
([`scheduler.cpp`][a-sched], L43-L61 and L101-L111).
The two scheduler files and their headers come to 350 lines.

**Granularity is each core's choice.**
The Famicom CPU steps and synchronises with every thread on each bus access
([`fc timing.cpp`][a-fc-timing], L1-L18; [`fc cpu.cpp`][a-fc-cpu], L44-L48).
The Super Famicom CPU synchronises peripherals after each step and forces the other chips at each scanline
([`sfc timing.cpp`][a-sfc-timing], L48-L60).
The PlayStation CPU accumulates cycles and synchronises when its write queue stalls or a countdown ends
([`ps1 cpu.cpp`][a-ps1-cpu], L227-L243; observed).

**The Nintendo 64 core does not use it.**
Its header leaves out the shared scheduler and defines a minimal record with a signed clock
([`n64.hpp`][a-n64-hpp], L63-L77).
The CPU runs until the video interface reports a refresh.
When it synchronises, it subtracts its elapsed time from the clocks of the video interface, audio interface, RSP, RDP,
and PIF, lets each run until it has caught up, and then steps a queue of 14 kinds of event
([`n64 cpu.cpp`][a-n64-cpu], L37-L47 and L83-L121; `n64.hpp`, L79-L97).
With the interpreter that happens after every instruction.
With the recompiler the CPU runs blocks up to a target: the smallest of a fixed cap, the time to the timer compare,
and the time to the next event, pulled in by a new interrupt or an earlier event (L128-L185).
The cap is 2048 times 2 clock units ([`n64 accuracy.hpp`][a-n64-acc], L9-L10).
[Pull request 2524][pr-2524], which introduced it, calls it "4096 cycles before synchronization";
those are the file's clock units, and the CPU file counts one CPU cycle as 2 units,
so the devices can lag by up to 2,048 CPU cycles (inference).
The pull request says the number "seems to be high enough to help with performance,
and low enough not to cause issues with eg RSP communication"; it does not say how the number was chosen.

**Why two models.**
The [about page][s-about] says ares was forked on 2020-03-25 to add the Nintendo 64 and the PlayStation,
which could not be emulated with higan's "cycle-accurate model".
A collaborator's chat message, relayed in [issue 2509][i-2509], adds:
"Ares emulates an infinitely fast RDP so there is no in between state" (lead).
[R1-22](../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md) found no prose on ares's scheduling;
this section supplies it.

### Processor execution

**Shared processors.**
Each is an abstract type whose owner supplies bus read and write and a few hooks, one call for each bus cycle
([`mos6502.hpp`][a-6502], L7-L17).
Only three processors have recompilers: the Nintendo 64 CPU, its RSP, and the SH-2 of the 32X (listing).
The PlayStation CPU is interpreted since v145, whose [notes][r-145] say "(Temporarily) Remove the recompiler:
one will be re-added once accuracy is more up to scratch".
The Super Famicom bus has a table entry for every 24-bit address, 80 MiB for each machine
(calculated in [R2-02](../../topics/techniques/R2-02-memory.md#how-the-studied-emulators-decode-addresses)).

**Recompiler layer.** nall wraps the sljit library thinly and declares support for x86-64, ARM64, 64-bit PowerPC,
and 64-bit RISC-V ([`generic.hpp`][a-generic], L5-L73); on another host the interpreter is selected.

**Switches.**
One 31-line file of compile-time constants sets the Nintendo 64 trade-offs:
recompiler or interpreter for the CPU and the RSP, the interleaving cap, address errors (on),
scalar or SIMD vector operations, the region lock (off), and the boot checksum check (on).
One "reference" constant, off as shipped, turns every accurate choice on ([`n64 accuracy.hpp`][a-n64-acc]).
The PlayStation core and the SH-2 have files of the same kind
([`ps1 accuracy.hpp`][a-ps1-acc]; [`sh2 accuracy.hpp`][a-sh2-acc]).
At run time the frontend offers only "Force Interpreter" ([`developer.cpp`][a-developer], L60-L64).

**Nintendo 64 CPU recompiler.**
The file opens with 224 lines of design notes ([`recompiler.cpp`][a-n64-rec]), on which this paragraph rests.

- Generated code works on the same register, pipeline, and cache state as the interpreter,
  and rare cases call the interpreter's routines.
- Only code in main memory that agrees with the emulated instruction cache is compiled; the rest is interpreted.
- Main memory is cut into 4 KiB sections with one slot for each instruction word,
  and a slot holds a chain of block variants.
- A variant is valid for one "state key", which packs the processor state that code generation assumed:
  coprocessor enables, addressing width and privilege, endianness, floating-point rounding and exception enables,
  and watchpoint activity ([`cpu.hpp`][a-n64-cpu-h], L995-L1077).
  A block ends at an instruction that may change the key.
- Blocks are never linked: "Runtime cross-block branch chaining is intentionally disabled in this design." (L189).
  Every exit returns to the dispatcher, which lets the clock target be honoured (inference).
- A write marks a section dirty if a block covers the 32-byte line written,
  and a dirty section is emptied at its next lookup.
  Code memory is one 63 MiB buffer, and all blocks are dropped when under 1 MiB is free.
  These figures are outside the notes ([`n64 cpu.cpp`][a-n64-cpu], L231-L232; `recompiler.cpp`, L563; `cpu.hpp`, L986).

The recompiler's three files are about twice the size of the interpreter's five
(175 against 84 thousand bytes, counted from the listing).

**RSP.**
The interpreter models the issue of two instructions in one step ([`rsp.cpp`][a-rsp], L49-L86).
Recompiled blocks are identified by content: a hash of the instruction bytes, the pipeline state, and the start address.
A 64-bit mask, one bit for each 64 bytes of the 4 KiB instruction memory, invalidates table entries,
while compiled code stays in a hash set, so a program reloaded unchanged is not compiled again
(inference; [`rsp recompiler.cpp`][a-rsp-rec], L16-L30; [`rsp.hpp`][a-rsp-h], L615-L688).
The [v148 notes][r-148] report "significant performance gains" from rewriting both recompilers, with no figure.

### Video

**Paired renderers.**
Three chips have an accurate and a "performance" folder; only one pair is live.

- Super Famicom: the core's "Pixel Accuracy" option picks one ([`sfc system.cpp`][a-sfc-system], L19-L20).
  The accurate PPU steps through the line two master clocks at a time and outputs a pixel every four
  ([`ppu/main.cpp`][a-sfc-ppu], L60-L95 and L211-L221), so a register write lands at the dot where it happens.
  The fast one wakes once for each line and draws it whole at a fixed point
  ([`ppu-performance/ppu.cpp`][a-sfc-perf], L58-L78),
  and moves that point for eight titles named in the file (L157-L171).
  It skips drawing in run-ahead frames
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#renderer-designs-in-the-studies)) and keeps the bounds of 32
  sprites and 34 tiles, with no option to lift them
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#enhancements-and-the-hardware-path)).
  It draws on one cooperative thread, unlike bsnes's fast renderer, which [R1-50][b-video] records on host threads.
- PC Engine: the option handler always selects the accurate one, and a comment says the line renderer is too buggy
  ([`pce system.cpp`][a-pce-system], L24-L27).
- Mega Drive: the build file's primary list names only the accurate chip
  ([`md/CMakeLists.txt`][a-md-cmake], L12-L30),
  the fast folder appears only among included files (L207-L226), and the core's option handler offers no renderer choice
  ([`md system.cpp`][a-md-system], L36-L46),
  so it is dormant (inference); the [v123 notes][r-123] had made the accurate one the default.

The [v127 notes][r-127] say higan always used the accurate profiles and ares the fast ones,
and exposed the choice as a "Pixel Accuracy" setting, off by default; the default at the commit was not read.

**Nintendo 64.**
There is no software RDP at this commit.
The RDP offers each command list to the Vulkan renderer; without it the handlers for drawing commands are empty,
and only the full-sync command acts, by raising the interrupt ([`render.cpp`][a-rdp], L47-L54 and L557-L707).
The status text says "Vulkan Disabled: No RDP rendering support" ([`vulkan.cpp`][a-vulkan], L60-L70).
A software scan-out in the video interface still shows what the CPU itself drew ([`vi.cpp`][a-vi], L165-L215).
The v127 notes announced MAME's RDP as a fallback; the file read holds none.

One interface file embeds paraLLEl-RDP.
It gives the renderer the emulated RAM as host memory, queues command words and passes whole commands,
waits at a full-sync command until the renderer has caught up, forwards writes to video registers,
and requests scan-out asynchronously at vertical start (`vulkan.cpp`, L82-L224).
The core's option handler sets 1, 2, or 4 times native size
([`n64 system.cpp`][a-n64-system], L27-L29);
the interface file also accepts 8 (L238-L242),
and a comment says read-back stays at native scale on purpose (L246-L249).
A validation hook reports a state that would hang hardware.
Issue 2509, open, reports that the renderer's own state is not part of a save state.

**PlayStation.**
A software renderer in one file draws into 1 MiB of video RAM on a second host thread, fed by a queue.
Its timing figures come from one published test and are, by its comments, off by a factor of three elsewhere,
and the routine that holds them is switched off: it returns a constant,
under a comment that overhead timing is not emulated for now ([`renderer.cpp`][a-ps1-gpu], L737-L746 and L835-L887).

**Shared presentation.**
A core writes native colour codes into a screen node.
That node, on its own host thread, converts them through a palette built from the core's colour function, deinterlaces,
blends, rotates, crops, and calls the frontend, at most one frame behind ([`screen.cpp`][a-screen], L231-L496).
Host drivers are Direct3D 9, OpenGL, and Metal, and shaders load through librashader when it is present (observed).

### Audio and pacing

Each sound source is a stream node with its own rate.
Samples pass the core's filters, a sixth-order low-pass where the source rate is at least twice the output rate,
and a cubic resampler with a history of four samples
([`stream.cpp`][a-stream], L11-L127; [`cubic.hpp`][a-cubic], L8-L27).
The frontend emits a frame only when every stream has one, sums them, and sends two channels to the driver
([`ui platform.cpp`][a-ui-platform], L197-L234).
Streams stay aligned without timestamps, and a stream that stopped would hold the others back (inference).

SDL 3 is the only audio backend at this commit; [R1-50][b-audio] counts eleven in bsnes.
Blocking output paces the emulator, and the options offer synchronisation to audio, recommended, or to video, never both
([`options.cpp`][a-options], L5-L31);
but the handler for leaving fast-forward turns both on,
and on macOS Metal with a variable-refresh screen video timing is corrected
([R2-07](../../topics/techniques/R2-07-sync-and-latency.md#corrections-to-the-studies)).
A flag for dynamic rate control is stored, but the output routine does not use it
([`ruby audio.cpp`][a-ruby-audio], L67-L126; observed),
so nothing corrects audio drift when video paces the emulator (inference), where bsnes steers its buffer.
The site's [home page][s-home] still advertises "Dynamic Rate Control" and says "You can now synchronize both audio
and video output at the same time"; the code at this commit does not.

### Save states, rewind, and run-ahead

The method is that of [R1-50][b-states], with one synchronised mode and no stricter second one.

- **Synchronised states.**
  The scheduler runs the primary thread, then each other thread, to a safe point at the top of its main routine
  ([`scheduler.cpp`][a-sched], L71-L129).
  Time moves while saving, so the saved machine is not the machine at the instant asked for (inference).
- **Unsynchronised states** add a raw copy of each thread's stack ([`thread.cpp`][a-thread], L94-L116).
  They are exact and valid only within one run (inference, as in R1-50).
  Rewind keeps 10 to 320 of them in memory, one every 20 to 120 frames, uncompressed
  ([`rewind.cpp`][a-rewind], L15-L39; [`options.cpp`][a-options], L67-L100).
  Run-ahead is fixed at one frame and, by its hint, "Removes one frame of input lag, but doubles system requirements";
  the option is disabled where the coroutine back end cannot copy its stacks (`options.cpp`, L35-L40).
- **The Nintendo 64 core** does not enter the synchronise mode when saving
  ([`n64 serialization.cpp`][a-n64-state], L3-L18); it has no coroutines to park (inference).
- **Versioning.**
  A state begins with a signature, the synchronised flag, a 16-byte version string, and a description,
  and loads only on an exact match ([`sfc serialization.cpp`][a-sfc-state], L1-L42).
  The Super Famicom header also stores which renderer is in use, and a load fails on a mismatch.
  Each core has its own string: "v147", "v153", and "v165" for the Super Famicom, Nintendo 64,
  and PlayStation at this commit, while the last release is v148.
  There is no migration (inference).
  A comment notes that floating-point values are not portable across implementations
  ([`serializer.hpp`][a-serializer], L14);
  resampler state, which ares serialises
  ([R2-06](../../topics/techniques/R2-06-audio.md#resamplers-windowed-sinc-polynomials-and-pre-filters)), would be one
  such field (inference).
- **In practice.**
  The lead wrote in [issue 1809][i-1809]:
  "It is only safe to rely on save states if you don't intend to change emulator version".
  A contributor there says states of cores that no longer change have loaded across many versions.
  [Pull request 2428][pr-2428] describes crashes when a state is loaded after a relaunch,
  and eleven pull requests whose titles name serialisation mostly add a missed field or raise a version (titles only).
  The frontend keeps an undo file for each save and each load ([`states.cpp`][a-states]).

### Games, firmware, and storage

**What the closed parts are, from names and prose.**
`ares/System` holds 16 firmware images and `mia/Firmware` 39, 55 in all (counted from the listing).
By folder name they cover Game Boy and Color boot ROMs, MSX and MSX2 BIOS, Mega Drive and 32X boot ROMs,
Nintendo 64 boot and lock-out chip images, WonderSwan boot ROMs, thirteen Super Famicom files for the sound unit,
coprocessors, and Super Game Boy, and ZX Spectrum ROMs.
The [licence file][a-licence] and README say nothing of their origin
(searched the licence for "firmware", "bios", "boot", and "rom").
The one statement found is in the [v128 notes][r-128], of 2022,
which say MSX2 support "will still use C-BIOS for the time being";
whether the images at this commit are still C-BIOS was not established.
The same notes say an MSX1 BIOS must be supplied by the user,
yet the listing shows an image of 32 KiB in the MSX folder too, which no prose read explains.
`mia/Database` holds 11 files of about 4 MB,
the largest an arcade database of 2.4 MB that the licence file calls "generated from MAME machine data".

**Answers to the surveys' questions.**

- [SNES survey][s-snes-open], coprocessor HLE: ares has none.
  Its coprocessor folders are low-level chip models, with no counterpart of bsnes's five HLE folders (listing).
  The loader appends a bundled chip image when the ROM has none and no file sits beside it
  ([`super-famicom.cpp`][a-mia-sfc], L39-L58 and L86-L89).
  So ares neither asks the user for chip firmware nor falls back to HLE: it ships the images,
  where bsnes ships some and offers HLE for others ([R1-50][b-hle]).
- SNES survey, the Famicom Disk System BIOS: not bundled (listing), and the loader supplies no file
  ([`mia famicom.cpp`][a-mia-fc]), so the user supplies it (inference).
  No prose read says so.
- [Nintendo 64 survey][s-n64-ares], cartridges: confirmed.
  The loader adds three bundled images to the pak, two of them the regional boot images, and asks for nothing
  ([`mia nintendo-64.cpp`][a-mia-n64], L7-L14).
  The open boot-controller file loads the region's image ([`pif.cpp`][a-pif]), for the CPU to execute (inference),
  and the controller's behaviour is in the closed high-level file (from its name).
  Whether a low-level path can be selected was not established from open files.
- Nintendo 64 survey, 64DD: confirmed.
  The loader fails unless the user supplies the drive's boot ROM ([`mia nintendo-64dd.cpp`][a-mia-dd], L7-L18).
- [Game Boy survey][s-gb], Super Game Boy: the user loads the Super Game Boy cartridge image with a Game Boy game
  (README, L61-L65).
  The Game Boy side is ares's own core, not SameBoy, and its 256-byte boot ROM is bundled (listing).
- Not bundled, so user-supplied (inference from the listing): Game Boy Advance, PlayStation, Mega CD, PC Engine CD,
  Neo Geo, and ColecoVision firmware.

**Storage.**
On a save, the Super Famicom core writes save memory, coprocessor RAM, and clock chips into the pak
([`sfc save.cpp`][a-sfc-save], L1-L14).
The frontend saves on unload ([`emulator.cpp`][a-ui-emu], L266-L268) and, as an option, every 30 seconds
([`program.cpp`][a-program], L114-L121).
A BPS or IPS patch beside the ROM is applied in memory at load ([`pak.cpp`][a-pak], L27-L85).
A disc is presented whole in memory as 2448-byte sectors,
built from a CUE sheet or a CHD and loaded on a background thread
([`cdrom.hpp`][a-cdrom], L44-L346): about 800 MB for a full CD (calculated).

### Tests and published results

**In the tree.**
`tests` holds four harnesses that build one shared processor against a flat memory (16 files, listing).

- ARM7TDMI: runs a SingleStepTests set and compares registers, the pipeline, and every bus transaction in order.
  It skips eight groups of cases that its author judges wrong in the set, each with a reason,
  and does not compare the carry flag after a multiply; two comments say the real behaviour needs testing on hardware
  ([`arm7tdmi.cpp`][a-t-arm], L185-L292).
- 68000: the same kind of set; registers, prefetch, cycle count, and final memory.
  Address-error cases are skipped as not implemented ([`m68000.cpp`][a-t-68k], L96).
- Intel 8080: runs four exerciser programs stored in the tree and prints their output,
  with a stand-in for the exit and console calls of the computer they were written for ([`i8080.cpp`][a-t-8080]).
  It checks nothing itself, and the programs carry no note of origin (listing).
- ARMv6-M: its own table of expected decodings, and a check that disassembly causes no bus access or clock step
  ([`armv6m.cpp`][a-t-v6m], L254-L263).

Four of 19 processors have a harness, and nothing covers video, audio, timing, states, or a whole system
(listing searched for "test").

**Continuous integration.**
Fourteen configurations are built: three primary ones for release, on Windows x64 and ARM64 and macOS,
and eleven more on Windows, Ubuntu, and FreeBSD ([`build.yml`][a-ci-build]; [`build-aux.yml`][a-ci-aux]).
No workflow or build script runs a test (searched for "test").
The README calls the nightlies "Automated, untested builds" (L19).

**Published results.**
The [v128 news][n-128], of 2022, reports n64-systemtest: "Tests: 563.
Failed: 3.
Success rate: 99%.
Skipped 5 tests."
No later release note gives a figure
(searched the 34 release notes for "systemtest"; only v128 matches;
the 34 are the 30 of "Project history and practice" plus v115, v117, v118, and the nightly,
counted from the [releases][rel] list on 2026-12-04); the later news posts were not all read.
A user reports in [issue 2005][i-2005], open since 2025-05-08,
that a release build failed 1 of 3,650 base tests of n64-systemtest 2.1.0 and a debug build 40,
described as rounding failures, the three shown being conversions to integer, with the suite's timing groups off.
The result changed with the compiler's optimisation level (inference).
Pull request 2524 asked testers to verify the suite and named host floating-point corner cases as its worry.
The site has no results page.

**Compatibility.**
The [list][s-compat] is a record of four grades (Completable, In-Game, Starts, Nothing) and an Untested class.
As fetched: Nintendo 64, 822 of 903 titles completable; SNES, 3,107 of 3,108; PlayStation,
301 of 8,870 with 8,561 untested.
The Nintendo 64 figure includes titles graded Completable with an Unverified badge,
expected to be completable but not played through
([R2-15](../../topics/techniques/R2-15-verifying-accuracy.md#compatibility-lists)).

**Third-party results.**
The [Game Boy Advance survey][s-gba] records another project's table for ares v137,
strong on memory and weak on timers (secondary).
The [Game Boy survey][s-gb] records 1 of 97 Mooneye tests in a shootout (secondary),
against 1,572 of 1,603 titles completable on ares's own list;
whether the core or the shootout's harness fails is not established.
A user reports 106 of 131 AccuracyCoin tests in [issue 2275][i-2275],
and the [SNES survey][s-snes-tests] records 123 of 147 AccuracyCoin tests from a wiki table
(lead; a different version of the suite, not comparable).

**ares as an oracle.**
Three SingleStepTests sets were generated from ares cores: [sm83][sst-sm83], [z80][sst-z80], and [r3000][sst-r3000].
The sm83 README says: "These tests were created by translating Ares' SM83 core, but they're probably not perfect."
The z80 README records that making the set found bugs in ares. ares's own two harnesses consume sets generated from
NanoBoyAdvance and MAME (register; secondary).
The open emulators check each other in a ring, and only programs verified on consoles break it (inference).

**Debugger.**
A GDB server in nall is designed not to disturb emulation: reads cause no exceptions and no cache flush,
"to make sure that games behave the same as if they were running without a debugger, down to the cycle"
([readme][a-gdb], L11-L13 and L50-L63).
A trace logger and a memory editor list whatever tracers and memories the loaded tree holds
([`tracer.cpp`][a-tracer], L22-L40; [`memory.cpp`][a-memory], L33-L36).

### Project history and practice

[R1-50][b-history] records the history before 2020.

- **Hand-over.** ares became a public project on 5 July 2021 with a new lead
  ([about page][s-about]);
  the first release under the new lead, v121a, is described in its notes as identical to Near's v121 with build fixes.
  About a third of the 4,343 commits predate the hand-over (calculated from the commit list).
- **Activity.**
  30 releases from v121a to v148, published by CI, and none in the six months before the commit ([releases][rel]).
  In the twelve months to 2026-12-01, 35 authors made 510 commits; four wrote 82 per cent,
  and the lead is the committer of 97 per cent (counted from the commit list).
  The credits in the notes of v124 to v128 put each core's work under one or two people
  (inference; the other notes were not read for credits).
- **Rules.**
  The README's contributing section is an invitation to a chat server.
  The tree has no contributing guide, changelog, or pull request template (listing),
  and issues 2509 and 2005 each relay a chat message, the first to answer a design question.
- **House libraries.**
  The toolkit, standard library, and host layer are 1,071 files beside 2,174 for the cores.
  [Pull request 2178][pr-2178], 260 files,
  calls itself "the first attempt to start migrating to proper standard C++ containers"
  and says its author could test lightly on one operating system.
  [Pull request 1686][pr-1686] replaced the build system to make ares "more approachable for new developers".
- **Sharing with higan.**
  Scripts pull four third-party trees in and push the four house libraries out
  ([`update-subtrees.sh`][a-subtrees]; [`push-subtrees.sh`][a-push]).
  In [pull request 246][pr-246] the lead wrote "There might be licensing concerns here due to higan being GPL
  and ares being ISC". higan's last push was 2025-09-01 (metadata).
- **Platforms.**
  Official binaries are for Windows and macOS only; Linux and FreeBSD are left to packagers ([download][s-dl]).
  The README says Windows is slower because its ABI needs more instructions for a context switch (L8).
- **Licence file.**
  It stacks ISC, the MAME section, and twelve further sections for bundled libraries and headers.
  The MAME section reads: "Portions of the ROM decryption code are derived from MAME source files licensed under the BSD
  3-Clause License.
  The arcade database is generated from MAME machine data." (L22-L24).
  It names no file.
  It has no entry for the bundled paraLLEl-RDP, which carries its own licence in its folder, or for SDL
  (searched the file for "parallel", "granite", "volk", "sdl", and "sse2neon").

### Corrections and additions to the surveys

- [Saturn survey](../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md): it says ares has no Saturn.
  The tree holds a stub of five files with an empty run step
  ([`saturn system.cpp`][a-saturn]), and [issue 781][i-781] calls it a skeleton.
- The tables of the [Game Boy][s-gb], [NES and SNES][s-snes], [Nintendo 64][s-n64-ares], [PlayStation][s-ps1],
  and [Sega](../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md) surveys list Linux as a platform;
  the project ships no official Linux binary.
  The [Game Boy Advance survey][s-gba] already says so.
- The [PlayStation survey][s-ps1] is confirmed: no recompiler since v145, and v148 moved the core onto libco threads.
- The register's note on ares names MAME-derived code only; the licence section covers the arcade database too.
- The [home-computer survey](../../topics/systems/other/R1-27-home-computers-family.md)
  and the [survey of other consoles](../../topics/systems/other/R1-26-other-consoles-family.md) need no change.

## What works well

- **A small generic time layer.**
  Absolute clocks in one unit let any chip synchronise with any other without knowing what it is,
  in 350 lines shared by the cores other than the Nintendo 64 ([`scheduler.cpp`][a-sched]; [`thread.cpp`][a-thread]).
  Four cores read show its use; for the rest it is assumed from the folder count (inference).
- **A machine described as data.**
  The frontend walks a tree for screens, streams, inputs, ports, settings, and debugger views,
  so a new core needs no frontend screens of its own ([`node/node.hpp`][a-node]; [`platform.hpp`][a-platform]).
- **Chips written once.**
  Shared processors and chips are reused across systems.
  The notes of v122 to v124 ([releases][rel]) credit fixes to a shared video chip that each improved three systems,
  and v122 one fix to the shared Z80 that cured an audio fault on the Neo Geo Pocket.
- **The interpreter stays the reference.**
  The Nintendo 64 recompiler shares the interpreter's state, calls its routines for rare cases,
  and falls back to it for code it cannot cache; state-key variants remove mode checks without stale assumptions
  (design notes of [`recompiler.cpp`][a-n64-rec]).
- **Shared presentation and audio.**
  Cores emit colour codes and raw streams, and one screen stage and one gated mixer serve every system
  ([`screen.cpp`][a-screen]; [`ui platform.cpp`][a-ui-platform]).
- **A hardware-backed suite in the loop.**
  [Pull request 2560][pr-2560] cites a new n64-systemtest case as its check,
  and [pull request 2524][pr-2524] asks testers to run the suite.
  The [Nintendo 64 survey][s-n64-tests] records the suite's successor with hardware as its oracle (secondary).
  The suite prints a count, so a regression is a number.
- **Bus-level comparison, with written exclusions.**
  The ARM7TDMI harness checks every transaction
  and records, case by case, why it rejects part of its suite ([`arm7tdmi.cpp`][a-t-arm]).

## What works poorly

- **One timing model did not fit every system.**
  The project says so on its [about page][s-about]; the Nintendo 64 core left the shared scheduler,
  so two timing models and two thread records live in one tree.
  The cap that bounds device lag is justified only as one that "seems to be high enough to help with performance,
  and low enough not to cause issues with eg RSP communication" ([pull request 2524][pr-2524]).
- **Save states are neither durable nor, on disk, exact (inference).**
  In the cores on the shared scheduler, progress sits on coroutine stacks; field lists are kept by hand,
  and the version test is an exact match for each core.
  The lead advises against relying on states across versions ([issue 1809][i-1809]).
- **No automated test of behaviour.**
  CI compiles 14 configurations and runs nothing; one published count dates from 2022,
  and a user found results that change with the build type ([issue 2005][i-2005], open for almost 19 months).
- **Renderers: second ones decay, and one has no fallback.**
  Of three fast renderers one is dormant, one is forced off as buggy,
  and the live one carries a list of titles and a flag in the state header
  ([`sfc serialization.cpp`][a-sfc-state], L15 and L37).
  The [v144 news][n-144] records fixes for bugs that occurred only with pixel accuracy off,
  in the Game Boy Advance core, a fourth fast path that this note did not read.
  Without Vulkan the Nintendo 64 shows nothing the RDP draws, and the renderer's state is outside save states
  ([issue 2509][i-2509]).
- **Global state.**
  Each core's chips are global objects, so a process holds at most one machine of a kind (inference).
- **House libraries and a single merger.**
  A private toolkit and standard library are over a quarter of the tree (calculated),
  and [pull request 2178][pr-2178] has begun to replace parts.
  One person is the committer of 97 per cent of changes
  (counted from the commit list), and design questions are answered by relaying chat messages into issues (issue 2509).
- **Unstated provenance.**
  55 firmware images ship under a licence file that names no file and says nothing of their origin;
  the only origin found in prose is C-BIOS for the MSX2 images, in the v128 notes of 2022.
  If the images are the makers' originals, an ISC notice cannot license them (inference);
  this is a legal risk that the project carries.

## Implications for Rustalgia

These are recommendations for the owner, who decides.
Roadmap items are those of the [research roadmap][phase2].

- **Timing (R2-03).**
  Recommended: absolute clocks in one common unit, with an event queue and catch-up, and no coroutine stacks.
  The common unit is the part of ares's scheduler that generalised,
  and the catch-up loop is what its most demanding core, the Nintendo 64, chose.
  The alternative, cooperative threads for every chip, gives shorter cores
  (inference from the [README][a-readme], L8,
  which credits avoiding state machines with cores of "half the amount of code, but slower"),
  at the cost recorded under states and speed.
  Each system should choose its own granularity over the shared layer.
- **Boundary (R2-10).**
  Recommended: describe a machine as a tree of typed parts that a generic frontend walks,
  with the kinds checked at compile time, and with no process-wide state, so that two machines fit in one process.
- **Processor (R2-01, R4-08).**
  Recommended: an interpreter as the reference, a recompiler that calls it for rare cases,
  a slice bounded by the next scheduled event and not only by a fixed cap,
  and accuracy choices selectable at run time so that tests can compare them.
  Apart from a run-time choice of interpreter or recompiler, ares's switches are fixed at compile time,
  so its other accuracy choices cannot be compared in one binary (inference).
- **Save states (R2-08).**
  Recommended: explicit state that is exact at any instant; a version for each core apart from the program's,
  as ares has, with a migration path, which it lacks; field lists derived mechanically;
  and a snapshot hook required of every renderer. ares shows the other three failing where they are absent.
- **Video and audio (R2-04 to R2-07).**
  Recommended: one shared screen stage and one stream type with an all-ready gate, as ares has; real rate control,
  which ares lacks at this commit; one renderer for each chip unless a second is tested as hard;
  and a software path behind any hardware renderer.
- **Verification (R2-15, R4-10).**
  Recommended: tests in CI from the first core; every processor buildable alone against a flat bus,
  compared at bus level; the oracle of every suite recorded,
  with emulator-generated sets used for regression and console-verified programs for acceptance;
  a checked-in list of excluded cases with reasons; runs in debug and release builds on each host architecture;
  and a results table regenerated by CI.
- **Firmware, data, and practice (R2-12, R4-04).**
  Recommended: ship no firmware and no MAME-derived table, ask the user as ares does for the 64DD,
  record the provenance of every data file, use the ecosystem's libraries instead of house ones,
  and write down who merges and where decisions are recorded.

## Open questions

- Does the Game Boy core or the shootout's harness cause the score of 1 of 97 Mooneye tests?
  Only a run can tell; the headless runner of [R5-05][phase5] would answer it.
- How does ares score on n64-systemtest's timing groups, in the shipped and the reference configuration?
  No figure is published; a run in phase 5, with R5-05, would answer it.
- Where do the 55 bundled firmware images come from?
  No prose says, apart from the v128 notes of 2022, which name C-BIOS for the MSX2 images,
  and the images are not to be opened; only a statement from the project would answer it.

## Sources

Every source was read on 2026-12-01. ares's files are fixed by commit `1875ec6ec4942e162b1ac84ed482dc8d960ed69f`.
The closed paths named in Scope are not sources and are not listed.

Repository notes and files:

- [R1-50, the bsnes study](../nintendo/R1-50-bsnes.md); the surveys [R1-10][s-gb], [R1-11][s-gba], [R1-15][s-snes],
  [R1-16][s-n64], [R1-18][s-ps1], [R1-22](../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md),
  [R1-23](../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md),
  [R1-26](../../topics/systems/other/R1-26-other-consoles-family.md),
  and [R1-27](../../topics/systems/other/R1-27-home-computers-family.md); the [research guide][guide]; [ADR 0006][adr6];
  the [research roadmap][phase2]; and the [source register][register].
- Cited by later corrections: [R2-02](../../topics/techniques/R2-02-memory.md),
  [R2-04](../../topics/techniques/R2-04-video-2d.md), [R2-06](../../topics/techniques/R2-06-audio.md),
  [R2-07](../../topics/techniques/R2-07-sync-and-latency.md),
  and [R2-15](../../topics/techniques/R2-15-verifying-accuracy.md);
  the [releases][rel] list was read again on 2026-12-04.

ares repository, [ares-emulator/ares][a-repo]:

- Documents: [README][a-readme]; [licence file][a-licence]; [debugger readme][a-gdb], L1-L140.
- Shared layer: [`node/system.hpp`][a-node-system]; [`node/node.hpp`][a-node]; [`node/object.hpp`][a-object];
  [`platform.hpp`][a-platform]; [`thread.hpp`][a-thread-h]; [`thread.cpp`][a-thread]; [`scheduler.cpp`][a-sched];
  [`screen.cpp`][a-screen]; [`stream.cpp`][a-stream]; [`serializer.hpp`][a-serializer]; [`generic.hpp`][a-generic];
  [`cdrom.hpp`][a-cdrom]; [`cubic.hpp`][a-cubic]; [`mos6502.hpp`][a-6502]; [`sh2 accuracy.hpp`][a-sh2-acc].
- Nintendo 64 core: [`n64.hpp`][a-n64-hpp]; [`accuracy.hpp`][a-n64-acc]; [`cpu.cpp`][a-n64-cpu];
  [`cpu.hpp`][a-n64-cpu-h] and [`recompiler.cpp`][a-n64-rec], in part; [`rsp.cpp`][a-rsp];
  [`rsp.hpp`][a-rsp-h] and [`rsp recompiler.cpp`][a-rsp-rec], in part; [`render.cpp`][a-rdp]; [`vulkan.cpp`][a-vulkan];
  [`vi.cpp`][a-vi]; [`pif.cpp`][a-pif]; [`serialization.cpp`][a-n64-state]; [`n64 system.cpp`][a-n64-system],
  option handler only.
- Other cores: [`fc timing.cpp`][a-fc-timing]; [`fds.cpp`][a-fds], by keyword; [`sfc timing.cpp`][a-sfc-timing];
  [`ppu/main.cpp`][a-sfc-ppu]; [`ppu-performance/ppu.cpp`][a-sfc-perf]; [`sfc serialization.cpp`][a-sfc-state];
  [`pce system.cpp`][a-pce-system]; [`md/CMakeLists.txt`][a-md-cmake]; [`ps1 cpu.cpp`][a-ps1-cpu], in part;
  [`ps1 accuracy.hpp`][a-ps1-acc]; [`renderer.cpp`][a-ps1-gpu]; [`saturn system.cpp`][a-saturn];
  [`fc cpu.cpp`][a-fc-cpu]; [`sfc save.cpp`][a-sfc-save]; and, for their option handlers only,
  [`sfc system.cpp`][a-sfc-system] and [`md system.cpp`][a-md-system].
- Loader, frontend, and host layer: [`pak.cpp`][a-pak]; [`medium.cpp`][a-medium], by structure;
  [`super-famicom.cpp`][a-mia-sfc], by keyword; [`mia famicom.cpp`][a-mia-fc]; [`mia nintendo-64.cpp`][a-mia-n64];
  [`mia nintendo-64dd.cpp`][a-mia-dd]; [`ui platform.cpp`][a-ui-platform]; [`program.cpp`][a-program];
  [`states.cpp`][a-states]; [`rewind.cpp`][a-rewind]; [`options.cpp`][a-options]; [`developer.cpp`][a-developer];
  [`ruby audio.cpp`][a-ruby-audio]; [`mia.hpp`][a-mia-h]; [`emulator.cpp`][a-ui-emu], L258-L272;
  [`tracer.cpp`][a-tracer]; [`memory.cpp`][a-memory].
- Tests, CI, and scripts: [`arm7tdmi.cpp`][a-t-arm]; [`m68000.cpp`][a-t-68k]; [`i8080.cpp`][a-t-8080];
  [`armv6m.cpp`][a-t-v6m]; [`build.yml`][a-ci-build]; [`build-aux.yml`][a-ci-aux]; [`update-subtrees.sh`][a-subtrees];
  [`push-subtrees.sh`][a-push].
- Records, through the GitHub API: the [releases list][rel] and the notes of [v123][r-123], [v127][r-127],
  [v128][r-128], [v145][r-145], and [v148][r-148]; issues [781][i-781], [1809][i-1809], [2005][i-2005], [2275][i-2275],
  and [2509][i-2509]; pull requests [246][pr-246], [1686][pr-1686], [2178][pr-2178], [2428][pr-2428], [2524][pr-2524],
  and [2560][pr-2560]; the repository record, the commit list, and the file listing at the commit above;
  and the repository record of higan-emu/higan.

ares's site, which shows v148 and no revision date:

- [Home][s-home]; ["About"][s-about]; [compatibility][s-compat]; [download][s-dl];
  news for [v128][n-128] and [v144][n-144].

Other projects, READMEs only, each at the head commit in its link: SingleStepTests [sm83][sst-sm83], [z80][sst-z80],
and [r3000][sst-r3000].

[guide]: ../../README.md#claim-status
[register]: ../../../../.claude/hooks/source-register.txt
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[s-snes]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#snes-and-super-famicom-emulators
[s-snes-open]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#open-questions
[s-snes-tests]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[s-n64]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md#recommendation
[s-n64-ares]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md#standalone-emulators
[s-n64-tests]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md#tests-and-published-results
[s-gb]: ../../topics/systems/nintendo/R1-10-game-boy-family.md#multi-system-emulators
[s-gba]: ../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[s-ps1]: ../../topics/systems/sony/R1-18-playstation-1-family.md
[b-parts]: ../nintendo/R1-50-bsnes.md#parts-and-the-boundary
[b-time]: ../nintendo/R1-50-bsnes.md#time-and-synchronisation
[b-hle]: ../nintendo/R1-50-bsnes.md#coprocessors-hle-and-built-in-firmware
[b-video]: ../nintendo/R1-50-bsnes.md#video
[b-audio]: ../nintendo/R1-50-bsnes.md#audio-and-frame-pacing
[b-states]: ../nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[b-history]: ../nintendo/R1-50-bsnes.md#project-history-and-governance
[a-repo]: https://github.com/ares-emulator/ares
[a-readme]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/README.md
[a-licence]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/LICENSE
[a-gdb]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/gdb/Readme.md
[a-node-system]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/system.hpp
[a-node]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/node.hpp
[a-object]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/object.hpp
[a-platform]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/platform.hpp
[a-thread-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/scheduler/thread.hpp
[a-thread]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/scheduler/thread.cpp
[a-sched]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/scheduler/scheduler.cpp
[a-screen]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/video/screen.cpp
[a-stream]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/audio/stream.cpp
[a-serializer]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/serializer.hpp
[a-generic]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/recompiler/generic/generic.hpp
[a-cdrom]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/vfs/cdrom.hpp
[a-6502]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/component/processor/mos6502/mos6502.hpp
[a-sh2-acc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/component/processor/sh2/accuracy.hpp
[a-cubic]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/dsp/resampler/cubic.hpp
[a-n64-hpp]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/n64.hpp
[a-n64-acc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/accuracy.hpp
[a-n64-cpu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/cpu.cpp
[a-n64-cpu-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/cpu.hpp
[a-n64-rec]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/recompiler.cpp
[a-rsp]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/rsp/rsp.cpp
[a-rsp-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/rsp/rsp.hpp
[a-rsp-rec]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/rsp/recompiler.cpp
[a-rdp]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/rdp/render.cpp
[a-vulkan]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/vulkan/vulkan.cpp
[a-vi]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/vi/vi.cpp
[a-pif]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/pif/pif.cpp
[a-n64-state]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/system/serialization.cpp
[a-n64-system]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/system/system.cpp
[a-fc-timing]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/fc/cpu/timing.cpp
[a-fc-cpu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/fc/cpu/cpu.cpp
[a-fds]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/fc/fds/fds.cpp
[a-sfc-timing]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/cpu/timing.cpp
[a-sfc-ppu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/ppu/main.cpp
[a-sfc-perf]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/ppu-performance/ppu.cpp
[a-sfc-state]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/system/serialization.cpp
[a-sfc-system]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/system/system.cpp
[a-sfc-save]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/cartridge/save.cpp
[a-pce-system]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/pce/system/system.cpp
[a-md-cmake]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/md/CMakeLists.txt
[a-md-system]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/md/system/system.cpp
[a-ps1-cpu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/cpu/cpu.cpp
[a-ps1-acc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/accuracy.hpp
[a-ps1-gpu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/gpu/renderer.cpp
[a-saturn]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/saturn/system/system.cpp
[a-mia-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/mia.hpp
[a-pak]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/pak/pak.cpp
[a-medium]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/medium/medium.cpp
[a-mia-sfc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/medium/super-famicom.cpp
[a-mia-fc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/system/famicom.cpp
[a-mia-n64]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/system/nintendo-64.cpp
[a-mia-dd]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/mia/system/nintendo-64dd.cpp
[a-ui-platform]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/platform.cpp
[a-program]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/program.cpp
[a-states]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/states.cpp
[a-rewind]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/rewind.cpp
[a-options]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/settings/options.cpp
[a-developer]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/settings/developer.cpp
[a-ui-emu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/emulator/emulator.cpp
[a-tracer]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/tools/tracer.cpp
[a-memory]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/tools/memory.cpp
[a-ruby-audio]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ruby/audio/audio.cpp
[a-t-arm]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/tests/arm7tdmi/arm7tdmi.cpp
[a-t-68k]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/tests/m68000/m68000.cpp
[a-t-8080]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/tests/i8080/i8080.cpp
[a-t-v6m]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/tests/armv6m/armv6m.cpp
[a-ci-build]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/.github/workflows/build.yml
[a-ci-aux]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/.github/workflows/build-aux.yml
[a-subtrees]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/scripts/update-subtrees.sh
[a-push]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/scripts/push-subtrees.sh
[rel]: https://github.com/ares-emulator/ares/releases
[r-123]: https://github.com/ares-emulator/ares/releases/tag/v123
[r-127]: https://github.com/ares-emulator/ares/releases/tag/v127
[r-128]: https://github.com/ares-emulator/ares/releases/tag/v128
[r-145]: https://github.com/ares-emulator/ares/releases/tag/v145
[r-148]: https://github.com/ares-emulator/ares/releases/tag/v148
[i-781]: https://github.com/ares-emulator/ares/issues/781
[i-1809]: https://github.com/ares-emulator/ares/issues/1809
[i-2005]: https://github.com/ares-emulator/ares/issues/2005
[i-2275]: https://github.com/ares-emulator/ares/issues/2275
[i-2509]: https://github.com/ares-emulator/ares/issues/2509
[pr-246]: https://github.com/ares-emulator/ares/pull/246
[pr-1686]: https://github.com/ares-emulator/ares/pull/1686
[pr-2178]: https://github.com/ares-emulator/ares/pull/2178
[pr-2428]: https://github.com/ares-emulator/ares/pull/2428
[pr-2524]: https://github.com/ares-emulator/ares/pull/2524
[pr-2560]: https://github.com/ares-emulator/ares/pull/2560
[s-home]: https://ares-emu.net/
[s-about]: https://ares-emu.net/about
[s-compat]: https://ares-emu.net/compatibility
[s-dl]: https://ares-emu.net/download
[n-128]: https://ares-emu.net/news/ares-v128-released
[n-144]: https://ares-emu.net/news/ares-v144-released
[sst-sm83]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/README.MD
[sst-z80]: https://github.com/SingleStepTests/z80/blob/ebe1875d48f374bcfd4b505d8eb8ee751568b5f7/README.MD
[sst-r3000]: https://github.com/SingleStepTests/r3000/blob/51e227447d0b93882a8f13c87c6cee72819efdd3/README.md
