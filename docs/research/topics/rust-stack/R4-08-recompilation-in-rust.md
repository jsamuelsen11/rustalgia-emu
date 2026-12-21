---
title: Dynamic recompilation in Rust, and designs that avoid it
roadmap_item: R4-08
status: approved
date: 2026-12-05
---

# Dynamic recompilation in Rust, and designs that avoid it

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Which systems need a recompiler, and in what order](#which-systems-need-a-recompiler-and-in-what-order)
  - [Cranelift: what it gives an emulator](#cranelift-what-it-gives-an-emulator)
  - [Cranelift: what it costs](#cranelift-what-it-costs)
  - [Assemblers and other generators](#assemblers-and-other-generators)
  - [Executable memory on each host](#executable-memory-on-each-host)
  - [Unsafe code, unwinding, and debugging generated code](#unsafe-code-unwinding-and-debugging-generated-code)
  - [Design choices in the studied recompilers](#design-choices-in-the-studied-recompilers)
  - [Checking a recompiler against its interpreter](#checking-a-recompiler-against-its-interpreter)
  - [Interpreters that need no code generation](#interpreters-that-need-no-code-generation)
  - [One IR, two outputs, and the routes that skip run-time translation](#one-ir-two-outputs-and-the-routes-that-skip-run-time-translation)
  - [Legal and store risks](#legal-and-store-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Cranelift as a shared back end](#1-cranelift-as-a-shared-back-end)
  - [2. A hand-written emitter per host architecture](#2-a-hand-written-emitter-per-host-architecture)
  - [3. A shared IR with an interpreter and a JIT back end](#3-a-shared-ir-with-an-interpreter-and-a-jit-back-end)
  - [4. No recompiler: threaded and cached interpreters only](#4-no-recompiler-threaded-and-cached-interpreters-only)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks whether Rustalgia should build dynamic recompilers in Rust, with which code-generation back end,
for which systems, and how its cores stay useful on hosts where a recompiler is not allowed.

The evidence favours interpreters for every processor first, then one guest-block IR of Rustalgia's own,
run by an IR interpreter on every host and lowered through Cranelift where the host allows JIT,
and the first system that needs that is the GameCube with the Wii, if [`R6-01`][ph6] keeps them.

Cranelift is the only maintained retargetable code generator written in Rust that was found,
while a hand-written emitter per host, as dynasm-rs allows, ties guest semantics to one host,
which is how Dolphin's per-host recompilers drifted apart and PCSX2's ARM64 work stalled
(inference from the studies linked below).
The executor seam belongs in each processor crate from its first core, and executable memory in one small crate,
because each host has its own rules and Cranelift's JIT helper covers neither the macOS JIT mapping
nor per-block freeing.
Stable Rust guarantees no tail calls,
so the fastest interpreter dispatch rests on optimiser behaviour
that one compiler release cut by about 30 % in a published case, and dispatch speed has to be a tested property.

## Scope

- Question: should Rustalgia build dynamic recompilers in Rust, with which back end and for which systems,
  and how should a core stay useful where a recompiler is not allowed?
- Covered: Rust code generators and assemblers, executable memory and instruction caches on each host, unsafe code,
  unwinding and debugging of generated code, the design choices of the studied recompilers,
  how they are checked against interpreters, interpreters that need no code generation,
  WebAssembly and ahead-of-time routes, and the order in which systems need a recompiler.
  Left to other items: the core architecture ([`R4-01`][r401-rec]),
  the policy on unsafe code and the minimum Rust version ([`R4-13`][n413]), profiling ([`R4-09`][r409]), testing
  ([`R4-10`][r410]), the CI matrix ([`R4-11`][n411]), every measurement ([`R5-07`][ph5]), and the system order
  ([`R6-01`][ph6]).
- Sources: the approved notes by link, not repeated, [`R2-01`][r201-rec] above all, with [`R3-01`][r301-rec],
  [`R4-01`][r401-impl], [`R3-04`][r304-exec], [`R3-08`][r308-arm], and the emulator studies,
  each of which records its subject's licence, tier, closed parts, and hazards.
  Outside sources were read on 2026-12-05 by tier under [ADR 0006][adr6] and the [register][reg],
  grouped by tier under [Sources](#sources); walled ones, gopher64 and jamulator, as prose only,
  and pages of walled and unregistered sources through a filter that drops code blocks.
  No reader session was used: the sources that bear on the design are open or other tier,
  gopher64's prose names no recompiler, and [`R3-01`][r301-nojit] covers UTM's threaded back end.
  Versions: Apple's porting guide in the live revision that names macOS 27, no date shown;
  Microsoft's pages by their update metadata, 2024-02-22 for the dynamic-code policy and 2025-07-01 for the others;
  the kernel documentation's 7.4.0-rc5 build; the AOSP JIT page of 2026-12-01;
  Rust's tail-call tracking issue as updated 2026-11-03; Cranelift 0.138.1; Wasmtime at `26f6ca5`.
- Not examined: the paths that the register closes in the repositories read, among them Lazuli's `crates/ipl-hle`,
  `crates/lazuli/src/system/ipl`, `crates/lazuli/src/system/os`, `crates/lazuli/src/system/exi`,
  `crates/disks/src/apploader`, `crates/dspint/zayd-tests`, and `resources/dsp_*`
  (folder listing only);
  PPSSPP's `Core/HLE`, `Core/Dialog`, and `Core/Font`; Dolphin's `docs/dsp`, `data/sys`, and `Source/Core/Core/IOS`;
  melonDS's `freebios`, `src/spi_firmware`, `src/dsp_hle`, and DSi files; ares's `ares/system`, `mia/firmware`,
  and `mia/database`; v86's `bios`; and the closed `zelda64recomp/zelda64recomp`.
  Skipped under the hazard rule: lines 225 to 865 of ares's `ares/n64/cpu/recompiler.cpp` at `1875ec6`,
  a precaution as in `R2-01`, with only the design comment, lines 1 to 224, read and no hazard seen; and in v86's README
  (blob `e8c7822`)
  about lines 180 to 195, naming BIOS image paths, and 222 to 225, crediting operating-system download sites,
  neither followed nor recorded.
  Blocked (research log): the guard refused commit look-ups in the unregistered repositories of regalloc2, Wasmi,
  region, Stitch, WAMR, and jamulator, so their READMEs are cited on default branches with the blob read where known,
  and refused files of `bytecodealliance/rfcs` and `rust-lang/rfcs`, so no RFC text was read;
  Arm's blog on caches answered 403; Apple's pages for the two JIT write functions returned no data.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file.

## Findings

### What the approved notes already settle

[`R2-01`][r201-rec] sets the layers: a table-dispatched interpreter for every processor,
a cached or IR interpreter second, and a shared-IR recompiler preferred to per-family ones if one is needed;
it leaves the generator choice here, with an open question on Cranelift's latency on emulator blocks
([`R2-01`][r201-open]).
[`R3-01`][r301-rec] finds that no build Apple signs may recompile,
keeps the recompiler in a separate crate that store builds leave out,
and hands this note the question of one IR lowered to native code and to an interpretable form ([`R3-01`][r301-impl]).
[`R4-01`][r401-impl] puts recompilers in their own crates over an interpreter core,
with the register record in C layout reached by offset.
[`R3-04`][r304-native] asks recompilers to keep `x18` free on Android,
and [`R3-08`][r308-arm] to test Cranelift on a Windows Arm runner and keep a small per-host layer for executable memory.

### Which systems need a recompiler, and in what order

| System | Without a recompiler | Source | Need |
|---|---|---|---|
| 8-bit and 16-bit, GB to GBA, DS | Interpreters run them | [`R2-01`][r201-sys] | None |
| PSP, 3DS | Full speed on iPhones, by project claims | [`R3-01`][r301-ship] | Battery only |
| PS1, N64, Saturn, Dreamcast | Unmeasured; budget of 21 to 126 cycles | [`R3-01`][r301-budget] | After `R5-07` |
| GameCube, Wii | Unplayably slow on iOS; 8.8 and 5.8 cycles | [`R1-17`][r117-hard]; [`R3-01`][r301-budget] | First |
| PS2 | Play cannot run; under 14.4 cycles before vector units | [`R3-01`][r301-budget] | Second |
| Switch, PS3, later | Direct on a same-architecture host; PS3 translated everywhere | [`R1-04`][r104-exec] | Later |

MAME's rule of thumb puts interpreters on classic processors of about 1 to 20 MHz
and recompilers on fast RISC processors and DSPs ([`R1-54`][r54-proc]);
[`R1-03`][r103-opt] recommends a recompiler through an IR for the sixth generation.
Beyond the main processors, the studies record recompilers for the PS2's vector units ([`R1-42`][r42-proc]),
the N64's RSP ([`R1-60`][r60-proc]), and the GameCube DSP, x86 only ([`R1-92`][r192-host]),
and a prototype 3DS DSP recompiler ([`R1-13`][r113-hard]).
Accuracy pulls the other way: N64 test authors doubt a recompiler can pass cycle-accurate tests ([`R1-02`][r102-exec]),
and ares keeps an interpreter-only switch and removed its PS1 recompiler in v145
until its accuracy improves ([`R1-60`][r60-proc]).
The GameCube and Wii share a PowerPC family, so one front end serves both,
and Lazuli shows a Rust recompiler for that guest through Cranelift ([`R1-53`][r53-lazuli]); the PS2 needs several,
for the main processor, the vector units, and the I/O processor ([`R1-42`][r42-proc]) (inference from those notes).

### Cranelift: what it gives an emulator

Cranelift lowers one SSA IR, with block arguments in place of phi nodes, to x86-64, AArch64, s390x, and riscv64,
with SIMD on the first two and macOS's AArch64 convention supported
([Cranelift README][cl-readme], lines 54 to 60; [comparison with LLVM][cl-llvm], lines 83 to 130).
Its frontend crate turns mutable variables into SSA for the user ([cranelift-frontend][cl-frontend]),
so a translator can declare each guest register as a variable (inference).
The settings choose an optimisation level of none, speed, or speed and size, and a register allocator:
a backtracking one with range splitting that is "more expensive but generates better code",
or a single-pass one that compiles quickly with more spills and moves ([settings][cl-settings], lines 33 to 57).
They also reserve an optional pinned register for the embedder
(lines 133 to 140),
which suits keeping the guest-state pointer in one host register (inference), and generate unwind information,
"unconditionally needed on certain platforms (such as Windows)" (lines 246 to 256).
Cranelift's AArch64 ABI never allocates `x18`
([`abi.rs`][cl-abi], lines 1734 to 1735; comment read),
which meets [`R3-04`][r304-native]'s requirement without work by the embedder (inference).

Its README says "Cranelift's code quality is within range of competitiveness to browser JIT engines' optimizing tiers"
(line 62),
about 2 % slower than V8's optimising tier and 14 % slower than an LLVM-based engine,
which it compiles about ten times faster than (lines 62 to 68), on WebAssembly workloads, not emulator blocks.
A 2022 Bytecode Alliance post put the then new allocator at 6 % to 42 % faster compilation, about 20 % typically,
and said "register allocation is a large fraction of compile time"
([Wasmtime 1.0 post][wt-blog]), so the single-pass allocator is the lever for block latency (inference).
The allocator, regalloc2, is fuzzed with checkers ([regalloc2][regalloc2]);
Cranelift itself is fuzzed differentially against V8 and the WebAssembly reference interpreter
([Cranelift README][cl-readme], lines 46 to 52).
No compile-latency figure on emulator-sized blocks or on a phone was found
(searched the README, the LLVM comparison, the settings, the 2022 post, and the Pulley README).

### Cranelift: what it costs

The README says its APIs are "not yet considered stable" and that it "generally requires the latest stable Rust to build
as a policy" ([Cranelift README][cl-readme],
lines 84 to 88), which bears on [`R4-13`][n413]'s minimum Rust version (inference). cranelift-codegen 0.138.1 was
published on 2026-12-04, 0.139.0-rc.1 on 2026-12-05, and the repository's JIT crate already reads 0.140.0-dev
([crates.io][cl-crates]; [JIT manifest][cl-jit-toml], line 3), so minors come about monthly ([`R2-01`][r201-rustgen],
inference there), and Lazuli pins 0.135, three behind ([Lazuli manifest][lazuli-cargo], lines 69 to 79; calculated).

Wasmtime, Cranelift's main user, rates x86-64 on macOS, Windows, and Linux Tier 1, AArch64 Linux and macOS Tier 2,
and AArch64 iOS, Android, and Windows Tier 3, "Not Production Ready", for want of CI and a full-time maintainer
([stability tiers][wt-tiers], lines 21 to 29, 85 to 123, and 378);
the Rust compiler's Cranelift back end lists Windows on AArch64 as "Not supported at all"
([rustc_codegen_cranelift][rcc], line 73).
So Android ARM64 and Windows ARM64, two of Rustalgia's hosts, are the least tested Cranelift targets,
and testing there falls to the project (inference).

The JIT helper crate's memory layer maps page-rounded memory and leaks it so that function pointers stay valid,
or reserves one arena ([`system.rs`][cl-jit-sys], lines 27 to 46; [`arena.rs`][cl-jit-arena], lines 82 to 113;
observed); it clears the instruction cache, then flips pages to read and execute ([`mod.rs`][cl-jit-mem], lines 40 to
80; observed), then flushes every thread's pipeline ([`system.rs`][cl-jit-sys], line 107; [`arena.rs`][cl-jit-arena],
line 193; observed).
No use of macOS's JIT mapping flag was found in those three files (searched),
so the crate's protection flips would fail under the Hardened Runtime
and a notarised macOS build needs its own memory layer (inference from [Apple's guide][apple-port]).
Its call that frees code is unsafe and frees a whole module, and per-function freeing may come "in the future"
([cranelift-jit][cljit], 0.138.1),
so a block cache on it frees whole modules or manages memory itself, as Lazuli does (inference).
Lazuli takes Cranelift with only the host's back end and the frontend, not the JIT crate, and wrote its own allocator,
unwind registration, relocation helpers, and a persistent block cache
([Lazuli manifest][lazuli-cargo]; [`R1-53`][r53-lazuli]),
but has no instruction-cache flush on ARM64 Linux or Android and assumes 4 KiB pages
([`R2-01`][r201-rustgen], inference there).

### Assemblers and other generators

dynasm-rs checks assembly written inside a macro at compile time and emits it as byte pushes,
for x86 and x64 without AVX-512, AArch64 to ARMv8.4 without SVE, and 32-bit and 64-bit RISC-V,
on stable Rust 1.77 or later, under MPL-2.0 ([dynasm-rs README][dynasm]).
Version 5.0 reworked relocations and fixed an AArch64 address instruction that encoded wrongly with an immediate
([release notes][dynasm-notes]);
a wrong encoding is silent miscompilation for every user, so generated code needs its own tests (inference).
Its runtime 5.1.0 never makes memory writable and executable at once,
and its cache control offers one call after writing and one "on the thread that will execute this code"
([dynasmrt][dynasmrt]; [cache control][dynasmrt-cache]).
An assembler brings no IR, no register allocation, and no lowering per host,
so each host needs its own emitter and keeps `x18` free by hand (inference).
GameRoy, a Rust Game Boy emulator, uses it
for a recompiler in a separate crate ([`R4-01`][r401-crates]) whose only back end is x86-64
([GameRoy `lib.rs`][gr-lib], lines 13 to 20; observed).

MPL-2.0 is file-level copyleft that lets covered files join a GPL work unless a file carries the notice
that it is incompatible with secondary licences
([dynasm-rs licence][dynasm-lic], sections 1.5, 1.12, and 3.3, and Exhibit B; file-level scope from memory).
The licence file holds that phrase six times, as the standard text does
(counted across line breaks); file headers were not searched, so whether any file carries the notice is unchecked.
This is a legal risk finding: such a file could not be linked into GPL-3.0 Rustalgia.

Three crates.io searches, for AArch64 [assemblers][crates-a64], AArch64 [encoders][crates-enc],
and [ARM64 JITs][crates-jit], found among the code emitters only young crates, the largest fARM64 at 121,804 downloads,
against about ten million each for dynasm and [dynasmrt][crates-dynasmrt]
(metadata only; unrelated crates ignored),
so an ARM64 host in Rust today means dynasm-rs or Cranelift (inference); iced-x86 assembles
for x86 only ([`R2-01`][r201-rustgen]).

inkwell binds an installed LLVM of one of versions 12 to 23, needs Rust 1.85, and is pre-1.0
([inkwell README][inkwell], lines 14 to 32);
its JIT example needs unsafe code to look up a compiled function, whose signature cannot be checked, and to call it
(lines 117 to 122).
Every host and phone target would ship a matching cross-built LLVM,
and an LLVM-based engine compiled about ten times slower than Cranelift on WebAssembly workloads
([Cranelift README][cl-readme], lines 62 to 68), while a recompiler compiles while the game waits (inference).
RPCS3's LLVM recompilers are the counter-example, ported to Arm64 needing Armv8.2-A,
and Nucleus moved from LLVM to its own retargetable IR ([`R1-21`][r121-ps3]; walled sources, prose via that note).

### Executable memory on each host

- **macOS:** Apple silicon enforces for every app that "a thread cannot write to a memory region and run instructions in
  that region at the same time"; under the Hardened Runtime the JIT entitlement lets an app create one region with
  `MAP_JIT` ([Apple's guide][apple-port]).
  The guide also describes an allow-list entitlement:
  writes go through a registered callback that "needs to assume
  that the memory pointed to by the context pointer can be controlled by an attacker",
  and adopting it removes the per-thread write toggle on macOS, which is not available on iOS at all (same page).
  New code is made visible with Apple's cache-invalidation call before it runs (same page).
- **iOS:** no build Apple signs gets JIT;
  a sideloaded build gets it through a debugger route that iOS 26 broke for most tools
  ([`R3-01`][r301-routes]; a lead there).
- **Windows:** a process may opt into a policy that bars it "from generating dynamic code
  or modifying existing executable code", desktop apps only, Windows 8.1 and later ([dynamic-code policy][ms-acg]).
  A file mapping with execute, read, and write protection can be mapped as separate read-write and execute views
  ([`CreateFileMappingA`][ms-cfm]; [`MapViewOfFile3`][ms-mv3]),
  so dual mapping keeps a view from being writable and executable at once
  (inference; no Microsoft page found that describes JIT dual mapping).
  "Applications should call FlushInstructionCache if they generate or modify code in memory"
  ([`FlushInstructionCache`][ms-fic], Remarks),
  and exceptions and backtraces through generated code need unwind data registered in a growable function table
  ([`RtlAddGrowableFunctionTable`][ms-grow]).
- **Linux:** a memory file mapped twice is the usual dual mapping
  (from memory),
  but the `vm.memfd_noexec` setting can make such files non-executable by default,
  or refuse any created without the no-execute seal
  ([kernel documentation][k-mfd], "Sysctl"), so a recompiler needs a fallback to protection flips (inference).
- **Android:** no maker page states the rule for anonymous executable memory ([`R3-04`][r304-exec]),
  nor does the AOSP page on ART's JIT, searched for W^X, writable, executable, dual, and memfd
  ([AOSP JIT compiler][aosp-jit]);
  PPSSPP ships its recompiler there with its Linux code ([PPSSPP `MemoryUtil.cpp`][pp-mem], lines 444 to 446; observed).

The studied projects keep all of this in one small file, Dolphin's of 285 lines and PPSSPP's of 493 (observed).
Dolphin maps its code space writable and executable at once, adding `MAP_JIT` on Apple,
and on Apple ARM64 toggles the per-thread protection with a nesting count
([Dolphin `MemoryUtil.cpp`][dol-mem], lines 35 to 122; observed).
PPSSPP treats write and execute as exclusive on iOS, UWP, OpenBSD, and ARM64 macOS,
falls back to protection flips when a hardened runtime refuses `MAP_JIT`,
and its comment says forcing the strict path lets developers test it on other hosts
([PPSSPP `MemoryUtil.cpp`][pp-mem], lines 44 to 50, 194 to 230, and 412 to 440; observed).

AArch64 keeps instruction and data caches apart,
so new code needs a cache clean and invalidate over every written page and, in a multi-threaded program,
a pipeline flush on every thread, in that order ([Wasmtime cache crate][icache-lib], lines 1 to 31 and 93 to 99).
That crate does it per host: on Linux by line with barriers and the membarrier command that synchronises every core
([`aarch64.rs`][icache-a64], lines 37 to 57; [`membarrier.rs`][icache-mb], lines 12 to 54),
on macOS through Apple's routine, which since macOS 14 carries barriers an inline sequence would miss
([`aarch64_apple.rs`][icache-apple], lines 6 to 17),
and on Windows through the system flush ([`win.rs`][icache-win], lines 11 to 39).
But it calls itself "an internal-only crate for the Wasmtime project and is not intended for general use"
([cache crate][icache-lib], lines 3 to 4).
memmap2 0.9.12 leaves the cache call to the caller ([memmap2][memmap2]),
and region 4.0.2 only compile-checks iOS and Android in CI
([region README][region-readme], lines 14 to 21; [region][region]).
So a Rust recompiler depends on an unsupported crate, adopts dynasmrt's per-thread model, or writes its own,
as Lazuli did and missed the flush (inference).

### Unsafe code, unwinding, and debugging generated code

Turning a code address into a callable function and writing into the code region need unsafe code,
and nothing the compiler checks reaches the emitted instructions (inference).
Miri "runs the program as a platform-independent interpreter" without most platform APIs,
and "fundamentally cannot ensure that your code is sound"
([Miri README][miri], lines 69 to 84),
so it covers the Rust around a recompiler, such as the block cache, and not the generated code (inference).
The 2024 edition warns on unsafe operations inside an unsafe function without their own block
([Edition Guide][ed2024]),
and Clippy has an allowed-by-default lint that asks for a safety comment on each unsafe block ([Clippy lints][clippy]).
Wasmtime, which runs Cranelift output, adds defences that assume the generator can be wrong:
guard regions "against accidental sign-extension bugs in Cranelift", guard pages on native stacks, and zeroed reuse
([Wasmtime security][wt-sec], lines 48 to 88).

Unwinding into Rust through a non-unwinding ABI is undefined behaviour
([Reference, panic][ref-panic]),
and Dynarmic warns embedders not to depend on a walkable stack in its callbacks
([Dynarmic design][dyn-design], lines 10 to 12);
so every call from generated code into Rust stops panics at the boundary
unless unwind tables are registered (inference).
GameRoy registers Windows x64 unwind data behind an optional feature
([GameRoy manifest][gr-cargo], lines 11 to 18; [`windows.rs`][gr-win]; observed).

For profiling, a process can write a perf map, one text line per symbol
([perf JIT interface][perf-map], lines 1 to 15),
or a jitdump file whose load records carry the code bytes
([jitdump specification][jitdump], lines 61 to 92);
GameRoy writes a perf map ([GameRoy `lib.rs`][gr-lib], lines 67 to 68; observed), and Wasmtime supports both
([Wasmtime profiling][wt-perf]; observed).
A jitdump of guest-derived code holds translated game code (inference), a legal risk recorded below.

### Design choices in the studied recompilers

**Blocks end where state must be seen.** ares grows a block to a 4 KiB boundary, an unconditional jump, a breakpoint,
an instruction that may change its mode key, or a timer-sensitive write
([ares design comment][ares-rec], lines 111 to 138 and 180 to 190);
melonDS caps blocks at a configurable 32 instructions and stops when an enabled interrupt is pending
([`R1-34`][r34-cpu]; [melonDS `ARMJIT.cpp`][mds-jit], line 822; observed);
GameRoy compiles only cartridge ROM, so games cannot write the code it caches
([GameRoy `lib.rs`][gr-lib], lines 316 to 344; observed; that this is the reason is an inference).
PPSSPP's interpreter ends its runs where its IR blocks end ([`R1-44`][r44-proc]);
Dolphin's groups instructions into blocks ended by branches,
so its timing resembles the recompilers' ([`R1-53`][r53-proc]).

**IR or direct.**
PPSSPP's one front end feeds an IR interpreter and native back ends,
and it deleted its direct compilers in a pull request removing 19,314 lines on 2026-10-14 ([`R1-44`][r44-proc]);
Play's library has back ends for five host targets from one form ([`R1-43`][r43-lib]).
PCSX2's ARM64 pull request said its author's private recompilers duplicated code that had first to move to common code,
the developer behind them wrote "Maintainability is more important than anything else going forward",
and the author then left ([`R1-42`][r42-arm]); the work stalled there (inference);
DuckStation carried two recompilers for thirteen months ([`R1-40`][r40-proc]).

**Specialise on mode, and move rare work out of line.** ares compiles a variant per state key of privilege, addressing,
coprocessor, floating-point, and memory fast-path bits, which "turns many checks into compile-time decisions",
and puts cache misses and corner cases on slow paths that call the interpreter
([ares design comment][ares-rec], lines 33 to 58 and 74 to 109).
Dolphin keys blocks by address and translation bits ([`R1-53`][r53-proc]).

**Linking, invalidation, and cycles.**
Dolphin patches jumps between blocks once the target exists, and invalidates on the guest's cache-control instructions,
with a bit for each 32-byte line ([`R1-53`][r53-proc]; [`R2-01`][r201-smc]);
Dynarmic links "if we have enough cycles remaining"
([Dynarmic design][dyn-design], lines 287 to 324);
in ares, "Runtime cross-block branch chaining is intentionally disabled in this design"
([ares design comment][ares-rec], lines 186 to 190).
ares interprets code not coherent with the emulated instruction cache and guards each cache line in compiled code
(lines 140 to 158); the flush rules of each emulator are in [`R2-01`][r201-smc].
Most charge a precomputed cost at block exit ([`R2-01`][r201-check]);
ares writes the clock only at synchronisation boundaries
(lines 206 to 213),
and GameRoy enters a block only if the predicted next interrupt falls after the block's first check point,
and checks the prediction again after writes that may change it
([GameRoy `lib.rs`][gr-lib], lines 22 to 26, 59 to 61, 122 to 125, and 360 to 370; observed).

**Shared state makes fallback cheap.** ares's generated code works on the interpreter's own objects,
which "keeps behavior aligned between JIT and interpreter implementations"
([ares design comment][ares-rec], lines 15 to 17),
and melonDS can switch engines on a live console ([`R1-34`][r34-cpu]).
An ARM64 PS2 fork grew coverage one instruction class at a time over the interpreter ([`R1-42`][r42-arm]);
Play and Lazuli have no interpreter, so they have no JIT-less run and no oracle
([`R1-43`][r43-poor]; [`R1-53`][r53-lazuli]).
Fault-and-patch fast memory is in [`R2-02`][r202-fast];
Wasmtime says WebAssembly "programs have been measured to run up to 2x slower when signals-based traps are disabled",
and offers a switch for embedders that cannot install process-wide handlers
([Wasmtime configuration][wt-config], 51.0.1).

### Checking a recompiler against its interpreter

PPSSPP's fuzzer runs random code from a random state on every engine and compares the end state, 1 KiB of memory,
and the cycles charged, minimising each difference ([PPSSPP equivalence document][pp-equiv], lines 8 to 20).
Its default is lenient: "By default only a crash fails the test, as known differences remain." (line 20).
What it found ranges from an ARM64 back end using fused multiply-add, "which rounds differently from every other core",
to unsaved caller-saved registers and delay slots not charged
(lines 66 to 146; observed),
and host float behaviour differs on flush-to-zero, denormals, and NaN payloads
(lines 191 to 200 and 323 to 330; observed).
GameRoy runs two machines in lockstep, one block by block through the recompiler and one through the interpreter,
and compares registers and clock after every block, and the screens captured at each vertical blank
([GameRoy lockstep test][gr-test], lines 158 to 300; observed);
its folder test, which walks the repository's test-ROM folder and any folder a developer adds, is off by default,
and its comment notes an 11-minute run (lines 14 to 40; observed).
Wasmtime separates test-case generators from oracles, runs them on OSS-Fuzz,
and lists legitimate divergences such as NaN bit patterns ([Wasmtime fuzzing][wt-fuzz], lines 74 to 192).
Lazuli compares generated code with stored snapshots, so its oracle is earlier output
(inference there),
and melonDS has no test comparing its two engines (observed there in the listing)
([`R1-53`][r53-lazuli]; [`R1-34`][r34-poor]); [`R2-15`][r215-diff] has the rest.

### Interpreters that need no code generation

Rust's explicit tail calls are "currently implemented as part of an experiment", the RFC "is not accepted yet",
and stabilisation waits for "good LLVM support of all supported targets"
([tracking issue 112788][rust-112788], updated 2026-11-03); no date can be given (inference).
The `loop_match` experiment jumps between arms when the next state is known at compile time
([Unstable Book][ub-loop]); an opcode is a run-time value, so it helps state machines more than dispatch (inference).

Wasmi 2.0, a Rust WebAssembly interpreter, writes each handler once and picks dispatch by build:
threaded by tail calls where it can, falling back to a portable loop where the build or platform does not allow them
([Wasmi 2.0 post][wasmi-post]; [Wasmi crate features][wasmi-docs]).
Its author's CoreMark scores were 2820 for direct threading, 2357 for indirect, 1764 for `loop_match`,
and 1133 for a call loop ([comment on issue 112788][rust-wasmi], host not named):
direct threading is 1.60 times `loop_match` and 2.49 times the call loop (calculated).
A switch loop "leaves a lot of performance on the table, especially on Apple Silicon",
and a seventh handler argument spills on common conventions, so handler signatures stay within six integer registers
([Wasmi 2.0 post][wasmi-post]).
Stitch says "Rust doesn't provide a mechanism to guarantee that tail calls are optimised",
that a regression would stop it working, and its table puts Wasmtime's JIT 4.3 to 8.1 times ahead of it on three hosts
([Stitch README][stitch]; calculated from the table).
The fragility is real: a Rust 1.92 optimisation merged two dispatch sites
and cut Stitch's CoreMark by about 30 % on an M2 Pro, and Wasmi met a similar collapse
([Wasmi 2.0 post][wasmi-post], "Accidental Rust Deoptimization").
The gain from threading varies: CPython 3.14's tail-calling interpreter gives about 3 % to 5 % in preliminary
benchmarks, depending on platform ([What's new in 3.14][py314]), and iSH 3 to 5 times over a switch
([`R3-01`][r301-ship]).

### One IR, two outputs, and the routes that skip run-time translation

Pulley is Wasmtime's interpreter of a bytecode that Cranelift lowers to in place of machine code:
"Pulley's primary goal is portability and its secondary goal is fast interpretation",
with super-instructions chosen by the lowering rules ([Pulley README][pulley], lines 26 to 95).
That answers [`R3-01`][r301-impl]: one IR can feed native code
and an interpreter needing no executable memory (inference);
but Pulley's bytecode is shaped for WebAssembly and its lowering is internal to Wasmtime,
so an emulator would design its own interpretable form (inference).
No figure compares it with a cached interpreter of guest instructions (searched its README and the tiers page).

WebAssembly as a recompiler target relies on the browser's compiler:
v86 translates machine code to WebAssembly modules at run time ([v86][v86]),
as Play's web build does ([`R1-43`][r43-proc]),
and a browser without WebAssembly JIT falls back to a far slower interpreter ([`R1-92`][r192-host]).
On iOS, guest code translated to WebAssembly and run by a non-compiling engine stacks two interpreters,
so it cannot beat a good cached interpreter of the guest (inference);
WAMR does not list iOS for its ahead-of-time loader ([WAMR README][wamr], lines 30 to 58; observed).

Static recompilers translate a whole game before it runs.
N64: Recompiled emits C and needs symbol data, most easily from "a disassembly or decompilation"
([N64: Recompiled README][n64recomp], lines 1 to 51);
XenonRecomp emits C++, leaves the runtime to the user, and tunes jump-table detection to one game
([XenonRecomp README][xenonrecomp], lines 1 to 70);
jamulator, a discontinued NES tool of 2013 ([README][jamulator]),
was followed by its author's conclusion that static recompilation has no practical use for game emulation,
since games cannot be fully disassembled without running them and other chips interrupt the game code
([jamulator write-up][kelley]; lead).
[`R2-01`][r201-aot] and [`R1-16`][r116-static] record the provenance limits.

### Legal and store risks

- Every static-recompilation product found ships per-game output or needs per-game configuration or symbol data,
  most easily from a disassembly or decompilation, which ADR 0006 closes
  ([N64: Recompiled README][n64recomp]; [XenonRecomp README][xenonrecomp]; inference);
  SNK's 2026 notice named the release files of one ([`R1-25`][r125-legal]).
  A Rustalgia core cannot take this route for games users supply (inference).
- A jitdump, perf trace, or failing differential trace of a game can carry translated or raw game code,
  so it stays a local developer artefact and the project never asks users to publish one (inference).
- GameRoy's folder test reads every Game Boy file in its test-ROM folder and in any folder a developer adds,
  so pointed at games it runs them ([GameRoy lockstep test][gr-test], lines 14 to 40; observed);
  Rustalgia's lockstep and fuzz harnesses run on test ROMs, homebrew, and generated code only
  ([`R2-15`][r215-content]; inference).
- A store build that carries a dormant recompiler risks review under Guideline 2.5.19 ([`R3-01`][r301-risk]),
  and a Windows frontend that opts into the dynamic-code policy cannot host the recompiler in that process
  ([dynamic-code policy][ms-acg]; inference).

## Options and trade-offs

The options are the back end of a recompiler and the alternative of none.
Each keeps the plain interpreter as reference, as [`R2-01`][r201-rec] recommends.

### 1. Cranelift as a shared back end

- **What:** each guest front end translates blocks straight to Cranelift IR,
  with Rustalgia's own executable-memory crate rather than the JIT helper, as Lazuli does.
- **Costs:** unstable APIs and the latest stable Rust ([Cranelift README][cl-readme]), with minors about monthly
  ([crates.io][cl-crates]; [`R2-01`][r201-rustgen], inference there);
  Android and Windows ARM64 at Wasmtime's Tier 3
  ([stability tiers][wt-tiers]);
  no latency figure on emulator blocks; and on iOS nothing, because its IR has no interpreter outside Wasmtime
  (inference from [Pulley][pulley]).
- **Gains:** one translator per guest for x86-64 and ARM64; SSA built for the user;
  a choice of allocator and optimisation level; `x18` reserved; unwind data for Windows; a fuzzed allocator
  ([Cranelift: what it gives](#cranelift-what-it-gives-an-emulator)).
- **Used by:** Lazuli, for the GameCube's PowerPC on x86-64 and ARM64 ([`R1-53`][r53-lazuli]).

### 2. A hand-written emitter per host architecture

- **What:** a recompiler per guest family written against dynasm-rs, or a similar assembler, for each host.
- **Costs:** one emitter per host and guest, with register allocation by hand; per-host recompilers drift
  ([`R1-53`][r53-poor]; [`R1-91`][r191-rew])
  and stall ([`R1-42`][r42-arm]), and each host's back end is a standing cost ([`R1-40`][r40-proc]);
  the MPL notice unchecked ([assemblers](#assemblers-and-other-generators)); nothing for iOS.
- **Gains:** errors caught at compile time, W^X and per-thread cache sync in its runtime ([dynasmrt][dynasmrt]);
  code shaped to the guest; no compiler latency beyond encoding (inference).
- **Used by:** GameRoy on x86-64 ([GameRoy `lib.rs`][gr-lib]; observed); Dolphin, PCSX2, melonDS, and DuckStation in C++
  ([`R2-01`'s option 3][r201-opt3]).

### 3. A shared IR with an interpreter and a JIT back end

- **What:** each guest family translates blocks once into an IR of Rustalgia's own;
  an IR interpreter runs it on every host, and a back end lowers it to Cranelift where JIT is allowed.
- **Costs:** an IR to design, keep interpretable, and version; a lowering to Cranelift on top of option 1's costs;
  the interpreter loses exact per-instruction state inside a block ([`R2-01`][r201-cached]);
  engines still differ in arithmetic, as PPSSPP's fuzzer shows ([equivalence document][pp-equiv]).
- **Gains:** block ends, cycle charges, invalidation, and the oracle written once,
  so engines agree on where blocks end and what they charge ([`R1-44`][r44-proc]);
  the IR interpreter is the iOS engine ([`R3-01`][r301-rec]) and the web's ([`R2-01`][r201-impl]);
  a new host is one back end; dynasm-rs could replace Cranelift for one host without touching the guests (inference).
- **Used by:** PPSSPP, with its IR interpreter and native back ends ([`R1-44`][r44-proc]),
  and Wasmtime with Pulley ([Pulley][pulley]); a shared IR without an interpreter is used by Play, Dynarmic, MAME,
  and Xenia ([`R2-01`'s option 4][r201-opt4]).

### 4. No recompiler: threaded and cached interpreters only

- **What:** plain interpreters with handlers written once and dispatch chosen per build,
  and cached interpreters for the heavier guests.
- **Costs:** GameCube and Wii stay out of reach on phones, and by inference the PS2 ([`R2-01`][r201-sys]);
  Wasmtime's JIT runs about 4 to 8 times faster on CoreMark than Stitch, a threaded Rust WebAssembly interpreter
  ([Stitch README][stitch]); threaded dispatch on stable Rust can regress silently ([Wasmi 2.0 post][wasmi-post]).
- **Gains:** no unsafe code on code pages, no executable memory, one engine on every host, exact timing and stepping.
- **Used by:** SameBoy, mGBA, bsnes, Mesen, jgenesis, and the five Rust emulators
  ([`R2-01`'s option 1][r201-opt1]);
  gopher64 names no recompiler in its README or its latest 100 commit titles
  ([gopher64 README][gopher64]; [commits][gopher64-commits]; searched).

| Option | Hosts with JIT | iOS and web | Engines that agree | Unsafe code on code pages |
|---|---|---|---|---|
| 1. Cranelift direct | x86-64, ARM64 | interpreter only | by tests | one crate |
| 2. Emitter per host | one per emitter | interpreter only | by tests | one crate per host |
| 3. Shared IR | x86-64, ARM64 | IR interpreter | block ends by construction, arithmetic by tests | one crate |
| 4. Interpreters only | none needed | all engines | one engine | none |

The ratings are inferences from the options above.

### Recommendation

The evidence favours option 4 for every processor first, and option 3, lowering to Cranelift as option 1 does,
for a processor that needs more, first the GameCube with the Wii and then the PS2 if [`R6-01`][ph6] keeps them,
with option 2 held in reserve for one host if [`R5-07`][ph5] measures Cranelift's latency as too high there.
The reasons: shared block ends and charges keep engines in agreement where per-host recompilers drifted and stalled;
the same IR gives iOS and the web their engine;
Cranelift is the only maintained retargetable generator written in Rust that was found,
LLVM through inkwell being the other at LLVM's weight and compile speed;
and the systems that need a recompiler are few and late (inference from the findings).
The owner decides; an ADR on the execution engine records it, with the seam and the crates in the Implications below.

## Implications for Rustalgia

- **The ADR on the execution engine** takes the [Recommendation](#recommendation)
  and the seam each processor crate offers from its first core, before any recompiler exists
  (inference from the design choices above):
  1. guest state in one plain record with a C layout, owned by the processor and shared by every engine;
  2. a run call to a cycle target that returns the cycles used, with events tested between blocks,
     and a precise mode that steps one instruction ([`R2-01`][r201-impl]; [`R2-10`][r210-impl]);
  3. block ends set by the processor crate and honoured by the plain interpreter as well as by later engines;
  4. a notice from the bus when code is written, at line or page granularity, cheats included ([`R2-14`][r214-cheat]),
     and a key of the mode bits that decoding assumes, so compiled code is found only under the same mode;
  5. fallback per instruction to the interpreter's handler, so a later engine can grow one instruction class at a time;
  6. a declaration that the core needs JIT, can use it,
     or does not, with availability detected at run time ([`R3-01`][r301-rec]).
- **[`R4-01`][r401-rec]'s core architecture** gains the seam in each processor crate and three crates beside it:
  an IR crate with block translation and the IR interpreter; a recompiler crate, behind a build feature,
  lowering to Cranelift; and an executable-memory crate, the only one with unsafe code on code pages,
  which maps by each host's rule, keeps write and execute apart, sizes protection to the run-time page,
  clears the instruction cache and flushes other threads on every ARM64 host, registers unwind data on Windows,
  and offers a strict mode that CI can force on any host, as PPSSPP's comment invites;
  the system crate picks the engine per host, and the iOS store build leaves out the recompiler ([`R3-01`][r301-rec]).
- **[`R4-13`][n413], the policy on unsafe code and the supply chain,** takes:
  unsafe code on code pages only in the executable-memory crate,
  with a safety comment on each block and Miri for the Rust around it, never as evidence about generated code;
  a minimum Rust version that follows Cranelift's latest-stable policy, or a Cranelift pin upgraded on a schedule; and,
  before any dynasm-rs file is used, a search of its headers for MPL's notice
  ([Unsafe code](#unsafe-code-unwinding-and-debugging-generated-code); [Assemblers](#assemblers-and-other-generators)).
- **[`R5-07`][ph5]** measures, on a named iPhone and an ARM64 Android phone:
  a plain and a cached interpreter of one guest, the IR interpreter,
  and a Cranelift lowering at no optimisation with the single-pass allocator, reporting compile latency per block,
  run speed, and energy; and dispatch forms on stable Rust ([Interpreters](#interpreters-that-need-no-code-generation)).
  Its toy is best built on a guest already in scope, such as the PS1's MIPS processor,
  whose iPhone speed `R3-01` also asks for (inference).
- **[`R4-10`][r410], [`R4-11`][n411], and [`R4-09`][r409]** take the checks:
  a lockstep test per block against the interpreter and a fuzzer of generated instruction sequences,
  strict from the first day with a written list of allowed divergences;
  the W^X-strict mode on Linux and Windows runners; a Windows Arm job;
  a dispatch benchmark on AArch64 and x86-64 that catches compiler regressions;
  and a perf map on Linux ([Checking](#checking-a-recompiler-against-its-interpreter)).
- **[`R6-01`][ph6]** takes the order: no recompiler for systems up to the DS; PSP, 3DS, PS1, N64, Saturn,
  and Dreamcast on interpreters unless `R5-07` measures them short; GameCube and Wii first for a recompiler,
  then the PS2, all outside iOS store builds
  ([Which systems](#which-systems-need-a-recompiler-and-in-what-order));
  static recompilation stays out of every core, and is recorded as a legal risk ([Legal](#legal-and-store-risks)).

## Open questions

- What are Cranelift's compile latency and code quality on emulator blocks,
  and how does an IR interpreter compare with a cached interpreter of guest instructions,
  on an iPhone and an ARM64 Android phone?
  No figure was found; only a run answers it, in [`R5-07`][ph5].
- Does Android's SELinux policy let every app map anonymous memory writable
  and then executable on every supported version?
  The policy sits in AOSP's sepolicy repository, registered as walled with no licence stated in its README,
  so its files are not read; no maker page states the rule ([`R3-04`][r304-open]), nor do AOSP's pages on SELinux,
  its concepts and implementation, and the application sandbox
  (searched for execute, executable, writable, and W^X; research log).
  A run in [`R5-07`][ph5] on an ARM64 Android phone answers it.
- Can a Rust function serve as the write callback on Apple's allow list?
  The guide's prose says the allow list is defined through a macro; its code listing was not read,
  and Apple's pages for the two JIT write functions returned no data (research log).
  A macOS build in phase 5 answers it.

## Sources

Every outside source was read on 2026-12-05; a commit in an address fixes its version,
and other versions are given here or at the point of use.

- Notes of this repository: [`R1-02`][r102-exec], [`R1-03`][r103-opt], [`R1-04`][r104-exec], [`R1-13`][r113-hard],
  [`R1-16`][r116-static], [`R1-17`][r117-hard], [`R1-21`][r121-ps3], [`R1-25`][r125-legal], [`R1-34`][r34-cpu],
  [`R1-40`][r40-proc], [`R1-42`][r42-arm], [`R1-43`][r43-lib], [`R1-44`][r44-proc], [`R1-53`][r53-lazuli],
  [`R1-54`][r54-proc], [`R1-60`][r60-proc], [`R1-66`][r66-jit], [`R1-67`][r67-gopher], [`R1-91`][r191-rew],
  [`R1-92`][r192-host], [`R2-01`][r201-rec], [`R2-02`][r202-fast], [`R2-10`][r210-impl], [`R2-14`][r214-cheat],
  [`R2-15`][r215-diff], [`R3-01`][r301-rec], [`R3-04`][r304-exec], [`R3-08`][r308-arm], and [`R4-01`][r401-rec].
- Open-tier files, pinned: ares [design comment][ares-rec]
  (lines 1 to 224 only);
  Dolphin [`MemoryUtil.cpp`][dol-mem]; PPSSPP [equivalence document][pp-equiv] and [`MemoryUtil.cpp`][pp-mem];
  melonDS [`ARMJIT.cpp`][mds-jit]; Dynarmic [design][dyn-design]; GameRoy [`lib.rs`][gr-lib], [lockstep test][gr-test],
  [manifest][gr-cargo], and [`windows.rs`][gr-win]; Lazuli [manifest][lazuli-cargo];
  [N64: Recompiled][n64recomp] and [XenonRecomp][xenonrecomp] READMEs; the [v86][v86] README at `3d290f2`.
- Other tier, pinned to Wasmtime `26f6ca5`: Cranelift [README][cl-readme], [LLVM comparison][cl-llvm],
  [settings][cl-settings], [`abi.rs`][cl-abi], [JIT manifest][cl-jit-toml], [`mod.rs`][cl-jit-mem],
  [`system.rs`][cl-jit-sys], and [`arena.rs`][cl-jit-arena]; the cache crate's [`lib.rs`][icache-lib],
  [`aarch64.rs`][icache-a64], [`membarrier.rs`][icache-mb], [`aarch64_apple.rs`][icache-apple],
  and [`win.rs`][icache-win]; [Pulley][pulley], [stability tiers][wt-tiers], [security][wt-sec], [fuzzing][wt-fuzz],
  and [profiling][wt-perf].
  Also [dynasm-rs README][dynasm], [licence][dynasm-lic], and [release notes][dynasm-notes] at `d0b78d2`,
  [inkwell][inkwell] at `52c6aea`, [rustc_codegen_cranelift][rcc] at `f3be729`, the [Miri README][miri] at `1701b5e`,
  and Linux's [perf JIT interface][perf-map] and [jitdump specification][jitdump] (version 2, 2016-09-15) at `28a2330`.
- The Rust project: [Reference, panic][ref-panic], [Edition Guide][ed2024], the [Unstable Book][ub-loop] (nightly),
  [tracking issue 112788][rust-112788] and a [comment][rust-wasmi] of 2026-07-12.
- Crates: [cranelift-frontend][cl-frontend] and [cranelift-jit][cljit] 0.138.1, [memmap2][memmap2] 0.9.12,
  [region][region] 4.0.2, [dynasmrt][dynasmrt] and its [cache control][dynasmrt-cache] 5.1.0, [Wasmi][wasmi-docs] 2.0.5,
  and [Wasmtime][wt-config] 51.0.1 on docs.rs; the [cranelift-codegen record][cl-crates],
  the [dynasmrt record][crates-dynasmrt], and three searches on crates.io.
- Makers: Apple's [porting guide][apple-port]
  (revision naming macOS 27);
  Microsoft's [dynamic-code policy][ms-acg], [`CreateFileMappingA`][ms-cfm], [`MapViewOfFile3`][ms-mv3],
  [`FlushInstructionCache`][ms-fic], and [`RtlAddGrowableFunctionTable`][ms-grow]
  (update dates in Scope);
  the [kernel documentation][k-mfd] (7.4.0-rc5); and the [AOSP JIT page][aosp-jit] (2026-12-01).
- Prose of sources proposed for the register: the [regalloc2][regalloc2], [region][region-readme], [Stitch][stitch]
  (blob `5533955`),
  and [WAMR][wamr] (blob `e5d72eb`) READMEs on their default branches, commit look-ups refused;
  the [Wasmtime 1.0 post][wt-blog] of 2022-09-06; the [Wasmi 2.0 post][wasmi-post] of 2026-09-01;
  [What's new in Python 3.14][py314] (3.15.2 documentation, updated 2026-12-04); the [Clippy lint list][clippy].
- Walled prose: the [gopher64 README][gopher64] at `a3b1b74` and its [commit list][gopher64-commits];
  the [jamulator README][jamulator] (blob `75424bb`).
- Leads: the [jamulator write-up][kelley] of 2013-06-07.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r102-exec]: ../systems/overview/R1-02-primer-32-and-64-bit.md#interpreter-cached-interpreter-or-recompiler
[r103-opt]: ../systems/overview/R1-03-primer-sixth-generation.md#9-interpreter-block-recompiler-or-recompiler-through-an-intermediate-form
[r104-exec]: ../systems/overview/R1-04-primer-modern.md#how-guest-code-is-executed
[r113-hard]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#what-makes-the-family-hard
[r116-static]: ../systems/nintendo/R1-16-nintendo-64-family.md#static-recompilation-and-ports
[r117-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[r121-ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md#playstation-3-emulators
[r125-legal]: ../systems/other/R1-25-arcade-family.md#legal-exposure
[r191-rew]: ../synthesis/R1-91-development-patterns.md#rewrites-follow-the-timing-model-global-state-and-toolkits
[r192-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r201-sys]: ../techniques/R2-01-cpu-execution.md#which-systems-need-which-strategy
[r201-cached]: ../techniques/R2-01-cpu-execution.md#cached-and-ir-interpreters
[r201-smc]: ../techniques/R2-01-cpu-execution.md#self-modifying-code-and-fast-memory
[r201-check]: ../techniques/R2-01-cpu-execution.md#cycle-charges-fallback-and-checking-engines-against-each-other
[r201-rustgen]: ../techniques/R2-01-cpu-execution.md#rust-code-generators-and-executable-memory
[r201-aot]: ../techniques/R2-01-cpu-execution.md#ahead-of-time-translation
[r201-opt1]: ../techniques/R2-01-cpu-execution.md#1-plain-interpreter-only
[r201-opt3]: ../techniques/R2-01-cpu-execution.md#3-a-recompiler-per-processor-family-with-the-interpreter-as-reference
[r201-opt4]: ../techniques/R2-01-cpu-execution.md#4-a-shared-ir-recompiler-across-processor-families
[r201-rec]: ../techniques/R2-01-cpu-execution.md#recommendation
[r201-impl]: ../techniques/R2-01-cpu-execution.md#implications-for-rustalgia
[r201-open]: ../techniques/R2-01-cpu-execution.md#open-questions
[r202-fast]: ../techniques/R2-02-memory.md#fast-memory-through-host-virtual-memory
[r210-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r214-cheat]: ../techniques/R2-14-debugging-and-tools.md#cheats-states-determinism-and-recompilers
[r215-diff]: ../techniques/R2-15-verifying-accuracy.md#engines-checked-against-each-other-and-fuzzing
[r215-content]: ../techniques/R2-15-verifying-accuracy.md#test-content-that-may-be-stored-and-run
[r301-routes]: ../hosts/R3-01-ios-execution.md#routes-to-a-recompiler-outside-the-store
[r301-ship]: ../hosts/R3-01-ios-execution.md#what-ships-without-jit-and-how-fast
[r301-budget]: ../hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r301-nojit]: ../hosts/R3-01-ios-execution.md#designs-that-need-no-executable-memory
[r301-risk]: ../hosts/R3-01-ios-execution.md#legal-and-policy-risks
[r301-rec]: ../hosts/R3-01-ios-execution.md#recommendation
[r301-impl]: ../hosts/R3-01-ios-execution.md#implications-for-rustalgia
[r304-native]: ../hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-exec]: ../hosts/R3-04-android-platform.md#executable-memory-and-plays-rule-on-code
[r304-open]: ../hosts/R3-04-android-platform.md#open-questions
[r308-arm]: ../hosts/R3-08-windows-platform.md#arm64-drivers-generated-code-test-hardware-and-audience
[r401-crates]: R4-01-rust-core-architecture.md#crates-features-and-targets
[r401-rec]: R4-01-rust-core-architecture.md#recommendation
[r401-impl]: R4-01-rust-core-architecture.md#implications-for-rustalgia
[r34-cpu]: ../../emulators/nintendo/R1-34-melonds.md#processor-execution-and-its-cost-model
[r34-poor]: ../../emulators/nintendo/R1-34-melonds.md#what-works-poorly
[r40-proc]: ../../emulators/sony/R1-40-duckstation.md#how-the-processor-is-executed
[r42-proc]: ../../emulators/sony/R1-42-pcsx2.md#processor-execution
[r42-arm]: ../../emulators/sony/R1-42-pcsx2.md#comparison-the-arm64-recompilers-of-armsx2-and-lrps2
[r43-proc]: ../../emulators/sony/R1-43-play.md#processor-execution
[r43-lib]: ../../emulators/sony/R1-43-play.md#the-recompiler-library
[r43-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[r44-proc]: ../../emulators/sony/R1-44-ppsspp.md#processor-and-memory
[r53-proc]: ../../emulators/nintendo/R1-53-dolphin.md#processor-and-memory
[r53-lazuli]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[r53-poor]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[r54-proc]: ../../emulators/multi-system/R1-54-mame.md#how-processors-are-executed
[r60-proc]: ../../emulators/multi-system/R1-60-ares.md#processor-execution
[r66-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[r67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[cl-readme]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/README.md
[cl-llvm]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/docs/compare-llvm.md
[cl-settings]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/codegen/meta/src/shared/settings.rs
[cl-abi]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/codegen/src/isa/aarch64/abi.rs
[cl-jit-toml]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/jit/Cargo.toml
[cl-jit-mem]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/jit/src/memory/mod.rs
[cl-jit-sys]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/jit/src/memory/system.rs
[cl-jit-arena]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/cranelift/jit/src/memory/arena.rs
[icache-lib]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/crates/jit-icache-coherence/src/lib.rs
[icache-a64]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/crates/jit-icache-coherence/src/libc/aarch64.rs
[icache-mb]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/crates/jit-icache-coherence/src/libc/membarrier.rs
[icache-apple]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/crates/jit-icache-coherence/src/libc/aarch64_apple.rs
[icache-win]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/crates/jit-icache-coherence/src/win.rs
[pulley]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/pulley/README.md
[wt-tiers]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/stability-tiers.md
[wt-sec]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/security.md
[wt-fuzz]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/contributing-fuzzing.md
[wt-perf]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/examples-profiling-perf.md
[wt-blog]: https://bytecodealliance.org/articles/wasmtime-10-performance
[wt-config]: https://docs.rs/wasmtime/latest/wasmtime/struct.Config.html
[regalloc2]: https://github.com/bytecodealliance/regalloc2
[rcc]: https://github.com/rust-lang/rustc_codegen_cranelift/blob/f3be72956d6f18da1050482d39871a0b88339a0d/Readme.md
[cl-frontend]: https://docs.rs/cranelift-frontend/0.138.1/cranelift_frontend/
[cljit]: https://docs.rs/cranelift-jit/latest/cranelift_jit/struct.JITModule.html
[memmap2]: https://docs.rs/memmap2/0.9.12/memmap2/struct.MmapMut.html
[region]: https://docs.rs/region/4.0.2/region/
[region-readme]: https://github.com/darfink/region-rs
[dynasm]: https://github.com/CensoredUsername/dynasm-rs/blob/d0b78d23f03cbfee442b427b7f7893f9c6917e33/README.md
[dynasm-notes]: https://github.com/CensoredUsername/dynasm-rs/blob/d0b78d23f03cbfee442b427b7f7893f9c6917e33/doc/releasenotes.md
[dynasm-lic]: https://github.com/CensoredUsername/dynasm-rs/blob/d0b78d23f03cbfee442b427b7f7893f9c6917e33/LICENSE
[dynasmrt]: https://docs.rs/dynasmrt/5.1.0/dynasmrt/
[dynasmrt-cache]: https://docs.rs/dynasmrt/5.1.0/dynasmrt/cache_control/index.html
[crates-a64]: https://crates.io/api/v1/crates?q=aarch64+assembler
[crates-enc]: https://crates.io/api/v1/crates?q=aarch64+encoder
[crates-jit]: https://crates.io/api/v1/crates?q=arm64+jit
[crates-dynasmrt]: https://crates.io/api/v1/crates/dynasmrt
[cl-crates]: https://crates.io/crates/cranelift-codegen
[jamulator]: https://github.com/andrewrk/jamulator
[inkwell]: https://github.com/TheDan64/inkwell/blob/52c6aea637fcd912864929e1c5d80094bf45b065/README.md
[lazuli-cargo]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/Cargo.toml
[gopher64]: https://github.com/gopher64/gopher64/blob/a3b1b7402b60fa2db56a8b4dac0cbfc2c198cdd8/README.md
[gopher64-commits]: https://github.com/gopher64/gopher64/commits/main
[ares-rec]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/recompiler.cpp
[dyn-design]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/docs/Design.md
[pp-equiv]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/cpu-equivalence.md
[pp-mem]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/MemoryUtil.cpp
[dol-mem]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/MemoryUtil.cpp
[mds-jit]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/ARMJIT.cpp
[gr-lib]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/jit/src/lib.rs
[gr-test]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/jit/tests/check_jit_compilation.rs
[gr-cargo]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/jit/Cargo.toml
[gr-win]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/jit/src/windows.rs
[n64recomp]: https://github.com/N64Recomp/N64Recomp/blob/598ce2080004a5672d604dceadbda436045307b7/README.md
[xenonrecomp]: https://github.com/hedge-dev/XenonRecomp/blob/ddd128bcca99fe8bfbb99bea583c972351fa6ace/README.md
[kelley]: http://andrewkelley.me/post/jamulator.html
[v86]: https://github.com/copy/v86/blob/3d290f2fcdde31e41a70374fc87fc6ba19bc6849/Readme.md
[wamr]: https://github.com/bytecodealliance/wasm-micro-runtime
[miri]: https://github.com/rust-lang/miri/blob/1701b5e1c9914855de3e98e1ce5c4a1bbe8e78d8/README.md
[ed2024]: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-op-in-unsafe-fn.html
[clippy]: https://rust-lang.github.io/rust-clippy/master/index.html
[ref-panic]: https://doc.rust-lang.org/reference/panic.html
[rust-112788]: https://github.com/rust-lang/rust/issues/112788
[rust-wasmi]: https://github.com/rust-lang/rust/issues/112788#issuecomment-4952559314
[ub-loop]: https://doc.rust-lang.org/nightly/unstable-book/language-features/loop-match.html
[wasmi-post]: https://wasmi-labs.github.io/blog/posts/wasmi-v2.0/
[wasmi-docs]: https://docs.rs/wasmi/latest/wasmi/
[stitch]: https://github.com/makepad/stitch
[py314]: https://docs.python.org/3/whatsnew/3.14.html
[apple-port]: https://developer.apple.com/documentation/apple-silicon/porting-just-in-time-compilers-to-apple-silicon
[ms-acg]: https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-process_mitigation_dynamic_code_policy
[ms-cfm]: https://learn.microsoft.com/en-us/windows/win32/api/winbase/nf-winbase-createfilemappinga
[ms-mv3]: https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-mapviewoffile3
[ms-fic]: https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-flushinstructioncache
[ms-grow]: https://learn.microsoft.com/en-us/windows/win32/api/winnt/nf-winnt-rtladdgrowablefunctiontable
[k-mfd]: https://docs.kernel.org/userspace-api/mfd_noexec.html
[aosp-jit]: https://source.android.com/docs/core/runtime/jit-compiler
[perf-map]: https://github.com/torvalds/linux/blob/28a23309c8e40d651faf4cc3cc9b71458a11b987/tools/perf/Documentation/jit-interface.txt
[jitdump]: https://github.com/torvalds/linux/blob/28a23309c8e40d651faf4cc3cc9b71458a11b987/tools/perf/Documentation/jitdump-specification.txt
[r409]: R4-09-performance.md#recommendation
[r410]: R4-10-testing.md#recommendation
[n411]: R4-11-devices-and-ci.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
