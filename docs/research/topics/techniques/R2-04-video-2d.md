---
title: "Video: tile and sprite hardware, and software rendering"
roadmap_item: R2-04
status: approved
date: 2026-12-02
---

# Video: tile and sprite hardware, and software rendering

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the hardware asks: the grain of a write](#what-the-hardware-asks-the-grain-of-a-write)
  - [Sprite evaluation and per-line limits](#sprite-evaluation-and-per-line-limits)
  - [Renderer designs in the studies](#renderer-designs-in-the-studies)
  - [Enhancements and the hardware path](#enhancements-and-the-hardware-path)
  - [From frame to screen](#from-frame-to-screen)
  - [Speed of software rendering in Rust](#speed-of-software-rendering-in-rust)
  - [Tests for 2D video](#tests-for-2d-video)
- [Options and trade-offs](#options-and-trade-offs)
  - [Dot renderer](#dot-renderer)
  - [Scanline renderer with mid-line fallback](#scanline-renderer-with-mid-line-fallback)
  - [A pair of renderers per chip](#a-pair-of-renderers-per-chip)
  - [A dot renderer with batched fast paths](#a-dot-renderer-with-batched-fast-paths)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should render tile and sprite hardware in software,
and where the boundary between core and frontend sits for video.

Published games and mappers act inside a line, and software reads the sprite flags,
so a renderer that draws whole lines needs per-game exceptions; of the four designs the studied emulators use,
the note recommends the dot model run in exact batches, as Mesen does for the SNES and SameBoy for the Game Boy,
with every fast path held to the dot model's frame by a test.

For Rustalgia, enhancements draw on a separate path that never changes what the game can read,
and the core hands the frontend console-native values with per-frame metadata, leaving colour, filters, scaling,
and shaders to the frontend through wgpu and a slang runtime.
TetaNES's whole NES core, dot renderer included, uses about a fifth of a 60 Hz frame on a Raspberry Pi 5,
while none of the five Rust emulators read publishes a SIMD gain or a WebAssembly frame time.
The owner decides.

## Scope

- Question: how should Rustalgia render tile and sprite hardware in software,
  and where does the core end and the frontend begin for video?
- Covered: the 2D video chips of the 8-bit and 16-bit consoles and handhelds,
  the Game Boy Advance and the DS 2D engines, the Neo Geo, and the home computers,
  as far as they show what grain a renderer needs; renderer designs, enhancements, the path from frame to screen,
  and the speed of software rendering in Rust.
  Left to other items: 3D hardware and GPU rendering ([`R2-05`][ph2]), frame pacing ([`R2-07`][ph2]),
  the core contract as a whole ([`R2-10`][ph2]), and graphics libraries per host ([`R4-05`][n405]).
- Sources, read on 2026-12-02: the approved notes by link, not repeated
  (the primers [`R1-01`][r1-01-video] and [`R1-02`][r1-02-video],
  the emulator studies [`R1-30`][s30-video] to [`R1-67`][s67], and the syntheses [`R1-90`][r1-90-tech],
  [`R1-91`][r1-91-grain], and [`R1-92`][r1-92-class]; a claim that rests on a note alone is marked secondary).
  Outside sources were checked against the [register][register] first: open-tier code at the commits in Sources,
  one file at a time; open wiki, reference, and test pages; Rust documentation;
  the walled jsgroth.dev blog as prose. librashader, wgpu, wasm-bindgen-rayon, doc.rust-lang.org,
  and libretro's common-shaders were not yet in the register; each was read as prose only
  (README, metadata, documentation pages) and a register line is proposed in this change.
  Nothing was copied, ported, built, or run; descriptions stay at the level of parts; no reader session was needed.
- How claims were checked: four evidence gatherers read the sources and wrote reports;
  the writer worked from those reports alone; three independent verifiers who saw only the note checked it;
  and a fix pass fetched each disputed source again and applied their corrections (research log).
- Not examined, because [ADR 0006][adr6] or the register closes them
  (code spans, not links, because a reader bound by ADR 0006 must not open them; a folder stands for its files):
  dust `core/src/cpu/hle_bios`, `core/src/ds_slot/rom/key1.rs`, `core/src/spi/firmware/default.rs`, `game_db.json`;
  TetaNES `docs`, `tetanes/shaders/crt-easymode`, and its game database;
  jgenesis `frontend/jgenesis-renderer/src/glsl/mmpx_enhanced` and its cheat modules;
  MesenCE `Core/NES/BisqwitNtscFilter`; mGBA `src/gba/hle-bios` and `src/gba/bios`;
  rustboyadvance-ng `core/benches/roms` with its README,
  which a gatherer reported names a download of a replacement BIOS
  (research log; nothing of it is recorded, and a closure is proposed);
  the widescreen ROM patches that the bsnes-hd README links
  (not followed; a closure is proposed);
  and the other closed paths that the register lists for these ten repositories, none of which a video claim needs.
  Not opened, though not closed: TetaNES `tetanes-core/src/video/ntsc_palette.rs` and `tetanes-core/build.rs`,
  and GBATEK's DS file, which holds DSi chapters whose web pages the register closes.
  Skipped inside open files under the hazard rule, because they hold dust's built-in firmware stand-in
  (closed per [`R1-67`][s67-dust]):
  dust `frontend/web/crate/src/lib.rs` L222-L228, a file fetched whole but only searched for renderer terms,
  and `frontend/desktop/src/emu.rs` L423-L433, a file only searched.

## Findings

### What the hardware asks: the grain of a write

The primers describe each chip; this section records only what decides a renderer's grain.

- **NES.**
  The scroll position lives in one internal address that the video chip reloads at fixed dots,
  so the effect of a split depends on the dot a write lands on,
  and a mid-line write shows one to two tiles late because of the background shift registers
  ([NESdev, "PPU scrolling"][nesdev-scroll], "Split X/Y scroll").
  The hub's [list of tricky games][nesdev-tricky] names mid-line pattern-bank switches
  (*Marble Madness*, *Mother*),
  a mapper that watches fetches (*Punch-Out!!* glitches unless the 34th tile is fetched),
  MMC3 scanline counters whose timing matters (*Crystalis*, *StarTropics*), and mid-frame palette changes.
  It warns that "Emulators which draw the sprites all at
  once using graphics data from the end of the frame will have glitches in the main character's sprite."
  (*Wizards and Warriors 3*).
- **SNES.**
  The [SNESdev tricky list][sd-tricky] gives video causes with games: VRAM writes during rendering (*Hook*),
  Mode 7 offsets not latched at the line start
  (*NHL '94*), OAM writes during rendering (*Uniracers*), and OAM fetch timing (*Mega lo Mania*).
  Register `SETINI` turns on 512-pixel output, which outside Mode 5 is mostly used to blend the main and sub screens,
  and interlace offsets alternate fields by half a line ([SNESdev, uncommon modes][sd-uncommon]).
  That page lists 32 games for hi-res or interlace and 16 for vertical offset-per-tile
  (counted from its tables), a ready regression list (inference).
- **Game Boy.**
  Drawing lasts 172 to 289 dots, lengthened by scroll, the window, and each object, and "Unlike most game consoles,
  the Game Boy does not always output pixels steadily" ([Pan Docs, "Rendering"][pd-render], L38-L72).
  Horizontal blank is therefore 87 to 204 dots (calculated from the same table).
  Only effects inside the drawing period need the dot model (inference).
- **Game Boy Advance.**
  A dot is 4 processor cycles, a line 308 dots, a frame 228 lines or 280,896 cycles
  ([GBATEK][gbatek], L2263-L2280; the product checks).
  Affine reference points are copied each vertical blank and stepped each line,
  so a write takes effect from the current line
  ([GBATEK][gbatek], L1213-L1224):
  per-line effects need the line grain,
  not the dot (inference). mGBA's author found a background enabled mid-frame takes three lines to appear
  ([`R1-11`][r1-11-tests]; secondary).
- **Genesis.**
  Sprite attributes are cached each vertical blank, which prevents reusing a sprite by moving it during display,
  and sprite tiles are fetched in the previous line's blanking; horizontal scroll can change per line
  ([MegaDrive Wiki, "VDP"][mdwiki], "Sprites", "Horizontal Scrolling").
  Named games need FIFO timing finer than a line
  ([`R1-22`][r1-22-hard]; secondary),
  and colour RAM has one access slot every 32 pixels during active display, a write outside it showing as "CRAM dots"
  ([MegaDrive Wiki][mdwiki], "Palettes").
- **Others.**
  The Neo Geo has no frame buffer, only line buffers that flip between drawing and output
  ([NeoGeo wiki, "Line buffers"][ng-lb]);
  Saturn VDP2 draws its planes in step with the beam
  ([Copetti, Saturn][cop-sat], "VDP2"; lead);
  the Atari 2600's video chip holds one line of state, so processor timing is display timing
  ([`R1-01`][r1-01-video]; secondary, resting on Wikipedia there).
  On the C64, each bad line stops the processor for 40 to 43 cycles,
  and open borders and per-line colour tricks rest on cycle-exact chip behaviour
  ([Bauer][bauer], sections 3.5 and 3.14); 43 of 63 cycles is 68 % of a PAL line (calculated).

Across the systems the grain falls into three bands (inference, each row resting on the items above):

| Grain needed | Effects |
|---|---|
| Frame | None: even sprite tiles change during the frame (*Wizards and Warriors 3*) |
| Line | Splits between lines, per-line scroll tables, per-line palette or Mode 7 changes, GBA affine points |
| Dot or access slot | Writes during drawing, mappers that watch fetches, Genesis FIFO and colour RAM, C64 bad lines |

Near put the trade in 2011: "When it comes to video,
99 percent of games do not try modifying the display registers while the screen is drawing.
This allows entire scanlines to be drawn at once"
([Ars Technica 2011][ars-2011]); the share is his estimate, not a count.

### Sprite evaluation and per-line limits

Every chip here limits sprites per line, and most expose the overflow to software.

| System | Per-line limit | Source |
|---|---|---|
| NES | 8 sprites; overflow flag with a hardware search fault | [`R1-01`][r1-01-video]; [MesenCE][mn-nes], L1115-L1235 |
| SNES | 32 sprites, 34 eight-pixel slivers; two flags | [SNESdev][sd-sprites]; [bsnes][bs-obj], L162-L163 (observed) |
| Game Boy | 10 objects | [dmg-acid2][acid2] |
| Game Boy Advance | 1,210 cycles of object time, or 954 with free H-blank | [GBATEK][gbatek], L1865-L1900 |
| Genesis | 16 sprites in 32-cell mode, 20 in 40-cell mode | [MegaDrive Wiki][mdwiki], "Limitations" |
| PC Engine | 16 sprites | [Copetti, PC Engine][cop-pce]; lead |
| Neo Geo | 96 strips of 16 pixels | [NeoGeo wiki, "Sprites"][ng-spr] |

- The SNES takes the 32 sprites lowest index first and evaluates the slivers in reverse,
  so low-index sprites drop first; 34 slivers are 272 pixels, 16 more than the line (calculated)
  ([SNESdev, "Sprites"][sd-sprites]).
- The GBA budget costs a normal object one cycle per pixel of width and an affine one 10 plus 2 per pixel,
  so a line holds 18 normal 64-wide objects, 8 affine ones, or 4 double-size affine ones
  (calculated from [GBATEK][gbatek]).
- On the Genesis a sprite at X = 0 masks lower sprites on its lines,
  and jgenesis makes the quirk depend on whether the previous line overflowed
  ([jgenesis `sprites.rs`][jg-spr], L269-L271; observed).
- The 96 Neo Geo strips are 1,536 pixels, four times the 384-pixel buffer (calculated from [the wiki][ng-spr]).

The limit is game-visible state, not only a picture:
a renderer that lifts it has to keep the flags as the hardware sets them (inference; see "Enhancements" below).

### Renderer designs in the studies

The studies use four grains; the table is built for this note from the studies cited (secondary where only a note).

| Grain | A mid-line write | Studied examples |
|---|---|---|
| Dot or pixel FIFO | lands at its dot | accurate SNES of bsnes and ares, SameBoy, TetaNES |
| Catch-up segments | splits the line, drawn up to "now" on each access | Mesen SNES, GBA, PC Engine |
| Line with targeted redraw | listed kinds of write redraw from their pixel | jgenesis Genesis and SNES |
| Whole line at one point | cannot show | bsnes and ares fast SNES, mGBA, dust 2D, rustboyadvance-ng |

- **bsnes** ships a line renderer by default beside a dot one.
  The line renderer snapshots registers and palette at one point per line and draws the frame's lines at its end,
  in parallel when eight or more are queued;
  per-game rules force the dot renderer for five titles and move the snapshot for four
  ([`R1-50`][s50-video]; secondary).
  Its header states its limits: no mid-line effects and inexact vertical mosaic
  ([`ppu-fast/ppu.hpp`][bs-fhpp], L1-L6; observed).
  Near's claim of cycle accuracy leaves the dot renderer one to four pixels off hardware in places,
  because the chips' internal order is guessed ([`R1-50`][s50-tests]; secondary).
- **ares** pairs renderers too, but only the SNES pair is live:
  its PC Engine line renderer is called too buggy and its Mega Drive fast renderer is dormant
  ([`R1-60`][s60-video]; secondary).
  Its fast SNES renderer draws each visible line once at a fixed cycle and skips drawing in run-ahead frames
  ([`ppu.cpp`][ar-ppu], L57-L75; observed).
- **Mesen** picks the grain per core: by the dot for the NES, Game Boy, and Master System
  ([`R1-61`][s61-video]; secondary).
  On the Game Boy a palette write during drawing redraws the last pixel with the model's mix of old and new value
  ([`GbPpu.cpp`][mn-gb], L1084-L1091; observed).
  On the SNES every register read or write during display first brings drawing up to the current position:
  sprite evaluation, tile fetch, and pixel output advance separately by horizontal range,
  the pixels from the last one drawn to the current dot less a fixed offset
  ([`SnesPpu.cpp`][mn-snes], L931-L978, L1814-L1818, L1985-L1989; observed).
  A line with no access is drawn in one pass (inference).
  When it skips drawing for speed, sprite evaluation still runs, so status flags stay right
  (same, L502-L513, L935-L953; observed, the consequence inference).
- **jgenesis** draws an SNES line at a fixed early point and redraws from the written pixel
  for writes to the display-control and scroll registers, each constant justified in a comment by a named game
  ([`ppu.rs`][jg-ppu], L370-L384, L479-L498; observed).
  Other mid-line writes are not shown (inference).
- **SameBoy** steps a per-dot state machine and takes a whole-line fast path only where no DMA, window trigger,
  or SNES host is involved; its changelog claims "improving performance by up to 34% with no accuracy losses"
  ([`R1-30`][s30-video]; secondary).
  R1-30 found no test that compares the two paths in the files it read
  ([`R1-30`][s30-poor]; secondary, that note's inference).
- **mGBA** draws a line at its horizontal blank and splits it into at most five window segments
  ([`R1-32`][s32-video]; secondary).
  It keeps last frame's registers per line and redraws a line only when a register value, video memory, palette,
  or object memory changed ([`video-software.c`][mg-soft], L397-L443, L565-L600; observed).
  Its author says it has little sub-line precision ([`R1-32`][s32-poor]; secondary).
- **TetaNES** renders by the dot into palette indices;
  a per-dot mask rebuilt each line says which sprites cover each dot, so the pixel path visits only those
  ([`ppu.rs`][te-ppu], L266-L279, L355-L380; observed).
- **dust** copies register state and changed VRAM at each line start into a block that a render thread reads,
  so writes stay exact to the line ([`R1-67`][s67-dust]; secondary) and no change inside a line is modelled (inference).
- **MartyPC** clocks its CGA card by the character, 8 or 16 pixels at a time,
  and drops to single pixels only after a processor access has caught the card up inside a character,
  until it is back in phase ([`cga/mod.rs`][mp-cga], L869-L880; observed from comments).
  It times both grains with a benchmark file but publishes no results (searched the listing for result files).

The line renderers of bsnes, ares, and jgenesis carry named exceptions: bsnes's per-game list,
ares's eight titles moved to another sample point, and jgenesis's game-justified constants
([`R1-50`][s50-games]; [`R1-60`][s60-video]; secondary).
Snes9x 1.27 added a "translucency hack" for pseudo hi-res, whose survival R1-51 does not state
([`R1-51`][s51-video]; secondary).
[`R1-91`][r1-91-grain] records the same pattern across the studies it names: the early timing grain sets the ceiling.

### Enhancements and the hardware path

bsnes's accurate renderer and ares's fast one keep the hardware bounds of 32 sprites and 34 tiles with no option
([`ppu/object.cpp`][bs-obj], L17-L50, L94-L163; [`ppu-performance/object.cpp`][ar-obj], L19-L43; observed).
Three projects lift the limit, in different ways:

- **bsnes** raises both per-line bounds from 32 and 34 to 128 in its fast renderer only, default off
  ([`ppu-fast/ppu.cpp`][bs-fcpp], L197-L198; [`configuration.hpp`][bs-cfg], L37-L48; observed).
  The overflow flags are then tested against the raised bounds
  ([`ppu-fast/object.cpp`][bs-fobj], L86-L96; observed), so the option changes state a game can read (inference).
- **Mesen NES** runs evaluation, the overflow flag and its fault,
  and the timed fetches of the first eight sprites unchanged; extra sprites are loaded separately,
  read through a path without side effects so that mappers watching the bus see only the hardware's fetches,
  and drawn only where the first eight left a transparent pixel
  ([`NesPpu.cpp`][mn-nes], L749-L756, L787-L824, L889-L900; observed).
  On the SNES it restores the time-over flag after fetching extras
  ([`SnesPpu.cpp`][mn-snes], L697-L699, L814-L848; observed).
  The option exists for six systems, all default off ([`SettingTypes.h`][mn-set]; observed).
- **jgenesis** sets the Genesis overflow flag in every case and skips only the cut-off when limits are removed
  ([`sprites.rs`][jg-spr], L170-L177; observed).

The designs that keep game-visible state exact separate what the hardware evaluated from what is drawn;
bsnes's does not (inference).

bsnes's HD Mode 7 renders Mode 7 lines at up to the chosen scale and, for perspective correction,
interpolates matrix parameters across runs of Mode 7 lines, disabling it on a run where a parameter changes direction
([`mode7hd.cpp`][bs-m7], L1-L120, L248-L253; observed).
That needs the parameters of later lines,
which exist only because the fast renderer snapshots every line before drawing (inference).
The bsnes-hd fork adds widescreen with per-layer and per-line-range controls and a per-game override file,
and says objects in the extra columns need ROM patches ([bsnes-hd README][hd-readme], L27-L33, L106-L153, L190-L238).
The patches it links were not followed, and a closure is proposed for them (research log).
Elsewhere "widescreen" means stretching, in Mesen and jgenesis
(observed in [`SettingTypes.h`][mn-set] and [jgenesis's Genesis config][jg-gcfg]).

### From frame to screen

- **Native values or RGB.**
  Mesen, ares, and TetaNES keep console-native values to the last stage and convert in a decoder or filter;
  SameBoy's core emits RGB ([`R1-61`][s61-video]; [`R1-60`][s60-video]; [`R1-67`][s67-teta]; [`R1-30`][s30-video];
  secondary), as do most jgenesis cores
  ([`R1-62`][s62-video]; secondary, that note's inference),
  while jgenesis's NES core hands raw 9-bit values to its composite filter (below; inference).
  TetaNES's library, the core crate's public face, offers both the undecoded frame and a filtered RGBA frame,
  filtering on demand ([TetaNES core README][te-core], L106-L108, L147-L149).
- **What the NES colour is.**
  The NES draws a composite waveform and has no RGB inside, so an RGB palette is one decoding of that signal,
  and decodings vary by television ([NESdev, "NTSC video"][nesdev-ntsc], "Composite decoding").
- **Frame formats.** libretro passes a pointer, size, and pitch once a frame, recommends packed frames,
  takes `XRGB8888` or `RGB565`, and lets a null frame mean "repeat"
  ([`libretro.h`][ra-h], L786-L795, L884-L897, L9664-L9684).
  Its newer formats add 10-bit, HDR10, and scRGB, with an SDR fallback required (L7660-L7767),
  and an experimental request divides one packed frame into up to eight views,
  such as the screens of a multi-screen system (L2940-L2989, L3036).
  The core's aspect ratio is advisory:
  "A frontend may ignore this setting." (L8451-L8498). jgenesis passes a slice of colours, a frame size, a target rate,
  and per-frame options, and draws in the largest area that keeps the given pixel aspect
  ([`frontend.rs`][jg-fe], L186-L208).
- **Pixel aspect.**
  The NES, SNES, Master System, and Genesis in 256-pixel mode share one NTSC pixel rate, whose aspect is 8:7
  ([NESdev, "Overscan"][nesdev-over]).
- **Composite filters.**
  The NES signal repeats its phase every three lines and normally alternates over two frames,
  three when the skipped dot is suppressed
  ([NESdev, "NTSC video"][nesdev-ntsc], "Color Artifacts").
  jgenesis runs one GPU composite filter for the NES, SNES, Master System, and Genesis at two sample rates,
  fed a frame phase, a per-line phase, and raw 9-bit NES colour values by the core
  ([`frontend.rs`][jg-fe], L114-L146; [`ntsc.rs`][jg-ntsc], L53-L150; after reading the implementation).
  TetaNES filters on the CPU in its library, with a table baked at build time and a test that ties it to its generator
  ([`video.rs`][te-video], L304-L315, L350-L410; comments read).
  The README puts the NTSC filter at a roughly constant 5 %; on a Raspberry Pi 5 it adds 5.4 %
  ([TetaNES benchmarks][te-bench], L56, L217-L226; the Pi figure calculated).
- **Legal risk: filter lineage.**
  TetaNES's comment calls its NTSC filter a Rust translation of Bisqwit's code
  ([`video.rs`][te-video], L251-L255),
  and the register closes Mesen's filter of that name as third-party code with an unstated licence
  (that the two share code is inference from the names; neither Bisqwit's site nor Mesen's path was opened);
  RetroArch's bundled `snes_ntsc` header carries no licence notice in its first lines
  ([`snes_ntsc.h`][ra-sn], L1-L22; observed);
  libretro's [common-shaders][cg-shaders] has no detected licence
  (observed in the repository metadata),
  and its slang-shaders carry licences per shader (the [register][register] line for it).
  Filters travel between projects as small files (inference).
- **Shaders.** libretro's slang format targets Vulkan, GL, GLES, HLSL, and Metal and does not use sRGB by default,
  so shaders linearise themselves ([slang specification][slang], L3-L17, L860-L868).
  Its claim of an "MIT Licensed reference implementation" (L1120) is not borne out by the GPL-3.0-or-later header of
  RetroArch's Vulkan filter chain ([`shader_vulkan.c`][ra-vk], L1-L14). librashader runs slang presets in Rust over
  wgpu, Vulkan, OpenGL 3.3 and later, Direct3D, and Metal, and, since 0.11.0, a restricted subset runs in browsers
  through WebGPU with presets precompiled to WGSL; its licence is MPL-2.0 with this term: "At your discretion, you may
  instead choose to distribute `librashader` under the terms of GPLv3 rather than MPL-2.0."
  ([librashader README][libra], "License").
- **Host graphics.**
  Four of six studied Rust emulators draw through wgpu
  ([`R1-67`][s67]; secondary),
  which runs natively on Vulkan, Metal, Direct3D 12, and OpenGL and in browsers on WebGPU and WebGL2
  ([wgpu README][wgpu]).
  jgenesis dropped its OpenGL back end and prefers Direct3D 12 on Windows because of wrong colours with Vulkan on AMD,
  and its 6x xBRZ once exceeded wgpu's default maximum texture size
  ([jgenesis changelog][jg-log], L169, L232-L233, L267-L268).

Where each stage sits in the studies
(built for this note from the items above, the notes cited, and [`R1-33`][s33-video] for SkyEmu, secondary; inference).
TetaNES's facade is part of its core library, so it counts as the core:

| Stage | In the core | In a shared layer or frontend |
|---|---|---|
| Native colour to RGB | SameBoy, most jgenesis cores, rustboyadvance-ng, TetaNES facade | Mesen decoder, ares screen |
| LCD colour correction | SameBoy, Gambatte core | jgenesis shader, SkyEmu shader |
| Composite | TetaNES facade, on the CPU | jgenesis GPU, with phase from the core; Mesen decoder; RetroArch |
| Aspect, crop, scale, shaders | none studied | every frontend studied |

Correction outside the emulated state keeps recordings valid ([`R1-31`][s31-video]; that note's inference).

### Speed of software rendering in Rust

- **Measured.**
  TetaNES's whole core (processor, video with its dot renderer, and audio), with no output stage,
  on a quiet 16-core x86-64 desktop: 1.814 ms a frame, geometric mean over seven ROMs
  (six games and a sprite stress test), against 1.829 ms for MesenCE.
  On a Raspberry Pi 5, 3.275 ms core only and 3.451 ms with the NTSC filter;
  "Every mode clears the 16.6 ms budget by at least 3x" ([TetaNES benchmarks][te-bench], L185-L232).
  That is about 21 % of a 60 Hz frame (calculated).
  The README warns that these are one machine's sample and that runs above about 2 % variation are discarded
  (L83-L107, L187-L189).
- **What moved the figures.**
  The working set filling one 64-byte cache line mattered more than counted operations;
  the dot loop is branch-bound on the Pi but not on x86; full LTO bought nothing;
  an x86-64-v3 target gained about 1 % and is not shipped
  because "this workload is byte-at-a-time state machine code with nothing to vectorise" (same, L151-L183, L228-L231).
  Comparing defaults misleads, since MesenCE filters on another thread (L206-L209).
- **Vector code.** dust's 2D pixel crate has a scalar and an AVX2 version of each background and effects routine,
  chosen once when the renderer is made by run-time detection
  ([`render.rs`][du-render], L15-L26; [`sync.rs`][du-sync], L27-L61; observed).
  A comment says the code may move to portable SIMD once masked loads and stores are supported
  ([`bgs/avx2.rs`][du-avx], L1; observed).
  ARM and browsers get the scalar path (inference).
  A line is composed in 64-bit words that hold the top two layers,
  so colour effects run as a later pass over one 2 KiB line
  ([`soft-2d/base/src/lib.rs`][du-lib2d], L20-L64; size calculated).
  jgenesis has no SIMD or threads in its Genesis, SNES, and GBA renderers
  ([`vdp/render.rs`][jg-vdpr], [SNES `ppu.rs`][jg-ppu], [GBA `ppu.rs`][jg-gbappu],
  each searched by this note for "simd", "arch::", "target_feature", "rayon", and "thread": no hits).
- **Toolchain.**
  Portable SIMD is still nightly-only
  ([`std::simd`][std-simd], at Rust 1.100.1);
  vendor intrinsics are stable through [`std::arch`][std-arch], with run-time detection per function;
  NEON intrinsics are stable on AArch64, and the one checked is stable since 1.59.0 ([NEON page][neon]).
  WebAssembly "does not currently have dynamic detection at runtime as to whether SIMD is supported",
  so a SIMD build is a separate module
  ([`core::arch::wasm32`][wasm32], "SIMD"),
  and SIMD is not in the default feature set of `wasm32-unknown-unknown` ([rustc book][rustc-wasm]).
  Stable crates fill part of the gap: [multiversion][multiv] picks a compiled version at run time,
  and [wide][wide] gives fixed-width vector types with a scalar fallback.
  The jgenesis author reports that the compiler would not vectorise a float sum, while an integer one vectorised
  ([jsgroth.dev][jsg-blog]; lead); pixel work is integer work (inference).
- **Threads.** dust's browser build runs its 3D rasteriser in a worker over shared memory while the main thread spins
  ([`renderer_3d.rs`][du-web3d], L43-L48, L98-L104, L139-L170; observed).
  jgenesis needs nightly Rust for its WebAssembly build
  ([jgenesis web README][jg-web]),
  and so does dust, whose build enables atomics and shared memory
  ([dust `.cargo/config.toml`][du-cfg], L1-L5; observed)
  on a nightly toolchain ([`R1-67`][s67-dust]; secondary), since threads in WebAssembly are nightly-only,
  as the [wasm-bindgen-rayon README][wbr] says,
  adding that they need cross-origin isolation. bsnes's idle render workers are reported to spin on every core
  ([`R1-50`][s50-poor]; secondary),
  and [`R1-90`][r1-90] warns that a free-running render thread can leak host timing into the game.
- **No figure found** for a SIMD gain in a Rust emulator or a Rust emulator's WebAssembly frame time
  (the gatherers searched the READMEs, changelogs, and benchmark files of the five Rust emulators read; research log).

### Tests for 2D video

- [Mealybug Tearoom][mealy]: "Currently the tests focus on changes made to the PPU registers during STAT mode 3.";
  expected images differ by model and come from the author's emulator,
  with an image-diff procedure and fixed colour conversions.
  SameBoy fails nine of them ([`R1-10`][r1-10-tests]; secondary).
- [dmg-acid2][acid2] states the opposite case:
  "A simple line based renderer is sufficient to generate the correct output.",
  with console photographs beside its reference image.
- [AccuracyCoin][acoin] has six video pages, among them sprite-0 edges, sprite resizing at the start of H-blank,
  and misaligned OAM behaviour (README, L591-L860; observed), and was designed for one console revision (L4).
- The [undisbeliever SNES tests][undis] include object drop-out, mid-line VRAM, and display-enable tests
  (listing observed), which [`R1-15`][r1-15-tests] records as compared on a console (secondary).
  Genesis VDPFIFOTesting is passed 122 of 122 by jgenesis
  ([`R1-62`][s62-tests]; secondary);
  [vAmigaTS][vamiga] holds reference images from real Amigas but needs a Kickstart image,
  firmware Rustalgia does not obtain.

## Options and trade-offs

### Dot renderer

- **What:** each chip is stepped dot by dot, or access slot by access slot, reading registers live, as in SameBoy,
  Mesen's NES, and TetaNES.
- **Costs:** the most work per frame, every dot; SNES-class chips cost more than the NES
  (2 to 3 GHz for accurate SNES emulation in 2011, by [Ars Technica][ars-2011]).
  No line-level parallelism, and frame-wide enhancements have no snapshot to work on.
- **Gains:** every effect in the table of grains without per-game rules; measured headroom in Rust for the NES,
  where the whole core runs three times inside the frame budget on a Pi 5.
- **Used by:** bsnes and ares accurate SNES, SameBoy, Mesen NES and Game Boy, TetaNES, jgenesis NES and Game Boy.

### Scanline renderer with mid-line fallback

- **What:** draw a whole line at one point from a snapshot,
  and handle mid-line writes by a per-game rule or by a redraw for listed kinds of write.
- **Costs:** mid-line effects outside the list are lost; the list grows by title, keyed on names or constants
  (bsnes, ares, jgenesis),
  and fallbacks such as the Snes9x pseudo hi-res hack approximate the hardware ([`R1-51`][s51-video]; secondary).
- **Gains:** cheapest per frame; lines are independent, so they parallelise and allow frame-wide work.
- **Used by:** bsnes and ares fast SNES, mGBA, Snes9x, dust 2D, rustboyadvance-ng, jgenesis Genesis and SNES.

### A pair of renderers per chip

- **What:** ship both, an accurate one and a fast one, and let the user or a per-game rule choose.
- **Costs:** two implementations of one picture that drift apart with no comparison test
  (SameBoy, mGBA, bsnes);
  state formats that refuse to load across renderers (bsnes);
  ares let its second Mega Drive renderer go dormant and calls its PC Engine one too buggy to use.
- **Gains:** a fast default and an accurate fallback; enhancements such as HD Mode 7 live in the fast one.
- **Used by:** bsnes, ares (SNES), mGBA (software and GL).

### A dot renderer with batched fast paths

- **What:** the dot model is the only model; it runs in batches:
  catch-up from the last drawn pixel to the current dot on each register access
  (Mesen SNES),
  a whole-line path only when nothing can observe the difference (SameBoy), and skipping of uncovered dots (TetaNES);
  mGBA's skipping of unchanged lines is the same idea in a line renderer.
- **Costs:** the observability rule per chip has to be right, or a fast path changes the frame;
  both paths need a test that renders both ways; catch-up needs every video register access routed through it.
- **Gains:** one model to maintain; SameBoy's claim of up to 34 % with no accuracy loss
  ([`R1-30`][s30-video]; secondary); Mesen draws a line with no access in one pass (inference).
  No figure compares either with a line renderer.
- **Used by:** Mesen (SNES, GBA, PC Engine), SameBoy, MartyPC (CGA); TetaNES in part.

### Recommendation

The evidence favours a dot renderer with batched fast paths for every 2D chip, with the dot, access slot,
or hardware latch at which software sees the chip's state as the reference
and every fast path checked against it by a test,
because line renderers accumulate per-game exceptions and paired renderers drift apart with no comparison.
Enhancements keep evaluation and status flags on the hardware path and draw on a separate path
that reads without side effects, as Mesen's NES core does.
For the boundary, the core emits console-native values with per-frame metadata, and everything after the emulated state
(colour, filters, scaling, shaders, aspect) sits in the frontend; the owner decides.

## Implications for Rustalgia

- **The video contract of the core** ([`R2-10`][ph2]):
  a frame of native values at native resolution with per-frame metadata
  (pixel aspect, the width of each line, field parity, signal phase, and the layout of multiple screens),
  and no graphics library in the core.
  The conversion to RGB is a function the core supplies and a shared layer applies,
  so palette choice and composite need no re-run.
  This follows from the recommendation, [libretro's][ra-h] advisory aspect,
  and the per-frame phase [jgenesis's composite filter][jg-fe] needs; it feeds the ADR on the core boundary.
- **Pacing and threads** ([`R2-07`][ph2]): one frame per emulated frame, a "repeat" signal,
  and drawing on the emulation thread until a measurement says otherwise;
  any render thread sits behind a line-exact hand-over without spinning,
  because dust and bsnes burn cores and [`R1-90`][r1-90] warns that free threads leak host timing.
  A filter on another thread changes measured speed, as the [MesenCE comparison][te-bench] shows;
  its effect on latency is not measured.
- **3D shares the rule** ([`R2-05`][ph2]):
  the same reference-plus-checked-fast-path rule applies to a software 3D reference and GPU paths.
  The DS's engine A adds a 3D layer drawn line by line, and dust's 3D receivers yield scanlines
  ([`R1-02`][r1-02-video]; [`R1-67`][s67-dust]; secondary),
  so the 2D renderer has to accept a 3D line as an input (inference).
  A frame-wide enhancement such as HD Mode 7 takes its per-line inputs from the dot model's latched state
  (inference: no studied emulator does both).
- **Graphics libraries** ([`R4-05`][n405]): [wgpu][wgpu] covers the native hosts and browsers on WebGPU and WebGL2,
  and [librashader][libra] runs a restricted subset in browsers through WebGPU with presets precompiled;
  slang presets that target GLES2 have few render-target formats
  ([slang specification][slang], L500-L511),
  and [jgenesis's changelog][jg-log] records a maximum texture size and AMD Vulkan colour on Windows.
  No third-party preset or filter of unknown licence ships,
  and any NTSC filter is written from the signal description in open references.
- **Tests and states** ([`R2-08`][ph2], [`R2-15`][ph2], [`R4-10`][n410]):
  enhancement switches go in state and movie headers; per-game rules are data that may only raise accuracy,
  as [`R1-50`][s50-games] recommends.
  The image-diff method of [Mealybug Tearoom][mealy] and [dmg-acid2][acid2]
  and a fast-path comparison test become CI fixtures, with test images fetched only from open-tier sources;
  the effects named in the [SNESdev][sd-tricky] and [NESdev][nesdev-tricky] game lists become cases
  for open test programs, and the lists a checklist; no game is a fixture.
- **Speed work** ([`R4-09`][n409], [`R4-13`][n413]): start scalar,
  measure with a frame harness like TetaNES's on x86 and an ARM board before adding SIMD,
  and prefer stable portable wrappers dispatched once over per-ISA unsafe intrinsics
  (most are safe to call since Rust 1.87: [`R4-13`][p413-needs]);
  a WebAssembly build comes in two variants, with and without SIMD and threads.

## Open questions

- How fast is a dot-grain SNES or Genesis renderer in Rust on a phone and in a browser?
  No figure was found in the five Rust emulators read
  (see "Speed of software rendering in Rust");
  a benchmark under [`R4-09`][n409] and the spikes of [phase 5][ph5] would measure it.
- What does SIMD gain for 2D composition on ARM and in WebAssembly?
  No figure was found in the five Rust emulators read; the same benchmark would answer it.
- StarTropics' sprite corruption when rendering is turned off
  and sprites re-enabled mid-frame "might not be possible to emulate correctly with current knowledge"
  ([NESdev, "Tricky-to-emulate games"][nesdev-tricky], "StarTropics");
  only measurement on a console would settle it, work not yet on the roadmap.

## Sources

All were read on 2026-12-02.
Repository files are fixed by the commit in each link; wiki pages by the revision named.
Closed paths named in Scope are not sources and are not listed.

Emulator code, open tier:

- bsnes at `d217a2c`: [`configuration.hpp`][bs-cfg], [`ppu-fast/ppu.hpp`][bs-fhpp], [`ppu-fast/ppu.cpp`][bs-fcpp],
  [`ppu-fast/object.cpp`][bs-fobj], [`ppu-fast/mode7hd.cpp`][bs-m7], [`ppu/object.cpp`][bs-obj]; bsnes-hd at `fc26b25`:
  [README][hd-readme] (beta 10.6).
- ares at `1875ec6`: [`sfc/ppu-performance/ppu.cpp`][ar-ppu], [`object.cpp`][ar-obj].
- MesenCE at `7756516`: [`NesPpu.cpp`][mn-nes], [`SnesPpu.cpp`][mn-snes], [`GbPpu.cpp`][mn-gb],
  [`SettingTypes.h`][mn-set].
- jgenesis at `4f20192`: [SNES `ppu.rs`][jg-ppu], [GBA `ppu.rs`][jg-gbappu], [Genesis `vdp/render.rs`][jg-vdpr],
  [Genesis `sprites.rs`][jg-spr], [Genesis config][jg-gcfg], [`frontend.rs`][jg-fe], [`ntsc.rs`][jg-ntsc],
  [changelog][jg-log], [web README][jg-web].
- TetaNES at `f90064a`: [`ppu.rs`][te-ppu], [`video.rs`][te-video], [core README][te-core],
  [benchmark README][te-bench].
- mGBA at `c4fe856`: [`video-software.c`][mg-soft].
- MartyPC at `05c0d08`: [`devices/cga/mod.rs`][mp-cga].
- dust at `76d79f2`: [`render.rs`][du-render], [`bgs/avx2.rs`][du-avx], [`soft-2d/base/src/lib.rs`][du-lib2d],
  [`sync.rs`][du-sync], [web `renderer_3d.rs`][du-web3d], [`.cargo/config.toml`][du-cfg].
- RetroArch at `321fc95`: [`libretro.h`][ra-h], [`snes_ntsc.h`][ra-sn], [`shader_vulkan.c`][ra-vk];
  libretro/docs at `f25e7dd`: [slang specification][slang].

Hardware references and tests, open tier:

- NESdev wiki: ["PPU scrolling"][nesdev-scroll]
  (revision 23139),
  ["Tricky-to-emulate games"][nesdev-tricky] (24630), ["NTSC video"][nesdev-ntsc]
  (24244 of 2026-09-10), ["Overscan"][nesdev-over] (22760 of 2025-06-19).
- SNESdev wiki: ["Sprites"][sd-sprites] (1204), ["Tricky-to-emulate games"][sd-tricky] (1221),
  ["Uncommon graphics mode games"][sd-uncommon] (1512).
- [Pan Docs, "Rendering"][pd-render] at `f7f7b06`; [GBATEK, mGBA's copy][gbatek] at `64b5087`;
  [MegaDrive Wiki, "VDP"][mdwiki] (revision 1156); NeoGeo Development Wiki,
  ["Line buffers"][ng-lb] (5479) and ["Sprites"][ng-spr] (8486); [Bauer, VIC-II article][bauer] (undated text file).
- [Mealybug Tearoom][mealy] at `70e88fb`; [dmg-acid2][acid2] at `8a98ce7`; [AccuracyCoin][acoin] at `20c6d23`;
  [undisbeliever snes-test-roms][undis] at `ac6ef80` (listing); [vAmigaTS][vamiga] at `119af0a`.
- Copetti, ["PC Engine"][cop-pce] (modified 2026-06-10) and ["Sega Saturn"][cop-sat] (modified 2026-11-27); leads.

Libraries, documentation, and press:

- [librashader README][libra] and [wgpu README][wgpu], default branches, no commit fixed
  (research log: the guard blocked commit queries for repositories not yet in the register; lines are proposed);
  libretro [common-shaders][cg-shaders], repository metadata only, walled.
- Rust 1.100.1 documentation: [`std::simd`][std-simd], [`std::arch`][std-arch], [`core::arch::wasm32`][wasm32],
  [NEON intrinsic page][neon]; [rustc book, `wasm32-unknown-unknown`][rustc-wasm];
  docs.rs [multiversion][multiv] 0.9.2 and [wide][wide] 1.7.1; [wasm-bindgen-rayon README][wbr], default branch.
- [Ars Technica, "Accuracy takes power"][ars-2011], 2011-08-09; jsgroth.dev,
  ["Trying to Make a Loop Auto-Vectorize"][jsg-blog], 2026-09-09, walled, prose only.

Repository documents: [ADR 0006][adr6]; the [register][register]; the notes linked in the text.

[acid2]: https://github.com/mattcurrie/dmg-acid2/blob/8a98ce731f96dde032ffb22ec36dc985d78fdb18/README.md
[acoin]: https://github.com/100thCoin/AccuracyCoin/blob/20c6d23db0595ebbb989d91507adab2020148eb8/README.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[ar-obj]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/ppu-performance/object.cpp
[ar-ppu]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/ppu-performance/ppu.cpp
[ars-2011]: https://arstechnica.com/gaming/2011/08/accuracy-takes-power-one-mans-3ghz-quest-to-build-a-perfect-snes-emulator/
[bauer]: https://cebix.net/VIC-Article.txt
[bs-cfg]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/interface/configuration.hpp
[bs-fcpp]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/ppu.cpp
[bs-fhpp]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/ppu.hpp
[bs-fobj]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/object.cpp
[bs-m7]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu-fast/mode7hd.cpp
[bs-obj]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/sfc/ppu/object.cpp
[cg-shaders]: https://github.com/libretro/common-shaders
[cop-pce]: https://www.copetti.org/writings/consoles/pc-engine/
[cop-sat]: https://www.copetti.org/writings/consoles/sega-saturn/
[du-avx]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/render/soft-2d/base/src/render/bgs/avx2.rs
[du-cfg]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/.cargo/config.toml
[du-lib2d]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/render/soft-2d/base/src/lib.rs
[du-render]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/render/soft-2d/base/src/render.rs
[du-sync]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/render/soft-2d/src/sync.rs
[du-web3d]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/frontend/web/crate/src/renderer_3d.rs
[gbatek]: https://github.com/mgba-emu/gbatek/blob/64b5087aa45cd0187b8b239d77e54ee5eb2917d1/gba.md
[hd-readme]: https://github.com/DerKoun/bsnes-hd/blob/fc26b25ea236f0f877f0265d2a2c37dfd93dfde9/README.md
[jg-fe]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/frontend.rs
[jg-gbappu]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/ppu.rs
[jg-gcfg]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/config/genesis-config/src/lib.rs
[jg-log]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/CHANGELOG.md
[jg-ntsc]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-renderer/src/renderer/ntsc.rs
[jg-ppu]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-core/src/ppu.rs
[jg-spr]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-components/src/vdp/sprites.rs
[jg-web]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/README.md
[jg-vdpr]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-components/src/vdp/render.rs
[jsg-blog]: https://jsgroth.dev/blog/posts/trying-to-make-a-loop-auto-vectorize/
[libra]: https://github.com/SnowflakePowered/librashader
[mdwiki]: https://md.railgun.works/index.php?title=VDP&oldid=1156
[mealy]: https://github.com/mattcurrie/mealybug-tearoom-tests/blob/70e88fb90b59d19dfbb9c3ac36c64105202bb1f4/README.md
[mg-soft]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/src/gba/renderers/video-software.c
[mp-cga]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/devices/cga/mod.rs
[mn-gb]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Gameboy/GbPpu.cpp
[mn-nes]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/NES/NesPpu.cpp
[mn-set]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/SettingTypes.h
[mn-snes]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/SNES/SnesPpu.cpp
[multiv]: https://docs.rs/multiversion/latest/multiversion/
[nesdev-ntsc]: https://www.nesdev.org/w/index.php?title=NTSC_video&oldid=24244
[nesdev-over]: https://www.nesdev.org/w/index.php?title=Overscan&oldid=22760
[nesdev-scroll]: https://www.nesdev.org/w/index.php?title=PPU_scrolling&oldid=23139
[nesdev-tricky]: https://www.nesdev.org/w/index.php?title=Tricky-to-emulate_games&oldid=24630
[neon]: https://doc.rust-lang.org/core/arch/aarch64/fn.vaddq_u16.html
[ng-lb]: https://wiki.neogeodev.org/index.php?title=Line_buffers&oldid=5479
[ng-spr]: https://wiki.neogeodev.org/index.php?title=Sprites&oldid=8486
[pd-render]: https://github.com/gbdev/pandocs/blob/f7f7b064f4de36cf9cb1372d1937e8e662a065cb/src/Rendering.md
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r1-01-video]: ../systems/overview/R1-01-primer-8-and-16-bit.md#video
[r1-02-video]: ../systems/overview/R1-02-primer-32-and-64-bit.md#video
[r1-10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r1-11-tests]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[r1-15-tests]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[r1-22-hard]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[r1-90]: ../synthesis/R1-90-functional-area-map.md#what-each-system-class-adds
[r1-90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[r1-91-grain]: ../synthesis/R1-91-development-patterns.md#accuracy-against-speed-the-early-timing-grain-sets-the-ceiling
[r1-92-class]: ../synthesis/R1-92-feature-baseline.md#features-common-in-one-class
[ra-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[ra-sn]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_filters/snes_ntsc/snes_ntsc.h
[ra-vk]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/drivers_shader/shader_vulkan.c
[register]: ../../../../.claude/hooks/source-register.txt
[rustc-wasm]: https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html
[s30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[s30-video]: ../../emulators/nintendo/R1-30-sameboy.md#video
[s31-video]: ../../emulators/nintendo/R1-31-gambatte.md#video-and-audio
[s32-poor]: ../../emulators/nintendo/R1-32-mgba.md#what-works-poorly
[s33-video]: ../../emulators/nintendo/R1-33-skyemu.md#video
[s32-video]: ../../emulators/nintendo/R1-32-mgba.md#video
[s50-games]: ../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules
[s50-poor]: ../../emulators/nintendo/R1-50-bsnes.md#what-works-poorly
[s50-tests]: ../../emulators/nintendo/R1-50-bsnes.md#tests-and-published-results
[s50-video]: ../../emulators/nintendo/R1-50-bsnes.md#video
[s51-video]: ../../emulators/nintendo/R1-51-snes9x.md#how-video-is-produced
[s60-video]: ../../emulators/multi-system/R1-60-ares.md#video
[s61-video]: ../../emulators/multi-system/R1-61-mesen.md#video
[s62-tests]: ../../emulators/multi-system/R1-62-jgenesis.md#tests-and-published-results
[s62-video]: ../../emulators/multi-system/R1-62-jgenesis.md#video
[s67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[s67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[s67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[sd-sprites]: https://snes.nesdev.org/w/index.php?title=Sprites&oldid=1204
[sd-tricky]: https://snes.nesdev.org/w/index.php?title=Tricky-to-emulate_games&oldid=1221
[sd-uncommon]: https://snes.nesdev.org/w/index.php?title=Uncommon_graphics_mode_games&oldid=1512
[slang]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/shader/slang-shaders.md
[std-arch]: https://doc.rust-lang.org/std/arch/index.html
[std-simd]: https://doc.rust-lang.org/std/simd/index.html
[te-bench]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/benches/README.md
[te-core]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/README.md
[te-ppu]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/ppu.rs
[te-video]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/video.rs
[undis]: https://github.com/undisbeliever/snes-test-roms/tree/ac6ef8006809c0ff5dabc8ff137a4623967697fe
[vamiga]: https://github.com/dirkwhoffmann/vAmigaTS/blob/119af0adc097a93ce5b6d3bfd30f72efd44f0fa8/README.md
[wasm32]: https://doc.rust-lang.org/core/arch/wasm32/index.html
[wbr]: https://github.com/RReverser/wasm-bindgen-rayon
[wgpu]: https://github.com/gfx-rs/wgpu
[wide]: https://docs.rs/wide/latest/wide/
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n409]: ../rust-stack/R4-09-performance.md
[n410]: ../rust-stack/R4-10-testing.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
[p413-needs]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md#what-builders-and-dependencies-need
