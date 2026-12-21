---
title: Rust with C and C++, and reusing existing libraries
roadmap_item: R4-04
status: approved
date: 2026-12-05
---

# Rust with C and C++, and reusing existing libraries

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Calling C from Rust, and Rust from C](#calling-c-from-rust-and-rust-from-c)
  - [Panics, exceptions, and unwinding](#panics-exceptions-and-unwinding)
  - [Linking and packaging on each host](#linking-and-packaging-on-each-host)
  - [Binding tools](#binding-tools)
  - [Checking unsafe code across the boundary](#checking-unsafe-code-across-the-boundary)
  - [Parsing untrusted files in C](#parsing-untrusted-files-in-c)
  - [The candidate libraries](#the-candidate-libraries)
  - [Licences of linked code and of store builds](#licences-of-linked-code-and-of-store-builds)
  - [Provenance, and what the tools cannot see](#provenance-and-what-the-tools-cannot-see)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Pure Rust only](#1-pure-rust-only)
  - [2. Rust with selected C libraries behind thin safe wrappers](#2-rust-with-selected-c-libraries-behind-thin-safe-wrappers)
  - [3. C++ libraries through cxx](#3-c-libraries-through-cxx)
  - [4. A separate process or a WebAssembly sandbox for untrusted-input parsers](#4-a-separate-process-or-a-webassembly-sandbox-for-untrusted-input-parsers)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

When should Rustalgia reuse a C or C++ library, and how should it bind, build, and govern one?

The answer the evidence favours is a rule in order.
Use a maintained Rust crate where one exists; write Rustalgia's own code for cores, chip models,
and parsers of untrusted files; and bind C only at the frontend's edge, where nothing in Rust has the quality needed,
the licence passes both the GPL-3.0 test and the store test, and the origin is not in question.
A bound library sits in a `-sys` crate with a thin safe wrapper over a small C interface,
built from source with each target's own toolchain.
C++ is reached through a C shim or cxx, never directly.
A separate process or a WebAssembly sandbox is held back for an untrusted-input parser with no Rust replacement,
and none is needed today.

Three points matter most to Rustalgia.
Provenance, not licence text, is the recurring problem: libchdr's MAME lineage,
an MIT crate that appears to translate an LGPL library,
and chip cores that may hold patch data raise questions no licence file or tool answers.
The libraries emulators reuse are mostly permissive, so 15 of the 17 candidates studied pass on licence;
the two exceptions, Nuked-OPN2 and the C blip_buf, are LGPL and lack the store permission that [ADR 0003][adr3] needs.
And each C dependency adds a second toolchain per host, Android's one-C++-runtime rule, and a blind spot:
Miri stops at the boundary, and the sanitisers that span it are nightly-only and missing on iOS.

The owner decides; an ADR on dependencies follows.
Not legal advice.

## Scope

- Question: as in the Summary.
- Covered: the topics of the Findings headings, with 17 candidate libraries that the studied emulators reuse.
  Left to other items ([roadmap][ph4]): supply-chain tooling and the unsafe policy (`R4-13`); build time
  and release (`R4-12`); recompilers (`R4-08`); the choice of graphics, audio, input, and interface libraries
  (`R4-05` to `R4-07`); fuzzing ([`R4-10`][r410-fuzz]); and every measurement ([`R5-02`, `R5-10`, `R5-11`][ph5]).
- Builds on the approved notes by link; each study's Scope gives its sources, tiers, and closed parts.
- Outside sources were read on 2026-12-04 by tier under [ADR 0006][adr6] and the [register][reg];
  [Sources](#sources) gives each with its tier.
  Platform facts rest on Rust stable 1.100.1 of 2026-11-25, as the [standard library][std] header shows,
  and on the maker pages' dates given there; Apple's pages show no version or date.
- Not examined: libchdr's code, MAME's CHD files, and the commits libchdr's titles name (walled);
  chip patch data in `digital-sound-antiques/emu2413`, the ymfm copies in MesenCE and Mesen2 (closed),
  and ymfm's OPLL tables (not looked up); `slack.net/~ant`, blip_buf's author's site (closed);
  `src/rhash/aes` and `src/rhash/hash_encrypted` in `retroachievements/rcheevos`
  and in RetroArch's `deps/rcheevos` (closed); `ata4/angrylion-rdp-plus` and `project64/angrylion-rdp` (closed);
  `ares-emulator/ares` `thirdparty` (closed); `themaister/parallel-rdp-standalone`, `merryhime/dynarmic`,
  and `gopher64/gopher64` beyond prose (walled); the `blip_buf` crate's source
  (proposed walled); and Dolphin's `Externals` beyond its licence list.
- No reader session was used; the recommendation needs no libchdr.
- Blocked (research log): unregistered repositories
  (bindgen, cxx, autocxx, crubit, cc-rs, cmake-rs, cargo-vet, cargo-deny, VMA, glslang, SPIRV-Cross, xbyak, VIXL)
  are cited on the default branch, with crate versions.
- The NVD records were read once, through the NVD data API, and could not be rechecked.
- Checked by four gatherers, a writer from their reports, three verifiers, and a fix pass; nothing was built or run.

## Findings

### What the approved notes already settle

[`R2-10`][r210-cabi] recommends a C ABI of Rustalgia's own as an adapter,
with an opaque handle and a panic guard on each export, and hands C, C++, and libretro to this item;
its [binding table][r210-bind] covers cbindgen, UniFFI, and the MPL-2.0 notice question.
[`R4-01`][r401-crates] records that a panic at the C ABI aborts since Rust 1.81,
and that TetaNES's libretro build needs unwinding.
[`R3-01`][r301-pack] puts every core and the glue for iOS into one static library inside an XCFramework built on macOS;
[`R3-04`][r304-native] puts one native library per ABI on Android, with 16 KiB page alignment.
[`R0-03`][r03-deps] holds the licence groundwork, from System Libraries to what cargo-deny, cargo-about, and REUSE see,
and infers that no tool checks a C library that a `-sys` crate links from the system.

Of the six Rust emulators, gopher64 binds a C++ renderer through generated bindings
(inference in [`R1-67`][r67-gop]),
jgenesis builds C zstd ([`R2-11`][r211-libs]) and SDL3
([jgenesis BUILD.md][jg-build]),
and rustboyadvance-ng uses SDL2 ([`R1-67`][r67-rbng]); for dust, TetaNES, and MartyPC,
[`R1-67`][r67-cmp] records no C library of their own (inference from its silence).
[`R2-11`][r211-rec] recommends chd-rs over libchdr, [`R2-06`][r206-rec] leaves outside chip cores to this item,
and [`R2-14`][r214-impl] names rcheevos, linked through a binding written for Rustalgia,
as a candidate for the dependency review.
[ADR 0003][adr3] says this item checks each dependency's licence for store builds,
and [`R3-06`][r306-rec] adds that every GPL dependency in a store build needs the store permission too.

### Calling C from Rust, and Rust from C

The compiler cannot check a foreign declaration.
The [Reference][ref-ext] calls external blocks "akin to unchecked imports",
and calls to their items need an unsafe context unless an item is marked safe.
From the 2024 edition the block itself must be marked unsafe,
and the [edition guide][ed-extern] says the automatic migration "will not be able to verify
that the signatures in the extern block are correct".
Attributes that turn off name mangling or set an export name must also be marked unsafe,
because the symbols of all linked libraries form one global namespace ([edition guide][ed-attr]).
[Firefox][ff-interop] uses bindgen for non-trivial interfaces and cbindgen for the other direction.

The C ABI is the stable meeting point.
The [Reference][ref-ext] says the "C" ABI matches the dominant C compiler of the target,
that the "Rust" ABI "offers no stability guarantees", and that an omitted ABI string is being phased out;
the MSVC targets map it to each architecture's own convention ([rustc book][rustc-msvc]).
Only the C representation guarantees a C layout, Rust strings carry no terminating NUL,
and a nullable C callback is modelled as an optional function pointer,
which is guaranteed to use null ([Rustonomicon][nomicon]); an opaque foreign type is a private-field struct,
not an empty enum (same page).

Callbacks and ownership cause most of the hazards.
A C library that calls back from its own threads needs synchronised Rust data,
and must make no further call once the Rust object is gone ([Rustonomicon][nomicon]).
[Microsoft][ms-crt] says each EXE or DLL may carry its own C runtime, with its own allocator,
so memory or classes passed across a DLL boundary can fail "from the subtle to the immediately fatal";
it advises caller-owned memory and handles.
Firefox instead shares one allocator between C++ and Rust ([Firefox][ff-interop]).

The expected shape is a safe wrapper over a raw crate.
The [Rustonomicon][nomicon] keeps the unsafe declarations private behind functions that are safe for all inputs,
and Cargo's convention splits a `-sys` package,
which links the native library and declares its items "but not higher-level abstractions", from a safe companion
([Cargo book][cargo-bs]).
Cargo's `links` key names the native library, and Cargo allows "at most one package per links value";
a user can override such a build script from configuration; and when cross-compiling,
a build script's cfg checks test the host, while the target's configuration comes through environment variables
(same page).

### Panics, exceptions, and unwinding

The [Rustonomicon][nomicon] says that a boundary which a Rust panic or a foreign exception, such as one from C++,
is expected to cross must use the -unwind form of its ABI string.
At a boundary that does not unwind, a Rust panic aborts the process,
while a foreign exception entering Rust is undefined behaviour (same page).
The [Reference][ref-panic] adds a second case:
Rust unwinding through an -unwind ABI into code built without exception support.
It also says that catching a foreign exception either aborts or returns an opaque error,
"it is unspecified which will occur",
and that a Rust library linked against another copy of the standard library counts as foreign;
this completes what [`R2-10`][r210-cross] records.
Rust 1.71 stabilised the -unwind ABIs
([release post][rust-171]), and Rust 1.81 made the plain ABIs abort on an uncaught unwind ([release post][rust-181]).

If an artifact may unwind, every crate in it must use the unwind strategy; rustc enforces this when it links,
but a library loaded at run time leaves the check to the developer ([Reference, linkage][ref-link]).
The bindgen guide says an exception escaping a bound C++ function is undefined behaviour ([bindgen C++][bg-cpp]).
In cxx, a C++ exception from a function not declared fallible terminates the program,
and a Rust panic behind the bridge logs and aborts ([cxx errors][cxx-result]).
So a C++ library that throws needs a catching shim on its own side (inference), and the plain C ABI,
with a panic guard on each export, makes the worst case a clean abort (inference).

### Linking and packaging on each host

A static native library is folded into the Rust artifact that uses it and need not ship separately,
while dynamic dependencies propagate to the final artifact ([Rustonomicon][nomicon]).
A staticlib carries the crate and all its upstream dependencies, the standard library among them (inference);
two dynamic libraries that each hold the same Rust library cannot be linked together;
and a foreign linker takes one Rust staticlib ([Reference, linkage][ref-link]), which [`R3-01`][r301-pack] relies on.
Most targets link the C runtime dynamically; MSVC code must be built with the matching static or dynamic runtime flag
(same page).

| Host | Fact | Source |
|---|---|---|
| iOS | Rust targets Tier 2 without host tools; Xcode's SDK; iOS 10.0 or later | [rustc book][rustc-ios] |
| iOS | Third-party dynamic code only as top-level frameworks; none in an extension | [Apple][apple-bundle] |
| Android | libc++ is the NDK's only C++ library; the shared one "must be included in your app" | [NDK][ndk-cpp] |
| Android | A static C++ runtime only with one shared library; one STL per app | [NDK][ndk-cpp] |
| Android | 16 KiB-aligned libraries for Play apps on API 35+; NDK r28 default, r27 by flag | [`R3-04`][r304-native] |
| Windows | MSVC targets Tier 1; from other hosts, "may be possible but is not supported" | [rustc book][rustc-msvc] |
| Windows | cc needs Visual Studio; it ships no compiler | [cc 1.13.0][cc-docs] |
| Linux | glibc 2.17 or later for the Tier 1 GNU targets | [rustc book][rustc-plat] |

Apple's page allows dynamic frameworks on iOS, so the single static library is a project choice with reasons,
not an Apple rule (inference): one copy of the standard library, and no foreign-exception mismatch between Rust copies
([Reference, panic][ref-panic]; inference).
The cc crate takes the Apple SDK and deployment targets from the environment ([cc 1.13.0][cc-docs]).

On Android, Google says a static C++ runtime in two shared libraries breaks the one-definition rule,
with duplicated globals, frees in the wrong heap, and uncaught exceptions,
and that "This rule applies to both your code and your third party dependencies" ([NDK][ndk-cpp]).
The cc crate's guide gives the same advice
([cc 1.13.0][cc-docs]).
[cargo-ndk][cargo-ndk] reads the C toolchain variables the way cc does, exports the NDK's libclang path for bindgen
(lines 113 to 133), and can link the shared libc++.
So one shared library holding Rust and all C++ can use the static runtime, and a second C++ library,
such as a bound renderer, forces the shared runtime and its packaging (inference).
[`R3-04`][r304-audio] records that the Oboe crate links prebuilt static libraries.

On Windows, rustup recommends the MSVC ABI "for most purposes"; the GNU ABI needs MSYS2 and MinGW for many crates
([rustup book][rustup-win]).
The rustup book says Visual Studio Community "is free for individuals, academic and open source use,
but not for other uses, such as in proprietary enterprise software" ([rustup book][rustup-msvc]).
The rustc book calls the GNU targets "free of all MSVC licensing implications"
([rustc book][rustc-gnu]); the Visual Studio terms were not read.
Pure Rust still meets C at run time: TetaNES's Windows installer needs the Visual C++ redistributable,
and its Linux build needs ALSA and GTK3 ([TetaNES README][teta-readme], lines 128 to 139 and 159 to 162).

Inlining across languages needs every object from LLVM in one LTO mode, and clang-cl and lld-link on MSVC
([rustc book, linker-plugin LTO][rustc-lto]), so C built the default way on Windows is not inlined (inference).
The cc crate compiles files one at a time unless its parallel feature is on
([cc 1.13.0][cc-docs]),
and jgenesis builds SDL3 from source by default
([jgenesis BUILD.md][jg-build]);
no published comparison of an emulator's build time with and without C was found
(searched the notes above and the jgenesis, TetaNES, and Firefox pages).

### Binding tools

| Tool | Version, licence | Role |
|---|---|---|
| bindgen | 0.73.2, BSD-3-Clause | Rust declarations from C and some C++ headers |
| cbindgen | 0.29.4, MPL-2.0 | C or C++ headers from a Rust C API |
| cc | 1.13.0, MIT OR Apache-2.0 | builds C, C++, and assembly in a build script |
| cmake | 0.1.58, MIT OR Apache-2.0 | runs CMake from a build script |
| cxx, cxx-build | 1.0.205, MIT OR Apache-2.0 | a checked bridge between Rust and C++ |
| autocxx | 0.31.0, MIT OR Apache-2.0 | "autogenerated interop between Rust and C++" |

Versions, licences, and autocxx's role are the newest versions' fields in each crate's [crates.io][crates] record.

bindgen parses headers with libclang, Clang 9.0 or newer, installed separately on Windows ([bindgen book][bg-req]).
Its C++ support is partial: no inline functions, no template functions or specialisation,
constructors and destructors called by hand,
and interfaces that pass non-trivial types by value "are currently invalid",
because bindgen does not model how the Itanium and MSVC ABIs pass such types ([bindgen C++][bg-cpp]).
Generating the bindings once and committing them keeps libclang off every builder's machine (inference). cbindgen emits
full definitions only for types with a guaranteed layout and calls its development "largely adhoc"
([cbindgen docs][cbindgen-docs], lines 12 and 122). cc drives the platform's own compilers and passes ABI-changing flags
as given, so "the Rust side has to be built to match" ([cc 1.13.0][cc-docs]); cmake runs the system's CMake with flags
suited to linking into Rust ([cmake 0.1.58][cmake-docs]).

cxx takes the other route: both sides are declared in one Rust module,
paired generators emit the C ABI signatures on both sides with static assertions
([cxx README][cxx-readme]), and it claims "zero or negligible overhead" ([cxx][cxx]).
Strings, owned and shared pointers, vectors, and slices map between the languages;
it refuses by-value C++ types that may hold internal pointers; it needs rustc 1.88 and C++11;
and its author calls it "early days" and "intentionally restrictive and opinionated" ([cxx README][cxx-readme]).
Its claims were not tested. autocxx's README now says "Autocxx is no longer maintained by Google" and points to a fork
([autocxx README][autocxx]);
the crates.io owners include that fork's author,
whose repository 0.31.0 names ([crates.io][crates]). crubit has no binary releases, supports Bazel and CMake builds,
and needs nightly or one of the two most recent stables with the rustc-dev component ([crubit README][crubit]).

Google measured interop needs before adding Rust to Android:
81% of the argument types of the external C++ functions
that its ten most-used C++ libraries call were fully supported by bindgen, cxx, or native support,
and 87% with easy additions; Bluetooth used cxx, and a small daemon fed hand-written C wrappers to bindgen
([Google, 2021][g21]).
Firefox links each binary's Rust, libxul's included, into one static library ([Firefox build][ff-build]).
A library's own C interface is the cheapest to bind: SPIRV-Cross says its C++ API "is not guaranteed to be ABI-stable",
while its C wrapper aims to be "fully stable, both API and ABI-wise"
([SPIRV-Cross README][spvc]; inference for the cost).

### Checking unsafe code across the boundary

Miri stops at the C boundary.
Its README says a program under Miri "has no access to most platform-specific APIs or FFI";
an experimental option loads a native library on Unix for integer and pointer arguments only,
and Miri then "stops tracking details such as initialization and provenance on memory shared with native code"
([Miri README][miri], lines 69 to 75 and 467 to 484).
jgenesis's Miri runs cover four crates chosen for their own unsafe code, none a C binding ([`R1-62`][r62-tests]).

The sanitisers that span the boundary are nightly-only and best used with a rebuilt standard library
([Unstable Book][san], read 2026-12-04; the page shows no build date).
AddressSanitizer is listed for seven targets, Apple and Linux on x86_64 and aarch64
(macOS only for Apple),
FreeBSD, and Fuchsia, with no Windows, iOS, or Android target;
HWAddressSanitizer and MemTagSanitizer are listed for aarch64 Android, and nothing for iOS.
MemorySanitizer needs every C and C++ dependency rebuilt with Clang's sanitiser,
and cross-language control-flow integrity needs LTO, Clang, and matching options on both sides (same page).
The cc crate's guide says it instruments C for AddressSanitizer on x86_64 Windows with Microsoft's compiler
([cc 1.13.0][cc-docs]), which the Unstable Book's list does not show for Rust; only a run can settle it.

A study ran Miri with an LLVM interpreter over Rust libraries that call foreign code and found 46 instances of undefined
or undesired behaviour in 37 libraries, many of them aliasing violations
([McCormack and others][arxiv], abstract, version 8 of 2025-04-02; a preprint).
Debuggers split the same way: Android Studio documents Java, Kotlin, C, and C++ and does not mention Rust
([Android Studio][as-debug], searched for "rust"),
and GDB "generally works better on Linux" than LLDB for Rust ([rustc-dev-guide][rdg-dbg]).

### Parsing untrusted files in C

The C decompressors and decoders emulators link keep producing memory-safety flaws. zlib through 1.2.12 had a heap
overflow in inflate through a large gzip header field, for callers of the header API, scored 9.8
([NVD, CVE-2022-37434][nvd-zlib]); 7-Zip's Zstandard decoder had an integer underflow before a write that allowed code
execution, scored 7.8 ([NVD, CVE-2024-11477][nvd-7z]); libwebp's heap overflow, scored 8.8, shows the class in an image
decoder ([NVD, CVE-2023-4863][nvd-webp]); the three records were read by a gatherer and not rechecked ([Scope](#scope)).
bsnes and Mesen bundle 7-Zip code ([`R2-11`][r211-arch]), and jgenesis builds C zstd ([`R2-11`][r211-libs]).
A Rust decoder is not free of advisories: RUSTSEC-2026-0344 let `ruzstd` allocate gigabytes from a small input
(same section), a denial of service rather than memory corruption (inference).

Google's figures for its own code, secondary for Rustalgia's purposes, point both ways.
Memory-safety bugs fell from 76% of Android's vulnerabilities in 2019 to 24% in 2024
as new code moved to safe languages, and vulnerability density falls with code age,
so Google concludes that "we do not need to throw away or rewrite all our existing memory-unsafe code"
([Google, 2024][g24]).
In 2025 it reported the share below 20%, with about 4% of its Rust in unsafe blocks ([Google, 2025][g25]).
So a mature, much-fuzzed C library such as zlib is lower risk than new C,
while a little-used C parser written for emulators is not mature in that sense (inference).
Untrusted input is one of the functional areas that recur across the studies ([`R1-90`][r90-areas], item 21).

### The candidate libraries

Licence is the library's own statement; tier is its line in the [register][reg];
"store" is the fit with [ADR 0003][adr3] under [Licences of linked code](#licences-of-linked-code-and-of-store-builds)
(inference).

| Library | Licence | Tier | Gives | Rust option | Store |
|---|---|---|---|---|---|
| ymfm | BSD-3-Clause | open | Yamaha FM, not cycle-exact | `ymfm-sys` binding | fits |
| Nuked-OPN2 | LGPL-2.1 | open | cycle-exact YM3438 | an unevaluated GPL crate | conflict |
| emu2413 | MIT | closed | YM2413 and VRC7 | none evaluated | fits |
| blip_buf (C) | LGPL-2.1 or later | site closed | band-limited steps | own code; crate walled | conflict |
| libchdr | BSD-3-Clause | walled | CHD reading | chd-rs (open) | fits by text |
| zlib, zstd, LZMA | zlib; BSD or GPL-2.0; public domain | other | decompression | `zlib-rs`, `zrip` | fits |
| SDL 3 | zlib | open | desktop window, input, audio | winit, cpal, gilrs | fits |
| Dear ImGui | MIT | other | tool windows | egui | fits |
| Vulkan Memory Allocator | MIT | proposed | GPU memory | `gpu-allocator` | fits |
| glslang | BSD, MIT, Apache; GPL-3.0 with Bison exception; NVIDIA notice | proposed | GLSL to SPIR-V | naga | fits |
| SPIRV-Cross | Apache-2.0 | proposed | SPIR-V to MSL, HLSL, GLSL | naga | fits |
| dynarmic | 0BSD | open (fork) | ARM guest JIT | none | no JIT on iOS |
| xbyak | BSD-3-Clause | proposed | x86-64 emitter | iced-x86, dynasm-rs | fits |
| VIXL | BSD-3-Clause style | proposed | ARM emitter, simulator | dynasm-rs | fits |
| paraLLEl-RDP | MIT | open | N64 RDP in Vulkan compute | none | fits |
| rcheevos | MIT | open | achievements | `rcheevos-sys`, walled | fits |
| libretro.h | MIT, header only | open | a libretro adapter | stale crates | fits |

Rows rest on [`R2-06`][r206-lic], [`R2-11`][r211-libs], [`R2-05`][r205-rdp], [`R2-14`][r214-ach], [`R0-03`][r03-deps],
and [`R1-63`][r63-lic] (secondary), and on the files and crate records below;
the compression row's tier is the lines for zlib.net, `facebook/zstd`, and <https://www.7-zip.org>.
Fifteen of the seventeen carry licences that fit store builds; the exceptions are Nuked-OPN2 and C blip_buf (counted).

Sound. ymfm's README says its goal is not full digital accuracy
([`R2-06`][r206-chip]; secondary);
a binding, [`ymfm-sys`][ymfm-sys] 0.3.0, was first published on 2026-08-12, and no Rust port of ymfm was found
(searched crates.io for "ymfm", "ym2612", and "opn2"),
though that search also returns [`gme-ym2612-mame`][gme-mame] 0.1.0 of 2026-11-27, GPL-2.0 or later,
which calls itself a MAME YM2612 core; its origin is unread (observed, metadata only).
Nuked-OPN2 calls itself "Cycle-accurate" and "Based on YM3438 die shot reverse engineering"
([Nuked-OPN2 README][nuked], "Features"); its licence file is the LGPL-2.1 text ([licence][nuked-lic]).
[`emu198x-yamaha-ym2612`][emu198x] 0.1.1 declares GPL-2.0 or later and "cycle-stepped"; its origin is unread
(observed, metadata only).
The [`blip_buf` crate][blip-crate] 0.2.1 declares MIT and describes itself as "Bindings to blip_buf",
yet its docs.rs file listing shows one Rust file, no build script, and no C (observed); the listing,
`docs.rs/crate/blip_buf/0.2.1/source/`, has no link because it leads into code this note proposes as walled.
So the crate looks like a Rust translation of an LGPL-2.1-or-later library published as MIT by another holder;
a translation would stay under the LGPL, and the label would be wrong (inference).

Graphics and tools.
Dear ImGui is a self-contained C++ library meant for "content creation tools and visualization / debug tools
(as opposed to UI for the average end-user)",
without full internationalisation or accessibility
([Dear ImGui README][imgui]); of its Rust bindings, `imgui` was last released on 2024-05-05 ([crates.io][crates]).
Vulkan Memory Allocator has a C interface over a C++ implementation
([VMA README][vma]).
glslang's preprocessor carries a 2002 NVIDIA notice that the GNU list does not name,
and its licence file also lists GPL-3.0 with a Bison exception while saying that Bison "was removed long ago"
([glslang licence][glslang]);
so both need a judgement under ADR 0006, and the store fit holds
if no file under the Bison-exception text ships (inference).
SPIRV-Cross "is not a SPIR-V validator", so untrusted SPIR-V is validated first
([SPIRV-Cross README][spvc]).
paraLLEl-RDP is MIT, but its conformance oracle, Angrylion-Plus, is closed and comes in as a submodule
([`R2-05`][r205-legal]; secondary);
it runs on Vulkan compute ([`R2-05`][r205-rdp]), so on Apple it needs MoltenVK (inference).

Recompilers. dynarmic is C++20 and emulates "Only user-mode", with "no emulation of any other privilege levels",
and says "No formal verification has been done, and no security assessment has been made."
([dynarmic README][dynarmic], lines 12, 204, and 209).
So it fits systems whose system software is replaced by high-level emulation,
not a guest that runs its own in privileged modes (inference); its Rust bindings were first published in 2026
([crates.io][crates]). xbyak is a header-only C++ x86 emitter ([xbyak README][xbyak]); VIXL says "This repository is no
longer updated" ([VIXL README][vixl]); iced-x86, dynasm-rs, and Cranelift are the Rust options ([`R2-01`][r201-gen]).
On iOS no store build can recompile, only a sideloaded, development-signed variant ([`R3-01`][r301-rec]),
so in store builds these serve desktop and Android only.

Achievements and libretro.
The only rcheevos binding, `rcheevos-sys` 0.1.0, is walled with a repository that returns 404 ([register][reg]).
RetroArch's [libretro.h][libretro-h] states that its MIT grant "only applies to this libretro API header"
(lines 1 to 24);
`libretro-rs` 0.1.3 was last updated on 2021-10-05 and `rust-libretro` 0.3.2 on 2023-02-27 ([crates.io][crates]).

### Licences of linked code and of store builds

The FSF's view is that "Linking a GPL covered work statically
or dynamically with other modules is making a combined work based on the GPL covered work"
([GPL FAQ][gpl-faq], `#GPLStaticVsDynamic`, page of 2026/01/13).
It calls the line between one program and two "a legal question, which ultimately judges will decide"; pipes, sockets,
and command-line arguments normally mark separate programs unless the data exchanged is intimate,
and plug-ins that share data structures form one program (`#MereAggregation`, `#GPLPlugins`).
So every library linked into a Rustalgia binary needs a licence compatible with GPL-3.0-or-later,
unless it is a System Library ([`R0-03`][r03-deps]; inference from the FAQ).
Only a library's holders can grant an exception for other code (`#GPLIncompatibleLibs`).

ADR 0006 governs reading, not use, and says nothing about linking
(searched it for "link", "library", and "dependency");
its table closes a library whose origin is disputed, whatever its licence ([ADR 0006][adr6]).
For use, the tiers translate as follows (inference):

- A library walled for an incompatible licence cannot be conveyed in a GPL-3.0 build at all;
  one walled as unevaluated has unknown terms until evaluated.
- A closed library cannot enter: with no licence nothing may be distributed ([`R0-03`][r03-nolic]),
  and a non-commercial term is a further restriction that GPL-3.0 section 10 forbids
  ([`LICENSE`][licence], lines 463 to 464).
  The SPS library for IPF images is non-commercial,
  so every emulator [`R1-27`][r27-legal] found that reads IPF loads it separately.
- A writer may read only a walled library's prose,
  so a library whose only interface documentation is its headers cannot be used by a writer, since headers are code.
- Building unpacks every dependency's source on disk: "If a downloaded .crate archive is required by a package,
  it is unpacked into registry/src folder" ([Cargo book][cargo-home]), and a `-sys` crate may build a vendored C copy
  ([Cargo book][cargo-bs]).
  The guard does not cover the file tools ([`R0-06`][r06-tool]),
  so a restricted library in a build tree is guarded by instruction only, the weakness [`R0-01`][r01-ai] records.

Store builds add a second test.
Rustalgia's store permission "covers only material whose copyright holders have granted it"
([`LICENSE-EXCEPTIONS`][lic-exc]), so the question is asked per dependency.
Permissive licences add no term against further restrictions,
so a store's terms conflict with nothing in them (inference).
MPL-2.0 lets the executable go out under other terms "provided that the license
for the Executable Form does not attempt to limit or alter the recipients' rights in the Source Code Form"
([MPL-2.0][mpl], 3.2(b)).
LGPL-2.1 forbids further restrictions as GPL-3.0 does
([LGPL-2.1][lgpl21], section 10);
the FSF's 2010 view on the App Store names all versions of the GPL and AGPL, not the LGPL
([FSF][fsf-2010], searched for "LGPL" and "Lesser").
LGPL-3.0 section 4 needs terms that "effectively do not restrict modification of the portions of the Library contained
in the Combined Work and reverse engineering for debugging such modifications" ([LGPL-3.0][lgpl3]).
Apple's Standard EULA allows reverse engineering as far as open-source components' terms permit,
but keeps its bar on transfer and sublicensing with no such carve-out ([Apple EULA][apple-eula], section a).
The shared-library route of LGPL-3.0 needs a copy "already present on the user's computer system",
which a sealed app bundle does not let the user replace, while the object-code route is met by Rustalgia's full source
(inference; [`R0-03`][r03-user] for what a download owes).
So an LGPL or GPL C library in an iOS or Play build needs its holders' store permission or a permissive replacement;
desktop and F-Droid builds do not raise the question (inference).

Runtime libraries differ.
The LLVM exception lets portions embedded by compiling go out without the Apache-2.0 notice conditions
([LLVM exception][llvm-exc]),
but a shipped `libc++_shared.so` is the library itself, so its notice goes with the app
(inference from the [NDK][ndk-cpp] page).
Apple holds the developer "responsible for all the code the SDK includes in your app" and requires privacy manifests
for listed SDKs; the list names none of SDL, FFmpeg, zlib, libchdr, or any emulator library
([Apple][apple-sdk], searched).

### Provenance, and what the tools cannot see

libchdr's README says the code "is based off of MAME's old C codebase
which read up to CHDv4 with OS-dependent features removed,
and CHDv5 support backported from MAME's current C++ codebase" ([libchdr][libchdr]); its licence names one holder
(observed).
Its 493 commit titles, from 2017-07-27 to 2026-11-28, hold none on relicensing, MAME, or its authors
(searched for "licen", "bsd", "mame", "giles", "copyright", and "relicen"; [commit list][libchdr-log]).
Titles also record backports from `libretro/beetle-psx-libretro`
(walled, GPL-2.0)
on 2020-06-04 and from `libretro/libretro-common`
(walled, no licence detected)
in January 2018, backports from an unnamed upstream in November 2017 and May 2018,
and a title of 2026-08-25 that replaces vendored Apache-2.0 files with a patch (observed).
MAME's 2016 announcement says the team spent ten months contacting contributors and
that "over 90% including core files" became BSD-3-Clause
([MAME, 4 March 2016][mame-news]),
and its licence "does not apply to prior versions of MAME" ([MAME legal][mame-legal]), those before 0.172
([`R0-03`][r03-deps]; secondary).
So prose cannot settle whether the old C code was relicensed,
and the named inflows and unnamed backports are known only from titles (inference);
only a reader session or the authors could close it.

Licence tools read metadata and stop at the crate boundary. cargo-deny 0.22.3 denies every licence not on its allow list
([configuration][deny-cfg]), and names its blind spots: a crate "not reflecting the license of code it is linked with",
and a manifest expression that does not match the licence files, which "is not checked" ([cargo-deny book][deny-lic]);
it can deny unknown registries and git sources ([sources][deny-src]). crates.io's licence field is self-declared
([Cargo book][cargo-man]; [register][reg]). cargo-about 0.9.3 reports the crate graph ([cargo-about][about]), so the
standard library's notice ([Rust licences][rust-lic]) is added by hand (inference: it is not in the graph). cargo-vet
matches each dependency against trusted audits, with a "safe-to-deploy" level for code exposed to adversarial input
([cargo-vet][vet]; [criteria][vet-crit]); a `-sys` crate with bundled C is audited as one package (inference).
Firefox vendors every crate, and "All vendored crates must be audited." ([Firefox build][ff-build]).

REUSE treats a submodule as a separate project, and its "aggregate" precedence adds a table's licence to a file's own
([REUSE 3.3][reuse]).
Rustalgia's [`REUSE.toml`][reuse-toml] labels `**` with aggregate precedence
as `GPL-3.0-or-later OR CC-BY-SA-4.0` (observed),
so C files vendored as plain files would carry Rustalgia's label on top of their own (inference).
The SPDX exception list 3.29.0 has no store exception
([SPDX exceptions][spdx-exc], searched for "store", "app", and "linking"),
so a licence report shows plain `GPL-3.0-or-later` for any GPL dependency,
and ADR 0003's risk sign cannot be read from it; the permissions must be tracked by hand (inference).

Two projects show working practice.
Dolphin keeps one prose list of 41 third-party projects with their licences,
records an author's permission to use PearPC under GPLv2 or later,
and lists the Visual C++ runtime as a System Library if not distributed
([Dolphin licences][dol-lic], lines 1, 53 to 54, and 61 to 62; counted).
TetaNES's cargo-deny file allows 14 licences, denies unknown registries and git sources, and ignores five advisories,
each with a written reason ([TetaNES deny.toml][teta-deny], lines 13 to 60).
Against these, the studies record foreign material under a project's own label in MartyPC,
a filter translated from code of unread licence in TetaNES, unlicensed crates in dust,
unnamed adapted parts in gopher64 ([`R1-67`][r67-poor]), bundled folders with no licence shown in RetroArch
([`R1-63`][r63-scope]), and a GPL-incompatible AAC library shipped without notices in Panda3DS ([`R1-37`][r37-poor];
inference in R1-37).

### Corrections to approved notes

- [`R2-06`][r206-lic] (Nuked-OPN2 row) and [`R1-18`][r18]
  (the lightrec line) wall LGPL-2.1 code over an unresolved "or later".
  The [GNU list][gnu-list] says of LGPL-2.1 "It is compatible with GPLv2 and GPLv3." (`#LGPLv2.1`),
  and LGPL-2.1 section 3 lets any copy be converted to the GPL, a newer version included ([LGPL-2.1][lgpl21]).
  So Nuked-OPN2, Nuked-OPM, and lightrec pass ADR 0006's open test, while Nuked-PSG
  and Nuked-MD (GPL-2.0) stay walled (inference); the wave's follow-up moved the three to open.
- [`R0-03`][r03-deps] gives cargo-deny "as of version 0.18.4"; the current version is 0.22.3 ([crates.io][crates]),
  and the book still describes the behaviour R0-03 states.
- [`R0-03`][r03-deps] has ALSA's library under LGPL-2.1 or later from memory; Dolphin's list agrees
  ([Dolphin licences][dol-lic], lines 3 to 4; secondary).
- [`R0-03`][r03-deps]'s open question on libchdr gains the backports
  and the absent relicensing found [above](#provenance-and-what-the-tools-cannot-see).

## Options and trade-offs

### 1. Pure Rust only

- **What:** no C or C++ in any build; every library is a Rust crate or Rustalgia's own code.
- **Costs:** no Rust renderer matches paraLLEl-RDP for the N64, and rcheevos would need a rewrite (inference);
  desktop input loses SDL 3, which [`R2-13`][r213-rec] recommends there; chd-rs is "a little slower than libchdr"
  ([chd-rs README][chdrs], lines 6 to 13);
  system C libraries still load at run time, as TetaNES shows ([TetaNES README][teta-readme]).
- **Gains:** one toolchain on every host; Miri reaches all Rust code that makes no platform calls
  ([Miri README][miri]);
  no C++ runtime rules on Android; licence tools see every bundled dependency (inference); chd-rs names the same gain,
  that it builds with a Rust compiler alone and no C or C++ toolchain ([chd-rs README][chdrs]).
- **Used by:** no studied emulator in full; [`R1-67`][r67-cmp] records no C library of their own for dust, TetaNES,
  and MartyPC (inference from its silence), though TetaNES loads ALSA and GTK3 ([TetaNES README][teta-readme]).

### 2. Rust with selected C libraries behind thin safe wrappers

- **What:** a few C libraries, each in a `-sys` crate with a `links` key and a safe companion crate,
  built from source by cc or cmake with the target's toolchain, bound by committed bindgen output or by hand,
  and reached only from frontends.
- **Costs:** a C compiler on every host, Visual Studio's terms on Windows, Xcode on Apple, the NDK on Android
  ([Linking and packaging](#linking-and-packaging-on-each-host));
  Miri stops at each call, and the sanitisers are nightly, absent on iOS, and limited on Android
  ([Checking unsafe code](#checking-unsafe-code-across-the-boundary));
  each library's licence and origin are checked by hand ([Provenance](#provenance-and-what-the-tools-cannot-see)).
- **Gains:** mature libraries, which Google's data on code age rates lower risk than new code
  ([Google, 2024][g24]); libraries with no Rust equivalent; the C ABI is stable on every host ([Reference][ref-ext]).
- **Used by:** jgenesis with SDL3 and zstd
  ([jgenesis BUILD.md][jg-build]; [`R2-11`][r211-libs]);
  Android's small daemon with hand-written C wrappers ([Google, 2021][g21]).
  Firefox is the reverse case, a C++ program that links its Rust in ([Firefox build][ff-build]).

### 3. C++ libraries through cxx

- **What:** a C++ library reached through a cxx bridge declared in Rust,
  with C++ shims where the library throws or uses types cxx does not carry.
- **Costs:** a C++ toolchain and runtime on every host, with one STL per Android app ([NDK][ndk-cpp]);
  a C++ exception from a function not declared fallible terminates, and a Rust panic aborts
  ([cxx errors][cxx-result]);
  no optional values, atomically counted Rust pointers, or maps yet, and an author who calls it "early days"
  ([cxx README][cxx-readme]); autocxx, the generator over it, has lost Google's maintenance ([autocxx README][autocxx]).
- **Gains:** signatures checked at build time instead of hand-written unsafe declarations; standard strings, vectors,
  and smart pointers cross without copies ([cxx][cxx]); bindgen alone cannot reach inline functions, template functions,
  or specialisations ([bindgen C++][bg-cpp]).
- **Used by:** Android's Bluetooth stack
  ([Google, 2021][g21]);
  gopher64 instead binds its C++ renderer through generated bindings (inference in [`R1-67`][r67-gop]).

### 4. A separate process or a WebAssembly sandbox for untrusted-input parsers

- **What:** a C or C++ parser runs in a helper process or as WebAssembly inside the app,
  and returns decoded bytes to Rust.
- **Costs:** a second binary or a WebAssembly runtime in every build;
  the FSF says intimate exchange over pipes "could be a basis" for treating the parts as one program
  ([GPL FAQ][gpl-faq], `#MereAggregation`),
  so a helper process is no sure way around the licence test (inference); on iOS no store app may generate code
  ([`R3-01`][r301-rec]), so a Cranelift-based runtime such as Wasmtime needs an interpreter mode there (inference;
  [`R2-01`][r201-gen]).
- **Gains:** a memory-safety flaw in the parser, of the kind the NVD records for zlib and 7-Zip
  ([NVD][nvd-zlib]; [NVD][nvd-7z]), cannot reach the emulator's memory (inference).
- **Used by:** no studied emulator runs code in a separate process
  ([`R2-10`][r210-opts]'s search),
  and no note describes a WebAssembly sandbox
  (searched every note for "WebAssembly" or "wasm" within 80 characters of "sandbox", "isolat", or "plug-in"; no hit).
  The emulators R1-27 found that read IPF load its library separately
  for licence reasons, not isolation ([`R1-27`][r27-legal]).

### Recommendation

The evidence favours option 1 for cores, chip models, and parsers,
option 2 for the few libraries that pass the rule below,
option 3 only where a C++ library's interface is too wide for a C shim, and option 4 held in reserve; the owner decides,
and an ADR on dependencies records it.

The rule for choosing, applied in order:

1. A maintained Rust crate in the open or other tier with a compatible licence is used:
   chd-rs and its pure-Rust backends, `zlib-rs`, `lzma-rust2`, `zrip` or `ruzstd` 0.9.1 or later, naga, `gpu-allocator`,
   egui, iced-x86, and dynasm-rs or Cranelift; `zlib-rs` (Zlib), `ruzstd` (MIT),
   and `gpu-allocator` await the register lines proposed with this note.
2. Cores, chip models, and parsers of untrusted files are Rustalgia's own where no such crate exists
   ([`R2-06`][r206-rec]; [`R2-11`][r211-rec]).
3. A C or C++ library is bound only when nothing in Rust has the quality needed; its licence is permissive or MPL-2.0,
   or GPL-family with its holders' store permission for store builds;
   it is open or other tier with an undisputed origin and no chip ROM data; it is maintained;
   and it is reached from a frontend, not a core.
   Today that admits rcheevos, from a tree without the two `src/rhash` paths the register closes
   ([`R2-14`][r214-impl] already drops encrypted-media hashing);
   libretro.h as the basis of an adapter; SDL 3 on desktops; and paraLLEl-RDP if the N64 is chosen,
   checked out without its submodules, as a host-side renderer beside the core's own model of the chip (inference).
4. It leaves out libchdr, the `blip_buf` crate, emu2413, the Nuked cores in store builds,
   and recompiler libraries in iOS builds.

The binding tools: bindgen run ahead of time with its output committed,
cc or cmake building from source with the target's toolchain,
a C shim of the library's own or Rustalgia's own that catches exceptions, cxx for a wide C++ surface,
and neither autocxx nor crubit.
Every boundary uses the plain C ABI with a panic guard on each export; memory is freed on the side that allocated it;
Android gets one shared library with the static libc++, and iOS one static library.

The licence and provenance checks, before a library enters: a register line; the licence read from the C source files,
not the crate's metadata; the store test; the origin stated and undisputed,
with no chip ROM data and no translation of copyleft code; an entry in a prose third-party inventory, as Dolphin keeps,
naming any store permission; cargo-deny with an allow list and unknown git sources denied;
vendored C as a submodule or under its own `REUSE.toml` table; the Rust side of the boundary fuzzed;
and the Miri gap recorded.
A session that may not read a source never builds a tree that contains it; the guard does not
yet enforce this ([`R4-13`][p413-prov]).

The reasons: copyleft and provenance-questioned libraries are the ones that fail,
and no tool catches them ([Provenance](#provenance-and-what-the-tools-cannot-see)); pure-Rust options now exist for CHD,
compression, shader translation, GPU memory, x86 emission, and tool interfaces
([The candidate libraries](#the-candidate-libraries));
and C brings a toolchain, packaging, and verification cost on every host that pays only where nothing replaces it.

## Implications for Rustalgia

- **The ADR on dependencies** takes the rule, the binding tools,
  and the checks of the [Recommendation](#recommendation),
  including the session rule on building trees with restricted sources.
- **Supply chain ([`R4-13`][n413])** configures cargo-deny with an allow list, denied unknown git sources,
  and checked build dependencies; tracks store permissions by hand, since no SPDX expression carries them;
  lists `links` values as the inventory of native libraries; weighs cargo-vet audits at "safe-to-deploy" for bundled C;
  and watches autocxx's change of hands.
  Its unsafe policy covers FFI wrappers, which Miri cannot check.
- **Workspace and release ([`R4-12`][n412])** plans one C toolchain per host, reads the Visual Studio terms,
  keeps libclang off builders through committed bindings, ships libc++'s notice on Android,
  and lets [`R5-10`][ph5] measure what each C dependency adds to build time.
- **Format readers ([`R2-11`][r211-rec])** stay in Rust: chd-rs with default pure-Rust backends, no libchdr,
  and no C decompressor on the parsing path; [`R5-11`][ph5] fuzzes them first.
- **Chip cores ([`R2-06`][r206-rec])** are Rustalgia's own. ymfm may be bound for chips outside the OPLL family
  once its tables are shown to hold no chip ROM data.
  Teakra, the candidate R2-06 hands on
  (MIT, open, with on-console tests),
  passes the licence and tier tests, but it is C++
  (GitHub's metadata; observed)
  that would sit in a core, so it enters only as a named exception to rule 3
  if the 3DS is chosen, behind a C shim (inference).
  Nuked-OPN2 could be linked in desktop builds only, and only if the owner accepts the correction above;
  band-limited synthesis is written in-house, since the `blip_buf` crate is proposed walled.
- **The binding spike ([`R5-02`][ph5])** compares committed bindgen output with a hand-written C interface,
  and includes the cost of a panic guard per export and of a C++ shim that catches exceptions.

## Open questions

- Does AddressSanitizer instrument Rust and C together on x86_64 Windows,
  where the cc guide and the Unstable Book disagree?
  Only a run can answer it, in [`R4-10`][r410-fuzz]'s CI or [`R5-11`][ph5].
- How much build time does each C dependency add on each target?
  [`R5-10`][ph5] measures it.
- Were libchdr's MAME-derived parts relicensed by their authors?
  Only a reader session or the authors can say; it matters only if the owner wants libchdr in a build.

## Sources

Every outside source was read on 2026-12-04; a commit or crate version fixes its version.

- Notes and documents of this repository: [ADR 0003][adr3], [ADR 0006][adr6], the [register][reg], [`LICENSE`][licence],
  [`LICENSE-EXCEPTIONS`][lic-exc], [`REUSE.toml`][reuse-toml]; [`R0-01`][r01-ai], [`R0-03`][r03-deps],
  [`R0-06`][r06-tool], [`R1-18`][r18], [`R1-27`][r27-legal], [`R1-37`][r37-poor], [`R1-62`][r62-tests],
  [`R1-63`][r63-lic], [`R1-67`][r67-cmp], [`R1-90`][r90-areas], [`R2-01`][r201-gen], [`R2-05`][r205-rdp],
  [`R2-06`][r206-lic], [`R2-10`][r210-cabi], [`R2-11`][r211-libs], [`R2-13`][r213-rec], [`R2-14`][r214-ach],
  [`R3-01`][r301-pack], [`R3-02`][r302-pack], [`R3-04`][r304-native], [`R3-06`][r306-rec], and [`R4-01`][r401-crates].
- The Rust project, stable 1.100.1: the [standard library][std]; [Rustonomicon, FFI][nomicon];
  the Reference on [external blocks][ref-ext], [panic][ref-panic], and [linkage][ref-link];
  the edition guide on [unsafe extern blocks][ed-extern] and [unsafe attributes][ed-attr];
  the Cargo book on [build scripts][cargo-bs], [Cargo home][cargo-home], and [the manifest][cargo-man];
  the rustc book on [platform support][rustc-plat], [windows-msvc][rustc-msvc], [windows-gnu][rustc-gnu],
  [apple-ios][rustc-ios], and [linker-plugin LTO][rustc-lto]; the [Unstable Book, sanitizer][san] (nightly);
  the [rustc-dev-guide][rdg-dbg]; the release posts for [1.71.0][rust-171] and [1.81.0][rust-181];
  [Rust licences][rust-lic]; and, on rust-lang.github.io,
  the rustup book on [Windows][rustup-win] and [MSVC prerequisites][rustup-msvc]
  and the bindgen book on [requirements][bg-req] and [C++][bg-cpp].
- Makers: Android NDK [C++ library support][ndk-cpp]
  (last updated 2026-11-06);
  Android Studio [Debug your app][as-debug] (last updated 2026-12-03); Microsoft Learn [CRT library features][ms-crt]
  (updated 2024-02-02);
  Apple [Placing content in a bundle][apple-bundle], [Third-party SDK requirements][apple-sdk],
  and the [Standard EULA][apple-eula]
  (no date shown);
  Google's security blog posts of [2021-06-08][g21] and [2024-09-25][g24], and its post of [2025-11-13][g25],
  now on blog.google (modified 2026-04-28);
  Firefox source documentation on [Rust and C++ interop][ff-interop] and [Rust in the build][ff-build]
  (no version shown).
- Licences: the [GPL FAQ][gpl-faq] (2026/01/13); the [GNU licence list][gnu-list] (2026/04/22); [LGPL-3.0][lgpl3];
  SPDX 3.29.0 [LGPL-2.1-only][lgpl21], [LLVM exception][llvm-exc], and [exceptions][spdx-exc]; [MPL-2.0][mpl];
  the [FSF blog of 26 May 2010][fsf-2010]; [REUSE 3.3][reuse]; the cargo-deny book on [licences][deny-lic],
  [their configuration][deny-cfg], and [sources][deny-src]
  (crate 0.22.3); the [cargo-about book][about] (0.9.3); the cargo-vet [book][vet] and [criteria][vet-crit].
- Open-tier files, pinned: [Dolphin licences][dol-lic]; TetaNES [README][teta-readme] and [deny.toml][teta-deny];
  [jgenesis BUILD.md][jg-build]; [chd-rs README][chdrs]; [dynarmic README][dynarmic]
  (Azahar's fork); [libretro.h][libretro-h].
  Registered as other, pinned: the [Miri README][miri], [cbindgen docs][cbindgen-docs],
  and [cargo-ndk README][cargo-ndk]; and the [Dear ImGui README][imgui].
- Walled prose, through the prose filter: [libchdr][libchdr] README and licence and its [commit list][libchdr-log];
  [Nuked-OPN2 README][nuked] and [licence][nuked-lic]; MAME's [announcement][mame-news] and [legal page][mame-legal].
- Prose of sources proposed for the register, on the default branch: the [cxx][cxx-readme], [autocxx][autocxx],
  and [crubit][crubit] READMEs; the [cxx guide][cxx] and its [errors page][cxx-result]; the [VMA README][vma],
  [glslang licence][glslang], [SPIRV-Cross README][spvc], [xbyak README][xbyak], and [VIXL README][vixl].
  Hosts proposed with them were read as prose through the filter.
- Records: [crates.io][crates] for each crate named, among them [`ymfm-sys`][ymfm-sys], [`blip_buf`][blip-crate],
  [`emu198x-yamaha-ym2612`][emu198x], and [`gme-ym2612-mame`][gme-mame];
  docs.rs for [cc 1.13.0][cc-docs] and [cmake 0.1.58][cmake-docs]; NVD records for [CVE-2022-37434][nvd-zlib],
  [CVE-2024-11477][nvd-7z], and [CVE-2023-4863][nvd-webp];
  the arXiv abstract of [McCormack, Sunshine, and Aldrich][arxiv], version 8.

[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[licence]: ../../../../LICENSE
[lic-exc]: ../../../../LICENSE-EXCEPTIONS
[reuse-toml]: ../../../../REUSE.toml
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r01-ai]: ../policy/R0-01-clean-room-policy.md#when-ai-agents-read-and-write
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r03-user]: ../policy/R0-03-licence-strategy.md#the-user-product-clause
[r03-nolic]: ../policy/R0-03-licence-strategy.md#test-suites-with-no-licence
[r06-tool]: ../policy/R0-06-provenance-controls.md#what-this-repositorys-controls-cover
[r18]: ../systems/sony/R1-18-playstation-1-family.md
[r27-legal]: ../systems/other/R1-27-home-computers-family.md#legal-exposure
[r90-areas]: ../synthesis/R1-90-functional-area-map.md#the-functional-areas
[r201-gen]: ../techniques/R2-01-cpu-execution.md#rust-code-generators-and-executable-memory
[r205-rdp]: ../techniques/R2-05-video-3d.md#rasterising-in-compute-parallel-rdp
[r205-legal]: ../techniques/R2-05-video-3d.md#legal-and-provenance-findings
[r206-lic]: ../techniques/R2-06-audio.md#licences-and-provenance-of-sound-cores
[r206-rec]: ../techniques/R2-06-audio.md#recommendation
[r206-chip]: ../techniques/R2-06-audio.md#native-rate-chip-models-and-how-exact-they-are
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-bind]: ../techniques/R2-10-core-and-frontend.md#binding-tools-and-their-licences
[r210-cabi]: ../techniques/R2-10-core-and-frontend.md#4-a-c-abi-of-rustalgias-own
[r210-opts]: ../techniques/R2-10-core-and-frontend.md#options-and-trade-offs
[r211-libs]: ../techniques/R2-11-media-formats.md#rust-and-c-libraries-and-their-licences
[r211-rec]: ../techniques/R2-11-media-formats.md#recommendation
[r211-arch]: ../techniques/R2-11-media-formats.md#archives-compression-and-their-terms
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r214-ach]: ../techniques/R2-14-debugging-and-tools.md#achievements-rcheevos-and-what-a-host-supplies
[r214-impl]: ../techniques/R2-14-debugging-and-tools.md#implications-for-rustalgia
[r301-pack]: ../hosts/R3-01-ios-execution.md#rust-on-ios-targets-and-packaging
[r301-rec]: ../hosts/R3-01-ios-execution.md#recommendation
[r302-pack]: ../hosts/R3-02-ios-platform.md#devices-the-rust-toolchain-and-packaging
[r304-native]: ../hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-audio]: ../hosts/R3-04-android-platform.md#rust-audio-crates-and-two-emulators-audio-and-input
[r306-rec]: ../hosts/R3-06-android-distribution.md#recommendation
[r401-crates]: R4-01-rust-core-architecture.md#crates-features-and-targets
[r37-poor]: ../../emulators/nintendo/R1-37-panda3ds.md#what-works-poorly
[r62-tests]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[r63-lic]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-licence-of-the-header
[r63-scope]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#scope
[r67-gop]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-rbng]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-poor]: ../../emulators/multi-system/R1-67-rust-emulators.md#what-works-poorly
[std]: https://doc.rust-lang.org/stable/std/
[nomicon]: https://doc.rust-lang.org/nomicon/ffi.html
[ref-ext]: https://doc.rust-lang.org/reference/items/external-blocks.html
[ref-panic]: https://doc.rust-lang.org/reference/panic.html
[ref-link]: https://doc.rust-lang.org/reference/linkage.html
[ed-extern]: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-extern.html
[ed-attr]: https://doc.rust-lang.org/edition-guide/rust-2024/unsafe-attributes.html
[cargo-bs]: https://doc.rust-lang.org/cargo/reference/build-scripts.html
[cargo-home]: https://doc.rust-lang.org/cargo/guide/cargo-home.html
[cargo-man]: https://doc.rust-lang.org/cargo/reference/manifest.html
[rustc-plat]: https://doc.rust-lang.org/rustc/platform-support.html
[rustc-msvc]: https://doc.rust-lang.org/rustc/platform-support/windows-msvc.html
[rustc-gnu]: https://doc.rust-lang.org/rustc/platform-support/windows-gnu.html
[rustc-ios]: https://doc.rust-lang.org/rustc/platform-support/apple-ios.html
[rustc-lto]: https://doc.rust-lang.org/rustc/linker-plugin-lto.html
[san]: https://doc.rust-lang.org/nightly/unstable-book/compiler-flags/sanitizer.html
[rdg-dbg]: https://rustc-dev-guide.rust-lang.org/debugging-support-in-rustc.html
[rust-171]: https://blog.rust-lang.org/2023/07/13/Rust-1.71.0/
[rust-181]: https://blog.rust-lang.org/2024/09/05/Rust-1.81.0/
[rust-lic]: https://www.rust-lang.org/policies/licenses
[rustup-win]: https://rust-lang.github.io/rustup/installation/windows.html
[rustup-msvc]: https://rust-lang.github.io/rustup/installation/windows-msvc.html
[bg-req]: https://rust-lang.github.io/rust-bindgen/requirements.html
[bg-cpp]: https://rust-lang.github.io/rust-bindgen/cpp.html
[cbindgen-docs]: https://github.com/mozilla/cbindgen/blob/2b757a22bab77981e5d414d554db7a5d6109e727/docs.md
[cxx]: https://cxx.rs/
[cxx-result]: https://cxx.rs/binding/result.html
[cxx-readme]: https://github.com/dtolnay/cxx/blob/master/README.md
[autocxx]: https://github.com/google/autocxx/blob/main/README.md
[crubit]: https://github.com/google/crubit/blob/main/README.md
[cc-docs]: https://docs.rs/cc/1.13.0/cc/
[cmake-docs]: https://docs.rs/cmake/0.1.58/cmake/
[cargo-ndk]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/README.md
[crates]: https://crates.io/
[ndk-cpp]: https://developer.android.com/ndk/guides/cpp-support
[as-debug]: https://developer.android.com/studio/debug
[ms-crt]: https://learn.microsoft.com/en-us/cpp/c-runtime-library/crt-library-features
[apple-bundle]: https://developer.apple.com/documentation/bundleresources/placing-content-in-a-bundle
[apple-sdk]: https://developer.apple.com/support/third-party-SDK-requirements/
[apple-eula]: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
[g21]: https://security.googleblog.com/2021/06/rustc-interop-in-android-platform.html
[g24]: https://security.googleblog.com/2024/09/eliminating-memory-safety-vulnerabilities-Android.html
[g25]: https://blog.google/security/rust-in-android-move-fast-fix-things/
[ff-interop]: https://firefox-source-docs.mozilla.org/writing-rust-code/cpp-interop.html
[ff-build]: https://firefox-source-docs.mozilla.org/build/buildsystem/rust.html
[miri]: https://github.com/rust-lang/miri/blob/1701b5e1c9914855de3e98e1ce5c4a1bbe8e78d8/README.md
[arxiv]: https://arxiv.org/abs/2404.11671
[nvd-zlib]: https://nvd.nist.gov/vuln/detail/CVE-2022-37434
[nvd-7z]: https://nvd.nist.gov/vuln/detail/CVE-2024-11477
[nvd-webp]: https://nvd.nist.gov/vuln/detail/CVE-2023-4863
[gpl-faq]: https://www.gnu.org/licenses/gpl-faq.html
[gnu-list]: https://www.gnu.org/licenses/license-list.html
[lgpl3]: https://www.gnu.org/licenses/lgpl-3.0.txt
[lgpl21]: https://spdx.org/licenses/LGPL-2.1-only.json
[llvm-exc]: https://spdx.org/licenses/LLVM-exception.json
[spdx-exc]: https://spdx.org/licenses/exceptions.json
[mpl]: https://www.mozilla.org/media/MPL/2.0/index.txt
[fsf-2010]: https://www.fsf.org/blogs/licensing/more-about-the-app-store-gpl-enforcement
[deny-lic]: https://embarkstudios.github.io/cargo-deny/checks/licenses/index.html
[deny-cfg]: https://embarkstudios.github.io/cargo-deny/checks/licenses/cfg.html
[deny-src]: https://embarkstudios.github.io/cargo-deny/checks/sources/cfg.html
[about]: https://embarkstudios.github.io/cargo-about/
[vet]: https://mozilla.github.io/cargo-vet/
[vet-crit]: https://mozilla.github.io/cargo-vet/audit-criteria.html
[reuse]: https://reuse.software/spec-3.3/
[libchdr]: https://github.com/rtissera/libchdr/blob/72db197125ab29f1ef3bec4066884ec0e10851c8/README.md
[libchdr-log]: https://github.com/rtissera/libchdr/commits/72db197125ab29f1ef3bec4066884ec0e10851c8
[mame-news]: https://www.mamedev.org/?p=422
[mame-legal]: https://www.mamedev.org/legal.html
[dol-lic]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Externals/licenses.md
[teta-readme]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/README.md
[teta-deny]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/deny.toml
[jg-build]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/BUILD.md
[chdrs]: https://github.com/SnowflakePowered/chd-rs/blob/c152b6c672d6da4c8ff67512633f91e5e2b99bf5/README.md
[nuked]: https://github.com/nukeykt/Nuked-OPN2/blob/335747d78cb0abbc3b55b004e62dad9763140115/README.md
[nuked-lic]: https://github.com/nukeykt/Nuked-OPN2/blob/335747d78cb0abbc3b55b004e62dad9763140115/LICENSE
[ymfm-sys]: https://crates.io/crates/ymfm-sys
[emu198x]: https://crates.io/crates/emu198x-yamaha-ym2612
[gme-mame]: https://crates.io/crates/gme-ym2612-mame
[blip-crate]: https://crates.io/crates/blip_buf
[imgui]: https://github.com/ocornut/imgui/blob/9b0df6c9b64b125db21dc9276cb502eae8fd7302/docs/README.md
[vma]: https://github.com/GPUOpen-LibrariesAndSDKs/VulkanMemoryAllocator/blob/HEAD/README.md
[glslang]: https://github.com/KhronosGroup/glslang/blob/HEAD/LICENSE.txt
[spvc]: https://github.com/KhronosGroup/SPIRV-Cross/blob/HEAD/README.md
[xbyak]: https://github.com/herumi/xbyak/blob/HEAD/readme.md
[vixl]: https://github.com/Linaro/vixl/blob/HEAD/README.md
[dynarmic]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/README.md
[libretro-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[r410-fuzz]: R4-10-testing.md#fuzzing-engines-and-continuous-services
[n412]: R4-12-workspace-and-releases.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
[p413-prov]: R4-13-supply-chain-msrv-unsafe.md#provenance-crates-the-register-and-the-guard
