---
title: "Verifying accuracy: test suites, input replays, and compatibility lists"
roadmap_item: R2-15
status: approved
date: 2026-12-03
---

# Verifying accuracy: test suites, input replays, and compatibility lists

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already establish](#what-the-approved-notes-already-establish)
  - [Oracles: what a pass is measured against](#oracles-what-a-pass-is-measured-against)
  - [How a suite reports its verdict](#how-a-suite-reports-its-verdict)
  - [Processor test vectors](#processor-test-vectors)
  - [Harnesses in the studied projects, and which ones gate a merge](#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge)
  - [Engines checked against each other, and fuzzing](#engines-checked-against-each-other-and-fuzzing)
  - [Input replays and console verification](#input-replays-and-console-verification)
  - [Test content that may be stored and run](#test-content-that-may-be-stored-and-run)
  - [Compatibility lists](#compatibility-lists)
  - [Measuring on hardware: leads for phase 5](#measuring-on-hardware-leads-for-phase-5)
  - [Legal and provenance risks](#legal-and-provenance-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Public test suites in CI with recorded expected results](#1-public-test-suites-in-ci-with-recorded-expected-results)
  - [2. Differential testing against reference engines](#2-differential-testing-against-reference-engines)
  - [3. Replay-based regression with free content](#3-replay-based-regression-with-free-content)
  - [4. A public compatibility list](#4-a-public-compatibility-list)
  - [5. A machine results table per release](#5-a-machine-results-table-per-release)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should verify accuracy, on every change and at every release,
without obtaining games or firmware.

Four tools answer different questions:
public test programs and processor test vectors check behaviour against an oracle,
which is a console for some suites and another emulator or the emulator's own earlier output for many;
engines checked against each other catch drift between an interpreter and a faster engine;
input replays catch any change in what a run produces, and only console-verified ones reach hardware;
and compatibility lists measure play by people and age without anyone retesting.

What matters most to Rustalgia: the suites that sign their own verdict
(a register pattern, bytes in memory, or a text stream)
can run headless with no reference image;
of the studied projects only PPSSPP makes console-recorded tests a required check on a merge;
and game replays and firmware-bound suites stay out of Rustalgia's CI,
so the replay corpus is freely licensed homebrew built from source, and commercial games stay on the user's side.

The note recommends a firmware-free test gate from the first core,
with every oracle recorded per suite in the repository, a strict engine-against-interpreter fuzzer,
replays of free content, a machine results table per release,
and a compatibility list kept as dated observations once a core plays games; the owner decides.

## Scope

- Question: how should Rustalgia verify accuracy, continuously and per release, without obtaining games or firmware?
- Covered: test suites and their oracles and verdict signals, test harnesses and what gates a merge,
  differential testing and fuzzing, input replays and console verification, the licences of content a replay can use,
  compatibility lists, and leads for measuring hardware.
  Left to other items: the testing design ([`R4-10`][n410]) and the CI matrix ([`R4-11`][n411]),
  the replay and state formats (`R2-08` and `R2-13` on the [roadmap][ph2]), and every run of a suite or a core
  ([`R5-03`][ph5], [`R5-05`][ph5], [`R5-12`][ph5]).
- Sources: the approved notes by link
  (the map [`R1-90`][r90-ver], the patterns of [`R1-91`][r91-tests], the baseline [`R1-92`][r92],
  the primer [`R1-01`][r01-tests], the test sections of the family surveys, the emulator studies cited below,
  and [`R2-01`][r201-diff]), each with its own sources, tiers, and closed parts; `R2-07` and `R2-08`,
  read from their open pull requests ([140][pr140] and [139][pr139]) and linked there until they merge.
  Outside sources were read on 2026-12-02, and some again on 2026-12-03,
  by tier under [ADR 0006][adr6] and the [register][reg]: open-tier READMEs of test suites and SingleStepTests sets,
  pinned; open-tier code of MesenCE, TetaNES, PPSSPP, FifoCI, mGBA, RetroArch, Play, and the Game Boy Emulator Shootout,
  pinned and described at the level of parts; GitHub's branch-protection answers for PPSSPP, MesenCE, TetaNES, Dolphin,
  PCSX2, mGBA, SameBoy, jgenesis, and ares; open-tier prose of TASVideos, the NESdev wiki,
  the compatibility lists of Azahar, Play, Xenia Canary, ares, Cemu, and RPCS3, the Citra site archive,
  and xemu's published results; and prose only of sources not yet in the register,
  for which the pull request proposes lines
  (the TASD specification, Gameboy Doctor, four homebrew READMEs, insta, the Rust Fuzz Book, sigrok, and GB Interceptor;
  the Rust documentation's line comes with `R2-04`).
  No reader session was used.
  The legal points are findings for the project, not legal advice.
- Closed or restricted paths not examined
  (a folder stands for its files):
  the repositories `nesdev-org/MesenTests`, `hrydgard/pspautotests`, `hrydgard/ppsspp-frametest-ci`,
  `retrio/gb-test-roms`, `christopherpow/nes-test-roms`, `SingleStepTests/ProcessorTests`, the armwrestler copies,
  and the folders `slack.net/~ant` and `gbdev.gg8.se/files/roms/dmg_test_prog`; mGBA `cinema`;
  RetroArch `libretro-common/test/fuzz/corpus_x509`; TetaNES's game database under `tetanes-core`;
  the walled `c-sp/game-boy-test-roms`, whose README the guard blocked; the library libpsxgte that ps1-tests links;
  every test ROM, movie file, and TASVideos game-version page; `runs.tas.bot`
  (unregistered; holds input dumps); and Dolphin wiki title pages, which carry cheat codes.
  Skipped inside open files under the hazard rule,
  and not used: the nemu64-test README at `9a8b9f7d`, lines 59 to 64 ("Booting"), which describe the IPL3 boot code;
  and the AccuracyCoin README at `fa5e1346`, lines 566 to 590
  ("DRAW Palette RAM"), which give power-on palette values observed on consoles (located by headings only).
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries no marker of its own, and a marker that note carries is kept.
  Nothing was built or run; every figure is a published one or a count from a published list.

## Findings

### What the approved notes already establish

- Test programs written for a console run in CI in five of 30 studied projects,
  firmware is the cause named most often for suites that never run
  (inference in R1-91),
  and many oracles are the emulator's own earlier output or another emulator
  (inference in R1-91, from the test sections of the 26 studies; [`R1-91`][r91-tests]).
- Six of seven home-console studies replay recorded GPU input,
  and only PPSSPP runs console-recorded results in CI ([`R1-90`][r90-ver]).
- Most family surveys, from [Game Boy][r10-tests] to [home computers][r27-tests],
  have a table of suites with their oracle and usually their tier
  (the Game Boy survey's table lists emulator results instead, and the Switch and arcade surveys have none),
  and the primers describe the processor test sets ([`R1-01`][r01-tests]).
- [`R2-01`][r201-imp] asks this note for a differential fuzzer that is strict from its first day.

### Oracles: what a pass is measured against

This note sorts the oracles into six kinds (the sorting is the note's own, from the sources named in each row):

| Oracle | Examples |
|---|---|
| A console, results per model | Mooneye, gbmicrotest, AccuracyCoin, z80test, ps2autotests, nxdk_pgraph_tests |
| A physical processor | the SingleStepTests sets for PC-family processors |
| A console, no expected values published | krom's N64 programs, the Wii hwtests, the 240p Test Suite read by eye |
| Another emulator or generator | most SingleStepTests sets, the nestest log, Mealybug's images, gilyon's snes-tests |
| The emulator's own earlier output | Mesen, mGBA, FifoCI, PCSX2 (inference in R1-91), TetaNES |
| Expected values in the test's source, origin unstated | jsmolka's gba-tests, ws-test-suite |

Sources for the table: the READMEs cited below, and [`R1-16`][r16-tests], [`R1-17`][r17-tests], [`R1-15`][r15-tests],
[`R1-22`][r22-tests], [`R1-26`][r26-tests], and [`R1-91`][r91-tests].

- Mooneye's author writes a hypothesis and a test, runs it on consoles, and repeats when the hypothesis is wrong:
  "in the end I only trust real hardware".
  All tests are run by hand on 18 devices from the original Game Boy to the GBA SP, with 20 more listed
  ([Mooneye README][mooneye], lines 85 to 166; counted by the gatherer).
- gbmicrotest says its tests "have been checked on real hardware (version DMG-CPU-08 I believe)" ([README][gbmicro]).
- Mealybug's expected images come from the author's emulator, "which I believe to be correct",
  with photographs of devices beside them, for the original model and two Color revisions
  ([Mealybug README][mealybug], lines 12 and 58 to 70).
- The nestest log was made with Nintendulator,
  whose processor the author judged correct "aside from some minor details of the power-up state"
  ([NESdev wiki, "Emulator tests"][nesdev-tests], revision 24686).
- A console oracle is one model.
  AccuracyCoin targets one processor and one picture-chip revision and may skip tests on others
  ([AccuracyCoin README][accoin], line 4);
  z80test's flag variant "will fail half of the tests on CPUs which use other variant"
  ([z80test readme][z80test]);
  and Mooneye's author records that blargg's results differ by model ([`R1-10`][r10-tests]).
  So a pass is a pass on a named model (inference).

### How a suite reports its verdict

A runner needs a different hook for each way a suite reports (the grouping is the note's own, from the sources named):

| Signal | Suites | What a headless runner needs |
|---|---|---|
| Registers or memory | Mooneye, gbmicrotest, blargg's NES tests | a stop at the breakpoint; memory reads |
| Text stream | ps2autotests, nemu64-test, Mooneye's link port, nestest's trace | a debug-output hook, a text diff |
| Data, not a program | SingleStepTests sets | a processor harness with a flat memory, no ROM |
| Exact image | Mealybug, the acid tests, ps1-tests, nxdk_pgraph_tests | a frame or video-memory dump, a fixed palette |
| Screen read by a person | AccuracyCoin, the 240p suite, z80test | scripted input plus a reference, or none |

The 240p suite's row rests on [`R1-22`][r22-tests]; the others on the sources in the bullets below.

- A passing Mooneye test loads the Fibonacci numbers 3, 5, 8, 13, 21, and 34 into six registers,
  executes a load of one register into itself, which some emulators treat as a breakpoint,
  and sends the same six bytes out of the link port; a failing test sends a fixed failure byte six times.
  The transfer polls rather than using the serial interrupt ([Mooneye README][mooneye], lines 55 to 83).
- gbmicrotest writes the observed value, the expected value, and a pass or fail byte to high memory,
  and shows stripes on a pass or black on a fail ([README][gbmicro]).
- Mealybug says "These tests are written to be easily automated."
  A runner takes a screenshot at the breakpoint load and counts differing pixels;
  the README fixes the four grey levels and a colour expansion so images compare exactly
  ([Mealybug README][mealybug], lines 14 and 58 to 70).
- nemu64-test decides its own result: "No need to compare images".
  It prints a summary of tests and failures and mirrors every screen line to a memory-mapped debug-print buffer
  that a host can read ([nemu64-test README][nemu64]; machine-readable by inference from the mirror).
  It boots through libdragon's open boot code, which the register treats as system software ([`R1-16`][r16-tests]).
- ps2autotests are "run on a PS2, with accompanying results";
  a test that runs accurately writes the same output as its expected file ([ps2autotests README][ps2auto]).
  This is the plainest hardware-oracle text verdict found (inference);
  [`R1-42`][r42-tests] records that PCSX2 keeps it off its bot because it needs the BIOS.
- blargg's NES processor tests copy their output to cartridge memory at `0x6000`
  ([NESdev wiki][nesdev-tests]),
  and TetaNES reads a status byte there ([`R1-67`][r67-teta]). blargg's Game Boy processor-instruction ROMs show
  "Passed" on the screen and write the same bytes to the serial port ([Gameboy Doctor README][gbdoctor], step 3);
  blargg's other Game Boy ROMs were not checked, because the guard blocked the only mirror's README (research log).
- jsmolka's gba-tests show the number of the first failed test on screen
  ([gba-tests README][gbatests]); rustboyadvance-ng reads that number from a register ([`R1-67`][r67-rba]).
- AccuracyCoin prints PASS or FAIL per test and draws a results table after a menu input;
  its README names no place where a runner can read results,
  so a runner needs scripted input and a screen or memory check of its own choosing
  ([AccuracyCoin README][accoin], lines 4 to 19; inference).
- nxdk_pgraph_tests run by themselves when no gamepad input arrives, select suites from a configuration file,
  and have golden results recorded on an Xbox published beside them ([nxdk_pgraph_tests README][nxdk], lines 8 to 83).
- ps1-tests ship video-memory images and a tool that compares two images and writes a difference picture
  ([README][ps1tests], "Tools").
- Firmware and boot state limit several suites: gbmicrotest checks one value "at one specific cycle
  after boot" ([README][gbmicro]), SkyEmu's full GBA timing pass needs the official BIOS ([`R1-11`][r11-tests]),
  and Mesen skips every test that needs a BIOS or boot ROM ([`R1-61`][r61-tests]). z80test runs on a Spectrum;
  that it needs the Spectrum ROM is from memory.

### Processor test vectors

- The SingleStepTests organisation holds 22 repositories (GitHub listing, as [`R1-01`][r01-tests] counts).
  The sets for the 8086, 8088, 80186, 80286, 80386, and V20 come from physical processors;
  most others come from emulators, among them ares, MAME, Mesen, NanoBoyAdvance, and Reicast;
  the 65816 and Game Boy processor sets name no method; and two repositories are forks of ares that generate sets
  (repository descriptions, listed again on 2026-12-03; register notes).
  So no console processor has a hardware-made set (inference).
- The 8088 set was captured from a physical processor driven by a microcontroller through MartyPC;
  version 2 changed to an NMOS part, and "Undefined flag state is now correctly captured from the physical CPU."
  It has 10,000 tests per opcode, records the bus and queue state per cycle,
  and starts half the tests with a full prefetch queue ([8088 README][ss8088], lines 1 to 83).
- The SM83 set has 1,000 tests per opcode with bus samples per machine cycle,
  and says it was made by translating ares's core, "but they're probably not perfect" ([sm83 README][sssm83]).
- The R3000 set disables exceptions, has no device memory, and holds no GTE tests,
  though the README's title and the repository description name them
  ([r3000 README][ssr3000], lines 2 to 9 and 162 to 164).
- The 65x02 sets give the full processor and memory state before and after each test
  and are "manually versioned" to allow future breaking changes to their format ([65x02 README][ss65x02]).
- A set made by an emulator measures agreement with that emulator ([`R1-91`][r91-tests]);
  its value is the per-cycle bus data, which catches timing faults an end-state check misses (inference).

### Harnesses in the studied projects, and which ones gate a merge

| Project | Compares | Oracle | Blocks a merge |
|---|---|---|---|
| PPSSPP | output text line by line; screenshots | PSP console; own renders for frames | yes: three required checks |
| MesenCE | a hash of every frame, along an input movie | own earlier output | no: branch unprotected |
| TetaNES | frame and audio hashes, status bytes, tone counts | mostly own output | no: tests not required |
| Dolphin FifoCI | a hash of each frame's pixels | previous revision | no |
| PCSX2 | image-file hashes of two runs | previous build | no: run by hand |
| jgenesis, ares | processor state, bus log, cycles | other emulators | no: not in CI |

Sources: the bullets below; for PCSX2 [`R1-42`][r42-tests],
and for jgenesis and ares [`R1-62`][r62-tests] and [`R1-60`][r60-tests]; and GitHub's branch-protection answers,
read on 2026-12-02 and again on 2026-12-03, which show rules only, not reviewers' habits.

- PPSSPP's headless build runs a program, prints only its output, and compares it line by line with an expected file,
  or a screenshot by mean squared error with a default limit of zero; it exits 0 if all pass
  ([PPSSPP headless README][pp-headless]).
  Its 32-bit Arm, LoongArch64, and RISC-V64 tests run under qemu-user on x64 runners ([`R4-11`][r411-hosted]).
  The README calls the software renderer the "most deterministic" and hard-codes the configuration (same).
  CI runs the pass list on Windows, macOS, and Linux, on Linux once per processor engine
  ([PPSSPP build.yml][pp-build], lines 198 to 224 and 573 to 595),
  and `test-windows`, `build (macos)`, and `build (clang-normal)` are required checks (branch API).
  This is the strongest gate found: a console-recorded oracle, a pass list that grows, and required jobs (inference).
- MesenCE records a hash of each finished frame along an input movie, stores runs of equal frames once,
  and replays to a verdict of passed, passed with warnings, or failed, after forcing a fixed configuration:
  zeroed power-on memory, no run-ahead, no frame skipping ([RecordedRomTest.cpp][me-rec], lines 34 to 256; observed).
  Its test workflow runs on push and on pull requests from forks ([tests.yml][me-wf]),
  but `master` is unprotected and has no ruleset (branch API), and the expected results sit in a closed repository.
- TetaNES takes expectations per test from a file per family: a frame or audio hash, an injected input, a status byte,
  a tone count, or a coarse audio profile ([common.rs][teta-common], lines 265 to 322).
  Hashes can be re-recorded by a switch, but status codes and tone counts cannot: "a wrong result here is a bug to fix,
  not a snapshot to bless." (same, lines 579 to 581).
  Of 143 tests in three files, 143 expectations are hashes and 9 come from the program's own verdict
  (counted by the gatherer from the files at the same commit).
  The audio profile calls itself "a change detector, not a correctness oracle" (same, lines 385 to 406).
- TetaNES hashes with the standard library's default hasher
  (same, lines 624 to 633; observed),
  of which Rust says "it and its hashes should not be relied upon over releases" ([DefaultHasher][rust-hasher]),
  and its tests run on nightly ([ci.yml][teta-ci], lines 228 to 244);
  so one compiler change can break every stored hash at once (inference).
  The tests run on every pull request, but only format, lint, and audit are required.
- FifoCI's runner hashes each dumped frame's pixels, uploads only images the server lacks, and lists parent revisions;
  a workaround drops a black first frame that one Windows back end inserts
  ([FifoCI runner][fifoci], lines 102 to 224; observed).
  That the server compares with the nearest parent revision rests on [`R1-53`][r53-tests]; the server was not opened.
- mGBA's runner compares numbered lossless frames exactly and keeps a second reference set for expected failures,
  so an unexpected pass is reported ([`R1-32`][r32-tests]).
  SameBoy's CI compares a hash of each final screenshot, which names the failing ROM
  but not what changed ([`R1-30`][r30-poor]).
- The Game Boy Emulator Shootout gives each test a fixed run time and compares the final screenshot with pass images
  ([shootout test.py][shoot-test], lines 18 to 63; observed),
  whatever the suite's own signal; a slow but correct emulator or a palette difference can read as a fail (inference).
- Fixed configuration makes a hash repeatable: MesenCE's zeroed memory, mGBA's empty save and fixed clock,
  PPSSPP's hard-coded headless settings, and SameBoy's tester with random memory off
  ([`R1-30`][r30-well]; sources above).
  PPSSPP's software renderer differs on ARM64 in 23 of 30 dumps ([`R1-44`][r44-tests]),
  so references are per host or per back end.

### Engines checked against each other, and fuzzing

- PPSSPP fuzzes each processor engine against its plain interpreter, comparing end state and cycles,
  with a stated goal that every engine agree and that the result be the PSP's; by default only a crash fails
  ([`R1-44`][r44-tests]; [`R2-01`][r201-diff]).
  Its CI then runs the console-recorded list once per engine, so each engine must match the same hardware output
  (inference from [build.yml][pp-build], lines 573 to 587).
- Dynarmic fuzzes against Unicorn, another emulator;
  an ARM64 PS2 fork compares its recompiler with the interpreter in lockstep with bisection;
  Dolphin requires bit-exact agreement with its portable reference ([`R2-01`][r201-diff]).
- RetroArch's netplay test runs two frontends that log a memory checksum each frame and pass
  when every shared frame matches ([`R1-63`][r63-tests]); a per-frame state checksum is a cheap determinism oracle
  (inference).
- Gameboy Doctor compares a log of processor state per instruction with logs from "an example emulator
  that passes Blargg's test ROMs" and reports the first tick of divergence.
  It supports only the processor-instruction ROMs, needs the post-boot state and a fixed value for the line register,
  and warns that small timing differences can make correct emulators diverge
  ([Gameboy Doctor README][gbdoctor]; prose, unpinned because the guard blocked the commit look-up).
- mGBA ships a fuzzing front end that runs a ROM, optionally from a state, for a set number of frames;
  a crash or sanitiser report is its only failure signal ([fuzz-main.c][mgba-fuzz]; observed; inference).
  RetroArch fuzzes its network parsers with libFuzzer under address and undefined-behaviour sanitisers
  ([fuzz Makefile][ra-fuzz], lines 1 to 40; observed).
- cargo-fuzz is "not a fuzzer, but a tool to invoke a fuzzer", and its only engine is libFuzzer
  ([Rust Fuzz Book][fuzzbook]); it needs the nightly compiler for address sanitising ([setup][fuzzsetup]).
  The Rust tool insta describes itself as "a snapshot testing tool for Rust" ([insta][insta]).
  Fuzz targets that fit an emulator are file parsers, the instruction decoder with a differential oracle,
  and state loading with a round-trip oracle (inference).

### Input replays and console verification

- The studies already record BizHawk's movie format
  and the 684 console-verified TASVideos publications ([`R1-64`][r64-tests]), Mesen's recorded tests
  ([`R1-61`][r61-tests]), RetroArch's replay format ([`R1-63`][r63-replay]), Flycast's run of about 900 games with
  nothing compared ([`R1-52`][r52-tests]), and the determinism tests that need no game ([`R2-08`][pr139], "How
  determinism is tested").
- TASVideos defines console verification as playing controller inputs on a real system "with super-human accuracy
  and precision", chiefly to show that a run made in emulation works on the console ([Console Verification][tv-cv]).
- A movie is not enough for hardware: "TAS movies are primarily used by and for emulators,
  and almost always do not contain sufficient data for replaying on real hardware" ([Glossary][tv-gloss]).
  The guide explains that a movie stores one input per controller per frame, held for the whole frame,
  which differs from the way most consoles read their controllers,
  so almost every run is first dumped by a script in an emulator; it lists scripts for NES, SNES, Game Boy and Color,
  GBA, Genesis, and Atari 2600 only ([Guide][tv-guide], "Input Preparation").
- The glossary defines a desync as a replay that falls out of step, a poll as a read that triggers the controller,
  latch and clock filters (the NES clock filter, about 3.5 microseconds,
  exists because its sample DMA reads the controller an extra time),
  and blank frames prepended to absorb unknown timing ([Glossary][tv-gloss]).
  Game Boy, Color, and GBA runs can be replayed through the Game Boy Player, with homebrew on the GameCube
  ([Glossary][tv-gloss]).
- The page on recording verification evidence holds only a purpose and "TODO" ([Recording][tv-rec]),
  so the evidence a verification needs is not written down (inference).
- The TASD specification (version 1, 2025-04-16) defines one file for any replay device: a short header, then typed,
  repeatable packets that a reader skips when unknown.
  A dump can carry the console, the game's identifier, the emulator and core,
  initial memory with a flag for whether it is required, the controllers per port, filter times,
  input consumed one value per poll, inputs placed at precise times, timed resets, lag frames, and a licence for the run
  ([TASD][tasd], sections 1 to 5; observed).
  TASVideos encourages its adoption ([Guide][tv-guide], "TASD Format").
- A personal page on Game Boy verification as test automation reports
  that verified runs "stop syncing on newer revisions of the emulator",
  and that one Game Boy emulator passes 41 of 46 verified runs; two failures were runs made on another core,
  and one dump does not line up though a syncing movie exists ([GSR page][gsr]; lead).
  So a failing replay can mean an emulator fault, a difference between emulators, or a fault in the dump
  or harness (inference).
- Determinism faults show as desyncs only on the path that triggers them: SwanStation's recompiler
  after a state load ([`R1-40`][r40-swan]) and BizHawk's rewind ([`R1-64`][r64-movies]).
  A per-frame hash list makes the first divergent frame, and bisection over commits, cheap (inference).

### Test content that may be stored and run

- ADR 0006 forbids obtaining, using, or storing copyrighted games and firmware
  ([ADR 0006][adr6]),
  so a replay of a commercial game cannot run in Rustalgia's CI, only on a user's own copy (inference).
  The notes do not say where Flycast's 900 games or SameBoy's 2,791 come from
  ([`R1-52`][r52-tests]; [`R1-30`][r30-well]).
- TASVideos content is under CC BY 2.0 ([Site License][tv-lic]); that movie files count as content is an inference.
  A movie holds input, settings, and a game hash,
  but one that starts from a state or save memory carries bytes from the game's run
  (inference, from [`R1-64`][r64-movies] and [`R1-61`][r61-tests]).
- TASVideos's homebrew list shows 203 publications; of the first 100, 39 are console verified, mostly for the Game Boy,
  Color, NES, and GBA ([Homebrew list][tv-hb]; counted by the gatherer; the second page could not be loaded).
  The verified titles include commercially sold homebrew and fan games built on others' characters (observed),
  so each game's own licence decides.

| Game, system | Licence, as its README states | Use as test content |
|---|---|---|
| [Libbet and the Magic Floor][libbet], Game Boy | zlib, whole program | storable |
| [Tobu Tobu Girl][tobu], Game Boy | code MIT; assets CC BY 4.0 | storable with credit; one TASVideos run, unverified |
| [Thwaite][thwaite], NES | GPL-3.0-or-later; some files zlib-like | storable |
| [Nova the Squirrel][nova], NES | code GPL-3.0-or-later; assets CC BY-NC-SA 4.0 | excluded by its author's AI clause |
| [Butano Fighter][butano], GBA | engine zlib; assets under the licences in its credits | built ROM excluded |

Read 2026-12-02 from each README's licence section; the first four on their default branches,
unpinned because the guard blocks commit look-ups in repositories not yet registered (research log).
Butano Fighter's [music credits][bf-music] list tracks under CC0, CC BY 4.0,
and non-commercial share-alike and no-derivatives licences (observed).

- Nova's README says "Do not involve this game with AI-assisted projects"; Rustalgia is written with AI help.
- SGDK's library is MIT, but no licence is stated for its sample assets, and one sample is named for a commercial game
  ([SGDK readme][sgdk], lines 11 and 12; folder listing observed).
- The Homebrew Hub index, `gbdev/database`, says each entry has its own terms and hosts ROM files,
  so it was not opened past its README and is not linked.
- Free content covers the Game Boy, NES, and GBA; no candidate was found for a disc system
  (searched only the sources above).
  Building content from pinned sources in CI avoids storing binaries (inference).

### Compatibility lists

| Project | Grades, best first | Version on each entry |
|---|---|---|
| Azahar | Perfect, Great, Okay, Bad, Intro/Menu, Won't Boot | collected, then dropped |
| Play | playable, ingame, intro, loadable, nothing | commit asked for; not shipped |
| RPCS3 | Playable, Ingame, Intro, Loadable, Nothing | on most entries |
| Xenia Canary | playable, gameplay, menus, title, intro, load, hang, crash, nothing | build asked for |
| ares | Completable, In-Game, Starts, Nothing, Unknown, with an Unverified badge | yes |
| Cemu | Perfect, Playable, Runs, Loads, Unplayable, Unknown | yes |

Sources for the table are the pages cited in the bullets below.

- Every scale grades play, and the grade can mix in other things: speed for RPCS3,
  whose Playable means completable "with playable performance and no game breaking glitches"
  ([RPCS3 list][rpcs3]);
  per-game fixes for PCSX2, whose grade sits in the entry that holds the fixes
  ([GameIndex.md][pcsx2-gi], lines 85 to 95; [`R1-42`][r42-tests]);
  and expectation for ares, whose Unverified titles "are expected to be playable to completion"
  ([ares N64 list][ares-n64]).
  All 20 entries on the first ares N64 page carry that badge (counted).
- Azahar's Perfect is "identical to real hardware",
  and a report enters the list only after "at least one other user corroborates" it ([Azahar CONTRIBUTING][az-contrib]).
- Play asks for the commit from the About dialog, and gives no label to unverified reports
  ([Play-Compatibility README][play-compat]);
  a CI script copies the labels into a database, with no date or commit
  ([build_compatibility_db.py][play-db], lines 26 to 108; observed);
  that the database ships in the build is an inference, as the packaging workflow was not opened.
- Xenia Canary wants build, hardware, and settings, screenshots "as proof" for playable, and no AI-written comments;
  a thumbs-up on each issue ranks popular games
  ([Xenia README][xenia-compat]), and one label marks regressions ([labels][xenia-labels]).
- PPSSPP's application writes the report: the build's version, host, device, disc checksum, frame rates,
  a save-state flag, and a screenshot; it refuses reports with cheats, a locked processor speed,
  a partly disabled recompiler, or an unversioned build ([Reporting.cpp][pp-report], lines 464 to 626; observed).
- Lists age without retests (searches and counts by the gatherers on 2026-12-02):
  1,152 of Play's 1,309 open playable issues (88.0 %) have had no activity for two years and 723
  (55.2 %)
  for four; 289 of 619 entries in the [Cemu list][cemu] name a 1.x version;
  the 20 ares N64 entries name v126 to v141 while v148 is current;
  12 of the first 25 RPCS3 entries were last updated in 2020 or earlier.
  Xenia Canary's tracker is fresher: no playable or gameplay issue is idle since before 2022-12-02.
- Azahar's whole data file arrived in one commit of 2024-05-16
  ([commit list][az-commits]);
  124 reports were closed since, so at most 124 of 551 rated entries passed the second-witness rule (inference).
- Citra's list is gone: it "relied on the Citra Website API and cannot be rebuilt from source"
  ([Citra site archive][citra]).
- High scores coexist with failing tests:
  ares rates 1,572 of 1,603 Game Boy games completable while passing 1 of 97 Mooneye tests in a shootout
  ([`R1-60`][r60-tests]; secondary there).
- A Dolphin wiki title page records tests with a revision and a tester per row
  (observed in an archive capture; the address is withheld because the page holds cheat codes).
- xemu publishes test results for selected versions and builds against Xbox captures, named by version and commit,
  with operating system, graphics interface, and GPU driver ([xemu results][xemu-res]; [`R1-24`][r24-tests]).
  It is the clearest model found of results published per version;
  none of the fifteen projects [`R1-91`][r91-tests] counted keeps such a table by suite.

### Measuring on hardware: leads for phase 5

- A physical processor driven by a microcontroller, recorded per cycle, is MartyPC's oracle ([`R1-67`][r67-marty]).
- sigrok is a "Free/Libre/Open-Source signal analysis software suite" for logic analysers, under GPL-3.0 or later
  ([sigrok wiki][sigrok]); whether its decoders cover any console bus was not checked.
- GB Interceptor "uses an rp2040 to capture the communication on the cartridge bus"
  ([GB Interceptor README][gbint]);
  a trace from a real console could be compared with an emulator's bus trace (inference; lead).
- [`R2-07`][pr140] records that no studied emulator publishes a latency rig.

### Legal and provenance risks

- Nintendo's own test cartridges are its software and are not used; only results others report are cited
  ([`R1-11`][r11-tests]; [`R1-12`][r12-tests]).
- Unlicensed mirrors of test ROMs are closed: their published results may be cited, and the files are not stored
  (inference from the register and ADR 0006).
- Some suites pull in system software or restricted code: nemu64-test's boot code ([`R1-16`][r16-tests]),
  ps1-tests's GTE library, said to hold lifted Sony code
  ([register][reg]; [`R0-05`][r005-ps]),
  and ps2autotests's build kit, ps2sdk, which is walled by its licence ([`R1-19`][r19-tests]; [register][reg]).
  Prebuilt binaries keep that code out of Rustalgia's tree only if fetched at test time,
  since ps2autotests commits its binaries beside the sources ([`R4-10`][r410-content]).
- Free games carry author conditions beyond the licence name (Nova), and asset licences can differ from code (Butano).
- A list keyed by disc checksum fingerprints dumps, a screenshot in a report copies game output,
  and a report sent by the application carries host data (inference from PPSSPP's report fields).
- CC BY 2.0 movies stored as test data owe attribution;
  whether CC BY 2.0 is compatible with the GPL is from memory and is not needed
  if the data is kept separate (inference).

## Options and trade-offs

The options are layers, not rivals: each answers a question the others cannot.

### 1. Public test suites in CI with recorded expected results

- **What:** a headless runner per core runs public suites on every change, with each suite's oracle, console model,
  verdict signal, and firmware need recorded beside its expected result, and expected failures pinned.
- **Costs:** debug hooks in the core (breakpoint load, link-port bytes, a print buffer, memory reads);
  hardware-oracle suites exist for few systems; firmware-bound tests cannot run.
- **Gains:** regressions blocked before release; a count that only grows; no game or firmware needed.
- **Used by:** PPSSPP as a required check; MesenCE, TetaNES, SameBoy, and mGBA without one.

### 2. Differential testing against reference engines

- **What:** every faster engine is fuzzed against the interpreter, failing on any difference in state or cycles,
  and processor vectors from other emulators are run as a cross-check.
- **Costs:** an interpreter kept as reference; agreement is not correctness; vectors share their generators' faults.
- **Gains:** engine drift caught at once; per-cycle bus checks; no content at all.
- **Used by:** PPSSPP (lenient by default), Dynarmic, Dolphin, ares, jgenesis, and MartyPC's hardware validator.

### 3. Replay-based regression with free content

- **What:** recorded input replayed on freely licensed homebrew and test programs built from pinned sources,
  with a per-frame hash of video and audio under a named algorithm, the first divergent frame reported,
  and save-load-compare on the same runs; commercial replays only in a user-side runner.
- **Costs:** a corpus to curate licence by licence; free content mainly for the Game Boy, NES, and GBA;
  hashes are change detectors and need re-recording on intended changes.
- **Gains:** whole-system and determinism coverage that suites lack; console-verified runs of free games,
  where any exist, reach hardware, though none was found among the storable titles.
- **Used by:** MesenCE on test programs; Flycast on games by input replay;
  SameBoy runs games headless with scripted input ([`R1-30`][r30-well]); Rustalgia cannot copy either game corpus.

### 4. A public compatibility list

- **What:** players report how games run, published per title.
- **Costs:** grades age, mix speed and fixes, and lose their version; moderation;
  game identifiers and screenshots carry legal risk; a list behind a service dies with it.
- **Gains:** coverage of games no test exercises; a ranked map of known faults; a demand signal.
- **Used by:** Azahar, Play, RPCS3, Xenia Canary, ares, Cemu, Dolphin, PPSSPP, and PCSX2.

### 5. A machine results table per release

- **What:** each release publishes suite results by system, core, host, and renderer, named by version and commit.
- **Costs:** CI time across hosts and a page to build.
- **Gains:** claims a reader can check and compare over time; fills the gap [`R1-91`][r91-tests] found.
- **Used by:** xemu for its graphics tests; PPSSPP's pass lists come closest.

### Recommendation

From the first core, adopt option 1 as a required check, option 2 strict from its first day,
and option 3 on free content; publish option 5 from the first release;
and open option 4 only when a core plays games for users, as dated observations kept in the repository.
Record each oracle in a suite manifest in the repository
(see Implications),
prefer a suite's own verdict to a hash, label every hash a change detector, and use a specified hash algorithm.
The reasons are that only PPSSPP's combination of a console oracle, a growing pass list,
and required jobs gates a merge in the studied projects, that options 2, 3, and 5 need neither games nor firmware,
and that lists alone age and cannot show hardware faults; the owner decides.

## Implications for Rustalgia

- **The core needs test hooks from the start:** a stop on the breakpoint load, a memory read, a debug-print channel,
  link-port output, and frame and video-memory dumps,
  from [How a suite reports its verdict](#how-a-suite-reports-its-verdict), and audio dumps,
  from [Harnesses](#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge).
  This feeds the core boundary (`R2-10` on the [roadmap][ph2]) and the testing design of [`R4-10`][n410].
- **The suite manifest** follows the [Recommendation](#recommendation), under Rustalgia's licence,
  with one entry per suite or recording: source address, commit, and licence; oracle kind and console model;
  verdict signal; firmware need; expected result; expected failures with a reason; and a specified hash.
  No test binaries from closed mirrors go in the tree.
  This feeds [`R4-10`][n410].
- **The CI matrix** makes the test jobs required checks, keeps references per host and back end where renderers differ,
  runs processor tests once per engine,
  and puts nightly-only fuzzing in a separate job
  ([Harnesses](#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge)).
  This feeds [`R4-11`][n411].
- **The first CPU spike** runs SingleStepTests vectors with per-cycle bus checks,
  and a strict differential check once a second engine exists ([Processor test vectors](#processor-test-vectors)).
  This feeds [`R5-03`][ph5].
- **The headless runner spike** starts with the self-signing, firmware-free suites: Mooneye's acceptance tests,
  blargg's NES tests, jsmolka's gba-tests, and nemu64-test once its boot path is settled; then gbmicrotest,
  which depends on the state after boot, and Mealybug with its reference images; and adds one free-content replay.
  This feeds [`R5-05`][ph5].
- **The replay format** records input per poll with emulated time, lag, resets, controller changes, the power-on seed,
  settings, core version, and game hash, and can export a TASD dump
  ([Input replays](#input-replays-and-console-verification)).
  This feeds `R2-08` and `R2-13` on the [roadmap][ph2].

## Open questions

- Can a Rustalgia recording, exported as a TASD dump, sync on a console?
  Only a replay device on hardware can answer it, in phase 5 ([`R5-12`][ph5] or a new spike).
- How much CI time does the gate cost on each host, and do per-frame hashes from a software renderer match across hosts?
  [`R5-05`][ph5] can measure both.

## Sources

Every outside source was read on 2026-12-02, and the disputed ones again on 2026-12-03;
a commit in an address fixes its version.
The approved notes were read on `main` at commit `77258ce`.

- Notes of this repository: [`R0-05`][r005-ps], [`R1-90`][r90-ver], [`R1-91`][r91-tests], [`R1-92`][r92],
  [`R1-01`][r01-tests], the family surveys [`R1-10`][r10-tests], [`R1-11`][r11-tests], [`R1-12`][r12-tests],
  [`R1-15`][r15-tests], [`R1-16`][r16-tests], [`R1-17`][r17-tests], [`R1-19`][r19-tests], [`R1-22`][r22-tests],
  [`R1-24`][r24-tests], [`R1-26`][r26-tests], and [`R1-27`][r27-tests]; the studies of [SameBoy][r30-well],
  [mGBA][r32-tests], [DuckStation][r40-swan], [PCSX2][r42-tests], [PPSSPP][r44-tests], [Flycast][r52-tests],
  [Dolphin][r53-tests], [ares][r60-tests], [Mesen][r61-tests], [jgenesis][r62-tests], [RetroArch][r63-tests],
  [BizHawk][r64-tests], and [the Rust emulators][r67-teta]; [`R2-01`][r201-diff]; `R2-07` and `R2-08`,
  read from pull requests [140][pr140] and [139][pr139]; [ADR 0006][adr6] and the [source register][reg].
- Open-tier test suites, pinned: [Mooneye][mooneye], [gbmicrotest][gbmicro], [Mealybug Tearoom][mealybug],
  [AccuracyCoin][accoin], [z80test][z80test], [gba-tests][gbatests], [nemu64-test][nemu64], [ps1-tests][ps1tests],
  [ps2autotests][ps2auto], [nxdk_pgraph_tests][nxdk], and the SingleStepTests sets [8088][ss8088] (2.0.1),
  [sm83][sssm83], [r3000][ssr3000], and [65x02][ss65x02].
- Open-tier code, pinned: MesenCE [RecordedRomTest.cpp][me-rec] and [tests.yml][me-wf];
  TetaNES [common.rs][teta-common] and [ci.yml][teta-ci]; PPSSPP [headless README][pp-headless], [build.yml][pp-build],
  and [Reporting.cpp][pp-report]; FifoCI [runner][fifoci]; mGBA [fuzz-main.c][mgba-fuzz];
  RetroArch [fuzz Makefile][ra-fuzz]; the [shootout's test.py][shoot-test]; PCSX2 [GameIndex.md][pcsx2-gi];
  Play [build_compatibility_db.py][play-db].
- Open-tier prose: [NESdev wiki, "Emulator tests"][nesdev-tests]
  (revision 24686, 2026-11-17);
  TASVideos [Console Verification][tv-cv], [Guide][tv-guide], [Glossary][tv-gloss], and [Recording][tv-rec]
  (each last edited 2026-06-27),
  [Site License][tv-lic] (2026-07-11), and the [Homebrew list][tv-hb]; the [GSR page][gsr]
  (undated, a lead);
  Azahar [CONTRIBUTING][az-contrib] and [commit list][az-commits]; [Play-Compatibility README][play-compat];
  Xenia Canary [README][xenia-compat] and [labels][xenia-labels]; the [ares N64 list][ares-n64]; the [RPCS3 list][rpcs3]
  (capture of 2026-10-27);
  the [Cemu list][cemu]; the [Citra site archive][citra]; [xemu results][xemu-res];
  [Butano README][butano] and Butano Fighter's [music credits][bf-music]; [SGDK readme][sgdk].
- Unregistered or walled, prose only: [TASD specification][tasd]
  (version 1, 2025-04-16);
  [Gameboy Doctor][gbdoctor]; the READMEs of [Libbet][libbet], [Tobu Tobu Girl][tobu], [Thwaite][thwaite],
  and [Nova the Squirrel][nova] (default branches,
  unpinned because the guard blocks commit look-ups in unregistered repositories);
  [Rust Fuzz Book][fuzzbook] and [setup][fuzzsetup]; [insta][insta]; [sigrok wiki][sigrok] (2023-04-09);
  [GB Interceptor README][gbint]; Rust's [DefaultHasher page][rust-hasher] (docs for 1.100.1).
- Not linked, so that no reader opens them: `gbdev/database` (hosts ROM files) and the Dolphin wiki title page
  (holds cheat codes).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r90-ver]: ../synthesis/R1-90-functional-area-map.md#verification-firmware-per-game-data-and-tools
[r91-tests]: ../synthesis/R1-91-development-patterns.md#tests-rarely-gate-merges-and-oracles-are-often-other-emulators
[r92]: ../synthesis/R1-92-feature-baseline.md
[r01-tests]: ../systems/overview/R1-01-primer-8-and-16-bit.md#tests-and-their-oracles
[r201-diff]: R2-01-cpu-execution.md#cycle-charges-fallback-and-checking-engines-against-each-other
[r201-imp]: R2-01-cpu-execution.md#implications-for-rustalgia
[pr140]: https://github.com/jsamuelsen11/rustalgia-emu/pull/140
[pr139]: https://github.com/jsamuelsen11/rustalgia-emu/pull/139
[r005-ps]: ../policy/R0-05-source-map.md#playstation-family
[r22-tests]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#tests-and-published-results
[r10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r11-tests]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[r12-tests]: ../systems/nintendo/R1-12-nintendo-ds-family.md#tests-and-published-results
[r15-tests]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[r16-tests]: ../systems/nintendo/R1-16-nintendo-64-family.md#tests-and-published-results
[r17-tests]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#tests-oracles-and-published-results
[r19-tests]: ../systems/sony/R1-19-playstation-2-family.md#tests-and-published-results
[r24-tests]: ../systems/microsoft/R1-24-xbox-family.md#tests-and-published-results
[r26-tests]: ../systems/other/R1-26-other-consoles-family.md#tests-and-published-results
[r27-tests]: ../systems/other/R1-27-home-computers-family.md#tests-and-published-results
[r30-well]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[r30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[r32-tests]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[r40-swan]: ../../emulators/sony/R1-40-duckstation.md#comparison-swanstation-the-older-structure
[r42-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[r44-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[r52-tests]: ../../emulators/sega/R1-52-flycast.md#tests-and-published-results
[r53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[r60-tests]: ../../emulators/multi-system/R1-60-ares.md#tests-and-published-results
[r61-tests]: ../../emulators/multi-system/R1-61-mesen.md#tests-and-published-results
[r62-tests]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[r63-tests]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#tests-and-published-results
[r63-replay]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-save-states-rewind-run-ahead-and-replay
[r64-tests]: ../../emulators/multi-system/R1-64-bizhawk.md#tests-and-published-results
[r64-movies]: ../../emulators/multi-system/R1-64-bizhawk.md#input-movies-and-determinism
[r67-rba]: ../../emulators/multi-system/R1-67-rust-emulators.md#tests-and-ci-2
[r67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tests-and-ci-3
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#tests-and-ci-4
[mooneye]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/README.markdown
[gbmicro]: https://github.com/aappleby/gbmicrotest/blob/463eb6bc0fe31d61781ef63060ad6d74090c0255/README.md
[mealybug]: https://github.com/mattcurrie/mealybug-tearoom-tests/blob/70e88fb90b59d19dfbb9c3ac36c64105202bb1f4/README.md
[accoin]: https://github.com/100thCoin/AccuracyCoin/blob/fa5e13463e497626cc3c460662f9d56a08d75603/README.md
[z80test]: https://github.com/raxoft/z80test/blob/c490c0ca94f1021509f8bd656b413861bd7cfb41/readme.txt
[gbatests]: https://github.com/jsmolka/gba-tests/blob/a7113b67e63f83a9b321696ddd7042ccfad6c881/README.md
[nemu64]: https://github.com/thelemmy/nemu64-test/blob/9a8b9f7d94ee2f6f57d7feed70c98c22cdc30e6c/README.md
[ps1tests]: https://github.com/JaCzekanski/ps1-tests/blob/f727802fead11f1daa7549285548392ef87749cb/README.md
[ps2auto]: https://github.com/unknownbrackets/ps2autotests/blob/97469ffbed8631277b94e28d01dabd702aa97ef3/README.md
[nxdk]: https://github.com/abaire/nxdk_pgraph_tests/blob/fe58421859b9c96df35dce04f4677baeacd29f16/README.md
[ss8088]: https://github.com/SingleStepTests/8088/blob/a5ac055e1fc4a264ee0b60d96bd94d47d373a067/README.md
[sssm83]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/README.MD
[ssr3000]: https://github.com/SingleStepTests/r3000/blob/51e227447d0b93882a8f13c87c6cee72819efdd3/README.md
[ss65x02]: https://github.com/SingleStepTests/65x02/blob/2f6980a2d95757486c7bee24355c360e40e2a224/README.md
[nesdev-tests]: https://www.nesdev.org/wiki/Emulator_tests
[me-rec]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RecordedRomTest.cpp
[me-wf]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/.github/workflows/tests.yml
[teta-common]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/common.rs
[teta-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[rust-hasher]: https://doc.rust-lang.org/std/hash/struct.DefaultHasher.html
[pp-headless]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/headless/README.md
[pp-build]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/.github/workflows/build.yml
[pp-report]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/Reporting.cpp
[fifoci]: https://github.com/dolphin-emu/fifoci/blob/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/runner/__main__.py
[shoot-test]: https://github.com/gbdev/gbemulatorshootout/blob/e7e6d80768bfea8139bfe1fb51e53acb508ab27a/test.py
[mgba-fuzz]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/platform/test/fuzz-main.c
[ra-fuzz]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/test/fuzz/Makefile
[gbdoctor]: https://github.com/robert/gameboy-doctor
[fuzzbook]: https://rust-fuzz.github.io/book/cargo-fuzz.html
[fuzzsetup]: https://rust-fuzz.github.io/book/cargo-fuzz/setup.html
[insta]: https://insta.rs/docs/
[tv-cv]: https://tasvideos.org/ConsoleVerification
[tv-guide]: https://tasvideos.org/ConsoleVerification/Guide
[tv-gloss]: https://tasvideos.org/ConsoleVerification/Glossary
[tv-rec]: https://tasvideos.org/ConsoleVerification/Recording
[tv-lic]: https://tasvideos.org/SiteLicense
[tv-hb]: https://tasvideos.org/Movies-Homebrew
[tasd]: https://tasd.io/
[gsr]: https://tikevin83.github.io/gsr-automation-site/
[libbet]: https://github.com/pinobatch/libbet
[tobu]: https://github.com/SimonLarsen/tobutobugirl
[thwaite]: https://github.com/pinobatch/thwaite-nes
[nova]: https://github.com/NovaSquirrel/NovaTheSquirrel
[butano]: https://github.com/GValiente/butano/blob/21fa2e7f465ff1c82b018e5339ba3ca574943d67/README.md
[bf-music]: https://github.com/GValiente/butano/blob/21fa2e7f465ff1c82b018e5339ba3ca574943d67/games/butano-fighter/credits/music.txt
[sgdk]: https://github.com/Stephane-D/SGDK/blob/d63c5bd24088bf4ef0cdb8ff371e0399ad6023fb/readme.md
[rpcs3]: https://web.archive.org/web/20261027175659/https://rpcs3.net/compatibility
[pcsx2-gi]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Docs/GameIndex.md
[ares-n64]: https://ares-emu.net/compatibility/nintendo-nintendo-64
[az-contrib]: https://github.com/azahar-emu/compatibility-list/blob/6ec40d712a15a995bd9cbd36cf101e0c848feb85/CONTRIBUTING.md
[az-commits]: https://github.com/azahar-emu/compatibility-list/commits/6ec40d712a15a995bd9cbd36cf101e0c848feb85/compatibility_list.json
[play-compat]: https://github.com/jpd002/Play-Compatibility/blob/1c4fa50eaddc18dff43990ce8d561bfec6c15105/README.md
[play-db]: https://github.com/jpd002/Play-/blob/1f27232772e484bfb79364b751b84f41f4c87481/.github/CI_MISC/build_compatibility_db.py
[xenia-compat]: https://github.com/xenia-canary/game-compatibility/blob/2ed443fa7cbaff5abb10195d41586e2b933186db/README.md
[xenia-labels]: https://github.com/xenia-canary/game-compatibility/labels
[cemu]: https://compat.cemu.info/
[citra]: https://citra.azahar-emu.org/game/
[xemu-res]: https://xemu-project.github.io/xemu-nxdk_pgraph_tests_results/
[sigrok]: https://sigrok.org/wiki/Main_Page
[gbint]: https://github.com/Staacks/gbinterceptor
[r410-content]: ../rust-stack/R4-10-testing.md#test-content-licences-formats-and-what-may-be-vendored
[r411-hosted]: ../rust-stack/R4-11-devices-and-ci.md#hosted-runners-what-exists-and-what-it-costs
[n410]: ../rust-stack/R4-10-testing.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
