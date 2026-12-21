---
title: jgenesis
subject: jgenesis
roadmap_item: R1-62
status: approved
date: 2026-12-01
---

# jgenesis

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [Project and history](#project-and-history)
  - [Parts and ownership](#parts-and-ownership)
  - [The contract between a core and a frontend](#the-contract-between-a-core-and-a-frontend)
  - [Time](#time)
  - [Processors and buses](#processors-and-buses)
  - [Video](#video)
  - [Audio](#audio)
  - [State, rewind, and saves](#state-rewind-and-saves)
  - [Frontends and threads](#frontends-and-threads)
  - [Tests and published results](#tests-and-published-results)
  - [Corrections to the family survey, and provenance findings](#corrections-to-the-family-survey-and-provenance-findings)
  - [Rust design choices in summary](#rust-design-choices-in-summary)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is what [jgenesis][j-repo] does, why it works, and what Rustalgia should learn from it.
It is the multi-system Rust reference for [R4-01][phase4] and the sixth point of the comparison in [R1-67][studies].

jgenesis is one author's emulator in Rust for eleven systems.
They are the Genesis (Mega Drive) with the Sega CD and 32X, the SG-1000, Master System, and Game Gear, the NES, SNES,
Game Boy and Game Boy Color, Game Boy Advance, and PC Engine with its CD unit.
A Cargo workspace of 46 crates keeps processors, chips, cores, settings, and frontends apart.
Every core implements one contract: a small step that reports when a frame is done, with video, audio, input,
and save storage passed in as generic parameters.
It works because processors are crates that depend only on their own bus trait, because chips are shared between cores,
and because the author checks behaviour against test ROMs and his own console and publishes the counts.

Four points matter most to Rustalgia.
The first is the contract, which lets the same cores run under SDL3 and in a browser with no dynamic dispatch.
The second is time: there is no shared scheduler,
and the cores use three different routes to timing inside an instruction;
the author names the lack of sub-instruction 68000 timing as a cause of timing tests that still fail.
The third is state: a save state is the derived binary encoding of the core itself, which is cheap,
and which stops old files loading in many releases.
The fourth is provenance: the tree holds three 32X boot ROM images of unstated origin,
and the README cites manufacturers' documents hosted by third parties.

## Scope

- Examined: jgenesis at commit `4f2019251b3391d196d13f3a6b905dc73e8b6edf` of branch master, workspace version 0.15.1.
  Everything was read on 2026-12-01.
- Kinds of source: code and its comments; the README, `ARCHITECTURE.md`, `BUILD.md`, the changelog, crate READMEs,
  manifests, the CI workflow, and one script; all 39 release notes, nine issues, and GitHub metadata;
  and three posts of the author's blog, which is walled and was read as prose only.
  Published results only: nothing was built or run.
- Licence and tier: GPL-3.0 and open tier,
  as the [family survey][survey-table] and the [register](../../../../.claude/hooks/source-register.txt) record.
  The code was read, apart from the paths below, and none was copied or ported.
  Every description of jgenesis's internals in this note was written after reading the implementation.
- Not examined, because [ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier)
  closes boot ROMs and system software and the register closes per-game tables and cheats:
  - 32X boot ROM images and the file that embeds them: `backend/s32x-core/src/sh2_*.bin`,
    `backend/s32x-core/src/m68k_vectors.bin`, and `backend/s32x-core/src/bootrom.rs`.
  - The SNES sound processor's boot ROM: `backend/snes-core/src/apu/bootrom.rs`.
  - High-level emulation of the Cx4 chip: `backend/snes-coprocessors/src/cx4.rs` and `cx4/functions*` beside it.
  - Per-game tables: the folder `backend/genesis-components/src/cartridge/external/`
    and `backend/smsgg-core/src/memory/metadata.rs`.
  - Cheat decoders: `config/genesis-config/src/cheats.rs`, `config/smsgg-config/src/cheats.rs`,
    and `common/jgenesis-common/src/cheats.rs`.
  - These are code spans, not links, because a reader bound by ADR 0006 must not open them.
    What they are is described from prose, file names, and file sizes only.
- Not opened as a precaution, though open: `backend/snes-core/src/apu/dsp/tables.rs`, the crate `backend/ym-opll`, and,
  in the native driver, `mainloop/create.rs` and `extensions.rs`; and the fork `frontend/egui-wgpu-fork`,
  of which only the README and the commit list were read.
  Not read for lack of time, not for hazard: the Game Boy and Master System core loops; the 6502, SPC700,
  and HuC6280 crates beyond their bus traits and entry calls; the instruction files of every processor crate,
  beyond the ranges cited; five of the six test runners' code; and the sound chips other than those named under "Audio".
- Skipped inside open files, under the rule that a section which stands in for system software,
  or which handles BIOS images, firmware data, or per-title exceptions, is not described.
  A code span in this list is an open file that supports no claim here outside the lines given.
  - [`gba-core/src/api.rs`][j-gba-api] L135-L194: BIOS image handling and a stand-in for the state after the BIOS;
    met in a keyword search only.
  - [`s32x-core/src/bus.rs`][j-32x-bus] L304-L386 and [`s32x-core/src/api.rs`][j-32x-api] L83:
    the mapping of the closed boot ROM images; two lines were seen in a keyword search, and only names.
  - [`segacd-core/src/api.rs`][j-scd-api] L64-L106 and L339-L370: BIOS loading,
    and disc-region parsing with exceptions for single titles; only comment lines were seen, in an outline.
  - [`gba-core/src/bus.rs`][j-gba-bus] outside L920-L1020, where BIOS read protection may sit: a type outline only.
  - [`snes-core/src/memory/cartridge.rs`][j-snes-cart] outside the type outline of L27-L210,
    read for names of shapes only: header heuristics and firmware recognition were not read.
  - [`nes-core/src/bus/cartridge.rs`][j-nes-cart] outside L156-L253: header parsing and any per-game overrides.
  - [`jgenesis-web/src/lib.rs`][j-web] outside L45-L275 and L583-L625: BIOS paths and identification,
    and the file-open and BIOS-open routines at about L640-L1018, were not read.
  - `cpu/z80-test-runner/src/main.rs` L12-L64: a stand-in for a service of the CP/M operating system,
    which is not a console's, that the test programs call.
  - No reimplementation of a console's system software, no key data, and no firmware data was seen in the ranges read
    (research log).
- Not followed: the links under "Sources" in the [README][j-readme]
  that lead to manufacturers' documents hosted by others; "Provenance findings" names them without addresses.
- Limits: no search across the repository was run,
  so counts of tests inside ordinary source files and of unsafe blocks are floors.
  Large files were read by their comments, outline, and chosen ranges; the line ranges cited say which.
  What the build feature for "unstable cores" gates, and where the `rayon` crate is used, were not determined;
  [R2-04](../../topics/techniques/R2-04-video-2d.md#speed-of-software-rendering-in-rust) found it in none of the
  Genesis, SNES, and GBA renderers.
- How the claims were checked: four evidence gatherers each read a share, fetching files one at a time as raw text.
  The writer wrote from their reports alone.
  Three independent verifiers, who saw only the note, then checked it, and a fix pass applied their findings.
- Reading the markers: a claim that cites a linked file, with no marker, was read in that file at the commit above,
  and one that cites an issue, a release note, or the changelog was read in that text.
  Other claims carry the markers of the [research guide](../../README.md#claim-status).
  The blog is the author's own account of his project, but it is a personal blog,
  so a claim found only there is marked (lead).
  Counts "from the listing" were made on the saved file listing of the commit and are (observed).

## Architecture

### Project and history

The repository was created on 2023-08-04 and its first release, 0.1.0 of 2023-09-04, ran the Master System, Game Gear,
and Genesis ([release notes][j-releases]).
Systems then arrived in this order (release notes; [changelog][j-changelog] from 0.8.0):

| Release | Date | Added |
|---|---|---|
| 0.4.0 | 2023-10-03 | Sega CD |
| 0.5.0 | 2023-11-09 | SNES; coprocessors followed to 0.5.7 |
| 0.6.0 | 2024-01-05 | NES, merged from the author's earlier emulator |
| 0.7.0 | 2024-02-01 | Game Boy and Game Boy Color, mostly rewritten from his first emulator |
| 0.8.0 | 2024-09-16 | 32X |
| 0.11.0 | 2026-02-02 | Game Boy Advance; SDL2 replaced by SDL3 |
| 0.13.0 | 2026-06-18 | PC Engine |
| 0.14.0 | 2026-08-22 | Sega CD with 32X; one executable in place of two |
| 0.15.0 | 2026-11-22 | PC Engine CD |

There are 39 releases in 39 months, all numbered 0.x: 14 in 2023, 9 in 2024, 3 in 2025, and 13 in 2026
(calculated from the release dates).
The contributors list shows the author with 2,552 commits and three other accounts with four between them;
36 of the 42 closed pull requests are his own (GitHub API, state of 2026-12-01).
The tree has no contributing guide and no issue template (searched the listing).
The repository has 419 stars, 135 open issues, and 424 closed ones (API).

The [README][j-readme] (L5) names Linux, Windows, and the web as officially supported, and other platforms as untested.
Releases carry Windows and Linux builds for x86-64 only; since 0.14.0, one of each (asset names in the release list).
The author declined a macOS build, citing the signing fee and the lack of a Mac:
"I prefer not to publish builds that I can't test" ([issue 715][i-715], 2026-10-21 to 23).
Of a mobile port he wrote "I am realistically never going to do this." ([issue 23][i-23], 2026-01-09).
Netplay has two open requests and no reply ([issues 313 and 617][j-issues]).
The author said he has no plan to work on achievements, without ruling them out ([issue 677][i-677], open, 2026-06-22).
Neither run-ahead nor a libretro core appears in any issue title or in the changelog
(searched the titles of all issues and pull requests for "run-ahead", "runahead", "latency", and "libretro").

### Parts and ownership

The [root manifest][j-cargo] (L1-L13, L86-L133) is a Cargo workspace with five groups and one shared version.
The GUI crate is the default member, so a bare build makes the desktop program.

```mermaid
flowchart TD
  GUI["jgenesis-gui: egui windows, the default binary"]
  DRV["jgenesis-native-driver: SDL3 window, input, audio, emulation thread"]
  WEB["jgenesis-web: winit event loop in a browser"]
  REN["jgenesis-renderer: wgpu and shaders"]
  CFG["config: one settings crate for each system family"]
  COM["jgenesis-common: the core contract and the sink traits"]
  BE["backend: one core crate for each system, and shared chip crates"]
  CPU["cpu: eight processor crates, each with its own bus trait"]
  SUP["common: derive macros, CD images, filters and resampling"]
  GUI --> DRV
  DRV --> REN
  WEB --> REN
  DRV --> BE
  WEB --> BE
  DRV --> CFG
  BE --> CFG
  BE --> COM
  BE --> CPU
  BE --> SUP
```

| Group | Crates | Holds |
|---|---|---|
| `common` | 4 | the contract, derive macros, CUE/BIN and CHD reading, filters and resampling |
| `cpu` | 8 and 6 runners | Z80, 68000, 6502, 65816, SPC700, SH-2, ARM7TDMI, HuC6280; six test runners |
| `config` | 7 | the settings types of each system family |
| `backend` | 13 | nine cores, two crates of shared chips and coprocessors, two sound-chip crates |
| `frontend` | 8 | GUI, native driver, config file, renderer, web, debugger, egui glue, one fork |

CHD is read through the `chd` crate 0.3.4, which builds the C zstd library and pulls `ruzstd` 0.8.3,
affected by RUSTSEC-2026-0344
([R2-11](../../topics/techniques/R2-11-media-formats.md#rust-and-c-libraries-and-their-licences)).
ROMs may sit in zip and 7z archives, but discs are not read from them
([R2-11](../../topics/techniques/R2-11-media-formats.md#archives-compression-and-their-terms)).

Dependencies run from `common` through `cpu` and `backend` to `frontend`,
with the settings crates beside `common` and used from both ends
(manifests of the root, the Genesis core, the native driver, and the GUI).
Cores depend on each other where hardware is shared.
The Genesis core depends on the Sega CD and 32X cores, and all three use the chips in `genesis-components`
([`genesis-core/Cargo.toml`][j-gen-cargo], L9-L24);
the GBA core depends on the Game Boy core for part of its older sound channels
(its manifest, L15-L16, says "For some of the GBC APU functionality").
[`ARCHITECTURE.md`][j-arch] says the add-ons use the Genesis core, which is the reverse of the manifests.
That file lags the tree in other ways too: it omits the GBA and PC Engine cores, their processors, and the debugger,
and names a command-line crate and a traits crate that have no folder (compared with the root manifest and the listing).

A core's outside dependencies are few: the Genesis core takes only `bincode`, `log`, and `thiserror`, and SDL3, wgpu,
and egui appear only under `frontend` (sixteen manifests read).
`serde` and `clap` are optional features of the settings crates, so a core sees its settings types without them;
`ARCHITECTURE.md` (L22) gives the reason for separate settings crates as incremental build time,
since the two derive macros then run again only when settings change.

### The contract between a core and a frontend

One file, [`frontend.rs`][j-frontend] in `jgenesis-common`, defines the whole boundary.

- A frontend supplies four things: a video sink that takes a slice of RGBA pixels, a frame size, the target frame rate,
  and an options value (L187-L212); an audio sink called once for each stereo sample, as two 64-bit floats (L214-L223);
  a save store that loads and keeps bytes under a file extension (L225-L259);
  and an input source that the core asks when it wants input (L331-L333).
- A core supplies (L386-L448): a step that advances a small amount of time, such as one instruction,
  and says whether a frame was rendered; a forced redraw; a live settings reload; soft and hard reset;
  making and loading a state; a state version string; the target frame rate; and a call that sets the audio output rate.
- The contract has no call that runs a frame.
  A frontend loops the step until a frame is reported
  ([`runner.rs`][j-runner], L569-L592; [`lib.rs`][j-web], L255-L270).
- The four frontend values are generic parameters of the step, so a core holds no handle and no call-back,
  and each core is compiled for each frontend with static calls.
  The core's error type is generic over the three sinks' error types, so no error is boxed (L391, L399-L410).

The options that travel with each frame are pixel aspect ratio, colour correction for the two handheld screens,
frame blending, and composite-video parameters (L88-L157).

### Time

No scheduler or timing type is shared: each core has its own loop and its own unit.

| Core | One step | How timing inside an instruction is reached |
|---|---|---|
| Genesis | one 68000 instruction | writes are deferred and wait cycles are added |
| Sega CD | whole instructions inside a budget | the same, in a second clock domain |
| 32X | two SH-2s in batches of 50 cycles | one SH-2 catches the other up at the shared ports |
| GBA | one ARM instruction | the bus counts cycles on every access; an event heap |
| SNES | one bus cycle of the 65816 | the processor is a state machine stepped by cycle |
| NES | one cycle of the 6502 | the same |
| PC Engine | one instruction | the bus steps the other parts on every bus cycle |
| Game Boy | not read in code | the bus ticks the other parts on each access (lead) |

**Genesis.**
A step runs one 68000 instruction, converts its cycles to master clock,
and lets every other part catch up to that count: the Z80, the two sound chips, the video chip,
and then the Sega CD and the 32X, each handed the same elapsed time
([`api.rs`][j-gen-api], L225-L299; [`bus.rs`][j-gen-bus], L231-L325).
One value holds a master-clock count for each of the two processors and the two sound chips
([`timing.rs`][j-gen-timing], L17-L33).
The 68000's writes are queued during the instruction and applied after the other parts advance,
while reads happen at once ([`bus.rs`][j-gen-bus], L387-L400, L776-L783).
Contention is modelled as wait cycles, each tied in a comment to the game or test that needs it,
and the memory refresh stall is approximate by the code's own comment ([`timing.rs`][j-gen-timing], L108-L174).
`ARCHITECTURE.md` (L44-L68) calls the 68000, Z80, and SH-2 crates instruction-based and the 6502, 65816,
and SPC700 crates cycle-based.

**Sega CD and 32X.**
The Sega CD converts the elapsed master clock to its own 50 MHz clock with an integer accumulator
that keeps the remainder, then runs whole instructions of its own 68000
([`segacd-core/src/api.rs`][j-scd-api], L108-L188).
The 32X cuts the slice at its next video event and runs the two SH-2s to a shared cycle limit in batches of 50 cycles.
When one SH-2 touches the range of the communication ports, the other is first run forward to the same cycle count
([`s32x-core/src/api.rs`][j-32x-api], L90-L203; [`bus.rs`][j-32x-bus], L263-L300).
This is the second design at least (inference).
The author's post of 2024-06-30 says lockstep fixed a hang and was "terrible for performance",
and that he then time-tagged port writes, which he called "incredibly janky"
([blog, 32X][b-32x]; lead); a later comment says a port access now forces a sync ([issue 208][i-208], 2026-04-16).

**GBA.**
Each bus access and each internal cycle advances a 64-bit cycle counter held by the bus,
so time moves inside the instruction ([`bus.rs`][j-gba-bus], L923-L1020).
The scheduler is a fixed binary heap with at most one entry for each of five kinds of event,
plus a permanent dummy entry so that it is never empty ([`scheduler.rs`][j-gba-sched], L6-L129).
Its rule for moving an entry up does not match its rule for moving one down, so heap order can break on insert;
whether an event ever fires late was not settled
(calculated there) ([R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model)).
The video chip and the timers are caught up when their event fires
(`bus.rs`, L923-L965); whether they are also caught up on access lies outside the range read.
The cartridge prefetch buffer is modelled as hardware, eight entries deep ([`prefetch.rs`][j-gba-prefetch], L7-L151).
One limit is stated in a comment: the one-cycle delay
before halt "is difficult/impossible to implement without being able to suspend CPU execution mid-instruction"
([`api.rs`][j-gba-api], L316-L318).

**SNES, NES, and PC Engine.**
The 65816 performs one bus cycle for each call and keeps its place inside the instruction as part of its saved state
([`core.rs`][j-65816-core], L206-L233);
the bus reports how many master cycles the access took, and sound, cartridge, and video advance by that much
([`snes-core/src/api.rs`][j-snes-api], L289-L400).
On NTSC the NES step is one processor cycle, one sound cycle, and three video dots
([`nes-core/src/api.rs`][j-nes-api], L150-L166, L318-L362); PAL has its own routine (L168-L200).
On the PC Engine each bus cycle steps video, the timer, and the CD unit to the new absolute time,
which a comment calls more than is needed ([`pce-core/src/bus.rs`][j-pce-bus], L23-L37).
The Game Boy core was not read; the author writes
that its rewrite moved from instruction steps to ticking the other parts inside the bus on every memory access,
and then passed timing tests that his first version could not ([blog, Game Boy rewrite][b-gb]; lead).

So three routes to timing inside an instruction sit side by side, none using coroutines:
a processor stepped by cycle as a state machine;
an instruction-stepped processor whose bus advances the other parts on each access;
and an instruction-stepped processor with deferred writes and wait-cycle corrections (inference).

### Processors and buses

No recompiler was seen: the listing holds no file named for one (searched it for "jit", "recomp", and "dynarec").
The 32X notes describe an SH-2 with an emulated cache
([changelog][j-changelog], L685-L687),
and the note for 0.8.0 calls that SH-2 "pure interpreter" ([release notes][j-releases]).
Each of the eight processor crates defines its own bus trait and its entry call is generic over it;
no bus trait is shared (the files cited below, and the bus files of the [6502][j-6502-bus], [SPC700][j-spc-traits],
and [HuC6280][j-huc-bus]; the entry calls of the Z80, ARM, and SH-2 were not read).
The traits ask for memory read and write and expose the control lines as queries that the processor polls:
interrupt level, reset, halt, or bus request ([68000][j-m68k-traits], L3-L46; [Z80][j-z80-traits], L10-L42).
The ARM trait passes whether an access is sequential and has a call for internal cycles
([ARM][j-arm-bus], L27-L94);
the SH-2 trait passes the kind of access and has a cache-line read ([SH-2][j-sh2-bus], L96-L144).
Three of the traits, for the 68000, Z80, and SH-2, carry a debug view as an associated type,
and the call that returns it yields none by default.

The cores build their buses in three shapes:

| Core | Shape of the bus | Source |
|---|---|---|
| Genesis, GBA | one value owns all but the processors | [Genesis][j-gen-bus] L154-L176; [GBA][j-gba-bus] L69-L83 |
| SNES, PC Engine | mutable borrows, gathered each step | [SNES][j-snes-api] L130-L142; [PCE][j-pce-api] L250-L263 |
| NES | an owning bus that lends out two views | [`api.rs`][j-nes-api] L150-L166 |
| 32X | an owning bus, and a short-lived view for each SH-2 | [`bus.rs`][j-32x-bus] L65-L99, L224-L247 |

The author's post on his Game Boy rewrite argues for the borrowed shape.
He rejects a processor that owns everything,
which "does not work well for systems that have multiple CPUs with a shared bus",
and a central object passed everywhere, and names the cost:
the bus parameter threads through every routine of the processor ([blog, Game Boy rewrite][b-gb]; lead).
The same post drops a separate decode step, which gave him no benefit and cost a second branch
for each instruction (lead).

Mappers, coprocessors, and add-ons are dispatched by enum in every file read, never by trait object.
The NES has one enum with a variant for each mapper family, and a derive macro writes the forwarding match
([`cartridge.rs`][j-nes-cart], L156-L253; [macros][j-macros], L256-L315).
The SNES cartridge is an enum of plain boards and coprocessors ([`cartridge.rs`][j-snes-cart], L161-L210).
The Genesis add-ons are optional fields of the bus ([`bus.rs`][j-gen-bus], L154-L160).
No statement by the author comparing the two was found
(searched `ARCHITECTURE.md`, the macro crate's comments, the changelog by keyword, and two blog posts).

### Video

Rendering granularity differs by core.
The contract's video sink takes a slice of four-channel colour values
([`frontend.rs`][j-frontend], L14-L21, L187-L212), so each core converts before the hand-off (inference).

| Core | Granularity | Source |
|---|---|---|
| Genesis | a line at a time; a write in active display redraws from its pixel | [`vdp.rs`][j-vdp] L776-L822 |
| SNES | a line at a fixed early point, with partial redraw | [`ppu.rs`][j-snes-ppu] L370-L382 |
| NES | each video cycle | [`api.rs`][j-nes-api] L150-L166; [`ppu.rs`][j-nes-ppu] L403-L404 |
| Game Boy | a pixel queue stepped by dot | [`fifo.rs`][j-gb-fifo] L45-L57 |
| GBA | a line at one event near its middle | [`ppu.rs`][j-gba-ppu] L586-L590 |
| PC Engine | each dot | [`vdc.rs`][j-pce-vdc] L612-L628 |

The Genesis video chip also has a slower path that steps bus access slots for FIFO and DMA timing (L1387-L1411).

The renderer is a crate of its own on wgpu and raw window handles, so the web frontend can use it without SDL3
([renderer README][j-ren-readme]).
Its stages, each optional, are colour correction, anti-dither, frame blending,
then composite video or an upscaler or a blur, then prescale and scan lines, then the final draw
([`renderer.rs`][j-renderer], L194-L201).
The composite filter runs on the GPU, fed a frame phase and a line phase by the core,
and raw 9-bit colour values by the NES core ([R2-04](../../topics/techniques/R2-04-video-2d.md#from-frame-to-screen)).
Pacing offers three presentation modes
([`config.rs`][j-ren-config], L90-L104) and a sync to frame time by the host clock (`renderer.rs`, L912-L946).
OpenGL was removed in 0.12.0 ([changelog][j-changelog], L232-L233).
The egui binding for wgpu is a fork kept in the tree, `frontend/egui-wgpu-fork`, under MIT and Apache-2.0;
its commit message says the author wanted a newer wgpu without moving past egui 0.34 (commit list for that path).

### Audio

The FM chip of the Genesis is stepped by its own clock and yields one sample each time a divider runs out
([`ym2612.rs`][j-ym2612], L676-L708).
It computes its sine and power tables on first use from formulas (L120-L163).
The Genesis family gives each source its own resampler and mixes only when every active source has a sample ready
([`audio.rs`][j-gen-audio], L199-L296).

Resampling is shared.
The crate `common/dsp` holds a windowed-sinc resampler that is generic over its kernel and, by a const generic,
over the channel count ([`sinc.rs`][j-sinc], L14-L46, L108-L120).
Its inner loop has three versions chosen at run time on x86-64: plain, AVX2 with FMA, and AVX-512 (L270-L305),
and none for Arm ([R2-06](../../topics/techniques/R2-06-audio.md#rust-crates-and-simd)).
Its kernels are precomputed tables, 15 zero crossings for 80 dB or 6
for 60 dB ([R2-06](../../topics/techniques/R2-06-audio.md#resamplers-windowed-sinc-polynomials-and-pre-filters)).
The filters designed at run time are Butterworth low- and high-pass filters,
and unit tests compare them with coefficients from SciPy
([`design.rs`][j-design], L13-L27, L128-L164, read again on 2026-12-04).
The author found that the compiler would not vectorise a float sum reliably ([blog, auto-vectorisation][b-vec]; lead).
A bug with subnormal floats once made filtering up to 100 times slower ([changelog][j-changelog], L555).

In the native driver the audio sink appends batches to a queue that the SDL3 call-back drains, under a mutex,
repeating the last sample on underrun
([R2-06](../../topics/techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core)).
With audio sync on, the emulation thread parks while the queue is over its threshold
([`mainloop/audio.rs`][j-audio-native], L60-L86, L282-L371).
Every 20 frames the driver sets a new output rate within 0.5 per cent of the base rate, from the queue's length,
and passes it to the core, which retunes its resamplers ([`audio.rs`][j-audio-common], L64-L91).

### State, rewind, and saves

A save state is the core itself.
The state type is an associated type of the contract, and in the cores read it is the emulator value,
made by a derived "partial clone" that copies emulation state and may leave out read-only data such as ROMs
and frame buffers; a field so marked takes its type's default value
([`frontend.rs`][j-frontend], L261-L266; [macros][j-macros], L214-L223).
On load, the ROM is moved from the running instance into the loaded one
([`api.rs`][j-gen-api], L477-L491), and the driver applies the settings again ([`state.rs`][j-state], L234-L235).
Encoding is derived with `bincode` 2 and wrapped in a `zstd` stream (L176-L185). bincode is set to little-endian,
fixed-width integers and a 100 MiB decode limit,
and its development ceased with 3.0.0 on 2025-12-16
([R2-08](../../topics/techniques/R2-08-save-states.md#rust-encodings-and-their-limits)).

The file starts with a prefix and a version string that is set by hand; it read 0.15.0-0 at the commit
(`frontend.rs`, L433-L436).
A file with any other string is refused and hidden from the slot list (`state.rs`, L45-L57, L213-L226).
There is no migration (inference from the exact match), and the notes of 0.7.2, 0.8.2, 0.8.3, 0.10.0, 0.11.0, 0.11.2,
and 0.12.0 to 0.13.1 say that older states do not load
([release notes][j-releases]);
0.8.1 and 0.11.4 record partial breaks
([R2-08](../../topics/techniques/R2-08-save-states.md#formats-and-how-long-their-states-last)).
The settings file, by contrast, records its version and runs migration steps in order,
and a macro makes one bad field fall back to its default alone
([`migration.rs`][j-migration], L70-L125; [macros][j-macros], L319-L361).

Since 0.12.1 the emulation thread only takes the snapshot; another thread encodes, compresses, and writes it
([`state.rs`][j-state], L99-L152).
Rewind takes a full snapshot every tenth frame and compresses it on a helper thread, with no deltas
([`rewind.rs`][j-rewind], L46-L141).
Compression cut ten seconds of 32X rewind from about 600 MB to 40 to 80 MB ([changelog][j-changelog], L182).
The duration setting counts rewind playback at its default double speed,
so ten seconds of setting hold about twenty of play
(calculated; [R2-08](../../topics/techniques/R2-08-save-states.md#rewind)).
Cartridge RAM is written through the save store at frame end when a dirty flag is set
([`api.rs`][j-gen-api], L290-L310);
the native store writes the first change at once and flushes later ones after 60 seconds
([`save.rs`][j-save], L124-L160, L456-L490).

### Frontends and threads

The native driver runs each game on an emulation thread that owns the core, the audio sink, the save store,
and the rewinder ([`runner.rs`][j-runner], L94-L119, L397-L470).
The main thread draws the frames (comments of [`render.rs`][j-render], L1-L4, L79-L80).
That it also keeps the SDL3 window and the events is inferred, its files not being opened,
from the split the author planned in 2025, which he called "probably a good thing to do regardless"
([issue 208][i-208], 2025-08-26).
Commands, responses, and errors cross on channels.
A frame crosses as a raw pointer to the core's buffer on a channel of capacity one,
and the emulation thread blocks until the main thread has drawn it: no copy,
at the price of one unsafe block and one unsafe marker implementation, each with a written argument
(`render.rs`, L21-L23, L79-L135).
Presentation therefore throttles emulation (inference).

The debugger is the one place where the emulation loop uses dynamic dispatch:
an optional boxed process replaces the plain loop ([`runner.rs`][j-runner], L60-L66, L118, L569-L580).
The driver also boxes the errors that cross to the main thread and the closure that builds a core (L104, L169, L191).
A core offers a second step with hooks, chosen by a constant at compile time, so the normal step carries no checks
([`api.rs`][j-gen-api], L225-L252, L336-L358).
Processor debugging is described for the Genesis family
([changelog][j-changelog], L207-L213, L132-L136);
that no other system has it is an inference from the changelog naming none.
The debugger frontend crate holds one small file for each other system (listing; observed).

The web frontend is an enum over four families of core, matched by hand: the Master System family,
the Genesis with both add-ons, the SNES, and the GBA ([`lib.rs`][j-web], L45-L253).
The NES, Game Boy, and PC Engine are absent.
It runs the core inside the event-loop handler (L583-L596), so on the browser's main thread (inference),
and shares only the cores and the renderer with the native side.
Its audio needs nightly Rust, a rebuilt standard library, and two cross-origin isolation headers,
because memory is shared with an audio worklet ([web README][j-web-readme]).

### Tests and published results

**Processor runners.**
Six binary crates under [`cpu`][j-cpu-dir] run a processor against test data kept outside the tree:
ZEXDOC and ZEXALL for the Z80, and JSON single-instruction sets for the 68000, 6502, 65816, SPC700, and HuC6280
(each runner's README).
They are possible because a harness can hand a processor a bus that is all RAM ([`ARCHITECTURE.md`][j-arch], L20).
The 68000 runner compares the final state and, separately, the cycle count ([`main.rs`][j-m68k-main], L176-L262).
The SH-2, the ARM7TDMI, and the Game Boy processor have no runner,
though the register lists open JSON sets for the last two.
The register records four of the five JSON sets as generated by emulators; for the 65816 set it records no stated method
(register notes; secondary).

The [68000 runner's README][j-m68k-readme] (L19-L29) lists four groups of known failures,
and in each the author sides against the suite: on documented cycle counts, on flags,
on timings "verified on actual hardware", and on one case where "matching the test case breaks
After Burner Complete (32X)".
The [6502 README][j-6502-readme] says all official opcodes pass and eight illegal ones fail.
No pass count is published for the other four runners (searched the READMEs, the changelog, and the release notes).

**Unit tests.**
Dedicated test files exist in four crates only
(from the listing): the Genesis chips, the Genesis core, the CD image reader, and the derive macros.
The largest, [`vdp/tests.rs`][j-vdp-tests] at about 122 KiB,
holds 17 table tests of the video chip's horizontal and vertical counters, and nothing on rendering, the FIFO, or DMA.
The tree holds no test ROM, no JSON suite, and no reference frame (searched the listing by name and by extension).

**CI.**
The [workflow][j-ci] has five jobs on Linux runners: format, build, Clippy with warnings as errors, and tests; Miri;
a web build; a Linux AppImage; and a Windows build cross-compiled and never executed.
It runs no processor suite and no test ROM.
The [Miri script][j-miri] names the crates it covers and why: `dsp` for vector intrinsics,
`jgenesis-common` for an array helper, and `s32x-core` and `genesis-core` for the raw pointers of the 32X bus.

**Test ROM results.**
Every result below was obtained by hand and published in a release note or an issue comment.

| Test | System | Published result | Where |
|---|---|---|---|
| VDPFIFOTesting | Genesis video | 27 of 122, then 122 of 122 | [issue 103][i-103]; changelog L448 |
| testpico | Genesis, 32X | 53 of 57, one skipped (2025-07-30) | [issue 482][i-482] |
| mcd-verificator | Sega CD | all at 0.8.0; two fail since 0.11.0 | [issue 105][i-105] |
| AccuracyCoin | NES | 115 of 128 (2025-09-25) | [issue 551][i-551] |

The dated counts are the author's.
Later he accepted that a further testpico timing test broke after another fix
(issue 482, 2026-06-24),
and a user reported 119 of 137 on an updated AccuracyCoin ROM (issue 551, 2026-03-29; a reporter's count).
The author's own console, a Model 2 with a 32X, scores 54 of 57 on testpico: two Z80 timing tests fail there too
(issue 482, 2025-07-10).
He declined to tune a constant to pass three Sega CD tests,
and wrote that he would not bring back the timing change that had made two of the CPU timing tests pass
(issue 105, 2024-06-25, 2026-09-09).
He names the structural limit himself: the 68000 crate "doesn't currently support any level of sub-instruction timing"
(issue 105, 2024-06-25).
For the SNES, PC Engine, Game Boy, and GBA no pass count for a suite was found
(searched the changelog and the release notes for "test ROM", "test suite", and "passes").
The GBA's timing "is not perfect but should be moderately accurate" ([changelog][j-changelog], L290).
At 0.7.2 the Game Boy failed the wave-channel timing tests in two sound test ROMs
(release 0.7.2, 2024-05-31); the same search found no later result.
A reporter's table puts jgenesis lowest of six emulators on one of two `misc_test` ROMs
([issue 669][i-669], 2026-06-07; lead).

### Corrections to the family survey, and provenance findings

- **Systems.**
  The [survey][survey-table] lists "all but Pico".
  That holds for Sega's systems and omits five others: the NES, SNES, Game Boy family, GBA, and PC Engine with CD
  ([README][j-readme], L9-L20).
  No other approved note names those cores (searched `docs` for "jgenesis").
- **32X boot ROMs.** The survey found no stated rule.
  The tree holds three binary files of 256, 2,048, and 1,024 bytes,
  named for the 68000 vectors and for the master and slave SH-2 boot ROMs, and a small file named for the boot ROM
  (names and sizes from the listing; closed, not opened).
  No prose states their origin or licence
  (searched the README, `BUILD.md`, the changelog, the 32X crate's README, and all release notes for "boot", "BIOS",
  "vector", "firmware", and "security" near "32X").
  The user is never asked for a 32X boot ROM, as users are for the Sega CD, the GBA, and the PC Engine CD.
  If the files are Sega's, the repository and every build redistribute console firmware under a GPL-3.0 notice:
  a legal risk for anyone who copies the approach (inference).
- **testpico.**
  The author identifies it as a test ROM by notaz, held in the repository `notaz/megadrive` (issue 482, 2025-07-10).
  That repository has no licence and no README
  (API metadata), so its address is a code span here: the results are usable, the ROM and its source are not.
- **mcd-verificator.**
  The full pass that the changelog claims at 0.8.0 (L735) no longer holds at the commit studied,
  by the author's comment of 2026-09-09, with no fix named in the changelog since (inference; issue 105).
- **Hosted maker documents.**
  The README's "Sources" (L74-L146) cites, among community documents,
  what its link titles present as manufacturers' manuals, most of them on third parties' hosts: the Z80 manual,
  the YM2413 application manual, the SH-1 and SH-2 programming manual, the SH7604 hardware manual,
  a 6502 hardware manual, the ARM7TDMI reference manual, three indexes of Sega's "official documentation",
  and a set of PC Engine developer documents.
  The M68000 manual is on NXP's own site (L85).
  None was opened, so what each holds is known from its title alone, and no address is given here,
  because several are closed in the register.
  A fact learned from jgenesis may trace to them.
- **Other emulators.**
  The README (L145) names Mednafen and Mesen as references for PC Engine CD behaviour and
  for some edge cases of the video chip and timing, and does not say whether code or behaviour was consulted.
  Mednafen is walled for Rustalgia, so `backend/pce-core/src/cd` carries a question of lineage (inference).
- **Shaders.**
  By their header lines, one upscaler is MIT, one is GPL-3.0 with a linking exception,
  and the enhanced MMPX shader says its original is MIT and states no licence for the enhancement.
  The Game Boy and GBA colour-correction shader says it is based on two Cg shaders in libretro's common-shaders,
  which it calls public domain ([`gb_color.wgsl`][j-gb-color], L24-L34, read on 2026-12-04);
  the register holds that repository as walled, with no licence detected.

### Rust design choices in summary

- **Workspace and crate layout.**
  Five groups, one version, and one table of dependency versions inherited by 46 crates;
  settings types in their own crates with `serde` and `clap` behind features;
  chips shared by several cores in their own crates.
  A core may depend on another core, and the Genesis core depends on its add-ons, not the reverse.
- **Time.** No shared scheduler.
  Each core picks its unit and one of the three routes set out under "Time".
  The GBA alone has an event queue, a fixed heap with one slot for each kind of event.
- **Traits, enums, and generics.**
  Generics at the two seams that must be fast and swappable: the processor over its bus, the core over its frontend.
  Enums for closed sets: mappers, coprocessors, hardware combinations, and the cores of the web frontend.
  Trait objects in three places seen: the debugger process, the renderer's list of shader stages
  ([`renderer.rs`][j-renderer], L202), and the boxed errors and constructor that cross threads in the driver.
  Derive macros remove the forwarding code that enums would otherwise need.
- **Unsafe code.**
  Little, and listed: vector intrinsics in the resampler,
  an in-place heap array so that decoding a state does not overflow the stack,
  raw pointers in the 32X bus so that one SH-2 can run the other through the same bus,
  and the frame pointer passed between threads.
  The first three run under Miri in CI; the count is a floor.
- **State serialisation.**
  Derived binary encoding of the core itself, a partial clone that leaves out read-only data,
  compression and writing on other threads, a hand-set version string, and no migration.
- **Test harnesses and CI.**
  Processor runners for six of eight processor crates, pointed by hand at outside data; unit tests in four crates;
  format, lint, and Miri as gates; no suite and no test ROM in CI; Linux runners only.
- **Frontends and the core boundary.**
  One contract file; cores free of host libraries; a native driver with an emulation thread;
  a renderer shared with a web frontend that reaches four of the seven core families; no libretro core.
- **Dependencies.**
  All from crates.io with a committed lock file; no git dependency and no submodule.
  The two costly ones are SDL3, built from C source by default, and the forked egui binding.
  The [root manifest][j-cargo] declares no minimum Rust version
  (searched it for "rust-version"),
  and [`BUILD.md`][j-build] (L5) asks for the latest stable toolchain; formatting, Miri, and the web build use nightly
  ([workflow][j-ci]; [Miri script][j-miri]; [web README][j-web-readme]).
- **What the author says he would do differently.**
  He dropped a decode step and a central memory object after his first emulator ([blog][b-gb]; lead).
  He found instruction-level timing too coarse for the Game Boy
  (blog; lead), and still names it as the limit of the 68000.
  He wrote of the debugger hooks that the code which makes them work is nasty,
  that the SH-2 code "essentially now gets compiled twice, once with the hooks and once without",
  and that long-lived pointers would have made it easier in C or C++ ([issue 208][i-208], 2026-03-15).

## What works well

- **Frontend services as generic parameters of the step.**
  A core holds no handle to its host, calls are static, and errors are not boxed,
  so the same cores build for SDL3 and for a browser ([`frontend.rs`][j-frontend], L386-L448).
- **A small step that reports a finished frame.**
  Rewind, frame advance, fast forward, and the debugger's takeover are all written in the frontend's loop;
  the cores supply only the step, the snapshot, and, for the debugger, a hooked step
  ([`runner.rs`][j-runner], L397-L470, L529-L535).
- **Processors that depend only on their own bus trait.**
  Each can be reused by another core and driven alone by a test harness with a flat RAM bus;
  the ARM crate serves the GBA and one SNES coprocessor (manifests; `ARCHITECTURE.md`, L20).
- **Shared chips.**
  The Genesis, Sega CD, and 32X share one loop and one set of chips
  ([`genesis-core/Cargo.toml`][j-gen-cargo], L20-L22),
  so a fix to the video chip reaches all three and the add-ons do not repeat the Genesis side (inference).
- **Cheap snapshots.**
  The partial clone skips ROM and frame buffers, and encoding, compression, and writing run on other threads,
  so states and rewind do not stall emulation ([`state.rs`][j-state], L99-L152).
- **Unsafe code that is named and tested, for the most part.**
  One script names four crates whose unsafe code is tested, with the reason for each, and CI runs them under Miri;
  the native driver's frame pointer is not among them ([Miri script][j-miri]; [workflow][j-ci]).
- **Results stated with counts and against hardware.**
  The author publishes pass counts, runs the same ROM on his console, records where he judges a suite wrong,
  and admits regressions ([issue 482][i-482]; [issue 105][i-105]; [68000 runner README][j-m68k-readme]).

## What works poorly

- **Instruction-stepped 68000.**
  With no timing inside an instruction, the Genesis needs deferred writes and wait cycles,
  and a comment calls its memory refresh delay approximate for want of exact access timing
  ([`timing.rs`][j-gen-timing], L108-L116).
  The author names memory refresh delay and the lack of sub-instruction 68000 timing
  as what two failing Sega CD tests need
  ([issue 105][i-105], 2026-09-09),
  and as the probable cause of the `misc_test` speed failures ([issue 669][i-669], 2026-06-08).
- **No shared model of time.**
  Seven core families have seven loops and three techniques, so each new system starts again;
  the cause is that cores were written one at a time (inference).
- **Two processors on one bus fought the borrow rules.**
  The 32X catch-up needed raw pointers behind a guard, and at least two designs
  ([`bus.rs`][j-32x-bus], L65-L99; [blog, 32X][b-32x], lead).
  Processor debugging was requested in 2025-02 and arrived in 0.12.0, with a second compiled variant of the SH-2 code
  ([issue 208][i-208], 2025-02-18 and 2026-03-15; [changelog][j-changelog], L207-L211).
- **Save states break on many releases.**
  The format is the derived encoding of the core's own types, so a changed field changes the format (inference),
  and the only defence is refusal ([`state.rs`][j-state], L213-L226; [release notes][j-releases]).
- **Nothing automated guards accuracy.**
  The test data sits outside the tree, CI fetches none, and three processors have no runner ([workflow][j-ci]).
  The Sega CD suite regressed at 0.11.0 after a published full pass, and the author saw it in 2026-09,
  when a question reopened the thread ([issue 105][i-105], 2026-09-09).
- **The web is a second-class target.**
  It needs nightly Rust, a rebuilt standard library, and isolation headers
  ([web README][j-web-readme]),
  runs the core on the main thread (inference), and lacks three core families ([`lib.rs`][j-web], L45-L253, L583-L596).
- **Documents and provenance lag the code.**
  [`ARCHITECTURE.md`][j-arch] and two crate READMEs describe an older tree:
  the [native driver's][j-driver-readme] still says SDL2,
  and the [32X core's][j-32x-readme] (L8-L10) says the Sega CD with 32X is not emulated
  ([changelog][j-changelog], L324 and L51, records both changes).
  The changelog stops at 0.15.0 while the manifest says 0.15.1
  (changelog, L1; [root manifest][j-cargo], L13), and three boot images sit in the tree with no stated origin (listing).

## Implications for Rustalgia

These are recommendations for the owner, who decides.
Roadmap items are those of the [research roadmap][phase2].

- **The core contract (R2-10, R4-01).**
  Recommended: take the shape of the contract of [jgenesis][j-repo], with a small step that reports a frame,
  pulled input, sinks as generic parameters, and state as a value the core hands over.
  The alternative, a libretro-style table of call-backs, costs dynamic calls and global state,
  and can be layered on top of the generic form later, while the reverse cannot (inference).
- **Timing granularity (R2-03).**
  Recommended: choose the finest step that the hardest system of a processor class needs before the bus trait is fixed.
  A cycle-stepped state machine needed no wait-cycle corrections in the cores read and serialises as plain data;
  an access-driven bus is the cheap route for an instruction-stepped processor (inference). jgenesis's third route,
  deferred writes and wait cycles, is the one its author still calls the limit.
- **Buses for more than one processor (R2-02, R5-04).**
  Recommended: plan ownership for two processors that must catch each other up before writing either,
  and put the debug hook in the bus trait from the start. jgenesis reached both late,
  through unsafe code and a doubled build.
  [R5-04][phase5] can measure the owned and the borrowed shapes found here.
  Every crate that holds unsafe code gets a Miri job with its reason stated,
  as jgenesis does for three of its four uses.
- **Dispatch (R4-01).**
  Recommended: generics for processor over bus and core over frontend, and enums for mappers and add-ons,
  as jgenesis does; it shows the pattern holding across eleven systems.
- **Save states (R2-08).**
  Recommended: version the file from the first format, keep the partial clone and the off-thread writing,
  and decide before the first release whether states survive upgrades.
  If they are to survive, the derived encoding of live types is not enough, since it broke in many releases here.
- **Tests in CI (R2-15, R5-03, R5-05).**
  Recommended: run the processor suites and test ROMs in CI against a checked-in list of expected failures with reasons,
  record for each suite whether its oracle is hardware or an emulator,
  and check each test's licence first. jgenesis found four disagreements with a suite that the register records
  as emulator-generated (secondary), lost a pass unnoticed, and uses one test with no licence.
- **Firmware and provenance (R2-12).**
  Rustalgia ships no boot ROM image and states the origin of every binary in its tree.
  Nothing is taken from the 32X images,
  and a fact about the PC Engine CD learned from jgenesis is checked against another source before use.

## Open questions

- Do jgenesis's processor crates pass the JSON suites at the commit studied?
  Counts are published for one 68000 file only, as sample output dated 2023-09-16;
  running jgenesis's own runners in phase 5, beside the work of [R5-03][phase5], would answer it.
- What do static dispatch and the second, hooked variant of each processor cost in build time and speed?
  No figure is published; the bus benchmark of [R5-04][phase5] would measure the same choice for Rustalgia.
- Are the three 32X boot images Sega's or replacements?
  The files are closed and no prose says; only a statement of origin by the author would answer it,
  and the finding stands as a risk either way.

## Sources

jgenesis's files are fixed by commit `4f2019251b3391d196d13f3a6b905dc73e8b6edf`.
Everything was read on 2026-12-01.
The closed paths named in Scope are not sources and are not listed.

jgenesis repository, [jsgroth/jgenesis][j-repo]:

- Documents: [README][j-readme]; [`ARCHITECTURE.md`][j-arch]; [`BUILD.md`][j-build]; [changelog][j-changelog];
  READMEs of the [renderer][j-ren-readme], the [web frontend][j-web-readme], the [native driver][j-driver-readme],
  the [32X core][j-32x-readme], the fork, and the six runners under [`cpu`][j-cpu-dir],
  among them the [68000][j-m68k-readme] and [6502][j-6502-readme] ones.
- Build and CI: [root manifest][j-cargo]; [`genesis-core/Cargo.toml`][j-gen-cargo] and fifteen other crate manifests;
  the [workflow][j-ci]; the [Miri script][j-miri].
- Contract and macros: [`frontend.rs`][j-frontend]; [macros][j-macros], doc comments;
  [`audio.rs`][j-audio-common] of the common crate.
- Processors: bus traits of the [68000][j-m68k-traits], [Z80][j-z80-traits], [SH-2][j-sh2-bus], [ARM][j-arm-bus],
  [6502][j-6502-bus], [SPC700][j-spc-traits], and [HuC6280][j-huc-bus], and of the 65816;
  the entry calls in `lib.rs` of the 6502, SPC700, and HuC6280 crates; [65816 `core.rs`][j-65816-core];
  [68000 runner `main.rs`][j-m68k-main].
- Cores, in the ranges cited: Genesis [`api.rs`][j-gen-api], [`bus.rs`][j-gen-bus], [`timing.rs`][j-gen-timing],
  [`audio.rs`][j-gen-audio]; Sega CD [`api.rs`][j-scd-api]; 32X [`api.rs`][j-32x-api], [`bus.rs`][j-32x-bus];
  GBA [`api.rs`][j-gba-api], [`bus.rs`][j-gba-bus], [`scheduler.rs`][j-gba-sched], [`prefetch.rs`][j-gba-prefetch],
  [`ppu.rs`][j-gba-ppu]; SNES [`api.rs`][j-snes-api], [`cartridge.rs`][j-snes-cart], [`ppu.rs`][j-snes-ppu];
  NES [`api.rs`][j-nes-api], [`cartridge.rs`][j-nes-cart], [`ppu.rs`][j-nes-ppu]; PC Engine [`api.rs`][j-pce-api],
  [`bus.rs`][j-pce-bus], [`vdc.rs`][j-pce-vdc]; Game Boy [`fifo.rs`][j-gb-fifo]; Genesis chips [`vdp.rs`][j-vdp],
  [`vdp/tests.rs`][j-vdp-tests], [`ym2612.rs`][j-ym2612].
- Shared audio: [`sinc.rs`][j-sinc]; [`design.rs`][j-design], read again on 2026-12-04.
- Read on 2026-12-04: the comment lines of [`gb_color.wgsl`][j-gb-color].
- Frontends: [`runner.rs`][j-runner]; [`render.rs`][j-render]; [`mainloop/audio.rs`][j-audio-native];
  [`state.rs`][j-state]; [`rewind.rs`][j-rewind]; [`save.rs`][j-save]; [`migration.rs`][j-migration];
  [`renderer.rs`][j-renderer] and its [`config.rs`][j-ren-config]; web [`lib.rs`][j-web];
  the licence header lines of three shader files.
- Records: [release notes][j-releases], all 39, 0.1.0 to 0.15.1; issues [23][i-23], [103][i-103], [105][i-105],
  [208][i-208], [482][i-482], [551][i-551], [669][i-669], [677][i-677], and [715][i-715], with their comments,
  and the titles of [all issues and pull requests][j-issues], 313 and 617 among them; through the GitHub API,
  the repository record, the release list with its asset names, the contributors list,
  the commit list for the fork's path, and the file listing at the commit above.
- Not linked, because the repository has no licence and is treated as closed:
  the metadata of `notaz/megadrive` through the GitHub API (licence null, no README).

The author's blog, walled, prose only, with code blocks dropped by a filter:

- ["Rewriting My Game Boy Emulator: The CPU"][b-gb], 2024-01-18, updated 2024-01-26.
- ["Adventures in 32X Emulation"][b-32x], 2024-06-30.
- ["Trying to Make a Loop Auto-Vectorize"][b-vec], 2026-09-09.

This repository: the [family survey](../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md),
the notes cited by later corrections
([R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md), [R2-04](../../topics/techniques/R2-04-video-2d.md),
[R2-06](../../topics/techniques/R2-06-audio.md), [R2-08](../../topics/techniques/R2-08-save-states.md),
and [R2-11](../../topics/techniques/R2-11-media-formats.md)),
the [register](../../../../.claude/hooks/source-register.txt), and the [research roadmap][studies].

[b-32x]: https://jsgroth.dev/blog/posts/adventures-in-32x-emulation/
[b-gb]: https://jsgroth.dev/blog/posts/gb-rewrite-cpu/
[b-vec]: https://jsgroth.dev/blog/posts/trying-to-make-a-loop-auto-vectorize/
[i-103]: https://github.com/jsgroth/jgenesis/issues/103
[i-105]: https://github.com/jsgroth/jgenesis/issues/105
[i-208]: https://github.com/jsgroth/jgenesis/issues/208
[i-23]: https://github.com/jsgroth/jgenesis/issues/23
[i-482]: https://github.com/jsgroth/jgenesis/issues/482
[i-551]: https://github.com/jsgroth/jgenesis/issues/551
[i-669]: https://github.com/jsgroth/jgenesis/issues/669
[i-677]: https://github.com/jsgroth/jgenesis/issues/677
[i-715]: https://github.com/jsgroth/jgenesis/issues/715
[j-32x-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/s32x-core/src/api.rs
[j-32x-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/s32x-core/src/bus.rs
[j-32x-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/s32x-core/README.md
[j-6502-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/mos6502-emu/src/bus.rs
[j-6502-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/mos6502-test-runner/README.md
[j-65816-core]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/wdc65816-emu/src/core.rs
[j-arch]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/ARCHITECTURE.md
[j-arm-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/arm7tdmi-emu/src/bus.rs
[j-audio-common]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/audio.rs
[j-audio-native]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/audio.rs
[j-build]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/BUILD.md
[j-cargo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[j-changelog]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/CHANGELOG.md
[j-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[j-cpu-dir]: https://github.com/jsgroth/jgenesis/tree/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu
[j-design]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/dsp/src/design.rs
[j-gb-color]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-renderer/src/wgsl/gb_color.wgsl
[j-frontend]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/frontend.rs
[j-gb-fifo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gb-core/src/ppu/fifo.rs
[j-gba-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/api.rs
[j-gba-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/bus.rs
[j-gba-ppu]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/ppu.rs
[j-gba-prefetch]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/prefetch.rs
[j-gba-sched]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/scheduler.rs
[j-gen-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/api.rs
[j-gen-audio]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/audio.rs
[j-gen-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/bus.rs
[j-gen-cargo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/Cargo.toml
[j-gen-timing]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/timing.rs
[j-huc-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/huc6280-emu/src/bus.rs
[j-issues]: https://github.com/jsgroth/jgenesis/issues
[j-m68k-main]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/m68000-test-runner/src/main.rs
[j-m68k-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/m68000-test-runner/README.md
[j-m68k-traits]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/m68000-emu/src/traits.rs
[j-macros]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-proc-macros/src/lib.rs
[j-migration]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-config/src/migration.rs
[j-miri]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/scripts/run-miri-tests.sh
[j-driver-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/README.md
[j-nes-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/nes-core/src/api.rs
[j-nes-cart]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/nes-core/src/bus/cartridge.rs
[j-nes-ppu]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/nes-core/src/ppu.rs
[j-pce-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/pce-core/src/api.rs
[j-pce-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/pce-core/src/bus.rs
[j-pce-vdc]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/pce-core/src/video/vdc.rs
[j-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/README.md
[j-releases]: https://github.com/jsgroth/jgenesis/releases
[j-ren-config]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-renderer/src/config.rs
[j-ren-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-renderer/README.md
[j-render]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/render.rs
[j-renderer]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-renderer/src/renderer.rs
[j-repo]: https://github.com/jsgroth/jgenesis
[j-rewind]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/rewind.rs
[j-runner]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/runner.rs
[j-save]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/save.rs
[j-scd-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/segacd-core/src/api.rs
[j-sh2-bus]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/sh2-emu/src/bus.rs
[j-sinc]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/dsp/src/sinc.rs
[j-snes-api]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-core/src/api.rs
[j-snes-cart]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-core/src/memory/cartridge.rs
[j-snes-ppu]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-core/src/ppu.rs
[j-spc-traits]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/spc700-emu/src/traits.rs
[j-state]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/state.rs
[j-vdp]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-components/src/vdp.rs
[j-vdp-tests]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-components/src/vdp/tests.rs
[j-web]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/src/lib.rs
[j-web-readme]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/README.md
[j-ym2612]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-components/src/ym2612.rs
[j-z80-traits]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/z80-emu/src/traits.rs
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase4]: ../../../roadmap/research.md#phase-4-technology-stack
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[studies]: ../../../roadmap/research.md#emulator-studies
[survey-table]: ../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#the-emulators-compared
