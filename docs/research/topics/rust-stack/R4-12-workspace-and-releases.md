---
title: Workspace layout, build times, and release engineering
roadmap_item: R4-12
status: approved
date: 2026-12-07
---

# Workspace layout, build times, and release engineering

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Cargo workspaces: members, inheritance, and lints](#cargo-workspaces-members-inheritance-and-lints)
  - [Resolvers and feature unification](#resolvers-and-feature-unification)
  - [How the Rust emulators lay out their workspaces](#how-the-rust-emulators-lay-out-their-workspaces)
  - [Where build time goes](#where-build-time-goes)
  - [Linkers, debug information, and profiles](#linkers-debug-information-and-profiles)
  - [Nightly levers and caching](#nightly-levers-and-caching)
  - [Version schemes and release cadence](#version-schemes-and-release-cadence)
  - [Release notes, integrity, and artefacts](#release-notes-integrity-and-artefacts)
  - [Updaters by host](#updaters-by-host)
  - [iOS builds: XCFramework, symbols, and size](#ios-builds-xcframework-symbols-and-size)
  - [Android builds: Gradle, the NDK, and symbols](#android-builds-gradle-the-ndk-and-symbols)
  - [Store uploads and release tools](#store-uploads-and-release-tools)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [Layout 1: many small crates, as R4-01 shapes them](#layout-1-many-small-crates-as-r4-01-shapes-them)
  - [Layout 2: few large crates](#layout-2-few-large-crates)
  - [Cadence 1: numbered development builds plus tagged releases](#cadence-1-numbered-development-builds-plus-tagged-releases)
  - [Cadence 2: tagged releases only](#cadence-2-tagged-releases-only)
  - [Tooling 1: cargo-dist and release-plz](#tooling-1-cargo-dist-and-release-plz)
  - [Tooling 2: hand-written release workflows](#tooling-2-hand-written-release-workflows)
  - [Mobile 1: builds driven from Cargo](#mobile-1-builds-driven-from-cargo)
  - [Mobile 2: builds driven from Gradle and Xcode](#mobile-2-builds-driven-from-gradle-and-xcode)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should lay out its Cargo workspace, keep its builds fast,
and produce releases for every host: Windows, macOS, Linux, Android, and iOS.

The answer the evidence favours is one virtual workspace with resolver 3,
crates grouped in folders as [`R4-01`][r401-rec] shapes them, every shared setting, dependency,
and lint declared once at the root, and nothing published to crates.io.
Builds stay on stable Rust, link with LLD where it is the default,
carry line tables in development and in the libraries shipped to Android and iOS,
and are watched per crate with Cargo's timings report before any crate is split.
Releases use one `0.y.z` version for the whole application, a numbered development build for every merge to `main`,
stable releases cut by hand as immutable GitHub releases with digests, source archives, and symbols,
and hand-written workflows in which Cargo builds the Rust libraries while Gradle and Xcode package, sign, and upload.

Three points matter most to Rustalgia.
Cargo unifies features over whatever is selected,
so building one system alone and building the whole workspace can give shared dependencies different feature sets,
and so extra builds (inference from cargo-hakari; [`R5-10`][ph5] measures how far Rust 1.100 reduces this);
per-system features in the adapters and a CI check of each feature alone keep that under control.
The release tools built for Rust libraries fit an emulator poorly:
release-plz finds the next version by comparing with crates.io, and cargo-dist ships no app bundle, disk image,
AppImage, or Flatpak (inference from their documents).
And the mobile builds hinge on details that fail silently: two NDK selectors that can disagree,
a Gradle plugin whose Cargo profile defaults to debug,
and symbols that Cargo can strip before Android or Xcode collects them.

The note recommends the layout, the version scheme, and the release pipeline; the owner decides,
and an ADR on versioning follows.

## Scope

- Question: how should Rustalgia lay out its workspace, keep builds fast, and produce releases for every host?
- Covered: workspace structure, inheritance, lints, resolvers, and feature unification; where build time goes,
  with linkers, debug information, profiles, nightly levers, and caching; version schemes, release cadence,
  release notes, artefacts, integrity, and updaters; mobile builds, symbols, size, and store uploads.
  Left to other items: the CI matrix and runners ([`R4-11`][r411]); the minimum Rust version, dependency licences,
  and supply chain ([`R4-13`][n413]); every measurement ([`R5-04`, `R5-08`, `R5-10`][ph5]).
- Builds on the approved notes by link and does not repeat them:
  above all [`R4-01`][r401-rec] for the crate shape and profiles and [`R2-10`][r210-rec] for the single workspace;
  [`R1-91`][r91-rel] and [`R1-92`][r92-host] for release patterns and hosts; [`R0-03`][r003-gpl] for the GPL duty;
  and the platform and emulator studies listed in Sources, whose Scopes give their sources, tiers, and closed parts.
- Outside sources, read on 2026-12-05 by tier under [ADR 0006][adr6] and the [register][reg]:
  open-tier files of nine emulators, pinned and described at the level of parts; release metadata;
  makers' documentation; and other-tier prose, some from sources proposed for the register (all listed in Sources).
  No walled source bears on this question, so no reader session was used.
- Versions: Rust 1.100.1 of 2026-11-27 is the current stable
  and the Cargo Book's unstable chapter records stabilisations to 1.100; Android Gradle plugin 9.5;
  App Store Connect API 4.6.1; Xcode 26 and the iOS 26 SDK as the upload floor ([`R3-03`][r303-rev]).
  Apple and GitHub pages show no version and rest on the date read;
  Google's pages give their own "last updated" dates in Sources.
- Blocks and gaps (research log): the guard refused repository metadata for sccache, Sparkle, and fastlane,
  which are not in the register, so their READMEs are cited on the default branch; the survey's full PDF,
  the Rust performance dashboard, and mold's benchmark data were not opened.
- Not examined: every path the register closes in the nine repositories whose files were read,
  written here as the register writes them: jgenesis's `backend/s32x-core/src/bootro*`,
  `backend/snes-core/src/apu/bootro*`, and `cheats` folders; TetaNES's `tetanes-core/test_roms` and `vendored`;
  MartyPC's `install/media/roms` and `microcode` folders; rustboyadvance-ng's `core/src/bios` and `core/benches/roms`;
  dust's `core/src/cpu/hle_bios`; PCSX2's `pcsx2/iopbios` and `pcsx2/ps2/biostools`; PPSSPP's `core/hle`, `ext/libkirk`,
  and `android/debug.keystore`; and Dolphin's `source/core/core/ios`, `source/core/core/hle`, `data/sys/gc`,
  and `data/sys/wii`.
  Only manifests, release workflows, one changelog, build guides, updater files,
  and the update lines of PPSSPP's `Core/Config.cpp` were opened;
  no range inside an opened file was skipped under the hazard rule.
- How claims were checked: four gatherers, a writer from their reports, three verifiers, and a fix pass.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one, a count on a pinned file, or a calculation.

## Findings

### What the approved notes already settle

[`R4-01`][r401-rec] recommends the crate shape: a contract crate, processor and chip crates,
one system crate per system, recompiler crates outside the systems, settings crates with serde behind a feature,
adapters, and test crates; Cargo features for integrations and hardware only, with accuracy levels as run-time settings.
Its [Implications][r401-impl] hand this note the profiles
(development at optimisation level 1, thin LTO for everyday release, a distribution profile with full LTO and one unit,
an unwinding profile for C-ABI and libretro builds) and the rule that build time is watched per crate
before crates are split.
[`R2-10`][r210-ver] adds that one workspace absorbs contract changes in a single commit
(inference in `R2-10`),
and that no Rust emulator studied enforces the rule keeping host crates out of a core ([`R2-10`][r210-host]).

[`R3-01`][r301-rust] puts every core and the glue for iOS into one static library, packed as an XCFramework on macOS
(inference in `R3-01`).
[`R3-04`][r304-glue] names cargo-ndk and Mozilla's Gradle plugin as the Android glue, and [`R3-06`][r306-impl],
[`R3-07`][r307-impl], [`R3-08`][r308-impl], and [`R3-12`][r312-mac] list each host's release duties:
pinned toolchains and version codes that never collide across routes on Android,
a Flathub app ID and AppImage with zsync on Linux, remote signing with timestamps on Windows,
and notarisation in CI on macOS.
[`R0-03`][r003-gpl] finds that a source archive of the same commit beside each binary meets GPL-3.0's source duty,
and that public nightly builds need matching source too
(inference in `R0-03`); [`R2-08`][r208-rec] recommends a keyed state format with its own version and conversion steps.
[`R1-91`][r91-rel] records that numbered releases slow or stop while commits continue (inference in `R1-91`).

### Cargo workspaces: members, inheritance, and lints

The [Cargo Book's workspace chapter][cargo-ws] sets the ground rules.
A workspace shares one lock file and one output directory, and profiles and patches are read only from the root.
A virtual manifest, with no package of its own, suits a project with no primary package but must set its resolver,
because there is no edition to infer it from.
Members can be listed as globs over a folder, which the book says "minimizes churn in maintaining the members list",
and `default-members` decides what a bare command at the root builds; a virtual workspace with none builds everything.

Members inherit package keys one by one from `workspace.package`: version, edition, licence, repository, `rust-version`,
and others.
`workspace.dependencies` holds one entry per crate;
a member may add features or make it optional but may not change its version
([specifying dependencies][cargo-deps], "Inheriting a dependency from a workspace").
`workspace.lints` applies only to members that opt in,
and Cargo's own lint for a missing opt-in exists because "Many people mistakenly think
that workspace.lints is implicitly inherited when it is not." ([Cargo lints][cargo-lints]).
Lint tables take a priority, so a group can be set low and single lints raised or lowered ([manifest][cargo-man]).
Cargo's lint system was stabilised in Rust 1.100
([unstable chapter][cargo-unstable]),
with lints for unused dependencies, which "Slows down compilation time", and for workspace entries no member inherits
([Cargo lints][cargo-lints]).
The pages read do not say whether a member that inherits workspace lints can add lints of its own
(searched the manifest page's lints section and the workspace page's lints table).

On publishing, crates.io refuses a package with path-only dependencies,
and `path` plus `version` uses the local copy in development and the registry copy once published
([specifying dependencies][cargo-deps]).
`publish = false` keeps a crate off every registry ([manifest][cargo-man]).
A publish "is generally permanent": "The version can never be overwritten, and the code cannot be deleted";
yanking only stops new users ([publishing][cargo-pub]).
The name `rustalgia` was free on crates.io when its API was queried ([crates.io API][crates-rustalgia]; research log).

### Resolvers and feature unification

Resolver 3 is the default for edition 2024 and needs Rust 1.84;
it differs from resolver 2 only in avoiding dependency versions whose declared minimum Rust is newer than the project's,
and only the root's setting counts ([resolver][cargo-resolver], "Resolver versions"; [Edition Guide][ed-resolver]).
Resolver 2 stops unifying features across target-specific dependencies for targets not built,
build dependencies and procedural macros against normal ones,
and development dependencies unless a target needing them is built;
the cost is that a dependency can be built more than once with different features ([features][cargo-feat]).

Cargo merges the features of every package selected for the current build.
An unstable option would merge across the whole workspace instead, but it needs nightly
([unstable chapter][cargo-unstable], "feature unification"; [build performance guide][cargo-perf]).
So building one system crate alone and then the whole workspace can give a shared dependency two feature sets,
and the cargo-hakari documentation says a changed feature set rebuilds "every package that directly
or transitively depends on" it ([cargo-hakari 0.9.39][hakari]). cargo-hakari answers this with a generated crate
that depends on every third-party crate built in more than one way, with the union of its features;
its maker claims gains of up to 1.7 times overall on workspaces with several hundred third-party dependencies,
and states as drawbacks a slower first build and crates
that silently rely on features the generated crate turns on. jgenesis, the largest of the Rust emulators by member count
(46 in [`R1-67`][r67]),
has about 60 third-party entries in its workspace table
([root manifest][jg-root], lines 16 to 85; counted),
well below that scale, so the gain at Rustalgia's size is unmeasured (inference).

The book warns that feature combinations grow exponentially,
that tests run with default features only unless a project chooses otherwise,
and that mutually exclusive features are to be avoided ([features][cargo-feat]). [cargo-hack][cargo-hack] 0.6.47 runs a
command for each feature or for a bounded powerset, and its README advises dropping development dependencies when
checking features.

### How the Rust emulators lay out their workspaces

Six root manifests were read at pinned commits; the table is built for this note
(observed in each manifest; [`R1-67`][r67] gives member counts).

| Project | Members | Resolver | Shared tables | Notes |
|---|---|---|---|---|
| [jgenesis][jg-root] | five folder globs | 3 | version, dependencies, lints | GUI crate as default member |
| [TetaNES][teta-root] | four | 2, set by hand | package, dependencies, lints | core published, own version |
| [MartyPC][marty-root] | two globs | 2 | package, third-party dependencies | forks pinned to git branches |
| [rustboyadvance-ng][rbng-root] | nine listed | 1 | none | WebAssembly, JNI, libretro members |
| [dust][dust-root] | eight listed | 2 | none | five renderer crates |
| [GameRoy][gr-root] | root package plus six | 2 | package | four crates patched to git forks |

jgenesis lists every internal crate by path alone in its dependency table
(lines 87 to 133),
so none can be published as is (inference),
and its native frontend depends on all nine cores and all seven settings crates without features
([native driver manifest][jg-driver], lines 13 to 30), so every native build compiles every core.
Its settings crates expose serde and clap as optional features
([genesis-config][jg-config], lines 6 to 19),
and its lint table sets Clippy's `all` and `pedantic` groups at low priority with about twenty lints allowed
(root, lines 174 to 226; observed).
TetaNES versions its core apart from the application,
keeps its internals behind an unstable feature "Not covered by semantic versioning",
and declares a minimum Rust only on the core and the libretro crate, not on the application
([core manifest][teta-core], lines 1 to 34; [libretro manifest][teta-lr], line 6).
With a virtual manifest, TetaNES's explicit resolver 2 leaves the minimum-version fallback off despite its 2024 edition,
and rustboyadvance-ng's resolver 1 lets features that its WebAssembly and Android members ask
for reach desktop artefacts whenever the workspace is built together,
and unifies target-specific dependencies across targets
(inference from the [resolver][cargo-resolver] and [features][cargo-feat] chapters;
its only default member is the SDL2 frontend).
Profile overrides cannot set panic or LTO,
and a generic from another crate is optimised with the settings of the crate that instantiates it
([profiles][cargo-prof], "Overrides and generics");
so raising the level of a processor crate generic over its bus does nothing for the system crate
that uses it (inference).

### Where build time goes

The 2025 Rust compiler performance survey, of more than 3,700 responses,
found that 55% wait more than ten seconds for an incremental rebuild of their worst project ([survey results][survey]).
It names three causes: a change to one workspace crate recompiles every crate that depends on it;
linking is always redone from scratch; and parts of a crate's own rebuild, derive expansion among them, are not cached.
`cargo check` and `cargo build` do not share results.
The remedies used most were fewer dependencies and features and splitting large crates;
the most common one that needs no code change was another linker; almost 42% had tried none.

So a contract crate under every core is the costliest to edit, and keeping it small and stable saves rebuilds
(inference from the survey and [`R4-01`][r401-rec]).
jgenesis keeps its settings types in separate crates so that their derives re-run only when settings change
([`ARCHITECTURE.md`][jg-arch], line 22).
Cargo's [timings report][cargo-timings] draws each unit over time and shows which units wait on which,
so the critical path of the crate graph is visible,
and it advises improving a crate that many others wait on. [cargo-llvm-lines][llvm-lines] counts LLVM IR per generic
function, but credits a generic to the crate that uses it, so for Rustalgia it is run on each system crate (inference).
The [Performance Book][perf-compile] says generic functions instantiated many times are often the largest source of LLVM
IR, and that the gains from shrinking them are usually small but sometimes large.
None of jgenesis, TetaNES, or MartyPC publishes a build-time figure in the prose and manifests searched
(their READMEs, build guides, and manifests at the commits cited; research log),
so [`R4-01`][r401-rec]'s open question on monomorphisation stands for [`R5-04`][ph5].

### Linkers, debug information, and profiles

Rust 1.90.0 made LLD the default linker on `x86_64-unknown-linux-gnu` ([Rust 1.90.0][rust190]).
The background post measured ripgrep in debug mode: linking an incremental rebuild became seven times faster,
a 40% cut end to end, and a clean debug build 20% faster ([LLD post][lld-post]; machine not stated).
That puts linking at about 47% of the rebuild before the change
(calculated: a fraction L that falls to L/7 saves 6L/7 = 0.40, so L is about 0.47), matching the post's "roughly half".
Other Linux targets keep the system linker
([build performance guide][cargo-perf]), so an ARM64 Linux runner does not get LLD by default (inference).
The [Performance Book][perf-build] says lld is not the Windows default, mold and wild are Linux only,
and macOS needs no other linker; [mold's README][mold] claims large gains over lld on C++ programs,
and [wild's README][wild] lists Mach-O and Windows as future work (vendor statements, not checked).
None of jgenesis, TetaNES, or MartyPC selects a linker (observed).

Cargo's dev profile carries full debug information;
the Performance Book puts turning it off at up to 20 to 40% of build time,
with line tables only keeping most of the gain ([Performance Book][perf-build]).
The [build performance guide][cargo-perf] recommends line tables for workspace members, none for dependencies,
and a separate profile for debugging sessions; the [profiles chapter][cargo-prof] now lists a built-in debug profile
(observed; the release that added it was not checked).
Build scripts and procedural macros compile unoptimised by default; jgenesis raises them to level 1,
and to 3 in its dev-fast profile ([root manifest][jg-root], lines 135 to 156),
whose faster rebuilds and release-lto's "much longer compile times" its build guide states without figures
([`BUILD.md`][jg-build], lines 62 and 68);
MartyPC optimises all dependencies at level 3 in development ([root manifest][marty-root], lines 170 to 171).
Optimising dependencies costs time once per clean build, since registry crates are not compiled incrementally
([profiles][cargo-prof], "incremental"), but generic code still compiles in the using crate (inference).

### Nightly levers and caching

From nightly-2026-11-14 the parallel front end is on by default at two threads, on nightly only.
On the project's suite at eight threads, from-scratch check fell 44% and debug builds 36% on average,
but incremental rebuilds gained only 3 to 5%, and a whole-graph check of the cargo crate fell from 36.7 s to 30.8 s
([parallel front end post][par-post]), a 16% cut (calculated).
The post lists output that may not be reproducible and memory that grows with threads.
TetaNES pins an undated nightly with eight front-end threads
([toolchain file][teta-tc], lines 1 to 5; [Cargo configuration][teta-cfg], lines 1 to 10),
so its builds move under it (inference).

The [Cranelift back end][cranelift] ships with nightly for Linux, macOS, and x86-64 Windows;
it supports architecture SIMD intrinsics only in part, and unwinding only experimentally and not on Windows or macOS.
The [build performance guide][cargo-perf] warns that its slower output can lengthen test runs,
and jgenesis says most of its emulators are "unusably slow without optimizations"
([root manifest][jg-root], line 144),
so Cranelift helps library edits and unit tests more than playable builds (inference).

[sccache][sccache] caches compiler output locally or in cloud storage,
but its README says "Crates that invoke the system linker cannot be cached.", which covers binaries, dynamic libraries,
and procedural macros, and it skips incrementally compiled crates by default.
So it serves clean CI builds of dependencies and gives little to the edit loop (inference).
The survey suggests, from repeated open answers,
that target folders too large for CI cache limits may explain why many skip CI caching ([survey results][survey]).
Rust 1.100.0 changed the build folder layout, applying the build-configuration hash to all content,
to address extra and missed rebuilds when configurations such as features differ or worktrees share a folder
([Rust 1.100.0][rust1100]).

### Version schemes and release cadence

[Semantic Versioning 2.0.0][semver-org] sets version zero aside for initial development, when anything can change.
Cargo's SemVer guide treats a change in `y` of `0.y.z` as a major release
([Cargo SemVer guide][cargo-semver]),
and leaves an application to decide whether and how to keep a SemVer contract with its users.
The studied projects use six schemes (from the notes and release lists cited):

| Scheme | Project | Cadence |
|---|---|---|
| `0.y.z`, one workspace version | [jgenesis][jg-rel] | 39 releases in 39 months ([`R1-91`][r91-rel]) |
| semantic, patch number per merge | [PCSX2][pcsx2-rel] | 211 builds in 95 days, stable by hand |
| integer stable tags beside a replaced `nightly` | [ares][ares-rel], [bsnes][bsnes-rel] | ares: eight in 19 months |
| year and month | Dolphin ([`R1-53`][r53]) | ten in 27 months, after none for eight years |
| four-digit series with point releases | [Azahar][azahar-rel] | alphas and release candidates first |
| commit counter | DuckStation ([`R1-40`][r40]) | 27 releases in 2026 |

PCSX2's workflow bumps the patch number of the last tag on every push to `master`, builds every host into a draft,
and publishes it; a stable release is a manual run with a chosen tag
([release workflow][pcsx2-wf], lines 1 to 86 and 188 to 240; observed).
Its development line runs one minor version ahead of stable: v2.9.211 of 2026-12-04 beside stable v2.8.2 of 2026-09-04,
about 2.2 builds a day (calculated from the release dates).
PPSSPP's builds carry a version string from git, the last tag and the hash, which its update check compares
([`Config.cpp`][ppsspp-cfg], lines 2243 to 2264; observed).
ares replaces its `nightly` assets in place,
so a user cannot name the build they ran unless the version string carries the commit (inference).

### Release notes, integrity, and artefacts

jgenesis keeps a hand-written changelog with new features, improvements, and fixes per release,
entries for one console tagged with it
([`CHANGELOG.md`][jg-log], lines 1 to 30; observed);
PCSX2's development notes are lists of merged pull request titles
([PCSX2][pcsx2-rel] releases, v2.9.211; observed),
and DuckStation's of commit titles ([`R1-40`][r40]). [git-cliff][git-cliff] builds a changelog from Conventional
Commits, which Rustalgia's pull request titles follow, so a generated draft can be edited into user-facing notes
(inference).

Since 2025-06-03 GitHub computes a SHA-256 digest for every uploaded release asset
([GitHub changelog][gh-digest]);
[mGBA][mgba-rel]'s 0.10.4 and 0.10.5 assets, uploaded earlier, mostly have none (observed).
Immutable releases lock the tag and assets once published, block reuse of the tag, and add an attestation of tag,
commit, and assets ([immutable releases][gh-immut]); the auto-generated source archives cannot be verified,
because they are made only when requested ([verifying releases][gh-verify]).
So [`R0-03`][r003-gpl]'s source archive is best attached as an asset with its own digest (inference).
PCSX2 2.8.2 and Azahar 2127.1 are immutable; ares v148, PPSSPP v1.20.4, jgenesis v0.15.1, and melonDS 1.1 are not
(release metadata; observed).
A release takes up to 1,000 assets, each under 2 GiB ([about releases][gh-releases]).
Names vary: melonDS 1.1 puts the version in every asset name where 1.0 did not, jgenesis mixes hyphens and underscores,
ares ships symbol archives and a source archive without a version in the name,
and PPSSPP attaches its own source archive
([melonDS][melonds-rel], [jgenesis][jg-rel], [ares][ares-rel], and [PPSSPP][ppsspp-rel] releases; observed).

### Updaters by host

Dolphin's updater, on Windows and macOS only, offers dev, beta, and stable tracks;
a separate program waits for Dolphin to quit, checks the signatures of the current and new manifests,
applies only changed files, checks each file's hash, and restarts it if the user chose to update at once
([update overview][dolphin-upd], lines 6 to 93).
The check names track, commit, and platform, and a build made without a track never checks
([`AutoUpdate.cpp`][dolphin-au], lines 150 to 260; [`MainSettings.cpp`][dolphin-ms], lines 521 to 526; observed).
PCSX2's updater picks the asset for the processor's instruction set and, on Linux, works only from the AppImage;
no check of a signature or checksum on the download was found in its dialog
(searched [`AutoUpdaterDialog.cpp`][pcsx2-upd] for hash, signature, and verify terms;
its separate Windows updater was not read).
PPSSPP only shows a notice, every fifth run, from a file fetched over plain HTTP
([`Config.cpp`][ppsspp-cfg], lines 2235 to 2333).

On macOS, [Sparkle][sparkle] 2 verifies EdDSA signatures and Apple code signing, supports channels, phased rollout,
and delta updates, and its 2.x branch needs macOS 12 or later
(2.9.6 runs on 10.13);
its [documentation][sparkle-docs] asks for keys kept off the update server and offers signed feeds.
Its [licence][sparkle-lic] is MIT with permissive bundled parts.
[Tauri's updater][tauri-upd] refuses unsigned updates,
and losing the key means "you will NOT be able to publish new updates to the users that have the app already installed".
[Velopack][velopack] is a Rust installer and updater
for all three desktops whose README mentions code signing only in a user testimonial and does not say
whether updates are verified by signature (searched for "sign").
Stores update the app themselves: the App Store's [phased release][apple-phased] spreads an update over seven days
and can be paused, and Play's [staged rollout][play-staged] sends it to a chosen share of users.
Flathub carries no nightly or development builds ([`R3-07`][r307-flat]),
and the Mac App Store updates only through the store ([`R3-12`][r312-mac]).
[`R3-11`][r311-send] records what Dolphin's check sends.

### iOS builds: XCFramework, symbols, and size

Apple's [XCFramework guide][apl-xcf] tells builds outside Xcode to make one static library per platform holding every
architecture that platform uses, and to keep device and simulator libraries apart.
Rust builds one triple at a time, so the two simulator triples are merged into one universal library before packing,
beside the device library (inference from the guide and [`R3-01`][r301-rust]).
Dynamic libraries in an XCFramework link dynamically only on macOS.

A release build puts symbols in a dSYM tied to the binary by a build UUID,
so the dSYM and archive of every shipped build are kept,
and the App Store adds symbol names to crash reports only if symbols go with the upload
([debugging information][apl-dsym]).
rustc's split debug information, when off on macOS, stops `dsymutil` from running
([rustc codegen options][rustc-cg]);
for a static library Xcode does the final link and gathers the debug information,
so the Rust library needs line tables at least
(inference; that `dsymutil` reads it from the linked objects is from memory).
Apple measures download size per device variant in Xcode's app size report, not from the archive or IPA
([reducing size][apl-size]), and advises moving data held as source code into asset files ([basic size][apl-basic]).
The limits are 4 GB uncompressed and 500 MB of executable ([build file sizes][apl-max]).

Generated Xcode projects keep the build in text: [XcodeGen][xcodegen] builds one from a specification,
cargo-xcode from Cargo ([`R3-02`][r302-dev]), and PPSSPP from CMake.
PPSSPP's iOS workflow, started by hand on a macOS runner, archives unsigned, signs ad hoc,
and packs an IPA and a package for jailbroken devices; its xcodebuild export, for development distribution,
is commented out ([workflow][ppsspp-ios-wf], lines 1 to 92; [`b-ios.sh`][ppsspp-ios-sh], lines 15 to 46 and 89 to 150;
observed).
No note records how a studied emulator builds or uploads a mobile release
(the emulator notes, `R1-91`, and `R2-14` searched for fastlane, xcodebuild, XcodeGen, dSYM, and Gradle; research log).

### Android builds: Gradle, the NDK, and symbols

The [Android Gradle plugin][agp] 9.5 needs Gradle 9.6.0 and JDK 17, supports API level 37, and defaults to NDK 28.2,
so a project on that default aligns native libraries to 16 KiB
(inference from [`R3-04`][r304-ndk], which records r28 aligning by default; [page sizes][and-16k]).
[cargo-ndk][cargo-ndk] writes libraries in the layout Gradle expects but picks the newest NDK installed
unless told otherwise, so Rust and C++ code in one APK can be linked by different NDKs unless one version is pinned
for both (inference). [rust-android-gradle][rag] 0.11.0 hooks the Cargo build into each variant,
needs plugin 9.0 or later, defaults its Cargo profile to debug,
and in a virtual workspace needs its target folder set by hand.

Play has taken App Bundles for new apps since August 2021 and builds per-device APKs from them,
with a 4 GB compressed limit per install ([App Bundles][and-aab]).
Outside Play, Gradle can make one APK per ABI, each with its own version code;
Google's example offsets the code per ABI in steps of 1,000 and gives a universal APK the lowest
([multiple APKs][and-splits]).
"By default, native code libraries are stripped in release builds of your app."
([native symbols][and-sym]);
a build setting packs a symbols file into the bundle, with function names only or full line data, up to 1.6 GB.
Cargo's release profile has no debug information and no stripping by default ([profiles][cargo-prof]),
so Rust libraries built with line tables and left unstripped give the plugin something to pack (inference).
Cargo warns that size levels `s` and `z` are not always smaller.

### Store uploads and release tools

App Store Connect takes builds from Xcode, Transporter, or its API, matched by bundle ID and version
([upload builds][apl-upload]);
a [build-upload resource][apl-bu] arrived in API 4.1
([API 4.1 release notes][apl-41]), so uploading no longer needs a Mac tool, though building still does (inference).
The [Play Developer API][play-api] uploads to tracks inside transactional [edits][play-edits],
but "you will have to upload at least one APK through the Play Console before you can use this API.";
Google advises a service account kept in a secure place ([getting started][play-start]).
The same API can attach a native symbols file to an APK within an edit
([deobfuscation files][play-deob]),
and Apple's API release notes run to 4.6.1
([release notes][apl-rn]).
[fastlane][fastlane] wraps both stores and recommends API keys, whose file can be downloaded only once,
over Apple ID sessions ([fastlane API keys][fl-asc]; [upload to Play][fl-play]).

| Tool | What it does | Limit for Rustalgia |
|---|---|---|
| [release-plz][release-plz] 0.5.0 | release pull request, bump, changelog, tag, publish | versions against crates.io |
| [cargo-dist][cargo-dist] 0.34.0 | per-host builds, archives, installers, checksums | no app bundle or store build |
| [git-cliff][git-cliff] 2.14.2 | changelog from Conventional Commits | notes written for developers |
| [cargo-release][cargo-release] 1.1.7 | Cargo release subcommand | read on crates.io only |
| [cargo-bundle][c-bundle], [cargo-packager][c-packager] | bundles, disk images, installers | no store build |
| [cargo-wix][c-wix], [cargo-deb][c-deb] | MSI, `.deb` | one host each |

Licences and versions are from crates.io; all are permissive build tools,
not linked into the program (inference). cargo-dist's [updater][dist-upd] polls GitHub releases,
and its [checksum page][dist-sum] says "With https and unsigned checksums the security benefit is minimal,
but it can catch more boring problems like data corruption."

### Legal risks

These are legal risks, recorded as findings; this note is not legal advice.

- A crate published to crates.io cannot be deleted,
  so a wrong licence field or a stray firmware or game file stays public
  ([publishing][cargo-pub]; inference for the consequence).
- The App Store Connect key and the Play service account act for every app with the roles
  or permissions they are granted; a leak in CI lets anyone publish within those rights
  (inference from [fastlane][fl-asc] and [getting started][play-start]).
- A lost updater signing key strands every installed copy under Tauri's updater ([Tauri][tauri-upd]);
  Sparkle allows key rotation for Developer ID signed apps
  ([Sparkle documentation][sparkle-docs]);
  a stolen key lets an attacker ship updates, which is why Sparkle keeps it off the server
  ([Sparkle documentation][sparkle-docs]).
- Dependencies patched to git forks, as in MartyPC and GameRoy, carry licences the lock file does not record
  (inference; [`R4-13`][n413] owns the check).
- Each binary, development builds included, needs matching source
  ([`R0-03`][r003-gpl]; inference there), and GitHub's generated archives cannot be verified.

## Options and trade-offs

Four choices remain, each with two options.
They combine: one option from each heading makes a pipeline.

### Layout 1: many small crates, as R4-01 shapes them

- **What:** a crate per processor family, chip, system, settings group, adapter, and test harness, in group folders.
- **Costs:** more manifests and more feature combinations;
  switching between one system and the whole workspace rebuilds shared dependencies unless features align.
- **Gains:** a change rebuilds only its dependents; Cargo builds independent crates in parallel;
  derives re-run only in settings crates; a core can be built and tested alone.
- **Used by:** jgenesis (46 crates), MartyPC (22);
  the survey's users name splitting crates among the two most used remedies.

### Layout 2: few large crates

- **What:** each system's core in one crate, or all systems as modules of one, beside one frontend crate;
  the single-system TetaNES and dust keep each core whole.
- **Costs:** every edit recompiles the whole core; parallelism falls to one crate's code-generation units (inference);
  systems behind features break the rule that features stay additive if they change behaviour.
- **Gains:** fewer manifests, one feature set, and no question of where a part belongs.
- **Used by:** TetaNES (four members), dust (eight, five of them renderers).

### Cadence 1: numbered development builds plus tagged releases

- **What:** every merge to `main` produces a numbered pre-release with a version that names its commit;
  stable releases are cut by hand, and only stable ones go to stores and Flathub.
- **Costs:** many releases to host; a source archive and symbols for each; generated notes for developers.
- **Gains:** users can name and bisect a build; no freeze is needed to ship; testers get fixes the same day.
- **Used by:** PCSX2 per merge; Dolphin with development builds; ares and bsnes with a replaced nightly.

### Cadence 2: tagged releases only

- **What:** a release only when a version is tagged; no public build between tags.
- **Costs:** users who need a fix between tags build it themselves, and a fix waits for the next tag (inference).
  The long gaps [`R1-91`][r91-rel] records, Dolphin's eight years and bsnes's six, are gaps in numbered releases only:
  both shipped development builds meanwhile ([`R1-53`][r53]; [`R1-50`][r50]).
- **Gains:** fewer artefacts and signatures; every public build has written notes.
- **Used by:** jgenesis, whose release list shows tagged versions only (inference from the list).

### Tooling 1: cargo-dist and release-plz

- **What:** release-plz keeps a release pull request and tags; cargo-dist generates the build and upload workflow.
- **Costs:** release-plz versions by comparing with crates.io, where Rustalgia publishes nothing;
  cargo-dist's [installers page][dist-inst] supports no app bundle, disk image, AppImage, Flatpak, APK, or IPA
  (disk image, app, and Flatpak are listed as requested),
  and it [signs][dist-win] only x86-64 Windows artefacts, so notarisation, other signing,
  and store uploads stay hand-written (inference).
- **Gains:** checksums, installers for command-line tools, and an updater without writing them.
- **Used by:** none of the studied emulators (inference from the notes).

### Tooling 2: hand-written release workflows

- **What:** GitHub Actions workflows per host, a tag bump on merge as PCSX2 does, git-cliff for draft notes,
  and per-host packaging tools.
- **Costs:** Rustalgia writes and maintains every step, including signing, notarisation, and uploads.
- **Gains:** fits GUI bundles, stores, Flathub, and AppImage; immutable releases, a repository setting,
  serve either option.
- **Used by:** PCSX2, ares, Azahar, PPSSPP.

### Mobile 1: builds driven from Cargo

- **What:** Cargo, through cargo-mobile2, generates the Xcode and Android Studio projects
  and drives the build ([`R3-02`][r302-dev]).
- **Costs:** the packaging, signing, symbols, and upload steps are still Gradle's and Xcode's;
  cargo-mobile2 is supported only within Tauri ([`R3-02`][r302-dev]).
- **Gains:** one entry point for Rust developers.
- **Used by:** Tauri apps ([`R3-02`][r302-dev]).

### Mobile 2: builds driven from Gradle and Xcode

- **What:** Gradle runs cargo-ndk or rust-android-gradle before packaging;
  an Xcode project generated from text runs a step that builds the static libraries and the XCFramework.
- **Costs:** two build systems to keep aligned with Cargo; one NDK version to pin in both;
  the Gradle plugin's debug default and target folder to set.
- **Gains:** App Bundles, symbols files, dSYMs, signing, and uploads use the makers' own paths.
- **Used by:** rustboyadvance-ng on Android ([`R3-04`][r304-glue]); PPSSPP's CMake-generated Xcode project.

### Recommendation

The evidence favours Layout 1, Cadence 1, Tooling 2, and Mobile 2; the owner decides,
and an ADR on versioning records the scheme.
The reasons: the survey names splitting crates among its two most used remedies,
and jgenesis splits settings crates so their derives re-run only when settings change; PCSX2 numbers every merge,
and Dolphin ended an eight-year gap by dropping its merge freeze, not by adding development builds ([`R1-53`][r53]),
so stable releases are cut from the development line without a freeze;
the two Rust release tools fit libraries and command-line tools, not an emulator shipped to stores;
and the makers' tools own every mobile step after the Rust library is built.

- **Layout:** a virtual workspace with resolver 3 set at the root; folders `contract`, `cpu`, `chips`, `systems`,
  `engines`, `settings`, `adapters`, and `tests` as globs; `default-members` the desktop frontend; version, edition,
  licence, repository, and `rust-version` inherited; every third-party and internal crate in `workspace.dependencies`;
  one lint table every member opts into; `publish = false` on every crate; per-system features in each adapter,
  all on by default, so a host or a developer can build fewer systems.
  No generated feature-union crate until timings show switching rebuilds.
- **Builds:** stable Rust; development at optimisation level 1 with line tables for members,
  no debug information for dependencies, and build scripts and procedural macros at level 1; a debugging profile;
  R4-01's release, distribution, and unwinding profiles;
  the timings report and cargo-llvm-lines per system crate published by CI as reports, not gates;
  the parallel front end and Cranelift only as opt-in settings on a dated nightly.
- **Versions:** one `0.y.z` application version until a written promise on states and settings exists;
  the state format and the settings schema each carry their own version ([`R2-08`][r208-rec]);
  development builds named by the next version plus commits since the tag and the hash.
- **Pipeline:** on merge, build every host, attach a source archive, symbols, and digests, and publish a pre-release;
  on a hand-cut tag, publish an immutable stable release and send it to stores with phased and staged rollouts,
  to Flathub, and to winget.
  Artefacts are named `rustalgia-<version>-<os>-<arch>` with one separator style.
  Updaters run only in direct downloads: Sparkle on macOS, a signed-manifest updater on Windows,
  AppImage update data on Linux; checks are off until the user turns them on, matching [`R3-11`][r311-send].

```mermaid
flowchart LR
  merge["Merge to main"] --> build["Build every host"]
  build --> pre["Pre-release: binaries, source, symbols, digests"]
  tag["Stable tag, cut by hand"] --> stable["Immutable release with attestation"]
  stable --> stores["App Store and Play: phased and staged"]
  stable --> linux["Flathub and AppImage"]
  stable --> win["winget and signed installers"]
```

## Implications for Rustalgia

- **An ADR on versioning** records the `0.y.z` application version, separate state and settings versions,
  the form of a development build's version string, and the decision Cargo's SemVer guide leaves to an application:
  whether and how to keep a SemVer contract with users
  ([Version schemes](#version-schemes-and-release-cadence); [Recommendation](#recommendation)).
- **[`R4-11`][r411]** gains jobs: each adapter feature alone and each system crate alone with cargo-hack,
  development dependencies dropped; a duplicate-dependency report when the lock file changes;
  a macOS runner for the XCFramework, archive, and notarisation; one pinned NDK shared by Gradle and cargo-ndk;
  and the linker per host ([Resolvers](#resolvers-and-feature-unification);
  [Android builds](#android-builds-gradle-the-ndk-and-symbols)).
- **[`R4-13`][n413]** takes the toolchain pin, the custody of store credentials and updater signing keys,
  the licences of patched forks, and the evaluation of an updater for Windows
  ([Legal risks](#legal-risks); [Updaters](#updaters-by-host)).
- **[`R5-10`][ph5]** records, per target, clean and incremental build time with the timings report,
  the machine and toolchain, runner cost, and download size from Apple's app size report and the Play Console
  ([Where build time goes](#where-build-time-goes)).
- **[`R5-04`][ph5] and [`R5-08`][ph5]** add compile time per system crate and the size effect of optimisation level,
  LTO, code-generation units, and panic strategy per ABI
  ([Linkers](#linkers-debug-information-and-profiles); [Android builds](#android-builds-gradle-the-ndk-and-symbols)).
- **The core-boundary ADR from [`R2-10`][r210-rec]** keeps the contract crate small and free of derives,
  since a change there rebuilds every core ([Where build time goes](#where-build-time-goes)).

## Open questions

- How long do clean and incremental builds take,
  and does switching between one system and the whole workspace rebuild enough to justify a feature-union crate?
  Only a build can show it: [`R5-10`][ph5].
- Can a member that inherits the workspace lint table add lints of its own?
  The Cargo Book's manifest, workspace, and lints pages are silent
  (searched for inheritance of the lints table);
  Cargo's issue tracker may answer it once rust-lang/cargo is in the register, or the first build in [`R5-10`][ph5].

## Sources

Every outside source was read on 2026-12-05; a commit in an address fixes its version,
and the Rust project's books are the stable editions served that day, at Rust 1.100.1.
The READMEs of sccache, mold, wild, Sparkle, fastlane, XcodeGen, release-plz, cargo-dist, git-cliff, and Velopack,
and Sparkle's licence, are on their default branches,
because the guard refuses commit look-ups in repositories not yet in the register
(research log); crate versions are those published that day.
The approved notes were read on `main` at commit `1ff3980`.

- Notes of this repository: [`R0-03`][r003-gpl], [`R1-91`][r91-rel], [`R1-92`][r92-host], [`R2-08`][r208-rec],
  [`R2-10`][r210-rec], [`R3-01`][r301-rust], [`R3-02`][r302-dev], [`R3-03`][r303-rev], [`R3-04`][r304-ndk],
  [`R3-06`][r306-impl], [`R3-07`][r307-impl], [`R3-08`][r308-impl], [`R3-11`][r311-send], [`R3-12`][r312-mac],
  [`R4-01`][r401-rec], and the studies of [jgenesis][r62], [the Rust emulators][r67], [Dolphin][r53], [PCSX2][r42],
  [bsnes][r50], [Azahar][r36], [DuckStation][r40], [PPSSPP][r44], and [Delta][r65]; [ADR 0006][adr6];
  the [register][reg]; the [roadmap][ph4].
- The Rust project: the Cargo Book's [workspaces][cargo-ws], [dependency resolution][cargo-resolver],
  [features][cargo-feat], [specifying dependencies][cargo-deps], [manifest][cargo-man], [lints][cargo-lints],
  [unstable features][cargo-unstable], [profiles][cargo-prof], [publishing][cargo-pub],
  [SemVer compatibility][cargo-semver], [build performance][cargo-perf], and [timings][cargo-timings];
  the [Edition Guide on resolver 3][ed-resolver]; the rustc book's [codegen options][rustc-cg];
  blog posts [Rust 1.90.0][rust190] (2025-09-18), [LLD by default][lld-post] (2025-09-01),
  [compiler performance survey][survey] (2025-09-10), [Rust 1.100.0][rust1100] (2026-11-12),
  and [parallel front end on nightly][par-post] (2026-11-16); the [Cranelift README][cranelift] at `f3be729`.
- Open-tier files, pinned: jgenesis [root manifest][jg-root], [genesis-config][jg-config], [native driver][jg-driver],
  [`ARCHITECTURE.md`][jg-arch], [`BUILD.md`][jg-build], and [`CHANGELOG.md`][jg-log]; TetaNES [root][teta-root],
  [core][teta-core], and [libretro][teta-lr] manifests, [toolchain file][teta-tc], and [Cargo configuration][teta-cfg];
  [MartyPC][marty-root], [rustboyadvance-ng][rbng-root], [dust][dust-root], and [GameRoy][gr-root] root manifests;
  PCSX2 [release workflow][pcsx2-wf] and [updater dialog][pcsx2-upd]; PPSSPP [`Config.cpp`][ppsspp-cfg],
  [iOS workflow][ppsspp-ios-wf], and [`b-ios.sh`][ppsspp-ios-sh]; Dolphin [update overview][dolphin-upd],
  [`AutoUpdate.cpp`][dolphin-au], and [`MainSettings.cpp`][dolphin-ms].
- Release lists through GitHub's API: [PCSX2][pcsx2-rel], [ares][ares-rel], [bsnes][bsnes-rel], [Azahar][azahar-rel],
  [jgenesis][jg-rel], [PPSSPP][ppsspp-rel], [melonDS][melonds-rel], and [mGBA][mgba-rel].
- Other tier: [cargo-llvm-lines README][llvm-lines] at `d08bcd4`, [cargo-ndk README][cargo-ndk] at `8cffdef`,
  [rust-android-gradle README][rag] at `9b38430`;
  the Performance Book's [compile times][perf-compile] and [build configuration][perf-build] chapters.
- Makers' documentation: Apple's [XCFramework guide][apl-xcf], [debugging information][apl-dsym],
  [reducing size][apl-size], [basic size optimisation][apl-basic], [build file sizes][apl-max],
  [upload builds][apl-upload], [build uploads][apl-bu], [API release notes][apl-rn], [API 4.1 notes][apl-41],
  and [phased release][apple-phased]; Android's [Gradle plugin 9.5 notes][agp]
  (updated 2026-12-03),
  [native symbols][and-sym] (2026-11-12), [App Bundles][and-aab] (2026-11-16), [multiple APKs][and-splits] (2026-11-12),
  and [16 KB pages][and-16k] (2026-11-30); Google's [staged rollouts][play-staged];
  GitHub's [immutable releases][gh-immut], [verifying releases][gh-verify], and [about releases][gh-releases].
- Prose of sources proposed for the register: [cargo-hakari 0.9.39][hakari], [cargo-hack 0.6.47][cargo-hack],
  [sccache][sccache], [mold][mold], [wild][wild], [Semantic Versioning 2.0.0][semver-org], [Sparkle][sparkle],
  its [licence][sparkle-lic] and [documentation][sparkle-docs], [Tauri updater][tauri-upd], [Velopack][velopack],
  [release-plz][release-plz], [cargo-dist][cargo-dist] with its [installers][dist-inst], [Windows signing][dist-win],
  [updater][dist-upd], and [checksum][dist-sum] pages, [git-cliff][git-cliff], [cargo-release][cargo-release],
  [cargo-bundle][c-bundle], [cargo-packager][c-packager], [cargo-wix][c-wix], and [cargo-deb][c-deb] on crates.io,
  [XcodeGen][xcodegen], [fastlane][fastlane], and fastlane's [API key][fl-asc] and [Play upload][fl-play] pages;
  Google's Play Developer API pages, [overview][play-api], [edits][play-edits], [getting started][play-start]
  (2025-12-18), and [deobfuscation files][play-deob] (2026-11-26); GitHub's [changelog on digests][gh-digest]
  (2025-06-03); and the [crates.io API][crates-rustalgia] for the crate name.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r003-gpl]: ../policy/R0-03-licence-strategy.md#what-gpl-30-asks-of-a-release
[r91-rel]: ../synthesis/R1-91-development-patterns.md#releases-slow-while-commits-continue-and-forks-keep-projects-alive
[r92-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r208-rec]: ../techniques/R2-08-save-states.md#recommendation
[r210-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r210-ver]: ../techniques/R2-10-core-and-frontend.md#errors-threads-and-versioning
[r210-host]: ../techniques/R2-10-core-and-frontend.md#keeping-host-crates-out-of-the-core
[r301-rust]: ../hosts/R3-01-ios-execution.md#rust-on-ios-targets-and-packaging
[r302-dev]: ../hosts/R3-02-ios-platform.md#devices-the-rust-toolchain-and-packaging
[r303-rev]: ../hosts/R3-03-ios-distribution.md#review-updates-and-removal
[r304-ndk]: ../hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-glue]: ../hosts/R3-04-android-platform.md#activities-jni-threads-and-the-rust-glue
[r306-impl]: ../hosts/R3-06-android-distribution.md#implications-for-rustalgia
[r307-impl]: ../hosts/R3-07-linux-platform.md#implications-for-rustalgia
[r308-impl]: ../hosts/R3-08-windows-platform.md#implications-for-rustalgia
[r311-send]: ../hosts/R3-11-accessibility-localisation-privacy.md#what-the-studied-emulators-send
[r312-mac]: ../hosts/R3-12-other-hosts.md#macos-graphics-executable-memory-signing-and-stores
[r401-rec]: R4-01-rust-core-architecture.md#recommendation
[r401-impl]: R4-01-rust-core-architecture.md#implications-for-rustalgia
[r62]: ../../emulators/multi-system/R1-62-jgenesis.md#parts-and-ownership
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r53]: ../../emulators/nintendo/R1-53-dolphin.md#project-history-and-practice
[r42]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[r50]: ../../emulators/nintendo/R1-50-bsnes.md#project-history-and-governance
[r36]: ../../emulators/nintendo/R1-36-azahar.md#tests-and-releases
[r40]: ../../emulators/sony/R1-40-duckstation.md#history-and-maintenance
[r44]: ../../emulators/sony/R1-44-ppsspp.md#project-history-and-practice
[r65]: ../../emulators/multi-system/R1-65-delta.md#distribution-and-build-variants
[cargo-ws]: https://doc.rust-lang.org/cargo/reference/workspaces.html
[cargo-resolver]: https://doc.rust-lang.org/cargo/reference/resolver.html
[cargo-feat]: https://doc.rust-lang.org/cargo/reference/features.html
[cargo-deps]: https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html
[cargo-man]: https://doc.rust-lang.org/cargo/reference/manifest.html
[cargo-lints]: https://doc.rust-lang.org/cargo/reference/lints.html
[cargo-unstable]: https://doc.rust-lang.org/cargo/reference/unstable.html
[cargo-prof]: https://doc.rust-lang.org/cargo/reference/profiles.html
[cargo-pub]: https://doc.rust-lang.org/cargo/reference/publishing.html
[cargo-semver]: https://doc.rust-lang.org/cargo/reference/semver.html
[cargo-perf]: https://doc.rust-lang.org/cargo/guide/build-performance.html
[cargo-timings]: https://doc.rust-lang.org/cargo/reference/timings.html
[ed-resolver]: https://doc.rust-lang.org/edition-guide/rust-2024/cargo-resolver.html
[rustc-cg]: https://doc.rust-lang.org/rustc/codegen-options/index.html
[rust190]: https://blog.rust-lang.org/2025/09/18/Rust-1.90.0/
[lld-post]: https://blog.rust-lang.org/2025/09/01/rust-lld-on-1.90.0-stable/
[survey]: https://blog.rust-lang.org/2025/09/10/rust-compiler-performance-survey-2025-results/
[rust1100]: https://blog.rust-lang.org/2026/11/12/Rust-1.100.0/
[par-post]: https://blog.rust-lang.org/2026/11/16/enabling-parallel-frontend-on-nightly/
[cranelift]: https://github.com/rust-lang/rustc_codegen_cranelift/blob/f3be72956d6f18da1050482d39871a0b88339a0d/Readme.md
[perf-compile]: https://nnethercote.github.io/perf-book/compile-times.html
[perf-build]: https://nnethercote.github.io/perf-book/build-configuration.html
[llvm-lines]: https://github.com/dtolnay/cargo-llvm-lines/blob/d08bcd4d116abfea9e50141d5d68aae6a120e868/README.md
[hakari]: https://docs.rs/cargo-hakari/0.9.39/cargo_hakari/about/index.html
[cargo-hack]: https://crates.io/crates/cargo-hack
[sccache]: https://github.com/mozilla/sccache/blob/HEAD/README.md
[mold]: https://github.com/rui314/mold/blob/HEAD/README.md
[wild]: https://github.com/wild-linker/wild/blob/HEAD/README.md
[crates-rustalgia]: https://crates.io/api/v1/crates/rustalgia
[jg-root]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[jg-config]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/config/genesis-config/Cargo.toml
[jg-driver]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/Cargo.toml
[jg-arch]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/ARCHITECTURE.md
[jg-build]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/BUILD.md
[jg-log]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/CHANGELOG.md
[jg-rel]: https://github.com/jsgroth/jgenesis/releases
[teta-root]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.toml
[teta-core]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/Cargo.toml
[teta-tc]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/rust-toolchain.toml
[teta-cfg]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.cargo/config.toml
[marty-root]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/Cargo.toml
[rbng-root]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/Cargo.toml
[dust-root]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/Cargo.toml
[gr-root]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/Cargo.toml
[pcsx2-wf]: https://github.com/PCSX2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/release_cut_new.yml
[pcsx2-upd]: https://github.com/PCSX2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/pcsx2-qt/AutoUpdaterDialog.cpp
[pcsx2-rel]: https://github.com/PCSX2/pcsx2/releases
[ppsspp-cfg]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/Core/Config.cpp
[ppsspp-ios-wf]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/.github/workflows/manual_generate_ipa.yml
[ppsspp-ios-sh]: https://github.com/hrydgard/ppsspp/blob/35d5a3a11c52718c4b4fb2cac91f64f799b56412/b-ios.sh
[ppsspp-rel]: https://github.com/hrydgard/ppsspp/releases
[dolphin-upd]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/docs/autoupdate_overview.md
[dolphin-au]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/UICommon/AutoUpdate.cpp
[dolphin-ms]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/Core/Config/MainSettings.cpp
[ares-rel]: https://github.com/ares-emulator/ares/releases
[bsnes-rel]: https://github.com/bsnes-emu/bsnes/releases
[azahar-rel]: https://github.com/azahar-emu/azahar/releases
[melonds-rel]: https://github.com/melonDS-emu/melonDS/releases
[mgba-rel]: https://github.com/mgba-emu/mgba/releases
[semver-org]: https://semver.org/
[gh-digest]: https://github.blog/changelog/2025-06-03-releases-now-expose-digests-for-release-assets/
[gh-immut]: https://docs.github.com/en/code-security/supply-chain-security/understanding-your-software-supply-chain/immutable-releases
[gh-verify]: https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/verify-release-integrity
[gh-releases]: https://docs.github.com/en/repositories/releasing-projects-on-github/about-releases
[git-cliff]: https://github.com/orhun/git-cliff
[sparkle]: https://github.com/sparkle-project/Sparkle
[sparkle-lic]: https://github.com/sparkle-project/Sparkle/blob/2.x/LICENSE
[sparkle-docs]: https://sparkle-project.org/documentation/
[tauri-upd]: https://v2.tauri.app/plugin/updater/
[velopack]: https://github.com/velopack/velopack
[release-plz]: https://github.com/release-plz/release-plz
[cargo-dist]: https://github.com/axodotdev/cargo-dist
[dist-upd]: https://axodotdev.github.io/cargo-dist/book/installers/updater.html
[dist-sum]: https://axodotdev.github.io/cargo-dist/book/artifacts/checksums.html
[cargo-release]: https://crates.io/crates/cargo-release
[apple-phased]: https://developer.apple.com/help/app-store-connect/update-your-app/release-a-version-update-in-phases
[play-staged]: https://support.google.com/googleplay/android-developer/answer/6346149
[apl-xcf]: https://developer.apple.com/documentation/xcode/creating-a-multi-platform-binary-framework-bundle
[apl-dsym]: https://developer.apple.com/documentation/xcode/building-your-app-to-include-debugging-information
[apl-size]: https://developer.apple.com/documentation/xcode/reducing-your-app-s-size
[apl-basic]: https://developer.apple.com/documentation/xcode/doing-basic-optimization-to-reduce-your-app-s-size
[apl-max]: https://developer.apple.com/help/app-store-connect/reference/app-uploads/maximum-build-file-sizes
[apl-upload]: https://developer.apple.com/help/app-store-connect/manage-builds/upload-builds
[apl-bu]: https://developer.apple.com/documentation/appstoreconnectapi/build-uploads
[apl-rn]: https://developer.apple.com/documentation/appstoreconnectapi/app-store-connect-api-release-notes
[agp]: https://developer.android.com/build/releases/gradle-plugin
[and-sym]: https://developer.android.com/build/include-native-symbols
[and-aab]: https://developer.android.com/guide/app-bundle
[and-splits]: https://developer.android.com/build/configure-apk-splits
[and-16k]: https://developer.android.com/guide/practices/page-sizes
[play-api]: https://developers.google.com/android-publisher
[play-edits]: https://developers.google.com/android-publisher/edits
[play-start]: https://developers.google.com/android-publisher/getting_started
[play-deob]: https://developers.google.com/android-publisher/api-ref/rest/v3/edits.deobfuscationfiles
[cargo-ndk]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/README.md
[rag]: https://github.com/mozilla/rust-android-gradle/blob/9b38430b52e454142cddf62f6f4167807f968c79/README.md
[xcodegen]: https://github.com/yonaskolb/XcodeGen/blob/master/README.md
[fastlane]: https://github.com/fastlane/fastlane/blob/master/README.md
[fl-asc]: https://docs.fastlane.tools/app-store-connect-api/
[fl-play]: https://docs.fastlane.tools/actions/upload_to_play_store/
[teta-lr]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-libretro/Cargo.toml
[r307-flat]: ../hosts/R3-07-linux-platform.md#flathubs-rules-and-the-flatpak-sandbox
[apl-41]: https://developer.apple.com/documentation/appstoreconnectapi/app-store-connect-api-4-1-release-notes
[c-bundle]: https://crates.io/crates/cargo-bundle
[c-packager]: https://crates.io/crates/cargo-packager
[c-wix]: https://crates.io/crates/cargo-wix
[c-deb]: https://crates.io/crates/cargo-deb
[dist-inst]: https://axodotdev.github.io/cargo-dist/book/installers/index.html
[dist-win]: https://axodotdev.github.io/cargo-dist/book/supplychain-security/signing/windows.html
[r411]: R4-11-devices-and-ci.md#recommendation
[n413]: R4-13-supply-chain-msrv-unsafe.md
