---
title: "Performance: profiling, benchmarking, and build tuning"
roadmap_item: R4-09
status: approved
date: 2026-12-05
---

# Performance: profiling, benchmarking, and build tuning

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Where emulators spend time](#where-emulators-spend-time)
  - [Arm cores and the budget per guest cycle](#arm-cores-and-the-budget-per-guest-cycle)
  - [Benchmark harnesses in Rust](#benchmark-harnesses-in-rust)
  - [Noise on hosted and self-hosted runners](#noise-on-hosted-and-self-hosted-runners)
  - [A reproducible emulator benchmark: TetaNES's method](#a-reproducible-emulator-benchmark-tetaness-method)
  - [Benchmark content and units](#benchmark-content-and-units)
  - [Hosted benchmarking services](#hosted-benchmarking-services)
  - [Build profiles and code generation](#build-profiles-and-code-generation)
  - [Target CPUs, profile-guided optimisation, allocators, and size](#target-cpus-profile-guided-optimisation-allocators-and-size)
  - [Profiling builds and sampling profilers on each host](#profiling-builds-and-sampling-profilers-on-each-host)
  - [Instrumented profilers, GPU timing, and overlays](#instrumented-profilers-gpu-timing-and-overlays)
  - [Rust traps on the hot path](#rust-traps-on-the-hot-path)
  - [Legal and provenance findings](#legal-and-provenance-findings)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Instruction-count benchmarks in CI](#1-instruction-count-benchmarks-in-ci)
  - [2. Wall-clock benchmarks on dedicated hardware](#2-wall-clock-benchmarks-on-dedicated-hardware)
  - [3. A hosted benchmarking service](#3-a-hosted-benchmarking-service)
  - [4. Per-host profiling with platform tools only](#4-per-host-profiling-with-platform-tools-only)
  - [5. An in-emulator frame-time and profiling overlay](#5-an-in-emulator-frame-time-and-profiling-overlay)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should measure and improve performance, from the first core, on every host.

The answer the evidence favours is two tiers of benchmark and one set of build profiles.
A headless frame harness runs free, deterministic content through each core under an instruction counter on Linux CI
for every pull request, judged against each benchmark's own history,
and wall-clock verdicts come from interleaved runs on a quiet Arm board and on phones, by TetaNES's procedure.
A profiling profile serves each host's own profiler, instrumentation stays out of store builds,
and an in-app view shows frame time by stage.

Three points matter most to Rustalgia.
Wall time on hosted CI runners is noise: each runner is a fresh virtual machine on hardware GitHub does not name,
and Criterion's guide advises against relying on it there;
instruction counts stay stable but cannot see the real host's cache, layout, or branch effects (inference).
Arm cores behave differently from x86: TetaNES's dot loop is branch-bound on a Raspberry Pi 5 and not on x86,
so the reference machine has to be Arm from the start.
And the build levers are small and noisy for an interpreter core
(full LTO bought nothing, x86-64-v3 about 1 %, code layout alone about 3 %),
so each profile setting earns its place only through a measured A/B at two code layouts.

The note recommends the harness, the CI signal, the release profile settings, and a budget per system class;
the owner decides, and the quality targets of [`R6-02`][ph6] take the budget.

## Scope

- Question: how should Rustalgia measure and improve performance, from the first core, on every host?
- Covered: where emulators spend time, benchmark harnesses and units, noise on CI runners, benchmark content,
  hosted benchmarking services, Cargo and rustc build settings, profile-guided optimisation, allocators and size,
  profilers on Linux, macOS, Windows, iOS, and Android, GPU timing, and in-app overlays.
  Left to other items: the device and CI matrix ([`R4-11`][n411]), workspace and release engineering ([`R4-12`][n412]),
  recompilers ([`R4-08`][n408]), graphics libraries ([`R4-05`][n405]), Linux and Windows hosts
  ([`R3-07`][r307], [`R3-08`][r308]; nothing is taken from them),
  every measurement ([`R5-04`, `R5-07`, `R5-08`, `R5-10`][ph5]), and the targets themselves ([`R6-02`][ph6]).
- Builds on the approved notes by link and does not repeat them: the feature baseline [`R1-92`][r92-host],
  the core boundary [`R2-10`][r10-impl], the Rust architecture study [`R4-01`][r401-build],
  the phase 2 studies [`R2-01`][r01-cached] to [`R2-07`][r07-report], [`R2-14`][r14-trace], and [`R2-15`][r15-content],
  the platform studies [`R3-01`][r301-budget], [`R3-02`][r302-heat], [`R3-04`][r304-therm], and [`R3-05`][r305-tools],
  the PlayStation family study [`R1-18`][r118-hard], and the studies of [SameBoy][r30-well], [Dolphin][r53-tests],
  [Mesen][r61-impl], and [the Rust emulators][r67-teta].
  Each study's Scope gives its sources, tiers, and closed parts.
- Outside sources, read on 2026-12-04 by tier under [ADR 0006][adr6] and the [register][reg]:
  open-tier code and prose of TetaNES, Dolphin and FifoCI, PCSX2, MartyPC, rustboyadvance-ng, jgenesis, dust,
  and PPSSPP, pinned and described at the level of parts; maker documentation of the Rust project
  (Rust 1.100.1, stable since 2026-11-25),
  Android (pages last updated between 2025-02-10 and 2026-11-19), Apple
  (Xcode documentation as served, no version shown),
  Microsoft (Windows Performance Toolkit page dated 2017-05-05; PIX introduction modified 2021-10-12), AMD
  (uProf 6.0, 2026-11-05),
  NVIDIA, and GitHub (runner and security references as served); prose of tools and services in the tier "other",
  for which the pull request proposes register lines; and the jgenesis author's blog, walled,
  read as prose and used as a lead only.
  No reader session was used: the open-tier code read is permissively licensed or GPL-compatible,
  and the proprietary tools were read as prose only.
- Not examined, blocked, or refused (research log): rustboyadvance-ng's `core/benches/roms` and `core/src/bios`,
  and MartyPC's `install/media/roms` and its ROM definitions, which the register closes
  (a rustboyadvance-ng benchmark file names the closed image by path; only the fact of embedding is recorded);
  no line range inside an open file was skipped under the hazard rule.
  The guard refused commit look-ups for repositories not yet in the register, so Tracy, Bencher,
  the Bounds Check Cookbook, rustc-perf, samply, the Firefox Profiler, rust_tracy_client, profiling, wgpu-profiler,
  and jemalloc are cited on their default branch, and the BOLT README in LLVM's repository was not read;
  Intel's VTune page refused the request; Tracy's manual is only a release asset and was not downloaded.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass re-read each disputed source and applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a calculation from published ones.

## Findings

### What the approved notes already settle

[`R4-01`][r401-build] records Cargo's default profiles, the dev profile at optimisation level 1 in three Rust emulators,
their full-LTO single-unit profiles, TetaNES's profile-guided build,
and its rule of checking each verdict at two code layouts; it hands [`R4-12`][n412] a dev, a thin-LTO everyday,
a distribution, and an unwinding profile.
[`R2-04`][r04-speed] records TetaNES's published frame times
(1.814 ms a frame on a desktop, 3.275 ms core only on a Raspberry Pi 5)
and names this item as the place for a benchmark of rendering cost.
[`R2-15`][r15-content] decides which free programs may be stored and run, which fixes the benchmark corpus too.
[`R1-61`][r61-impl] recommends a measured speed benchmark in CI, since Mesen guards speed by a rule and no figure.
[`R2-14`][r14-trace] covers profilers of the guest program; this note covers profiling Rustalgia itself.
[`R2-07`][r07-report] records how Dolphin, Mesen, ares, and bsnes report speed.
[`R3-01`][r301-budget] divides an A19 core's clock by each system's processor clocks to give a budget per guest cycle.

### Where emulators spend time

TetaNES's per-dot video step, with almost the whole video unit inlined into it, is about 45 % of a frame on x86-64
([TetaNES benchmarks][te-bench], L128-L132; observed).
Cartridge boards vary: one with expansion audio clocked every processor cycle costs about 36 % over the simplest,
and one that rebuilt every page on each bank switch cost a game 20 % of its frame, seen only across a seven-game corpus;
"The corpus is the point." (L76-L79).
Its NTSC output filter is a roughly constant 5 % of a frame (L56-L57).
Elsewhere the studies point to dispatch and memory:
indirect branches take over half the run time of efficient interpreters in Ertl
and Gregg's simulations ([`R2-01`][r01-interp]);
Dolphin puts a fast memory access at as few
as 2 host instructions against up to 1000 on the slow path ([`R2-02`][r02-fast]);
Ymir's sound subsystem takes 25 to 30 % of its emulator thread
([`R2-06`][r06-chips], from [`R1-23`][r123-ymir]);
and shader compilation, not code speed, is the 3D stall ([`R2-05`][r05-stutter]).
No published share of frame time was found for texture conversion or for any emulator's event queue
(the gatherers searched [`R2-03`][r03-catch], [`R2-05`][r05-stutter], and the emulator studies).

The speed-ups the studies record come mostly from doing work only when something observes it: SameBoy's catch-up timing
("up to 100 %"),
its whole-line fast path (up to 34 %), and lazy sound
(up to 17 %) ([`R1-30`][r30-well]); Dolphin's cached interpreter at 3 to 4 times its plain one ([`R2-01`][r01-cached]).
PPSSPP removed its pixel and sampler JITs on 2026-10-10 because the portable paths draw four pixels at a time,
the JITs had become slower on x86, and they were "a second implementation of every GE rule, and ARM never had them"
([PPSSPP commit][pp-jit]).
Speed changes break timing too: a jgenesis video DMA optimisation caused a Z80 timing bug and audio-video desync,
fixed in 0.10.0 ([jgenesis changelog][jg-log], L460).

### Arm cores and the budget per guest cycle

On x86, TetaNES's dot loop is not branch-bound;
on the Pi 5's Cortex-A76 the same loop "is branch-bound there even though it is not on x86",
with a 2.06 % branch-miss rate worth roughly 15 % of cycles,
and run-to-run variation of 0.02 to 0.34 % against wider spreads on x86 ([TetaNES benchmarks][te-bench], L226-L231).
So x86 results do not predict Arm results for this design (inference).
Its hot video state fills one 64-byte cache line,
and growing one field by four bytes turned a 2.1 % gain into a 1.0 % loss;
a hot function that outgrew the x86 micro-op cache cost 3 % with an identical instruction stream
(L133-L136, L151-L155; observed).

A calibration from that measured Rust core (calculated): 3.275 ms at 2.4 GHz is about 7.86 million host cycles a frame;
over about 29,780 NES processor cycles a frame
([`R2-06`][r06-point], calculated there)
that is about 264 host cycles per guest cycle, and about 419 for the slowest game (5.20 ms, L217-L224).
On the same core a PS1 at 33.9 MHz leaves about 71 host cycles per guest cycle, against about 126 on an A19
([`R3-01`][r301-budget]), and the PlayStation Classic's 1.5 GHz Cortex-A35 about 44 ([`R1-18`][r118-hard]; tertiary
there, its clock from a video review; 44 calculated).
A design that spends per guest cycle what TetaNES spends cannot fit a PS1-class processor on these cores,
so PS1-class and later cores need instruction stepping with catch-up rather than per-cycle stepping of every part
(inference; an NES cycle and a PS1 cycle do different work, so this is an order of magnitude, not a prediction).
The core-only figure is about 20 % of a 60 Hz frame, so about five core frames fit in one display frame,
room for run-ahead of up to four frames before the cost of saving and loading state (calculated; [`R2-07`][r07-ahead]).

Phones throttle under sustained load: Google advises testing sessions of 15 minutes or more on low, mid,
and high devices, and Android offers a fixed performance mode that pins clocks for benchmarks
([`R3-04`][r304-therm]; Android pages read there on 2026-12-04, last updated 2026-12-01 and 2026-05-27);
iOS reports four thermal states ([`R3-02`][r302-heat]).
No measurement of any Rust emulator on a low-end Android core was found
(searched TetaNES's benchmark README and the [Rust emulators study][r67-teta]).

### Benchmark harnesses in Rust

Cargo's built-in benchmark attribute is nightly-only;
a benchmark target can switch the libtest harness off and supply its own entry point, and runs in the bench profile
([`cargo bench`][cargo-bench]).
[Criterion][criterion] 0.8.2 (2026-02-04) is statistics-driven, runs on stable Rust,
and supports the last three stable releases. [divan][divan] 0.1.21 has had no release since 2025-04-10,
about 20 months (calculated). [gungraun][gungraun] 0.20.1 (2026-11-28), the continuation of [iai-callgrind][iai-cg],
runs each benchmark once under Valgrind's tools or Linux perf and reports instruction counts and estimated cycles,
which it says stay consistent "even in virtualized CI environments";
it also says the cycle estimate "merely correlates to wall-clock times but is not a replacement for wall-clock times".
Valgrind 3.28.0 supports Linux on AMD64
(up to AVX2)
and ARM64, and Android, but Darwin only on x86 up to macOS 13.0, and not Windows ([Valgrind platforms][valgrind]).
So instruction counts are available on Linux x86-64 and AArch64 runners only,
and an AVX-512 path chosen at run time would not run under it (inference).

The [Rust Performance Book][pb-bench] warns that wall time can vary with tiny layout changes,
offers cycles or instruction counts as an alternative,
and adds "Mediocre benchmarking is far better than no benchmarking."
(secondary: one rustc developer's book, which the rustc-dev-guide links).
Asked whether to run Criterion in CI, its guide answers "You probably shouldn't
(or, if you do, don't rely on the results)",
blames the noise of virtualised runners, and points to instruction counting,
comparing a run of the base branch with a run of the pull request ([Criterion FAQ][crit-faq]).
The Rust compiler compares two commits on its own hosted benchmarking infrastructure ([rustc-dev-guide][devguide-perf]),
and calls a change significant when it is an outlier against historical data,
above the third quartile plus 1.5 times the interquartile range
([rustc-perf comparison analysis][rustc-perf], "What makes a test result significant?"; observed).
Neither page names the metric it compares.

### Noise on hosted and self-hosted runners

GitHub's standard runners for public repositories are each a new virtual machine with 4 CPUs on Linux and Windows,
x64 and arm64, and 3 M1 CPUs on macOS; the table names no processor model,
and "Eligible Linux runners use a multi-cloud compute pool" ([GitHub-hosted runners][gh-runners], as served 2026-12-04).
Self-hosted runners give fixed hardware,
but GitHub says they "should almost never be used for public repositories on GitHub",
since any pull request can run code on them ([secure use][gh-secure]).
The Mac that runs Dolphin's FifoCI was compromised by a cryptominer in August 2026 ([`R1-53`][r53-tests]).
No neutral measurement of benchmark variance on hosted runners was found
(searched the sources above and gungraun's README);
the only figures are vendors' ([Hosted benchmarking services](#hosted-benchmarking-services)).

### A reproducible emulator benchmark: TetaNES's method

TetaNES (open tier) documents the most complete method found ([TetaNES benchmarks][te-bench]; observed unless quoted).
One custom harness, with the libtest harness off and no benchmark crate
([manifest][te-core-cargo], L21-L23, L55-L58),
times whole frames over a corpus and reports per-game mean, deviation, coefficient of variation (cv),
minimum and maximum, with geometric and arithmetic means across games (L1-L8).
Defaults: 600 frames an iteration, 10 iterations, 120 untimed warm-up frames (L44-L46).
Each iteration builds a fresh console, because a reset left cartridge state behind
(21.9 % cv against 0.17 %);
memory starts at a fixed pattern; no input is given, so attract screens are measured,
which under-reports busy play (L62-L74).
A core-only mode drops the output filter so that its constant cost does not dilute deltas (L56-L61),
and a short mode doubles as a smoke sweep over a large library (L52-L54).
It is not run in CI ([ci.yml][te-ci], searched for "bench" and "perf"; no hits).

Its noise rules: under about 1 % cv is clean and over about 2 % is re-run;
"A low cv within a run does not make two runs comparable" (L90),
and a single before-and-after pair once produced "a confident, entirely fictional 2.5% regression".
So both binaries are built first, run interleaved A, B, A, B, the first round discarded,
nothing else running (L81-L107).
Code layout alone moves results by about 3 % either way,
so a verdict is confirmed with a second build aligned differently, and believed only if both agree;
one candidate measured plus and minus 1.5 % (L109-L124).
Changing compiler flags changes the output path, so a script can silently compare the old build with itself (L168-L183).
Published numbers are "for orientation", not a baseline (L185-L190),
and comparing defaults with MesenCE misreads by about 25 %, because MesenCE filters on another thread (L206-L209).

### Benchmark content and units

rustboyadvance-ng's [Criterion benchmark][rb-bench] builds a console from a replacement BIOS image
and a demo ROM compiled into the benchmark binary, runs 60 untimed frames, and times 60
(L1-L51; observed); a comment there questions keeping the BIOS file in the repository (L9).
TetaNES's representative table rests on commercial games held locally (L193-L202).
MartyPC's [processor micro-benchmarks][ma-bench] drive the processor
and bus with memory filled from a fixed random seed, with no ROM (L37-L249; observed).
Three units appear: milliseconds a frame (TetaNES), wall time of a fixed frame count (rustboyadvance-ng),
and emulated cycles per host second with halted cycles excluded, from MartyPC's [headless runner][ma-headless]
(L77-L152; observed).
Frame time maps onto the 16.6 ms budget; a cycle rate compares systems and frames of unequal work (inference).
Whether MartyPC's headless run needs a BIOS image was not checked.

### Hosted benchmarking services

[Bencher][bencher] stores results per branch and machine, raises alerts at thresholds, comments on pull requests,
reads Criterion, libtest, and gungraun output, and has a self-hosted edition;
its code is Apache-2.0 or MIT except directories named "plus".
Its README claims over 30 % variance on typical CI runners against under 2 % on its bare-metal runners, with no method
(vendor claim).
Its Free plan is "Free forever for open source", with bare-metal runners at one job at a time and a 5-minute limit,
and results exportable ([Bencher pricing][bencher-price], as served).
[CodSpeed][codspeed-cpu] estimates cycles from executed instructions and cache misses, and offers bare-metal runners;
its open-source programme is by application ([CodSpeed pricing][codspeed-price], as served).
Both keep the history outside the repository under terms that can change; export was not found on CodSpeed's page.
None of the studied emulators uses either (searched TetaNES's and rustboyadvance-ng's workflows and three notes).

### Build profiles and code generation

Cargo's optimisation levels run 0 to 3 plus two size levels, and its book warns of "surprising results,
such as level 3 being slower than 2, or the 's' and 'z' levels not being necessarily smaller"
([Cargo profiles][cargo-prof]).
More code-generation units compile faster and can run slower ([rustc codegen options][rustc-cg]).
Cargo's default "thin local" LTO works within one crate; thin LTO,
which Cargo says achieves gains similar to fat LTO in much less time, works across crates;
fat LTO covers the whole graph ([Cargo profiles][cargo-prof]).
Debug info has levels from none to full, with line tables only
(file and line, no variables)
between; since Rust 1.77, a profile without debug info strips the standard library's
([Rust 1.77.0][blog-177]);
split debug info is packed by default on Windows MSVC and macOS in rustc
([rustc codegen options][rustc-cg]),
but Cargo's own default on macOS is unpacked, and Cargo warns that the two differ ([Cargo profiles][cargo-prof]).
Overflow checks are on in dev and off in release
([Cargo profiles][cargo-prof]),
and integer operators panic on overflow when compiled in debug mode
([Reference, overflow][ref-overflow]),
so wrapping guest arithmetic is written with explicit wrapping operations ([`R4-01`][r401-build]).
Abort on panic may shrink and speed a binary slightly
([Performance Book, build configuration][pb-build]; secondary),
but the test harness needs unwinding ([Cargo profiles][cargo-prof]).

| Project | Dev | Distribution build | Profiling profile |
|---|---|---|---|
| jgenesis | level 1 profile | fat LTO, one unit, abort, strip; Windows at x86-64-v2 | release plus full debug |
| TetaNES | level 1, dependencies at 3 | fat LTO, one unit, abort, strip; profile-guided | release, debug, unstripped |
| dust | default | "ci" profile on nightly: fat LTO, one unit, no debug | release carries debug |
| rustboyadvance-ng | level 2, debug | default release, Android included | release-dev with debug |
| MartyPC | dependencies at 3 | fat LTO, strip; Windows static runtime | none found |

Sources for the table, pinned and observed: [jgenesis manifest][jg-cargo], L135-L172, and [CI][jg-ci], L145, L189-L190;
[TetaNES manifest][te-cargo], L71-L106, its [task file][te-make], L67-L103, and [release workflow][te-cd], L47, L60,
L73, which installs cargo-pgo for the desktop jobs; [dust manifest][du-cargo], L14-L22, and [release workflow][du-ci],
L41-L44, L76; [rustboyadvance-ng manifest][rb-cargo], L18-L33, and [CI][rb-ci], L80-L81, L106-L107;
[MartyPC manifest][ma-cargo], L161-L171, and [Windows workflow][ma-win], L55-L57.
Four of five raise dev optimisation in some form, four of five ship a fat-LTO build,
none sets overflow checks or a target CPU for phones, and only TetaNES ships profile-guided builds
(inference from the table).
TetaNES measured full LTO at no gain for its single-crate core
(3.007 against 3.014 ms),
and x86-64-v3 at about 1 %, which it does not ship ([TetaNES benchmarks][te-bench], L175-L179).
TetaNES sets an unstable parallel front-end flag for every build in its [Cargo config][te-cfg], which needs nightly
(inference from its form).

### Target CPUs, profile-guided optimisation, allocators, and size

The default target CPUs in the compiler's target files are the original x86-64 level on Linux, Apple M1 on macOS,
the A7 feature set on iOS, and Armv8.0 with Neon and out-of-line atomics on Android
([x86-64 Linux][tgt-x86], line 8; [macOS][tgt-mac], line 21; [iOS][tgt-ios], line 20; [Android][tgt-android],
lines 24-28; observed).
Raising features by flag "is unsafe and might result in undefined runtime behavior"
([rustc codegen options][rustc-cg]),
while [std::arch][std-arch] detects features at run time so that one binary carries a fast path.
A store binary runs on every device served its ABI, so phone builds stay at the baseline and probe
([`R3-04`][r304-abi]; inference);
on iOS a binary's deployment target raises its minimum system version ([`R3-01`][r301-rust]),
and iOS 27.2 runs on the iPhone 11 and later ([`R3-02`][r302-dev]).

Profile-guided optimisation takes four steps: an instrumented build, a training run,
a merge of the raw profiles with llvm-profdata, and a rebuild ([rustc PGO][rustc-pgo]).
The Performance Book says it can improve speed by 10 % or more
([build configuration][pb-build]; secondary).
[cargo-pgo][cargo-pgo] wraps the steps and adds BOLT,
saying "Support for BOLT is currently in an experimental stage." and that BOLT needs unstripped binaries
(L10-L11, L168-L171, L209).
TetaNES trains on several boards and test ROMs, since a narrow set biases branch layout, and publishes no gain
([TetaNES benchmarks][te-bench], L168-L174, L233-L236).
No source read describes profile-guided builds of a Rust library on Android or iOS.

The Performance Book says another allocator can give large gains that vary by platform
([build configuration][pb-build]; secondary).
[mimalloc][mimalloc] 0.1.52 is MIT and needs a C compiler;
[tikv-jemallocator][jemallocator] 0.7.0 lists only Linux and macOS targets,
and its sys crate builds a vendored jemalloc by default
([tikv-jemalloc-sys][jemalloc-sys], README),
whose [licence][jemalloc-lic] requires binary redistributions to reproduce its notice.
A core that does not allocate per frame gains little (inference).
For size, Play caps the compressed download of the APKs a device installs at 4 GB
([App Bundles][app-bundle], last updated 2026-11-16)
and Apple caps code sections at 500 MB ([`R3-02`][r302-dev]); no Rust emulator publishes a mobile binary size
(searched the five Rust emulators' CI and READMEs).
Cargo can set optimisation per package
([Cargo profiles][cargo-prof]), so a core at level 3 and UI crates at a size level can share one build (inference).

### Profiling builds and sampling profilers on each host

The Performance Book lists profilers used on Rust programs and advises line-table debug info in the profiled build,
forced frame pointers, and v0 symbol mangling where a profiler struggles
([Performance Book, profiling][pb-prof]; secondary).
[samply][samply] asks for a separate profiling profile with debug info, and TetaNES has one
([TetaNES manifest][te-cargo], L102-L106).
Linux perf data opens in the Firefox Profiler, but the guide warns that perf sometimes fails to walk the stack,
which leaves wrongly rooted subtrees at the top level ([Firefox Profiler perf guide][ffx-perf]).

| Host | Sampling CPU profiler | Notes |
|---|---|---|
| Linux | perf; samply; uProf on AMD | samply needs perf-event access; on-CPU samples only |
| macOS | samply; Instruments | samply also records off-CPU time; cannot profile system binaries |
| Windows | samply; WPR and WPA; Superluminal; uProf | Superluminal is commercial, 14-day trial |
| iOS | Instruments on a device | Game Performance template ties CPU, GPU, thermal state, and display |
| Android | simpleperf, or Android Studio over it; Perfetto | release build marked profileable |

Sources for the table: [samply][samply], "Description" and "Known issues"; [Windows Performance Toolkit][wpt]
(Windows 8 or later);
[Superluminal][superluminal] (no version shown); [AMD uProf][uprof]
(x86 only; 6.0);
[Apple, improving performance][apple-perf] and [Apple, Metal performance][apple-metal]
(as served, no version shown);
[simpleperf][simpleperf] (last updated 2026-03-06); [profileable][profileable] (2025-02-10).
Apple says: "You get higher-fidelity measurements by profiling on a device instead of the simulator."
On Android, the profileable element (API level 29; its enabled attribute from 30) lets shell tools profile a release
build; without it only debuggable builds can be profiled, and "Debuggable apps incur significant and varied performance
degradation and aren't useful for measuring timing accurately." ([profileable][profileable]).
Android's native tracing page advises, for security,
loading the trace functions by dynamic lookup only in the debug version of an app
([native tracing][ndk-trace], last updated 2026-11-19; paraphrased).

Generated code needs a hook: Dolphin writes perf's per-process map of each compiled block when configured,
and registers blocks with VTune in builds made for it
([JitRegister.cpp][do-jit], L32-L86; [CMakeLists.txt][do-cmake], L162-L163, L432-L438; observed);
PCSX2 has a build option to register its GS JIT with VTune ([BuildParameters.cmake][p2-build], line 13; observed).

### Instrumented profilers, GPU timing, and overlays

[Tracy][tracy] is a frame and sampling profiler with CPU, GPU, memory,
and lock views, BSD-3-Clause ([licence][tracy-lic]); Rust reaches it through [rust_tracy_client][rtc],
whose sys crate must match the viewer's protocol version; that crate, 0.31.0,
is licensed MIT or Apache-2.0 and BSD-3-Clause
([tracy-client-sys][rtc-sys], crates.io metadata), so it carries Tracy's own client code (inference from the licence).
The README warns that "Depending on the configuration Tracy may broadcast discovery packets to the local network
and expose the data it collects in the background to that same network", and advises enabling it only conditionally.
The [profiling crate][profiling] is a facade over Tracy, puffin, and others: "By default, they're all off,
resulting in no dependencies or runtime code."
TetaNES depends on it with every backend off
([frontend manifest][te-front-cargo], L29-L31, L59; observed).
[wgpu-profiler][wgpu-prof] times nested GPU scopes from timestamp queries, buffers results so the device does not stall,
and needs the device's timestamp feature.
No single GPU tool covers every host: [RenderDoc][rd-intro] covers Vulkan, Direct3D, and OpenGL on Windows, Linux,
and Android but not Metal, warns that with it enabled "timings will change", and opens network ports ([FAQ][rd-faq]);
Xcode's tools cover Metal; [PIX][pix] covers Direct3D 12; [Nsight Graphics][nsight] covers NVIDIA GPUs;
AGI covers Android ([`R3-05`][r305-tools]).

In-app views: MartyPC's performance window shows emulated and host frame rates, emulation, software render, GUI,
and total frame time, skipped frames, and instructions per second
([performance_viewer.rs][ma-perf]; observed from its labels).
Dolphin reports speed and the maximum speed its working time allows; Mesen shows frame rate, last frame time,
and largest gap ([`R2-07`][r07-report]; Mesen's observed there).
No studied project was found to ship an instrumented profiler such as Tracy in a release build
(inference from searches of the file listings of TetaNES, jgenesis, rustboyadvance-ng, dust, MartyPC, MesenCE,
and ares for profiler names; file names only, not contents).

### Rust traps on the hot path

Trait-object calls on the bus block inlining; the studied Rust emulators, where the evidence shows it
(not for gopher64),
keep them at host edges and off the processor-to-memory path
([`R2-02`][r02-disp]; [`R4-01`][r401-disp], secondary there).
Bounds checks matter in hot loops "though less often than you might expect", with safe remedies before unchecked access
([Performance Book, bounds checks][pb-bounds], L3-L13; secondary),
and TetaNES measured its two hot checks at about 0.5 % at most
([TetaNES benchmarks][te-bench], L161-L164); the [Bounds Check Cookbook][bcc] collects safe recipes.
Inlining is not transitive and its effects must be measured ([Performance Book, inlining][pb-inline]; secondary).
Float loops do not auto-vectorise without opting in to reordering;
the algebraic float operations that allow it are stable since 1.98.0 ([f32][std-f32]),
and the jgenesis author found them effective
([blog][jsg-blog], 2026-09-09; lead);
a jgenesis bug in audio resampling did arithmetic on subnormal floats,
which the changelog says "can be up to 100 times slower than normal floating-point arithmetic on some CPUs"
([jgenesis changelog][jg-log], L555).
A cold-path hint is stable since 1.95.0 ([cold_path][std-cold]); explicit tail calls, a route to threaded dispatch,
are still unstable ([Unstable Book][tail-calls]).

### Legal and provenance findings

- Copying rustboyadvance-ng's benchmark would put a replacement BIOS image in Rustalgia's tree,
  which [ADR 0006][adr6] closes; and a corpus of commercial games, as TetaNES uses, cannot be held (finding).
- A build with Tracy's client must ship its BSD notice,
  and depending on its configuration the client may broadcast on the local network and expose what it collects;
  in a store build that is a data-exposure risk
  (inference from [rust_tracy_client][rtc], [tracy-client-sys][rtc-sys], and [Tracy's licence][tracy-lic]).
- mimalloc's MIT notice and jemalloc's BSD notice ship in app bundles if either is adopted
  (inference from [mimalloc][mimalloc] and [jemalloc's licence][jemalloc-lic]).
- Superluminal, Nsight, PIX, and uProf are developer tools under their makers' terms, never linked
  or shipped (inference).
- A self-hosted runner on a public repository runs untrusted pull requests ([secure use][gh-secure]).

## Options and trade-offs

The options are not exclusive; the recommendation combines them.

### 1. Instruction-count benchmarks in CI

- **What:** the frame harness runs under gungraun on Linux x86-64 and AArch64 runners on every pull request,
  base and head in the same job, with the change judged against each benchmark's history.
- **Costs:** blind to the real host's cache fit, code layout, and branch misses, which decide TetaNES's results;
  its cycle estimate models a simulated cache only; no Windows or Apple-silicon coverage;
  Valgrind's slowdown limits the frames run (inference).
- **Gains:** stable on virtual machines, so it can run on every change on free runners;
  the method Criterion's guide recommends, judged against each benchmark's history as the Rust compiler judges changes.
- **Used by:** no studied emulator; the Rust compiler uses the history fence, on its own hosted infrastructure.

### 2. Wall-clock benchmarks on dedicated hardware

- **What:** the same harness timed on a quiet Arm board and on phones, by TetaNES's procedure: interleaved builds,
  first round discarded, a cv limit, and a second code layout for verdicts.
- **Costs:** hardware to buy and keep quiet; manual or trusted-trigger runs only,
  since self-hosted runners on public pull requests are unsafe; results comparable only within a session.
- **Gains:** sees what decides real speed, including Arm branch behaviour; the Pi 5 gives cv of 0.02 to 0.34 %.
- **Used by:** TetaNES, by hand.

### 3. A hosted benchmarking service

- **What:** Bencher's bare-metal runners or CodSpeed's simulation, with history and pull-request comments.
- **Costs:** history outside the repository, under terms that can change;
  Bencher's free runners allow one job of 5 minutes; the vendors' variance claims state no method.
- **Gains:** fixed hardware without a self-hosted runner; Bencher is open source and self-hostable.
- **Used by:** no studied emulator.

### 4. Per-host profiling with platform tools only

- **What:** a profiling build (line tables, frame pointers, not stripped) and each host's own tools: perf or samply,
  Instruments, WPR and WPA, simpleperf and Perfetto, and the GPU vendors' tools;
  nothing in the app but an optional perf-map writer for generated code.
- **Costs:** a different tool on every host; Android needs the profileable flag; no portable GPU timing;
  generated code needs an in-app hook, and VTune registration links Intel's libraries, so only in unshipped builds.
- **Gains:** no profiler code, licence, or network exposure in shipped builds; full-system views such as thermal state.
- **Used by:** TetaNES's profiling profile; Dolphin's perf map and its VTune build option, and PCSX2's VTune option.

### 5. An in-emulator frame-time and profiling overlay

- **What:** an overlay of frame time split by stage, speed and headroom, and GPU scopes from timestamp queries,
  with instrumented scopes through a facade whose backends (Tracy, puffin) only a profiling feature enables.
- **Costs:** code to maintain in every frontend; instrumentation backends add BSD code and network listeners when on.
- **Gains:** a user's report can name the slow stage without a profiler; the CPU frame-time split works on every host,
  including phones; GPU scopes depend on timestamp support (see [Open questions](#open-questions)).
- **Used by:** MartyPC (a performance window with time per stage); Dolphin and Mesen
  (speed and frame-time readouts); TetaNES (facade with backends off).

### Recommendation

The evidence favours options 1, 2, 4, and 5 together, with option 3 left until history outgrows the repository:
instruction counts are the only signal stable on free runners, only dedicated Arm hardware sees what decides real speed,
and neither platform tools nor an in-app view puts profiler code in a store build.
The bullets give the detail; the owner decides.

- **Harness:** one headless frame harness in the workspace, with the libtest harness off,
  that drives cores through [`R2-10`][r10-impl]'s run-until-time call by TetaNES's controls
  (fresh machine per iteration, fixed memory pattern, warm-up, output stage separable),
  plus replayed input where a program needs it, over [`R2-15`][r15-content]'s storable content, test ROMs,
  and seeded synthetic workloads, never firmware or games;
  it reports milliseconds a frame and emulated cycles per host second.
  Criterion serves function-level comparisons such as [`R5-04`][ph5]'s bus designs.
- **CI signal:** gungraun instruction counts on Linux x86-64 and AArch64 runners for every pull request,
  reported in the job summary and flagged beyond each benchmark's historical fence;
  a merge gate only once history exists (inference).
  Wall-clock verdicts come from dedicated hardware, never from hosted runners.
- **Release profile settings:** optimisation level 3; thin LTO with the default units,
  and fat LTO with one unit only where a two-layout A/B shows a gain; unwinding kept,
  since [`R2-10`][r10-impl] catches panics at every C export; overflow checks off in release and on in dev and tests;
  line-table debug info split out so crash reports symbolise; the default target CPU on every host,
  with run-time detection for vector paths; the system allocator;
  per-package size levels on phones once [`R5-08`][ph5] measures them.
  A profiling profile adds line tables, no stripping, and frame pointers; profile-guided builds come later,
  desktop first, trained on open content.
- **Budget per system class**, on a Cortex-A76-class board at 2.4 GHz, core only, sustained over 15 minutes
  (inference from the calibration above; [`R6-02`][ph6] sets the targets):
  8- and 16-bit systems at most a quarter of a 60 Hz frame
  (about 4.2 ms)
  for the slowest game of the corpus, which TetaNES meets on its geometric mean (3.275 ms) but not for its slowest game
  (5.20 ms),
  leaving room for run-ahead and output; 32- and 64-bit systems at most half a frame
  (about 8.3 ms);
  sixth-generation and later systems full speed with a fifth of the frame spare on a current flagship phone,
  set once [`R5-07`][ph5] measures an interpreter there.

## Implications for Rustalgia

- **[`R4-11`][n411]** takes the CI signal: instruction-count jobs on Linux x86-64 and arm64 hosted runners,
  no self-hosted runner on pull requests, and a quiet Arm board plus low, mid,
  and high phones for wall-clock and 15-minute sustained runs ([Noise](#noise-on-hosted-and-self-hosted-runners)).
- **[`R4-12`][n412]** takes the release and profiling profiles of the [Recommendation](#recommendation),
  extending [`R4-01`][r401-impl]'s set, and the check that a flag change also changes the benchmarked binary.
- **[`R6-02`][ph6]** takes the budget per system class, the frame-time unit beside cycles per host second,
  and the rule that published numbers name machine, commit, and date and are never a baseline.
- **[`R5-04`][ph5]** is the harness's first user:
  its three bus designs measured by instruction count and by interleaved wall-clock runs at two code layouts,
  on x86 and on the Arm board, with bounds checks measured, not assumed.
- **[`R5-10`][ph5]** records build wall time for the distribution profile with fat and thin LTO,
  so that the cost of each setting sits beside its measured gain.
- **[`R4-08`][n408]** gives any recompiler a perf map writer from its first day, behind a setting, as Dolphin does;
  **[`R4-05`][n405]** checks timestamp-query support on the chosen graphics stack for the overlay's GPU scopes.

## Open questions

- Does fat LTO gain anything for a multi-crate workspace?
  [`R5-04`][ph5] measures the gain, [`R5-10`][ph5] the cost.
- How branch-bound is an interpreter's dispatch on phone cores?
  Only a run answers it: [`R5-07`][ph5].
- Do Tracy's client and wgpu's timestamp queries work on iOS and Android?
  A device spike, [`R5-01`][ph5], tries both.

## Sources

Every outside source was read on 2026-12-04, except those the fix pass added, read on 2026-12-05:
the TetaNES task file and release workflow, the dust and MartyPC workflows, tracy-client-sys, tikv-jemalloc-sys,
and jemalloc's licence.
A commit in an address fixes its version, and a page with no version was read as served that day.
The approved notes were read at commit `fe34814` of `main`.

- Notes of this repository: [`R1-18`][r118-hard], [`R1-23`][r123-ymir], [`R1-92`][r92-host], [`R2-01`][r01-cached],
  [`R2-02`][r02-disp], [`R2-03`][r03-catch], [`R2-04`][r04-speed], [`R2-05`][r05-stutter], [`R2-06`][r06-point],
  [`R2-07`][r07-report], [`R2-10`][r10-impl], [`R2-14`][r14-trace], [`R2-15`][r15-content], [`R3-01`][r301-budget],
  [`R3-02`][r302-heat], [`R3-04`][r304-therm], [`R3-05`][r305-tools], [`R4-01`][r401-build],
  and the studies of [SameBoy][r30-well], [Dolphin][r53-tests], [Mesen][r61-impl], and [the Rust emulators][r67-teta].
- Open-tier files, pinned: TetaNES [benchmark README][te-bench], [root manifest][te-cargo],
  [core manifest][te-core-cargo], [frontend manifest][te-front-cargo], [CI][te-ci], [Cargo config][te-cfg],
  [task file][te-make], and [release workflow][te-cd]; Dolphin [JitRegister.cpp][do-jit] and [CMakeLists.txt][do-cmake];
  PCSX2 [BuildParameters.cmake][p2-build]; MartyPC [performance_viewer.rs][ma-perf], [cpu_bench.rs][ma-bench],
  [run_benchmark.rs][ma-headless], [manifest][ma-cargo], and [Windows workflow][ma-win];
  rustboyadvance-ng [performance.rs][rb-bench], [manifest][rb-cargo], and [CI][rb-ci]; jgenesis [changelog][jg-log],
  [manifest][jg-cargo], and [CI][jg-ci]; dust [manifest][du-cargo] and [workflow][du-ci]; the [PPSSPP commit][pp-jit].
- Rust project documentation (1.100.1): [Cargo profiles][cargo-prof], [`cargo bench`][cargo-bench],
  [codegen options][rustc-cg], [PGO][rustc-pgo], [Reference, overflow][ref-overflow], [std::arch][std-arch],
  [f32][std-f32], [cold_path][std-cold], [Unstable Book, tail calls][tail-calls], [Rust 1.77.0][blog-177],
  [rustc-dev-guide, performance testing][devguide-perf], the target files for [x86-64 Linux][tgt-x86], [macOS][tgt-mac],
  [iOS][tgt-ios], and [Android][tgt-android] at commit `9141d6f`, and [rustc-perf comparison analysis][rustc-perf]
  (default branch).
- The Rust Performance Book at commit `bc7cb0d`: [profiling][pb-prof], [benchmarking][pb-bench],
  [build configuration][pb-build], [bounds checks][pb-bounds], [inlining][pb-inline].
- Platform makers: [Apple, improving performance][apple-perf], [Apple, Metal performance][apple-metal];
  Android [simpleperf][simpleperf], [profileable][profileable], [native tracing][ndk-trace], [App Bundles][app-bundle];
  Microsoft [Windows Performance Toolkit][wpt], [PIX][pix]; [AMD uProf][uprof]; [NVIDIA Nsight Graphics][nsight];
  GitHub [hosted runners][gh-runners] and [secure use][gh-secure].
- Tools and services, proposed for the register as other: [Criterion][criterion] 0.8.2, [Criterion FAQ][crit-faq],
  [divan][divan] 0.1.21, [gungraun][gungraun] 0.20.1, [iai-callgrind][iai-cg] 0.16.2, [Valgrind platforms][valgrind]
  (3.28.0), [samply][samply], [Firefox Profiler perf guide][ffx-perf], [Tracy][tracy] and [its licence][tracy-lic],
  [rust_tracy_client][rtc], [profiling][profiling], [wgpu-profiler][wgpu-prof], [Superluminal][superluminal],
  [Bencher][bencher], [Bencher pricing][bencher-price], [CodSpeed simulation][codspeed-cpu],
  [CodSpeed pricing][codspeed-price], [Bounds Check Cookbook][bcc], [mimalloc][mimalloc] 0.1.52,
  [tikv-jemallocator][jemallocator] 0.7.0, [tikv-jemalloc-sys][jemalloc-sys], [tracy-client-sys][rtc-sys] 0.31.0, and
  [jemalloc's licence][jemalloc-lic], each on its default branch or registry page; [cargo-pgo][cargo-pgo] (registered);
  [RenderDoc introduction][rd-intro] and [FAQ][rd-faq] (v1.47, registered).
- Walled prose, a lead: the jgenesis author's [blog post][jsg-blog] (2026-09-09).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r118-hard]: ../systems/sony/R1-18-playstation-1-family.md#how-hard-the-family-is-to-emulate
[r123-ymir]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-ymir
[r92-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r01-interp]: ../techniques/R2-01-cpu-execution.md#interpreter-design-decode-tables-and-dispatch
[r01-cached]: ../techniques/R2-01-cpu-execution.md#cached-and-ir-interpreters
[r02-fast]: ../techniques/R2-02-memory.md#fast-memory-through-host-virtual-memory
[r02-disp]: ../techniques/R2-02-memory.md#dispatch-cost-in-rust
[r03-catch]: ../techniques/R2-03-timing-and-scheduling.md#catch-up-from-a-leading-processor-and-lockstep
[r04-speed]: ../techniques/R2-04-video-2d.md#speed-of-software-rendering-in-rust
[r05-stutter]: ../techniques/R2-05-video-3d.md#why-shader-compilation-stutters
[r06-point]: ../techniques/R2-06-audio.md#point-sampling-and-filtering-every-native-cycle
[r06-chips]: ../techniques/R2-06-audio.md#native-rate-chip-models-and-how-exact-they-are
[r07-report]: ../techniques/R2-07-sync-and-latency.md#timers-stalls-and-reporting
[r07-ahead]: ../techniques/R2-07-sync-and-latency.md#run-ahead-as-a-latency-layer
[r10-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r14-trace]: ../techniques/R2-14-debugging-and-tools.md#trace-logs-event-views-code-data-logs-and-profilers
[r15-content]: ../techniques/R2-15-verifying-accuracy.md#test-content-that-may-be-stored-and-run
[r301-budget]: ../hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r301-rust]: ../hosts/R3-01-ios-execution.md#rust-on-ios-targets-and-packaging
[r302-dev]: ../hosts/R3-02-ios-platform.md#devices-the-rust-toolchain-and-packaging
[r302-heat]: ../hosts/R3-02-ios-platform.md#presentation-memory-and-heat
[r304-abi]: ../hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-therm]: ../hosts/R3-04-android-platform.md#thermals-and-performance-hints
[r305-tools]: ../hosts/R3-05-android-graphics.md#what-conformance-and-testing-tools-cover
[r307]: ../hosts/R3-07-linux-platform.md
[r308]: ../hosts/R3-08-windows-platform.md
[r401-build]: R4-01-rust-core-architecture.md#build-profiles-generated-tables-and-compile-cost
[r401-disp]: R4-01-rust-core-architecture.md#static-and-dynamic-dispatch
[r401-impl]: R4-01-rust-core-architecture.md#implications-for-rustalgia
[r30-well]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[r53-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[r61-impl]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[r67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[te-bench]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/benches/README.md
[te-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.toml
[te-core-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/Cargo.toml
[te-front-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/Cargo.toml
[te-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[te-cfg]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.cargo/config.toml
[te-make]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Makefile.toml
[te-cd]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/cd.yml
[do-jit]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/JitRegister.cpp
[do-cmake]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/CMakeLists.txt
[p2-build]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/cmake/BuildParameters.cmake
[ma-perf]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_egui/src/windows/performance_viewer.rs
[ma-bench]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/benches/cpu_bench.rs
[ma-headless]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/bin/martypc_headless/src/run_benchmark.rs
[ma-cargo]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/Cargo.toml
[ma-win]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/.github/workflows/windows.yml
[rb-bench]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/benches/performance.rs
[rb-cargo]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/Cargo.toml
[rb-ci]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/.github/workflows/build.yml
[jg-log]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/CHANGELOG.md
[jg-cargo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[jg-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[du-cargo]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/Cargo.toml
[du-ci]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/.github/workflows/build-release.yml
[pp-jit]: https://github.com/hrydgard/ppsspp/commit/a89fdb2c9a2114ca3a15b62358f21c389d318643
[cargo-prof]: https://doc.rust-lang.org/cargo/reference/profiles.html
[cargo-bench]: https://doc.rust-lang.org/cargo/commands/cargo-bench.html
[rustc-cg]: https://doc.rust-lang.org/rustc/codegen-options/index.html
[rustc-pgo]: https://doc.rust-lang.org/rustc/profile-guided-optimization.html
[ref-overflow]: https://doc.rust-lang.org/reference/expressions/operator-expr.html
[std-arch]: https://doc.rust-lang.org/std/arch/index.html
[std-f32]: https://doc.rust-lang.org/std/primitive.f32.html
[std-cold]: https://doc.rust-lang.org/std/hint/fn.cold_path.html
[tail-calls]: https://doc.rust-lang.org/nightly/unstable-book/language-features/explicit-tail-calls.html
[blog-177]: https://blog.rust-lang.org/2024/03/21/Rust-1.77.0/
[devguide-perf]: https://rustc-dev-guide.rust-lang.org/tests/perf.html
[tgt-x86]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/targets/x86_64_unknown_linux_gnu.rs
[tgt-mac]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/targets/aarch64_apple_darwin.rs
[tgt-ios]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/targets/aarch64_apple_ios.rs
[tgt-android]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/targets/aarch64_linux_android.rs
[rustc-perf]: https://github.com/rust-lang/rustc-perf/blob/main/docs/comparison-analysis.md
[pb-prof]: https://nnethercote.github.io/perf-book/profiling.html
[pb-bench]: https://nnethercote.github.io/perf-book/benchmarking.html
[pb-build]: https://nnethercote.github.io/perf-book/build-configuration.html
[pb-bounds]: https://github.com/nnethercote/perf-book/blob/bc7cb0d1bca9561dda9effd0f3d86112eab3e948/src/bounds-checks.md
[pb-inline]: https://github.com/nnethercote/perf-book/blob/bc7cb0d1bca9561dda9effd0f3d86112eab3e948/src/inlining.md
[apple-perf]: https://developer.apple.com/documentation/xcode/improving-your-app-s-performance
[apple-metal]: https://developer.apple.com/documentation/xcode/analyzing-the-performance-of-your-metal-app
[simpleperf]: https://developer.android.com/ndk/guides/simpleperf
[profileable]: https://developer.android.com/guide/topics/manifest/profileable-element
[ndk-trace]: https://developer.android.com/topic/performance/tracing/custom-events-native
[app-bundle]: https://developer.android.com/guide/app-bundle
[wpt]: https://learn.microsoft.com/en-us/windows-hardware/test/wpt/
[pix]: https://devblogs.microsoft.com/pix/introduction/
[uprof]: https://www.amd.com/en/developer/uprof.html
[nsight]: https://developer.nvidia.com/nsight-graphics
[gh-runners]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[gh-secure]: https://docs.github.com/en/actions/reference/security/secure-use
[criterion]: https://docs.rs/crate/criterion/latest
[crit-faq]: https://bheisler.github.io/criterion.rs/book/faq.html
[divan]: https://docs.rs/crate/divan/latest
[gungraun]: https://docs.rs/crate/gungraun/latest
[iai-cg]: https://docs.rs/crate/iai-callgrind/latest
[valgrind]: https://valgrind.org/info/platforms.html
[samply]: https://github.com/mstange/samply/blob/main/README.md
[ffx-perf]: https://github.com/firefox-devtools/profiler/blob/main/docs-user/guide-perf-profiling.md
[tracy]: https://github.com/wolfpld/tracy/blob/master/README.md
[tracy-lic]: https://github.com/wolfpld/tracy/blob/master/LICENSE
[rtc]: https://github.com/nagisa/rust_tracy_client/blob/main/README.mkd
[rtc-sys]: https://crates.io/crates/tracy-client-sys
[profiling]: https://github.com/aclysma/profiling/blob/master/README.md
[wgpu-prof]: https://github.com/Wumpf/wgpu-profiler/blob/main/README.md
[superluminal]: https://superluminal.eu/rust/
[rd-intro]: https://renderdoc.org/docs/introduction.html
[rd-faq]: https://renderdoc.org/docs/getting_started/faq.html
[bencher]: https://github.com/bencherdev/bencher
[bencher-price]: https://bencher.dev/pricing/
[codspeed-cpu]: https://codspeed.io/docs/instruments/cpu-simulation
[codspeed-price]: https://codspeed.io/pricing
[bcc]: https://github.com/Shnatsel/bounds-check-cookbook
[mimalloc]: https://crates.io/crates/mimalloc
[jemallocator]: https://crates.io/crates/tikv-jemallocator
[jemalloc-sys]: https://crates.io/crates/tikv-jemalloc-sys
[jemalloc-lic]: https://github.com/jemalloc/jemalloc/blob/HEAD/COPYING
[cargo-pgo]: https://github.com/kobzol/cargo-pgo/blob/2f33b938ff254b7dbb6bc9cd1665a2f3f7c8eb3c/README.md
[jsg-blog]: https://jsgroth.dev/blog/posts/trying-to-make-a-loop-auto-vectorize/
[n405]: R4-05-graphics-libraries.md
[n408]: R4-08-recompilation-in-rust.md
[n411]: R4-11-devices-and-ci.md
[n412]: R4-12-workspace-and-releases.md
