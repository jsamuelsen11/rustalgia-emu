---
title: "Testing: test ROMs, instruction tests, frame comparison, fuzzing, and coverage"
roadmap_item: R4-10
status: approved
date: 2026-12-05
---

# Testing: test ROMs, instruction tests, frame comparison, fuzzing, and coverage

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Test content: licences, formats, and what may be vendored](#test-content-licences-formats-and-what-may-be-vendored)
  - [Where test content can be stored](#where-test-content-can-be-stored)
  - [Running tests in Rust: libtest, nextest, and data-driven harnesses](#running-tests-in-rust-libtest-nextest-and-data-driven-harnesses)
  - [How the Rust emulators run their tests](#how-the-rust-emulators-run-their-tests)
  - [Frame and audio comparison](#frame-and-audio-comparison)
  - [Differential tests and traces in a harness](#differential-tests-and-traces-in-a-harness)
  - [Fuzzing engines and continuous services](#fuzzing-engines-and-continuous-services)
  - [What the emulators fuzz, and with what oracle](#what-the-emulators-fuzz-and-with-what-oracle)
  - [Coverage, mutation testing, Miri, and sanitisers](#coverage-mutation-testing-miri-and-sanitisers)
  - [What gates a merge](#what-gates-a-merge)
  - [Legal and provenance findings](#legal-and-provenance-findings)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Data-driven tests from suites kept in the repository](#1-data-driven-tests-from-suites-kept-in-the-repository)
  - [2. Suites fetched at pinned commits, checked by hash only](#2-suites-fetched-at-pinned-commits-checked-by-hash-only)
  - [3. Frame and audio snapshots against hand-checked goldens](#3-frame-and-audio-snapshots-against-hand-checked-goldens)
  - [4. Continuous fuzzing on OSS-Fuzz](#4-continuous-fuzzing-on-oss-fuzz)
  - [5. Fuzzing in Rustalgia's own CI and on local machines](#5-fuzzing-in-rustalgias-own-ci-and-on-local-machines)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should test its cores and frontends from the first CPU core onward:
which harness runs the tests, where the test content lives, what blocks a merge, and what is fuzzed.

The evidence favours a data-driven harness under cargo-nextest with one test per vector file or test ROM,
each bounded in emulated time and ended by the suite's own verdict; small,
permissively licensed suites kept in the repository or built there from pinned sources;
large vector sets fetched at a pinned commit and checked against a SHA-256 digest;
and core frames compared exactly with lossless images a person has checked.
Fuzzing starts in Rustalgia's own CI with cargo-fuzz,
because OSS-Fuzz admits projects with a significant user base or that are critical to the global IT infrastructure;
the owner decides.

What matters most is that one CPU's vector set runs to about 1 GB,
too big to keep in the repository under GitHub's guidance or in a crate,
and that plain cargo test cannot contain a hung or aborting test ROM.
And in most studied emulators tests do not block a merge
(PPSSPP is the exception),
fuzz harnesses go unrun in CI, and none measures coverage,
so Rustalgia's merge gate is a branch rule set from the first core.

## Scope

- Question: how should Rustalgia test its cores and frontends, from the first CPU core onward?
- Covered: test content and its licences, formats, and storage; Rust test harnesses and runners;
  frame and audio comparison; differential and trace tests in a harness; fuzzing and property testing; line coverage,
  mutation testing, Miri, and sanitisers; and what gates a merge.
  Left to other items: the device and CI matrix ([`R4-11`][n411]), the policy on unsafe code ([`R4-13`][n413]),
  benchmarks ([`R4-09`][n409]), every run and measurement
  ([`R5-03`, `R5-05`, `R5-11`][ph5]), and the quality targets ([`R6-02`][ph6]).
  Researched on 2026-12-04; platform facts rest on GitHub's documentation and the Rust documentation
  (stable books, and the nightly Unstable Book) as served that day, none of which shows a version.
- Sources: the approved notes, by link and not repeated: above all [`R2-15`][r215-rec],
  which records each suite's oracle, verdict signal, and harness, and recommends the suite manifest this note uses;
  [`R2-10`][r210] for the headless core contract; [`R4-01`][r401] for the workspace and its test crates;
  [`R0-05`][r005] and the family surveys [`R1-10`][r10], [`R1-11`][r11], [`R1-15`][r15], [`R1-16`][r16],
  and [`R1-18`][r18] for each suite's licence and tier; [`R1-91`][r91], [`R1-92`][r92-fw], [`R2-01`][r201],
  [`R2-08`][r208], [`R2-09`][r209], [`R2-11`][r211], and [`R2-14`][r214]; and the studies of [mGBA][r32],
  [DuckStation][r40], [PPSSPP][r44], [jgenesis][r62], [RetroArch][r63], and [the Rust emulators][r67],
  whose Scopes give their sources, tiers, and closed parts.
  Outside sources were read by tier under [ADR 0006][adr6] and the [register][reg]: open-tier test suites, pinned;
  open-tier code of TetaNES, mooneye-gb, jgenesis, RetroArch, SwanStation, chd-rs, and Dolphin,
  pinned and described at the level of parts; the walled c-sp release notes, through the prose filter;
  other-tier code of wgpu and the Miri README; makers' documentation
  (the Rust project, GitHub, Creative Commons);
  crate documentation on docs.rs and crates.io; and the prose of tools not yet in the register,
  for which the pull request proposes lines.
  No reader session was used: every source needed is open, other, or maker material, or is cited by result only.
- Blocks, closed paths, and skips (research log):
  the guard refused the commit lists and README endpoints of libtest-mimic, cargo-fuzz, cargo-llvm-cov, Tarpaulin,
  and cargo-mutants, and proptest's crate README, as not in the register;
  READMEs were read on the default branch where the guard allowed,
  libtest-mimic's facts come from crates.io and the nextest documentation, and proptest's from its book.
  The google/oss-fuzz repository is not registered and was not opened.
  Not examined: mooneye-gb's `.github/boot_roms.tar.gpg` and `.github/scripts/unpack_bootroms.sh`
  (encrypted boot ROMs and the script that decrypts them);
  jsmolka gba-tests' `bios` folder; the mGBA suite's `src/bios-math`;
  TetaNES's `tetanes-core/test_roms` files and `save_states/v3`; SwanStation's `tests/guest`
  (closed, images for the BIOS slot);
  RetroArch's `libretro-common/test/fuzz/corpus_x509`
  (closed, a precaution);
  Dolphin's `Source/UnitTests/Core/IOS` and `Common/Crypto` tests, which [`R1-53`][r53] names as hazards; and every ROM,
  ELF, zip, and `.json.bin` file, including the c-sp release zip (no downloads).
  Skipped under the hazard rule: [mooneye-gb's ci.yml][mgb-ci] lines 124 to 127,
  a step that unpacks boot ROMs with a secret, read by step name only;
  rustboyadvance-ng's `core/src/gba_tests.rs` lines 12 to 110 at `1d7ff23a`, which synthesise a minimal BIOS,
  not opened, as [`R1-67`][r67-rbng] records.
  No range was skipped inside any other opened file.
  SwanStation's [run_tests.sh][swan] lines 82 to 151 were read by search only, not in full.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again as raw text and applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one, a count made on a pinned listing, or a calculation.

## Findings

### What the approved notes already settle

[`R2-15`][r215-rec] recommends public suites as required checks, a strict differential check between engines,
replays of free content, and a suite manifest that records for each suite its source, commit, licence, oracle,
console model, verdict signal, firmware need, expected result, expected failures, and a specified hash;
its Implications name this note as the manifest's consumer ([`R2-15`, Implications][r215-impl]).
It also records that only PPSSPP makes console-recorded tests a required check
([`R2-15`, Harnesses][r215-harn]),
and [`R1-91`][r91] that console test programs run in CI in five of 30 projects,
with firmware the cause named most often for suites that do not (inference in R1-91).

[`R2-10`][r210] recommends the headless contract a harness drives, for an ADR on the core boundary not yet written:
a core is a plain value with no process-wide state, advanced by a call that runs until an emulated time,
writing into buffers the host owns.
[`R1-92`][r92-core] adds several instances in one process and a frame that runs with no output;
[`R2-08`][r208] lists four determinism tests;
[`R4-01`][r401] puts a processor harness on a logging bus and a headless runner in their own test crates,
and a Miri job on the named crates that need unsafe code.
[`R1-67`][r67] records that no studied Rust emulator runs a sanitiser or a fuzzer in CI, and only jgenesis runs Miri.

No first system is decided.
[`R1-92`][r92-fw] lists the systems that need nothing supplied by the user, among them the Game Boy,
the Game Boy Advance in mGBA and SkyEmu, and DS mode.

### Test content: licences, formats, and what may be vendored

Most open-tier suites are under MIT, Zlib, ISC, or the Unlicense, with n64-cpu-tests under CC BY-SA 4.0;
of the 43 rows of [`R0-05`][r005]'s table, seven are GPL, a few BSD-3-Clause or X11, and about ten carry no licence
(counted on R0-05; the register).
MIT lets the files be copied on one condition:
"The above copyright notice and this permission notice shall be included in all copies
or substantial portions of the Software." ([SingleStepTests sm83 LICENSE][sst-lic], lines 12 and 13).
So a vendored MIT suite keeps its licence file beside it (inference).
CC BY-SA 4.0 data, such as the n64-cpu-tests of [`R1-16`][r16], can enter a GPL-3.0 work one way,
because Creative Commons lists GPLv3 as compatible with BY-SA 4.0
([Creative Commons, compatible licences][cc], modified 2026-04-30).
A suite with no licence grants no right to copy, so blargg's tests, the ARMWrestler copies, krom's GBA, SNES,
and PlayStation code, and pspautotests cannot be vendored or rehosted;
[ADR 0006][adr6-closed] still allows running them and citing results (inference from the ADR and the register).

Open repositories hold mixed content, so a whole-repository copy imports it (inference).
AccuracyCoin's tree holds a Windows assembler binary of unstated licence
([AccuracyCoin tree][acoin]; observed);
gba-tests' `bios` folder and the mGBA suite's `src/bios-math` are closed in the register; and ps2autotests keeps,
per test, a source file, a prebuilt ELF, and a `.expected` text file side by side
([ps2autotests listing][ps2at]; observed).
Those ELFs are built with ps2sdk, which the register walls as not GPL-compatible,
so vendoring them would put walled library code in a GPL tree, while fetching them at test time would not (inference).
This qualifies [`R2-15`][r215-legal]'s inference that prebuilt binaries keep that code out of Rustalgia's tree:
it holds only if they are not vendored.
The walled bundle c-sp/game-boy-test-roms publishes one zip per release, 3,756,786 bytes for v7.0 of 2024-02-25,
and pins each added suite to an upstream commit
([c-sp releases][csp]; observed through the prose filter);
it bundles blargg's unlicensed ROMs, so Rustalgia would assemble the open suites itself (inference).

Expected results come in five kinds (the grouping is this note's, from the files read):

| Kind | Examples | What a harness compares |
|---|---|---|
| JSON per opcode | SingleStepTests sm83, 65x02, spc700, z80, r3000 | registers, sparse RAM, a bus sample per cycle |
| Compressed binary with a converter | SingleStepTests arm7tdmi, m68000, 8088 (also JSON) | the same, after decoding |
| Text expectations | ps2autotests `.expected`, snes-tests `tests.txt` | a text stream or register values |
| Reference images | Mealybug, the acid2 tests, nxdk golden results | a frame, pixel by pixel |
| Self-checking programs | Mooneye, gba-tests, AccuracyCoin, nemu64-test | the program's own verdict |

The sm83 set has one file per opcode, 1,000 tests each, with initial and final state and a bus sample per M-cycle,
on 64 KiB of flat RAM ([sm83 README][sst-sm83], lines 1 to 141).
The nes6502 set has 10,000 tests per opcode and forbids access to any address a test does not list
([nes6502 README][sst-65]);
its repository versions the sets by hand to allow breaking format changes ([65x02 README][sst-65-top], line 18).
The arm7tdmi set calls itself experimental, gives two different counts of tests per file,
and records the order of bus transactions but not their cycles ([arm7tdmi README][sst-arm], lines 1 to 236).
The m68000 set was generated with MAME's microcoded core and inherits its bugs ([m68000 README][sst-68k]).
The 8088 set gives each test a SHA-1 hash of its JSON as an identifier,
lists undefined opcodes and flag masks in a metadata file, and caps some instructions' counts for size
([8088 README][sst-8088], lines 5 to 171 and 240 to 277).
Mooneye's file names carry the console models a test should pass on,
and its classes separate tests verifiable on hardware from emulator-only and manual ones
([Mooneye README][mts], lines 7 to 60 and 166 to 172), so a manifest entry needs a model field (inference).
Mealybug compares screenshots per model by counting differing pixels
([Mealybug README][mealy], lines 12 and 58 to 69);
gba-tests reports through the screen, not a file
([gba-tests README][gbat]);
snes-tests ships machine-readable expected register and memory values in its release ([snes-tests README][snest]).

Only the Game Boy, NES, and SNES have both a hardware-oracle ROM suite and a full processor vector set
that may be vendored; the Game Boy Advance's vectors are experimental; PSP has no open suite at all
(inference from the surveys and the files above).

### Where test content can be stored

| Store | Limit (GitHub documentation, read 2026-12-04) | Fit |
|---|---|---|
| Repository | warns over 50 MiB a file, blocks over 100 MiB; ideally under 1 GB in all | small ROMs and images |
| Release asset | up to 1,000 a release, each under 2 GiB, no total or bandwidth limit | built suites, pinned |
| Git LFS, free plan | 10 GiB storage and 10 GiB bandwidth a month; CI downloads count | poor for vectors |
| Actions cache | 10 GB a repository by default; entries unused for 7 days are evicted | fetched vectors |
| crates.io | 10 MB per `.crate` file; the Cargo book warns against packaging test data | no test data |

Sources: [large files][gh-large], [releases][gh-rel], [Git LFS billing][gh-lfs], [dependency caching][gh-cache],
and the Cargo book's [publishing][cargo-pub] page.
A cache written by a pull-request run is scoped to that pull request,
and only trusted triggers write the default branch's scope ([dependency caching][gh-cache]).
Recent release assets carry a SHA-256 digest in the API; older ones show none
(observed on snes-tests v1.4 and v1.3, and on c-sp v7.0),
so Rustalgia records its own digest for older assets (inference).

The sizes, counted from pinned listings (observed): sm83 `v1` is 500 files and 167,343,310 bytes;
nes6502 `v1` 256 files and 1,081,529,097 bytes; arm7tdmi `v1` 46 files and 933,765,201 bytes, with no Git LFS.
From these (calculated): nes6502 alone passes GitHub's 1 GB ideal;
fetching the arm7tdmi set through LFS would use the free plan's 10 GiB a month in about 11.5 CI runs
(10,737,418,240 divided by 933,765,201);
the three sets together, about 2.18 GB, fit the 10 GB cache; and sm83 alone is about seventeen times the crate limit.
So vectors are fetched at a pinned commit into the cache, which costs no LFS quota,
and a push-to-main or scheduled job keeps the cache warm, since pull-request runs cannot seed it
(inference from the cache page).

The studied projects store content three ways (observed).
The Mooneye Test Suite builds its ROMs in CI with WLA-DX pinned to a commit and deploys a zip named by date and commit
([Mooneye ci.yml][mts-ci], lines 1 to 70);
its [build index][mts-builds] lists 11 builds,
the latest matching the pinned commit. mooneye-gb builds the suite from a submodule in one job
and runs it in another with cargo test ([mooneye-gb ci.yml][mgb-ci], lines 54 to 137).
TetaNES vendors test ROMs in its tree: the `cpu` folder alone holds 50 entries and 2,445,435 bytes
(listing of `lukexor/tetanes/.../tetanes-core/test_roms/cpu` at `f90064a`; no link,
because the pull request proposes closing that folder as a precaution).
That the names match blargg's unlicensed NES tests is from memory.

### Running tests in Rust: libtest, nextest, and data-driven harnesses

Cargo builds each file under the tests folder as its own crate,
and "Each integration test results in a separate executable binary, and cargo test will run them serially."
([Cargo targets][cargo-tgt], "Integration tests").
libtest runs the tests of one binary on threads in one process, which is why tests need the unwind panic strategy;
stable libtest has no per-test timeout, and its time and JSON options are unstable ([rustc book, tests][rustc-tests]).
So under plain cargo test a hung test ROM blocks its binary forever,
and an aborting core takes down every test beside it (inference).

cargo-nextest runs each test in its own process, in parallel,
and names cargo test's problems as no per-test status and a first failing binary stopping the rest
([nextest, how it works][nx-how]; cargo-nextest 0.9.152).
It marks a test slow after a period, 60 seconds by default, and can terminate it after a count of periods:
on Unix by SIGTERM to the test's process group, then SIGKILL after a grace period; on Windows at once
([slow tests][nx-slow]).
It partitions tests across machines ([partitioning][nx-part]), and archives a build to run on another machine,
naming "a machine with a GPU attached" as one use ([archiving][nx-arch]).
On retries, "By default, flaky tests are treated as ultimately successful" ([retries][nx-retry]);
for a deterministic core a flaky result is itself a bug (inference).
Since 0.9.131 nextest can fail a run on a flaky test itself ([`R4-11`][r411-cache]).
Its cost is a thicker interface: a custom harness must follow nextest's listing and exact-name rules,
or N tests can cost N full listings ([custom harnesses][nx-custom], dated 2026-05-05).

One test per data file can be generated four ways, which differ in when the file list is fixed:

| Mechanism | List fixed | Example or source |
|---|---|---|
| Names written in a declaration list | when a person edits it | TetaNES, mooneye-gb |
| Build script writing generated tests | at build; watched files judged by time | [build scripts][cargo-build] |
| Attribute expanding a glob | at compile time | rstest 0.29.1 ([rstest][rstest]) |
| Custom harness discovering files | at run time | datatest-stable 0.3.3 ([datatest-stable][datatest]) |

Cargo judges whether a file a build script watches has changed by its modification time only
([build scripts][cargo-build], "Change detection"),
so a restored cache can carry times that do not reflect content (inference). datatest-stable calls one test per file
that matches a pattern under a folder, needs the target's harness turned off
([Cargo targets][cargo-tgt], "The harness field"), and under nextest runs each case as its own process.
It is built on [libtest-mimic][mimic] 0.8.2, which nextest calls recommended for custom harnesses
([custom harnesses][nx-custom]); both are MIT or Apache-2.0.
Run-time discovery lets a manifest name folders and pinned commits without a rebuild,
and gives one test per opcode file or ROM,
so one bad opcode does not hide the rest and an expected failure can be pinned per file (inference).

### How the Rust emulators run their tests

TetaNES runs cargo-nextest in CI, one job per crate, on Linux and nightly only
([TetaNES ci.yml][teta-ci], lines 160 to 244);
its CI profile turns fail-fast off, marks a test slow at 30 seconds, kills it after four periods,
and runs one test at a time ([nextest.toml][teta-nx], lines 1 to 4),
so CI gains isolation and a two-minute kill but not parallelism (calculated; inference).
Its expectations sit in one JSON file per test family, keyed by frame: a frame or audio hash, an input to inject,
a status code, a tone count, or an audio profile; each checked frame is also written as a PNG for a person to look at
([common.rs][teta-common], lines 265 to 322 and 634 to 668; observed).
A switch rewrites hashes and profiles in place
([TetaNES testing rules][teta-rules], lines 27 to 31),
but status codes and tone counts are never rewritten: "a wrong result here is a bug to fix, not a snapshot to bless."
([common.rs][teta-common], lines 579 to 581).
A frame number is a budget for a status test, which stops when the ROM reports, but an exact target for a hash;
the ROM signals completion with a marker in cartridge RAM,
because RAM that powers on as zeros would otherwise read as a pass; battery saves are neither read nor written
([common.rs][teta-common], lines 299 to 352, 533 to 535, and 758 to 760; observed).
Parallel updates of a shared expectations file once lost entries while the losing tests still passed;
the fix is a lock across processes and a merge of only the test's own entry
([common.rs][teta-common], lines 468 to 478 and 822 to 825; observed).

mooneye-gb runs the Mooneye suite through cargo test:
per test and model it advances the machine in pulses of emulated time until the suite's debug opcode,
then reads registers for the verdict ([mooneye_suite.rs][mgb-suite], lines 184 to 231; observed).
Its hang guard is 120 seconds of host time
(lines 198 to 218), which varies with runner speed and load, where a budget in emulated time does not (inference).
Each test needs a boot ROM per model, so CI decrypts an archive of boot ROMs with a repository secret
([mooneye-gb ci.yml][mgb-ci], lines 124 to 127, step name only).

rustboyadvance-ng runs ROMs to an idle loop within a frame budget and reads a register ([`R1-67`][r67-rbng]);
MartyPC and jgenesis drive their processor tests from binaries outside cargo test, and neither runs them in CI
([`R1-67`][r67-marty]; [`R1-62`][r62]).

### Frame and audio comparison

insta writes new snapshots to pending files for review outside CI and writes nothing in CI by default
([insta, advanced][insta-adv]);
its binary snapshots are experimental and compared byte for byte
([insta, snapshot types][insta-types]),
and its glob mode runs every file inside one test,
so under nextest one failure fails all (inference). image-compare 0.5.0 (MIT) scores RGB images by structural similarity
on luma and RMS on chroma, from 1.0 for identical, with a per-pixel map for some algorithms ([image-compare][imgcmp]).
DSSIM approximates human vision in multi-scale SSIM ([DSSIM][dssim]); its current crate, dssim-core 3.5.1, is AGPL-3.0
(crates.io), so it stays a development tool outside shipped crates (inference).

A core writes native pixel values into a host buffer before any scaling or shader ([`R2-10`][r210])
and is deterministic under fixed settings
([`R2-15`, Harnesses][r215-harn]),
so any pixel change in its own frame is real and an exact comparison fits (inference).
Host-rendered output differs: PPSSPP's software renderer differs on ARM64 in 23 of 30 dumps
([`R2-15`, Harnesses][r215-harn]), so GPU back ends need references per back end or a tolerance (inference).
A stored lossless frame gives both a verdict and a difference image, where a hash only names the failing test
(inference from SameBoy and TetaNES in [`R2-15`][r215-harn]).

For audio, TetaNES found that hashing samples pins every one of them, so any filter or rate change churns every test;
it summarises each time bucket by RMS and a crossing rate, compared with tolerances, and calls this "a change detector,
not a correctness oracle"; perturbing a pulse timer was caught by all four pulse-driven tests and none of four others
([common.rs][teta-common], lines 373 to 440; observed).
Behaviours whose ROMs give no verdict are covered by unit tests instead (lines 1373 to 1377).
Where the resampling ratio is exact, the core's samples before resampling can be compared exactly (inference).

### Differential tests and traces in a harness

Two engines in one process need a core with no process-wide state ([`R2-10`][r210-inst]),
and can then run side by side from one start state and compare after each block or frame
(inference from PPSSPP's checker in [`R2-01`][r201]).
A recorded trace is one emulator's output, so it measures agreement;
its use is to find the first divergent instruction after a failing ROM ([`R2-14`][r214]; inference, as R2-14 marks it).
The cheaper first gate is the program's own verdict, as in Mooneye and TetaNES, with traces kept
for diagnosis (inference).
[`R2-08`][r208]'s determinism tests, such as save, load, and compare with an uninterrupted run, fit the same harness.

### Fuzzing engines and continuous services

| Engine | Toolchain and hosts | Notes |
|---|---|---|
| cargo-fuzz with libFuzzer | nightly; x86-64 and AArch64; Unix, Windows per the book | the book's recommended tool |
| afl.rs (AFL++) | x86-64 Linux, x86-64 and ARM64 macOS | sets a fuzzing build configuration |
| honggfuzz-rs | stable, beta, and nightly; Linux, macOS, Android | needs several system libraries |
| LibAFL | Windows, macOS, iOS, Linux, Android | a library of parts, not a ready fuzzer |
| Bolero | targets run on stable; sanitisers need nightly | one target under several engines |

Sources: [Rust Fuzz Book][fuzz-book], [cargo-fuzz README][cargo-fuzz], [afl.rs setup][afl-setup],
[afl.rs README][aflrs], [honggfuzz-rs README][hongg], [LibAFL README][libafl],
and [Bolero book][bolero] with its [stable][bolero-stable] page, each read on its default branch or as served.
The cargo-fuzz README says it runs only on Unix-like systems, not Windows,
while the book's [Windows chapter][fuzz-win] says cargo-fuzz can fuzz Windows programs through MSVC's AddressSanitizer.
libFuzzer is an in-process, coverage-guided engine whose authors have stopped active work on it, though important bugs
are still fixed; it warns that "The target library should not have significant global state that is not reset between
the runs", and recommends a fuzzing build that disables checksums and time-seeded randomness ([libFuzzer][libfuzzer],
LLVM 24.0.0git, last updated 2026-12-04).
Those bear on CHD hashes, state checksums, and netplay packet checks (inference).
Rust's sanitisers are unstable, nightly only,
and the Unstable Book lists no Windows or iOS target for the testing sanitisers ([sanitizer][ub-san]; observed).
In safe Rust a fuzzer mainly finds panics, overflows, hangs, and allocation bombs
(inference; the bomb case is RUSTSEC-2026-0344 in [`R2-11`][r211]).

For structure, arbitrary turns raw fuzz bytes into typed values
([arbitrary README][arbitrary]);
the Rust Fuzz Book's structure-aware chapter decompresses, mutates, and recompresses so mutations survive a format
([structure-aware fuzzing][fuzz-struct]);
cargo-fuzz replays a corpus under source-based coverage to show what it fails to reach
([fuzz coverage][fuzz-cov]).
proptest reduces a failing input to a minimal case and "mainly sees passive maintenance"
([proptest book][pt-intro]);
it persists a failure's seed in a regressions file meant to be committed
([failure persistence][pt-persist]),
and its state-machine testing drives a system and a reference model with one generated sequence
([state machines][pt-sm]).

OSS-Fuzz calls itself a free service that runs fuzzers for open-source projects, with libFuzzer, AFL++, Honggfuzz,
and Centipede in combination with sanitisers ([OSS-Fuzz][ossf-home]).
It sets the bar in its own words: "To be accepted to OSS-Fuzz,
an open-source project must have a significant user base and/or be critical to the global IT infrastructure."
([accepting projects][ossf-accept]).
It expects Rust projects to build with cargo-fuzz
([Rust guide][ossf-rust]),
targets kept in the project's repository and built with its tests, with a seed corpus
([ideal integration][ossf-ideal]),
and it opens reports to the public 90 days after notice or at the fix, whichever is earlier ([disclosure][ossf-disc]).
A new emulator with no users would not meet the bar (inference).
Whether any studied emulator is an OSS-Fuzz project was not checked:
the project list is in the google/oss-fuzz repository, which is not yet in the register.
ClusterFuzzLite runs libFuzzer inside the project's own CI, with Rust supported, pull-request fuzzing,
scheduled batch fuzzing that requires corpus pruning, and corpora kept in a storage repository or as artefacts
([ClusterFuzzLite][cfl]; [on GitHub Actions][cfl-gh]); no acceptance bar is stated.

### What the emulators fuzz, and with what oracle

mGBA's author fuzzed ROMs, saves, and states with a harness that runs a core for some frames;
within a day of fuzzing the new Game Boy core it found state bugs such
as an out-of-range scanline causing an out-of-bounds write,
because values that the emulated program's path cleans arrive raw from a saved state;
the post advises checking states again as they load ([mGBA fuzzing post][mgba-fuzz], 2016-09-13).
SwanStation's regression script runs a register fuzzer and a state fuzzer over fixed seeds,
sets each byte of the CPU section's head to `0xFF` in turn and loads it as a rollback, and fails on a non-zero exit,
a sanitiser report, or a hang ([run_tests.sh][swan], lines 1 to 39; observed):
seeded fuzzing inside ordinary tests makes each find a reproducible test (inference).
PPSSPP's differential fuzzer by default fails only on a crash, because known differences remain,
though a strict switch exists ([`R1-44`][r44]).

OSS-Fuzz warns that fuzz targets not continuously tested "may quickly bitrot" ([ideal integration][ossf-ideal]).
RetroArch has four libFuzzer harnesses with sanitisers and a 30-second default run
([fuzz Makefile][ra-fuzz], lines 1 to 46; observed),
but its common-library workflow never mentions fuzzing
(searched the whole [workflow][ra-wf]; observed).
chd-rs has one cargo-fuzz target ([fuzz Cargo.toml][chd-fuzz]; observed) and no `.github` folder at that commit,
so nothing runs it in CI (inference).
Dolphin has no fuzz folder in [`Source/UnitTests`][dolphin] (listings; observed).

| Target | Input | Oracle |
|---|---|---|
| Media parsers: cue, CHD, CSO, patches, archives | bytes, mutated with structure | no panic or hang; bounded memory |
| State loading | a valid state corrupted field by field | rejected cleanly; save-load-save equal |
| Netplay messages and received states | packets and states | the same checks as a state file |
| CPU against an oracle | random code from a random start state | a second engine, model, or vectors |
| Whole core from a fuzzed image | small byte images | crash, sanitiser, or hang only |

The table is this note's inference from [`R2-11`][r211], [`R2-08`][r208], [`R2-09`][r209], [`R2-01`][r201],
and the precedents above.

### Coverage, mutation testing, Miri, and sanitisers

Rust's source-based coverage writes its counters at program termination
([rustc book, coverage][rustc-cov]),
so a test killed by the harness leaves no data (inference);
Tarpaulin's README says its LLVM engine returns no coverage data
for a test with a non-zero exit code ([Tarpaulin][tarpaulin]).
The report counts functions, instantiations, lines, and regions,
so a core generic over its bus shows which bus variants ran (inference); branch levels are unstable
([coverage options][ub-cov]),
and the LLVM tools are not under Rust's usual stability guarantees
([rustc book, coverage][rustc-cov]).
cargo-llvm-cov wraps this, works with nextest, reports on binaries driven outside cargo test,
and merges reports from several test conditions; branch coverage needs nightly ([cargo-llvm-cov README][llvm-cov]).
No studied emulator measures line coverage
(searched every note for "coverage", "llvm-cov", "tarpaulin", "grcov", and "codecov",
and TetaNES's and jgenesis's CI files for "cov"; observed). wgpu, a Rust graphics library,
runs its GPU tests under cargo-llvm-cov and marks Codecov's statuses informational
([wgpu ci.yml][wgpu-ci], lines 821 to 837; [codecov.yml][wgpu-cov]; observed).
Line coverage of a decoder can be complete while an opcode's flags or cycles are wrong;
a per-opcode pass table from the vector sets is the instruction coverage that matters
(inference from [`R2-15`][r215-vec]), and a code-data log shows which parts of a test program ran ([`R2-14`][r214-cdl]).

cargo-mutants finds places where code can change without any test failing
([cargo-mutants README][mutants]; spare-time maintenance, as of August 2026).
It can test only the mutants in a pull request's diff
([CI][mut-ci]; [diffs][mut-diff]),
costs one build and one suite run per mutant ([performance][mut-perf]),
kills a hung suite after five times the baseline time, at least 20 seconds ([timeouts][mut-time]),
and shards across machines ([sharding][mut-shard]).
A run-until-time loop and cycle counters are the code whose mutants hang, so it pays on small pure crates,
such as a decoder, a parser, or state encoding (inference).

Miri checks one execution, cannot reach most platform APIs or foreign calls, supports few AVX-512 intrinsics,
and can run as big-endian s390x ([Miri README][miri], lines 28 to 33, 56 to 87, and 155 to 172). jgenesis's Miri script
asks for the runner's native CPU ([run-miri-tests.sh][jg-miri], lines 5 to 16), so the vector paths it checks vary with
the runner (inference), and its Miri job does not block a merge ([rust.yml][jg-ci], lines 63 to 79; GitHub branch API,
2026-12-04, research log). wgpu's limited Miri job, about two minutes, is one of 59 required checks
([wgpu ci.yml][wgpu-ci], lines 950 to 988; branch API, research log).
AddressSanitizer and ThreadSanitizer are listed for Linux and macOS targets, HWAddressSanitizer
for Android on AArch64 ([sanitizer][ub-san]); they reach the foreign boundaries Miri cannot (inference).

### What gates a merge

GitHub counts a required check as passed when it reports success, skipped, or neutral
([protected branches][gh-prot]),
so a test job skipped by a condition satisfies the gate,
and a gate that must always test needs an aggregating job that fails when its inputs were skipped (inference).
A merge queue tests each pull request against the target branch plus those queued ahead (same page).
A job is cancelled after 360 minutes by default
([workflow syntax][gh-wf]); GPU runners are larger runners, not standard ones ([hosted runners][gh-run]).

Required checks on 2026-12-04 (GitHub branch API; research log): PPSSPP requires three build and test jobs;
TetaNES requires format, lint, and an audit but no test job, though tests run on every pull request
([TetaNES ci.yml][teta-ci], lines 1 to 14);
jgenesis requires none; wgpu requires 59, including GPU tests on three operating systems on runners without GPUs
(Blacksmith's in the upstream repository, GitHub's standard ones in forks),
with Mesa, WARP, or the Vulkan SDK installed, difference images kept on failure, and one retry for Windows
([wgpu ci.yml][wgpu-ci], lines 80 to 91 and 636 to 912; observed).

### Legal and provenance findings

- mooneye-gb keeps console boot ROMs, encrypted, in its repository for CI
  ([mooneye-gb ci.yml][mgb-ci]);
  [ADR 0006][adr6] forbids Rustalgia to hold firmware ([`R2-15`][r215-store]),
  so its gate runs only firmware-free suites or states after boot (inference; [`R2-15`, Implications][r215-impl]).
- TetaNES's tree, under MIT or Apache-2.0, appears to hold unlicensed test ROMs
  (from memory as to their origin); copying such a tree would copy them.
- ps2autotests' ELFs carry walled ps2sdk code, and ps1-tests links a library said to hold lifted Sony code
  (the register; [`R2-15`][r215-legal]); both are fetched and run, never vendored (inference).
- Seed corpora and crash artefacts are copies of input files: seeds from games, firmware,
  or real states would be distributed through the repository or CI artefacts, and a state holds guest RAM;
  seeds are generated, homebrew under a known licence, or synthetic, and a corpus is reviewed like any committed file
  (inference from [ClusterFuzzLite][cfl-gh], [Bolero][bolero-replay], and [`R2-09`][r209]).
- A project on OSS-Fuzz accepts public disclosure of its bugs at the fix or
  after 90 days, whichever is earlier ([disclosure][ossf-disc]).
- gba-tests are assembled with FASMARM
  ([gba-tests README][gbat], line 10),
  whose page calls it freeware and states no licence
  ([FASMARM][fasmarm], last updated 2023-07-01),
  so building them does not meet option 1's open-assembler condition (inference).

## Options and trade-offs

The first two options are where content lives and how tests are generated; the third is how outputs are judged;
the last two are where fuzzing runs.
They combine.

### 1. Data-driven tests from suites kept in the repository

- **What:** suites vendored file by file with their licences, or built in CI from pinned sources with open assemblers,
  and a run-time harness that makes one test per ROM or vector file.
- **Costs:** the repository grows with each suite; only small, permissively licensed files qualify;
  vector sets of about 1 GB each would take the repository past GitHub's recommended 1 GB
  ([Where test content can be stored](#where-test-content-can-be-stored)).
- **Gains:** vendored files work offline with no fetch, and built suites need only a pinned assembler;
  a reviewer sees each file and licence; one failing ROM shows as one failing test.
- **Used by:** TetaNES (with a declaration list); Mooneye and mooneye-gb build from source.

### 2. Suites fetched at pinned commits, checked by hash only

- **What:** the manifest names a source, commit, and SHA-256 digest per file; CI fetches into the Actions cache,
  verifies, and runs; nothing is stored in the tree.
- **Costs:** a network dependency and a cache to keep warm; upstream repositories can vanish;
  older release assets carry no digest, so Rustalgia records one.
- **Gains:** no size limit short of the cache; no walled binaries in the tree; a changed upstream file fails loudly.
- **Used by:** jgenesis keeps vectors outside its tree, unrun in CI ([`R1-62`][r62]);
  no studied project verifies fetched suites by digest (inference from the notes).

### 3. Frame and audio snapshots against hand-checked goldens

- **What:** lossless frames and audio summaries stored as expectations, updated only by a switch and a person's review.
- **Costs:** updates churn on intended changes; tolerant audio checks miss small faults;
  images per back end for GPU output; parallel updates race unless each test owns its file.
- **Gains:** covers behaviour that has no self-checking test; a difference image shows what changed.
- **Used by:** TetaNES; Mealybug's expected PNGs; wgpu's GPU tests.

### 4. Continuous fuzzing on OSS-Fuzz

- **What:** cargo-fuzz targets in the repository, built and fuzzed on Google's infrastructure.
- **Costs:** admission needs a significant user base or a place in critical infrastructure;
  public disclosure at the fix or after 90 days, whichever is earlier; libFuzzer is in maintenance only.
- **Gains:** a free service that runs the fuzzers with sanitisers ([OSS-Fuzz][ossf-home]).
- **Used by:** not checked for the studied emulators, because the project list is in an unregistered repository.

### 5. Fuzzing in Rustalgia's own CI and on local machines

- **What:** the same fuzz targets, replayed as tests on every pull request
  (on stable only if a harness such as Bolero allows it; [`R5-11`][ph5] tests this),
  and fuzzed for a time box on nightly on a schedule, with ClusterFuzzLite or a plain job.
- **Costs:** CI minutes; nightly, on Linux or macOS by the cargo-fuzz README; a corpus store to keep and prune.
- **Gains:** no admission bar; targets cannot rot, because the replay is a required test;
  the targets move to OSS-Fuzz unchanged (inference from its [Rust guide][ossf-rust]).
- **Used by:** SwanStation's seeded fuzzers in its regression script; RetroArch's and chd-rs's harnesses are not run.

### Recommendation

The evidence favours options 1 and 2 together, split by size and licence,
under a harness of cargo-nextest and datatest-stable over the folders the manifest fetches into
(or libtest-mimic reading the manifest directly),
with an emulated-time budget, exit on the suite's verdict, nextest's kill as the backstop, and flaky results failing;
option 3 for core output in exact form and for audio as a change detector; and option 5 from the first parser,
with option 4 once Rustalgia has users.
The merge gate is one aggregating required check over lint, unit and property tests, the vectors, the test-ROM suites,
fuzz corpus replay, and a small Miri subset, with no unlicensed or closed suite in it;
the fuzz targets are media parsers first, then state loading with round trips, netplay messages,
the CPU against a second engine, and a whole core from fuzzed images, with generated or licensed seeds only.
The reasons are that libtest cannot contain hangs or aborts, run-time discovery needs no rebuild,
the vector sets cannot live in the tree, and fuzz harnesses that CI does not run go unrun; the owner decides.

## Implications for Rustalgia

- **[`R4-11`][n411]** takes the gate in the jobs below: an aggregating required check, nextest's per-test kill,
  a nightly Linux job for fuzzing and sanitisers,
  a Miri job with pinned target features and a big-endian run of byte-order helpers,
  the GPU driver installs wgpu uses on CPU-only runners for frame tests
  (Blacksmith's in wgpu's own repository, GitHub-hosted in forks),
  and nextest archives for runs on devices
  ([What gates a merge](#what-gates-a-merge); [Coverage](#coverage-mutation-testing-miri-and-sanitisers)).
- **[`R5-03`][ph5]** runs the SingleStepTests set for its CPU through datatest-stable from a fetched,
  digest-checked copy, reports a per-opcode pass table, and records the run time per pull request
  ([Test content](#test-content-licences-formats-and-what-may-be-vendored)).
- **[`R5-05`][ph5]** builds its runner on an emulated-time budget and the suites' own verdicts,
  starting with Mooneye's acceptance tests and Mealybug built from pinned sources, and gba-tests from a fetched,
  digest-checked copy without the closed `bios` folder, since FASMARM states no licence; blargg's NES tests,
  which R2-15 named, carry no licence and stay outside the gate; it measures CI time on each host
  ([How the Rust emulators run their tests](#how-the-rust-emulators-run-their-tests)).
- **[`R5-11`][ph5]** fuzzes a media parser with cargo-fuzz for an hour, reports corpus coverage,
  and tries Bolero to see whether one target can serve the stable replay and the nightly fuzz job
  ([Option 5](#5-fuzzing-in-rustalgias-own-ci-and-on-local-machines)).
- **The core-boundary ADR from [`R2-10`][r210]** keeps a core free of process-wide state
  so a fuzzer can make one per input, and adds a fuzzing build that bypasses checksums and fixes randomness
  ([Fuzzing engines](#fuzzing-engines-and-continuous-services)).
- **[`R6-02`][ph6]** states accuracy as suite and vector pass counts against the manifest's expected results,
  and treats line coverage and mutation results
  as signals, not targets ([Coverage](#coverage-mutation-testing-miri-and-sanitisers)).

| Job, as recommended for R4-11 | When | Blocks a merge |
|---|---|---|
| Lint, unit, property tests, corpus replay | every pull request | yes |
| Vectors and test-ROM suites from the manifest | every pull request | yes |
| Miri subset | every pull request | yes |
| Coverage report; mutants on the diff | every pull request | no |
| Fuzzing, full mutant run, cache warming | schedule | no; findings become tests |

## Open questions

- How long do the vector sets and test-ROM suites take per pull request on each host, and does the cache stay warm?
  Only a run can answer it; [`R5-03`][ph5] and [`R5-05`][ph5] measure it.
- Does an hour of cargo-fuzz on a parser find anything, and does Bolero's stable replay work for the same target?
  [`R5-11`][ph5] can show it.

## Sources

Every outside source was read on 2026-12-04, and the fix pass reread the disputed ones on 2026-12-05;
a commit in an address fixes its version.
The READMEs of cargo-fuzz, afl.rs, honggfuzz-rs, LibAFL, arbitrary, cargo-llvm-cov, Tarpaulin,
and cargo-mutants are unpinned, read on their default branches,
because the guard refuses commit look-ups in repositories not yet in the register
(research log); the crate version beside each is the one published that day.
The approved notes were read on `main` at commit `94a849c`.

- Notes of this repository: [`R0-05`][r005], [`R1-10`][r10], [`R1-11`][r11], [`R1-15`][r15], [`R1-16`][r16],
  [`R1-18`][r18], [`R1-91`][r91], [`R1-92`][r92-fw], [`R2-01`][r201], [`R2-08`][r208], [`R2-09`][r209], [`R2-10`][r210],
  [`R2-11`][r211], [`R2-14`][r214], [`R2-15`][r215-rec], [`R4-01`][r401], and the studies of [mGBA][r32],
  [DuckStation][r40], [PPSSPP][r44], [Dolphin][r53], [jgenesis][r62], [RetroArch][r63], and [the Rust emulators][r67];
  [ADR 0006][adr6]; the [register][reg].
- Open-tier test content, pinned: SingleStepTests [sm83][sst-sm83] and its [LICENSE][sst-lic],
  [65x02][sst-65-top] and [nes6502][sst-65], [arm7tdmi][sst-arm], [m68000][sst-68k],
  and [8088][sst-8088] READMEs with their folder listings; [Mooneye Test Suite README][mts] and [ci.yml][mts-ci];
  the [Mooneye build index][mts-builds]; [Mealybug README][mealy]; [gba-tests README][gbat];
  [snes-tests README][snest] and [release v1.4][snest-rel]; [ps2autotests listing][ps2at]; [AccuracyCoin tree][acoin].
- Walled, release notes through the prose filter: [c-sp/game-boy-test-roms releases][csp], v7.0.
- Open-tier code, pinned: TetaNES [ci.yml][teta-ci], [nextest.toml][teta-nx], [testing rules][teta-rules],
  and [common.rs][teta-common]; mooneye-gb [ci.yml][mgb-ci] and [mooneye_suite.rs][mgb-suite];
  jgenesis [run-miri-tests.sh][jg-miri] and [rust.yml][jg-ci]; RetroArch [fuzz Makefile][ra-fuzz] and [workflow][ra-wf];
  SwanStation [run_tests.sh][swan]; chd-rs [fuzz Cargo.toml][chd-fuzz]; Dolphin [`Source/UnitTests`][dolphin] listing.
- Other tier, pinned: wgpu [ci.yml][wgpu-ci] and [codecov.yml][wgpu-cov]; [Miri README][miri].
- Makers' documentation: GitHub's [large files][gh-large], [releases][gh-rel], [Git LFS billing][gh-lfs],
  [dependency caching][gh-cache], [protected branches][gh-prot], [workflow syntax][gh-wf], and [hosted runners][gh-run];
  the Cargo book's [publishing][cargo-pub], [targets][cargo-tgt], and [build scripts][cargo-build];
  the rustc book's [tests][rustc-tests] and [coverage][rustc-cov];
  the Unstable Book's [coverage options][ub-cov] and [sanitizer][ub-san]; [Creative Commons, compatible licences][cc].
- Prose of sources proposed for the register: [libFuzzer][libfuzzer]; nextest's [how it works][nx-how],
  [custom harnesses][nx-custom], [slow tests][nx-slow], [partitioning][nx-part], [archiving][nx-arch],
  and [retries][nx-retry]; [datatest-stable][datatest] 0.3.3; [libtest-mimic][mimic] 0.8.2; [rstest][rstest] 0.29.1;
  insta's [advanced][insta-adv] and [snapshot types][insta-types] pages; [image-compare][imgcmp] 0.5.0; [DSSIM][dssim]
  (updated 2017-11-10);
  the [Rust Fuzz Book][fuzz-book], its [structure-aware][fuzz-struct], [coverage][fuzz-cov], [Windows][fuzz-win],
  and [afl.rs setup][afl-setup] pages; the READMEs of [cargo-fuzz][cargo-fuzz] (0.13.2), [afl.rs][aflrs] (0.19.1),
  [honggfuzz-rs][hongg] (0.5.63), [LibAFL][libafl] (0.16.1), and [arbitrary][arbitrary] (1.5.0);
  the proptest book's [introduction][pt-intro], [failure persistence][pt-persist], and [state machines][pt-sm]
  (proptest 1.12.0);
  the [Bolero book][bolero], [stable][bolero-stable], and [corpus replay][bolero-replay] pages (0.13.7);
  OSS-Fuzz's [home][ossf-home], [acceptance][ossf-accept], [Rust guide][ossf-rust], [ideal integration][ossf-ideal],
  and [disclosure][ossf-disc] pages; [ClusterFuzzLite][cfl] and its [GitHub Actions][cfl-gh] page;
  the READMEs of [cargo-llvm-cov][llvm-cov], [Tarpaulin][tarpaulin], and [cargo-mutants][mutants];
  the cargo-mutants manual's [CI][mut-ci], [diffs][mut-diff], [performance][mut-perf], [timeouts][mut-time],
  and [sharding][mut-shard] pages; the [FASMARM][fasmarm] home page.
- Open-tier prose: the [mGBA fuzzing post][mgba-fuzz] (2016-09-13).
- Crate versions and licences from the crates.io API; required checks from the GitHub branch API (research log).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr6-closed]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r005]: ../policy/R0-05-source-map.md#test-suites-and-test-vectors
[r10]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r11]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[r15]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[r16]: ../systems/nintendo/R1-16-nintendo-64-family.md#tests-and-published-results
[r18]: ../systems/sony/R1-18-playstation-1-family.md#tests-and-published-results
[r91]: ../synthesis/R1-91-development-patterns.md#tests-rarely-gate-merges-and-oracles-are-often-other-emulators
[r92-fw]: ../synthesis/R1-92-feature-baseline.md#firmware-as-the-user-meets-it
[r92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r32]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[r40]: ../../emulators/sony/R1-40-duckstation.md#comparison-swanstation-the-older-structure
[r44]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[r53]: ../../emulators/nintendo/R1-53-dolphin.md#scope
[r62]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[r63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#tests-and-published-results
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-rbng]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[r201]: ../techniques/R2-01-cpu-execution.md#cycle-charges-fallback-and-checking-engines-against-each-other
[r208]: ../techniques/R2-08-save-states.md#how-determinism-is-tested
[r209]: ../techniques/R2-09-netplay.md#untrusted-input-from-peers
[r210]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r210-inst]: ../techniques/R2-10-core-and-frontend.md#instances-and-process-wide-state
[r211]: ../techniques/R2-11-media-formats.md#implications-for-rustalgia
[r214]: ../techniques/R2-14-debugging-and-tools.md#traces-as-test-oracles
[r214-cdl]: ../techniques/R2-14-debugging-and-tools.md#trace-logs-event-views-code-data-logs-and-profilers
[r215-harn]: ../techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge
[r215-vec]: ../techniques/R2-15-verifying-accuracy.md#processor-test-vectors
[r215-store]: ../techniques/R2-15-verifying-accuracy.md#test-content-that-may-be-stored-and-run
[r215-impl]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[r215-legal]: ../techniques/R2-15-verifying-accuracy.md#legal-and-provenance-risks
[r215-rec]: ../techniques/R2-15-verifying-accuracy.md#recommendation
[r401]: R4-01-rust-core-architecture.md#recommendation
[sst-sm83]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/README.MD
[sst-lic]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/LICENSE
[sst-65-top]: https://github.com/SingleStepTests/65x02/blob/2f6980a2d95757486c7bee24355c360e40e2a224/README.md
[sst-65]: https://github.com/SingleStepTests/65x02/blob/2f6980a2d95757486c7bee24355c360e40e2a224/nes6502/README.md
[sst-arm]: https://github.com/SingleStepTests/arm7tdmi/blob/e3097d88d428752736b949d94c094d5da50f0db6/README.md
[sst-68k]: https://github.com/SingleStepTests/m68000/blob/64b253116a3de04aaac4346c43680960dc9b67e5/README.md
[sst-8088]: https://github.com/SingleStepTests/8088/blob/a5ac055e1fc4a264ee0b60d96bd94d47d373a067/README.md
[mts]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/README.markdown
[mts-ci]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/.github/workflows/ci.yml
[mts-builds]: https://gekkio.fi/files/mooneye-test-suite/
[mgb-ci]: https://github.com/Gekkio/mooneye-gb/blob/3856dcbca82a7d32bd438cc92fd9693f868e2e23/.github/workflows/ci.yml
[mgb-suite]: https://github.com/Gekkio/mooneye-gb/blob/3856dcbca82a7d32bd438cc92fd9693f868e2e23/core/tests/mooneye_suite.rs
[mealy]: https://github.com/mattcurrie/mealybug-tearoom-tests/blob/70e88fb90b59d19dfbb9c3ac36c64105202bb1f4/README.md
[gbat]: https://github.com/jsmolka/gba-tests/blob/a7113b67e63f83a9b321696ddd7042ccfad6c881/README.md
[fasmarm]: https://arm.flatassembler.net/
[snest]: https://github.com/gilyon/snes-tests/blob/5ecdf555da920f0bd7b157542141965a8120186d/README.md
[snest-rel]: https://github.com/gilyon/snes-tests/releases/tag/v1.4
[ps2at]: https://github.com/unknownbrackets/ps2autotests/tree/97469ffbed8631277b94e28d01dabd702aa97ef3/tests/cpu/ee
[acoin]: https://github.com/100thCoin/AccuracyCoin/tree/fa5e13463e497626cc3c460662f9d56a08d75603
[csp]: https://github.com/c-sp/game-boy-test-roms/releases
[teta-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[teta-nx]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.config/nextest.toml
[teta-rules]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.claude/rules/testing.md
[teta-common]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/common.rs
[jg-miri]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/scripts/run-miri-tests.sh
[jg-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[ra-fuzz]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/test/fuzz/Makefile
[ra-wf]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.github/workflows/Linux-libretro-common-tests.yml
[swan]: https://github.com/libretro/swanstation/blob/631f0fb31b809e0f889d7c551fe695788e39c1d3/tests/run_tests.sh
[chd-fuzz]: https://github.com/SnowflakePowered/chd-rs/blob/c152b6c672d6da4c8ff67512633f91e5e2b99bf5/chd-rs/fuzz/Cargo.toml
[dolphin]: https://github.com/dolphin-emu/dolphin/tree/44a1e006d172b426c489581ee1c362b82438438d/Source/UnitTests
[wgpu-ci]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/workflows/ci.yml
[wgpu-cov]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/codecov.yml
[miri]: https://github.com/rust-lang/miri/blob/1701b5e1c9914855de3e98e1ce5c4a1bbe8e78d8/README.md
[mgba-fuzz]: https://mgba.io/2016/09/13/fuzzing-emulators/
[gh-large]: https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github
[gh-rel]: https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
[gh-lfs]: https://docs.github.com/en/billing/concepts/product-billing/git-lfs
[gh-cache]: https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
[gh-prot]: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
[gh-wf]: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-syntax
[gh-run]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[cc]: https://creativecommons.org/share-your-work/licensing-considerations/compatible-licenses/
[cargo-pub]: https://doc.rust-lang.org/cargo/reference/publishing.html
[cargo-tgt]: https://doc.rust-lang.org/cargo/reference/cargo-targets.html
[cargo-build]: https://doc.rust-lang.org/cargo/reference/build-scripts.html
[rustc-tests]: https://doc.rust-lang.org/rustc/tests/index.html
[rustc-cov]: https://doc.rust-lang.org/rustc/instrument-coverage.html
[ub-cov]: https://doc.rust-lang.org/nightly/unstable-book/compiler-flags/coverage-options.html
[ub-san]: https://doc.rust-lang.org/nightly/unstable-book/compiler-flags/sanitizer.html
[libfuzzer]: https://llvm.org/docs/LibFuzzer.html
[nx-how]: https://nexte.st/docs/design/how-it-works/
[nx-custom]: https://nexte.st/docs/design/custom-test-harnesses/
[nx-slow]: https://nexte.st/docs/features/slow-tests/
[nx-part]: https://nexte.st/docs/ci-features/partitioning/
[nx-arch]: https://nexte.st/docs/ci-features/archiving/
[nx-retry]: https://nexte.st/docs/features/retries/
[datatest]: https://docs.rs/datatest-stable/0.3.3/datatest_stable/
[mimic]: https://crates.io/crates/libtest-mimic
[rstest]: https://docs.rs/rstest/0.29.1/rstest/attr.rstest.html
[insta-adv]: https://insta.rs/docs/advanced/
[insta-types]: https://insta.rs/docs/snapshot-types/
[imgcmp]: https://docs.rs/image-compare/0.5.0/image_compare/
[dssim]: https://kornel.ski/dssim
[fuzz-book]: https://rust-fuzz.github.io/book/cargo-fuzz.html
[fuzz-struct]: https://rust-fuzz.github.io/book/cargo-fuzz/structure-aware-fuzzing.html
[fuzz-cov]: https://rust-fuzz.github.io/book/cargo-fuzz/coverage.html
[fuzz-win]: https://rust-fuzz.github.io/book/cargo-fuzz/windows.html
[afl-setup]: https://rust-fuzz.github.io/book/afl/setup.html
[cargo-fuzz]: https://github.com/rust-fuzz/cargo-fuzz/blob/main/README.md
[aflrs]: https://github.com/rust-fuzz/afl.rs/blob/master/README.md
[hongg]: https://github.com/rust-fuzz/honggfuzz-rs/blob/master/README.md
[libafl]: https://github.com/AFLplusplus/LibAFL/blob/main/README.md
[arbitrary]: https://github.com/rust-fuzz/arbitrary/blob/main/README.md
[pt-intro]: https://proptest-rs.github.io/proptest/intro.html
[pt-persist]: https://proptest-rs.github.io/proptest/proptest/failure-persistence.html
[pt-sm]: https://proptest-rs.github.io/proptest/proptest/state-machine.html
[bolero]: https://camshaft.github.io/bolero/
[bolero-stable]: https://camshaft.github.io/bolero/features/rust-stable.html
[bolero-replay]: https://camshaft.github.io/bolero/features/corpus-replay.html
[ossf-home]: https://google.github.io/oss-fuzz/
[ossf-accept]: https://google.github.io/oss-fuzz/getting-started/accepting-new-projects/
[ossf-rust]: https://google.github.io/oss-fuzz/getting-started/new-project-guide/rust-lang/
[ossf-ideal]: https://google.github.io/oss-fuzz/advanced-topics/ideal-integration/
[ossf-disc]: https://google.github.io/oss-fuzz/getting-started/bug-disclosure-guidelines/
[cfl]: https://google.github.io/clusterfuzzlite/
[cfl-gh]: https://google.github.io/clusterfuzzlite/running-clusterfuzzlite/github-actions/
[llvm-cov]: https://github.com/taiki-e/cargo-llvm-cov/blob/main/README.md
[tarpaulin]: https://github.com/xd009642/tarpaulin/blob/develop/README.md
[mutants]: https://github.com/sourcefrog/cargo-mutants/blob/main/README.md
[mut-ci]: https://mutants.rs/ci.html
[mut-diff]: https://mutants.rs/in-diff.html
[mut-perf]: https://mutants.rs/performance.html
[mut-time]: https://mutants.rs/timeouts.html
[mut-shard]: https://mutants.rs/shards.html
[r411-cache]: R4-11-devices-and-ci.md#caches-triggers-and-unreliable-hosts
[n409]: R4-09-performance.md
[n411]: R4-11-devices-and-ci.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
