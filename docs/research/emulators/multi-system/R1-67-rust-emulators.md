---
title: Single-system emulators written in Rust
subject: dust, gopher64, rustboyadvance-ng, TetaNES, MartyPC
roadmap_item: R1-67
status: approved
date: 2026-12-01
---

# Single-system emulators written in Rust

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [dust](#dust)
  - [gopher64](#gopher64)
  - [rustboyadvance-ng](#rustboyadvance-ng)
  - [TetaNES](#tetanes)
  - [MartyPC](#martypc)
  - [Comparison](#comparison)
  - [Corrections to the family surveys](#corrections-to-the-family-surveys)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is how five emulators, each for one system and each written in Rust, are put together,
and what Rustalgia should take from them: [dust][d-repo] for the Nintendo DS, [gopher64][g-repo] for the Nintendo 64,
[rustboyadvance-ng][r-repo] for the Game Boy Advance, [TetaNES][t-repo] for the NES,
and [MartyPC][m-repo] for the IBM PC and XT. [jgenesis](R1-62-jgenesis.md), the multi-system Rust emulator,
is the sixth point of the comparison.

The answer is that they share an outline and split on everything Rust makes hard.
Each of the four whose code was read has a library core with no window or graphics library, an interpreter,
enums for closed sets, and no trait object between the processor and memory.
They differ in who owns the devices: one structure passed whole to every routine
(dust, TetaNES),
a tree in which a device is lifted out of its slot while it runs (MartyPC),
or shared handles built on unchecked cells for speed (rustboyadvance-ng), which its author regrets.
They differ as much in time: three event queues in dust, one heap in rustboyadvance-ng,
and no queue in TetaNES and MartyPC,
which advance devices on each bus access or instruction. gopher64 was read from prose alone,
and its prose shows none of this.

Four points matter most to Rustalgia.
The first is ownership: the three designs with a single owner need no unsafe code to share devices,
and the one with shared handles has an open soundness report and a hand-written repair step after each state load.
The second is the save format: only TetaNES has a version, a migration path, a written promise,
and fixtures of its old format in its tests, and it got there by replacing a positional encoding with named fields.
The third is evidence: MartyPC checks its processor against a physical chip cycle by cycle but runs no test in CI,
TetaNES runs its tests in CI but mostly against its own earlier output, and dust and gopher64 publish no result.
The fourth is the toolchain: dust needs an unpinned nightly compiler and unpinned git crates with no stated licence,
and its newest commits are nearly all build repairs.

For gopher64 the note recommends one reader session, limited to four areas, once its licence mix is settled;
the owner decides.

## Scope

- Examined on 2026-12-01: dust at commit `76d79f25e4ea3ce355c4ac868f5ac9a233e64b89`
  (main, 2025-12-17);
  rustboyadvance-ng at `1d7ff23a6adb42d803ebd393c3d27d94e4fea15e`
  (master, 2026-08-27);
  TetaNES at `f90064aa861fb0bb6e76289393f6173bccf288f9`
  (main, 2026-11-24, two commits after release 1.0.0);
  MartyPC at `05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44`
  (main, 2026-09-07);
  and gopher64's prose at the head of its main branch, `a3b1b7402b60fa2db56a8b4dac0cbfc2c198cdd8` (2026-11-29).
  Published results only: nothing was built or run.
- Reading mode: dust, rustboyadvance-ng, TetaNES, and MartyPC are open tier, and their code was read at those commits,
  one file at a time: about 50 of 293 listed files of dust, 31 of 94 listed Rust files of rustboyadvance-ng,
  about 60 files of TetaNES, and about 45 of MartyPC, many by outline, comments, and chosen ranges
  (the numbers read are the gatherers' and are research log).
  Nothing was copied or ported, and every description of their internals was written after reading the implementation.
- gopher64 is walled, and no code was read: no source, build, script, or data file, no wiki page, no issue,
  no pull request, and no single commit.
  Its section rests on the README, the licence file, 83 release notes, 1,282 commit titles, the lists of tags, branches,
  and contributors, store pages, and the family survey. jgenesis was not reopened:
  every statement about it comes from [its study](R1-62-jgenesis.md) and is (secondary).
- Licence and tier: the family surveys record them
  for dust ([R1-12](../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#dedicated-emulators)), gopher64
  ([R1-16](../../topics/systems/nintendo/R1-16-nintendo-64-family.md#register-re-check-and-tier-calls)),
  rustboyadvance-ng
  ([R1-11](../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#dedicated-emulators-open-tier)), and TetaNES
  ([R1-15](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#nes-and-famicom-emulators)), and the
  [register](../../../../.claude/hooks/source-register.txt) holds each line.
  No survey covers MartyPC, so its sub-section records licence, tier, closed parts, and hazards itself.
- Not examined, because [ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier)
  closes replacement system software and the register closes keys, firmware data, and game databases.
  These are code spans, not links, because a reader bound by ADR 0006 must not open them; a folder stands for its files.
  What a closed part does is described only from prose and from names and sizes in the saved file listings.
  - dust: `core/src/cpu/hle_bios` (folder and file), `core/src/ds_slot/rom/key1.rs`, `core/src/spi/firmware/default.rs`,
    `game_db.json`, and the web build at `dust-ds.netlify.app`.
  - rustboyadvance-ng: the replacement BIOS image under `core/benches/roms`, `core/overrides.yaml`,
    `core/src/overrides.rs`, and the BIOS binary that the README links in a closed repository.
  - TetaNES: `tetanes-core/game_database.txt`, `tetanes-core/game_db.dat`, `tetanes-utils/src/bin/generate-db.rs`,
    `docs`, `tetanes/shaders/crt-easymode.wgsl`, and `vendored`.
  - MartyPC: the images under `install/media/roms`
    (its readme stays open),
    the option ROM in `crates/bin/martypc_eframe/assets`, `install/configs/rom_definitions`,
    the character ROM images under `assets` and `crates/lib/marty_core/assets`, `crates/lib/marty_vhd/assets`,
    `crates/lib/marty_vhd/src/bios.rs`, the hard disk image under `install/media/hdds`,
    `microcode.rs` and `gdr.rs` in both `crates/lib/marty_core/src/cpu_808x` and `cpu_vx0`, the wiki's ROMs page,
    and the web build at `martypc.net`.
  - gopher64: everything but the prose named above; its wiki is blocked by the source guard.
    Also unopened: `hacktarux/n64-systembench`, closed in the register.
- Skipped inside open files, under the rule that a section which stands in for a BIOS, firmware, or a system service,
  or which may hold firmware data, is not described.
  Where two gatherers bounded a section differently, both bounds are given.
  - dust: [`emu.rs`][d-emu] L376-L537 (or L377-L538), direct-boot set-up that stands in for firmware boot,
    of which a search printed eight lines and nothing is recorded; [`interpreter/arm9.rs`][d-int9] L734-L855,
    entry to and return from the high-level BIOS, headings only; and `core/src/cpu/arm9.rs` L84-L92 and L391-L470,
    BIOS buffer set-up that copies from the closed module, seen in an outline only.
  - rustboyadvance-ng: [`gba.rs`][r-gba] L57-L68
    (or L57-L92),
    a check of the BIOS image against a stored digest; L402-L413
    (or L402-L414),
    the routine that presets processor state as the BIOS leaves it,
    of which six lines were printed before it was recognised and nothing is recorded; [`gpu/mod.rs`][r-gpu] L202-L209,
    its video half, not viewed; [`gba_tests.rs`][r-tests] L12-L110
    (or L58-L112),
    a minimal BIOS synthesised for the tests; and `core/src/bios.rs` L24, a constant taken from the BIOS image.
  - TetaNES: no section was skipped inside an opened file.
    Of the test module of [`common.rs`][t-common], from L233, only comments and structure were read, by pattern;
    no per-game data keyed by checksum was seen in what was read.
  - MartyPC: [`decode.rs`][m-decode] L270-L636, a table that the changelog says holds values from the group decode ROM;
    [`machine.rs`][m-machine] L1604-L1730, the handler of the emulator's guest service interrupt;
    [`bus/mod.rs`][m-bus] L708-L727, ROM patch installation; and,
    in [`cycle.rs`][m-cycle] and [`execute.rs`][m-execute], every line that carries a microcode line reference:
    only their comments on documentation and control flow were read.
- Left unopened under the same rule, though open.
  In TetaNES: `tetanes-core/src/genie.rs`, `tetanes-libretro/src/cheat.rs`, `tetanes/src/opts.rs`,
  `tetanes-core/src/cart.rs`, all 50 board files and `tetanes-core/src/mapper/vrc7_audio.rs`,
  `tetanes-core/src/video/ntsc_palette.rs`, `tetanes-core/src/patch.rs`, `tetanes/src/nes/rom.rs`,
  the fixtures under `tetanes-core/test_roms/save_states/v3`, and every ROM binary.
  In MartyPC: `service_interrupt.rs` and the composite video files.
  In rustboyadvance-ng: the cartridge header, builder, and loader files.
  Bundled fonts, binaries, and disk images were read in none of the four.
- How the claims were checked: six evidence gatherers each read a share, fetching files one at a time.
  The writer wrote from their reports alone and fetched nothing.
  Six independent verifiers, who saw only the note, then checked it, and a fix pass applied their findings.
- Reading the markers: a claim that cites a linked file, with no marker, was read in that file at the commit above,
  and a line range follows the link; one that cites a release note, a commit title, or an issue was read in that text.
  Other claims carry the markers of the [research guide](../../README.md#claim-status).
  A claim marked (observed) that names a file with no link was seen in that file at the same commit.
  Counts "from the listing" were made on the saved file listing of each commit and are (observed).
  Counts of the keyword for unsafe code cover only the files fetched and are floors: no repository search was run.

## Architecture

In each of the five, one maintainer made nearly all the commits (contributors lists).
The four whose code was read answer one question, who may change a device, in four ways.

```mermaid
flowchart TD
  subgraph A["dust: one structure, passed whole"]
    A1["Machine"] --> A2["Processors, memory, queues, devices"]
  end
  subgraph B["TetaNES: the container is the console"]
    B1["Container"] --> B2["Processor state, video, audio, board"]
  end
  subgraph C["MartyPC: a tree, devices lifted out"]
    C1["Machine"] --> C2["Processor"] --> C3["Bus"] --> C4["Devices in slots"]
  end
  subgraph D["rustboyadvance-ng: shared handles"]
    D1["Machine"] --> D2["Processor"]
    D1 --> D3["Bus"]
    D1 --> D4["Device hub and scheduler"]
    D2 --> D3
    D3 --> D4
    D3 -.-> D2
    D4 -.-> D3
  end
```

A solid arrow is ownership or a counted handle; a dotted arrow is a raw pointer back.

### dust

#### Project and licence

[dust][d-repo] is a Nintendo DS emulator "for desktop devices and the web,
with debugging features and a focus on accuracy"
(repository description);
the [family survey](../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#dedicated-emulators) records GPL-3.0
and the open tier.
One account made 241 of 244 commits (contributors list; observed).
The first commit is of 2021-12-11, and the commit read, of 2025-12-17, is still the last on the main branch;
the twelve newest titles, from 2024-11-02 on, are nearly all repairs of compiler changes, warnings, or CI,
with a lock file update, a formatting run, and a merge (commits list).
There is one release, a prerelease `v0.0.0` with no notes, and no crate is published (releases list; manifests).
The author chose the licence over LGPL so that changes in accuracy are published ([issue 1][d-i1], 2023-06-29).

#### Workspace and crates

Eight members, edition 2021, no minimum Rust version in any manifest (observed in the eight manifests).

| Crate | Owns |
|---|---|
| `dust-core` | all hardware: processors, buses, DMA, timers, GPU state and 3D geometry, audio, cards, SPI devices |
| `dust-soft-2d-base` | 2D pixel routines, scalar and AVX2, shared by both 2D renderers |
| `dust-soft-2d`, `dust-soft-3d` | software 2D renderer, on one thread or two; software 3D rasteriser |
| `dust-wgpu-2d`, `dust-wgpu-3d` | the same two jobs on the GPU through wgpu |
| `dust-desktop`, `dust-web` | desktop application with debug views; WebAssembly library under TypeScript |

- The core depends on no other member and on no host library: a bit-field crate, `bitflags`, `cfg-if`,
  optional `slog` and `serde`, and the author's utility crate ([core manifest][d-core-cargo], L33-L39).
- Its features are switches fixed at compile time: logging, forcing pages onto the slow bus path,
  protection-unit checks, five interpreter accuracy switches, a disassembler, and debugger hooks (L7-L31).
  Released builds enable none of the five
  ([release workflow][d-release], L11-L13),
  so they run the faster, less exact processor paths (inference from the two files).
- The toolchain is nightly and unpinned: the core enables six unstable language features, portable SIMD among them
  ([`lib.rs`][d-lib], L1-L8), and the listing has no toolchain file.
  The 2D renderer's vector work is AVX2 code chosen at run time
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#speed-of-software-rendering-in-rust)).

#### Time

- Three event queues, one for the machine and one for each processor,
  each an instance of a generic scheduler from the utility crate with a fixed slot for each kind of event
  ([`emu/schedule.rs`][d-sched], L1-L28; observed in `core/src/cpu/arm9/schedule.rs`, L37-L63,
  and `core/src/cpu/arm7/schedule.rs`, L40-L67).
- The loop runs in batches that end at the next machine event or after 64 time units by default (L6 and L64-L69).
  The ARM9 runs to the batch end, the end is pulled back to where it stopped, the ARM7 runs to that point,
  and due machine events run ([`emu.rs`][d-emu], L592-L676).
  There is no master clock: the ARM9 leads, and the two can be a batch apart (inference from the loop).
- In its slice the ARM9 drains its due events,
  then runs a pending DMA or instructions to its next event or the slice end
  ([`interpreter/arm9.rs`][d-int9], L1107-L1337; the ARM7 interpreter was not opened).
  A device that needs an earlier stop lowers that target through a call that can only move it earlier
  ([`cpu/schedule.rs`][d-cpusched], L23-L31).
- Granularity is the instruction, with cycles added for each bus access from a timing table for each region
  (L1216-L1230 of the interpreter file).
  A prefetch pipeline, exact pipeline reloads, and ARM9 register interlocks are features (L26-L52), off in releases.
- Video is scheduled twice a scanline
  ([`gpu.rs`][d-gpu], L251-L300); no register change inside a line is modelled (inference).
- The author lists as missing, and doubts the feasibility of,
  keeping the ARM9 running during a DMA while it executes from tightly coupled memory:
  it "would require an accurate implementation of bus stalling,
  which doesn't seem feasible without a large amount of boilerplate and a noticeable performance impact"
  ([`TODO.md`][d-todo], L96).

#### Buses and devices

- One structure owns the machine: both processors, main memory, the queues, and every device as plain fields
  ([`emu.rs`][d-emu], L88-L119).
  Nearly every routine takes it mutably, so any device reaches any other with no counted pointer, cell, or message.
- It is generic over one parameter, the execution engine ([`cpu.rs`][d-cpu], L29-L35 and L120-L135).
  Only the interpreter exists, so dispatch on the hot path is static.
  Enums serve closed sets, and trait objects sit only at the host edge: renderers, the audio sink,
  and the clock and microphone back ends ([`gpu.rs`][d-gpu], L80-L81 and L137-L160).
- Fast memory is a table of raw host pointers for each processor, with an attribute byte for each page.
  The ARM9's covers the 4 GiB space in 16 KiB pages, the smallest block of shared work RAM and VRAM by a comment
  ([`bus/ptrs.rs`][d-ptrs], L57-L92).
  A miss falls to a hand-written slow path, about 60 kB for each processor (listing; not opened).
- A second ARM9 table, keyed by the protection unit and the tightly coupled memories, serves processor accesses,
  and DMA uses the first.
  A generic access-kind parameter, one of four marker types
  (processor, DMA, and a debugger form of each; observed in `core/src/cpu/bus.rs`, L24-L55),
  picks at compile time ([`bus/access.rs`][d-access], L62-L90).
- A page can be forced onto the slow path, for a watchpoint or recompiler invalidation, and restored,
  because the attribute byte keeps the old permissions (L16-L55 and L112-L140 of the table file).
  With the feature off, watchpoints cost nothing.

#### Processor

- Interpreter only.
  The recompiler file is 8 bytes (listing), though the engine contract has cache-invalidation hooks
  ([`cpu.rs`][d-cpu], L62-L63)
  and the build script emits recompiler tables behind a feature
  ([`build.rs`][d-build], L1098-L1105): the seam was built and the recompiler was not.
- Decode tables are generated at build time:
  the build script asks the author's decoder crate for the instruction classes of each processor variant
  and writes lookup tables as Rust source (L18-L60 and L383-L402).
  Each entry points to a handler specialised by const generics, so fields fixed by the index cost nothing at run time
  (observed in the ARM9 handler file).
- Flag arithmetic has three forms chosen by target: x86 inline assembly, AArch64, and portable Rust
  ([`alu_utils.rs`][d-alu], L1-L17).
- Firmware: BIOS images are optional, and without them a machine is built only with direct boot, the default;
  a card that needs decryption is then refused ([`emu.rs`][d-emu], L171-L175, L236-L239, and L264-L266).
  With no ARM9 BIOS the core uses its built-in high-level BIOS
  (observed in an outline of `core/src/cpu/arm9.rs`),
  and with no firmware image both frontends use a built-in default
  ([desktop][d-femu], L423-L433; [web][d-web], L222-L228); both stand-ins are closed here.

#### Video and audio

- The core knows a renderer through small contracts: for 2D, start and finish a scanline and hand back a frame buffer;
  for 3D, a sending half fed with vertex, polygon, and texture memory, and receiving halves that yield scanlines
  (observed in the two contract files).
  Geometry stays in the core; only rasterisation is pluggable.
- The threaded 2D renderer keeps exact line timing:
  at each line start the emulation thread copies register state and changed VRAM into a shared block,
  and raises an atomic flag on which the render thread, woken once a frame, spins;
  the emulation thread spins until the flag clears before the next hand-over
  ([`lockstep_scanlines.rs`][d-lock], L24-L50, L349-L461, and L693-L730).
  The block is unsynchronised cells guarded only by that protocol.
- Audio is mixed by an ARM7 event every 1,024 cycles and sent in chunks to a boxed sink.
  On the desktop, with the sync-to-audio setting on, the emulation thread parks while the output ring is full,
  so audio paces emulation; otherwise a frame limiter sleeps and then spins
  (observed in `core/src/audio.rs`, `frontend/desktop/src/audio/output.rs`, L115-L136, and the desktop `emu.rs`).

#### Unsafe code

The keyword occurs 138 times in the 18 fetched files that contain it: 75 in 8 core files, 46 in 5 renderer files,
16 in 4 desktop files, and 1 in the web crate.
It serves the pointer tables and the memory they alias
([`bus/access.rs`][d-access], L62-L80),
arrays zeroed in place, the inline assembly,
and hand-declared thread safety for blocks shared with render and audio threads
([`lockstep_scanlines.rs`][d-lock], L50).
No workflow runs Miri, a sanitizer, or a fuzzer
(the four workflows),
and the core silences the lint on pointer alignment casts for the whole crate ([`lib.rs`][d-lib], L17).

#### State

- Save states use a derive of the author's own, from the utility crate, on nearly every hardware structure
  ([`emu.rs`][d-emu], L88-L119); `serde` was seen serving configuration only (in the files read; no search was run).
  Main memory is written by hand and pointer and protection tables are rebuilt after a load (L96-L155),
  and the renderer and batch length are left out ([`gpu.rs`][d-gpu], L80-L81; [`emu/schedule.rs`][d-sched], L34-L36).
- The format and any versioning live in the utility crate, which has no licence, README, or register line,
  so they could not be read.
- The desktop makes and applies states on the emulation thread by message
  ([desktop][d-femu], L548-L598); the web library exports no state call.
  No rewind was found (searched the fetched files and the listing for "rewind").

#### Tests and CI

- No tests: the listing has no test folder, test ROM, or benchmark, and no manifest has development dependencies.
- CI is four workflows on nightly: Clippy, release builds, app bundles, and the web build.
  None runs tests or a format check, and each runs `cargo update` first
  ([release workflow][d-release], L70), so CI ignores the committed lock file.
- No result is published: the [README][d-readme] credits a third-party ARM7 test ROM set (L35) and states no pass rate
  (searched the README, `TODO.md`, the release, and issue titles).

#### Frontends

- The boundary is a builder and a call: the frontend supplies firmware, optional BIOS images, card, model,
  and boxed back ends, receives a machine, and calls run once a frame ([`emu.rs`][d-emu], L157-L183 and L236-L355).
  Input and all else go through public fields: there is no narrow facade.
- Desktop: `winit`, `wgpu`, Dear ImGui through the author's own repositories, one of them a fork, and `cpal`,
  with emulation on its own thread, messages in, and frames out through a triple buffer
  ([desktop][d-femu], L68-L120 and L333-L372).
- Web: a `wasm-bindgen` library that builds a machine, runs a frame, and returns the frame buffer
  ([web][d-web], L123-L200), with the software renderers only.
  There is no libretro, mobile, or headless frontend (listing).

#### Dependencies

- Git dependencies on the author's own repositories, none pinned to a revision in the manifests
  (the committed lock file pins them: [`R4-13`][p413-emus]):
  the utility crate (scheduler, state derive, triple buffer), the decoder at build time, and two GUI bindings
  ([core manifest][d-core-cargo], L34 and L42; observed in `frontend/desktop/Cargo.toml`, L46-L47).
- A legal risk, as a finding: GitHub's metadata shows no licence for the utility crate or the decoder,
  so the GPL-3.0 core cannot be built without two crates of no stated licence,
  and the desktop application needs a third, the author's `wgpu` binding for Dear ImGui
  (metadata, licence field only; none of the three was opened).
  None has a register line, so each is walled here.

#### Hindsight and gaps

- A comment on the flag code for each architecture doubts its usefulness, suggests scrapping it,
  and counts one obscure bug it caused ([`alu_utils.rs`][d-alu], L3-L5).
- `TODO.md` is the author's audit: over 70 hardware behaviours "to research" (L1-L88), and, as missing,
  3D shadow polygons and antialiasing, Wi-Fi, sleep mode, and the GBA slot (L90-L100).
- The claim of accuracy has no measurement behind it, and no reason is stated for any design choice: there is no blog,
  changelog, or design document (searched the listing, the README, and `TODO.md`).
- Not opened: both slow-path bus files, timers, DMA, the geometry engine, the ARM7 interpreter.

### gopher64

No code was read for this section.
"States" means that the README, a release note, or a commit title says so in its own words;
"(inference)" means the note reasons from such words.
A title says that something changed, never how.
Release notes are cited by tag from the [releases list][g-rel] and titles by date from the [commit list][g-commits].

#### Project and licence

- The [README][g-readme] states a Nintendo 64 emulator with rollback netplay, homebrew support, upscaling, cheats,
  save states, and RetroAchievements.
- It states: "Gopher64 is licensed under the GPLv3 license.
  Many portions of gopher64 have been adapted from mupen64plus and/or ares." (README, "license").
  It does not say which parts, from which project, or under which version of the GPL,
  and the [licence file][g-licence] is the plain GPL version 3 text with no project copyright line (observed).
  That mix is why the
  [survey](../../topics/systems/nintendo/R1-16-nintendo-64-family.md#register-re-check-and-tier-calls) walls it.
- The project's [Flathub description][g-flathub] calls it "the successor to Simple64", "written from scratch"
  (secondary: the project's metadata as Flathub serves it).
- One author made 1,233 of 1,282 commits (contributors list).
  The first commit is of 2023-10-04; v1.0.0 came on 2025-01-30 and v1.2.4, the 83rd release, on 2026-11-28.
  Builds, by asset names: Windows and Linux on x86-64 and ARM64, macOS on ARM64, and Android since v1.1.22.

#### Workspace and crates

Prose does not show the crates, what each owns, or the features.
It states edition 2024 (v1.0.8), a minimum Rust version of unstated value (v0.1.18), a lock file added only at v1.0.3,
and a build that clones submodules and yields one binary (README).
The toolchain follows each stable release (inference from titles such as "Update to Rust 1.92.0", v1.1.11).

#### Time

- Not shown: the loop, which processor leads, the scheduler, and the granularity.
  The design counts cycles and schedules events from its first week (inference from titles of 2023-10).
- It states that timings were updated "based on" a repository that it gives only by address (v1.2.0).
  That repository is closed in the register, which is why it has no link here, and it was not opened,
  so what the program is could not be checked; its name suggests a system benchmark (inference).
- The second processor is brought level at chosen points, not stepped in lock
  (inference from titles on "sync points", v0.1.25).
  v1.1.6 re-enables "selective RDP sync", which it calls "a performance enhancement",
  and v1.0.4 had turned a sync optimisation off "to be safe".
  That the renderer runs apart from emulation and is brought level with emulated memory only
  when needed is an inference from that phrase and from titles such as "track RDP RDRAM writes" (v1.0.8).
- It states that a few games have races in their code
  that are hard to overcome "without near-perfect emulated timing" (v1.2.4):
  the author's own measure of where timing stands.

#### Buses and devices

Nothing is shown: no prose discusses traits, enums, generics, ownership, or dispatch.
Titles hint that memory access goes through lookup tables that are rebuilt after a state load (2026-05-31),
with an address-translation cache in front (2026-10-30) (inference).

#### Processor

Interpreter or recompiler is stated nowhere.
A search of the 1,282 titles for "jit", "recomp", and "dynarec" found none,
and titles show the second processor caching decoded instructions from the first week,
so both are taken to be interpreters (inference).
The vector unit is carried to ARM through a translation header for x86 vector intrinsics
(inference from titles that vendor and then track that header).

#### Video and audio

- It states the renderer: "Update parallel-rdp vulkan backend" (v1.1.1), with repeated updates since 2024,
  which confirms what the survey held as an inference.
  The renderer is C++ reached through generated bindings
  (inference from the title "Use bindgen for FFI interface", v0.1.16).
- Audio goes to SDL streams, kept in step by small pitch changes driven by queue length
  (inference from two titles of 2026-01-20 and one of 2026-11-15; v1.1.12 and v1.2.2).

#### Unsafe code

Not countable.
It exists at the C and C++ boundary and in the vector code
(inference from the titles "Add unsafe keyword for extern C", v0.1.10, and "Cleanup unsafe functions", v0.1.17).
No title mentions Miri, a sanitizer, or fuzzing (searched for "miri", "sanit", and "fuzz").

#### State

- It states save states since v1.0.5, ten slots (v1.1.3), and rewind of up to 30 seconds "in 1-second steps" (v1.1.24).
- They are encoded with the `postcard` crate, compressed, and written on another thread,
  and the memory tables and the speed limiter are left out (inference from titles of 2026-04 to 2026-06).
- Netplay reuses the path (inference from the title "don't re-run cheats when loading netplay rollback states",
  2026-11-11). v1.1.24 states: "The netplay system has been rewritten from the ground up,
  and is now based on" a rollback library, at first with input delay only; rollback was enabled in v1.2.0,
  on 2026-11-12.
  Titles add a deterministic real-time clock (2025-02-27) and a seed, later an option for a fixed one
  (2026-10-13, 2026-11-20); that these serve netplay is an inference.
- Versioning is not shown.
  Peers are matched by the build's git hash (v1.0.5), so states are not expected to cross versions (inference).
  A change to save file names orphaned old saves (v1.0.2), and input profiles had to be made again twice
  (v1.1.5, v1.1.34).

#### Tests and CI

Not shown: unit tests, a test ROM harness, stored results, or fuzzing.
Titles mention an RSP test, a "test rom", and "systemtest fixes"; none says that CI runs one,
so the test programs are taken to be run by hand (inference).
CI builds, lints, audits dependencies, signs, and attaches release assets (titles).
No result is published (searched the README, the store pages, and the release notes),
and a comment by the author's account says there is no compatibility list ([store page][g-itch]; lead).

#### Frontends

One application with no plugins ([Flathub description][g-flathub]).
The GUI moved from egui to Slint in v1.0.18 and became optional in the build in 2026 (titles).
Android is an APK (asset names, since v1.1.22) with a touch controller (v1.1.38);
that it uses SDL's Android glue is an inference from titles of 2026-10-04 and 2026-10-07.
No web build or libretro core appears (searched the titles for "wasm" and "libretro").

#### Dependencies

Named in notes and titles only, with no manifest read: SDL3 after SDL2 (v0.1.22), parallel-rdp with MoltenVK on macOS,
Slint after egui, the `ggrs` rollback library, `postcard`, `bindgen` and `cc`, and the RetroAchievements C library.

#### Hindsight and gaps

- The project is the successor to an earlier emulator
  and was written from scratch, by the Flathub description (secondary); the reasons are not stated.
- Netplay was rewritten after 16 months,
  and the author wrote "I released the new netplay code a little prematurely" (v1.1.28): five releases in sixteen days,
  from v1.1.24 to v1.1.32.
- v1.2.4 adds "some per-game ROM patches to overcome timing challenges",
  while the Flathub description still says it "does not use any per-game hacks or settings":
  the principle was given up where timing fell short.
- Prose could not show the crate layout, the scheduler, the bus and device design, dispatch and ownership,
  unsafe counts, the state format and its version, the test content, what the emulation side exposes to the GUI,
  or which files derive from which project under which GPL version.

### rustboyadvance-ng

#### Project and licence

[rustboyadvance-ng][r-repo] is a Game Boy Advance emulator and debugger by one author, MIT licensed and open tier by the
[family survey](../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#dedicated-emulators-open-tier).
The repository dates from 2019-06-21.
Work comes in bursts: 2019-06 to 2020-11 with gaps of months, 2021-06 to 2021-07, 2022-09,
single commits in 2022 and 2024, then 2025-03 to 2025-09 and 2026-04 to 2026-08 (commits list, tallied by month).
There is no versioned release, and every crate is 0.1.0.
A BIOS image is required: "You need to obtain a gba bios binary." ([README][r-readme], L56).
The README then links a replacement BIOS in a closed repository; that link was not followed.

#### Workspace and crates

Nine members ([root manifest][r-cargo], L1-L16).

| Crate | Owns |
|---|---|
| `arm7tdmi` | the processor: decode, execute, disassembly, exceptions, the memory interface a host supplies |
| `rustboyadvance-core` | the machine: bus, device hub, scheduler, video, sound, DMA, timers, cartridge, debugger glue |
| `rustboyadvance-utils` | shared-pointer wrappers, an audio ring buffer, file helpers |
| five under `platform/` | SDL2 (the default), WebAssembly, JNI for Android, libretro, and terminal frontends |
| `fps_bench` | a headless binary that reports frames a second |

- Dependencies run one way: frontends, core, processor, utilities; the processor crate knows nothing of the console.
- The core is edition 2024 with minimum Rust 1.88
  ([core manifest][r-core-cargo], L5-L6), though the [README][r-readme] still says 1.51 (L35).
  A console debugger sits behind a feature (L59-L62 of the manifest); GDB support is always compiled in
  (observed in `core/src/lib.rs`, L47, where its module has no feature condition).
  The toolchain file names the stable channel (observed in `rust-toolchain.toml`).

#### Time

- The processor leads.
  Every access it makes goes through the bus, which looks up the cost by region, width, and sequential or not,
  from tables rebuilt when the wait-state register is written, and adds it to the scheduler's counter
  ([`sysbus.rs`][r-sysbus], L51-L145 and L505-L546).
- The scheduler is a binary heap of event kind and due time beside that counter; the kinds are a closed enumeration:
  end of run, four video phases, a sound sample and four kinds for the tone and noise generators, DMA start,
  and timer overflow ([`sched.rs`][r-sched], L10-L37 and L104-L108).
- A frame is a cycle budget.
  The loop pushes an end-of-run event, steps while the counter has not passed the earliest event,
  then drains due events; a step is a unit of DMA, an instruction, or, when halted, a jump to the next event
  ([`gba.rs`][r-gba], L298-L366).
- Events are checked between instructions, so a handler runs late by up to an instruction.
  A comment accepts it: "most events will be handled late by a few cycles" (L373-L375),
  traded for not checking the queue on every cycle.
  Lateness does not build up, because a follow-up event is scheduled from the time its parent was due (L393-L396).
- Each of the two frame routines keeps a carry-over between frames that is named for the overshoot.
  As computed, the frame budget minus the cycles run, floored at zero, it is zero whenever a frame ran its whole budget,
  so an overrun is not taken off the next frame (inference from the arithmetic, L222-L237 and L331-L366).
  It is a function-local mutable static, so the value belongs to the process, not to one machine,
  and is outside the save state (L222-L237; the consequence is an inference).
- Time is a pointer-sized count, which would overflow after about 256 s on the 32-bit web build,
  and a cancel rebuilds the heap
  ([R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model); calculated there).
- Video advances by line phase and renders a whole scanline at once ([`gpu/mod.rs`][r-gpu], L352-L431).
  No catch-up of a device on access was found (searched the machine, scheduler, bus, hub, video, and sound files).

#### Buses and devices

- The processor is generic over one memory trait: loads and stores of three widths,
  each told whether the access is sequential, and an idle-cycle call.
  The bus implements it, so those calls are static dispatch ([`memory.rs`][r-mem], L34-L77).
- Address decode is a match on the top address byte: BIOS, two work RAMs, the device hub, video memory, cartridge,
  save memory, or open bus ([`sysbus.rs`][r-sysbus], L310-L340).
  Devices are concrete fields of one hub structure, with no device trait objects ([`iodev.rs`][r-iodev], L29-L49).
  Dynamic dispatch was seen in two places in the files read:
  the boxed audio sink and instruction handlers as function pointers
  (observed in `core/src/sound/interface.rs`, L53, and [`build.rs`][r-build], L388-L438;
  the debugger files were not searched).
- Shared ownership is done two ways, both unchecked ([`utils/src/lib.rs`][r-utils], L132-L204).
  One is a counted pointer around an unchecked cell that hands out mutable access with no run-time borrow check;
  its comment: "SAFETY: Up to the user to make sure the usage of the shared object is safe".
  The other is a bare raw pointer with a safe dereference and a null default.
- The machine holds the processor and counted pointers to bus, hub, and scheduler.
  The processor holds one to the bus; the bus holds them to hub and scheduler and a raw pointer back to the processor,
  for open-bus values; the hub holds a raw pointer back to the bus
  ([`gba.rs`][r-gba], L30-L38 and L83-L121; [`iodev.rs`][r-iodev], L41-L48).
- The stated reason is speed: "we are sacrificing runtime safety checks for performance."
  ([`sched.rs`][r-sched], L312-L313).
  The verdict is beside the hub's back-pointers: "my ownership design sucks" ([`iodev.rs`][r-iodev], L42).
- Event handlers already avoid the cycle: the loop borrows the hub and passes each handler the pieces it needs
  ([`gba.rs`][r-gba], L370-L392).

#### Processor

- An interpreter with a modelled three-stage pipeline: a step fetches one opcode,
  costed as the previous instruction decided, shifts a two-slot prefetch queue, and executes the oldest;
  a branch refills the queue with costed fetches ([`cpu.rs`][r-cpu], L402-L485).
- Decode tables are generated: a build script writes a 1,024-entry Thumb table and a 4,096-entry ARM table,
  whose entries point to handlers specialised by const generics that the script computes from the index
  ([`build.rs`][r-build], L11-L30 and L388-L452).
- The script repeats the crate's decoder, by its own comment a copy slightly adjusted (L10);
  the reason is that a build script cannot use the crate it builds (inference).
  The author: "TODO - don't do this in the build script and use `const fn` instead when it becomes stable" (L441).
- No recompiler or block cache was found (searched the processor files read and the listing).

#### Video and audio

- Video is a software scanline renderer in the core that fills a 240 by 160 buffer of 32-bit pixels,
  which the frontend borrows after each frame ([`gpu/mod.rs`][r-gpu], L105-L135).
  There is no thread and no GPU renderer, and mosaic is switched off (L326).
- Only the two sampled channels are mixed.
  A scheduler event fires for each output sample, and the value passes through a resampler to the host's rate
  ([`sound/mod.rs`][r-sound], L95-L101 and L322-L343).
  The four tone and noise channels are not emulated: their event kinds end in a panic path (L345-L354).
- Samples leave by push, through a sink trait of two methods.
  The stock sink is the producer half of a lock-free ring whose consumer half the frontend drains,
  and a full ring drops samples silently (observed in the sink file).
- The core has no audio sync: the SDL2 frontend sleeps to a fixed frame time ([`main.rs`][r-sdl], L236-L245).

#### Unsafe code

The word occurs on 78 lines of the 31 Rust files fetched: 5 in the utilities, 4 in the processor crate, 6 in the core,
58 in the JNI frontend, 2 in the libretro frontend, and 3 in commented-out SDL2 code.
The count understates the exposure: both wrappers give mutable access safely, so each use of a shared bus, hub,
or scheduler is an unchecked alias with no keyword where it happens (inference from the wrapper file).
An outside soundness report on the raw-pointer wrapper has been open since 2024-12-10 ([issue 177][r-i177]).
No workflow runs Miri, a sanitizer, or a fuzzer.

#### State

- A save state is one structure derived with `serde` and encoded with `bincode` 2 in fixed-width form:
  the scheduler with its heap, the hub, the cartridge, both work RAMs, interrupt flags, and processor state
  ([`gba.rs`][r-gba], L41-L49 and L167-L179).
- Left out: the ROM, the BIOS, debugger state, and every shared pointer, which is skipped and defaulted.
  Loading therefore ends with a manual pass that reconnects each pointer in order (L181-L201).
- The structure has no version field and no magic number (observed, L41-L49).
  The author's [issue 12][r-i12] of 2020-01-21, "Savestates break on minor changes",
  proposes custom serialisation with as few fields as possible;
  it is still open. bincode's development ceased with 3.0.0
  ([R2-08](../../topics/techniques/R2-08-save-states.md#rust-encodings-and-their-limits)).
- No rewind was found (searched `gba.rs`, the SDL2 main file, and the listing).
  The SDL2 frontend exposes one snapshot file
  ([`main.rs`][r-sdl], L150-L181); the Android app's file names suggest a list of snapshots (listing; not read).

#### Tests and CI

- A harness added on 2026-04-07 embeds test ROMs from the [gba-tests][gba-tests] submodule,
  runs each to its idle loop within a frame budget, and reads the number of the failing test from a processor register
  ([`gba_tests.rs`][r-tests], L113-L321).
  There are six such runs; the oracle is each ROM's own check, and the BIOS run is ignored because it needs a real BIOS.
- A Criterion benchmark runs 60 frames of a demo with the bundled replacement BIOS (observed in the benchmark file).
- CI is three jobs that only build: SDL2 on Linux and Windows and an Android package ([workflow][r-ci]).
  No step runs the tests, a lint, or a format check.
- No result is published.
  The author's [issue 93][r-i93] of 2020-05-17, still open, says:
  "The ARM7TDMI emulation isn't counting cycles accurately.
  Need to pass most of the mgba-suite timing test".

#### Frontends

The boundary is the same for all: build from BIOS bytes, a cartridge, and a boxed audio sink; run a frame;
borrow the frame buffer; write the key state; save to and restore from a byte vector
([`gba.rs`][r-gba], L71-L75, L125-L130, L167-L201, L211-L228, and L439-L441).
There is no frontend trait and no video call-back; the frontend owns the loop and the pacing.

| Frontend | What it needed beyond the boundary |
|---|---|
| SDL2 desktop | an audio call-back that drains the ring (its `audio.rs`, L14-L23); sleeps to frame time |
| WebAssembly | pixel conversion for the canvas; JavaScript polls samples (observed in its file) |
| JNI and a Java app | a native loop under a run state; calls back into Java (observed in its file) |
| libretro | one frame for each host call; a fixed 44.1 kHz (observed in its file) |
| terminal | a timer task; frames as terminal graphics; by an outside contributor in 2025-06 (commits list) |

A GDB server runs on its own thread and reaches the machine through a channel, drained once a frame
([`gba.rs`][r-gba], L239-L270).

#### Dependencies

`serde` and `bincode` for state, bit-field crates, `zip`, and `sha2`
([core manifest][r-core-cargo], L8-L50);
`gdbstub` comes through the processor crate (observed in `arm7tdmi/Cargo.toml`, L20-L21).
The core depends on a command-line parser and terminal-colour crates even without the debugger feature (observed).
The libretro frontend uses the author's fork of a binding crate by git branch,
and prebuilt SDL2 binaries for Windows are committed (listing).

#### Hindsight and gaps

- Ownership, save states, and the build script each carry the author's own complaint, quoted above.
- The gaps are the author's: the mGBA suite's timing, memory,
  and I/O read tests were reported as not passing in his issues 93 to 95 of 2020-05-17, all still open,
  with no later result published; mosaic; the tone channels.
- A replacement BIOS binary of unclear licence sits in the benchmark folder.
  The MIT grant does not plainly cover it, which is a legal risk recorded here as a finding.

### TetaNES

#### Project and licence

[TetaNES][t-repo] is an NES emulator by one author, begun in 2019,
licensed "MIT or Apache-2.0" and open tier by the
[family survey](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#nes-and-famicom-emulators).
Its [README][t-readme] says "It is a fairly accurate emulator that can play most NES titles." (L37-L45).
Ten releases came between 2026-02 and 2026-11, ending in 1.0.0 on 2026-11-24
(changelog headings; the releases list also has a 0.14.0).
The repository carries notes for a coding agent, [`CLAUDE.md`][t-claude] and rule files, which describe the design;
they are used here as the author's prose, as data, and are partly stale: they count three crates where there are four.

#### Workspace and crates

Four members, edition 2024 ([root manifest][t-cargo], L4-L17).

| Crate | Owns | Toolchain |
|---|---|---|
| `tetanes-core` | the emulation library, with cartridge loading and save format; on crates.io | stable, 1.88 |
| `tetanes` | desktop and web application: `winit`, `egui`, `wgpu`, audio, rewind, replay, debugger | nightly |
| `tetanes-libretro` | a libretro core as a C dynamic library, depending only on the core | stable, 1.88 |
| `tetanes-utils` | four developer tools | workspace |

- The core is versioned apart from the application and is the one core here that is treated as a product.
  By default only the facade, cartridge loading, input devices, frame and audio output, and save files are public;
  a feature named `unstable` makes the component modules public, outside semantic versioning:
  "What you can reach without opening the case is stable" ([core README][t-core-readme], L131-L166).
  Each module is compiled as public or private on the feature ([`lib.rs`][t-lib], L22-L64).
- All three in-tree consumers enable that feature
  (observed in their manifests), so the stable surface is used only by outsiders (inference).

#### Time

- The processor leads, and there is no scheduler or event queue.
  Each processor bus access is one cycle in two halves, each adding master-clock units that depend on the region.
  At both halves the video chip is run dot by dot until it has caught up, and at the first half the board,
  the audio unit, and the input ports are clocked
  ([`cpu.rs`][t-cpu], L740-L756 and L901-L931; [`bus.rs`][t-bus], L403-L421).
- So the video chip is advanced by the dot at positions inside a processor cycle, and the board by the processor cycle,
  and only if it declared a hook.
  The audio unit is lazy: channels advance when a register write or a block boundary needs it (observed in its file).
- Accuracy inside an instruction comes from the instruction code making each real and dummy bus access in order,
  each spending its cycle ([`cpu.rs`][t-cpu], L911-L919).
  Interrupts are sampled at the second half of each cycle with a copy one cycle old, which gives the hardware's delay
  (L40-L43 and L749-L756), and DMA is handled in the read path (L758-L770).
- The outer loop is the frame; the facade also steps by scanline or instruction for debuggers and tests
  ([`control_deck.rs`][t-deck], L1-L28), and runs for a given number of seconds, returning the cycles used.
  Since 0.15.0 a frame call clocks at most one NES frame
  ([R2-10](../../topics/techniques/R2-10-core-and-frontend.md#the-call-unit)).
- Run-ahead is in the facade: clock a frame, copy the console, clock more frames, show the last,
  and swap the copy back (L1354-L1368).

#### Buses and devices

- One concrete container owns everything emulated: processor registers, video, audio, input, the board,
  cartridge memory, and work RAM ([`bus.rs`][t-bus], L85-L101).
- Borrowing is solved by placement, not by cells.
  Processor and video are plain state, and what they do is written as methods of the container,
  "since a memory access moves the whole console" ([`cpu.rs`][t-cpu], L5-L8).
  One exclusive borrow lets a read clock everything.
  No counted or interior-mutable state was found on the emulated path in the 14 core files first fetched (observed).
- There are no generics over a bus and no component traits.
  Release 0.15.0 removed nine traits because nothing in the workspace was generic over them:
  they bought no polymorphism and cost imports and name clashes
  ([`CLAUDE.md`][t-claude], L108-L118; [core changelog][t-changes], L296-L299).
- Cartridge memory is one allocation behind two tables of 1 KiB pages,
  16 entries for the video side and 64 for the processor side.
  A read is a table lookup with no dispatch on the board;
  a board holds only registers and rewrites entries when one is written ([`memory.rs`][t-memory], L1-L23).
- Boards are an enum, one variant for each board, with static dispatch,
  "since board dispatch sits on the hottest paths in the emulator" ([`mapper.rs`][t-mapper], L6-L9).
  One table, a row for each board, generates the variants, the forwarding, and the loader's choice by mapper number,
  in place of six hand-kept lists that "each fail differently
  when one is forgotten, two of them only at runtime" (L218-L245).
- Each board declares flags for its optional hooks, and the container tests a cached bit before calling
  ([`bus.rs`][t-bus], L408-L420).
  Seven large boards are boxed to keep the enum small
  (counted in the table of [`mapper.rs`][t-mapper], L724-L819; the rule file on mappers names five).
- The table has 50 rows (counted).
  The choice of mapper prefers a bundled per-game database, which is closed here, over the ROM header.

#### Processor

A plain interpreter with no generated code:
a constant table of 256 entries maps an opcode to an operation and an addressing mode,
official and unofficial opcodes alike
([`cpu.rs`][t-cpu], L1272-L1296; the table itself is in `tetanes-core/src/cpu/instr.rs`, observed).
The core's one build script bakes a colour table for the video filter
(observed in `tetanes-core/build.rs`); the application has a build script of its own (listing).
A breakpoint stops between instructions, because a stop part way through "has no clean way to unwind" (L935-L975).

#### Video and audio

- The video chip renders by the dot into a buffer of palette indices, and the facade applies a filter,
  plain or a composite simulation, to make RGBA ([core README][t-core-readme]).
  Its comment calls the composite filter a translation of Bisqwit's code, whose copy in Mesen the register closes
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#from-frame-to-screen)).
- Audio is not sampled on each cycle.
  Each change of amplitude is added as a band-limited step at a position between samples,
  and samples at the output rate are read from the running sum, so cost follows the number of changes
  ([`band_limited.rs`][t-blip], L13-L27).
  It replaced a chain of decimating filters in 0.15.0.
- The application holds its audio queue half full by nudging the core's sample ratio each frame
  ([`emulation.rs`][t-emu], L1577).
  Emulation runs on its own thread when the host has more than one core, blocks on a bounded channel of events,
  and returns frames through a channel that recycles buffers (L190-L285).

#### Unsafe code

None in the 15 core files and the 11 application files fetched; 82 other core files, the 50 boards among them,
were not fetched, so a core free of unsafe code is not shown.
The libretro crate has at least 74 lines in the four files first fetched: the exported C functions,
hand-written C type declarations, and the single core instance,
held in an unsynchronised cell because a lock "would buy nothing" with one instance on one thread
([`core.rs`][t-lr-core], L105-L155).
The keyword also appears in its options, input, and log files, which adds 33 lines, and in its tests (counted).
Layout tests check the hand-written C types (observed in `tetanes-libretro/src/sys.rs`, L328-L358).
Every export that can panic goes through a guard that catches the unwind.
The house rule is "Avoid `unsafe` unless absolutely necessary" ([`CLAUDE.md`][t-claude], L159).
No workflow runs Miri, a sanitizer, or a fuzzer (searched the eight workflows and the task file).

#### State

- A save state is the container and nothing else: `serde` derives, MessagePack with field and variant names, deflate,
  behind a magic string and a one-byte version, 4 at this commit ([`fs.rs`][t-fs], L21-L27 and L99-L165).
- The version is apart from the crate's.
  With named fields, a field added with a default, removed, or reordered needs no bump;
  a bump is for a field that changes meaning (L21-L26).
  Battery RAM has its own version, so that a change to the state cannot make save games unreadable (L29-L39).
- The promise: "Any `1.x` release loads files written by `0.16` or any later release"
  ([core README][t-core-readme], L187-L191).
- Before 0.19.0 states were positional `bincode`, version 3.
  One module still reads them with the current types, with an old shape kept only for a type that has changed
  ([`fs/v3.rs`][t-v3], L1-L55).
  The cost: any field change breaks version 3 loading until the old shape is copied in.
- Fixtures of the old format, and a file of hashes of every board's version 3 bytes, are in the tests
  ([`CLAUDE.md`][t-claude], L125-L129); they were not opened.
  Each board has a number assigned once for the old format, and its variant name tags it in the new,
  since "reordering rows silently reinterprets every existing save state" ([`mapper.rs`][t-mapper], L258-L260).
- Power-on RAM defaults to random, drawn from an unrecorded host source; replays start from a stored console state
  ([R2-08](../../topics/techniques/R2-08-save-states.md#what-breaks-determinism)).
- ROM data is left out, page tables and hook flags are rebuilt after a load,
  and a state carries the ROM's CRC32 and is refused for another cartridge.
  Load, rewind, and run-ahead restore through one routine; a load also carries the player's settings across,
  a step that run-ahead skips ([`cpu.rs`][t-cpu], L102-L105 and L460-L567).
- Rewind is a ring of serialised states, one for each interval of frames; frames are rendered again, not stored.
  The libretro crate pads a state with zeros to a size promised once, because netplay checksums the whole buffer
  (both observed, in the rewind file and the libretro state file).

#### Tests and CI

- A harness in the core declares a test for each named ROM.
  A file in each family folder lists frame numbers, each with an expected 64-bit hash of the frame buffer,
  an input to inject, a status code that the ROM leaves in cartridge RAM, a count of the report tones it plays,
  or a coarse audio profile ([`common.rs`][t-common], L233-L470).
- For most tests the stored hash is the emulator's own earlier output, accepted after a person looked at the image
  (observed in the rule file on testing);
  only the status code and the count of report tones, where one tone means a pass, are the ROM's own verdict
  (L299-L310 and L445-L451).
  The audio profile check is called "a change detector, not a correctness oracle" (L398 of the harness).
- Unit tests in the fetched files, as floors: 114 in the core, 55 in eight files of the libretro crate,
  which drives its exported functions through a whole lifecycle, and 21 in the application (counted);
  157 test ROM files are committed, among 200 files in the test ROM folder (listing).
- CI, on pushes to the main branch and on pull requests: format;
  Clippy with warnings denied on three systems and the web target, and on nightly, stable, and 1.88 for the core;
  the three test suites; and a check that the libretro library exports all 25 symbols ([`ci.yml`][t-ci]).
  Only format, lint, and audit are required to merge, and the stored hashes use Rust's default hasher,
  not promised stable across releases
  ([R2-15](../../topics/techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge)).
- No result is published: no accuracy table or pass list was found in the README or the releases read.

#### Frontends

- The stable contract is a pull model: build the facade, load a ROM, clock a frame, take the samples and the RGBA frame,
  set input, save and load state through readers and writers ([core README][t-core-readme], L82-L150).
  The call-backs found are the debugger hook, a shared trait object, and a stop condition that two stepping calls accept
  (observed in [`control_deck.rs`][t-deck], L801-L812, L1579, and L1740, and in `tetanes-core/src/debug.rs`, L537;
  the facade's public methods were searched for others).
- The core has no window, audio-device, or GPU dependency; it does own file access,
  with a browser storage back end on the web ([core manifest][t-core-cargo], L34-L51).
- The application serves desktop and web; the libretro core has hand-written C bindings with no binding crate.

#### Dependencies

All from crates.io, with no git dependency, fork, or submodule (manifests).
The core needs `serde`, `rmp-serde`, `bincode` for old files only, `flate2`, and a few small crates
([core manifest][t-core-cargo], L34-L51); the application adds `wgpu` 30, `winit` 0.30, `egui` 0.35, and `cpal` 0.18.
A weekly workflow checks licences and advisories, and also runs on pushes and pull requests ([`R4-13`][p413-emus]).

#### Hindsight and gaps

- The changelogs are the record, and 0.15.0 of 2026-08-06 is the redesign: ownership flattened into one container,
  nine traits deleted, page tables in place of banking in each board, board plumbing from one table,
  ROM taken out of states, and run-ahead by copy in place of serialising ([core changelog][t-changes], L273-L370).
  An earlier split of the board traits, in 0.12.0, was undone by it.
- 0.16.0 packed hot fields and broke existing states; 0.19.0 then moved to named fields
  (L185-L186 and L80-L81 of the changelog).
- No FDS support was found: no file name in the listing contains "fds", "disk", or "bios",
  and the board table has no entry for mapper 20 (also searched some 30 fetched files).
- Legal risks, as findings: committed third-party test ROMs and 18 homebrew ROMs with unknown terms,
  a game database built from dumps, and benchmark figures taken from a private library of commercial games.
- One system with one processor: nothing here shows how the container design carries to several processors.

### MartyPC

#### Project and licence

[MartyPC][m-repo] emulates the IBM 5150 and 5160, a generic Turbo XT, the PCjr, and the Tandy 1000
([README][m-readme], L52-L57).
No family survey covers it; the register, [R0-01](../../topics/policy/R0-01-clean-room-policy.md),
[R0-04](../../topics/policy/R0-04-glossary-and-conventions.md),
and [R0-05](../../topics/policy/R0-05-source-map.md) name it.

- Licence and tier: the [licence file][m-licence] is headed "MIT LICENSE",
  with a copyright line of 2022 to 2026 and the MIT terms, and the manifest says MIT; GitHub's detector reports "Other",
  with no recognised licence (repository record).
  The tier is open.
  The project moved to MIT in 0.1.2 of 2023-06-29, and the [changelog][m-changes] does not name the earlier licence.
- Purpose: a hobby project to learn Rust, begun in April 2022, that became a tool for programmers of old PCs,
  who "can see and measure the exact cycle-by-cycle execution of their code" (README, L27-L33).
- Closed parts, by name and size in the listing: 13 replacement BIOS images of 8,192 bytes,
  an option ROM image in two places, a VGA BIOS image, five character ROM images in two places,
  four 512-byte images named for DOS boot sectors, a 32.7 MB hard disk image, ROM definition files,
  and the microcode and decode ROM files of both processor folders.
  No IBM BIOS or BASIC image is in the listing.
- Hazard and legal risk, as a finding:
  the [credits file][m-credits] says the distribution holds third-party software "included by permission,
  license terms or fair use" (L22-L39) and does not say which item rests on which,
  and the boot sector and character ROM images carry no licence in a tree labelled MIT.
  A project that copied the layout would ship firmware-like data under its own licence label.

#### Workspace and crates

Twenty-two crates, 18 libraries and 4 binaries, at one version, edition 2021, minimum Rust 1.92
([root manifest][m-cargo], L1-L14; counted from the listing);
the toolchain file pins 1.92.0 (observed in `rust-toolchain.toml`).

| Crates | Own |
|---|---|
| `marty_core` | processor, system, and device emulation; built as a Rust library and a C dynamic library |
| `marty_common`, `marty_config` | shared types; configuration, command line, web query strings |
| `marty_frontend_common` | frontend services: resources, machines, media, input, timing |
| three `marty_egui` crates | menus and debugger windows |
| nine display crates | shared types, a back-end trait, two back ends, a manager, three scalers, a card renderer |
| `marty_vhd`, `marty_web_helpers` | hard disk images; web helpers |
| `martypc_eframe`, `martypc_headless` | the frontend, native and web; a command-line tool for processor tests |
| two more binaries | a tool that builds a disk image; a launcher stub |

Sources: the [library guide][m-lib-readme] (L4-L23) and the guide to the binaries (observed).
The core depends on `marty_common` alone among them ([core manifest][m-core-cargo], L13-L14).

#### Time

- The processor leads.
  The run call takes a cycle budget and repeats: step one instruction, run every device for the cycles it took,
  pass the interrupt line back, and finish the instruction ([`machine.rs`][m-machine], L1341-L1602).
- Inside an instruction the processor advances a clock cycle at a time.
  A cycle routine moves the bus state machine through its T-states, makes transfers on the right one,
  drains wait states, and advances a DMA refresh state machine ([`cycle.rs`][m-cycle], L234-L470).
- There is no event queue (observed in the machine and bus files).
  After each instruction the bus runs all devices in a fixed order,
  with the time given both in system clock ticks and in microseconds ([`bus/mod.rs`][m-bus], L1554-L1810).
  On a port or memory-mapped access the bus hands the device the cycles elapsed in the current instruction,
  so the timer, the video cards, and the FM sound card can tick themselves up to the access before they answer
  ([`bus/io.rs`][m-io], L46-L79, L140-L149, L210-L262, and L342-L363); the other devices are handed zero.
  The timer catches up on a write only,
  and its next regular run subtracts the time it advanced
  ([R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md#catch-up-from-a-leading-processor-and-lockstep)).
- Two events are armed inside the processor in its own cycles, the next timer interrupt and the next DRAM refresh
  ([`machine.rs`][m-machine], L1764-L1790),
  which lets a refresh take the bus in the middle of an instruction (inference).
- The author doubts the granularity: "is it critical to run devices for 3 cycles on NOP, for example?" (L1552-L1554).

#### Buses and devices

- Ownership is a tree: the machine owns the processor, the processor owns the bus,
  and the bus owns memory and every device.
  The reason is stated: "This ownership hierarchy allows us to avoid needing RefCells for devices."
  ([`bus/mod.rs`][m-bus], L462).
- A device that needs the bus is held in an optional slot.
  The bus takes it out, calls it with the bus as an argument, and puts it back
  (L465-L466; [`bus/io.rs`][m-io], L240-L262).
- The device set is closed and named: a field for each chip or card,
  an enumeration of port-mapped kinds with a map from port to kind,
  and one of memory-mapped kinds with a fast table indexed by 8 KiB block of the address space
  ([`bus/mod.rs`][m-bus], L122-L124, L316-L334, and L431-L555).
- Dispatch is mostly static.
  Two small traits describe a port device and a memory-mapped device, and the bus matches on the kind;
  a port may also map to a boxed device object ([`bus/mod.rs`][m-bus], L336-L339, read on 2026-12-04).
  Families with alternatives, such as disk controllers and video cards, are enums with hand-written forwarding
  (observed in the dispatch file).
- The processor is an enum of two implementations behind one trait, forwarded by the `enum_dispatch` crate (observed);
  it holds its validator as a boxed trait object behind a feature ([`cpu_808x/mod.rs`][m-cpu], L598-L599).
  The [changelog][m-changes] admits the cost:
  "There is a slight performance hit involved in not hardcoding a specific CPU" (L366-L370).
- Video cards are an enum of boxed cards and one large trait that the frontend sees as a trait object
  ([`videocard.rs`][m-videocard], L154-L163 and L352-L466).
- Memory keeps a parallel byte of flags for each address, so the hot path tests a bit before any lookup
  ([`bus/mod.rs`][m-bus], L126-L132).

#### Processor

- An interpreter.
  Decode is apart from execution and works on any byte source, so it also serves the disassembler
  ([`decode.rs`][m-decode], L29-L34); its table of 352 entries was skipped (Scope).
- Execution follows the processor's published microcode:
  for each opcode the handler spends "cycles equivalent to the microcode routine" and usually passes the line number on
  for traces ([`execute.rs`][m-execute], L49-L59).
  That one emulated cycle stands for one microcode line is an inference.
  This note records that granularity and nothing of the microcode's contents, whose files are closed.
- The bus interface unit is a state machine of its own,
  with the prefetch queue and the delay when a late request aborts a code fetch ([`cycle.rs`][m-cycle], L246-L296).
  The model rests on a bus access of 7 cycles whose 3-cycle address phase overlaps the previous transfer
  ([`cpu_808x/mod.rs`][m-cpu], L700-L706).
- The V20 is a second folder that repeats most of the first's file set
  (24 shared names, six of its own; listing),
  with timings not yet adjusted from the 8088 that was its base: "Cycle-based, but not fully cycle-accurate"
  ([README][m-readme], L64).

#### Video and audio

- The CGA clocks dynamically: it advances by the character, 8 pixels,
  and drops to single pixel clocks when the processor touches it in the middle of a character, until it is back in phase
  ([`cga/mod.rs`][m-cga], L29-L33 and L869-L872).
- A card has one of two rendering modes: in the direct mode it draws into its own double buffer,
  and in the indirect mode a renderer draws from its video memory ([`videocard.rs`][m-videocard], L192-L197).
  The README says the emulator simulates "the entire display field - including overscan" (L76),
  and the frontend picks an aperture, a visible part of that field, when it renders (L328-L344 and L383-L386).
  A phase-locked loop models the monitor's hold on sync (observed in its file).
  Frames leave by pull: the frontend borrows the card's front buffer and a renderer crate makes RGBA.
- Audio leaves by push: each source owns the sending end of a channel and declares its rate.
  The frontend plays each through `rodio` and steers playback speed, within 0.90 to 1.10, towards 50 ms of queued audio
  (both observed, in the core's sound file and the frontend's audio file).
  So video timing leads and audio follows (inference).
- Emulation, rendering, and sound feeding run in the frontend's update call; no emulation thread was seen,
  though the application's main file was not opened.

#### Unsafe code

Fourteen occurrences of the word in 3 of the 29 Rust files fetched, and none in the machine, bus, cycle, decode, CGA,
or validator files.
Nine are in the processor's register type, a union of a word and two bytes
([`cpu_808x/mod.rs`][m-cpu], L204-L262),
which the [changelog][m-changes] calls "not any faster, but code is somewhat cleaner" (L570).
Three wrap raw OpenGL calls (counted in `crates/lib/marty_scaler_glow/src/lib.rs`).
Two are in a web worker: one rebuilds a boxed closure from a raw address,
and one is the author's comment that calls it a hack
(counted in `crates/bin/martypc_eframe/src/wasm/worker.rs`, L29 and L89).
No workflow runs Miri, a sanitizer, or a lint.

#### State

There are no save states and no rewind
(searched the README, the changelog, and the crate guide for "save state", "snapshot", "serializ", and "rewind",
and the listing for matching file names).
`serde` and `binrw` serve configuration and test records, and what persists is disk media.
Machines are data: TOML profiles with overlays that add cards ([README][m-readme], L117).

#### Tests and CI

- The oracle is a physical processor.
  A separate hardware project, [arduinoX86][ardx86],
  drives the chip from a microcontroller board whose pins clock it and read and write its control and data signals
  (its README; prose only, since the repository is walled until it has a register line).
- A validator inside the processor, behind a feature,
  gets each instruction's first registers and every bus operation the emulator makes,
  runs the same instruction on the chip, and compares registers, bus operations, and the state of each cycle
  ([`cpu_validator.rs`][m-validator], L871-L918).
- The headless binary generates tests, with random registers and memory for each opcode
  ([`gen_tests.rs`][m-gen], L77-L84, L328-L336, and L423),
  and runs published tests with no hardware, checking registers, memory, bus operations,
  and cycle states and tolerating a difference of one cycle ([`run_tests.rs`][m-run], L304-L402 and L782-L841).
- The public sets are the output: [SingleStepTests/8088][sst-8088],
  whose README says it was captured from an AMD D8088 of 1982 with this harness,
  10,000 tests for each opcode with listed exceptions, with the bus state of each cycle;
  and [SingleStepTests/v20][sst-v20], whose README says the same of an NEC V20 of 1984.
- The [README][m-readme] states a result, 99.9997 % cycle accuracy on the 8088 suite (L37);
  no table by opcode is published (searched the listing for result files).
- CI is locked release builds for Linux, Windows, and macOS, the last on two architectures, and a web build
  ([Linux workflow][m-ci]; the other three workflow files, observed).
  No job runs tests, lints, or formatting.
- Collecting cycle states is a compile-time feature, so the tested binary is not the shipped one;
  a comment asks for a run-time option (L400-L403 of the runner).

#### Frontends

- One active frontend, on a fork of `eframe`, for desktop and web; the headless binary is the core's second consumer.
- The boundary is wide and shaped by the debugger: a builder, a run call with a cycle budget and a control object,
  an update for each frame, input and media calls, and a getter of debug state for each chip
  ([`machine.rs`][m-machine], L318-L445, L733-L1260, L1341, and L1827-L1830).
  The frontend reaches concrete devices in several places (observed).
  Its display back ends are `wgpu` and OpenGL ([library guide][m-lib-readme], L5-L6).
- No libretro core, SDL frontend, or mobile build (listing).

#### Dependencies

The core has about 25 direct crates ([core manifest][m-core-cargo], L13-L55).
Four git dependencies are pinned to branches, not revisions: the author's `eframe` fork, his disk image library,
a FAT fork, and a sound binding; the harness client names neither a branch nor a revision
([root manifest][m-cargo], L46 and L76-L93; core manifest, L41-L49).
Reproducibility rests on the committed lock file and a locked build in CI.

#### Hindsight and gaps

- Two earlier frontends are archived: a desktop one on raw `winit` and `wgpu`,
  which broke when `winit` 0.30 changed its interface and `wgpu` added lifetimes, and an old web player;
  the author adds "I hate lifetime annotations." ([archive note][m-archive], L1-L15).
  The `eframe` frontend became the active one in 0.4.0 ([changelog][m-changes], L119-L122).
- The bus unit was written three times: "Brand new, simplified BIU state logic
  (which now needs to be rewritten, again...)"
  ([changelog][m-changes], L578), then replaced after the 7-cycle finding (L356-L358).
- Core and frontend were one program until 0.1.2, and ROM sets were hard-coded until 0.2.0
  (L647 and L488-L499 of the changelog).
- Stated gaps: "DMA transfers are currently 'faked'.
  DRAM refresh DMA is simulated using a scheduling system." ([README][m-readme], L70); the V20's timings are the 8088's
  (README, L64); and floppy operation "is much slower than real hardware" (changelog, L281).
- The closed device set makes each new device touch the bus structure, both enumerations, the dispatch,
  and the run order (observed); the bus file is 81 kB (listing).

### Comparison

Each row rests on the sub-sections above;
the jgenesis row comes from [its study](R1-62-jgenesis.md#rust-design-choices-in-summary) and is (secondary);
"not shown" for gopher64 means that its prose is silent.
Resolvers and workspace inheritance are compared in [`R4-12`][r412-layout].

**Crate and workspace layout.**

| Emulator | Members | Processor | Rendering | Core as a product |
|---|---|---|---|---|
| dust | 8 | module of the core | four renderer crates and a base | no; 0.0.0 |
| gopher64 | not shown | not shown | a bound C++ library | not shown |
| rustboyadvance-ng | 9 | its own crate | in the core | no; 0.1.0 |
| TetaNES | 4 | module of the core | in the core | yes; semantic versions |
| MartyPC | 22 | module of the core | cards in the core, nine display crates | no; also a C library |
| jgenesis | 46 | their own crates | a shared renderer crate | not stated |

The processor is a crate of its own in rustboyadvance-ng and jgenesis; only in jgenesis does one serve several systems
(inference from the rows).
Only TetaNES draws a line between a stable surface and internals.

**How time is modelled.**

| Emulator | What leads | Queue | Finest step |
|---|---|---|---|
| dust | ARM9, then ARM7, in batches | three, with fixed slots | instruction; scanline for video |
| gopher64 | not shown | events, by titles (inference) | not shown |
| rustboyadvance-ng | the processor | one binary heap | instruction; scanline for video |
| TetaNES | the processor | none | half a processor cycle; dot for video |
| MartyPC | the processor | none; two events inside the processor | processor cycle; access for three devices |
| jgenesis | each core chooses | its GBA core only, fixed slots | varies by core |

The split follows the hardware (inference from the rows): the ARM handhelds use an event queue,
and the NES and the PC advance devices on each bus cycle or instruction.
None suspends a processor in the middle of an instruction with threads or coroutines (in the files read).

**Traits, enums, and generics for buses and devices.**

| Emulator | Processor to bus | Closed sets | Trait objects | Sharing devices |
|---|---|---|---|---|
| dust | concrete machine, generic over the engine | enums | host edge only | one structure, passed whole |
| gopher64 | not shown | not shown | not shown | not shown |
| rustboyadvance-ng | generic over a memory trait | enum of events | audio sink | unchecked shared handles |
| TetaNES | methods of the container | enum of boards from one table | debugger hook | one container |
| MartyPC | the processor owns the bus | enums of devices, processors | video card, validator | tree; take and return |
| jgenesis | generic over the bus | enums with derive macros | three places | by core: an owning bus or borrowed parts |

A generic processor goes with a reusable processor crate,
and a processor written on the concrete machine with one system.
None uses checked interior mutability on the hot path
(searched the structural files read for the standard cell and counted-pointer types; found only in rustboyadvance-ng,
unchecked).

**Unsafe code and where it sits.**

| Emulator | Where | Seen in the files fetched | Checked by a tool |
|---|---|---|---|
| dust | pointer tables, shared render blocks, assembly | 138 in 18 files | no |
| gopher64 | foreign boundary and vector code (inference) | not countable | none named in titles |
| rustboyadvance-ng | pointer wrappers; JNI exports | 78 lines in 31 files | no |
| TetaNES | the libretro crate | at least 74 lines there; none in 26 other files | layout tests for C types |
| MartyPC | a register union, OpenGL, a web worker | 14 words in 29 files | no |
| jgenesis | resampler, a heap array, the 32X bus, a frame pointer | a listed floor | Miri, but not the frame pointer |

Unsafe code gathers at SIMD, large buffers, foreign interfaces, and shortcuts around borrowing.
The last is a choice, which TetaNES and MartyPC avoid.
Only TetaNES states a rule, in its agent notes; no README or manifest read has one (searched for "unsafe" and "forbid").

**State serialisation.**

| Emulator | Encoding | Version and migration | Rewind |
|---|---|---|---|
| dust | the author's own derive | could not be read | none |
| gopher64 | `postcard` (inference) | not shown; peers share a build | 30 s; rollback netplay |
| rustboyadvance-ng | `serde`, positional `bincode` | none | none |
| TetaNES | `serde`, named MessagePack, deflate | version byte, old reader, promise, fixtures | yes; run-ahead |
| MartyPC | no save states | none | none |
| jgenesis | derived `bincode`, `zstd` | a hand-set string; no migration | every tenth frame, compressed off-thread |

Every emulator whose state code was read derives states from the machine structure, and none keeps a separate schema.
A positional encoding breaks on any change of field; the one format with names survives additions,
and it alone has migration and a promise.

**Test harnesses and CI.**

| Emulator | Tests in the tree | Oracle | CI runs |
|---|---|---|---|
| dust | none | none | lint and builds |
| gopher64 | not shown | not shown | builds, lint, audit (titles) |
| rustboyadvance-ng | six test ROM runs; a benchmark | each ROM's own check | builds only |
| TetaNES | ROM snapshots; 190 unit tests seen | mostly its own earlier frames | format, lint, three test suites |
| MartyPC | a generator and runner of processor tests | a physical 8088 | builds only |
| jgenesis | runners for six of eight processor crates | outside data, by hand | format, lint, unit tests, Miri |

None keeps a table of results in its repository; MartyPC states one figure.
The strongest oracle and the only test ROM runs in CI are in different projects.

**Frontends and how the core is kept apart.**

| Emulator | Frontends | Frames and samples | Boundary |
|---|---|---|---|
| dust | desktop, web | renderer contracts; a boxed audio sink | builder and run call; public fields |
| gopher64 | one application, Android included | not shown | not shown |
| rustboyadvance-ng | SDL2, web, Android, libretro, terminal | borrow the frame; push to a sink | one machine type |
| TetaNES | desktop and web application, libretro | pull both | stable facade; internals behind a feature |
| MartyPC | desktop and web, headless | pull frames; samples on channels | wide, shaped by the debugger |
| jgenesis | SDL3 driver; web for four of seven families | one contract file | cores free of host libraries |

No core read depends on a window or graphics library.
Of the six, four draw through `wgpu`, three use `winit`, three SDL, three `egui`, and two `cpal`.

**Dependencies and toolchain.**

| Emulator | Crates come from | Toolchain | Minimum Rust |
|---|---|---|---|
| dust | crates.io; the author's unpinned git crates | nightly, unpinned | none |
| gopher64 | submodules; bound C and C++ (inference) | newest stable (inference) | stated, value not shown |
| rustboyadvance-ng | crates.io; one git fork | stable | 1.88 |
| TetaNES | crates.io only | nightly for the application | 1.88 for the core, linted in CI |
| MartyPC | crates.io; git forks by branch | stable 1.92.0, pinned | 1.92 |
| jgenesis | crates.io only | newest stable; nightly for some tools | none |

A fork of a GUI binding appears in dust, MartyPC, and jgenesis;
MartyPC and jgenesis give drift between GUI and GPU crates as the reason, and dust gives none
(the pattern is an inference).

**What the author says, or the record shows, in hindsight.**

| Emulator | Hindsight |
|---|---|
| dust | doubts its flag code for each architecture; doubts that bus stalling is feasible; never wrote the recompiler |
| gopher64 | rewrote netplay and released it early by his own account; added per-game patches against its stated rule |
| rustboyadvance-ng | "my ownership design sucks"; wants custom state serialisation; a build script as a stopgap |
| TetaNES | flattened ownership, deleted nine traits, and replaced the state encoding, all in 2026 |
| MartyPC | archived two earlier frontends for one on `eframe`; wrote the bus unit three times |
| jgenesis | names instruction timing as the limit of its 68000; regrets the code behind its debugger hooks |

**What the six share.**
Where the evidence shows it: a workspace with a library core, an interpreter, enums for closed sets,
static dispatch from processor to memory, and state, where there is any, derived from the machine structure.

**Where they split.**
Who owns the devices, in four patterns; whether time needs a queue; whether the processor is generic;
whether the save format can change without breaking files; and whether CI runs any emulation.

**What is absent from all six.**

- A recompiler: dust's file for one is 8 bytes; no file in the other three listings is named for one;
  jgenesis has none by its study; gopher64's titles name none.
- An iOS build (searched the four listings' top folders and workflow names, gopher64's prose,
  and the jgenesis study for "ios").
- A timing or bus abstraction shared across systems, which jgenesis, the one multi-system emulator, also lacks.
- A table of test results kept in the repository.
- Not absent: netplay (gopher64), state migration (TetaNES), libretro cores
  (TetaNES, rustboyadvance-ng), and Android builds (gopher64, rustboyadvance-ng).

### Corrections to the family surveys

The owner decides whether an approved survey is corrected in place.

- [R1-12](../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#dedicated-emulators) has four "not stated" cells
  for dust.
  They are: an interpreter only; software and `wgpu` renderers for 2D and 3D, the latter with a resolution scale;
  no DSi hardware, though a model value exists; and a built-in high-level BIOS and default firmware with direct boot,
  or the user's dumps.
- [R1-16](../../topics/systems/nintendo/R1-16-nintendo-64-family.md#standalone-emulators) on gopher64:
  the latest version is v1.2.4; parallel-rdp is stated by release notes, no longer an inference;
  rollback has been enabled only since v1.2.0; and the absence of per-game hacks
  (a lead there) is contradicted by v1.2.4.
  Its wiki pages cannot be read again, because the wiki is now blocked.
- [R1-11](../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#dedicated-emulators-open-tier) on
  rustboyadvance-ng: the frontend list omits the libretro core and the JNI crate; the tree holds two closed parts, a
  replacement BIOS image and a per-game table; and the README's test-suite link is the old name of
  [gba-tests][gba-tests], the submodule (observed in the submodule file).
- [R1-15](../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware) could not say how TetaNES treats the FDS
  BIOS: it has no FDS support, so it loads, ships, and emulates none.
  Its board table has 50 rows, where the survey has "30-odd mappers" from the README's stale feature list.

## What works well

- **A single owner removes shared mutable state (TetaNES, dust, MartyPC).**
  Behaviour that crosses devices is written on the owner, or the device is lifted out while it runs,
  so one exclusive borrow reaches everything and sharing needs no cell, counted pointer, or unsafe code.
  MartyPC states that reason in a comment, and TetaNES moved to the design in 0.15.0.
- **Catch-up on bus access gives fine timing with no scheduler (TetaNES, MartyPC).**
  Time advances in one place, the bus access, so the video chip is exact to the dot from a small design;
  MartyPC ticks the timer, the video card, and the FM sound card up to an access.
- **Fixed-slot queues and events timed from when they were due (dust, rustboyadvance-ng).**
  A call that can only move the target earlier lets a device shorten a processor's slice,
  and a follow-up event scheduled from its parent's due time stops lateness building up.
- **Decode tables built at compile time with specialised handlers (dust, rustboyadvance-ng).**
  Const generics resolve the fields that the table index fixes, so an interpreter pays for no test on them.
- **One table generates enum dispatch, and flags gate rare hooks (TetaNES).**
  Fifty boards are called with static dispatch, a forgotten list entry cannot happen,
  and a board with no hook on each cycle costs one bit test.
- **A save format with names, versions, and fixtures (TetaNES).**
  Named fields absorb additions; each kind of file has its own version;
  old-format fixtures in the tests fail when a type stops decoding them.
- **A physical processor as the oracle, published as data (MartyPC).**
  Captures of each cycle became public test sets that anyone runs with no hardware.
- **A small contract and a line between stable and internal (rustboyadvance-ng, TetaNES).**
  Run a frame, borrow or pull the picture, push or pull samples:
  five frontends wrap the first with no change to the core, one written by an outside contributor.
- **Debugging at no cost when off, and exact threaded rendering (dust).**
  Access kinds are type parameters and watchpoints are page flags;
  the render thread is handed each line at its boundary, so register writes stay exact to the line.

## What works poorly

- **Unchecked shared handles (rustboyadvance-ng).**
  A cyclic graph of processor, bus, hub, and scheduler is built on unchecked cells in place of checked ones, for speed,
  so every use is an unchecked alias.
  The author's comment, an open outside report, and the repair pass after a state load all follow from it.
- **State derived over the live object graph with no version (rustboyadvance-ng; gopher64 and jgenesis in part).**
  Any change of field breaks old files; the author's issue has been open since 2020,
  and gopher64 matches netplay peers by build.
- **CI that runs no emulation (dust, rustboyadvance-ng, MartyPC).**
  Two of them have a harness that needs no hardware and no workflow step that runs it.
- **An oracle that is the emulator itself, and no published table of results (TetaNES; all five).**
  Frame hashes approved by eye catch change, not error; one figure from MartyPC is the only number stated.
- **A build that drifts (dust, MartyPC).**
  Unstable features on an unpinned nightly, unpinned git crates,
  and `cargo update` in CI left dust's last year as mostly build repairs; MartyPC pins git crates to branches.
- **Accuracy that is not in, or not tested on, the shipped binary (dust, MartyPC).** dust's exact processor paths are
  features that no release enables, and MartyPC's cycle capture is a feature, so the tested build is not the shipped
  one.
- **Churn in GUI and GPU crates (MartyPC, gopher64, dust).**
  MartyPC archived two earlier frontends, desktop and web, for one on `eframe`, and gopher64 changed toolkit;
  three of the six carry a forked GUI binding.
- **State of one machine kept in the process (rustboyadvance-ng).**
  The frame carry-over is a static, so two machines share it and a state does not hold it (inference).
- **Bundled data and unclear licences (MartyPC, rustboyadvance-ng, TetaNES, dust, gopher64).**
  Firmware-like images under an MIT label, a replacement BIOS binary, test and homebrew ROMs of unknown terms,
  three crates with no licence, and an unresolved GPL mix are recorded here as legal risks.

## Implications for Rustalgia

These are recommendations for the owner, who decides.
The items are those of the [research roadmap][phase4], phases [2][phase2] and 4.

- **Ownership of devices (R4-01).**
  The question: which of the four patterns does a Rustalgia core use?
  Recommended: a single owner, with behaviour that crosses devices written on the owner as TetaNES does,
  or a bus view assembled for each step, as jgenesis does in its SNES and PC Engine cores,
  where a processor crate serves several systems.
  Shared handles with unchecked mutation are the one pattern to rule out.
  [R5-04][phase5] can measure the owned and the borrowed shapes.
- **Generic or concrete processor (R4-01).**
  Recommended: generic over a memory trait that carries the access kind where a processor serves several systems,
  as rustboyadvance-ng and jgenesis do; enums for closed sets, generated from one table as in TetaNES.
- **Workspace (R4-12).**
  Recommended: core crates with no host library, renderers and frontends outside,
  a stable surface that in-tree frontends themselves use, and a panic strategy planned for the libretro build.
- **Supply chain and unsafe code (R4-13).**
  Recommended: a stable toolchain with a minimum version linted in CI, as TetaNES does for its core;
  crates.io with a lock file and locked builds; no unpinned git dependency;
  and a written rule that confines unsafe code to SIMD and foreign interfaces,
  checked by Miri or layout tests. dust shows the cost of each opposite.
- **Memory (R2-02).**
  Recommended: no trait object on the memory path; page tables that a board or mapper rewrites;
  a flag for each page that sends it to a slow path for watchpoints; and the access kind fixed at compile time
  (dust, TetaNES).
- **Timing (R2-03).**
  Recommended, by system: catch-up on each bus access for the 8-bit systems,
  and fixed-slot queues for each clock domain on the 32-bit handhelds, with follow-up events timed from the due time.
  The question for R2-03 is whether MartyPC's catch-up on access, for a few devices only, scales to a console.
- **Save states (R2-08).**
  Recommended: TetaNES's format over positional encoding: names, a magic value and version, stable identifiers on disk,
  a separate version for battery saves, the ROM left out behind a checksum, one restore routine,
  and fixtures of each old version in the tests.
  Determinism belongs in the first design: gopher64's titles add a seed option and a deterministic clock later,
  for netplay by inference.
- **Tests (R2-15, R5-03, R5-05).**
  Recommended: use the hardware-captured 8088 and V20 sets as an oracle, run every harness in CI,
  and keep frame hashes as a regression net beside tests that carry their own verdict.
- **A reader session for gopher64.**
  Recommended: one session, limited to the crate layout, the scheduler, the bus design, and the state format,
  and only after the licence question below is settled.
  For: it is the only one here that combines a second processor, a bound renderer, rollback, and Android,
  and prose leaves most of its rows in the comparison blank.
  Against: adapted parts cannot be told from original ones, so a reader may meet code for the lock-out chip,
  which is closed wherever it sits; and [ares](R1-60-ares.md), which is open, already covers Nintendo 64 timing.
  If the headers of Mupen64Plus grant "or later", gopher64 could move to the open tier and no session is needed.

## Open questions

- Do the file headers of Mupen64Plus grant "or later", and which version do the parts adapted into gopher64 carry?
  The [survey](../../topics/systems/nintendo/R1-16-nintendo-64-family.md#open-questions) handed this to this study
  and suggested the copies inside two open-tier frontends.
  A writer session cannot read them: by the survey's own
  [process calls](../../topics/systems/nintendo/R1-16-nintendo-64-family.md#register-re-check-and-tier-calls), a header
  inside a source file is not prose, and a bundled part keeps its tier, so those copies are walled too.
  The core's licence file, which is prose, names version 2 with no "or later" (the survey; secondary).
  A reader session on the Mupen64Plus core, if the owner allows one, or a statement from either project,
  would answer it.
- How are gopher64's crates, scheduler, bus, and state format built?
  A reader session, if the owner allows one, or a change of its tier would answer it.
- What are dust's save-state format and version rule?
  They live in a utility crate with no licence; a licence from its author or a reader session would answer it.
- Which ownership pattern is fastest for a bus with two processors?
  No figure is published by any of the six; [R5-04][phase5] measures it.
- Do rustboyadvance-ng's test ROMs pass today, and how do the four open emulators score on public suites?
  Nothing was run; [R5-05][phase5] would answer it.

## Sources

All were read on 2026-12-01.
Files are fixed by the commits given in Scope; pages of the GitHub API show the state of that day.
The closed paths named in Scope are not sources and are not listed.

dust, [kelpsyberry/dust][d-repo]:

- Documents and configuration: [README][d-readme]; [`TODO.md`][d-todo]; [core manifest][d-core-cargo];
  [release workflow][d-release].
- Core: [`lib.rs`][d-lib]; [`emu.rs`][d-emu]; [`emu/schedule.rs`][d-sched]; [`cpu.rs`][d-cpu];
  [`cpu/schedule.rs`][d-cpusched]; [`interpreter/arm9.rs`][d-int9]; [`alu_utils.rs`][d-alu]; [`bus/ptrs.rs`][d-ptrs];
  [`bus/access.rs`][d-access]; [`gpu.rs`][d-gpu]; [`build.rs`][d-build].
- Renderers and frontends: [`lockstep_scanlines.rs`][d-lock]; [desktop `emu.rs`][d-femu]; [web `lib.rs`][d-web].
- Further files, named here and not linked, read in whole, in part, or by outline at the same commit;
  they carry the claims marked (observed) and the counts.
  In `core/src`: `audio.rs`, `cpu/arm9.rs`, `cpu/bus.rs`, `cpu/arm9/schedule.rs`, `cpu/arm7/schedule.rs`,
  `cpu/interpreter.rs`, `cpu/interpreter/arm9/arm.rs`, `cpu/interpreter/alu_utils/x86/arithmetic.rs`,
  `cpu/arm9/cp15/ptrs.rs`, `gpu/engine_2d/renderer.rs`, `gpu/engine_3d/renderer.rs`, and `gpu/vram/access.rs`.
  Elsewhere: the eight manifests, `.cargo/config.toml`, the four files under `.github/workflows`,
  `render/soft-3d/src/lib.rs`, `render/wgpu-3d/src/threaded.rs`, `frontend/web/crate/Cargo.toml`, and,
  under `frontend/desktop`, `Cargo.toml`, `src/audio/output.rs`, `src/audio/interp.rs`,
  and `src/emu/soft_renderer_3d.rs`.
  The gatherers' log has a few more that no claim rests on.
- Records: [issue 1][d-i1]; the repository record, releases, contributors, commit titles, and issue titles;
  the licence and fork fields of the metadata of the author's four other repositories that the manifests name,
  none of which was opened; the saved file listing.

gopher64, [gopher64/gopher64][g-repo], prose only:

- [README][g-readme] and [licence file][g-licence] at the head of the main branch; the [releases list][g-rel],
  83 notes to v1.2.4; the [commit list][g-commits], titles only; the lists of tags, branches, and contributors.
- [Flathub's metadata for the application][g-flathub]; the [store page][g-itch], whose comments are leads.

rustboyadvance-ng, [michelhe/rustboyadvance-ng][r-repo]:

- Documents and configuration: [README][r-readme]; [root manifest][r-cargo]; [core manifest][r-core-cargo];
  [build workflow][r-ci].
- Processor and utilities: [`cpu.rs`][r-cpu]; [`memory.rs`][r-mem]; [`build.rs`][r-build];
  [`utils/src/lib.rs`][r-utils].
- Core and frontend: [`gba.rs`][r-gba]; [`sched.rs`][r-sched]; [`sysbus.rs`][r-sysbus]; [`iodev.rs`][r-iodev];
  [`gpu/mod.rs`][r-gpu]; [`sound/mod.rs`][r-sound]; [`gba_tests.rs`][r-tests]; [SDL2 `main.rs`][r-sdl].
- Further files, named and not linked, at the same commit, which carry the claims marked (observed) and the counts:
  `arm7tdmi/Cargo.toml`, `arm7tdmi/src/arm/exec.rs`, `core/src/lib.rs`, `core/src/sound/interface.rs`,
  `core/src/sound/dsp.rs`, `core/src/interrupt.rs`, `core/benches/performance.rs`, `rust-toolchain.toml`, `.gitmodules`,
  `core/src/gdb_support.rs`, and, under `platform`, the SDL2 frontend's `audio.rs`,
  the JNI and libretro crates' `lib.rs`, the JNI and WebAssembly crates' `emulator.rs`, and the terminal `main.rs`.
- Records: issues [12][r-i12], [93][r-i93], and [177][r-i177]; the repository record, releases, branches, contributors,
  commit titles, and issue titles; the saved file listing.
  Its test submodule is [jsmolka/gba-tests][gba-tests], named but not read.

TetaNES, [lukexor/tetanes][t-repo]:

- Documents and configuration: [README][t-readme]; [`CLAUDE.md`][t-claude]; [root manifest][t-cargo];
  [core manifest][t-core-cargo]; [core README][t-core-readme]; [core changelog][t-changes]; [`ci.yml`][t-ci].
- Core: [`lib.rs`][t-lib]; [`cpu.rs`][t-cpu]; [`bus.rs`][t-bus]; [`memory.rs`][t-memory]; [`mapper.rs`][t-mapper];
  [`control_deck.rs`][t-deck]; [`band_limited.rs`][t-blip]; [`fs.rs`][t-fs]; [`fs/v3.rs`][t-v3];
  [`common.rs`][t-common].
- Application and libretro: [`emulation.rs`][t-emu]; [libretro `core.rs`][t-lr-core].
- Further files, named and not linked, at the same commit, which carry the claims marked (observed) and the counts:
  `.claude/rules/mappers.md` and `testing.md`; `rust-toolchain.toml`; the four manifests;
  the eight files under `.github/workflows`; `tetanes/CHANGELOG.md`; in `tetanes-core`, `build.rs`, `benches/README.md`,
  and, under `src`, `cpu/instr.rs`, `debug.rs`, `ppu.rs`, `apu.rs`, and `video.rs`; in `tetanes-libretro/src`, `lib.rs`,
  `sys.rs`, `memory.rs`, `state.rs`, `options.rs`, `input.rs`, `log.rs`, and `tests.rs`; in `tetanes/src`, `nes.rs`,
  `nes/audio.rs`, `nes/emulation/rewind.rs`, `nes/emulation/replay.rs`, `nes/renderer.rs`, `nes/renderer/painter.rs`,
  `sys/platform/wasm.rs`, `sys/thread/os.rs`, `sys/thread/wasm.rs`, and `thread.rs`.
  The gatherers' log has a few more that no claim rests on.
- Records: the repository record, releases, contributors, and issue titles; the saved file listing.

MartyPC, [dbalsom/martypc][m-repo]:

- Documents and configuration: [README][m-readme]; [licence file][m-licence]; [changelog][m-changes];
  [credits file][m-credits]; [root manifest][m-cargo]; [core manifest][m-core-cargo]; [library guide][m-lib-readme];
  [archive note][m-archive]; [Linux workflow][m-ci].
- Core: [`machine.rs`][m-machine]; [`bus/mod.rs`][m-bus], read again on 2026-12-04; [`bus/io.rs`][m-io];
  [`cpu_808x/mod.rs`][m-cpu]; [`cycle.rs`][m-cycle]; [`execute.rs`][m-execute]; [`decode.rs`][m-decode];
  [`cpu_validator.rs`][m-validator]; [`videocard.rs`][m-videocard]; [`cga/mod.rs`][m-cga].
- Headless binary: [`run_tests.rs`][m-run]; [`gen_tests.rs`][m-gen].
- Further files, named and not linked, at the same commit, which carry the claims marked (observed) and the counts:
  `rust-toolchain.toml`; `crates/bin/README.md`; the macOS, Windows, and web files under `.github/workflows`;
  in `crates/lib/marty_core/src`, `bus/dispatch.rs`, `cpu_808x/step.rs`, `cpu_common/mod.rs`, `devices/mc6845.rs`,
  `sound.rs`, `video_pll.rs`, and `arduino8088_validator/mod.rs`; `crates/lib/marty_scaler_glow/src/lib.rs`;
  `crates/lib/display_backend_trait/src/lib.rs`; `crates/lib/marty_frontend_common/src/timestep_manager/mod.rs`; and,
  in `crates/bin/martypc_eframe`, `Cargo.toml`, `src/wasm/worker.rs`, `src/native/worker.rs`,
  `src/sound/rodio_interface.rs`, and `src/timestep_update.rs`.
- Records: the repository record, releases, and contributors; the saved file listing.
- Related, both open in the register: the README of [SingleStepTests/8088][sst-8088], version 2.0.1,
  at commit `a5ac055e1fc4a264ee0b60d96bd94d47d373a067`, and of [SingleStepTests/v20][sst-v20], version 1.0.4,
  at commit `6b3748f97533d606249382cad8d94b1c165ef93d`.
- Related, walled until it has a register line: the README of [arduinoX86][ardx86], prose only,
  at the head of its main branch (last push 2026-11-09; no commit was read).
  Its licence file was not read: the prose filter dropped it whole
  (research log), and GitHub's detector reports no recognised licence.

This repository: the [jgenesis study](R1-62-jgenesis.md) and the [ares study](R1-60-ares.md);
[R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md), [R2-04](../../topics/techniques/R2-04-video-2d.md),
[R2-08](../../topics/techniques/R2-08-save-states.md), [R2-10](../../topics/techniques/R2-10-core-and-frontend.md),
and [R2-15](../../topics/techniques/R2-15-verifying-accuracy.md), cited by later corrections;
the four family surveys linked in Scope; [R0-01](../../topics/policy/R0-01-clean-room-policy.md),
[R0-04](../../topics/policy/R0-04-glossary-and-conventions.md), and [R0-05](../../topics/policy/R0-05-source-map.md);
[ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md);
and the [register](../../../../.claude/hooks/source-register.txt).

[ardx86]: https://github.com/dbalsom/arduinoX86
[d-access]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/arm9/bus/access.rs
[d-alu]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/interpreter/alu_utils.rs
[d-build]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/build.rs
[d-core-cargo]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/Cargo.toml
[d-cpu]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu.rs
[d-cpusched]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/schedule.rs
[d-emu]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/emu.rs
[d-femu]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/frontend/desktop/src/emu.rs
[d-gpu]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/gpu.rs
[d-i1]: https://github.com/kelpsyberry/dust/issues/1
[d-int9]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/interpreter/arm9.rs
[d-lib]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/lib.rs
[d-lock]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/render/soft-2d/src/threaded/lockstep_scanlines.rs
[d-ptrs]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/arm9/bus/ptrs.rs
[d-readme]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/README.md
[d-release]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/.github/workflows/build-release.yml
[d-repo]: https://github.com/kelpsyberry/dust
[d-sched]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/emu/schedule.rs
[d-todo]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/TODO.md
[d-web]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/frontend/web/crate/src/lib.rs
[g-commits]: https://github.com/gopher64/gopher64/commits/main
[g-flathub]: https://flathub.org/api/v2/appstream/io.github.gopher64.gopher64
[g-itch]: https://loganmc10.itch.io/gopher64
[g-licence]: https://github.com/gopher64/gopher64/blob/a3b1b7402b60fa2db56a8b4dac0cbfc2c198cdd8/LICENSE
[g-readme]: https://github.com/gopher64/gopher64/blob/a3b1b7402b60fa2db56a8b4dac0cbfc2c198cdd8/README.md
[g-rel]: https://github.com/gopher64/gopher64/releases
[g-repo]: https://github.com/gopher64/gopher64
[gba-tests]: https://github.com/jsmolka/gba-tests
[m-archive]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/archive/crates/binaries/README.md
[m-bus]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/bus/mod.rs
[m-cargo]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/Cargo.toml
[m-cga]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/devices/cga/mod.rs
[m-changes]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/CHANGELOG.md
[m-ci]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/.github/workflows/linux.yml
[m-core-cargo]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/Cargo.toml
[m-cpu]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_808x/mod.rs
[m-credits]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/CREDITS.md
[m-cycle]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_808x/cycle.rs
[m-decode]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_808x/decode.rs
[m-execute]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_808x/execute.rs
[m-gen]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/bin/martypc_headless/src/cpu_test/gen_tests.rs
[m-io]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/bus/io.rs
[m-lib-readme]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/README.md
[m-licence]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/LICENSE
[m-machine]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/machine.rs
[m-readme]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/README.md
[m-repo]: https://github.com/dbalsom/martypc
[m-run]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/bin/martypc_headless/src/cpu_test/run_tests.rs
[m-validator]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/cpu_validator.rs
[m-videocard]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/device_traits/videocard.rs
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase4]: ../../../roadmap/research.md#phase-4-technology-stack
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r-build]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/arm7tdmi/build.rs
[r-cargo]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/Cargo.toml
[r-ci]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/.github/workflows/build.yml
[r-core-cargo]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/Cargo.toml
[r-cpu]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/arm7tdmi/src/cpu.rs
[r-gba]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/gba.rs
[r-gpu]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/gpu/mod.rs
[r-i12]: https://github.com/michelhe/rustboyadvance-ng/issues/12
[r-i177]: https://github.com/michelhe/rustboyadvance-ng/issues/177
[r-i93]: https://github.com/michelhe/rustboyadvance-ng/issues/93
[r-iodev]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/iodev.rs
[r-mem]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/arm7tdmi/src/memory.rs
[r-readme]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/README.md
[r-repo]: https://github.com/michelhe/rustboyadvance-ng
[r-sched]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/sched.rs
[r-sdl]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/platform/rustboyadvance-sdl2/src/main.rs
[r-sound]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/sound/mod.rs
[r-sysbus]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/sysbus.rs
[r-tests]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/gba_tests.rs
[r-utils]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/utils/src/lib.rs
[sst-8088]: https://github.com/SingleStepTests/8088
[sst-v20]: https://github.com/SingleStepTests/v20
[t-blip]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/apu/band_limited.rs
[t-bus]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/bus.rs
[t-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.toml
[t-changes]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/CHANGELOG.md
[t-ci]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/.github/workflows/ci.yml
[t-claude]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/CLAUDE.md
[t-common]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/common.rs
[t-core-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/Cargo.toml
[t-core-readme]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/README.md
[t-cpu]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/cpu.rs
[t-deck]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/control_deck.rs
[t-emu]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/emulation.rs
[t-fs]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/fs.rs
[t-lib]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/lib.rs
[t-lr-core]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-libretro/src/core.rs
[t-mapper]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/mapper.rs
[t-memory]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/memory.rs
[t-readme]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/README.md
[t-repo]: https://github.com/lukexor/tetanes
[t-v3]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/fs/v3.rs
[r412-layout]: ../../topics/rust-stack/R4-12-workspace-and-releases.md#how-the-rust-emulators-lay-out-their-workspaces
[p413-emus]: ../../topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md#what-the-rust-emulators-do
