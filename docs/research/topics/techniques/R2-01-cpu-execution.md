---
title: CPU execution
roadmap_item: R2-01
status: approved
date: 2026-12-02
---

# CPU execution

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [Four strategies, and the terms used here](#four-strategies-and-the-terms-used-here)
  - [Which systems need which strategy](#which-systems-need-which-strategy)
  - [Interpreter design: decode tables and dispatch](#interpreter-design-decode-tables-and-dispatch)
  - [Timing inside an instruction](#timing-inside-an-instruction)
  - [Cached and IR interpreters](#cached-and-ir-interpreters)
  - [Recompilers: IR, register allocation, and blocks](#recompilers-ir-register-allocation-and-blocks)
  - [Self-modifying code and fast memory](#self-modifying-code-and-fast-memory)
  - [Cycle charges, fallback, and checking engines against each other](#cycle-charges-fallback-and-checking-engines-against-each-other)
  - [Rust code generators and executable memory](#rust-code-generators-and-executable-memory)
  - [Host rules for generated code](#host-rules-for-generated-code)
  - [Ahead-of-time translation](#ahead-of-time-translation)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Plain interpreter only](#1-plain-interpreter-only)
  - [2. Cached or IR interpreter beside the plain one](#2-cached-or-ir-interpreter-beside-the-plain-one)
  - [3. A recompiler per processor family, with the interpreter as reference](#3-a-recompiler-per-processor-family-with-the-interpreter-as-reference)
  - [4. A shared IR recompiler across processor families](#4-a-shared-ir-recompiler-across-processor-families)
  - [5. Ahead-of-time translation of games](#5-ahead-of-time-translation-of-games)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how an emulator should run guest processor code, which systems need which strategy,
and what Rustalgia should design for now so that a faster engine can be added later.

There are four practical strategies: a plain interpreter, a cached interpreter that keeps decoded blocks,
a recompiler written for one processor family,
and a recompiler built around an intermediate representation (IR) shared by several families;
no studied emulator of an 8-bit or 16-bit system alone records a recompiler ([R1-90][r90-tech]).
Published claims put the PSP and the 3DS at full speed on current iPhones with an IR or cached interpreter,
the DS runs interpreted in Delta's store builds (inference), GameCube, Wii,
and PS2 emulation is reported unplayable or not working without a recompiler, and no phone figure was found for the PS1,
N64, Saturn, or Dreamcast.

What matters most to Rustalgia: iOS store builds may not generate code, so an interpreter is the floor there;
PPSSPP keeps its engines in agreement through one shared front end, while Dolphin, melonDS,
and DuckStation carry engines that disagree and Snes9x's did until it removed them (inference);
and Rust's explicit tail calls are unstable and it has no computed goto
(from memory), so dispatch forms and Rust's young recompiler crates have to be measured on phones.

The note recommends a table-dispatched interpreter for every processor first,
a cached interpreter as the second engine where a measured host needs it,
and a core contract and memory design that leave room for a recompiler; the owner decides.

## Scope

- Question: what execution strategies exist for guest processors, which systems need which,
  and what should Rustalgia's core contract and memory design allow?
- Covered: interpreters, cached and IR interpreters, dynamic recompilers, ahead-of-time translation,
  the Rust code generators and executable-memory rules of each host, and how engines are checked against each other.
  Left to other items: memory maps and fast memory in depth ([`R2-02`][ph2]), the iOS execution model in full
  ([`R3-01`][ph3]), the choice of a Rust code generator ([`R4-08`][n408]), and every measurement ([`R5-07`][ph5]).
  Builds on the approved notes by link: the map [`R1-90`][r90], the primers [`R1-02`][r02], [`R1-03`][r03],
  and [`R1-04`][r04], the family surveys and emulator studies cited below, and the Rust emulators of [`R1-67`][r67];
  each study's Scope gives its own sources, tiers, and closed parts.
- Outside sources, read on 2026-12-02, by tier under [ADR 0006][adr6] and the [register][reg]: open-tier code of Azahar,
  Dynarmic, PPSSPP, jgenesis, ares, Dolphin, PCSX2, melonDS, Xenia, Lazuli, Play, and N64: Recompiled,
  pinned and described at the level of parts; open-tier prose of Azahar, ares, BlastEm, PPSSPP, Dolphin,
  and the Mupen64Plus site; prose only of the walled QEMU and of sources not yet in the register,
  for which the pull request proposes register lines
  (the QEMU documentation site, the Wasmtime, wasm3, dynasm-rs, iced, inkwell, and rustc_codegen_cranelift READMEs,
  arXiv, JILP, HAL, and the Rust documentation); crate metadata; and the makers' documentation from Apple, Google,
  and Microsoft.
  No reader session was used; the evidence did not need one.
  Refused or blocked (research log): the Dolphin blog refuses scripts, so an existing capture was read;
  HAL answered one gatherer with a bot challenge and another with the abstract, and refused the fix pass;
  the guard blocks commit look-ups in unregistered repositories
  (met for Wasmtime, wasm3, and dynasm-rs),
  so READMEs from them are cited on their default branches; the Rust RFC page for explicit tail calls returned 404.
- Closed paths not examined, in repositories whose other files were read
  (a folder stands for its files):
  Azahar `src/core/hle`, PPSSPP `Core/HLE`, `Core/Dialog`, and `Core/Font`, Lazuli `crates/ipl-hle`,
  `crates/lazuli/src/system/ipl`, `crates/lazuli/src/system/os`, and `resources/dsp_*`, Xenia `src/xenia/kernel`,
  Dolphin `docs/dsp/free_dsp_rom` and `data/sys/gc/dsp_*`, PCSX2 `pcsx2/iopbios` and `pcsx2/ps2/iop/psxbios`,
  Play `Source/iop` (bar two hardware files not used here),
  and jgenesis `backend/s32x-core/src/sh2_*` and `backend/s32x-core/src/m68k_vectors*`;
  the repository `zelda64recomp/zelda64recomp` is closed and was not opened.
  Skipped as a precaution under the hazard rule:
  in PPSSPP's `Core/MIPS/IR/IRInterpreter.cpp` at `1cd06ff` only lines 120 to 200 and 1429 to 1440 were read in full,
  the rest by search for dispatch and exit lines, and the operations that call the high-level kernel were not read;
  in ares's `ares/n64/cpu/recompiler.cpp` only the design comment, lines 1 to 224, was read.
  No hazard was met in any file read.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again and applied the corrections.
  A claim that restates one note carries no marker, and a marker that note carries is kept.
  Nothing was built or run; every figure is a published one.

## Findings

### Four strategies, and the terms used here

- An **interpreter** decodes and runs one guest instruction at a time.
  A **cached interpreter** decodes a block once, keeps the decoded form, and runs that form on later visits;
  an **IR interpreter** does the same with a translated intermediate form
  (definitions are this note's, drawn from the systems below).
- A **recompiler** translates blocks to host machine code at run time.
  It is built either straight from guest instructions to one host
  (Dolphin, PCSX2's x86 recompilers, melonDS),
  or through an IR with back ends for several hosts
  (PPSSPP, Play's library, MAME, and Dynarmic, whose README lists x86-64 and AArch64 hosts),
  or through an IR with one x64 back end so far (Xenia), or over a thin portable layer (ares over sljit)
  ([R1-53][r53-proc]; [R1-42][r42-proc]; [R1-34][r34-cpu]; [R1-44][r44-proc]; [R1-43][r43-lib]; [R1-54][r54-proc];
  [Dynarmic design][dyn-design], lines 17 to 36; [Dynarmic README][dyn-readme], lines 36 to 39; [Xenia CPU][xenia-cpu],
  lines 27 to 30; [R1-60][r60-proc]).
- **Ahead-of-time translation** converts a fixed program before it runs (section "Ahead-of-time translation" below).
- Thirteen of the 26 studied emulators that run guest code have a recompiler
  (inference there), and Play, Panda3DS, and Lazuli have no processor interpreter ([R1-90][r90-tech]).

### Which systems need which strategy

The evidence runs from published speed claims down to leads; the table is built for this note.

| System | Strategy the evidence supports on a phone-class host | Kind of evidence |
|---|---|---|
| GB, GBC, NES, SNES, GBA | Interpreter | Store builds lack JIT ([Apple browser engines][apple-browser]; inference) |
| DS | Interpreter; fast-forward capped at 1.5 times, 3 times on A15 or later | [R1-65][r65-proc], inference there |
| PSP | IR interpreter | Project claim ([PPSSPP for iOS][pp-ios]) |
| 3DS | Cached interpreter | Project claim, no method given ([Azahar 2127.0][az-2127]) |
| N64, PS1, Saturn, Dreamcast | Not measured | No published phone figure found |
| GameCube, Wii | Recompiler | DolphiniOS: unplayably slow without JIT ([R1-17][r17-hard]) |
| PS2 | Recompiler | Play crashes at launch without JIT ([R1-43][r43-poor]) |

- mGBA's interpreter ran 36 of 39 games at full speed on its 3DS build server ([R1-32][r32-tests]);
  the 3DS is weaker than a current phone (inference).
- PPSSPP says that "the PSP does not require a JIT compiler to be emulated at full speed on modern iOS devices,
  although it would reduce battery consumption to be able to do it" ([PPSSPP for iOS][pp-ios], "Limitations").
  Its App Store post narrows this to nearly all games and credits its "efficient IR-based caching interpreter"
  ([PPSSPP is live on the App Store][pp-store]).
- Azahar's release 2127.0 calls its new engine "a fully rewritten interpreter for JIT-less environments
  which allows full-speed emulation on any modern iOS device", and says it lets an iPhone XS run at over 200 %
  ([Azahar 2127.0][az-2127]); no benchmark method is given (observed).
- For the PS1, N64, and Dreamcast, the approved notes and this note's sources were searched
  for a published interpreter benchmark on a named phone, and none was found.
  [R1-12][r12-imp] asks for an interpreter to be measured on an iPhone before recompiler work,
  and [R1-18][r18-imp] for the PS1 interpreter's speed on an iPhone to be measured.
  The DS evidence is Delta's fast-forward caps on builds that [R1-65][r65-proc] infers are interpreted;
  that store apps cannot use a JIT is from memory there and in [R1-12][r12-host],
  and rests here on [Apple's browser-engine page][apple-browser] (see "Host rules" below).
  Mupen64Plus offers a pure interpreter, a cached interpreter, and a recompiler, chosen by one setting
  ([Mupen64Plus core parameters][m64p], last edited 4 October 2015).
- MAME's rule of thumb puts interpreters on classic processors of about 1 to 20 MHz
  and recompilers on fast RISC processors and DSPs ([R1-54][r54-proc]).
  [R1-03][r03-opt] recommends a recompiler through an IR for the sixth generation,
  and [R1-04][r04-exec] a translator per guest architecture, with direct execution where the architectures match.
- A recompiler can cost accuracy: [R1-02][r02-exec] records a test suite's authors doubting
  that a recompiler can pass their cycle-accurate N64 tests,
  and melonDS's author calls its JIT "fundamentally inaccurate" ([R1-34][r34-poor]; lead there).

### Interpreter design: decode tables and dispatch

- Every interpreter read dispatches through a table indexed by bits of the instruction:
  256 entries with a second level for prefixed opcodes in SameBoy, 4,096 ARM and 1,024 Thumb entries in mGBA,
  tables of 256 in TetaNES and Mesen ([R1-30][r30-proc]; [R1-32][r32-proc]; [R1-67][r67-teta]; [R1-61][r61]).
- The tables are built four ways: one layout expanded into handler and decoder tables (mGBA);
  tables filled at start-up from mask-and-pattern rows
  (SkyEmu, jgenesis);
  a build script that writes the tables as Rust source
  (rustboyadvance-ng, dust);
  or a generator: MAME's emits each instruction twice, for a start and a resume,
  and BlastEm's emits interpreters from a description
  ([R1-32][r32-proc]; [R1-33][r33-cpu]; [R1-67][r67-rbang]; [R1-67][r67-dust]; [R1-54][r54-time];
  [BlastEm 1.0.0][blastem]).
- jgenesis fills a 4,096-entry ARM table and a 256-entry Thumb table at construction from a short list of rows,
  several rows pointing at one handler specialised by const generic flags
  ([jgenesis ARM7TDMI instructions][jg-arm], lines 227 to 326 and 347 to 385; observed,
  described after reading the code). rustboyadvance-ng and dust do the same at build time,
  so fields fixed by the index cost nothing at run time;
  rustboyadvance-ng's build script repeats the crate's decoder as an adjusted copy,
  while dust's asks a separate decoder crate ([R1-67][r67-rbang]; [R1-67][r67-dust]).
- One decode description shared with the disassembler keeps the two in agreement in mGBA, SkyEmu, and MartyPC
  ([R1-32][r32-proc]; [R1-33][r33-cpu]; [R1-67][r67-marty]).
- BlastEm 1.0.0 added new 68000 and Z80 cores, and its SH-2 core,
  in a description language that so far emits interpreters,
  with recompilers from the same source the author's stated hope; the x86 recompilers stay the default on x86 hosts,
  and the reason given is that they made porting "difficult and time consuming"
  ([BlastEm 1.0.0][blastem], "ARMed and Ready").
- Dispatch shape matters.
  Ertl and Gregg found indirect branches taking more than half the run time of efficient interpreters in several
  simulated configurations, threaded code up to 2.02 times as fast as a switch, and replicated handlers with
  superinstructions up to 3.17 times on a Celeron-800, citing earlier work ([Ertl and Gregg 2003][ertl], abstract, 6.2,
  and 6.3); the paper was submitted in 2001 and published in 2003.
  Rohou, Swamy, and Seznec found on Intel cores up to Haswell "that the accuracy of indirect branch prediction is no
  longer critical for interpreters" ([Rohou et al. 2015][rohou], abstract only).
- PPSSPP's IR interpreter uses threaded dispatch under GCC and Clang and a switch elsewhere;
  its comment says threaded dispatch "predicts much better than the one shared indirect jump of a switch",
  and puts the loss at 10 to 15 % when Clang merges the jumps into one
  ([PPSSPP IR interpreter][pp-iri], lines 138 to 190; no host or benchmark is named).
  Azahar's cached interpreter uses the same technique for the same stated reason
  ([Azahar fastinterp.cpp][az-fi-cpp], lines 168 to 178).
  Small phone cores have weaker indirect predictors than Haswell
  (from memory),
  so the phone is the case to measure; TetaNES's dot loop is branch-bound on a Cortex-A76
  and not on x86 ([`R4-09`][r409-arm]).
- Stable Rust has no computed goto (from memory), and explicit tail calls,
  the other route to threaded code that Ertl and Gregg name, are an unstable feature with tracking issue 112788
  ([Unstable Book][tailcalls]; still an experiment, and Wasmi gets tail calls on stable: [`R4-08`][r408-interp]).
  The Rust emulators read dispatch through tables indexed by opcode ([R1-67][r67-rbang]; [R1-67][r67-teta]).

### Timing inside an instruction

- An instruction-stepped interpreter can still meet bus-cycle timing by catch-up:
  SameBoy carries owed time to the next bus access,
  and its release that introduced this claimed "up to 100% performance boost" ([R1-30][r30-well]).
- jgenesis uses three routes in one project: a processor stepped by cycle as a state machine
  (65816, 6502, SPC700),
  an instruction-stepped processor whose bus advances the other parts
  (GBA, PC Engine),
  and an instruction-stepped 68000 with deferred writes and wait corrections ([R1-62][r62-time]; inference there).
  Its author names the missing sub-instruction 68000 timing
  as a cause of failing tests ([R1-62][r62-poor]). bsnes calls into the system once per bus cycle,
  and MAME generates resumable instructions for three families ([R1-50][r50-proc]; [R1-54][r54-time]).
- SkyEmu keeps wait states out of the interpreter: the processor counts internal cycles and tags each fetch,
  and the system owns bus timing, which lets one interpreter serve the GBA and DS ([R1-33][r33-cpu]).
- mGBA's author holds that running other hardware between whole instructions, done well,
  gives results close to a cycle-accurate approach and often identical ([R1-32][r32-proc]).
- Accuracy costs interpreter speed directly: a melonDS draft adding caches, a write buffer,
  and contention ran the interpreter at about half speed ([R1-34][r34-poor]).

### Cached and IR interpreters

- Dolphin's cached interpreter forms blocks as its recompilers do and stores each as a sequence of commands
  that call the interpreter's routines ([R1-53][r53-proc]).
  The 2024 progress report says it ran over twice as fast as the interpreter when introduced,
  that a 2024 rewrite with variable-sized commands added 10 to 25 % and made it 3 to 4 times the interpreter,
  and that "The Cached Interpreter still cannot serve as a JIT alternative."
  It blames interpreter slowness on guest registers that cannot live in host registers
  and on several unpredictable host branches per guest instruction
  ([Dolphin progress report 2407 to 2409][dol-pr], "Cached Interpreter 2.0",
  read from an existing capture because the site refuses scripts).
  So a cached interpreter does not make GameCube and Wii playable on a phone without JIT
  (inference from this and [R1-17][r17-hard]).
- Azahar's release notes say its cached interpreter replaces the older DynCom;
  at the studied commit DynCom remains a fallback ([R1-36][r36-cpu]).
  Read at its pinned commit (observed, described after reading the code):
  blocks are decoded into pre-allocated entries of a fixed 4-way set-associative cache of 4,096 sets,
  about 10 MB by its comment, chosen over a hash map for constant-time look-up with no allocation
  ([fastinterp_cache.h][az-fi-cache], lines 13 to 27);
  a compare or test is fused with a following conditional branch, and reads of the program counter become constants
  ([fastinterp.h][az-fi-h], lines 73 to 95);
  blocks chain to successors at most 16 in a row so that timers and interrupts are still checked,
  hot blocks are re-optimised, and flags are computed only when read
  ([Azahar fastinterp.cpp][az-fi-cpp], lines 541 to 543, 789 to 805, 841 to 850, and 874 to 875).
- Its stated cost: chained blocks do not stop at single instructions
  and the program counter is not kept current inside a block, so watchpoint and memory-exception addresses are not exact
  ([fastinterp.h][az-fi-h], lines 56 to 58).
  Its author says the ideas were adapted from other code bases, Dolphin and Dynarmic among them
  ([pull request 2376][az-pr]).
- PPSSPP's IR is a fixed 64-bit instruction, not in static single-assignment form, built to be simple to interpret;
  one front end feeds the IR interpreter and five native back ends,
  and a host with no back end gets the interpreter ([R1-44][r44-proc]).
  An interpreter-only pass fuses common shapes into special operations
  ([PPSSPP IRPassSimplify.cpp][pp-simp], lines 2467 to 2554),
  and on a block exit the interpreter runs the next compiled block directly while the cycle budget lasts
  ([PPSSPP IR interpreter][pp-iri], lines 165 to 178) (both observed, described after reading the code).
- QEMU also interprets its IR on hosts with no code generator,
  and its documentation calls that mode slow and not recommended for normal use ([QEMU build platforms][qemu-plat]).
  Together with PPSSPP, this shows that an IR built only for code generation interprets badly,
  and one built to be interpreted does not (inference).
- Bochs, purely interpreted, gained nearly double from a decoded-instruction cache in 2002
  and over 20 % more from a trace cache in 2.3.6;
  its authors report over 100 MIPS interpreted on 2008 hosts and name host branch misprediction as the main cost
  ([Mihocka and Shwartsman 2008][bochs], 1.1, 3.2, and 3.3).
- Cached interpreters are recorded in DuckStation, ares for the 32X in v122 (2021), Kronos, and Mupen64Plus
  ([R1-40][r40-proc]; [ares v122][ares-v122]; [R1-23][r23]; [Mupen64Plus core parameters][m64p]).
  No block cache was found in the Rust emulators studied,
  though gopher64's commit titles show its second processor caching decoded instructions
  ([R1-67][r67]; inference there).
  At its pinned commit ares offers interpreter, cached interpreter,
  and recompiler for the SH-2 as compile-time switches, with the cached interpreter off as shipped
  ([ares SH-2 switches][ares-acc]; observed).

### Recompilers: IR, register allocation, and blocks

- Dynarmic decodes, translates to a typed IR in ordered static single-assignment form with flags as explicit values,
  optimises, emits, and runs; each block ends in an explicit terminal: interpret one instruction,
  return to the dispatcher, link, a return-stack hint, or a conditional choice
  ([Dynarmic design][dyn-design], lines 17 to 36, 98 to 107, and 287 to 324).
  Xenia's IR uses simple operations "such that any host can define an implementation"
  ([Xenia CPU][xenia-cpu]),
  and MAME keeps a portable back end to tell a front-end fault from a back-end one ([R1-54][r54-proc]).
- Register allocation is per block in every recompiler read:
  Dolphin binds 32 guest to 16 host registers and tracks known constants and whether memory is current
  ([Dolphin register cache][dol-reg]);
  PCSX2 records per-instruction liveness for the block,
  with dead-value elimination off because it "Tends to break stuff at the moment."
  ([PCSX2 iCore.h][pcsx2-core], lines 183 to 260);
  PPSSPP shares one register cache among all back ends
  ([PPSSPP register cache][pp-reg]);
  melonDS looks ahead over the block ([melonDS register cache][mel-reg]) (all observed).
- Blocks are found through tables keyed by guest address: Dolphin through a lazily committed 64 GiB table,
  PCSX2 through a two-level table whose empty slots compile on demand ([R1-53][r53-proc]; [R1-42][r42-proc]).
  Dynarmic links to the next block only while cycles remain
  ([Dynarmic design][dyn-design], lines 301 to 317),
  and ares's N64 recompiler disables linking between blocks at run time by design
  ([ares recompiler][ares-rec], lines 74 to 190).
- ares keys each N64 block on a state key of privilege, addressing mode, floating-point mode,
  and memory fast-path conditions, turning per-instruction checks into compile-time choices
  ([ares recompiler][ares-rec]).
  [R1-03][r03-proc] infers that an SH-4 recompiler keys its translations on the floating-point mode.
- Several engines reuse compiled code by content: Play keys blocks by a 128-bit hash so reloaded code is reused,
  and melonDS keeps discarded blocks by instruction hash ([R1-43][r43-proc]; [R1-34][r34-cpu]).
  PPSSPP clears all its code when its 24 MiB arena fills, and Dolphin when its cache is full
  ([R1-44][r44-proc]; [R1-53][r53-proc]).

### Self-modifying code and fast memory

- Each block cache studied invalidates on writes to code, at different granularity:
  Dolphin follows guest cache-control instructions with a bit per 32-byte line; PCSX2 write-protects a code page and,
  after a fault, compares the block's code on each run; PPSSPP hashes each block and indexes by 1 KiB page;
  Play drops a page's blocks on a write fault, but not on the web, where page protection is unsupported,
  nor on two Apple targets, where it is switched off; melonDS keeps a mask bit per 16 bytes of code
  ([R1-53][r53-proc]; [R1-42][r42-proc]; [R1-44][r44-proc]; [R1-43][r43-proc]; [R1-34][r34-cpu]).
- ares marks a 4 KiB section dirty only if a write touches a line holding compiled code,
  and cleans up at the next look-up, which by its comment "keeps write-side invalidation cheap"
  ([ares recompiler][ares-rec], lines 47 to 49 and 215 to 223); the line is 32 bytes ([R1-60][r60-proc]).
  QEMU records the CPU state each block assumed, patches direct jumps between blocks only within a page,
  and catches writes to code by page protection or its software MMU ([QEMU TCG][qemu-tcg]).
- Fast memory takes two shapes.
  Fault-and-patch reserves host address space shaped like the guest's, compiles an access to one host access,
  and patches a faulting site to a slow path, in Dolphin, PCSX2, melonDS, and the ARM64 PS2 forks
  ([R1-53][r53-proc]; [R1-42][r42-proc]; [R1-42][r42-arm]; [R1-34][r34-cpu]).
  A software page table with no fault handling serves Azahar,
  with a null check and a slow path chosen by page attribute, and Lazuli, with callbacks for devices
  ([R1-36][r36-mem]; [R1-53][r53-lazuli]).
  [`R2-02`][ph2] takes this up.

### Cycle charges, fallback, and checking engines against each other

- The common recompiler shape charges a precomputed cost when a block exits and tests for events only between blocks
  (Dolphin, PCSX2, PPSSPP, Play, melonDS),
  with slices up to 20,000 cycles in Dolphin and 3,072 in PCSX2's main processor
  ([R1-53][r53-time]; [R1-42][r42-time]; [R1-44][r44-time]; [R1-43][r43-time]; [R1-34][r34-cpu]).
  melonDS fixes each access's cost at compile time, so a block can overshoot its target
  ([R1-34][r34-cpu]; inference there).
- PPSSPP changed its plain interpreter to stop at block ends "so events happen at the same instruction" on every engine
  ([R1-44][r44-time]; [CPU equivalence][pp-eq], lines 133 to 143);
  [`R1-90`][r90-dbg] records that PCSX-Redux can debug only under its interpreter.
- Recompilers fall back to the interpreter's routine for anything not compiled, in Dolphin, melonDS, ares, PPSSPP,
  and Dynarmic ([R1-53][r53-proc]; [R1-34][r34-cpu]; [R1-60][r60-proc]; [R1-44][r44-proc];
  [Dynarmic design][dyn-design], lines 287 to 292). ares's generated code works on the interpreter's own objects,
  which "keeps behavior aligned between JIT and interpreter implementations"
  ([ares recompiler][ares-rec], lines 15 to 17).
- Engines drift when they share nothing: Dolphin keeps up to three implementations of an instruction,
  whose bit-exact agreement is standing work, and expects netplay between its two hosts to desynchronise in some games;
  Snes9x's assembly cores drifted until removed; the protection unit works only in melonDS's interpreter;
  and finer timing reached only DuckStation's interpreter
  ([R1-53][r53-poor]; [R1-51][r51-proc]; [R1-34][r34-poor]; [R1-40][r40-proc]).
- PPSSPP fuzzes every engine against its plain interpreter, comparing the whole end state and the cycles charged;
  integer, floating-point, and memory code agrees in 20,000 cases bar one known item,
  vector code mixed in makes the interpreter differ between hosts in 7 of 20,000,
  and by default only a crash fails the test ([R1-44][r44-tests]; [CPU equivalence][pp-eq], lines 180 to 184).
  Dynarmic fuzzes against Unicorn, another emulator, so its oracle is not the hardware
  ([Dynarmic fuzzer][dyn-fuzz], lines 117 to 161; observed).
- An ARM64 PS2 fork compares recompiled runs with the interpreter by frame,
  by register hashes in lockstep with bisection by instruction class, and by shadow execution,
  on one device and two games ([R1-42][r42-arm]).
  Dolphin's routine tests require bit-exact agreement with its portable reference
  but compare no instruction stream with a console ([R1-53][r53-tests]).

### Rust code generators and executable memory

- Cranelift lowers a target-independent IR for x86-64, AArch64 with macOS support, s390x, and riscv64.
  Its README calls it "production-ready" in use "all within the context of Wasmtime",
  says its "APIs are not yet considered stable", and reports compilation about ten times as fast as an LLVM-based engine
  ([Cranelift README][cl-readme]), citing [Xu and Kjolstad][cnp], whose figure was not read beyond the abstract.
  Its licence is Apache-2.0 with the LLVM exception ([Wasmtime licence][wt-lic]), compatible under ADR 0006.
- A new minor version of cranelift-codegen came out in each of October and November 2026
  ([crates.io versions][cl-crates]; observed),
  so about monthly (inference); Lazuli pins 0.135, three minors behind by 2026-11-20
  ([Lazuli Cargo.toml][laz-cargo], lines 69 to 79; calculated); 0.138.1 by 2026-12-05 ([`R4-08`][r408-cost]).
  The helper crate for JIT use says "This crate is extremely experimental." ([cranelift-jit README][cl-jit]).
- Lazuli, the one Rust recompiler studied, wrote its own executable-memory allocator, unwind registration,
  relocation helpers, and block cache around Cranelift ([R1-53][r53-lazuli]).
  Its allocator keeps writable and executable apart by flipping page protection
  ([Lazuli allocator][laz-lib]; [Lazuli region][laz-region]; observed, described after reading the code),
  but has no instruction-cache flush on ARM64 Linux or Android and assumes 4 KiB pages
  (searched both files; inference from the platform rules below).
- dynasm-rs is a run-time assembler with assembly checked at compile time, for x86-64, AArch64 to ARMv8.4, and RISC-V,
  under MPL-2.0 ([dynasm-rs README][dynasm]); as an assembler it has no IR or register allocator (inference).
  Its runtime says it never makes memory writable and executable at once,
  and provides the cache-control functions that ARMv8 needs ([dynasmrt documentation][dynasmrt]). iced covers x86 only
  ([iced README][iced]); inkwell wraps an installed LLVM and is pre-1.0 ([inkwell README][inkwell]).
- Copy-and-patch compilation stitches precompiled stencils at run time,
  reporting code generation two orders of magnitude faster than LLVM at its lowest optimisation level
  ([Xu and Kjolstad][cnp], abstract); it still needs executable memory (inference).
- The Rust compiler's own Cranelift back end lists Windows on AArch64 as "Not supported at all"
  ([rustc_codegen_cranelift README][rcc]), a lead for a Cranelift JIT on that host, not proof.
  Rust's iOS and Android targets are Tier 2 without host tools
  ([Rust platform support][rustc-plat]), and so are the iOS simulator and Mac Catalyst targets ([`R3-01`][r301]).

### Host rules for generated code

- macOS: the JIT entitlement is listed for macOS only,
  and under the Hardened Runtime an app may create one memory region with the JIT flag;
  Apple silicon stops a thread from writing and running a region at once, and "On Apple silicon,
  the instruction caches aren't coherent with data caches"
  ([Apple JIT entitlement][apple-jit]; [Apple JIT porting guide][apple-port]; an allow-list route: [`R4-08`][r408-mem]).
- iOS store builds get no JIT: Apple offers it only to alternative browser engines, in the EU
  ([Apple browser engines][apple-browser])
  and, since iOS 26.2, in Japan ([`R3-01`][r301]),
  and the [App Review Guidelines][apple-review] forbid downloading code
  that changes an app's features without naming JIT.
  Sideloaded builds can get JIT through StikDebug, a debugger attach whose method changed at iOS 26
  ([StikDebug README][sideload-jit]); [`R3-01`][ph3] owns the question.
- Android forbids running files from the writable app directory but not anonymous executable memory
  (inference from [Android 10 changes][and-10]), so a stored block cache is read as data and copied (inference).
  Apps on Google Play that target Android 15 or later must support 16 KiB pages on 64-bit devices,
  and updates that do not are refused from 1 February 2027 ([Android page sizes][and-16k]).
- Windows store apps need a capability for executable memory and may not hold write
  and execute together ([VirtualProtectFromApp][ms-vpfa]); a process may opt into a policy that bars dynamic code
  ([Dynamic code policy][ms-acg]).
- So the floor is the same on iOS and the web: wasm3's README notes both bar code generated at run time
  ([wasm3 README][wasm3], "Motivation").
  Provenance declares JIT per core as required, optional, or not needed and detects it at run time ([R1-66][r66-jit]).

### Ahead-of-time translation

- N64: Recompiled translates a game to C, taking symbols from an ELF whose easiest source, by its README,
  is a disassembly or decompilation of the game
  ([N64: Recompiled README][n64recomp], "How to Use"); its best-known output is closed in the register.
  Such a route needs game code and per-game symbol data at build time,
  and working from a decompilation is what ADR 0006 closes, so it cannot be a general core
  for games the user supplies (inference).
  This is a legal risk, recorded as one.
- Play has two off-by-default options for an ahead-of-time block cache,
  and line 22 limits building that cache to its sound-file player ([Play CMakeLists.txt][play-cmake], lines 21 to 22).
- N64: Recompiled handles overlays through look-ups at run time
  (its README, "Overlays"),
  but code loaded, decompressed, or generated at run time and indirect jumps cannot all be found
  before a run (inference), so a run-time engine is still needed.

## Options and trade-offs

The options are layers rather than rivals: each later one keeps an earlier one as its reference.

### 1. Plain interpreter only

- **What:** a table-dispatched interpreter for every processor, with catch-up or cycle stepping per processor.
- **Costs:** a dispatch and several unpredictable branches per instruction; GameCube and Wii stay out of reach on phones
  ([Dolphin report][dol-pr]; [R1-17][r17-hard]),
  and so, by inference, does the PS2,
  though no interpreter-only phone figure exists for it because Play has no interpreter ([R1-43][r43-poor]).
- **Gains:** runs on every host, iOS and the web included; exact program counters, single stepping,
  and the finest timing; one implementation to verify ([R1-41][r41-proc]; [R1-62][r62-time]).
- **Used by:** SameBoy, mGBA, bsnes, Mesen, jgenesis, and all five Rust emulators ([R1-90][r90-tech]).

### 2. Cached or IR interpreter beside the plain one

- **What:** blocks decoded once into commands or IR operations, cached, fused, and chained,
  with the plain interpreter kept as reference.
- **Costs:** invalidation on writes to code; exact program counters lost inside blocks;
  Dolphin's was an order of magnitude behind its JITs when introduced,
  and is still much slower after the 2024 rewrite made it 3 to 4 times its interpreter
  ([fastinterp.h][az-fi-h]; [Dolphin report][dol-pr]).
- **Gains:** no executable memory, so the same engine serves iOS and the web;
  full-speed PSP and 3DS claims on current iPhones ([PPSSPP for iOS][pp-ios]; [Azahar 2127.0][az-2127]).
- **Used by:** Azahar, PPSSPP, Dolphin, DuckStation, Mupen64Plus, and ares for the 32X from v122 (2021),
  now off as shipped ([R1-90][r90-tech]; [R1-40][r40-proc]; [Mupen64Plus core parameters][m64p]; [ares v122][ares-v122];
  [ares SH-2 switches][ares-acc]).

### 3. A recompiler per processor family, with the interpreter as reference

- **What:** a translator written for one guest family and one or two hosts, falling back to the interpreter.
- **Costs:** one emitter per host; engines that drift
  (Dolphin's agreement between engines is standing work; PCSX2's recompilers are x86 only);
  timing fixed at block granularity ([R1-53][r53-poor]; [R1-42][r42-proc]; [R1-34][r34-cpu]).
- **Gains:** the highest speed for one guest, with code shaped to it (inference); can start small and grow,
  as an ARM64 PS2 fork did by translating only simple instructions first ([R1-42][r42-arm]).
- **Used by:** Dolphin, PCSX2, melonDS, DuckStation, and Flycast ([R1-90][r90-tech]; [R1-40][r40-proc]).

### 4. A shared IR recompiler across processor families

- **What:** one front end per guest family into a shared IR that an IR interpreter and native back ends consume,
  in Rust most likely through Cranelift or a hand-written back end over dynasm-rs.
- **Costs:** an IR to design and keep interpretable; Cranelift's unstable APIs, released about monthly (inference),
  and its experimental JIT crate; per-host executable-memory code for macOS, Android, and Windows
  ([Cranelift README][cl-readme]; [cranelift-jit README][cl-jit]; [R1-53][r53-lazuli]).
- **Gains:** block ends and cycle charges set once for every engine; one back end per host serves every guest
  ([Play library][r43-lib]); the IR interpreter is the no-JIT engine ([R1-44][r44-proc]).
- **Used by:** PPSSPP, Play, MAME, Xenia, Dynarmic for two 3DS emulators, and Lazuli through Cranelift
  ([R1-90][r90-tech]; [R1-54][r54-proc]; [Xenia CPU][xenia-cpu]; [Dynarmic design][dyn-design]; [R1-53][r53-lazuli]).

### 5. Ahead-of-time translation of games

- **What:** translate a known program before it runs.
- **Costs:** needs game code and per-game symbol data at build time, most easily from a disassembly or decompilation,
  which ADR 0006 closes ([N64: Recompiled README][n64recomp]); cannot cover all code
  that appears at run time (inference).
- **Gains:** no run-time translation for a fixed program.
- **Used by:** N64: Recompiled; Play for its sound-file player ([Play CMakeLists.txt][play-cmake], line 22).

### Recommendation

Build option 1 first for every processor, and design for option 2 as the second engine and option 4 as the recompiler,
if one is ever needed; leave out option 5.
The interpreter is the only engine every host allows and the oracle every other engine is checked against,
and the published evidence puts the PSP and the 3DS, and by inference the handhelds below them,
within reach of options 1 and 2, while the N64, PS1, Saturn, and Dreamcast are unmeasured.
Option 4 is preferred to option 3 because shared block ends and cycle charges keep engines in agreement
where per-family recompilers drift, and because Rust has a retargetable generator in Cranelift without LLVM's weight;
the owner decides.

## Implications for Rustalgia

- **The execution-engine contract** comes from the [Recommendation](#recommendation) and the PPSSPP, ares,
  and Dolphin findings.
  To keep the door open for a recompiler, the core contract and memory design allow, from the first core:
  running to a cycle target, with an engine charging cycles per block and testing events only between blocks,
  and a precise mode that steps one instruction with an exact program counter;
  guest processor state in one plain record reachable by offset, owned by the engine;
  a notice from memory to the engine when code is written, at a line or page granularity,
  and a key of the mode bits that decoding assumes; a page table of host pointers with callbacks for devices,
  the host page size read at run time, and room for a reserved arena later; and each core declaring JIT as required,
  optional, or not needed, with availability detected at run time.
  This feeds the core-boundary work of [`R2-10`][ph2] and an ADR on the engine contract.
- **iOS sets the floor.**
  The cached or IR interpreter is the iOS and web engine, and GameCube, Wii,
  and PS2 class systems are not expected to reach full speed there without JIT
  ([Which systems](#which-systems-need-which-strategy)).
  This feeds [`R3-01`][ph3] and the store-build policy.
- **Memory decides whether a recompiler can be fast.**
  A page table with device callbacks first, space for a fault-and-patch arena later, run-time page size,
  and write notices for code ([Self-modifying code and fast memory](#self-modifying-code-and-fast-memory)) feed
  [`R2-02`][ph2].
- **The Rust generator choice** is between Cranelift, with its unstable APIs and experimental JIT crate, and dynasm-rs,
  with one emitter per host; the executable-memory layer follows the strictest host
  (inference from the host rules):
  one region, writes through one narrow step, cache flushes on every ARM64 host
  ([Rust code generators](#rust-code-generators-and-executable-memory)).
  This feeds [`R4-08`][n408].
- **Measurements before commitment:** a cached interpreter for the PS1 or N64 on an iPhone,
  and a toy recompiler against it, are the subject of [`R5-07`][ph5]; Rust dispatch forms
  (match, function-pointer table, pre-decoded closures)
  on phone cores are not yet in any item, and need adding to `R5-07` or to the small CPU core of [`R5-03`][ph5].
- **Verification from the start:** a differential fuzzer that compares every engine's end state
  and cycle count with the interpreter's, strict from its first day, as PPSSPP's lenient default warns
  ([Cycle charges](#cycle-charges-fallback-and-checking-engines-against-each-other)).
  This feeds [`R2-15`][ph2].

## Open questions

- How fast are Rust's stable dispatch forms on phone cores, and how much of the threaded-dispatch gain can they recover?
  A phase 5 spike can measure it, once added to [`R5-07`][ph5] or [`R5-03`][ph5].
- Does a cached interpreter reach full speed for the PS1, N64, Saturn, or Dreamcast on a current iPhone?
  None was found in the approved notes and this note's sources; [`R5-07`][ph5] can measure it.
- What are Cranelift's compile latency and code quality on emulator blocks, on phones and on Windows for ARM64?
  No figure on emulator blocks or phones was found
  (searched the Cranelift and cranelift-jit READMEs, the copy-and-patch abstract, and Lazuli's study);
  a spike under [`R4-08`][n408] or [`R5-07`][ph5] can answer it.

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version.
The approved notes were read at commit `7238073` of `main`.

- Notes of this repository: [`R1-90`][r90], [`R1-02`][r02], [`R1-03`][r03], [`R1-04`][r04], [`R1-12`][r12-imp],
  [`R1-17`][r17-hard], [`R1-18`][r18-imp], [`R1-23`][r23], and the studies of [SameBoy][r30-proc], [mGBA][r32-proc],
  [SkyEmu][r33-cpu], [melonDS][r34-cpu], [Azahar][r36-cpu], [DuckStation][r40-proc], [PCSX-Redux][r41-proc],
  [PCSX2][r42-proc], [Play][r43-proc], [PPSSPP][r44-proc], [bsnes][r50-proc], [Snes9x][r51-proc], [Dolphin][r53-proc],
  [MAME][r54-proc], [ares][r60-proc], [Mesen][r61], [jgenesis][r62-time], [Delta][r65-proc], [Provenance][r66-jit],
  and [the Rust emulators][r67].
- Open-tier code and documents, pinned: Azahar [fastinterp.h][az-fi-h], [fastinterp.cpp][az-fi-cpp],
  and [fastinterp_cache.h][az-fi-cache]; Dynarmic [Design.md][dyn-design], [README][dyn-readme],
  and [A32 fuzzer][dyn-fuzz]; PPSSPP [IRInterpreter.cpp][pp-iri], [IRPassSimplify.cpp][pp-simp], [IRRegCache.h][pp-reg],
  and [cpu-equivalence.md][pp-eq]; jgenesis [instructions.rs][jg-arm];
  ares [SH-2 switches][ares-acc] and [N64 recompiler][ares-rec]; Dolphin [JitRegCache.h][dol-reg];
  PCSX2 [iCore.h][pcsx2-core]; melonDS [ARMJIT_RegisterCache.h][mel-reg]; Xenia [docs/cpu.md][xenia-cpu];
  Lazuli [Cargo.toml][laz-cargo], [allocator][laz-lib], and [region][laz-region]; Play [CMakeLists.txt][play-cmake];
  [N64: Recompiled README][n64recomp].
- Open-tier prose: [Azahar 2127.0][az-2127]; Azahar [pull request 2376][az-pr]; [ares v122][ares-v122];
  [BlastEm 1.0.0][blastem] (dated 2026-09-11); [PPSSPP for iOS][pp-ios]; [PPSSPP is live on the App Store][pp-store]
  (2024-05-15); [Dolphin progress report][dol-pr], read from the [capture of 2026-11-08 07:44:57][dol-cap];
  [Mupen64Plus core parameters][m64p] (last edited 2015-10-04).
- Walled or unregistered, prose only: [QEMU TCG][qemu-tcg] and [QEMU build platforms][qemu-plat]
  (documentation for version 11.1.92);
  [Cranelift README][cl-readme], [Wasmtime licence][wt-lic], [wasm3 README][wasm3], [dynasm-rs README][dynasm],
  [iced README][iced], [inkwell README][inkwell], and [rustc_codegen_cranelift README][rcc]
  (default branches, not pinned, because the guard blocks commit look-ups in unregistered repositories).
- Crates and Rust documentation: [crates.io versions of cranelift-codegen][cl-crates];
  [cranelift-jit 0.138.0 README][cl-jit]; [dynasmrt 5.1.0][dynasmrt]; [Unstable Book, explicit tail calls][tailcalls]
  (nightly); [Rust platform support][rustc-plat].
- Papers: [Ertl and Gregg 2003][ertl]; [Rohou, Swamy, and Seznec 2015][rohou]
  (abstract, HAL version 1); [Mihocka and Shwartsman 2008][bochs]; [Xu and Kjolstad][cnp] (abstract, version 3).
- Makers' documentation: Apple [JIT entitlement][apple-jit], [porting JIT compilers][apple-port],
  [alternative browser engines][apple-browser], and [App Review Guidelines][apple-review]
  (16 October 2026);
  Android [behaviour changes in Android 10][and-10] (2026-12-01) and [page sizes][and-16k] (2026-11-30);
  Microsoft [VirtualProtectFromApp][ms-vpfa] (2025-07-01) and [dynamic code policy][ms-acg] (2024-02-22).
- Other: [StikDebug README][sideload-jit].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r90]: ../synthesis/R1-90-functional-area-map.md
[r90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[r90-dbg]: ../synthesis/R1-90-functional-area-map.md#verification-firmware-per-game-data-and-tools
[r02]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[r02-exec]: ../systems/overview/R1-02-primer-32-and-64-bit.md#interpreter-cached-interpreter-or-recompiler
[r03]: ../systems/overview/R1-03-primer-sixth-generation.md
[r03-opt]: ../systems/overview/R1-03-primer-sixth-generation.md#9-interpreter-block-recompiler-or-recompiler-through-an-intermediate-form
[r04]: ../systems/overview/R1-04-primer-modern.md
[r04-exec]: ../systems/overview/R1-04-primer-modern.md#how-guest-code-is-executed
[r03-proc]: ../systems/overview/R1-03-primer-sixth-generation.md#processors
[r12-imp]: ../systems/nintendo/R1-12-nintendo-ds-family.md#implications-for-rustalgia
[r12-host]: ../systems/nintendo/R1-12-nintendo-ds-family.md#host-platforms
[r17-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[r18-imp]: ../systems/sony/R1-18-playstation-1-family.md#implications-for-rustalgia
[r23]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[r30-proc]: ../../emulators/nintendo/R1-30-sameboy.md#processor-memory-and-models
[r30-well]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[r32-proc]: ../../emulators/nintendo/R1-32-mgba.md#processors
[r32-tests]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[r33-cpu]: ../../emulators/nintendo/R1-33-skyemu.md#processor-execution
[r34-cpu]: ../../emulators/nintendo/R1-34-melonds.md#processor-execution-and-its-cost-model
[r34-poor]: ../../emulators/nintendo/R1-34-melonds.md#what-works-poorly
[r36-cpu]: ../../emulators/nintendo/R1-36-azahar.md#processor
[r36-mem]: ../../emulators/nintendo/R1-36-azahar.md#memory
[r40-proc]: ../../emulators/sony/R1-40-duckstation.md#how-the-processor-is-executed
[r41-proc]: ../../emulators/sony/R1-41-pcsx-redux.md#how-the-processor-is-executed
[r42-proc]: ../../emulators/sony/R1-42-pcsx2.md#processor-execution
[r42-time]: ../../emulators/sony/R1-42-pcsx2.md#time-and-synchronisation
[r42-arm]: ../../emulators/sony/R1-42-pcsx2.md#comparison-the-arm64-recompilers-of-armsx2-and-lrps2
[r43-proc]: ../../emulators/sony/R1-43-play.md#processor-execution
[r43-lib]: ../../emulators/sony/R1-43-play.md#the-recompiler-library
[r43-time]: ../../emulators/sony/R1-43-play.md#time
[r43-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[r44-proc]: ../../emulators/sony/R1-44-ppsspp.md#processor-and-memory
[r44-time]: ../../emulators/sony/R1-44-ppsspp.md#time
[r44-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[r50-proc]: ../../emulators/nintendo/R1-50-bsnes.md#processor-execution
[r51-proc]: ../../emulators/nintendo/R1-51-snes9x.md#how-the-processor-is-executed
[r53-proc]: ../../emulators/nintendo/R1-53-dolphin.md#processor-and-memory
[r53-time]: ../../emulators/nintendo/R1-53-dolphin.md#time
[r53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[r53-poor]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[r53-lazuli]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[r54-proc]: ../../emulators/multi-system/R1-54-mame.md#how-processors-are-executed
[r54-time]: ../../emulators/multi-system/R1-54-mame.md#how-time-advances
[r60-proc]: ../../emulators/multi-system/R1-60-ares.md#processor-execution
[r61]: ../../emulators/multi-system/R1-61-mesen.md#architecture
[r62-time]: ../../emulators/multi-system/R1-62-jgenesis.md#time
[r62-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[r65-proc]: ../../emulators/multi-system/R1-65-delta.md#processor-execution
[r66-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[r67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[r67-rbang]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[az-fi-h]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/core/arm/fastinterp/fastinterp.h
[az-fi-cpp]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/core/arm/fastinterp/fastinterp.cpp
[az-fi-cache]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/core/arm/fastinterp/fastinterp_cache.h
[az-2127]: https://github.com/azahar-emu/azahar/releases/tag/2127.0
[az-pr]: https://github.com/azahar-emu/azahar/pull/2376
[dyn-design]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/docs/Design.md
[dyn-readme]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/README.md
[dyn-fuzz]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/tests/A32/fuzz_arm.cpp
[pp-iri]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/MIPS/IR/IRInterpreter.cpp
[pp-simp]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/MIPS/IR/IRPassSimplify.cpp
[pp-reg]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/MIPS/IR/IRRegCache.h
[pp-eq]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/cpu-equivalence.md
[pp-ios]: https://www.ppsspp.org/docs/reference/ios-support/
[pp-store]: https://www.ppsspp.org/news/live-on-app-store/
[jg-arm]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/arm7tdmi-emu/src/instructions.rs
[ares-v122]: https://github.com/ares-emulator/ares/releases/tag/v122
[ares-acc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/component/processor/sh2/accuracy.hpp
[ares-rec]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/recompiler.cpp
[blastem]: https://www.retrodev.com/blastem/announce_1.0.0.html
[m64p]: https://mupen64plus.org/wiki/index.php?title=Mupen64Plus_Core_Parameters
[dol-pr]: https://dolphin-emu.org/blog/2024/09/04/dolphin-progress-report-release-2407-2409/
[dol-cap]: https://web.archive.org/web/20261108074457/https://dolphin-emu.org/blog/2024/09/04/dolphin-progress-report-release-2407-2409/
[dol-reg]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/Jit64/RegCache/JitRegCache.h
[pcsx2-core]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/x86/iCore.h
[mel-reg]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/ARMJIT_RegisterCache.h
[xenia-cpu]: https://github.com/xenia-project/xenia/blob/95a5c3ee250f80c3b9d139658649d9ffb6db3eec/docs/cpu.md
[laz-cargo]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/Cargo.toml
[laz-lib]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/jitalloc/src/lib.rs
[laz-region]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/jitalloc/src/region.rs
[play-cmake]: https://github.com/jpd002/Play-/blob/1f27232772e484bfb79364b751b84f41f4c87481/CMakeLists.txt
[n64recomp]: https://github.com/N64Recomp/N64Recomp/blob/598ce2080004a5672d604dceadbda436045307b7/README.md
[qemu-tcg]: https://www.qemu.org/docs/master/devel/tcg.html
[qemu-plat]: https://www.qemu.org/docs/master/about/build-platforms.html
[cl-readme]: https://github.com/bytecodealliance/wasmtime/blob/main/cranelift/README.md
[wt-lic]: https://github.com/bytecodealliance/wasmtime/blob/main/LICENSE
[wasm3]: https://raw.githubusercontent.com/wasm3/wasm3/main/README.md
[dynasm]: https://github.com/CensoredUsername/dynasm-rs/blob/master/README.md
[iced]: https://github.com/icedland/iced/blob/master/README.md
[inkwell]: https://github.com/TheDan64/inkwell/blob/master/README.md
[rcc]: https://github.com/rust-lang/rustc_codegen_cranelift/blob/master/Readme.md
[cl-crates]: https://crates.io/api/v1/crates/cranelift-codegen/versions
[cl-jit]: https://crates.io/api/v1/crates/cranelift-jit/0.138.0/readme
[dynasmrt]: https://docs.rs/dynasmrt/5.1.0/dynasmrt/
[tailcalls]: https://doc.rust-lang.org/nightly/unstable-book/language-features/explicit-tail-calls.html
[rustc-plat]: https://doc.rust-lang.org/rustc/platform-support.html
[r301]: ../hosts/R3-01-ios-execution.md#corrections-to-approved-notes
[ertl]: https://www.jilp.org/vol5/v5paper12.pdf
[rohou]: https://inria.hal.science/hal-01100647
[bochs]: https://bochs.sourceforge.io/Virtualization_Without_Hardware_Final.pdf
[cnp]: https://arxiv.org/abs/2011.13127
[apple-jit]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit
[apple-port]: https://developer.apple.com/documentation/apple-silicon/porting-just-in-time-compilers-to-apple-silicon
[apple-browser]: https://developer.apple.com/support/alternative-browser-engines/
[apple-review]: https://developer.apple.com/app-store/review/guidelines/
[and-10]: https://developer.android.com/about/versions/10/behavior-changes-10
[and-16k]: https://developer.android.com/guide/practices/page-sizes
[ms-vpfa]: https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-virtualprotectfromapp
[ms-acg]: https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-process_mitigation_dynamic_code_policy
[sideload-jit]: https://github.com/StikDebug/StikDebug/blob/63713ea2100660dc7066ee0e8d962858026f97aa/README.md
[r409-arm]: ../rust-stack/R4-09-performance.md#arm-cores-and-the-budget-per-guest-cycle
[r408-cost]: ../rust-stack/R4-08-recompilation-in-rust.md#cranelift-what-it-costs
[r408-interp]: ../rust-stack/R4-08-recompilation-in-rust.md#interpreters-that-need-no-code-generation
[r408-mem]: ../rust-stack/R4-08-recompilation-in-rust.md#executable-memory-on-each-host
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
