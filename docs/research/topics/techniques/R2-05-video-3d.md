---
title: "Video: 3D hardware, GPU-backed rendering, and shader compilation"
roadmap_item: R2-05
status: approved
date: 2026-12-02
---

# Video: 3D hardware, GPU-backed rendering, and shader compilation

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already establish](#what-the-approved-notes-already-establish)
  - [How the studied renderers are built](#how-the-studied-renderers-are-built)
  - [Fixed-function guest hardware on host shaders](#fixed-function-guest-hardware-on-host-shaders)
  - [Rasterising in compute: paraLLEl-RDP](#rasterising-in-compute-parallel-rdp)
  - [Why shader compilation stutters](#why-shader-compilation-stutters)
  - [Answers to stutter](#answers-to-stutter)
  - [Host APIs and what they can express](#host-apis-and-what-they-can-express)
  - [Rust graphics crates](#rust-graphics-crates)
  - [Read-back and copies](#read-back-and-copies)
  - [Accuracy against enhancement](#accuracy-against-enhancement)
  - [Legal and provenance findings](#legal-and-provenance-findings)
- [Options and trade-offs](#options-and-trade-offs)
  - [Software renderer first, GPU path later](#software-renderer-first-gpu-path-later)
  - [Specialised shaders generated per guest configuration](#specialised-shaders-generated-per-guest-configuration)
  - [Ubershaders, alone or as a bridge](#ubershaders-alone-or-as-a-bridge)
  - [Asynchronous compilation with skipped draws](#asynchronous-compilation-with-skipped-draws)
  - [Low-level compute emulation of the rasteriser](#low-level-compute-emulation-of-the-rasteriser)
  - [wgpu as the API layer](#wgpu-as-the-api-layer)
  - [A thin layer over the native APIs](#a-thin-layer-over-the-native-apis)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should render the 3D-era consoles on a host GPU,
and how it should avoid the stutter that comes from compiling host shaders while a game runs.

The evidence favours a software renderer per 3D system as reference, oracle, and fallback,
then a GPU path whose specialised shaders come from one source that also runs as an interpreting "ubershader"
while they compile, with a compute rasteriser, as in paraLLEl-RDP,
where the guest's pixel rules exceed host fixed function.
For the API layer the note recommends wgpu, for the owner to decide: one Rust API over Vulkan, Metal, Direct3D 12,
OpenGL, and the web, used by four of six Rust emulators studied and by Lazuli, a GameCube emulator in Rust,
though it lacks logic operations, framebuffer fetch, fragment interlock, and asynchronous pipeline creation.

What matters most to Rustalgia is that stutter is a design input of every GPU back end,
as Dolphin's years of retrofitting show, and that exact blending the host cannot express goes to compute,
which wgpu reaches except on OpenGL ES 3.0 and WebGL2.
Two legal risks follow from the techniques: a shared shader cache for a programmable guest carries game code,
and a texture pack redistributes game art.

## Scope

- Question: how should Rustalgia render 3D-era hardware on the GPU, and how should it avoid shader stutter?
- Covered: how studied emulators map guest 3D hardware onto host GPUs, rasterising in compute,
  why compilation stutters and the answers to it, what the host APIs and the Rust graphics crates can express,
  and how upscaling, texture replacement, and widescreen sit beside accuracy.
  Left to other items: 2D tile and sprite hardware
  and software rendering ([`R2-04`][rm2]); frame pacing ([`R2-07`][rm2]); verification ([`R2-15`][rm2]);
  Android drivers ([`R3-05`][rm3]); the maturity of each graphics library on each host ([`R4-05`][rm4]);
  and binary size ([`R5-08`][rm5]).
- Builds on, by link, without repeating them: the primers [R1-02][r1-02], [R1-03][r1-03], and [R1-04][r1-04];
  the family surveys [R1-16][r1-16] and [R1-24][r1-24]; the legal and licence notes [R0-02][r0-02] and [R0-03][r0-03];
  the studies of melonDS ([R1-34][s34]), Azahar ([R1-36][s36]), Panda3DS ([R1-37][s37]), DuckStation ([R1-40][s40]),
  PCSX2 ([R1-42][s42]), Play!
  ([R1-43][s43]), PPSSPP ([R1-44][s44]), Flycast ([R1-52][s52]), Dolphin with Lazuli ([R1-53][s53]),
  ares ([R1-60][s60]), jgenesis ([R1-62][s62]), and the Rust emulators ([R1-67][s67]);
  and the syntheses [R1-90][r1-90] and [R1-92][r1-92].
  Each study already records its emulator's licence, tier, closed parts, and hazards.
- Researched on 2026-12-02.
  Versions: wgpu, wgpu-hal, and naga 30.0.2; Dolphin at `44a1e006`, PCSX2 at `c8e5f569`, PPSSPP at `1cd06ff1`,
  Azahar at `c5177f30`, Cemu at `2f49c079`, Lazuli at `87038b26`, paraLLEl-RDP at `1cecd042` (2024-11-09),
  and FifoCI at `1cf03c90`; full commits are in the links.
  Published results only: nothing was built or run.
- Outside sources by tier, each checked against the [register][register]:
  - Open tier, code read at the pinned commits, one file at a time: Dolphin, FifoCI, PCSX2, PPSSPP, Azahar, Cemu,
    Lazuli, and paraLLEl-RDP.
    Nothing was copied or ported, and every description of their internals was written after reading the implementation,
    at the level of parts.
  - Open-tier prose: the Dolphin blog through existing web-archive captures
    (its site refuses scripts),
    the RPCS3 blog and the yuzu blog through captures, Cemu's changelog and FAQ, and the PCSX2 and PPSSPP sites.
    The melonDS blog is open, but the register records it as a developer's blog for leads, so its post is a (lead).
  - Closed tier, prose through the filter: the DuckStation README.
    Flycast, walled, appears only through its study.
  - Not consoles ("other" or maker documentation), prose: docs.rs and crates.io for wgpu, naga, and the other crates;
    the READMEs of wgpu, ash, vulkano, and metal-rs; the MoltenVK user guide; Fossilize's README;
    Khronos's Vulkan specification, reference pages, and proposals; the W3C WebGPU specification; and pages of Android,
    Microsoft, and Apple developer documentation.
    Seven of these have no register line yet
    (wgpu, ash, vulkano, metal-rs, MoltenVK, Fossilize, and the W3C), so the pull request proposes one for each.
    Until then the guard refuses their commit lists, so their READMEs and guide are cited from the default branch
    (research log).
- Not examined, because [ADR 0006][adr6] or the register closes them, or because they hold patches or cheat data.
  They are code spans, not links, because a reader bound by ADR 0006 must not open them; a folder stands for its files:
  `ata4/angrylion-rdp-plus`; `stenzek/duckstation` beyond its README; `duckstation/chtdb`; `pcsx2/pcsx2_patches`;
  Dolphin's `Data/Sys/GameSettings`; in Lazuli, `crates/ipl-hle`, `crates/lazuli/src/system/ipl`,
  `crates/lazuli/src/system/os.rs`, `crates/lazuli/src/system/exi.rs`, `crates/disks/src/apploader.rs`,
  `crates/dspint/zayd-tests`, and `resources/dsp_`; Cemu's Cafe OS folder; PCSX2's `pcsx2/iopbios`;
  PPSSPP's `Core/HLE` and `Core/Dialog`; and the wikis of restricted repositories.
  The code block in the "Build" section of the paraLLEl-RDP README was not used; its prose line was.
- Skipped inside open files under the hazard rule: none;
  no file read reimplements system software or holds key or firmware data in the ranges read.
- How claims were checked: four evidence gatherers fetched the sources;
  this writer worked from their reports alone and fetched nothing;
  three independent verifiers who saw only the note checked it; and a fix pass applied their findings,
  fetching each disputed source again and working out one calculation (Lazuli's logic operations).
  A claim citing a linked file with no marker was read in that file at the commit given, with the line range shown.
  A claim that rests on an approved note is (secondary).
  Other markers follow the [research guide][guide].

## Findings

### What the approved notes already establish

- The 3D area is one functional area in [R1-90][r1-90]: command decoding, guest graphics memory,
  translation of guest shaders or fixed pipelines into host shaders, and shader caches;
  six family surveys keep a software renderer as the accuracy reference, and Play
  and Flycast have none ([R1-90][r1-90-tech]) (secondary).
- [R1-03][r1-03] lists what the era's GPUs compute that hosts do not,
  and recommends specialised shaders cached per game, driver, and emulator version,
  with a general shader standing in while they compile ([R1-03][r1-03-rec]).
  [R1-04][r1-04] recommends translation to SPIR-V at first use with a cache keyed by emulator version,
  and pipeline libraries or shader objects where the host has them (secondary).
- [R1-02][r1-02] recommends hardware-exact 3D by default, with enhancement as an opt-in mode later (secondary).
- [R1-92][r1-92] counts upscaling or replacement art in 8 of 12 popular emulators
  and phases it "With the first 3D system" ([R1-92][r1-92-imp]) (secondary).

### How the studied renderers are built

| Emulator | Host APIs | Software renderer | Study |
|---|---|---|---|
| Dolphin | Direct3D 11 and 12, Metal, OpenGL, Vulkan, null | yes | [R1-53][s53] |
| PCSX2 | Direct3D 11 and 12, OpenGL, Vulkan, Metal | yes | [R1-42][s42] |
| PPSSPP | OpenGL, Direct3D 11, Vulkan, Metal (alone on iOS and tvOS) | yes, reference | [R1-44][s44] |
| Play! | OpenGL, Vulkan; Direct3D 9 in the tree, not in the Qt build | no | [R1-43][s43] |
| Azahar | OpenGL, Vulkan | yes, reference | [R1-36][s36] |
| Panda3DS | OpenGL; Metal working; Vulkan skeleton | stub | [R1-37][s37] |
| melonDS | OpenGL; OpenGL 4.3 compute | yes, reference | [R1-34][s34] |
| DuckStation | Direct3D 11 and 12, OpenGL, Vulkan, Metal | yes, and fallback | [R1-40][s40] |
| Flycast | OpenGL, OpenGL ES, Vulkan, Direct3D 9 and 11 | none stated | [R1-52][s52] |
| ares (N64), gopher64 | Vulkan compute through paraLLEl-RDP | none | [R1-60][s60], [R1-67][s67-g] |
| Lazuli | wgpu: Vulkan, Metal, Direct3D 12 | none | [R1-53][s53-laz] |

The table rests on the studies linked (secondary);
Dolphin's back-end list was also seen in its [`VideoBackends`][dol-be] folder,
and Lazuli's back ends in its [renderer manifest][laz-cargo] L31-L39 (both observed).
Every multi-API project carries OpenGL and Vulkan
(Panda3DS's Vulkan a skeleton);
five ship a Direct3D and five Metal. ares, gopher64, and Lazuli have one host path each and no software renderer,
so they draw nothing when that path fails (inference from the table).

Dolphin's renderer branches on a record of about forty host abilities rather than forking per API: dual-source blend,
framebuffer fetch, logic operations, early depth, bounding box, background compiling, shader binaries,
and pipeline cache data among them ([`VideoConfig.h`][dol-vc] L127-L186; observed).
It also keeps a table of 57 known driver bugs: 30 on OpenGL, 21 on Vulkan, and 6 on Metal,
of which the three mobile GPU vendors hold 20 ([`DriverDetails.cpp`][dol-drv] L57-L170; counted from the table).
Its Vulkan back end reads dual-source blending, geometry shaders, logic operations,
and subgroup support from the device and falls back when one is missing;
Adreno cannot draw points larger than one pixel, so one feature draws triangles instead
([`VulkanContext.cpp`][dol-vk] L43-L74 and L482-L511; observed).

### Fixed-function guest hardware on host shaders

The 3D consoles of the era configure fixed or semi-fixed pipelines that host fixed function does not match.
Emulators answer by generating host shaders that reproduce the guest's arithmetic,
and by grading costly exactness into levels.

- **GameCube and Wii TEV.**
  The game configures the texture environment at the moment it draws, with no stored programs,
  so each new configuration needs a host shader ([Dolphin blog, "Ubershaders"][dol-uber]).
  Dolphin's generator writes each stage as integer arithmetic copying the chip's scale, interpolation, and rounding
  ([`PixelShaderGen.cpp`][dol-psg] L1573-L1579; observed).
  Its accurate depth, computed in the shader, turns off the host driver's early-depth optimisation
  (L1030-L1040; observed),
  and the guest's choice of depth test before or after texturing needs the host's forced early fragment test
  or a conservative-depth hint, without which that feature breaks (L774-L806; observed).
- **3DS PICA200.**
  A programmable vertex stage and a fixed fragment stage of six combiners.
  Azahar generates a host fragment shader per configuration;
  Panda3DS has both an interpreting shader and specialised ones,
  and leaves fast-changing values such as combiner constants out of the cache key, passing them as uniform data
  ([R1-36][s36]; [R1-37][s37]; secondary).
- **PS2 GS.**
  Its 9-bit blend arithmetic is wider than host blending ([R1-03][r1-03]; secondary).
  PCSX2 offers six blending levels; the accurate ones blend in the shader and need texture barriers, copies,
  framebuffer fetch, or rasteriser-ordered views ([R1-42][s42]; secondary).
  Play!'s Vulkan path keeps no host render target at all, which costs upscaling.
  On desktop each draw reads and writes emulated GS memory in a storage buffer under fragment interlock,
  which needs a host extension; on Android a three-stage render pass copies the memory into attachments, draws,
  and writes it back instead ([R1-43][s43]; secondary).
- **PSP GE.**
  PPSSPP grades blending as a ladder from host blend state alone, through part of the blend in the shader,
  to the full equation in the shader reading the framebuffer or a copy of it
  ([`GPUStateUtils.h`][pp-gsu] L28-L45; observed).
  Logic operations fall back to the shader where the host has none (L74-L79 and L216-L217; observed).
- **Dreamcast PowerVR2.**
  The hardware sorts translucent polygons.
  Flycast's per-pixel sorting is the accurate and slowest mode, and it reached its back ends unevenly
  ([R1-52][s52]; secondary).
  How it is built on the host is not stated in any prose read, and Flycast's code is walled.
- **GameCube on wgpu.**
  Lazuli unrolls up to 16 TEV stages and 16 texture-coordinate stages into a shader per configuration,
  generated as a WESL syntax tree and emitted as WGSL ([`shader.rs`][laz-shader] L134-L347; observed).
  With no logic operation in wgpu, it approximates each of the sixteen guest logic operations by blend factors
  and an add or max operation using the dual-source output
  ([`pipeline.rs`][laz-pipe] L287-L309 and L352-L354; observed);
  both shader outputs carry the same colour ([`shader.rs`][laz-shader] L311-L317; observed).
  Over all 65,536 pairs of 8-bit source and destination values, with results rounded to 8 bits, clear, copy,
  and no-op are exact for every pair; set is exact for 32,896 pairs, where the sum reaches full scale;
  the other twelve are exact for at most 3,944 pairs (6 %), and AND, for one, gives the product, not the bits.
  The three operations built on max stay under 4 % whether or not the blend factors apply to it
  (calculated from the factor table, for the colour channels).

### Rasterising in compute: paraLLEl-RDP

paraLLEl-RDP takes the Nintendo 64's display processor off host fixed function entirely.
Its README says: "This project uses Vulkan compute shaders to implement a fully programmable rasterization pipeline"
([README][prdp], "Implementation strategy").

- About 150 fuzz tests must give bit-exact output against Angrylion-Plus, and a dump validator demands the same
  ([README][prdp], "rdp-conformance", "rdp-validate-dump").
- Some undefined behaviour of the display processor needs cycle accuracy, which "breaks any form of multi-threading";
  the README lists six intentional differences from the reference,
  and says the author modified the reference slightly to make certain such behaviour deterministic
  ("Intentional differences from reference renderer").
  An oracle for a parallel renderer may itself need documented determinism (inference).
- The console's unified memory is imported into the GPU as a storage buffer with 8- and 16-bit access,
  shared and not copied; this needs Vulkan 1.1, small-integer storage, and host-memory import,
  which NVIDIA's Linux driver lacked as of 2020-05-12 ("Vulkan driver requirements", "Tested drivers").
  Texture memory is managed on the GPU.
- Synchronisation is left to the integration: accurate emulation waits after each full-sync command,
  and most games tolerate a later wait ("Synchronization"); ares waits at each one ([R1-60][s60]; secondary).
- The author reports "2000 - 5000 VI/s being achieved on mid-range desktop GPUs",
  with performance then bound by the CPU and the signal processor ("Use cases"); the hardware and date are not given.

The same idea reaches other systems:
melonDS's compute renderer moves its software rasteriser to the GPU so
that it can upscale "with less problems than the OpenGL renderer",
because the host's fixed-function rasteriser means "the behaviour of the DS can't be replicated completely faithfully";
it credits paraLLEl-RDP ([melonDS blog][melon-blog], 2021-05-01; lead).
Play!'s storage-buffer GS path is the same approach for blending (above).

### Why shader compilation stutters

- The TEV configuration is known only when the game draws,
  so a synchronous emulator holds the emulated CPU while the driver compiles; usually under a frame,
  but "stutters of over a second are possible" in heavy scenes ([Dolphin blog, "Ubershaders"][dol-uber], "The Problem").
  Before ubershaders a reliable cache took hours of play and was invalidated by a new GPU, driver, or Dolphin version.
- Programmable guests add a translation step: the PS3's shader binaries lack facts set in registers at draw time
  ([RPCS3 blog][rpcs3], 2018),
  and yuzu decompiles Switch shaders to an intermediate form before generating GLSL, SPIR-V, or GLASM
  ([yuzu blog, "Project Hades"][hades], 2021).
- PPSSPP measured one cold run on an M1 under MoltenVK: GLSL to SPIR-V about 1 ms each, SPIR-V to MSL 0.5 ms,
  Metal compiling MSL 85 to 110 ms with a maximum near 470 ms, and building a pipeline from compiled functions 5 ms
  ([`shader-compilation.md`][pp-sc] L19-L40; observed).
  At 60 Hz a frame lasts 16.7 ms, so one Metal compile costs 5 to 7 frames if the render thread waits
  (calculated from those figures).
  The expensive step happens about once per distinct shader, not once per pipeline (same file, L31-L32).
- Vulkan, Direct3D 12, and Metal bake draw state into pipelines,
  and some drivers fold vertex-format settings into the shader, so even an ubershader recompiled on a new vertex format
  ([Dolphin report, late 2022][dol-pr2212], item 5.0-17403).
  Drivers that do not share a compiled shader between pipelines differing only in blend
  or depth stutter on each new blend mode; Mesa shared them
  ([Dolphin blog, "Ubershaders"][dol-uber], "Shader Variant Generation").

### Answers to stutter

- **Ubershaders.**
  One shader set, compiled at start, reads the guest configuration as data and draws any of it.
  The cost: "pure Ubershaders are a massive performance drain on the host graphics card",
  with integrated GPUs near half speed at native resolution,
  NVIDIA's OpenGL and Vulkan compilers producing slower code than Direct3D,
  and crashes or corruption on some mobile drivers in 2017 ([Dolphin blog, "Ubershaders"][dol-uber]).
  Hybrid mode draws a new configuration with the ubershader for a few frames while the specialised shader compiles,
  which almost removes its cost (same post).
  In 2022 Dolphin simplified blending to one method and made vertex loading dynamic so
  that almost all pipelines could be compiled before the game starts, at a cost in performance
  ([report, July and August 2022][dol-pr2208], 5.0-16930; [report, late 2022][dol-pr2212]).
  paraLLEl-RDP builds its ubershader and its exact pipelines from one SPIR-V module,
  the difference being Vulkan specialisation constants, so the two cannot drift
  ([README][prdp], "Asynchronous pipeline optimization").
- **Asynchronous compilation with skipped draws.**
  A draw without a ready shader is not drawn.
  A game that renders something once and copies it loses it for the session, as Dolphin's Mii heads did,
  so Dolphin accepted the mode only after ubershaders existed
  ([Dolphin blog, "Ubershaders"][dol-uber]; [report, early 2018][dol-pr1803]).
  RPCS3 shipped it on by default after cutting most games to under 1,000 generated shaders ([RPCS3 blog][rpcs3]).
  Azahar keeps it off by default ([R1-36][s36]; secondary).
- **Asynchronous compilation without skipping.** yuzu built Vulkan pipelines on worker threads
  and deferred the recorded commands to a submission thread, so nothing went missing; OpenGL drivers did not allow it
  ([yuzu blog, "Project Hades"][hades]).
  Cemu's asynchronous mode needs a Vulkan extension that lets a pipeline request fail instead of compiling,
  so a driver-cache hit is used at once and a miss goes to lower-priority workers
  ([`VulkanPipelineCompiler.cpp`][cemu-pc] L924-L925, L972, L1105-L1106; observed).
  PPSSPP compiles on threads but blocks at the first draw that needs the pipeline
  ([`shader-compilation.md`][pp-sc] L89-L93).
- **Caches.**
  Three layers recur, each surviving different changes
  (inference from the sources):
  guest-state identifiers or guest programs, which survive driver and GPU changes; generated host source or SPIR-V,
  which survives drivers but not generator changes; and driver binaries, tied to one GPU and driver.
  Dolphin's identifier cache is shared by all back ends and survives Dolphin updates ([report, early 2018][dol-pr1803]).
  Vulkan pipeline-cache data carries vendor, device, and cache identifiers, and incompatible data gives an empty cache
  ([`VkPipelineCacheHeaderVersionOne`][vk-hdr]; [`VkPipelineCacheCreateInfo`][vk-pcci]).
  PCSX2 discards its SPIR-V and pipeline caches on a version or header mismatch,
  but a comment notes the driver version is not yet stored
  ([`VKShaderCache.cpp`][pcsx2-vksc] L57-L100 and L228-L240; observed).
  PPSSPP replays 62 pipelines at boot in 140 ms,
  and found that sharing one Vulkan pipeline cache under MoltenVK serialised compiles;
  dropping it cut the longest stall from about 1 s to 0.3 s ([`shader-compilation.md`][pp-sc] L42-L67).
- **Shared caches.**
  Dolphin rejected sharing identifier files: games overlap little
  (15 % for two games on one engine)
  and "it is not a working solution on its own" ([Dolphin blog, "Ubershaders"][dol-uber], "Sharing Shaders").
  PPSSPP found much overlap on the PSP: across 37 games, 48 distinct vertex-shader identifiers
  ([`shader-compilation.md`][pp-sc] L69-L87).
  Sharing pays where the guest's state space is small and fails where it is vast (inference).
  [Fossilize][fossil] records and replays Vulkan pipeline creation, including on devices other than the one recorded.
- **Host API features.**
  `VK_EXT_graphics_pipeline_library` compiles four pipeline parts separately and links them fast,
  with a fast-linked penalty that can be "as bad as a 50% penalty in the general case"
  ([Khronos proposal][vk-gpl], sections 5.2 and 5.4): Dolphin's hybrid mode moved into the driver (inference).
  `VK_EXT_shader_object` drops pipelines and names the hash-and-cache pattern emulators use,
  but drivers that must link stages are told not to implement it ([proposal][vk-so]);
  `VK_KHR_pipeline_binary` gives applications the binaries ([proposal][vk-pb]).
  Dolphin requests none of these ([`VulkanContext.cpp`][dol-vk]; observed, searched by name).
- **Attribution.**
  PCSX2 shows a compile indicator that stays 1.5 s after the last compile
  ([`GSShaderCompileIndicator.h`][pcsx2-ind] L9-L99; observed), so stutter can be told from other stalls.

### Host APIs and what they can express

| Ability | Vulkan | Metal | Direct3D 12 | WebGPU | wgpu 30 |
|---|---|---|---|---|---|
| Logic operations | optional feature | none documented | optional; not with blending on one target | none | none |
| Dual-source blending | optional feature | yes | yes | optional feature | feature; GLES needs an extension |
| Framebuffer fetch | not read | Apple GPUs | not read | not a feature | not a feature |
| Fragment interlock | extension | not read | optional (rasteriser-ordered views) | not a feature | not a feature |

Sources: Vulkan, the [specification's "Features" chapter][vk-feat] (observed) and,
for interlock, [R1-03][r1-03] (secondary); Metal, Apple's [colour-attachment descriptor][apple-ca],
which documents blending and no logic operation (the cells "not read" are filled in [`R4-05`][p405-apple])
(observed in the page's data file, served by the same host, since the page is drawn by script),
and Dolphin's [`MTLUtil.mm`][dol-mtl], which turns framebuffer fetch on for the Apple GPU family at L315,
always on iOS at L272, and on some Intel Macs by detection at L317-L318 (observed); Direct3D 12,
Microsoft's [blend description][ms-blend] and [options][ms-opts] pages,
the latter listing support for rasterizer-ordered views (observed); WebGPU, the [specification][webgpu],
whose full text has no logic operation and whose optional features include dual-source blending (observed);
dual-source blending on Metal and Direct3D 12, and the wgpu column, wgpu's [features][wgpu-feat] page,
searched for "logic", "framebuffer", "fetch", and "interlock" (observed).
"Not read" marks a cell no source read for this note covers.
In wgpu, OpenGL ES 3.0 and WebGL2 have no compute shaders ([downlevel flags][wgpu-dl]; observed).

- Android: Vulkan 1.1 arrived with Android 10 and 1.3 with Android 13, but the driver decides;
  for older devices Google advises an OpenGL ES fallback,
  "as some devices in your target device list may have Vulkan implementations that can't run your game reliably"
  ([Android, Vulkan engine support][and-vk]).
- The Android Vulkan profiles cover 95.5 % (2021), 86.5 % (2022), and 80.1 % (2025) of active Vulkan devices
  (October 2025 data);
  their highlights name 16-bit integers and sample-rate shading, not dual-source blending or logic operations
  ([Android Vulkan Profiles][and-prof]; observed).
  The full profile files were not opened (unregistered host).
- MoltenVK's guide says converting SPIR-V to MSL is its slowest shader step
  ([MoltenVK][mvk], "Shader Loading Time"; observed),
  and xemu stays on OpenGL on macOS because MoltenVK lacks geometry shaders ([R1-24][r1-24]; secondary).
  Khronos deprecated MoltenVK on 2026-10-13 in favour of KosmicKrisp on Apple silicon ([`R3-12`][r312-mac]).

### Rust graphics crates

- wgpu calls itself "a cross-platform, safe, pure-Rust graphics API" on Vulkan, Metal, Direct3D 12, and OpenGL,
  and on WebGL2 and WebGPU in a browser; Vulkan, Metal, Direct3D 12, and WebGPU are first-class, OpenGL best effort
  ([wgpu README][wgpu-readme], default branch naming v30; observed).
  It breaks its API every three months, with a minimum Rust version of 1.87
  (same README); the measured gap is 98 days on average and widening ([`R4-05`][p405-rel]).
- wgpu-hal 30.0.2 reaches Vulkan through ash, Metal through objc2-metal, OpenGL through glow,
  and Direct3D 12 through the windows crate
  ([crates.io][crates-hal]; observed).
  naga reads WGSL, SPIR-V, and GLSL and writes SPIR-V, MSL, HLSL, GLSL, and WGSL
  (naga's [front][naga-front] and [back][naga-back] module pages; observed).
- Of wgpu's 79 optional features, dual-source blending, 16-bit shader floats, subgroups, early depth test,
  and passthrough shaders (native shaders with no parsing, unchecked) matter to emulation
  ([features][wgpu-feat]; observed).
  Its pipeline cache works on Vulkan only and should be written atomically ([`PipelineCache`][wgpu-pc]);
  its device creates pipelines synchronously, but is shareable between threads, so workers can build them
  ([`Device`][wgpu-dev]; observed, searched the method list).
  No exposure of pipeline libraries or shader objects was found on that page.
- ash is a thin, unsafe, unvalidated Vulkan wrapper
  ([ash][ash]; observed),
  whose newest release, 0.38.0, dates from 2024-04-01
  ([ash on crates.io][crates-ash]; observed);
  vulkano is a safe wrapper reaching Apple only through MoltenVK ([vulkano][vulkano]);
  metal-rs is deprecated in favour of objc2-metal ([metal-rs][metal-rs])
  (both observed).
  wgpu, wgpu-hal, naga, ash, vulkano, and metal declare MIT OR Apache-2.0, and objc2-metal adds Zlib
  ([crates.io][crates-io] records; observed), which GPL-3.0 can take in ([R0-03][r0-03]; secondary).
- In use: four of six Rust emulators draw through wgpu; MartyPC's frontend broke on wgpu and winit changes,
  and three projects fork a GUI binding, two of them to keep GUI and GPU crates in step
  ([R1-67][s67]; [R1-62][s62]; secondary).
- Lazuli turns wgpu's default features off and pins wgpu 30.0
  ([workspace manifest][laz-ws] L134; observed),
  and enables Vulkan on Linux, Vulkan and Metal on macOS, and Direct3D 12 and Vulkan on Windows,
  with no OpenGL and no mobile target ([renderer manifest][laz-cargo] L31-L39; observed).
  It requests dual-source blending ([`main.rs`][laz-main] L422-L439; observed), compiles fixed shaders at build time
  ([`build.rs`][laz-build] L4-L22),
  and caches shaders and pipelines in memory only, compiled synchronously on a miss
  ([`pipeline.rs`][laz-pipe] L17-L33 and L129-L188; observed).
  A render thread takes actions from a channel ([`lib.rs`][laz-lib] L17-L22 and L50-L55; observed).

### Read-back and copies

- Dolphin has three ways to handle a framebuffer copy: encode it to emulated memory,
  which is compatible but does redundant work; keep it on the GPU,
  which is faster and allows scaled copies but is wrong when the CPU reads it;
  or a hybrid that checks validity by hashing, often slower than both.
  Every one forces a GPU flush: "Calling this function requires the GPU to perform a pipeline flush
  which stalls any further CPU processing" ([`TextureCacheBase.cpp`][dol-tc] L2264-L2321).
- Lazuli copies to a read buffer, submits, and waits for the GPU with no timeout before returning the texels
  ([`framebuffer.rs`][laz-fb] L418-L470 and L497-L553; observed): a full round trip per copy (inference).
- Reading Dolphin's bounding box synchronises the GPU thread, so it is off unless a game setting enables it
  ([R1-53][s53]; secondary).

### Accuracy against enhancement

- Defaults: Dolphin, PCSX2, and Azahar all start at native resolution
  ([`GraphicsSettings.cpp`][dol-gs] L91-L92; [`Config.h`][pcsx2-cfg] L725 and L870; [`settings.h`][az-set] L586).
  Dolphin's default is still not hardware-exact: scaled copies, 24-bit colour, and no deflicker filter are on,
  and several speed shortcuts with known defects are too
  ([`GraphicsSettings.cpp`][dol-gs] L150-L157 and L198-L210; [`HacksWidget.cpp`][dol-hacks] L165-L182; observed).
- Why upscaling breaks games: they "were made to run at exactly 480x272 and only tested at that resolution",
  and blur by shrinking, so upscaled bloom stays sharp ([PPSSPP graphics settings][pp-gfx]).
  PCSX2's game database documents ten upscaling fixes: eight default to off, one to automatic,
  and one's default is written as "Normal (`0`)" ([`GameIndex.md`][pcsx2-gi] L191-L202).
  At native scale PCSX2 resets eight of the ten, with the texture offsets;
  the two skip-draw fixes are cleared only when manual fixes are off
  ([`Pcsx2Config.cpp`][pcsx2-cfgcpp] L1141-L1194; observed).
  Dolphin's vertex rounding likewise has no effect at native ([`HacksWidget.cpp`][dol-hacks] L217-L221).
- PPSSPP's per-game file is for fixes that would cost other games too much performance,
  for turning off accuracy features that cannot be made fully compatible, for emergency fixes before a release,
  and for unsafe optimisations; never for general fixes: "First try to find a general solution.
  Try hard." ([`compat.ini`][pp-compat] L8-L21).
- Settings in layers: Dolphin resolves base, command line, shipped per-game, user per-game, movie, netplay,
  and the current run in rising priority ([`Enums.h`][dol-layers] L10-L47; observed), so a recording can force settings.
  DuckStation's safe mode turns every enhancement off at once ([R1-40][s40]; secondary).
- FifoCI tests Dolphin with scaled copies off and format-change emulation on, the opposite of the user defaults
  ([`GFX.ini`][fifoci]; observed);
  it sets no resolution, so Dolphin's native default applies ([`GraphicsSettings.cpp`][dol-gs] L91; inference).
  A software-renderer configuration sits beside the Vulkan one
  ([runner folder][fifoci-dir]; observed),
  though Dolphin's [Readme][dol-readme] L114-L116 still calls that renderer a debugging tool.
- Texture replacement: Dolphin, PCSX2, PPSSPP, and Azahar key packs by a hash of guest texture data,
  so a pack is tied to the game's bytes and to the hash rule
  ([`TextureInfo.cpp`][dol-texinfo] L121-L174; [`GSTextureReplacements.cpp`][pcsx2-tr] L34-L42;
  [PPSSPP texture replacement][pp-tex]; observed; Azahar by [R1-36][s36], secondary).
  PPSSPP's default hash is the quick one, and its page warns that "the quick hash especially is not perfect";
  power-of-two padding also changes the hash (same page).
  Dolphin, PCSX2, and Azahar load packs only when the user turns it on
  ([`GraphicsSettings.cpp`][dol-gs] L69; [`Pcsx2Config.cpp`][pcsx2-cfgcpp] L785; [`settings.h`][az-set] L674);
  PPSSPP loads them by default and dumps textures only on request ([`Config.cpp`][pp-cfg] L1040-L1042) (all observed).
- Widescreen: Dolphin's frustum hack "often causes the UI to stretch", and it prefers per-game code patches
  ([`EnhancementsWidget.cpp`][dol-enh] L512-L517); every such patch set studied is closed in the register (Scope).

### Legal and provenance findings

These are findings for the project's records, not legal advice.

- paraLLEl-RDP is MIT ([README][prdp], "License"), "written from scratch by studying Angrylion-Plus" ("Disclaimer"),
  and its test suite compares against Angrylion-Plus, which a checkout pulls in as a submodule
  ("Build", the prose line; [R1-16][r1-16], secondary).
  The register closes Angrylion-Plus,
  so Rustalgia could link paraLLEl-RDP but could not check out its submodules or run its oracle.
- A cache keyed only by configuration holds no game code.
  One that rebuilds translated programs before the game reaches them must hold the programs (inference).
  Cemu's transferable cache stores guest shader programs ([`LatteShaderCache.cpp`][cemu-sc] L724-L746; observed).
  Sharing such a cache distributes parts of a game (inference, from the copyright position in [R0-02][r0-02]).
- A texture pack is made by dumping the game's textures while it runs and editing them
  ([PPSSPP texture replacement][pp-tex]; observed),
  so sharing one redistributes edited game art (inference); [R0-02][r0-02] found no decision on packs (secondary).
  Shipping or hosting packs exposes the project more than loading the user's own (inference).
- Lazuli's renderer manifest states GPL-3.0-only, narrower than the README the register records
  ([renderer manifest][laz-cargo] L1-L39);
  combined into a GPL-3.0-or-later work, it fixes the combination at version 3 (inference).
  Nothing is copied in any case.

## Options and trade-offs

### Software renderer first, GPU path later

- **What:** each 3D system starts with a CPU renderer at native resolution; a GPU path follows, checked against it.
- **Costs:** slow on phones and at high resolutions; no upscaling until the GPU path exists.
- **Gains:** a reference, an oracle for recorded command streams, and a fallback when a host API fails;
  no shader compilation at all.
- **Used by:** PPSSPP, Azahar, melonDS, PCSX2, DuckStation, and Dolphin keep one; FifoCI tests Dolphin's.

### Specialised shaders generated per guest configuration

- **What:** translate each fixed-function configuration, or each guest program, into a host shader, with caches.
- **Costs:** compilation stutter on first use; three cache layers to version;
  exact blending needs host features that wgpu lacks, and logic operations that Metal lacks too.
- **Gains:** full GPU speed once compiled; upscaling.
- **Used by:** Dolphin, Azahar, PPSSPP, PCSX2, Cemu, Lazuli.

### Ubershaders, alone or as a bridge

- **What:** one precompiled shader interprets the guest configuration;
  in hybrid form it draws new configurations for a few frames while the specialised shader compiles.
- **Costs:** heavy GPU load, near half speed on integrated GPUs when used alone; driver compilers vary;
  pipelines that bake vertex or blend state need extra design to keep one pipeline; suits configurable guests,
  not programmable ones (inference).
- **Gains:** no stall and no missing draws; with one source for both forms, no drift.
- **Used by:** Dolphin (hybrid), Panda3DS (desktop default), paraLLEl-RDP (specialisation constants).

### Asynchronous compilation with skipped draws

- **What:** draw nothing until the shader is ready.
- **Costs:** loses effects a game renders once; pop-in.
- **Gains:** no stall, no ubershader to write.
- **Used by:** Dolphin and Azahar as an option; RPCS3 by default.

### Low-level compute emulation of the rasteriser

- **What:** run the guest's rasteriser, depth, and blend rules as compute shaders over guest memory in storage buffers.
- **Costs:** needs compute and, for shared memory, host-memory import; no fallback without a software renderer;
  upscaling has to be designed in; a separate effort per guest GPU.
- **Gains:** bit-exact output survives acceleration and can be tested so; in compute form,
  avoids host fixed-function gaps such as logic operations and interlock,
  though Play's fragment form still needs interlock; per-configuration pipelines are built in the background,
  and an ubershader from the same SPIR-V draws while they are not ready
  ([paraLLEl-RDP README][prdp], "Asynchronous pipeline optimization").
- **Used by:** paraLLEl-RDP in ares and gopher64; melonDS's compute renderer (lead); Play!'s GS path,
  in a fragment form.

### wgpu as the API layer

- **What:** write each GPU path once against wgpu, with WGSL or SPIR-V shaders translated by naga.
- **Costs:** no logic operations, framebuffer fetch, interlock, asynchronous pipelines, or pipeline libraries;
  pipeline cache on Vulkan only; breaking releases every three months; OpenGL ES best effort, without compute on 3.0.
- **Gains:** one API on every host and the web; validation at public APIs in all builds
  ([wgpu crate][wgpu-crate]);
  safe Rust; capability negotiation by features and downlevel flags; passthrough shaders as an escape hatch.
- **Used by:** Lazuli, and four of the six Rust emulators in R1-67, among them dust, jgenesis, and TetaNES (secondary).

### A thin layer over the native APIs

- **What:** Rustalgia's own interface over Vulkan through ash, Metal through objc2-metal,
  and Direct3D 12 through the windows crate.
- **Costs:** three back ends, unsafe and unvalidated;
  Apple pays SPIR-V to MSL translation under MoltenVK or needs its own Metal back end;
  no Rust emulator studied writes its own native layer; gopher64 reaches Vulkan only through paraLLEl-RDP, a C++ library
  ([R1-67][s67-g]; secondary).
- **Gains:** logic operations on Vulkan, interlock, pipeline libraries, shader objects,
  and pipeline binaries where the driver has them.
- **Used by:** the C++ emulators studied, each with its own layer; Dolphin and PCSX2 keep five back ends.

### Recommendation

For the owner to decide, as the pull request lists:

- **Rendering:** a software renderer per 3D system first, kept as reference and oracle,
  then specialised shaders generated from one source that also runs as an ubershader bridge,
  and a compute rasteriser where the guest's pixel rules exceed host fixed function, starting with the Nintendo 64,
  with skipped draws only as an opt-in.
- **API layer:** wgpu, behind Rustalgia's own record of required host abilities,
  because it reaches every host from one code base and four Rust emulators already use it;
  logic operations are missing on Metal and WebGPU too, exact blending can move to compute, and the pipeline gaps
  (asynchronous creation, libraries, a cache off Vulkan) are met by worker threads and the ubershader bridge.
- **Later:** a native Vulkan back end stays possible, through passthrough shaders or a separate layer,
  if [`R4-05`][rm4] or [`R5-08`][rm5] find a gap that compute cannot close.

## Implications for Rustalgia

- A per-system list of required host abilities
  (logic operations for the GameCube, interlock or ordered blending for the PS2 GS, compute for the Nintendo 64,
  dual-source blending) is the input [`R4-05`][rm4] needs to judge wgpu's maturity against a native layer
  (Host APIs; option "wgpu").
- [`R3-05`][rm3] should test the abilities on that list against Android drivers,
  starting from Dolphin's driver-bug table and Google's advice to keep an OpenGL ES fallback for older devices
  (Host APIs).
- [`R5-08`][rm5] can compare wgpu with default features off, as Lazuli builds it, against a thin native layer
  (Rust graphics crates).
- [`R2-15`][rm2] gets three inputs: the software renderer as oracle;
  recorded command streams replayed against a baseline, as FifoCI does and PCSX2's GS dumps do
  ([R1-42][s42-tests]; secondary),
  at native and, with its own baseline, at one fixed upscale (inference);
  and a synchronous compile mode for tests. paraLLEl-RDP's own oracle is closed to Rustalgia (Legal findings).
- The core's graphics boundary should carry guest state as data that a cache identifier can be built from,
  with fast-changing constants kept out of the key, as Panda3DS does; this feeds the core boundary in [`R2-10`][rm2]
  (Answers to stutter).
- Per-game data, texture packs, and shared caches: load the user's own, host none that hold game code or art,
  and keep enhancement fixes inert at native (Accuracy against enhancement; Legal findings).

## Open questions

- How much GPU time an ubershader or a compute rasteriser costs on phones,
  and how many distinct shaders each guest produces per game: phase 5 measurement, after [`R4-05`][rm4].

## Sources

All were read on 2026-12-02, except where an archive capture gives its own time stamp.
Repository files are fixed by the commits in Scope; pages without a version are as served that day.
The closed paths named in Scope are not sources and are not listed.

- Dolphin, open: [`VideoConfig.h`][dol-vc]; [`PixelShaderGen.cpp`][dol-psg]; [`TextureCacheBase.cpp`][dol-tc];
  [`VideoBackends`][dol-be] listing; [`VulkanContext.cpp`][dol-vk]; [`MTLUtil.mm`][dol-mtl];
  [`DriverDetails.cpp`][dol-drv]; [`GraphicsSettings.cpp`][dol-gs]; [`EnhancementsWidget.cpp`][dol-enh];
  [`HacksWidget.cpp`][dol-hacks]; [`Enums.h`][dol-layers]; [`TextureInfo.cpp`][dol-texinfo]; [Readme][dol-readme].
  FifoCI: [`GFX.ini`][fifoci] for Vulkan, and the [runner folder][fifoci-dir] listing.
- Dolphin blog, captures: ["Ubershaders"][dol-uber]
  (2017-07-30, captured 2026-11-03 20:18:59);
  [February and March 2018 report][dol-pr1803] (captured 2026-04-12 16:16:49); [July and August 2022 report][dol-pr2208]
  (captured 2026-11-03 20:19:03); [September to November 2022 report][dol-pr2212] (captured 2026-08-01 21:09:50).
- paraLLEl-RDP, open: [README][prdp] at commit `1cecd042`.
- PCSX2, open: [`VKShaderCache.cpp`][pcsx2-vksc]; [`GSShaderCompileIndicator.h`][pcsx2-ind]; [`Config.h`][pcsx2-cfg];
  [`Pcsx2Config.cpp`][pcsx2-cfgcpp]; [`GameIndex.md`][pcsx2-gi]; [`GSTextureReplacements.cpp`][pcsx2-tr].
- PPSSPP, open: [`GPUStateUtils.h`][pp-gsu]; [`shader-compilation.md`][pp-sc]; [`compat.ini`][pp-compat];
  [`Config.cpp`][pp-cfg]; site pages ["Graphics settings"][pp-gfx] and ["Texture replacement"][pp-tex]
  (no version shown).
- Azahar, open: [`settings.h`][az-set].
- Cemu, open: [`VulkanPipelineCompiler.cpp`][cemu-pc]; [`LatteShaderCache.cpp`][cemu-sc].
- Lazuli, open: [workspace manifest][laz-ws]; [renderer manifest][laz-cargo]; [`build.rs`][laz-build];
  [`lib.rs`][laz-lib]; [`pipeline.rs`][laz-pipe]; [`shader.rs`][laz-shader]; [`framebuffer.rs`][laz-fb];
  [`main.rs`][laz-main].
- Other projects' prose: [RPCS3 blog, "Eliminating Stutter with Asynchronous Shader Implementation!"][rpcs3]
  (2018-08-08, captured 2025-11-22 18:26:54);
  [yuzu blog, "Project Hades"][hades]
  (2021-07-10, captured 2024-03-04 21:49:36); [melonDS blog, compute renderer][melon-blog] (2021-05-01).
  DuckStation's README, closed and read through the filter, is not linked because the register closes the repository.
- Rust: [wgpu README][wgpu-readme] (default branch); docs.rs, version 30.0.2: [wgpu crate][wgpu-crate],
  [`Features`][wgpu-feat], [`DownlevelFlags`][wgpu-dl], [`PipelineCache`][wgpu-pc], [`Device`][wgpu-dev],
  naga's [front][naga-front] and [back][naga-back] modules; [wgpu-hal on crates.io][crates-hal],
  [ash on crates.io][crates-ash], and the [crates.io][crates-io] records of the other crates named;
  READMEs of [ash][ash], [vulkano][vulkano], and [metal-rs][metal-rs]
  (default branches: the guard refuses the commit lists of unregistered repositories).
- Graphics standards and makers: [Vulkan specification, "Features"][vk-feat];
  [`VkPipelineCacheHeaderVersionOne`][vk-hdr]; [`VkPipelineCacheCreateInfo`][vk-pcci];
  Khronos proposals [`VK_EXT_graphics_pipeline_library`][vk-gpl], [`VK_EXT_shader_object`][vk-so],
  and [`VK_KHR_pipeline_binary`][vk-pb] ("latest" as served); [W3C WebGPU][webgpu]
  (Candidate Recommendation Draft, 2026-11-16);
  [MoltenVK runtime user guide][mvk] (default branch); [Fossilize][fossil] README
  (default branch);
  [Android, Vulkan engine support][and-vk]; [Android Vulkan Profiles][and-prof]
  (updated 2026-03-06);
  Microsoft, [render-target blend description][ms-blend] and [Direct3D 12 options][ms-opts]; Apple,
  [colour-attachment descriptor][apple-ca].
- This repository's notes, as they stand on the branch of this note on 2026-12-02: [R0-02][r0-02], [R0-03][r0-03],
  [R1-02][r1-02], [R1-03][r1-03], [R1-04][r1-04], [R1-16][r1-16], [R1-24][r1-24], [R1-90][r1-90], [R1-92][r1-92],
  and the studies [R1-34][s34], [R1-36][s36], [R1-37][s37], [R1-40][s40], [R1-42][s42], [R1-43][s43], [R1-44][s44],
  [R1-52][s52], [R1-53][s53], [R1-60][s60], [R1-62][s62], and [R1-67][s67].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[and-prof]: https://developer.android.com/ndk/guides/graphics/android-baseline-profile
[and-vk]: https://developer.android.com/games/develop/vulkan/native-engine-support
[apple-ca]: https://developer.apple.com/documentation/metal/mtlrenderpipelinecolorattachmentdescriptor
[ash]: https://github.com/ash-rs/ash
[az-set]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/common/settings.h
[cemu-pc]: https://github.com/cemu-project/Cemu/blob/2f49c079da1d50b85cea0ed99aedda58846b3523/src/Cafe/HW/Latte/Renderer/Vulkan/VulkanPipelineCompiler.cpp
[cemu-sc]: https://github.com/cemu-project/Cemu/blob/2f49c079da1d50b85cea0ed99aedda58846b3523/src/Cafe/HW/Latte/Core/LatteShaderCache.cpp
[crates-ash]: https://crates.io/crates/ash
[crates-hal]: https://crates.io/crates/wgpu-hal/30.0.2
[crates-io]: https://crates.io/
[dol-be]: https://github.com/dolphin-emu/dolphin/tree/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends
[dol-drv]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/DriverDetails.cpp
[dol-enh]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/DolphinQt/Config/Graphics/EnhancementsWidget.cpp
[dol-gs]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Config/GraphicsSettings.cpp
[dol-hacks]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/DolphinQt/Config/Graphics/HacksWidget.cpp
[dol-layers]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/Config/Enums.h
[dol-mtl]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends/Metal/MTLUtil.mm
[dol-pr1803]: https://web.archive.org/web/20260412161649/https://dolphin-emu.org/blog/2018/04/02/dolphin-progress-report-february-and-march-2018/
[dol-pr2208]: https://web.archive.org/web/20261103201903/https://dolphin-emu.org/blog/2022/09/13/dolphin-progress-report-july-and-august-2022/
[dol-pr2212]: https://web.archive.org/web/20260801210950/https://dolphin-emu.org/blog/2022/12/21/dolphin-progress-report-september-october-november-2022/
[dol-psg]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/PixelShaderGen.cpp
[dol-readme]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Readme.md
[dol-tc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/TextureCacheBase.cpp
[dol-texinfo]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/TextureInfo.cpp
[dol-uber]: https://web.archive.org/web/20261103201859/https://dolphin-emu.org/blog/2017/07/30/ubershaders/
[dol-vc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoConfig.h
[dol-vk]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends/Vulkan/VulkanContext.cpp
[fifoci]: https://github.com/dolphin-emu/fifoci/blob/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/runner/linux/Config-vk/GFX.ini
[fifoci-dir]: https://github.com/dolphin-emu/fifoci/tree/1cf03c9059aa5f1bb5c3c2d9aa7dcb2d44b3ce02/fifoci/runner/linux
[fossil]: https://github.com/ValveSoftware/Fossilize
[guide]: ../../README.md#claim-status
[hades]: https://web.archive.org/web/20240304214936/https://yuzu-emu.org/entry/yuzu-hades/
[laz-build]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/build.rs
[laz-cargo]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/Cargo.toml
[laz-fb]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/src/render/framebuffer.rs
[laz-lib]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/src/lib.rs
[laz-main]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/app/src/main.rs
[laz-pipe]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/src/render/pipeline.rs
[laz-shader]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/renderer/src/render/pipeline/shader.rs
[laz-ws]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/Cargo.toml
[melon-blog]: https://melonds.kuribo64.net/comments.php?id=143
[metal-rs]: https://github.com/gfx-rs/metal-rs
[ms-blend]: https://learn.microsoft.com/en-us/windows/win32/api/d3d12/ns-d3d12-d3d12_render_target_blend_desc
[ms-opts]: https://learn.microsoft.com/en-us/windows/win32/api/d3d12/ns-d3d12-d3d12_feature_data_d3d12_options
[mvk]: https://github.com/KhronosGroup/MoltenVK/blob/main/Docs/MoltenVK_Runtime_UserGuide.md
[naga-back]: https://docs.rs/naga/30.0.2/naga/back/
[naga-front]: https://docs.rs/naga/30.0.2/naga/front/
[pcsx2-cfg]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Config.h
[pcsx2-cfgcpp]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Pcsx2Config.cpp
[pcsx2-gi]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Docs/GameIndex.md
[pcsx2-ind]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/GSShaderCompileIndicator.h
[pcsx2-tr]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/Renderers/HW/GSTextureReplacements.cpp
[pcsx2-vksc]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/Renderers/Vulkan/VKShaderCache.cpp
[pp-cfg]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/Config.cpp
[pp-compat]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/assets/compat.ini
[pp-gfx]: https://www.ppsspp.org/docs/settings/graphics/
[pp-gsu]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/GPU/Common/GPUStateUtils.h
[pp-sc]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/shader-compilation.md
[pp-tex]: https://www.ppsspp.org/docs/reference/texture-replacement/
[prdp]: https://github.com/Themaister/parallel-rdp/blob/1cecd042b2619bc505c12bfdc713808386f2b54d/README.md
[r0-02]: ../policy/R0-02-legal-baseline.md#derivative-works-loading-and-ownership
[r0-03]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r1-02]: ../systems/overview/R1-02-primer-32-and-64-bit.md#accurate-or-enhanced-3d
[r1-03]: ../systems/overview/R1-03-primer-sixth-generation.md#what-host-gpu-emulation-needs-across-the-era
[r1-03-rec]: ../systems/overview/R1-03-primer-sixth-generation.md#recommendation
[r1-04]: ../systems/overview/R1-04-primer-modern.md#shader-translation-and-caching
[r1-16]: ../systems/nintendo/R1-16-nintendo-64-family.md#plugins-and-components
[r1-24]: ../systems/microsoft/R1-24-xbox-family.md
[r1-90]: ../synthesis/R1-90-functional-area-map.md#the-functional-areas
[r1-90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[r1-92]: ../synthesis/R1-92-feature-baseline.md#the-baseline-what-nearly-every-popular-emulator-has
[r1-92-imp]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[register]: ../../../../.claude/hooks/source-register.txt
[rm2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[rm3]: ../../../roadmap/research.md#phase-3-host-platforms
[rm4]: ../../../roadmap/research.md#phase-4-technology-stack
[rm5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[rpcs3]: https://web.archive.org/web/20251122182654/https://rpcs3.net/blog/2018/08/08/eliminating-stutter-with-asynchronous-shader-implementation/
[s34]: ../../emulators/nintendo/R1-34-melonds.md#video
[s36]: ../../emulators/nintendo/R1-36-azahar.md#video
[s37]: ../../emulators/nintendo/R1-37-panda3ds.md#video
[s40]: ../../emulators/sony/R1-40-duckstation.md#how-video-is-produced
[s42]: ../../emulators/sony/R1-42-pcsx2.md#video
[s42-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[s43]: ../../emulators/sony/R1-43-play.md#video
[s44]: ../../emulators/sony/R1-44-ppsspp.md#video
[s52]: ../../emulators/sega/R1-52-flycast.md#how-video-is-produced
[s53]: ../../emulators/nintendo/R1-53-dolphin.md#video
[s53-laz]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[s60]: ../../emulators/multi-system/R1-60-ares.md#video
[s62]: ../../emulators/multi-system/R1-62-jgenesis.md#video
[s67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[s67-g]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[vk-feat]: https://docs.vulkan.org/spec/latest/chapters/features.html
[vk-gpl]: https://docs.vulkan.org/features/latest/features/proposals/VK_EXT_graphics_pipeline_library.html
[vk-hdr]: https://registry.khronos.org/vulkan/specs/latest/man/html/VkPipelineCacheHeaderVersionOne.html
[vk-pb]: https://docs.vulkan.org/features/latest/features/proposals/VK_KHR_pipeline_binary.html
[vk-pcci]: https://registry.khronos.org/vulkan/specs/latest/man/html/VkPipelineCacheCreateInfo.html
[vk-so]: https://docs.vulkan.org/features/latest/features/proposals/VK_EXT_shader_object.html
[vulkano]: https://github.com/vulkano-rs/vulkano
[webgpu]: https://www.w3.org/TR/webgpu/
[wgpu-crate]: https://docs.rs/wgpu/30.0.2/wgpu/
[wgpu-dev]: https://docs.rs/wgpu/30.0.2/wgpu/struct.Device.html
[wgpu-dl]: https://docs.rs/wgpu-types/30.0.2/wgpu_types/struct.DownlevelFlags.html
[wgpu-feat]: https://docs.rs/wgpu-types/30.0.2/wgpu_types/struct.Features.html
[wgpu-pc]: https://docs.rs/wgpu/30.0.2/wgpu/struct.PipelineCache.html
[wgpu-readme]: https://github.com/gfx-rs/wgpu
[r312-mac]: ../hosts/R3-12-other-hosts.md#macos-graphics-executable-memory-signing-and-stores
[p405-rel]: ../rust-stack/R4-05-graphics-libraries.md#releases-churn-and-who-ships-on-wgpu
[p405-apple]: ../rust-stack/R4-05-graphics-libraries.md#apple-metal-moltenvk-and-kosmickrisp
