---
title: Dolphin
subject: Dolphin
roadmap_item: R1-53
status: approved
date: 2026-11-30
---

# Dolphin

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [Parts and ownership](#parts-and-ownership)
  - [Threads and determinism](#threads-and-determinism)
  - [Time](#time)
  - [Processor and memory](#processor-and-memory)
  - [Video](#video)
  - [Audio and pacing](#audio-and-pacing)
  - [Save states, movies, netplay, and storage](#save-states-movies-netplay-and-storage)
  - [Tests and published results](#tests-and-published-results)
  - [Project history and practice](#project-history-and-practice)
  - [Comparison: Lazuli](#comparison-lazuli)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is what [Dolphin][d-repo] does, why it works, and what Rustalgia should learn from it.
The [family survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#summary) finds
that it is the GameCube and Wii emulator by every sign found, and the base of every popular fork and port.

Dolphin began closed in 2003, has been open since 2008, and holds 46,448 commits and 803 contributor entries.
Its open machine is a scheduler counted in cycles of the main processor's clock, an interpreter,
a cached interpreter and two hand-written recompilers for the PowerPC,
one GPU model shared by five hardware back ends and a software renderer, a low-level DSP, a granular audio mixer,
save states, input movies, and lockstep netplay.
Around it, the console's system software is replaced at a high level by code
that [ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier) closes to this study:
169 of the 698 files of the core, by name.
It works because every change is reviewed and built on many hosts,
because recorded GPU command streams are replayed on every change,
and because behaviour is checked on a console and the results are noted in comments beside the code they justify.

Four points matter most to Rustalgia.
The first is determinism: the fast mode runs the GPU on a free thread whose timing leaks into the game,
one project member said in 2016 that the resulting faults cannot be fixed, and a second,
deterministic path had to be added for movies and netplay.
The second is the test method: replay of a recorded command stream is cheap and exact,
but its oracle is Dolphin's own earlier output, and console results are not stored as data that a machine can compare.
The third is the cost of the design's age: 1,887 per-game settings files, two recompilers that do not agree bit for bit,
a save-state format whose one version number stands at 192, and global state still being removed.
The fourth is legal: a letter about its embedded keys and decryption was followed by the end of its Steam release
(the causal link is an inference),
its relicensing left ten contributors unreached, and [Lazuli][l-repo], the Rust emulator compared here,
ships copies of Dolphin's replacement DSP ROM.

## Scope

- Examined: Dolphin at commit `44a1e006d172b426c489581ee1c362b82438438d` of branch master, committed 2026-11-25; and,
  for the comparison, Lazuli at commit `87038b269b2f0068ba85028e809a62a3738272c1`, committed 2026-10-11.
  Sources gives the day each source was read, 2026-11-28 or 2026-11-30.
- Kinds of source: code and its comments; the README, the contributing guide, and a note under `docs`;
  pull request text and GitHub metadata; existing captures of the project's site at web.archive.org,
  because the site refuses scripted requests; the wiki; and the repository and "About" page of [FifoCI][f-repo].
  Published results only: nothing was built or run.
- Licence and tier: GPL-2.0-or-later and open tier,
  as the [family survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin)
  and the [register](../../../../.claude/hooks/source-register.txt) record.
  The code was read, apart from the closed paths below, and none was copied or ported.
  Every description of the internals of Dolphin or Lazuli in this note was written after reading the implementation.
  Of [hwtests][hwtests], which is walled, only the README was read.
- Not examined, because ADR 0006 closes replacement system software and the register closes key handling,
  bundled console data, the arcade board, and cheats.
  Below, `S` stands for `Source/Core` and `C` for `Source/Core/Core`.
  - System software: the folders `C/IOS`, `C/HLE`, and `C/HW/DSPHLE`; `C/Boot/Boot_BS2Emu.cpp`,
    `C/Boot/Boot_WiiWAD.cpp`, `C/Boot/AncastTypes.h`, `C/HW/EXI/EXI_DeviceIPL.*`, and `C/WiiUtils.*`;
    `docs/DSP` except its user's manual; and `Source/DSPSpy/util`.
  - Keys: `S/DiscIO/VolumeWii.*`, `VolumeWad.*`, `WiiEncryptionCache.*`, `NANDImporter.*`, and `NFSBlob.*`;
    `C/HW/WiiSave*.*`, `C/HW/WiimoteEmu/Encryption.*`, and `S/Common/Crypto/ec.*`.
  - Bundled data: `Data/Sys/GC`, `Data/Sys/Wii` and the title lists, `Data/Sys/totaldb.dsy`, `docs/WiiMote`,
    and `docs/gc-font-tool.cpp`.
  - Triforce: `C/HW/Triforce`, `C/HW/MagCard`, `C/HW/DVD/AMMediaboard.*`, `C/HW/EXI/EXI_DeviceBaseboard.*`,
    `C/HW/SI/SI_DeviceAMBaseboard.*`, and `Data/Sys/triforcetdb-en.txt`.
  - Patches and cheats: `Data/Sys/GameSettings`, `Data/Sys/codehandler.bin`, `docs/codehandler.*`, `docs/ActionReplay`,
    and `C/ARDecrypt.*`.
  - In Lazuli: the folder `crates/ipl-hle`, `crates/lazuli/src/system/ipl.rs`, `resources/dsp_rom.bin`,
    and `resources/dsp_coef.bin`.
  - Also closed and unopened: the wiki's page on audio emulation, `zaydlang/beanwii`, and the homebrew library libogc.
  - These are code spans, not links, because a reader bound by ADR 0006 must not open them.
    What the closed parts do is described from prose and from file names only.
- Not opened as a precaution, though open: `C/Boot/Boot.cpp` and `C/BootManager.cpp`; `C/HW/Sram.*`,
  `C/HW/EXI/EXI_DeviceMemoryCard.*`, `C/HW/GCMemcard/GCMemcard.cpp`, and `C/SysConf.*`;
  the function signature database under `C/PowerPC`; the 4 files of `Source/UnitTests/Core/IOS`,
  the 2 of `Source/UnitTests/Common/Crypto`, and 8 DSP program fixtures under `Source/UnitTests/Core/DSP`;
  `Source/DSPSpy/mem_dump.h`, which a gatherer took for a dump of DSP memory from a console,
  from a comment in a file it did not name
  (research log), and `Source/DSPSpy/gba.txt`; and everything under `Externals`.
  In Lazuli: `crates/lazuli/src/system/os.rs`, `crates/lazuli/src/system/exi.rs`, `crates/disks/src/apploader.rs`,
  `crates/app/src/windows/threads.rs`, and the 141 `.bin` files and `file.rs` under `crates/dspint/zayd-tests`.
- Skipped inside open files, under the rule that a section which stands in for or describes system software,
  or which handles ROM images, keys, or cheats, is not described.
  A code span in this list is an open file that supports no claim here.
  - [`Memmap.h`][d-memmap] L199-L213; [`PPCAnalyst.cpp`][d-analyst] L27-L37, L71-L130, and L304-L420;
    [`SystemTimers.cpp`][d-systimers] L27-L43, and L135-L161, kept as one row of a table;
    [`DSPLLE.cpp`][d-dsplle] L84-L117, kept as the fact that two ROM images are needed;
    `C/PowerPC/PowerPC.cpp` L145-L155; and [`DSPCore.cpp`][d-dspcore] L27-L102,
    of which only comment lines were displayed and no hash value.
  - [`docs/WiaAndRvz.md`][d-wia] L96-L106, L131-L159, and L204-L247; its structure tables at L36-L95, L107-L130,
    and L160-L171 were not read beyond headings.
  - `C/WiiRoot.cpp` L89-L186 and L280-L345; [`Movie.cpp`][d-movie] L1410-L1425;
    and [`NetPlayServer.cpp`][d-nps] L1820-L2060 and L2095-L2200: comments seen, bodies not read.
  - `Source/DSPSpy/README.md`, about L15-L19 and L37-L39, which tell how to dump the DSP ROMs,
    and [`main_spy.cpp`][d-spy], about L400-L419; nothing is recorded from them and the raw copies were deleted.
  - [`System.h`][d-system-h] L60-L77 names types that live in the closed IOS folder; they were not followed.
  - In Lazuli: [`system.rs`][l-system] L101-L116 and L162-L243, boot paths that stand in for the IPL,
    of which L101-L116 and L162-L190 were displayed before the stop and nothing is recorded;
    and `crates/ppcjit/src/test.rs`, about L127-L200,
    where comments hold assembly listings of maths routines whose names match libogc's by recollection
    (from memory); the copy was deleted.
  - No key bytes, seed tables, certificates, or firmware bytes were met in any open file read (research log).
- How the claims were checked: five evidence gatherers each read a share, fetching files one at a time as raw text.
  The writer wrote from their reports alone.
  Four independent verifiers, who saw only the note, then checked it, and a fix pass applied their findings.
- Reading the markers: a claim that cites a linked file, with no marker, was read in that file at the commit above,
  and one that cites a page or a pull request was read in that text.
  Other claims carry the markers of the [research guide](../../README.md#claim-status).
  Counts "from the listing" were made on the saved file listing of each commit and are (observed).

## Architecture

### Parts and ownership

Under `Source/Core` the core has 698 files, the Qt frontend 450, the shared GPU model 246, and the video back ends 199;
the Android app is 690 of the 6,670 listed paths (counted from the listing).

```mermaid
flowchart TD
  FE["Frontends: Qt, Android, headless"]
  HOSTIF["Host interface, fixed at link time"]
  SYS["System object: owns every subsystem"]
  SCHED["Scheduler in CPU clock cycles"]
  CPU["PowerPC: interpreter, cached interpreter, two recompilers"]
  MEM["Memory map, fast memory views, MMU"]
  HW["Hardware models: video, serial, disc, expansion, audio interfaces"]
  OS["High-level IOS, OS hooks, boot (closed to this study)"]
  DSP["DSP: low-level core, or high-level (closed)"]
  GPU["GPU model: decoder, vertex loaders, shader and texture caches"]
  BE["Back ends: Vulkan, OpenGL, Direct3D 11 and 12, Metal, software, null"]
  MIX["Mixer"]
  AUD["Host audio streams"]
  FE --- HOSTIF
  HOSTIF --- SYS
  SYS --- SCHED
  SYS --- CPU
  SYS --- HW
  SYS --- OS
  CPU --- MEM
  CPU --- OS
  SCHED --- CPU
  SCHED --- HW
  SCHED --- DSP
  HW --- GPU
  GPU --- BE
  DSP --- MIX
  MIX --- AUD
```

**The core is a library.**
A header says the core is treated as a library and not as a main program,
because interfaces that control it are easier to write that way ([`Host.h`][d-host], L22-L25).
The frontend supplies nineteen free functions (L43-L78), bound at link time, so a binary has one frontend (inference).
The Android side adds 53 native functions and 51 Kotlin declarations ([R2-10][r210]).

**State.**
One system object owns every subsystem and the mode flags, among them dual core, MMU, and Wii.
It is still reached through one process-wide instance,
under the comment "Intermediate instance accessor until global state is eliminated."
([`System.h`][d-system-h], L124-L221; L136).
[Pull request 9342][pr-9342], merged on 2020-12-20, began it:
state had been "distributed all over the place as global variables", which hid dependencies.

**System software.**
What Dolphin replaces is known here from names and prose only.
The closed folders hold 135 files for high-level IOS, 8 for hooks on the console's OS,
and 26 for high-level DSP programs: 169 of the 698 files of the core, or 24 % (calculated from the listing).
The Triforce board and its card reader take 22 more.
From the open side, a core that starts on an address asks the hook module whether a function there is replaced,
and a full replacement ends the block ([`Jit.cpp`][d-jit], L434-L441 and L1411-L1426).

**Per-game settings.**
`Data/Sys/GameSettings` holds 1,887 files, 28 % of all listed paths (counted; none opened).
The [FAQ][d-faq] gives the reason: Dolphin's defaults favour speed,
and some games need more accurate and more demanding settings to run properly.

### Threads and determinism

One emulation thread boots the machine and then acts as the CPU thread ([`Core.cpp`][d-core], L509-L675).
One flag decides whether the GPU has a thread of its own ("dual core") or shares the CPU thread
([`System.h`][d-system-h], L145; [`Core.cpp`][d-core], L440-L504).
A third thread for the low-level DSP is on by default when the host has more than two cores,
or more than four where the host has simultaneous multithreading (L608-L611).

The GPU runs in one of three ways, all in one file ([`Fifo.cpp`][d-fifo]):

| Mode | Who reads the command FIFO | Tie to emulated time |
|---|---|---|
| Single core | the CPU thread, in a scheduler event, 32 bytes at a time | a tick budget (L420-L502) |
| Dual core | the GPU thread, freely, updating shared status with atomics | none (L293-L396) |
| Dual core, deterministic | the CPU thread, which also runs a second copy of the decoder | as single core (L504-L535) |

In the deterministic mode the GPU thread decodes only what the CPU thread has published,
so nothing the game can observe is written by the GPU thread (inference).
A fourth option, off by default, holds the GPU thread within 200,000 cycles of the CPU,
and a user setting can override the determinism flag ([R2-03][r203-det]).

One flag says that determinism is wanted, and it is true exactly while a movie is active or netplay runs.
A change moves the FIFO between modes, tells high-level IOS, and clears the recompiler's cache,
because some generated code differs ([`Core.cpp`][d-core], L938-L961).
The low-level DSP leaves its thread at its next update ([`DSPLLE.cpp`][d-dsplle], L256-L265).
The [2609 progress report][b-2609] says lockstep netplay needs this mode,
and calls the deterministic dual-core path "a slower and even hackier version of Dual Core".

One project member has judged plain dual core in public.
[Pull request 3804][pr-3804], opened by that member on 2016-04-30, proposed to deprecate it.
It says the mode is faster but lets the timing of the host's GPU, interface, and driver leak into the emulation,
and adds: "None of these glitches/crashes can be fixed".
The proposal was closed unmerged on 2020-07-16 (GitHub API).
The mode remains; the pull request proposed to turn it off for fresh installs, so it was on by default in 2016;
it is now off by default except on Android ([R2-03][r203-det]).

### Time

"Time is measured in main CPU clock cycles." ([`CoreTiming.h`][d-timing-h], L6-L7).
The clock is 486,000,000 Hz in GameCube mode and 729,000,000 Hz in Wii mode
([`SystemTimers.cpp`][d-systimers], L227-L235).

- **Events.**
  A type is registered once under a unique name with a call-back; an event holds a time, an insertion number,
  and a 64-bit payload, in a binary heap ordered by time and then by insertion.
  A save state stores the type's name, and an unknown name loads as a type that does nothing
  ([`CoreTiming.cpp`][d-timing], L64-L77 and L172-L235).
- **Slices.**
  At a slice boundary the scheduler adds the cycles run, runs each due event and tells it how late it is,
  and sets the next slice to the distance to the next event, at most 20,000 cycles (L37 and L347-L388).
  Each core subtracts a block's cycle total at the block's exit, from a table of costs for each instruction
  ([`Jit.cpp`][d-jit], L1028), so timing is as fine as a block (inference).
  An event scheduled from the CPU thread shortens the running slice at once (L258-L282);
  one from another thread waits in a locked queue,
  and is logged as a likely desynchronisation when determinism is wanted (L283-L299).

The recurring events ([`SystemTimers.cpp`][d-systimers], L68-L161 and L237-L289; [`DSPLLE.cpp`][d-dsplle], L282-L285,
for the DSP slice; this note's arrangement):

| Event | Period | Does |
|---|---|---|
| Video interface | one half-line | raster position, field ends, controller polls, interrupts |
| DSP slice | 12,600 CPU cycles for the low-level DSP | gives the DSP its budget |
| Audio DMA | from the clock and the sample-rate divisor | pushes 32 bytes of samples to the mixer |
| Cheats and patches | once per field | exists; not described (Scope) |
| IOS devices (Wii) | clock divided by 1,500 | polls high-level devices |
| Decrementer | when it would cross zero | raises the exception |

A call-back reschedules for its period less its lateness, so periods do not drift
([`CoreTiming.h`][d-timing-h], L15-L17).
The timers file opens with a developer's warning that its own account of timing is unreliable (L6-L25),
and two periods are marked as still to be tuned: the IOS poll (L241-L246) and the DSP slice
([`DSPLLE.cpp`][d-dsplle], L282-L285).

**The DSP.**
The low-level core runs one DSP cycle for six CPU cycles ([`DSPLLE.cpp`][d-dsplle], L249-L254).
Without its thread it runs inline; with it, the CPU thread waits for the DSP thread's signal, adds the new budget,
and signals back (L54-L82 and L267-L279), so the DSP is at most one slice behind (inference);
a comment there says "this logic should be thought through" (L275).
When the CPU reads the high half of either DSP mailbox,
a fixed part of the pending slice of the low-level DSP is run first ([`DSP.cpp`][d-dsp], L213-L240).
The thread needs the DSP recompiler and is refused when determinism is wanted
([`DSPLLE.cpp`][d-dsplle], L119-L123 and L144-L146).

### Processor and memory

The plain interpreter always exists and runs the boot; the configured core is the x86-64 recompiler,
the AArch64 recompiler, or the cached interpreter.
No folder holds a shared intermediate representation (observed from folder names).

- **Shared analysis.**
  Block analysis, the block cache, and the accuracy switches belong to the shared base.
  The cached interpreter derives from it, and a block there is a sequence of call-back records
  ([`CachedInterpreter.cpp`][d-cached], L61-L94);
  a 2024 report puts it at 3 to 4 times the interpreter and still no alternative to a recompiler ([R2-01][r201-ci]).
  The interpreter's fast loop groups instructions into blocks ended by branches,
  so that its timing resembles the recompilers' ([`Interpreter.cpp`][d-interp], L227-L286).
  Analysis can follow branches (L886-L896) and move a compare beside the branch that uses it (L506-L593);
  it never swaps an instruction that can raise an interrupt ([`PPCAnalyst.cpp`][d-analyst], L248-L264).
- **Recompilers.**
  Blocks end in jumps that can be patched once the target exists (L591-L650),
  and an instruction with no native form calls the interpreter's routine ([`Jit.cpp`][d-jit], L366-L392).
  Blocks assume that some registers hold their values, with a check at entry,
  and writes to the graphics FIFO through computed addresses are learnt by profiling the slow path
  (L981-L1060 and L1357-L1364).
  Device registers have declared handler kinds,
  which the x86-64 recompiler inlines at known addresses ([R2-02][r202-dec]).
- **Block cache.**
  Blocks are keyed by effective address, translation-state bits, and physical address.
  The fast path is a table of entry points in a lazily committed region of 64 GiB
  (`0x1000000000` bytes; calculated), with a hashed fallback of 65,536 entries.
  Invalidation follows the guest's cache-control instructions, with one bit for each 32-byte line as a fast rejection
  ([`JitCache.h`][d-jitcache-h], L119-L211).
  The whole cache is cleared when space runs out ([`Jit.cpp`][d-jit], L806-L812 and L899-L904), on a state load
  ([`JitInterface.cpp`][d-jitif], L42-L46),
  when any of 25 settings changes ([`JitBase.cpp`][d-jitbase], L61-L107), and when determinism toggles
  ([`Core.cpp`][d-core], L955-L959).
- **Fast memory.**
  Two host views of 4 GiB, for translation off and on, each have 2 GiB of guard space on either side
  ([`Memmap.h`][d-memmap], L234-L262).
  Pages the guest's page table maps are mirrored too, grouped into larger host pages where the host's are larger
  ([R2-02][r202-mmu]; [R2-02][r202-host]).
  An access compiles to one host access; a fault is caught, a trampoline to the slow path is generated,
  and the site is overwritten with a jump to it, so a device access faults once ([`Jit.cpp`][d-jit], L131-L260).
- **Accuracy switches.**
  Floating-point exceptions, divide-by-zero exceptions, result flags, exact not-a-number values,
  exact fused multiply-add, and a processor cache mode are options, each clearing the block cache on a change;
  the cache mode turns fast memory off ([`JitBase.cpp`][d-jitbase], L61-L87 and L146-L178).
  The [2021 progress report][b-2021] states the limit: "Dolphin doesn't target emulating the CPU pipeline perfectly".

### Video

One decoder is built in two variants: one that draws, and a second that only tracks vertex formats and sizes,
which the deterministic mode runs on the CPU thread ([`OpcodeDecoding.cpp`][d-opcode], L200-L276).
It charges emulated time for each command (L129-L137).

- **Vertex loaders.**
  There are three kinds: generated for the host processor, portable and table-driven,
  and a compare kind that runs both and checks that the outputs match ([`VertexLoaderBase.cpp`][d-vlb], L235-L271).
- **Back ends.**
  Hardware back ends share one framebuffer manager and one texture cache,
  and declare their abilities in a record on which shared code branches
  ([`VideoBackendBase.cpp`][d-backend], L289-L340).
- **Shaders.**
  There are four modes: synchronous, ubershaders only, hybrid, and asynchronous with drawing skipped
  ([`VideoConfig.h`][d-vconfig], L43-L49).
  The [Ubershaders post][b-uber] of 2017 explains: the pixel pipeline has about 5.64 × 10^511 configurations,
  games change it with no warning, and two Zelda games on one engine shared 15 % of identifiers,
  so neither precompiling nor shared caches work.
  The ubershader is an interpreter for the pipeline written as host shaders,
  used in hybrid mode while the specialised shader compiles.
- **Shader caches.**
  Three kinds are kept on disk: ubershader binaries for all games, specialised binaries for each game,
  and a list of pipeline identifiers for each game, which does not depend on the host.
  At start every known identifier is compiled on worker threads,
  and a failed pipeline creation marks the binary cache stale
  ([`ShaderCache.cpp`][d-shadercache], L57-L79, L300-L340, L358-L380, and L797-L860).
- **Bounding box.**
  A bounding-box read synchronises the GPU thread and is off unless a per-game setting enables it
  ([`VideoBackendBase.cpp`][d-backend], L147-L180).
- **FIFO logs.**
  A log holds a versioned header, the starting contents of the three register blocks and of texture memory,
  and for each frame the raw command bytes with a list of memory updates placed in the stream
  ([`FifoDataFile.cpp`][d-fifofile], L138-L147 and L249-L275).
  The player supplies its own CPU core and writes the bytes into the emulated FIFO, advancing emulated time as it goes
  ([`FifoPlayer.cpp`][d-fifoplayer], L212-L301 and L504-L535).

### Audio and pacing

Two DSP emulators sit behind one interface.
The [README][d-readme] (L108-L111) grades them:
"HLE is faster but less accurate whereas LLE is slower but close to perfect."
The low-level one needs two ROM images, real dumps or the bundled replacement,
which is closed and known here from the register and the survey only
([`DSPLLE.cpp`][d-dsplle]; [`DSPCore.cpp`][d-dspcore], L136-L160).
Its recompiler exists for x86-64 only
(listing: one architecture folder), so on ARM64 hosts low-level audio is interpreted on the CPU thread (inference).

The mixer has a queue for each source, each at its own rate ([`Mixer.cpp`][d-mixer], L220-L340).
Resampling and speed changes use granular synthesis on windowed, overlapping granules (L63-L160 and L510-L620).

Pacing follows emulated time.
A target cycle maps to a host time, and the thread sleeps until then; if the host is behind by more than a set maximum,
the reference moves so that there is no burst to catch up ([`CoreTiming.cpp`][d-timing], L436-L495).
Frames are presented at a host time computed from emulated time, duplicate frames are skipped by default,
and speed and maximum speed are reported ([R2-07][r207-bridge]; [R2-07][r207-timers]).
On Android the audio back end is OpenSL ES at the device's native rate and buffer size ([R2-07][r207-hosts]).
The throttle is called before each controller poll, so input is read as late as possible
([`VideoInterface.cpp`][d-vi], L889-L896 and L949-L959).

### Save states, movies, netplay, and storage

**Save states.**
One routine for each component both reads and writes, and a third mode measures size.
The serialiser's header promises "Zero backwards/forwards compatibility" ([`ChunkFile.h`][d-chunk], L6-L13).
One integer version, 192 at this commit, has to match exactly,
and a file of another version is refused with the name of the Dolphin version that wrote it
([`State.cpp`][d-state], L101-L127 and L713-L745).
Ordinary textures are not stored; they are decoded again from RAM on load
([`TextureCacheBase.cpp`][d-texcache], L553-L600).

Saving serialises on the CPU thread into a buffer and hands it to a worker that compresses with LZ4
and writes a temporary file; comments admit that the check for a free temporary name and the final rename are not atomic
(L330-L365 and L395-L474).
A warning in the bounding-box code says states should probably be taken only at frame ends; they are not
([`BoundingBox.cpp`][d-bbox], L105-L107).

**Movies.**
The file records the game, the settings that affect sync, and a checksum of the game
([`Movie.cpp`][d-movie], L1299-L1350).
A comment gives the design's limit: playback is correct only if the emulator polls the controllers in the order used
when recording (L1122-L1123).
Input is logged per poll, a lag frame is one with no poll ([R2-13][r213]),
and the movie records where the emulated clock starts and restores it ([R2-08][r208]).

**Netplay.**
It is lockstep on inputs with a pad buffer:
neither the server file nor the [client file][d-npc] holds the word "rollback" or a save-state call
(searched both files; none found), and loading a state is disabled during netplay ([`State.cpp`][d-state], L206-L224).
The host gathers its settings (L1357-L1485) and sends them to every client when the game starts
([`NetPlayServer.cpp`][d-nps], L1580-L1700).
Each client reports a time-base value for each frame, and the server names an outlier (L1069-L1112);
a desynchronisation is detected, not repaired, and checking stops until the next game.
A host-input-authority mode, with a golf variant, sends inputs only to the host, which re-broadcasts them;
nobody joins while a game runs ([R2-09][r209]).
The host's floating-point settings are sent, and host fused multiply-add is used only
if every player has it ([R2-08][r208]).
The [2609 report][b-2609] says the ARM64 and x86-64 recompilers "are not completely identical",
that the differences are likely to desynchronise netplay between them, though not in every game,
and that framebuffer read-back differs between graphics drivers.

**Storage.**
RVZ, Dolphin's own disc format (from memory), is documented in the tree as "closely based on WIA",
which Wiimm's ISO Tools defined ([R2-11][r211]), with Zstandard compression added
([`docs/WiaAndRvz.md`][d-wia], L172-L203).

### Tests and published results

**Unit tests.**
`Source/UnitTests` holds 65 files (listing), among them tests of the two code emitters, the scheduler,
page-fault handling, the DSP assembler, and the vertex loaders.
Recompiler tests are chosen by host: an x86-64 build compiles three routine tests and an ARM64 build five
([`Core/CMakeLists.txt`][d-ut-cmake], L21-L43).
The one read runs a generated routine over a fixed set of 57 bit patterns
([`TestValues.h`][d-testvalues], L10)
and requires bit-exact equality with the portable reference ([`Fres.cpp`][d-fres], L56-L75).
The oracle is that reference, not a console (inference).
No folder tests the video back ends, audio output, disc formats, or input,
and no test runs an instruction stream against results recorded on a console (searched the listing by name).

**DSPSpy and hwtests.**
DSPSpy is a homebrew program whose opening comment says it runs code on the console's DSP "with full control over input
and automatic compare with output" ([`main_spy.cpp`][d-spy], L4-L5).
It has 24 test programs (listing).
The one read sends registers back after each step and stores no expected values,
only a comment on each case naming the outcome found ([`mul_test.ds`][d-multest], L1-L30).
No recorded console results are in the tree as data
(searched the listing outside `Externals` for file names holding "result", "expected", "golden", or "hwtest";
only Android interface files matched).
The [hwtests][hwtests] README says tests are sent one at a time to a Wii and report over the network,
and that a test can also run on an emulator; it states no expected values and publishes no table.

**FifoCI.**
[FifoCI][f-about] replays chosen FIFO logs on each version and compares frames "to previous versions of the emulator".
The runner hashes each dumped frame,
and the server flags a change when the hashes for a log and back end differ from the nearest known parent's
([runner][f-runner], L7-L30; [importer][f-importer], L78-L109).
There is no tolerance.
Its seven configurations cover OpenGL, Vulkan, Metal, MoltenVK, Direct3D, and the software renderer (file names).
A difference is shown for a person to judge, so FifoCI detects change, not error (inference).
The [2015 infrastructure post][b-infra] says a log can also be replayed on a Wii.

**Continuous integration.**
The repository has no `.github` folder (listing); a Buildbot run by the project does the work.
The head commit of the last merged pull request carries 15 statuses, all successful: a preliminary check, lint,
and 13 builders for FreeBSD, Android, Linux, Windows on x64 and ARM64, and macOS (GitHub commit status API).
None is a FifoCI status.
The 2015 post says: "It is extremely rare that we merge pull requests that are red on one of these configurations."
The [contributing guide][d-contrib] has no rule that a change adds a test (searched each line holding "test").
The Mac that builds for macOS and runs FifoCI was compromised by a cryptominer on 8 August 2026 and rebuilt;
the project found no build affected ([2609 report][b-2609]).

**Checks on a console.**
Comments record their results beside the code: of a floating-point case the manual leaves undefined,
one says "The code is based on hardware tests." ([`Interpreter_FPUtils.h`][d-fputils], L558-L559).
The [2021 report][b-2021] shows the cost: a verified GPU behaviour fixed one game and broke blur in another,
and a verified bounding-box rule broke two games on four hardware back ends,
while the software renderer handled every such game.

**Compatibility.**
The [list][d-compat], captured on 12 November 2026, rates 67.2 % of titles Perfect and 30.7 % Playable.
The ratings are set by users, as the survey records, and the list page shows no build beside a rating (observed);
the wiki's title pages record each test with a revision and a tester ([R2-15][r215]).
No third-party results that include Dolphin were found (searched the sources above and the
[survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#tests-oracles-and-published-results)).

### Project history and practice

- **History.**
  The [FAQ][d-faq] says Dolphin "was first developed as closed source in 2003, and as open source since 2008".
  The pinned commit has 46,448 commits behind it, and the contributor list has 803 entries, anonymous ones included
  (GitHub API, page counts).
  After 2008 known developers committed without review;
  the [releases announcement][b-releases] says that by 2010 development builds "would often break for days at a time".
  The move to GitHub, where the repository dates from 2013-07-22
  (GitHub API),
  made pull requests and review possible (inference);
  the post credits "the advent of modern development tools" and says: "Now,
  every change is reviewed and checked before it is merged."
- **Releases.**
  Release 5.0 is dated 2016-06-24, and none followed until July 2024, almost 22,000 commits later.
  The old model froze all merges but bug fixes until regressions were fixed, which stalled work "for months at a time".
  Since 2 July 2024 releases roll, named by year and month, with a progress report as the changelog;
  ten were tagged from 2407 to 2609, in 27 months (tag dates, GitHub API).
- **Relicensing.**
  Android builds linked libraries under Apache-2.0, which GPL-2.0-only does not allow.
  From 1 December 2014 contributions are GPL-2.0-or-later
  ([contributing guide][d-contrib], L32-L34), and [pull request 1826][pr-1826] changed 1,117 files on 2015-05-25.
  Of 202 contributors, 1 refused and was rewritten, 10 were judged to hold no copyrightable code,
  and 10 could not be reached ([relicensing post][b-relicense]).
- **Who merges.**
  Of the last 300 commits on master, 136 are merges, made by 8 people, and two of them made 101
  (commit list, GitHub API).
  No foundation, legal entity, or funding is stated
  (searched the FAQ, README, contributing guide, [licence file][d-copying], and releases announcement);
  the announcement calls Dolphin "a volunteer project".
  Support in kind is stated: the [2609 report][b-2609] names the host of its Mac build machine as a sponsor,
  and the [2015 post][b-infra] mentions hardware and servers donated by developers.
- **Rules on knowledge.**
  Anyone who knows confidential console information is asked not to contribute.
  The guide says: "We accept contributions from humans, not from AI agents."
  Because the project has to "assume that they contain leaked Nintendo information",
  language models may not be used for emulated console behaviour (L18-L30).
- **Steam.**
  The [post of July 2023][b-steam] says: "We are abandoning our efforts to release Dolphin on Steam."
  Its stated reason is Valve's requirement that Nintendo approve the release.
  The letter it quotes rests on Dolphin "incorporating these cryptographic keys" and decrypting games at run time;
  it made one request, of Valve, and the post stresses that no legal action was taken.
  The project argues that only a small part of its code touches decryption, relies on 17 U.S.C. § 1201(f),
  and says it does not think that including the key matters; these are its views, untested in court.

### Comparison: Lazuli

[Lazuli][l-repo] is a GameCube emulator in Rust by one author, paused since 2026-09-16 ([README][l-readme], L175-L178).

| Aspect | Dolphin | Lazuli |
|---|---|---|
| Scheduler | CPU cycles; registered types, payload, saved in states | CPU cycles; bare handlers, no payload |
| PowerPC | interpreter, cached interpreter, two hand-written recompilers | one recompiler through Cranelift |
| Fast memory | host views with fault and patch | a table of host pointers, with call-backs |
| Recompiler tests | routines against the portable reference, on each host | snapshots of generated code |
| DSP | high-level, and low-level with an x86-64 recompiler | low-level interpreter only |
| Graphics | five native back ends, software, null | one renderer through wgpu: Vulkan, Metal, Direct3D 12 |

**Structure.**
The system crate owns machine state, the bus, the scheduler, hardware models, and GPU state decoding.
It depends on neither the recompiler nor wgpu: it defines two core interfaces and six host module interfaces,
and the app hands in implementations ([`cores.rs`][l-cores], L15-L35; [`system.rs`][l-system], L41-L59).
By its own rule, modules supply functions such as rendering or input and emulate nothing
([`modules.rs`][l-modules], L1-L4).
One loop runs the CPU core until an event is due, runs events, and gives the DSP its share
([`lib.rs`][l-lib], L39-L71);
events are a sorted double-ended queue of times and handlers
([`scheduler.rs`][l-sched], L1-L185), keyed by function pointer and not serialised ([R2-03][r203-rust]).
The system crate emits about thirty render actions, each at most 64 bytes;
that list is the whole boundary between emulation and the graphics interface ([`render.rs`][l-render], L179-L241).

**Recompiler.**
The translator knows only processor state and a table of call-backs, not the system crate
([`hooks.rs`][l-hooks], L9-L101).
One translator serves x86-64 and ARM64 through Cranelift.
Around it the project wrote an allocator for executable memory and unwind registration
(listing: a crate and a file, by name;
the allocator lacks an instruction-cache flush on ARM64 Linux and Android and assumes 4 KiB pages, [R2-01][r201-mem]),
relocation helpers ([`jitclif/src/lib.rs`][l-jitclif], L11-L12),
and a persistent cache of compiled blocks keyed by a hash that takes in the host target and its flags
([`cache.rs`][l-cache], L23-L110), so a cache does not travel between hosts whose target or flags differ (inference).
There is no PowerPC interpreter: a single step compiles a block of one instruction ([`jit.rs`][l-jit], L826-L835).
The README gives no speed figures.

**Tests.**
Continuous integration runs on pull requests only: a check, and the workspace's tests run through the snapshot tool
([workflow][l-ci], L1-L44).
Five short maths sequences are compiled for three host targets from one Linux host,
and the generated code is compared with 30 stored snapshots
(listing: 30 snapshot file names, five sequences by three targets by two kinds; the workflow's one Linux runner),
so the oracle is earlier output (inference).
The 141 DSP tests compare registers with expected values ([harness][l-zayd], L40-L60) whose origin is not stated
(searched the harness, README, [contributing guide][l-contrib], and manifest).
CI does not run them: the test target needs a feature that is off by default and that only the crate's task file passes
([manifest][l-dspint], L11-L18; [task file][l-dspjust]).
No runner for games, frames, or console tests was found (searched the listing and README).

**How independent of Dolphin it is.**
The README asks whether Lazuli is a reimplementation of Dolphin in Rust and answers: "No,
this is built from the ground up.
No dolphin code is reused/stolen/whatever." (L166-L168).
For code, this reading found nothing against that: another language, other back ends,
and no match of file layout or naming seen by the comparison gatherer;
its search of the 39 Rust files it fetched found no comment citing Dolphin (not repeated by the verifiers).
The claim is incomplete in three ways:

- The DSP ROM and coefficient images in `resources` are, by that folder's README, "Copies of Dolphin's free DSP roms"
  ([`resources/README.md`][l-res], L5-L6), and the low-level DSP cannot start without them or a real ROM.
- Lazuli reads RVZ, Dolphin's format, though not through Dolphin's code.
- Its README and contributing guide name no hardware documentation, and the README credits three sister projects,
  of which Gecko says it reuses Dolphin's DSP ROM and FIFO format
  ([survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#rust-emulators-and-other-active-projects)).
  How much of its knowledge traces to Dolphin cannot be told from the repository.

As a legal finding, the copied images sit in a folder at the repository root with no licence statement (listing),
in a project whose README says "Most of the emulator is licensed under GPLv3" (L186),
though the renderer's manifest says GPL-3.0-only ([R2-05][r205-legal]),
with no notice of Dolphin's copyright beyond a link.
Dolphin's licence allows use under GPL-3.0, if the ROM is under the project licence (inference; its folder is closed).

## What works well

- **One scheduler, in one unit, with stable event identity.**
  Every device is a call-back on a heap, told its lateness, with the slice bounded by the next event;
  events are saved by name; and unit tests cover ordering, lateness, and overclock
  ([`CoreTimingTest.cpp`][d-timing-test], L92-L391).
- **Fast memory with patching, and guarded speculation.**
  A RAM access is one host access and a device access faults once;
  assumptions about registers are checked at block entry,
  so speed does not rest on unchecked guesses ([`Jit.cpp`][d-jit]).
- **A recorded command stream as test input.**
  A FIFO log needs no game and no CPU, and replays the same way each time
  (inference from the exact hash comparison),
  so frame hashes are compared across seven configurations; a third party ships its graphics tests
  as Dolphin logs (survey).
- **A reference beside some generated paths.**
  The compare loader, an optional mode, and the routine tests, of which one was read,
  hold generated code to portable code bit for bit.
- **Shader stutter largely removed without losing specialised shaders.**
  The [Ubershaders post][b-uber] calls it "effectively solved" and lists drivers on which some remains;
  pipeline-based APIs brought some back until changes 5.0-16930 and 5.0-17403 in 2022 ([R2-05][r205-st]).
  The hybrid mode draws at once with the ubershader while the specialised shader compiles,
  and identifier caches that do not depend on the host let a later run precompile ([`ShaderCache.cpp`][d-shadercache]).
- **Review, wide builds, and releases without a freeze.**
  Thirteen builders and lint gate each pull request, and date-coded rolling releases ended an eight-year gap.

## What works poorly

- **Dual core is not deterministic, by design.**
  The GPU thread runs free and writes state that the game reads;
  a project member said in 2016 that the faults cannot be fixed ([pull request 3804][pr-3804]).
  Three synchronisation designs now coexist in one file, and the single-core path has a tick budget, not a model.
- **A fast default is paid for with per-game exceptions.**
  1,887 settings files ship with the emulator, and bounding box is off unless one of them enables it.
  Nor is the default output hardware-exact: scaled copies and 24-bit colour are on ([R2-05][r205-acc]).
  That the default causes the files is an inference from the [FAQ][d-faq] and from the [wiki's][w-config] remark
  that Dolphin "will usually disable Dual Core in games that are especially sensitive".
- **Two recompilers and an interpreter, up to three implementations of an instruction.**
  The cached interpreter calls the interpreter's routines ([`CachedInterpreter.cpp`][d-cached], L395-L410).
  With no shared intermediate form, bit-exact agreement is standing work: one developer took on parity for AArch64
  ([2021 report][b-2021]),
  and the [2609 report][b-2609] still expects netplay between the two hosts to desynchronise in some games.
- **Save states match one version only.**
  A serialiser that mirrors memory layout has no schema, so each change bumps the number, now 192;
  states can be taken mid-frame, and the file replacement is not atomic ([`State.cpp`][d-state]).
- **The correctness oracle is outside the machine.**
  FifoCI compares Dolphin with itself; DSPSpy and [hwtests][hwtests] need a console and store no expected values,
  so a person judges the output (inference); unit tests leave out whole subsystems;
  and the [compatibility list][d-compat] shows no build beside a rating (observed).
- **Accurate audio is the slow path where speed is scarce.**
  The DSP recompiler and the DSP thread exist on x86-64 only,
  and the low-level core needs ROM images that the project replaces with its own (register; closed paths).
- **Global state, system software, and exposure.**
  Six years after the system object began, a process-wide instance remains,
  so one machine fits in a process (inference).
  A quarter of the core's files, by name, replace system software.
  Two people make three quarters of merges, the build machine was compromised once,
  and a letter citing the embedded keys and decryption was followed by the loss of a storefront ([post][b-steam]).

## Implications for Rustalgia

These are recommendations for the owner, who decides.
Roadmap items are those of the [research roadmap][phase2].

- **Threads and determinism (R2-03, R2-08, R2-09).**
  Recommended: make determinism the only mode, and add threads inside it.
  All state a game can observe stays on the emulation thread,
  and a GPU thread only decodes and draws what has been published, as [Dolphin][d-repo]'s deterministic mode does.
  The alternative, a free-running fast mode with a deterministic one beside it, is what Dolphin has:
  a project member said its faults cannot be fixed, the proposal to deprecate it was closed unmerged
  ([pull request 3804][pr-3804]), and it needs a database of exceptions (inference).
  The single-threaded GPU path should have a timing model from the start.
- **Timing (R2-03).**
  Recommended: Dolphin's scheduler shape, with one queue in cycles of the main clock, lateness passed to the handler,
  a slice bounded by the next event, finer steps where two processors talk, and events saved by a stable name;
  and no process-wide state, so that two machines fit in one process for tests.
  [Lazuli][l-repo] shows that the same shape is small in Rust.
- **Processor (R2-01, R4-08).**
  Recommended: one shared front end and intermediate form for every host,
  as [R1-44](../sony/R1-44-ppsspp.md#implications-for-rustalgia) proposes,
  with a reference interpreter and every generated routine tested against it on each host architecture.
  Dolphin's two recompilers show the cost of the alternative, and Lazuli shows the cost of having no interpreter.
  If Cranelift is tested for R4-08, the plan should include what Lazuli had to write around it: an allocator,
  relocation, unwinding, and a persistent cache.
  Fast memory by fault and patch against a table of pointers, which is Lazuli's simpler option, is worth a spike,
  because no figures compare them.
- **Video (R2-05).**
  Recommended: host-independent pipeline identifiers, on-disk identifier caches, and a general fallback shader,
  planned before users meet stutter; the renderer boundary defined as a small message type, as in Lazuli,
  which also gives a recording format (inference);
  and a software renderer where console-verified rules are implemented first.
- **Verification (R2-15, R4-10).**
  Recommended: a recorder and player for the GPU command stream early,
  with the regression oracle and the correctness oracle kept apart.
  Console results should be stored as data beside each hardware test, so that CI compares without a console;
  every test-vector set should state its oracle and run in CI.
  Reading Dolphin's log format is worth considering,
  since one third party already ships its graphics tests in it
  ([survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#tests-oracles-and-published-results)).
- **Save states (R2-08).**
  Recommended: decide the schema and version policy before the first release, version each subsystem,
  take states only at a defined boundary, and replace files atomically.
- **System software and content (R2-11, R2-12).**
  A low-level DSP needs a ROM that the project cannot ship.
  Recommended: its own high-level DSP first,
  as the [survey](../../topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#recommendation) proposes,
  with a user's dump as the option; never a copy of Dolphin's replacement, from Dolphin or from Lazuli.
  RVZ is documented in the open and is recommended as an input format;
  its padding generator and partition handling were skipped here and need their own source review.
- **Project practice.**
  Dolphin's history supports three of Rustalgia's existing rules: review from the first change,
  "or later" licence wording from the start, and no keys in the tree.
  It argues for a fourth, recommended here: provenance recorded for every binary resource,
  which Lazuli's copied images lack.
  The pull request lists the register lines proposed for Lazuli.

## Open questions

- How does [Dolphin][d-repo] score on tests whose expected values come from a console?
  No table is published and [hwtests][hwtests] is walled; the project's own tests on a Wii would answer it,
  in the Wii counterpart of [R5-12][phase5] that the survey proposes.
- How fast is a Cranelift recompiler beside a hand-written one, and what does compile time cost on a phone?
  [Lazuli][l-repo] publishes no figures; the spike of [R5-07][phase5] would answer it.
- Does a movie replay to the same frames on x86-64 and ARM64 hosts?
  The [2609 report][b-2609] expects netplay between the two to desynchronise in some games,
  so the same is likely for movies (inference); [R5-06][phase5] tests the property for Rustalgia's own core.

## Sources

Dolphin's files are fixed by commit `44a1e006d172b426c489581ee1c362b82438438d`,
FifoCI's by commit `1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02`,
and Lazuli's by commit `87038b269b2f0068ba85028e809a62a3738272c1`.
Each group gives its read date; pages of dolphin-emu.org are existing captures, cited with their time stamps.
The closed paths named in Scope are not sources and are not listed.

Dolphin repository, [dolphin-emu/dolphin][d-repo]:

- Documents, read 2026-11-28 and compared with the commit on 2026-11-30: [README][d-readme];
  [contributing guide][d-contrib]; [licence file][d-copying].
- Structure and time, read 2026-11-30: [`Host.h`][d-host]; [`System.h`][d-system-h]; [`Core.cpp`][d-core];
  [`CoreTiming.h`][d-timing-h]; [`CoreTiming.cpp`][d-timing]; [`SystemTimers.cpp`][d-systimers];
  [`DSPLLE.cpp`][d-dsplle]; [`DSP.cpp`][d-dsp]; [`VideoInterface.cpp`][d-vi]; [`Fifo.cpp`][d-fifo].
- Processor and memory, read 2026-11-30, most by comments and outline: [`Interpreter.cpp`][d-interp];
  [`CachedInterpreter.cpp`][d-cached]; [`PPCAnalyst.cpp`][d-analyst]; [`Jit64/Jit.cpp`][d-jit];
  [`JitBase.cpp`][d-jitbase]; [`JitInterface.cpp`][d-jitif]; [`JitCache.h`][d-jitcache-h]; [`Memmap.h`][d-memmap].
- Video, read 2026-11-30: [`OpcodeDecoding.cpp`][d-opcode]; [`VertexLoaderBase.cpp`][d-vlb];
  [`VideoBackendBase.cpp`][d-backend]; [`VideoConfig.h`][d-vconfig]; [`ShaderCache.cpp`][d-shadercache];
  [`TextureCacheBase.cpp`][d-texcache]; [`BoundingBox.cpp`][d-bbox]; [`FifoDataFile.cpp`][d-fifofile];
  [`FifoPlayer.cpp`][d-fifoplayer].
- Audio, state, and storage, read 2026-11-30: [`DSPCore.cpp`][d-dspcore]; [`Mixer.cpp`][d-mixer];
  [`ChunkFile.h`][d-chunk]; [`State.cpp`][d-state]; [`Movie.cpp`][d-movie]; [`NetPlayServer.cpp`][d-nps];
  [`NetPlayClient.cpp`][d-npc], searched only; [`docs/WiaAndRvz.md`][d-wia], in part.
- Tests, read 2026-11-28: [`Core/CMakeLists.txt`][d-ut-cmake]; [`Fres.cpp`][d-fres]; [`TestValues.h`][d-testvalues];
  [`CoreTimingTest.cpp`][d-timing-test]; [`main_spy.cpp`][d-spy], comment lines; [`mul_test.ds`][d-multest];
  [`Interpreter_FPUtils.h`][d-fputils].
- Records: pull requests [1826][pr-1826], [3804][pr-3804], and [9342][pr-9342], read 2026-11-28; through the GitHub API,
  the repository record, tags, contributors, commit lists, and the file listing at the commit above,
  read 2026-11-28 and 2026-11-30, and the commit statuses of commit `1704baf53b3ca02a29537a9b3d620e20fbaa6705`,
  read 2026-11-28.

Dolphin's site, as captures, and its wiki:

- [FAQ][d-faq] and [compatibility list][d-compat], captures of 2026-11-12, read 2026-11-28.
- ["Making developers more productive"][b-infra], 2015-01-25, capture of 2026-03-12;
  ["Relicensing Dolphin: The long road to GPLv2+"][b-relicense], 2015-05-25, capture of 2026-04-29;
  ["Ubershaders: A Ridiculous Solution to an Impossible Problem"][b-uber], 2017-07-30, capture of 2026-11-03;
  [progress report, April and May 2021][b-2021], capture of 2025-11-21; ["What Happened to Dolphin on Steam?"][b-steam],
  2023-07-20, capture of 2024-12-21; ["Dolphin Releases Announcement"][b-releases], 2024-07-02, capture of 2026-11-08;
  [progress report, release 2609][b-2609], capture of 2026-09-24.
  Saved 2026-11-28 and read then or on 2026-11-30.
- Wiki: ["Configuration Guide"][w-config], last edited 2025-10-22, read 2026-11-30.

Other projects, read 2026-11-28:

- [FifoCI][f-repo]: README, [runner][f-runner], [importer][f-importer], and file names; ["About"][f-about],
  capture of 2024-12-16.
- [dolphin-emu/hwtests][hwtests], README only (walled), last commit 2024-11-24.
- [Lazuli][l-repo]: [README][l-readme]; [contributing guide][l-contrib]; 16 crate manifests,
  among them [`dspint/Cargo.toml`][l-dspint]; [`dspint/justfile`][l-dspjust]; [`resources/README.md`][l-res];
  [`check-test.yaml`][l-ci]; [`lib.rs`][l-lib]; [`cores.rs`][l-cores]; [`modules.rs`][l-modules];
  [`modules/render.rs`][l-render]; [`system.rs`][l-system], in part; [`scheduler.rs`][l-sched]; [`cpu/jit.rs`][l-jit];
  [`hooks.rs`][l-hooks]; [`cache.rs`][l-cache]; [`zayd-tests/main.rs`][l-zayd]; [`jitclif/src/lib.rs`][l-jitclif],
  read 2026-11-30; 29 further Rust files, read for the search in the comparison;
  and the file listing at the commit above and the repository record, through the GitHub API.

[b-2021]: https://web.archive.org/web/20251121085724/https://dolphin-emu.org/blog/2021/06/06/dolphin-progress-report-april-and-may-2021/
[b-2609]: https://web.archive.org/web/20260924045058/https://dolphin-emu.org/blog/2026/09/24/dolphin-progress-report-release-2609/
[b-infra]: https://web.archive.org/web/20260312065804/https://dolphin-emu.org/blog/2015/01/25/making-developers-more-productive-dolphin-development-infrastructure/
[b-releases]: https://web.archive.org/web/20261108074456/https://dolphin-emu.org/blog/2024/07/02/dolphin-releases-announcement/
[b-relicense]: https://web.archive.org/web/20260429015025/https://dolphin-emu.org/blog/2015/05/25/relicensing-dolphin/
[b-steam]: https://web.archive.org/web/20241221001744/https://dolphin-emu.org/blog/2023/07/20/what-happened-to-dolphin-on-steam/
[b-uber]: https://web.archive.org/web/20261103201859/https://dolphin-emu.org/blog/2017/07/30/ubershaders/
[d-analyst]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/PPCAnalyst.cpp
[d-backend]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoBackendBase.cpp
[d-bbox]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/BoundingBox.cpp
[d-cached]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/CachedInterpreter/CachedInterpreter.cpp
[d-chunk]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/ChunkFile.h
[d-copying]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/COPYING
[d-compat]: https://web.archive.org/web/20261112204939/https://dolphin-emu.org/compat/
[d-contrib]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Contributing.md
[d-core]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Core.cpp
[d-dsp]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/DSP.cpp
[d-dspcore]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/DSP/DSPCore.cpp
[d-dsplle]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/DSPLLE/DSPLLE.cpp
[d-faq]: https://web.archive.org/web/20261112214321/https://dolphin-emu.org/docs/faq/
[d-fifo]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/Fifo.cpp
[d-fifofile]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/FifoPlayer/FifoDataFile.cpp
[d-fifoplayer]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/FifoPlayer/FifoPlayer.cpp
[d-fputils]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/Interpreter/Interpreter_FPUtils.h
[d-fres]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/UnitTests/Core/PowerPC/JitArm64/Fres.cpp
[d-host]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Host.h
[d-interp]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/Interpreter/Interpreter.cpp
[d-jit]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/Jit64/Jit.cpp
[d-jitbase]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/JitCommon/JitBase.cpp
[d-jitcache-h]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/JitCommon/JitCache.h
[d-jitif]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/JitInterface.cpp
[d-memmap]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/Memmap.h
[d-mixer]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/AudioCommon/Mixer.cpp
[d-movie]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Movie.cpp
[d-multest]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/DSPSpy/tests/mul_test.ds
[d-npc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/NetPlayClient.cpp
[d-nps]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/NetPlayServer.cpp
[d-opcode]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/OpcodeDecoding.cpp
[d-readme]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Readme.md
[d-repo]: https://github.com/dolphin-emu/dolphin
[d-shadercache]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/ShaderCache.cpp
[d-spy]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/DSPSpy/main_spy.cpp
[d-state]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/State.cpp
[d-system-h]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/System.h
[d-systimers]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/SystemTimers.cpp
[d-testvalues]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/UnitTests/Core/PowerPC/TestValues.h
[d-texcache]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/TextureCacheBase.cpp
[d-timing-h]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/CoreTiming.h
[d-timing-test]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/UnitTests/Core/CoreTimingTest.cpp
[d-timing]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/CoreTiming.cpp
[d-ut-cmake]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/UnitTests/Core/CMakeLists.txt
[d-vconfig]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoConfig.h
[d-vi]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/VideoInterface.cpp
[d-vlb]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VertexLoaderBase.cpp
[d-wia]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/docs/WiaAndRvz.md
[f-about]: https://web.archive.org/web/20241216182337/https://fifo.ci/about/
[f-importer]: https://github.com/dolphin-emu/fifoci/blob/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/frontend/importer.py
[f-repo]: https://github.com/dolphin-emu/fifoci
[f-runner]: https://github.com/dolphin-emu/fifoci/blob/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/runner/__main__.py
[hwtests]: https://github.com/dolphin-emu/hwtests
[l-cache]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/ppcjit/src/cache.rs
[l-ci]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/.github/workflows/check-test.yaml
[l-contrib]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/CONTRIBUTING.md
[l-cores]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/cores.rs
[l-dspint]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/dspint/Cargo.toml
[l-dspjust]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/dspint/justfile
[l-hooks]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/ppcjit/src/hooks.rs
[l-jit]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/cores/src/cpu/jit.rs
[l-jitclif]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/jitclif/src/lib.rs
[l-lib]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/lib.rs
[l-modules]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/modules.rs
[l-readme]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/README.md
[l-render]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/modules/render.rs
[l-repo]: https://github.com/vxpm/lazuli
[l-res]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/resources/README.md
[l-sched]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/system/scheduler.rs
[l-system]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/system.rs
[l-zayd]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/dspint/zayd-tests/main.rs
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[pr-1826]: https://github.com/dolphin-emu/dolphin/pull/1826
[pr-3804]: https://github.com/dolphin-emu/dolphin/pull/3804
[pr-9342]: https://github.com/dolphin-emu/dolphin/pull/9342
[w-config]: https://wiki.dolphin-emu.org/index.php?title=Configuration_Guide
[r201-ci]: ../../topics/techniques/R2-01-cpu-execution.md#cached-and-ir-interpreters
[r201-mem]: ../../topics/techniques/R2-01-cpu-execution.md#rust-code-generators-and-executable-memory
[r202-dec]: ../../topics/techniques/R2-02-memory.md#how-the-studied-emulators-decode-addresses
[r202-host]: ../../topics/techniques/R2-02-memory.md#host-support-page-size-and-the-address-space-budget
[r202-mmu]: ../../topics/techniques/R2-02-memory.md#guest-mmus-and-code-invalidation
[r203-det]: ../../topics/techniques/R2-03-timing-and-scheduling.md#determinism-threads-and-host-time
[r203-rust]: ../../topics/techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model
[r205-acc]: ../../topics/techniques/R2-05-video-3d.md#accuracy-against-enhancement
[r205-legal]: ../../topics/techniques/R2-05-video-3d.md#legal-and-provenance-findings
[r205-st]: ../../topics/techniques/R2-05-video-3d.md#answers-to-stutter
[r207-bridge]: ../../topics/techniques/R2-07-sync-and-latency.md#bridging-a-display-that-runs-at-another-rate
[r207-hosts]: ../../topics/techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-timers]: ../../topics/techniques/R2-07-sync-and-latency.md#timers-stalls-and-reporting
[r208]: ../../topics/techniques/R2-08-save-states.md#what-breaks-determinism
[r209]: ../../topics/techniques/R2-09-netplay.md#lockstep-and-host-authoritative-input
[r210]: ../../topics/techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r211]: ../../topics/techniques/R2-11-media-formats.md#gamecube-wii-and-psp-containers
[r213]: ../../topics/techniques/R2-13-input-and-peripherals.md#recording-the-polling-point-and-lag
[r215]: ../../topics/techniques/R2-15-verifying-accuracy.md#compatibility-lists
