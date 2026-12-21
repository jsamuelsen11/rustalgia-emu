---
title: Debugging, tracing, cheats, and achievements
roadmap_item: R2-14
status: approved
date: 2026-12-03
---

# Debugging, tracing, cheats, and achievements

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already record](#what-the-approved-notes-already-record)
  - [Reaching into the core without slowing it](#reaching-into-the-core-without-slowing-it)
  - [Breakpoints, conditions, and side-effect-free access](#breakpoints-conditions-and-side-effect-free-access)
  - [Trace logs, event views, code-data logs, and profilers](#trace-logs-event-views-code-data-logs-and-profilers)
  - [Traces as test oracles](#traces-as-test-oracles)
  - [GDB stubs and debugger threads](#gdb-stubs-and-debugger-threads)
  - [Scripting](#scripting)
  - [Cheat devices as hardware](#cheat-devices-as-hardware)
  - [Cheat engines in emulators](#cheat-engines-in-emulators)
  - [Cheats, states, determinism, and recompilers](#cheats-states-determinism-and-recompilers)
  - [Achievements: rcheevos and what a host supplies](#achievements-rcheevos-and-what-a-host-supplies)
  - [Hardcore mode and its enforcement](#hardcore-mode-and-its-enforcement)
  - [Rust logging and features](#rust-logging-and-features)
  - [Legal and provenance findings](#legal-and-provenance-findings)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Debug hooks compiled into the core](#1-debug-hooks-compiled-into-the-core)
  - [2. A separate debug build](#2-a-separate-debug-build)
  - [3. An external GDB stub only](#3-an-external-gdb-stub-only)
  - [4. Scripting](#4-scripting)
  - [5. Frontend tools over a memory map](#5-frontend-tools-over-a-memory-map)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what debugging, tracing, cheat, and achievement support Rustalgia should build,
and how those tools should reach into the core without slowing it.

The studied emulators reach the core in four ways: hooks compiled into the core and tested at run time,
a second hooked step chosen at compile time, a dispatch table or generated code swapped only while a breakpoint exists,
and refusing to debug under the fast engine.
All four tool families, debuggers, tracers, cheats, and achievements, read the same things:
memory by region without side effects, a record of each instruction, and a point in emulated time at which to act.

What matters most to Rustalgia: the hook set, the debugger's look at memory,
and typed memory regions have to be in the core contract before the first core,
because emulators that added them later rewrote main loops and left tools uneven across cores
(inference from the jgenesis, BizHawk, and mGBA findings);
cheats need only user-entered codes in two hardware classes, and achievements need one MIT library, rcheevos,
behind a session mode that switches states, rewind, cheats, and debuggers off together.

The note recommends hooks in the core selected at compile time, with a run-time test of whether a tool is attached,
a GDB stub and scripting as adapters over those hooks, Cargo features only for costly instrumentation,
and a frontend-owned session mode; the owner decides.

## Scope

- Question: what debugging, tracing, cheat, and achievement support should Rustalgia build,
  and what must the core contract expose for it?
- Covered: debuggers, breakpoints and watchpoints, side-effect-free access, trace logs, code-data logs, profilers,
  GDB stubs, scripting, cheat devices and engines, memory search, RetroAchievements and its hardcore rules,
  and the Rust logging crates.
  Left to other items: the core boundary ([`R2-10`][r2-10]), test suites, replays, and oracles ([`R2-15`][ph2]),
  states and determinism ([`R2-08`][r2-08]), firmware ([`R2-12`][r2-12]), netplay ([`R2-09`][ph2]), testing tools
  ([`R4-10`][n410]), and every measurement ([phase 5][ph5]).
- Builds on the approved notes by link: the map [`R1-90`][r90-tools], the baseline [`R1-92`][r92-core],
  the studies of [Mesen][r61-dbg], [MAME][r54-dbg], [PCSX-Redux][r41-dbg], [BizHawk][r64-tools], [ares][r60-tests],
  [mGBA][r32-other], [jgenesis][r62-front], [SameBoy][r30-state], [SkyEmu][r33-auto], [RetroArch][r63-ach],
  [PPSSPP][r44-proc], [Panda3DS][r37-tools], and [the Rust emulators][r67-dust], and the phase 2 notes [`R2-02`][r2-02],
  [`R2-05`][r2-05], [`R2-08`][r2-08], [`R2-10`][r2-10], and [`R2-12`][r2-12]
  (open pull requests on the day of writing, so linked to the roadmap until they reach `main`);
  each study's Scope gives its own sources and tiers.
- Outside sources, read on 2026-12-02 by tier under [ADR 0006][adr6] and the [register][reg]: open-tier code,
  pinned and described at the level of parts, of MesenCE, Mesen 2, Dolphin, mGBA, ares, jgenesis, dust, MartyPC, PCSX2,
  PPSSPP, SameBoy, melonDS, RetroArch with its copy of rcheevos, and SkyEmu; open-tier prose of the MAME, Mesen, FCEUX,
  and mGBA documentation, the NESdev wiki, Pan Docs, nestest's notes, SingleStepTests, and the libretro documentation;
  prose of sources the pull request proposes for the register
  (the RetroAchievements documentation, the GDB manual, Gameboy Doctor, and rcheevos's upstream licence);
  crate documentation on docs.rs, crates.io metadata, the Cargo book
  (its host's register line is proposed here and by `R2-04`); and one court opinion.
  No walled code was read, and no reader session was used: MAME's and BizHawk's debuggers are covered by prose,
  and the open sources show the rest.
- Closed or unopened paths in repositories whose other files were read
  (a folder stands for its files):
  Dolphin `Source/Core/Core/Debugger/OSThread.cpp`, `OSThread.h`, `RSO.cpp`, `RSO.h`,
  and `Source/Core/Core/PowerPC/SignatureDB/`; PPSSPP `Core/Debugger/WebSocket/HLEKernelObjectSubscriber.cpp`,
  `Core/Debugger/WebSocket/HLESubscriber.cpp`, and `Core/RetroAchievements.cpp` beyond its licence header
  (see [Achievements](#achievements-rcheevos-and-what-a-host-supplies));
  PCSX2 `pcsx2/DebugTools/BiosDebugData.*`;
  RetroArch `deps/rcheevos/src/rhash/hash_encrypted` and `deps/rcheevos/src/rhash/aes`; mGBA `src/gba/cheats`;
  MesenCE and Mesen 2 `UI/Dependencies`; ares `nall/nall/gdb/Readme.md` lines 141 to 226, not read,
  as in [`R1-60`][r60-tests].
- Skipped under the hazard rule inside open sources:
  the NESdev wiki's [Game Genie][nesdev-gg] sections "Software version" and "Pattern Tables"
  (the device's own menu program and its character data; headings only);
  the digit-layout lines of Pan Docs' [cheat page][pandocs-shark], whose format constants were read but not recorded;
  SameBoy `Core/cheats.c` lines 207 to 224 at `ea667ad` and mGBA `src/gb/cheats.c` lines 86 to 100 at `c4fe856`,
  Game Genie unscrambling constants read but not recorded;
  and RetroArch `deps/rcheevos/include/rc_hash.h` lines 99 to 126 at `321fc95`,
  an interface through which a host supplies 3DS keys, of which only its existence is recorded.
- Refused or blocked (research log): the guard blocked metadata of the unregistered repositories rcheevos
  and Gameboy Doctor, so their files are cited unpinned; retroachievements.org answered with a bot challenge;
  one RetroAchievements page redirected to itself; segaretro.org answered with a bot check;
  the prose filter drops sections A to C of the hardcore page, which one gatherer reported,
  so the verifiers and the fix pass could not re-check them and no unfiltered read was made.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  Nothing was built or run; every figure is a published one or a stated calculation.

## Findings

### What the approved notes already record

- Mesen has a side-effect-free twin of its processors, hooks that cost one pointer test when idle, step-back on rewind,
  and Lua under the debugger, and disables hooks for a second console ([`R1-61`][r61-dbg]).
  MAME has a GDB stub, four kinds of stop, per-processor traces, and a Lua interface not
  yet declared stable ([`R1-54`][r54-dbg]).
- PCSX-Redux debugs the processor only under its interpreter
  and runs a web server on all interfaces with no authentication described ([`R1-41`][r41-dbg]);
  BizHawk's tools vary by core, with memory domains and a code-data logger ([`R1-64`][r64-tools]);
  SkyEmu compares each instruction with a trace log ([`R1-33`][r33-cpu]).
- jgenesis selects a hooked step at compile time ([`R1-62`][r62-front]);
  its author calls the hook code nasty and the SH-2 code compiled twice ([`R1-62`][r62-rust]),
  and `R1-62` recommends putting the debug hook in the bus from the start ([`R1-62`][r62-imp]). dust
  and rustboyadvance-ng gate debuggers behind Cargo features ([`R1-67`][r67-dust]; [`R1-67`][r67-rbang]).
- Cheats are in 11 of the 12 popular emulators;
  [`R1-92`][r92-imp] stages user-entered cheats first and cheat databases as not planned,
  and names memory by region and session modes as core needs ([`R1-92`][r92-core]).
- [`R2-02`][r2-02] puts a flag for a real access or a debugger's look into the bus contract,
  and [`R2-10`][r2-10] gives the GDB minimum and notes that no libretro request serves a debugger.

### Reaching into the core without slowing it

The studies show four ways to keep tools cheap when no tool is attached; the table is built for this note.

| Design | Idle cost | Examples (sources in the bullets below) |
|---|---|---|
| Hooks specialised per processor at compile time, one test at run time | One pointer or flag test | Mesen, ares |
| A second hooked step chosen by a compile-time constant | None in the plain step | jgenesis, dust, MartyPC |
| Dispatch table or generated code swapped while a breakpoint exists | None until the first is set | mGBA, Dolphin |
| No debugging under the fast engine | None; tools need the interpreter | PCSX-Redux |

- Mesen's hook layer is a set of templates, all but the interrupt one forced inline, one per event kind
  (instruction, memory read and write, typed access, idle cycle, halt, video read, write, and cycle, interrupt),
  each specialised by processor kind ([Emulator.h][mesen-emu], lines 285 to 353; observed).
  Inside the debugger one flag per access kind is tested before any list is scanned,
  so a write breakpoint costs reads only one flag test ([BreakpointManager.h][mesen-bpm-h], lines 46 to 60; observed).
- ares's Game Boy processor tests the tracer's flag on every instruction and builds text only when tracing is on
  ([ares GB debugger][ares-gbdbg], lines 22 to 30; observed; "one test" is inference).
- jgenesis's inner step takes a compile-time boolean,
  and when it is set the 68000 runs against a bus wrapper that carries the debugger
  ([api.rs][jg-api], lines 225 to 252 and 330 to 358; observed).
  Rewriting the main loop for this in 0.12.0 broke turbo input, fixed in 0.12.1
  ([jgenesis changelog][jg-log], lines 186 to 188).
- mGBA reaches memory through a table of functions; the first watchpoint saves the table and installs checking shims,
  and removing the last restores it ([memory-debugger.c][mgba-memdbg], lines 138 to 161; [debugger.c][mgba-dbg],
  lines 440 to 452; observed).
  Execution breakpoints are checked against a list, filtered by a Bloom filter once there are more than three
  (same file, lines 221 to 231; observed).
- Dolphin's recompiler treats breakpoints as code-generation inputs:
  a code breakpoint invalidates the cache for its 4 bytes,
  and the first memory check clears the whole cache "so it can switch to watchpoint-compatible code"
  ([BreakPoints.cpp][dol-bp], lines 118 and 361 to 364; quoted).
  PCSX2 checks breakpoints from recompiled code, and its detection of whether a write changes memory is commented out
  ([PCSX2 Breakpoints.cpp][pcsx2-bp], lines 26 and 232 to 258; observed);
  PPSSPP skips optimisation passes in blocks with breakpoints ([`R1-44`][r44-proc]).
- dust keeps per processor optional callbacks for exceptions, breakpoints, and watchpoints,
  and a three-level sparse watchpoint table whose levels of `0x800`, `0x800`,
  and `0x400` entries cover the 2^32-byte address space with two bits per byte
  ([debug.rs][dust-debug], lines 5 to 26 and 159 to 223; observed; the product is calculated).
- Pattern (inference): designs that added hook points per core after the cores existed left tools uneven,
  as in BizHawk ([`R1-64`][r64-poor]), jgenesis, whose processor debugging covers only the Genesis family
  ([`R1-62`][r62-front]), and mGBA, whose ARM debugger still aborts when asked to set a software breakpoint
  ([debugger.c][mgba-dbg], lines 400 to 414; observed).

### Breakpoints, conditions, and side-effect-free access

- Mesen compiles each condition once when breakpoints are set,
  and a "marked" breakpoint adds an event to the event viewer instead of stopping;
  a "forbid" kind suppresses breaks in a range ([BreakpointManager.cpp][mesen-bpm], lines 21 to 143; observed).
- Dolphin's breakpoints and memory checks carry an optional condition and separate log and break flags,
  and a temporary breakpoint serves step-over and run-to-here
  ([BreakPoints.h][dol-bph], lines 20 to 41 and 80 to 84; observed).
  PCSX2 breakpoints can log a message built from expressions instead of stopping
  ([PCSX2 Breakpoints.cpp][pcsx2-bp], lines 42 to 48; observed).
- mGBA's watchpoints are write, read, read-write, change, and write-that-changes,
  and it enters the debugger for a manual stop, an attach, a breakpoint, a watchpoint, an illegal opcode,
  or a stack-trace event ([mGBA debugger.h][mgba-dbgh], lines 56 to 92; observed). jgenesis 0.12.0 halts mid-instruction
  on a breakpoint, and 0.13.0 adds interrupt breakpoints ([jgenesis changelog][jg-log], lines 132 to 136 and 207 to
  211).
- MAME's expression syntax marks each memory access as side-effect suppressed or not,
  and suppression applies to writes too
  ([MAME debugger][mame-dbg], "Memory accesses").
  ares's GDB notes ask that memory reads "should not affect the game" and see emulated cache "but never cause a flush",
  while writes may behave like a processor store ([ares GDB readme][ares-gdb], lines 12 and 49 to 69; quoted).
- Dolphin's GDB stub reads only where its memory map says the address is RAM and returns an error otherwise,
  so a GDB read never touches a device register ([GDBStub.cpp][dol-gdb], lines 808 to 838; observed).

### Trace logs, event views, code-data logs, and profilers

- Mesen keeps a ring of 30,000 rows per processor of raw state, formats text only when shown or written,
  filters rows with the breakpoint condition language, and records only displayed or logged processors
  ([BaseTraceLogger.h][mesen-trace-h], lines 145 and 296 to 476; observed).
  Its documentation warns that log files can reach "several GBs worth of data in a few seconds"
  ([Mesen trace logger][mesen-trace], version 0.9.9).
- MAME condenses loops to one line by default
  ([MAME execution commands][mame-exec], "trace");
  ares's tracer keeps a first-execution mask and a short history that suppresses tight loops and counts omitted lines
  ([ares tracer][ares-tracer], lines 40 to 96; observed);
  FCEUX can log only instructions executed or data read for the first time
  ([FCEUX trace logger][fceux-trace]; observed).
  Three tools converge on the same two filters (inference).
- At about 1.79 MHz for the NES processor
  (from memory),
  an assumed 3.5 cycles an instruction, and an assumed 100 bytes a line,
  an unfiltered text trace runs at about 51 MB a second; a processor at 93.75 MHz
  (from memory, the N64's)
  at one instruction a cycle gives over 9 GB a second
  (calculated; the line length and cycles per instruction are assumptions).
  Unfiltered whole-run text traces are therefore practical only for 8-bit systems over short windows (inference).
- Mesen's event viewer records each event's operation, program counter, scanline,
  and cycle for two frames and draws them on a scanline-by-cycle grid
  ([BaseEventManager.h][mesen-evt], lines 18 to 91; observed).
  Dolphin's branch watch records branches by origin and destination and narrows the set like a memory search
  ([BranchWatch.h][dol-bw], lines 104 to 268; observed).
- A code-data log keeps one flag byte per byte of the medium.
  Mesen saves it with a header carrying the game's CRC32
  ([CodeDataLogger.h][mesen-cdl], lines 11 to 78; observed);
  FCEUX's log is "essentially a mask" the size of the ROM, merges sessions,
  and can export a ROM stripped to the logged bytes ([FCEUX code-data logger][fceux-cdl]; observed).
- Mesen's profiler sums exclusive and inclusive cycles per function from call and return events,
  excludes interrupt frames from the caller, and caps the call stack at 100 entries
  ([Profiler.cpp][mesen-prof], lines 22 to 195; observed).
  Symbols are imported by Mesen's interface for eight assembler, compiler, and object formats
  ([MesenCE integration folder][mesen-int], listing; observed)
  and by PCSX2 from the loaded ELF on a thread the processor thread can interrupt
  ([SymbolImporter.h][pcsx2-sym], lines 18 to 42; observed).

### Traces as test oracles

- nestest's author says it runs "all tests in sequence" when started at a fixed address and that a real NES passes it
  ([nestest notes][nestest]);
  the NESdev wiki tells users to compare against a log made with Nintendulator,
  verified "aside from some minor details of the power-up state" ([NESdev emulator tests][nesdev-tests], line 41).
  The log itself, `qmtpro.com/~nes/misc/nestest.log`, was not opened as a precaution,
  because it holds the test program's instruction bytes; that is why it has no link.
- Gameboy Doctor compares a per-instruction state log with an emulator that passes Blargg's tests
  and finds "the exact tick where your emulator's state diverges";
  it skips the boot ROM by starting from the post-boot register state, holds the line counter constant,
  and supports only the instruction tests, as the most useful for first debugging,
  warning that small timing differences may cause divergences between working emulators on other tests
  ([Gameboy Doctor][gbdoc]; quoted, default branch).
- SingleStepTests turns traces into unit tests: each SM83 opcode file holds 1,000 cases of start state, RAM, end state,
  and bus activity per M-state ([sm83 README][sst-sm83]; observed).
- Oracles rank, by inference across these sources and [`R1-01`][r01-oracles]: hardware captures
  (MartyPC's 8088 sets, [`R1-67`][r67-marty]);
  a test program's own verdict; one trusted emulator's trace
  (nestest's log, Gameboy Doctor, most SingleStepTests sets);
  and the project's earlier output (Dolphin's and PCSX2's dump runs, [`R1-53`][r53-tests], [`R1-42`][r42-tests]).
  The lower ones detect change or agreement, not correctness.
- A trace is the step after a test fails, finding the first differing instruction
  (inference from Gameboy Doctor and SkyEmu);
  both sides must pin every other source of difference, the same determinism [`R2-08`][r2-08] needs.
- Recorded graphics command streams, replayed without the game or processor, are already covered by [`R2-05`][r2-05];
  this note adds only the legal limit under "Legal and provenance findings".

### GDB stubs and debugger threads

- The GDB remote protocol frames packets with a modulo-256 checksum, and its minimum is the reason for halting,
  register reads and writes, and memory reads and writes, with run control by continue,
  and by step where the hardware helps; every other command is optional ([GDB remote overview][gdb-ov]).
  Breakpoint packets cover software, hardware, write, read, and access kinds
  ([GDB packets][gdb-pk]); an emulator sees every fetch, so every breakpoint can be a hardware one (inference).
- The same page defines backward continue and backward single-step packets, one instruction in reverse.
  GDB offers reverse-continue and reverse-step commands when the target supports reverse execution,
  and says "Some remote targets, typically full system emulators, support reverse execution directly"
  ([GDB reverse execution][gdb-rev]).
  `gdbstub` 0.7.7 has target extensions for reverse continue and reverse step
  ([gdbstub reverse execution][gdbstub-rev]),
  so a rewind-based step-back can reach GDB through standard packets (inference).
- ares has a system-neutral GDB server with per-system hooks for memory, registers, address normalising,
  and cache invalidation, with the N64 as reference ([ares GDB readme][ares-gdb], lines 3 to 140).
  Dolphin's stub listens on every interface when a port is set
  ([GDBStub.cpp][dol-gdb], lines 1051 to 1071; observed),
  as do SkyEmu's and PCSX-Redux's servers, with no authentication described ([`R1-92`][r92-rare]);
  a stub grants memory writes, so an exposed one is remote control of the emulated machine (inference).
- The `gdbstub` crate, version 0.7.7 as read, MIT or Apache-2.0 by crates.io,
  implements the protocol with `no_std` support; the integrator supplies a connection and a target,
  and drives it either from a blocking loop on its own thread or as a state machine fed by the emulator,
  which suits a single-threaded loop ([gdbstub][gdbstub];
  prose sections only). rustboyadvance-ng uses it ([`R1-67`][r67-rbang]).
- PPSSPP queues every mutation from other threads to the processor thread and has the caller wait,
  takes a frame lock for frequent reads, and pushes events such as stepping to each connection's mailbox
  ([DebuggerThreading.md][ppsspp-threads], lines 13 to 48 and 129 to 132).
  The same file records deadlocks fixed one by one and the rule "never make the CPU thread wait for a thread that is
  (or may be) waiting on the CPU thread" (lines 66 to 80 and 104 to 120; quoted).

### Scripting

- mGBA's documented Lua interface offers frame-level callbacks only, such as frame, reset, and keys read,
  plus memory reads by domain; the page lists no per-address callback (searched for "watch" and "breakpoint")
  ([mGBA scripting][mgba-script], generated from 0.10.2).
  Panda3DS runs scripts at the end of a frame, and SkyEmu has none of its own
  ([`R1-37`][r37-tools]; [`R1-33`][r33-auto]).
- Mesen, BizHawk, PCSX-Redux, and MAME offer callbacks on memory access or execution
  ([`R1-61`][r61-dbg]; [`R1-64`][r64-tools]; [`R1-41`][r41-dbg]; [`R1-54`][r54-dbg]);
  per-access callbacks therefore sit on the debugger hooks (inference, as Mesen runs scripts under the debugger).
- MAME says its Lua interface may change without notice ([`R1-54`][r54-dbg]);
  a scripting surface is a published interface with its own versioning cost (inference).

### Cheat devices as hardware

- The NES Game Genie sits between cartridge and console and replaces the cartridge's response
  for up to three addresses in the upper half of the processor space,
  each with an optional compare value "to only replace the byte if the original byte matches the compare"
  ([NESdev Game Genie][nesdev-gg], "Technical").
  Some codes rely on bus conflicts; one Zelda code crashes if they are not emulated (same page, "Bugs"; observed).
- The Ninth Circuit described the same mechanism: the device blocks one data byte the cartridge sends and replaces it,
  and "does not alter the data that is stored in the game cartridge" ([Galoob v Nintendo][galoob], Facts, paragraph 4).
- Pan Docs describes the Game Boy Game Genie as comparing address and old data on every read of the ROM area,
  while the GameShark works by "hooking the original VBlank interrupt handler, and re-writing RAM values each frame",
  so it "cannot be used to patch program code in ROM" ([Pan Docs cheats][pandocs-shark]; quoted, a hedged account).
- Two hardware classes follow (inference): a read substitution on the cartridge bus,
  and a RAM writer run once a frame inside the game.
- Later formats are small languages: Action Replay DS codes have writes of three widths, masked conditions, a loop,
  registers, arithmetic, and block copies
  ([melonDS AREngine.cpp][mel-ar], lines 42 to 430; observed),
  and PPSSPP's PSP formats include conditions on held buttons
  ([CwCheat.cpp][ppsspp-cw], lines 662 to 663 and 1002 to 1030; observed).
  PCSX2 uses one line format for cheats, user patches, and its database's fixes,
  with a field saying whether a line applies at boot, on every vertical sync, or both
  ([Patch.h][pcsx2-patch], lines 4 to 48).
- Encrypted formats need decoders that the register closes as possible seed tables: mGBA's GBA vendor decoders,
  jgenesis's decoders, and Dolphin's Action Replay decryption ([register][reg]).
  That later GBA and console formats are encrypted is from memory.

### Cheat engines in emulators

- SameBoy models both Game Boy formats, the GameShark included, as substitution on read,
  found through a 256-bucket table with an early exit when no cheat is active
  ([SameBoy cheats.c][sb-cheats], lines 9 to 65 and 159 to 228; observed).
  It saves its list as a dump of its in-memory records and refuses a file whose record size differs (lines 287 to 370).
  A read patch wins on every read, where the hardware's frame writer lets a game's own write stand
  until the next frame (inference).
- Mesen 2 converts eleven code kinds for five processors into one internal record of memory type, address,
  optional compare, value, and processor; read codes sit behind a per-bank flag array,
  so a bank with no cheat costs one test, and RAM codes are written on refresh
  ([CheatManager.h][mesen2-cm-h]; [CheatManager.cpp][mesen2-cm], lines 36 to 56 and 453 to 478; observed).
- mGBA's engine is a device attached to the processor,
  with typed operations and ROM patches whose originals are restored when a set is disabled;
  a patch with a compare is placed in the first ROM bank that matches, a static stand-in for the live compare
  ([mGBA cheats.c][mgba-cheats], lines 100 to 165; observed; "stand-in" is inference).
- RetroArch has two handlers.
  Codes the core handles reach it as text through two calls, clear and set by index
  ([libretro.h][lr-h], lines 10050 to 10066; observed).
  Codes the frontend handles are applied to the core's memory map,
  which the header says "can be used by the frontend to provide cheats, achievements, or debugging capabilities"
  (lines 1540 to 1543),
  with set, increase, decrease, and conditional operations ([cheat_manager.c][ra-cheat], lines 2057 to 2276; observed).
- Memory search: SameBoy filters RAM with the debugger's expression engine against old and new values while paused
  ([cheat_search.c][sb-search], lines 16 to 141; observed);
  RetroArch searches the memory map with nine comparisons
  ([cheat_manager.c][ra-cheat], lines 1455 to 1463; observed),
  and its guide tells users to restore a state mid-search ([libretro cheat guide][lr-cheat], lines 48 to 50).

### Cheats, states, determinism, and recompilers

- Panda3DS applies cheats once a frame after display, PCSX2 on vertical sync or at boot,
  and PPSSPP on a scheduler event at a set interval of emulated time
  ([`R1-37`][r37-tools]; [Patch.h][pcsx2-patch]; [CwCheat.cpp][ppsspp-cw], lines 249 to 330; observed).
  A cheat applied at a fixed emulated point is deterministic given the same list (inference).
- PPSSPP always registers its cheat event because it wants states "compatible whether cheats on or off",
  and repairs older states that left cheats "dead for the rest of the session"
  ([CwCheat.cpp][ppsspp-cw], lines 257 to 298).
- PPSSPP invalidates the recompiler's cache over every range a cheat writes "so code a cheat patches gets recompiled"
  (same file, lines 30 to 33 and 368 to 372); a recompiling core that skips this loses the cheat silently (inference).
- mGBA can carry the cheat list in a state as an optional chunk ([`R1-32`][r32-state]);
  Mesen stores active cheats in movies ([`R1-61`][r61-states]);
  gopher64 had to stop re-running cheats on loading rollback states ([`R1-67`][r67-gopher]);
  Flycast disables cheats online ([`R1-52`][r52-state]).

### Achievements: rcheevos and what a host supplies

- rcheevos is MIT-licensed ([rcheevos licence][rc-lic]; [upstream licence][rc-up]); RetroArch's copy is 12.4.0
  ([changelog][rc-log], line 1).
  Its README describes a runtime, a request builder, and a hasher, and says the library makes no network connections:
  "Clients must get data from RetroAchievements, and pass the response down" ([rcheevos README][rc-readme]).
- The host supplies a function that reads bytes at an achievement address and one that sends an HTTP request
  and hands back the reply; it calls a processing function each frame and an idle function while paused,
  tells the client of resets, and saves and restores the client's progress with states
  ([rc_client.h][rc-client], lines 23 to 57, 879 to 931; observed).
  A header comment says one thread owns a client (lines 13 to 15).
- Hardcore is on by default, and turning it on with a game loaded raises a reset event and stops processing
  until the host resets; a pause limit lets a host stop pause spam
  ([rc_client.h][rc-client], lines 65 to 76 and 891 to 894).
- Memory maps are data in the library: 61 region tables, referenced by 63 console descriptors
  (one empty),
  give a flat achievement address, the real address, and a type
  ([consoleinfo.c][rc-consinfo]; counted),
  so every host must present the same flat layout per console, banked RAM included (inference).
  Some regions are owned by system software, so replacement firmware that lays them out differently breaks achievements:
  PCSX ReARMed is listed as unusable because its built-in BIOS zeroes that RAM
  ([unsupported emulators][radocs-unsup]); this ties achievements to [`R2-12`][r2-12].
- Hashing takes a path or buffer and host-supplied file and disc readers; most cartridge systems hash the whole file,
  disc consoles hash the boot program
  ([rc_hash.h][rc-hash], lines 26 to 98 and 149 to 180; [game identification][radocs-id]).
  Build switches leave out encrypted-media hashing ([changelog][rc-log], v12.0.0).
  The hash-to-game table is not in the library; a host can fetch it from the server per console
  ([rc_client.h][rc-client], lines 410 to 412).
- One Rust binding exists (searched crates.io for "rcheevos"), `rcheevos-sys` 0.1.0,
  published once in 2024 with a repository that returned 404
  ([crates.io][rcsys]; research log); gopher64 links the C library ([`R1-67`][r67-gopher]).
- RetroArch builds the client's view from the core's memory map, falling back to system RAM then save RAM
  ([cheevos.c][ra-cheevos], lines 153 to 199).
  SkyEmu answers reads per system through its own bus and debug reads
  ([SkyEmu main.c][sk-main], lines 1909 to 1960; observed),
  and keeps progress in each state and rewind frame (lines 1180 to 1242).
- PPSSPP's achievements file says in its header that it is derived from DuckStation's
  and carries a notice including CC BY-NC-ND 4.0; it was opened under PPSSPP's open tier, reading stopped at the header,
  and the path, `hrydgard/ppsspp` `Core/RetroAchievements.cpp`, stays a code span because a line walling it is proposed
  (research log).

### Hardcore mode and its enforcement

- The service's compliance page fails an emulator that loads states, allows rewind, slow motion, or frame advance,
  allows gameplay-altering cheats, or enters hardcore without a reset, or that sends a non-unique user agent
  ([hardcore requirements][radocs-hc], section G, last updated 2026-12-01).
  Its section B adds memory editors, debuggers, scripting, and recorded input playback to the prohibited list,
  and section C asks for a user agent naming the emulator and its version
  (secondary: one gatherer's report, and [`R2-10`][r2-10] records sections B and C;
  the prose filter drops sections A to C, so this pass could not re-check them).
  Section D asks for six months public before approval; section F a privacy policy and a licence list of shipped cores;
  section H bans one emulator that shipped a cheat tool to hardcore players and then bypassed its suspension
  (same page).
- The player rules allow fast-forward as "the only accepted exception" ([hunting rules][radocs-rules]).
- RetroArch checks settings and frontend cheats before turning hardcore on, stops slow motion and rewind,
  forces a state to netplay clients so they leave hardcore too, and pauses hardcore for any manual frame delay,
  black-frame insertion, or a core option the library lists as disallowed
  ([cheevos.c][ra-cheevos], lines 928 to 1175; [rc_libretro.c][rc-libretro], lines 31 to 166; observed).
- SkyEmu scatters its checks: state loading, rewind, slow speeds, every debug tool but the statistics panel,
  the HTTP server, and Action Replay cheats are each refused in hardcore,
  and its own comment admits that turning hardcore off in server mode "doesn't do much as it can be re-enabled"
  ([SkyEmu main.c][sk-main], lines 2921 to 3273, 6778 to 6779, 7303 to 7380, 8793 to 8794, and 8958 to 8959; observed).
- The cause of both patterns is that hardcore is a session policy the library cannot see (inference).

### Rust logging and features

- `log` can remove levels at compile time,
  and "Libraries should avoid using the max level features because they're global"
  ([log 0.4.35][log-docs], "Compile time filters");
  `tracing` has the same scheme, and its call sites cache the subscribers' interest after the first hit
  ([tracing 0.1.44][tracing-lf]; [tracing-core 0.1.36][tracing-cs]).
- Cargo unifies features across a build, so "features should be additive" ([Cargo features][cargo-feat]).
  A core crate that sets a level feature changes logging for every crate in the build,
  so only final binaries choose static levels, and turning on a hook feature may not change emulation (inference).
- MartyPC gates trace and validation behind five features off by default and gates the trace sink at run time
  ([MartyPC Cargo.toml][marty-cargo], lines 77 to 93; [8088 module][marty-cpu], lines 92 to 115; observed);
  jgenesis filters `log` levels at run time
  ([jgenesis Cargo.toml][jg-cargo], lines 30 to 56; inference from `log` without level features and `env_logger`).
- No published measurement of a disabled run-time-filtered log call per instruction was found
  (searched the three docs.rs pages above),
  and none of a hooked step's idle cost
  (searched [`R1-60`][r60-tests], [`R1-61`][r61-open], and [`R1-62`][r62-open], whose open questions ask it,
  and the jgenesis changelog for "debug").

### Legal and provenance findings

These are findings, not legal advice.

- Galoob held that the device created no derivative work, its effects being temporary
  ([Galoob v Nintendo][galoob]; [`R0-02`][r0-02-deriv]);
  Micro Star limits this where a distributed file re-describes game content ([`R0-02`][r0-02-deriv]).
  User-entered codes stay on the Galoob side (inference).
- Cheat databases are compilations of codes by device makers
  and hobbyists, derived from games' memory layouts (inference).
  None studied states an origin and a grant: DuckStation's `duckstation/chtdb`
  (closed: no grant on its tables, so no link),
  Mesen's databases ([`R1-61`][r61-legal]), and Snes9x's bundled third-party file ([`R1-51`][r51-state]).
- A code-data log's stripped ROM export, a trace that prints instruction bytes,
  and a graphics dump of a commercial game each copy part of the game
  (inference from the FCEUX page and Gameboy Doctor's line format);
  the register already closes PPSSPP's frame-dump repositories.
- The service adds risks: a third party approves each emulator and changes its rules
  (edited 2026-12-01),
  compliance needs a privacy policy, and a stored login token is a credential
  (SkyEmu keeps it in a text file, [SkyEmu retro_achievements.cpp][sk-ra], lines 839 to 864; observed).
  Achievement code circulates between emulators, as PPSSPP's header shows,
  so Rustalgia's integration has to be written from the library's headers
  and the service's documentation only (inference).

## Options and trade-offs

The options say how the tools reach the core.
They combine; the recommendation picks a base and adapters.

### 1. Debug hooks compiled into the core

- **What:** the processor and bus contracts carry a fixed set of hook points
  (instruction with a state record, memory access with its kind, interrupt, video events);
  a compile-time parameter selects a hooked or plain step,
  and the hooked step tests at run time whether a tool is attached.
- **Costs:** the core is compiled twice where both steps exist, as jgenesis's SH-2 is ([`R1-62`][r62-poor]);
  the hook set has to be designed before the first core.
- **Gains:** near-zero idle cost; one mechanism for breakpoints, traces, cheats, scripts, and achievements;
  tools even across cores, which retrofitted designs lack ([`R1-64`][r64-poor]).
- **Used by:** Mesen and ares with a run-time test; jgenesis and dust with a compile-time choice.

### 2. A separate debug build

- **What:** Cargo features or a build profile that compile debugging in, with the shipped build lacking it.
- **Costs:** a rebuild to debug a user's problem; features must stay additive
  ([Cargo features][cargo-feat]); two binaries to test.
- **Gains:** the shipped build carries nothing; fits costly instrumentation such as per-cycle validation.
- **Used by:** dust, rustboyadvance-ng, and MartyPC ([`R1-67`][r67-dust]; [MartyPC Cargo.toml][marty-cargo]).

### 3. An external GDB stub only

- **What:** the core offers only stop reasons, register and memory access, and run control,
  and every tool is a GDB client.
- **Costs:** no trace, event view, code-data log, or cheat; GDB knows nothing of scanlines or devices;
  a stub on the network needs binding to loopback (inference from [GDBStub.cpp][dol-gdb]).
- **Gains:** a small contract met by [`R2-10`][r2-10]'s minimum; existing clients and symbol support;
  `gdbstub` exists for Rust ([gdbstub][gdbstub]).
- **Used by:** melonDS, whose only debugger is a GDB stub offered as a build option ([`R1-34`][r34-dbg]);
  DeSmuME offers its stub beside its own tools ([`R1-35`][r35-tools]).

### 4. Scripting

- **What:** an embedded language with frame callbacks, memory access by region, and, on top of hooks,
  per-access callbacks.
- **Costs:** a published interface to keep stable, which MAME declines to promise ([`R1-54`][r54-dbg]);
  a language runtime in the frontend; per-access callbacks need option 1 underneath.
- **Gains:** user tools, bots for tests, and automation without changes to the core.
- **Used by:** Mesen, BizHawk, PCSX-Redux, and MAME per access; mGBA and Panda3DS per frame.

### 5. Frontend tools over a memory map

- **What:** the core publishes typed memory regions; the frontend implements cheats, search, and achievements on them.
- **Costs:** no read substitution or exact timing; a register whose read has side effects cannot appear
  ([`R2-10`][r2-10]); cores that map memory badly break achievements ([unsupported emulators][radocs-unsup]).
- **Gains:** any core that publishes a memory map gets search, simple codes, and achievements with no further core work
  ([`R1-63`][r63-ach]; search from [cheat_manager.c][ra-cheat]).
- **Used by:** RetroArch, with BizHawk's memory domains as the nearest equivalent.

### Recommendation

Make option 1 the base, with the compile-time choice of step and a run-time test of an attached tool;
use option 2 only for costly instrumentation, as additive features;
build the GDB stub of option 3 and the scripting of option 4 as adapters over option 1, scripting at frame level first;
and use option 5's typed regions as the one memory view for cheats, search, achievements, and debuggers.
The reasons are the uneven tools and rewritten loops where hooks came late, the four tool families' shared needs,
and the RetroAchievements rules, which treat debuggers, scripts, and cheats as one class; the owner decides.
The core contract this implies, and the content rules for cheats,
are under [Implications for Rustalgia](#implications-for-rustalgia).

## Implications for Rustalgia

- **The core boundary ([`R2-10`][r2-10]):** the [Recommendation](#recommendation) implies that the contract exposes:
  1. A hook set per processor and bus: each executed instruction with registers and a cycle stamp from one named clock,
     each memory access with its kind (fetch, read, write, DMA, a debugger's look), interrupts, and video events.
  2. A side-effect-free read for every region and device, distinct from a write that may have effects,
     and typed memory regions that a frontend maps to the rcheevos flat layout per console.
  3. Stop reasons, a one-instruction step, and run control,
     with mutations taken only on the emulation thread and events pushed out.
  4. A cheat service of two parts, read substitution with optional compare and bank,
     and a RAM writer run at a scheduled emulated point, with code-write notices to any recompiler.
  5. Room in the state for the active cheat list and the achievement client's progress.

  The debugger's look matches [`R2-02`][r2-02]'s bus flag,
  and the regions match [`R1-92`][r92-core]'s "memory exposed by region"
  ([Reaching into the core](#reaching-into-the-core-without-slowing-it)).
  For [`R2-12`][r2-12], a replacement firmware image has to keep the memory layout
  that achievement maps read in system-owned RAM, or those achievements break.
- **Session modes ([`R2-10`][r2-10], [`R2-09`][ph2]):** one frontend-owned mode, entered only through a reset,
  gates states, rewind, slow motion, frame advance, cheats, debuggers, scripts, replays, and remote control together,
  every tool RetroAchievements names, so no host repeats SkyEmu's scattered checks
  ([Hardcore mode](#hardcore-mode-and-its-enforcement); debuggers and scripts rest on section B, secondary).
- **Verification ([`R2-15`][ph2]):** the per-instruction record drives file traces,
  an in-process comparator against a reference log or vector set, and the differential fuzzer of [`R2-01`][r2-01];
  each test labels its oracle by the ranking under [Traces as test oracles](#traces-as-test-oracles).
- **Testing tools ([`R4-10`][n410]):** a trace service with first-execution and loop filters and lazy formatting,
  built once for all cores; code-data logs as coverage reports for homebrew and own test programs,
  with no stripped-ROM export; static log levels chosen only in final binaries.
- **States ([`R2-08`][r2-08]):** tagged frontend blocks for cheats and achievement progress,
  cheats applied at a scheduled point, and never re-run on a rollback load
  ([Cheats, states, determinism](#cheats-states-determinism-and-recompilers)).
- **Content, dependencies, and release ([`R4-04`][n404], [`R4-13`][n413], [phase 6][ph6]):** accept user-entered codes
  only, parse each device format per system into one record, ship no cheat database, and support no encrypted format
  whose decoder needs seed tables ([Legal and provenance findings](#legal-and-provenance-findings)).
  `gdbstub` (MIT or Apache-2.0) and rcheevos (MIT) are candidates for the dependency review,
  rcheevos built without encrypted-media hashing and linked through a binding written for Rustalgia.
  RetroAchievements approval needs six months public, a privacy policy, a licence list,
  and a unique user agent naming the version (section C secondary).

## Open questions

- What does the hooked step cost on phone cores with no tool attached,
  and what does a disabled run-time-filtered log call cost per instruction?
  No published figure was found (searches under [Rust logging and features](#rust-logging-and-features));
  a phase 5 benchmark beside [`R5-03`][ph5] can measure it.
- Does a rewind-based step-back, restoring a state and re-running to the instruction before,
  answer GDB's backward packets fast enough for interactive use?
  The protocol and `gdbstub` support the packets; only a phase 5 spike can time it.
- Will RetroAchievements approve a Rustalgia build?
  Only after six months public; release planning in [phase 6][ph6].

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version,
and a page's own date is given where it shows one.

- Notes of this repository: [`R0-02`][r0-02-deriv], [`R1-01`][r01-oracles], [`R1-90`][r90-tools], [`R1-92`][r92-core],
  the studies of [SameBoy][r30-state], [mGBA][r32-other], [SkyEmu][r33-auto], [melonDS][r34-dbg], [DeSmuME][r35-tools],
  [Panda3DS][r37-tools], [PCSX-Redux][r41-dbg], [PCSX2][r42-tests], [PPSSPP][r44-proc], [Snes9x][r51-state],
  [Flycast][r52-state], [Dolphin][r53-tests], [MAME][r54-dbg], [ares][r60-tests], [Mesen][r61-dbg],
  [jgenesis][r62-front], [RetroArch][r63-ach], [BizHawk][r64-tools], and [the Rust emulators][r67-dust],
  and the phase 2 notes [`R2-01`][r2-01], [`R2-02`][r2-02], [`R2-05`][r2-05], [`R2-08`][r2-08], [`R2-10`][r2-10],
  and [`R2-12`][r2-12].
- Open-tier code, pinned: MesenCE [Emulator.h][mesen-emu], [BreakpointManager.h][mesen-bpm-h],
  [BreakpointManager.cpp][mesen-bpm], [BaseTraceLogger.h][mesen-trace-h], [BaseEventManager.h][mesen-evt],
  [CodeDataLogger.h][mesen-cdl], [Profiler.cpp][mesen-prof], and [integration folder][mesen-int] (listing);
  Mesen 2 [CheatManager.h][mesen2-cm-h] and [CheatManager.cpp][mesen2-cm]; Dolphin [BreakPoints.h][dol-bph],
  [BreakPoints.cpp][dol-bp], [GDBStub.cpp][dol-gdb], and [BranchWatch.h][dol-bw]; mGBA [debugger.h][mgba-dbgh],
  [debugger.c][mgba-dbg], [memory-debugger.c][mgba-memdbg], and [cheats.c][mgba-cheats]; ares [GDB readme][ares-gdb],
  [instruction tracer][ares-tracer], and [Game Boy debugger][ares-gbdbg]; jgenesis [api.rs][jg-api],
  [changelog][jg-log], and [Cargo.toml][jg-cargo]; dust [debug.rs][dust-debug];
  MartyPC [Cargo.toml][marty-cargo] and [8088 module][marty-cpu]; PCSX2 [Breakpoints.cpp][pcsx2-bp],
  [SymbolImporter.h][pcsx2-sym], and [Patch.h][pcsx2-patch];
  PPSSPP [DebuggerThreading.md][ppsspp-threads] and [CwCheat.cpp][ppsspp-cw];
  SameBoy [cheats.c][sb-cheats] and [cheat_search.c][sb-search]; melonDS [AREngine.cpp][mel-ar];
  RetroArch [cheat_manager.c][ra-cheat], [cheevos.c][ra-cheevos], and [libretro.h][lr-h];
  rcheevos as copied in RetroArch, [licence][rc-lic], [README][rc-readme], [changelog][rc-log],
  [rc_client.h][rc-client], [rc_hash.h][rc-hash], [consoleinfo.c][rc-consinfo], and [rc_libretro.c][rc-libretro];
  SkyEmu [main.c][sk-main] and [retro_achievements.cpp][sk-ra]; SingleStepTests [sm83 README][sst-sm83].
- Open-tier prose: [MAME debugger][mame-dbg] and [execution commands][mame-exec] (0.289);
  [Mesen trace logger][mesen-trace] (0.9.9, 2020-02-01);
  [FCEUX trace logger][fceux-trace] and [code-data logger][fceux-cdl]; [mGBA scripting][mgba-script] (0.10.2);
  [libretro cheat guide][lr-cheat]; [NESdev Game Genie][nesdev-gg]
  (last edited 5 April 2024);
  [NESdev emulator tests][nesdev-tests]
  (revision 24686); [Pan Docs cheats][pandocs-shark]; [nestest notes][nestest] (V1.00).
- Prose of sources proposed for the register: RetroAchievements [hardcore requirements][radocs-hc] (2026-12-01),
  [game identification][radocs-id] (2024-11-29), [unsupported emulators][radocs-unsup] (2026-08-02),
  and [hunting rules][radocs-rules] (2026-06-30); GDB manual [remote overview][gdb-ov], [packets][gdb-pk],
  and [reverse execution][gdb-rev]; [Gameboy Doctor][gbdoc] (default branch); [rcheevos upstream licence][rc-up]
  (default branch).
- Crates and Rust documentation: [gdbstub 0.7.7][gdbstub] and its [reverse execution module][gdbstub-rev],
  [log 0.4.35][log-docs], [tracing 0.1.44][tracing-lf], [tracing-core 0.1.36][tracing-cs], [Cargo features][cargo-feat],
  and [rcheevos-sys on crates.io][rcsys].
- Case law: [Lewis Galoob Toys v Nintendo][galoob], 964 F.2d 965 (9th Cir. 1992), the opinion.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r0-02-deriv]: ../policy/R0-02-legal-baseline.md#derivative-works-loading-and-ownership
[r01-oracles]: ../systems/overview/R1-01-primer-8-and-16-bit.md#tests-and-their-oracles
[r90-tools]: ../synthesis/R1-90-functional-area-map.md#verification-firmware-per-game-data-and-tools
[r92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r92-rare]: ../synthesis/R1-92-feature-baseline.md#rare-features-and-who-has-them
[r92-imp]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[r2-01]: R2-01-cpu-execution.md
[r2-02]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[r2-05]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[r2-08]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[r2-10]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[r2-12]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[r30-state]: ../../emulators/nintendo/R1-30-sameboy.md#state-rewind-and-debugging
[r32-other]: ../../emulators/nintendo/R1-32-mgba.md#other-features
[r32-state]: ../../emulators/nintendo/R1-32-mgba.md#saved-state
[r33-cpu]: ../../emulators/nintendo/R1-33-skyemu.md#processor-execution
[r33-auto]: ../../emulators/nintendo/R1-33-skyemu.md#automation
[r34-dbg]: ../../emulators/nintendo/R1-34-melonds.md#wireless-and-debugging
[r35-tools]: ../../emulators/nintendo/R1-35-desmume.md#tools
[r37-tools]: ../../emulators/nintendo/R1-37-panda3ds.md#state-saves-and-tools
[r41-dbg]: ../../emulators/sony/R1-41-pcsx-redux.md#debugger-scripting-and-remote-control
[r42-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[r44-proc]: ../../emulators/sony/R1-44-ppsspp.md#processor-and-memory
[r51-state]: ../../emulators/nintendo/R1-51-snes9x.md#how-state-is-saved
[r52-state]: ../../emulators/sega/R1-52-flycast.md#how-state-is-saved-and-rollback-netplay
[r53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[r54-dbg]: ../../emulators/multi-system/R1-54-mame.md#debugger-scripting-and-tools
[r60-tests]: ../../emulators/multi-system/R1-60-ares.md#tests-and-published-results
[r61-dbg]: ../../emulators/multi-system/R1-61-mesen.md#the-debugger
[r61-states]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[r61-legal]: ../../emulators/multi-system/R1-61-mesen.md#legal-findings
[r62-front]: ../../emulators/multi-system/R1-62-jgenesis.md#frontends-and-threads
[r62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[r62-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[r62-imp]: ../../emulators/multi-system/R1-62-jgenesis.md#implications-for-rustalgia
[r62-open]: ../../emulators/multi-system/R1-62-jgenesis.md#open-questions
[r61-open]: ../../emulators/multi-system/R1-61-mesen.md#open-questions
[r63-ach]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-content-achievements-and-security
[r64-tools]: ../../emulators/multi-system/R1-64-bizhawk.md#tools-and-scripting
[r64-poor]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-poorly
[r67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[r67-rbang]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[mesen-emu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Emulator.h
[mesen-bpm-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/BreakpointManager.h
[mesen-bpm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/BreakpointManager.cpp
[mesen-trace-h]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/BaseTraceLogger.h
[mesen-evt]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/BaseEventManager.h
[mesen-cdl]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/CodeDataLogger.h
[mesen-prof]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Debugger/Profiler.cpp
[mesen-int]: https://github.com/nesdev-org/MesenCE/tree/775651628f7c7339f22200746d80114ca6ba0deb/UI/Debugger/Integration
[mesen2-cm-h]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Core/Shared/CheatManager.h
[mesen2-cm]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Core/Shared/CheatManager.cpp
[dol-bph]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/BreakPoints.h
[dol-bp]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/BreakPoints.cpp
[dol-gdb]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/GDBStub.cpp
[dol-bw]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Debugger/BranchWatch.h
[mgba-dbgh]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/include/mgba/debugger/debugger.h
[mgba-dbg]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/arm/debugger/debugger.c
[mgba-memdbg]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/arm/debugger/memory-debugger.c
[mgba-cheats]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/core/cheats.c
[mgba-script]: https://mgba.io/docs/scripting.html
[ares-gdb]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/nall/nall/gdb/Readme.md
[ares-tracer]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ares/node/debugger/tracer/instruction.hpp
[ares-gbdbg]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/gb/cpu/debugger.cpp
[jg-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/api.rs
[jg-log]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/CHANGELOG.md
[jg-cargo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[dust-debug]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/debug.rs
[marty-cargo]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/Cargo.toml
[marty-cpu]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_808x/mod.rs
[pcsx2-bp]: https://github.com/pcsx2/pcsx2/blob/3428caf4004baaba2563d28d4e48b17d87877d3a/pcsx2/DebugTools/Breakpoints.cpp
[pcsx2-sym]: https://github.com/pcsx2/pcsx2/blob/3428caf4004baaba2563d28d4e48b17d87877d3a/pcsx2/DebugTools/SymbolImporter.h
[pcsx2-patch]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Patch.h
[ppsspp-threads]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/DebuggerThreading.md
[ppsspp-cw]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/CwCheat.cpp
[sb-cheats]: https://github.com/LIJI32/SameBoy/blob/ea667ad79aa28409f034b1fd6da7304e1844750d/Core/cheats.c
[sb-search]: https://github.com/LIJI32/SameBoy/blob/ea667ad79aa28409f034b1fd6da7304e1844750d/Core/cheat_search.c
[mel-ar]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/AREngine.cpp
[ra-cheat]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/cheat_manager.c
[ra-cheevos]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/cheevos/cheevos.c
[lr-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[lr-cheat]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/guides/cheat-codes.md
[rc-lic]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/LICENSE
[rc-readme]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/README.md
[rc-log]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/CHANGELOG.md
[rc-client]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/include/rc_client.h
[rc-hash]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/include/rc_hash.h
[rc-consinfo]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/src/rcheevos/consoleinfo.c
[rc-libretro]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/deps/rcheevos/src/rc_libretro.c
[rc-up]: https://github.com/RetroAchievements/rcheevos/blob/HEAD/LICENSE
[rcsys]: https://crates.io/api/v1/crates/rcheevos-sys
[sk-main]: https://github.com/skylersaleh/SkyEmu/blob/14fa65eaa0dca91c4d3f5de188a342ff14645c11/src/main.c
[sk-ra]: https://github.com/skylersaleh/SkyEmu/blob/14fa65eaa0dca91c4d3f5de188a342ff14645c11/src/retro_achievements.cpp
[sst-sm83]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/README.MD
[mame-dbg]: https://docs.mamedev.org/debugger/index.html
[mame-exec]: https://docs.mamedev.org/debugger/execution.html
[mesen-trace]: https://www.mesen.ca/docs/debugging/tracelogger.html
[fceux-trace]: https://fceux.com/web/help/TraceLogger.html
[fceux-cdl]: https://fceux.com/web/help/CodeDataLogger.html
[nesdev-gg]: https://www.nesdev.org/wiki/Game_Genie
[nesdev-tests]: https://www.nesdev.org/w/index.php?title=Emulator_tests&oldid=24686
[pandocs-shark]: https://gbdev.io/pandocs/Shark_Cheats.html
[nestest]: https://www.qmtpro.com/~nes/misc/nestest.txt
[radocs-hc]: https://docs.retroachievements.org/general/hardcore-compliance-requirements.html
[radocs-id]: https://docs.retroachievements.org/developer-docs/game-identification.html
[radocs-unsup]: https://docs.retroachievements.org/developer-docs/unsupported-emulators-and-cores.html
[radocs-rules]: https://docs.retroachievements.org/guidelines/users/global-leaderboard-and-achievement-hunting-rules.html
[gdb-ov]: https://sourceware.org/gdb/current/onlinedocs/gdb.html/Overview.html
[gdb-pk]: https://sourceware.org/gdb/current/onlinedocs/gdb.html/Packets.html
[gdb-rev]: https://sourceware.org/gdb/current/onlinedocs/gdb.html/Reverse-Execution.html
[gdbstub-rev]: https://docs.rs/gdbstub/0.7.7/gdbstub/target/ext/base/reverse_exec/index.html
[gbdoc]: https://github.com/robert/gameboy-doctor
[gdbstub]: https://docs.rs/gdbstub/0.7.7/gdbstub/
[log-docs]: https://docs.rs/log/0.4.35/log/
[tracing-lf]: https://docs.rs/tracing/0.1.44/tracing/level_filters/index.html
[tracing-cs]: https://docs.rs/tracing-core/0.1.36/tracing_core/callsite/index.html
[cargo-feat]: https://doc.rust-lang.org/cargo/reference/features.html
[galoob]: https://law.resource.org/pub/us/case/reporter/F2/964/964.F2d.965.91-16205.html
[n404]: ../rust-stack/R4-04-rust-with-c-and-cpp.md
[n410]: ../rust-stack/R4-10-testing.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
