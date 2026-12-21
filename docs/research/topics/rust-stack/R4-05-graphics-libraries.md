---
title: Graphics libraries and their maturity on each host
roadmap_item: R4-05
status: approved
date: 2026-12-07
---

# Graphics libraries and their maturity on each host

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [What an emulator renderer asks of the library](#what-an-emulator-renderer-asks-of-the-library)
  - [wgpu 31 against those needs](#wgpu-31-against-those-needs)
  - [Android: the profiles against wgpu and the guests](#android-the-profiles-against-wgpu-and-the-guests)
  - [Apple: Metal, MoltenVK, and KosmicKrisp](#apple-metal-moltenvk-and-kosmickrisp)
  - [Windows, Linux, and the web](#windows-linux-and-the-web)
  - [Presentation, pacing, and pipeline caches](#presentation-pacing-and-pipeline-caches)
  - [Escape hatches below wgpu](#escape-hatches-below-wgpu)
  - [The lower-level and alternative crates](#the-lower-level-and-alternative-crates)
  - [How wgpu is tested](#how-wgpu-is-tested)
  - [Releases, churn, and who ships on wgpu](#releases-churn-and-who-ships-on-wgpu)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. wgpu everywhere](#1-wgpu-everywhere)
  - [2. wgpu, with a native Metal back end on Apple](#2-wgpu-with-a-native-metal-back-end-on-apple)
  - [3. Native back ends per host behind Rustalgia's own trait](#3-native-back-ends-per-host-behind-rustalgias-own-trait)
  - [4. wgpu plus a software renderer](#4-wgpu-plus-a-software-renderer)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which graphics library or libraries Rustalgia should render through on each host,
and how mature each is on Windows, Linux, macOS, iOS, Android, and the web.

The evidence favours wgpu 31 on every host, pinned to one major: Direct3D 12 then Vulkan on Windows,
Vulkan on Linux and Android, Metal on Apple, WebGPU then WebGL2 on the web, OpenGL ES 3.1 as Android's fallback,
and the software renderer of [`R2-05`][r205-rec] as reference and last resort; the owner decides,
for the ADR on graphics.
The renderer asks for a floor of its own at the Android Vulkan Profile 2022,
queries every other ability with a fallback in shaders or compute,
and opens a native path per host only on a measured gap.

No library studied gives every host logic operations, framebuffer fetch, interlock, geometry shaders,
and the last provoking vertex; Metal itself lacks logic operations,
so fallbacks are needed under any option. wgpu tests on software GPUs and a hosted Mac runner only
and breaks its API about every 98 days, so Rustalgia owns its device testing and an upgrade per major.

## Scope

- Question: which graphics library or libraries should Rustalgia render through on each host,
  and how mature is each there?
- Covered: wgpu 31 against what emulator renderers ask of a library;
  the Android Vulkan profiles and requirement files against wgpu and the guests; Metal, MoltenVK,
  and KosmicKrisp on Apple; presentation, pipeline caches, and escape hatches below wgpu; ash, vulkano, objc2-metal,
  metal-rs, the windows crate, glow, glutin, miniquad, femtovg, rend3, Bevy's renderer, and SDL 3's GPU API;
  how wgpu and its neighbours are tested; and their release history.
  Left to other items: rendering techniques ([`R2-05`][r205-rec]), frame pacing ([`R2-07`][r207-rec]),
  the per-host surfaces ([`R3-02`][r302-gfx], [`R3-05`][r305-rec], [`R3-07`][r307-wgpu], [`R3-08`][r308-gfx],
  [`R3-12`][r312-web]), the device route ([`R4-11`][r411-rec]), and every measurement ([phase 5][ph5]).
  Builds on, by link and not repeated: [`R2-05`][r205-crates] above all, with [`R3-05`][r305-wgpu], [`R3-02`][r302-gfx],
  [`R2-07`][r207-hosts], [`R3-07`][r307-wgpu], [`R3-08`][r308-gfx], [`R3-12`][r312-mac], [`R3-09`][r309-crates],
  [`R4-10`][r410-gate], [`R2-04`][r204-screen], [`R2-10`][r210-frames], [`R1-92`][r192-host], [`R1-67`][r67-comp],
  and [`R1-62`][r62-video]; each emulator study records its subject's licence, tier, closed parts, and hazards.
- Sources and versions, read on 2026-12-07 by tier under [ADR 0006][adr6] and the [register][reg]:
  open-tier files of Dolphin, PPSSPP, Eden, TetaNES, and jgenesis, pinned; other-tier files of wgpu
  (31.0.1 at `c1581b3` for its API, trunk `b5241ea` of 2026-12-05 for its CI),
  Vulkan-Profiles at `737b35a8` (Android 15 to 18), MoltenVK, ash, vulkano, metal-rs, miniquad, Bevy, and Zed, pinned;
  makers' documents from Khronos, the W3C (WebGPU and WGSL drafts of 2026-11-16 and 2026-11-28), Apple
  (documentation data, which shows only first-availability versions),
  Microsoft Learn (by update date), Mesa
  (26.0.0 of 2026-02-11),
  and Mozilla's graphics team; docs.rs and crates.io records; the Vulkan Hardware Database's Android feature page;
  and the READMEs of windows-rs, glow, glutin, rend3, femtovg, and Ruffle,
  read as prose through the guard's README route and proposed for the register with the database.
  No walled or closed source was needed and no reader session was used.
  GitHub counts were taken between 2026-12-07 and 2026-12-08 UTC.
- Not examined: the closed paths the register lists in the repositories read,
  among them TetaNES's `tetanes/shaders/crt-easymode`, `docs`, and `vendored` folders and its test ROMs,
  jgenesis's `frontend/jgenesis-renderer/src/glsl` shader files under the register's closed prefix
  and its 32X boot ROM paths, Dolphin's `docs/dsp`, and PPSSPP's `Core/HLE`;
  only the files named under [Sources](#sources) were opened.
  No section was skipped under the hazard rule: no file read held system software, keys, or firmware data.
  Blocked or missing (research log): the brief's list of notes did not exist, so notes were found by listing the folder;
  the guard refused Veloren's README and a commit look-up in Ruffle;
  Firefox's WebGPU documentation redirected to an unregistered host that answered 404;
  GitHub's search quota stopped several issue counts;
  the guard refused the commit lists of the unregistered repositories whose READMEs were read,
  so those are cited by README blob, not by commit.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file.

## Findings

### What the approved notes already settle

[`R2-05`][r205-rec] recommends wgpu as the API layer behind Rustalgia's own record of required host abilities,
records that wgpu 30 has no logic operations, framebuffer fetch, interlock, or asynchronous pipeline creation,
and keeps a native Vulkan back end possible if this note or [`R5-08`][ph5] finds a gap that compute cannot close.
It also records that four of six Rust emulators draw through wgpu,
and that every multi-API C++ emulator studied carries a back end per API,
Dolphin with a driver-bug table of 57 entries ([`R2-05`][r205-built]).

The host notes settle each surface: iOS reaches Metal first-class through wgpu with synchronised presentation only
([`R3-02`][r302-wgpu]); Android has no pre-rotation, no GLES pipeline cache, and no GPU in wgpu's CI, and its
recommended floor is Vulkan 1.1 with the 2022 profile and an OpenGL ES 3.1 fallback ([`R3-05`][r305-rec]); Linux gets
Vulkan first-class and no present timing ([`R3-07`][r307-wgpu]); Windows gets Direct3D 12 with flip-discard and a
waitable latency object ([`R3-08`][r308-gfx]); the web gets WebGPU first with WebGL2 behind it, which has no compute in
wgpu ([`R3-12`][r312-web]).
[`R2-07`][r207-hosts] records wgpu's present modes, and [`R4-10`][r410-gate] the 59 checks that gate a wgpu merge.

What this note adds: the Android profile files read against wgpu and the guests, wgpu 31 feature by feature,
the escape hatches below it, the alternatives' state on 2026-12-07, and wgpu's testing and release record.

### What an emulator renderer asks of the library

Dolphin keeps one record of 42 host abilities and branches on it rather than forking per API
([`VideoConfig.h`][dol-vc] L127-L184; counted as the fields that name a supported ability).
They include dual-source blending, logic operations, framebuffer fetch, geometry and compute shaders, depth clamp,
clip control, primitive restart, BC textures, background compiling, shader binaries, and pipeline cache data.
Framebuffer fetch is kept, in the file's words, "Used as an alternative to dual-source blend on GLES" (L167).
Line and point expansion runs in the vertex shader where the host supports it, otherwise in a geometry shader
(L359-L366; observed),
and [`R2-05`][r205-built] records its Vulkan back end drawing large points as triangles on Adreno (secondary),
so the guest's line and point sizes need not depend on the host's (inference).

PPSSPP's device record covers much the same ground, adding minimum and maximum blending, texture swizzle,
a slow-compiler flag, frame latency, present modes, and the host's provoking vertex
([`thin3d.h`][pp-thin3d] L620-L700; observed).
Its comment there says the OpenGL convention, the last vertex, is what the PSP does (L661).
Eden's host shaders show what a Switch renderer adds: compute decoding of ASTC,
compute un-swizzling of the guest's block-linear textures, conversions between depth and colour formats,
and generated indices for quads and 8-bit indices
([`host_shaders` listing][eden-hs] at `8caacfe`; observed, file names only).
Its settings decode ASTC on the CPU or the GPU and can re-encode it as BC1 or BC3
([`settings.h`][eden-set] L613-L630; [`settings_enums.h`][eden-enum] L132-L133; observed).

Merged, the needs are these (inference from the three projects and [`R2-05`][r205-host]):

1. blending beyond fixed function: dual-source, logic operations, framebuffer fetch, or interlock;
2. depth clamp, depth range, and clip control;
3. the provoking-vertex convention for flat shading;
4. point and line rules, and topologies the host lacks;
5. the guest's texture formats: BC, ASTC, ETC2, and swizzles;
6. compute with storage buffers and atomics;
7. read-back without stalls;
8. shaders generated at run time, with caches;
9. presentation control, and pre-rotation on Android.

### wgpu 31 against those needs

wgpu 31.0.1 defines 82 optional features, 62 native and 20 from WebGPU
([`features.rs`][wgpu-feat]; counted as declared flags, leaving out commented candidates),
against 79 at 30.0.2 in [`R2-05`][r205-crates], which the same count of [that release's file][wgpu-feat30] reproduces.
None gives logic operations, framebuffer fetch, interlock or raster-ordered access, line width, point size,
or provoking-vertex control (searched the file for each; observed), and its blend operations are add, subtract,
reverse subtract, min, and max ([`render.rs`][wgpu-render] L104-L115).
The 31.0.0 changelog adds none of them ([CHANGELOG][wgpu-log]; searched).
The WebGPU draft of 16 November 2026 has none of them among its optional features either
([WebGPU][webgpu]; observed), so the gap follows the standard wgpu mirrors (inference).

| Need | wgpu 31.0.1 | Source |
|---|---|---|
| Dual-source blending | feature: GLES with an extension, Metal, Vulkan, Direct3D 12, WebGPU | L1512-L1527 |
| Logic ops, framebuffer fetch, interlock | none | searched |
| Depth clamp | unclipped depth, a feature on desktops and some mobile chips | L1255-L1269 |
| Last provoking vertex | none; barycentrics on Vulkan, Direct3D 12, and Metal | L1086-L1095 |
| Line and point fill modes | line: not on GLES; point: Vulkan and desktop GL only | L624-L666 |
| BC, ETC2, ASTC | per adapter; BC on desktops and Apple9 with some Apple7 and Apple8 | L1287-L1363 |
| Texture component swizzle | new in 31.0.0; Vulkan, Direct3D 12, Metal; not GL | L1595-L1609 |
| Pipeline cache | Vulkan only | L916-L925 |
| Passthrough native shaders | Vulkan, Direct3D 12, Metal, WebGPU; not GLES | L1067-L1084 |

Lines are of [`features.rs`][wgpu-feat] at `c1581b3` (observed). wgpu always enables primitive restart
for indexed strips ([`render.rs`][wgpu-render] L407-L409), and Metal cannot turn it off
([MoltenVK guide][mvk-guide] L346), so a guest index equal to the restart value must be rewritten (inference).
WebGPU leaves line rasterisation to the implementation, a 1-pixel rectangle or Bresenham's algorithm,
and has no point size, no quads or fans, and no 8-bit indices ([WebGPU][webgpu], 23.2.5; observed).
WGSL's flat modes give the first vertex, or either one at the implementation's choice; none guarantees the last
([WGSL][wgsl], interpolation sampling),
so a PSP renderer reorders vertices or copies the attribute before the draw (inference).

wgpu has no geometry or tessellation stage ([`naga-types`][naga-types] L18-L45; observed).
Its mesh shaders are experimental and translated by naga only for Vulkan
([`features.rs`][wgpu-feat] L1009),
so geometry expansion goes to compute or the CPU (inference). naga reads SPIR-V, WGSL, and GLSL 440 or later,
and writes SPIR-V, MSL, HLSL from Shader Model 5.0, WGSL, and GLSL from 330 and ES 300
([naga README][naga-readme] L14-L32);
it writes no DXIL or AIR, so Direct3D 12 always compiles HLSL through FXC or DXC
and Metal compiles MSL in the driver (inference).
Shaders may be generated at run time in WGSL, SPIR-V, GLSL, or naga's own form behind features
([`wgpu/Cargo.toml`][wgpu-cargo] L112-L121).

Read-back is asynchronous: a mapping completes after the GPU work, on a later submit or poll
([buffer slice page][docs-slice]; observed), so a stall is a renderer's choice, not wgpu's (inference).
Three tiers of limits exist: a default tier set for WebGPU, a downlevel tier for GLES 3.1,
and a WebGL2 tier with no storage buffers and no compute ([`limits.rs`][wgpu-limits] L379-L705; observed).

### Android: the profiles against wgpu and the guests

The profile files settle what [`R3-05`][r305-open] left open. wgpu's Vulkan back end needs four things:
fragment stores and atomics, independent blending, a full 32-bit index, and the storage-buffer storage-class extension
([Vulkan requirements][wgpu-vkreq] L1-L11).
The Android Vulkan Profiles 2021, 2022, and 2025 list all four
([2021][avp21] L18, L32-L35; [2022][avp22] L18, L37-L40; [2025][avp25] L38, L57-L60),
so every device meeting AVP 2021 meets wgpu's floor (calculated by comparing the lists).

The limits do not meet wgpu's defaults (calculated from the files and [`limits.rs`][wgpu-limits]):

| Limit | wgpu default | wgpu downlevel | AVP 2021 and 2022 | AVP 2025 |
|---|---|---|---|---|
| 2D texture size | 8192 | 2048 | 4096 | 4096 |
| Storage buffers per stage | 8 | 4 | 4 | 35 |
| Uniform binding size | 64 KiB | 16 KiB | 16 KiB | 64 KiB |
| Colour attachments | 8 | 4 | 4 | 8 |
| Compute invocations per workgroup | 256 | 256 | 128 | 256 |
| Workgroup storage, bytes | 16384 | 16352 | 16384 | 16384 |

Profile values: [2022][avp22] L70-L133, [2021][avp21] L49-L112, [2025][avp25] L102-L148.
A device at the 2021 or 2022 profile minimum refuses wgpu's default limits,
and fails even the downlevel tier on compute invocations (calculated).
So on Android the renderer asks for limits from the adapter's report,
within a table of its own (inference). jgenesis met the same trap on the desktop:
an upscaling shader crashed past "wgpu's default maximum size" ([jgenesis changelog][jg-log] L169).

For the guests (searched all seven files for each feature):
dual-source blending is in no profile and becomes mandatory only in the requirements
for chipsets launching on Android 17
([Android 17][req17] L51-L52);
logic operations and geometry shaders are in none; depth clamp, wide lines,
and BC textures are not required by AVP 2022 or 2025, which require ASTC LDR and ETC2
([2022][avp22] L35-L51; [2025][avp25] L54-L74; observed).
Vulkan 1.4 sits on 0.67 % of handhelds ([`R3-05`][r305-prof]),
so the Android 17 guarantees reach few devices for years (inference).
Below the profiles, the Vulkan Hardware Database's Android page, for reports of the past year,
gives the share of devices offering each ability: depth clamp 90.51 %, geometry shaders 94.04 %,
dual-source blending 64.63 %, wide lines 55.01 %, logic operations 54.54 %, BC 36.31 %, and ASTC LDR and ETC2 99.93 %
([Android feature coverage][gpuinfo-and]; observed).
These are distinct devices whose owners sent a report, not devices in use, so they show what a query will meet,
not how often (inference).
BC guests, such as Xbox-era and Switch titles, need compute decoding on most phones,
and ASTC guests need it on most desktops, as Eden does (inference).

The requirement files mandate more that wgpu does not surface: Android 16 adds transform feedback
([Android 16][req16] L20, L38);
Android 17 adds present timing, present wait, the FIFO-latest-ready mode, pipeline binaries,
the graphics pipeline library, and the provoking-vertex extension
([Android 17][req17] L9-L33);
Android 18 adds depth clip control and extended dynamic state ([Android 18][req18] L14-L18; observed).
None of these is a wgpu API at 31.0.1 (inference from the features and surface files).

### Apple: Metal, MoltenVK, and KosmicKrisp

wgpu reaches Metal first-class on macOS and iOS through objc2-metal, having dropped the deprecated metal-rs
([wgpu-hal 31.0.1 record][crates-hal]; observed).
What Metal gives that wgpu does not reach is framebuffer fetch,
which is why PPSSPP moved to Metal ([`R3-02`][r302-ios]), and raster order groups, Metal's form of interlock,
which MoltenVK uses for Vulkan's interlock extension "Requires Metal 2.0 and Raster Order Groups."
([MoltenVK guide][mvk-guide] L351-L352).
Metal lacks logic operations ([`R2-05`][r205-host]) and has no point fill mode
([MoltenVK guide][mvk-guide] L348),
and MoltenVK offers the last provoking vertex only with its private-interface option (L386-L387),
which bars an app from Apple's stores ([`R3-02`][r302-gfx]).
So no Metal back end gives a PSP renderer the last vertex in a store build (inference).

Metal binary archives store compiled pipelines, from iOS 14.0 and macOS 11.0
([`MTLBinaryArchive`][apple-archive]; observed),
and depth clip mode is on the encoder from iOS 11.0
([depth clip mode][apple-clip]; observed); wgpu surfaces neither the archive nor a Metal pipeline cache.
Apple marks OpenGL ES deprecated since iOS 12.0 and from visionOS 1.0 ([OpenGL ES data][apple-gles]; observed).

Vulkan on Apple goes through a translator to MSL either way.
MoltenVK, deprecated by Khronos, released v1.4.2 on 2026-07-24
([releases][mvk-rel]; observed)
and holds 416 open issues and pull requests ([repository record][mvk-api], GitHub API, 2026-12-07; counted).
KosmicKrisp is "a Vulkan conformant implementation for macOS on Apple Silicon hardware", built on Metal 4,
so macOS 26 or later, with no iOS support yet ([KosmicKrisp][kk]), and it first shipped in Mesa 26.0.0
([Mesa 26.0.0][mesa26]; observed).
So iOS has no maintained Vulkan route,
and a Vulkan-only renderer would reach older Macs and every iPhone only through a deprecated layer
(inference, with [`R3-12`][r312-mac]).

### Windows, Linux, and the web

On Windows wgpu reaches Direct3D 12 and Vulkan first-class, and OpenGL best effort,
with ANGLE an opt-in OpenGL route since 31.0.0 ([README][wgpu-readme] L66-L80; [CHANGELOG][wgpu-log] L291; observed).
Since 29.0.0 an app can ship a newer Direct3D 12 runtime than the system through the Agility SDK (L1124-L1130),
and since 31.0.0 Vulkan can present through a DXGI swap chain, default off,
which the changelog says gives more control over frame pacing (L183-L205; observed).
Patch releases 26.0.6 and 27.0.4 worked around poor FIFO pacing on AMD and NVIDIA under Windows,
whose drivers present through an implicit DXGI swap chain (L1744, L2031; observed).
Microsoft's Direct3D 12 guide, dated 2026-09-10, still frames the API for Windows 10
([Direct3D 12 guide][ms-d3d12]; observed).
jgenesis 0.11.2 made Direct3D 12 its automatic choice over Vulkan on Windows,
to avoid wrong colours with AMD GPUs on Vulkan, from a bug its changelog places in either wgpu or AMD's drivers
([jgenesis changelog][jg-log] L262-L268).

On Linux, Vulkan is first-class and OpenGL ES 3.0 best effort ([`R3-07`][r307-wgpu]).
On the web wgpu targets WebGPU, which needs a secure context, and WebGL2,
which "is still missing some features compared to the native and WebGPU backends" ([web page][wgpu-web] L1-L45).
The GL path has the weakest record: jgenesis removed it in 0.12.0
because it "lacks features compared to the Vulkan/DX12/WebGPU backends"
([jgenesis changelog][jg-log] L233),
and TetaNES 0.18.0 of 2026-11-20 first passed the display handle "so the GL fallback can draw"
([TetaNES changelog][teta-log] L107), so it did not draw before (inference).

### Presentation, pacing, and pipeline caches

wgpu's present modes and its frame-latency hint are as [`R2-07`][r207-hosts] records;
at 31.0.1 the hint sets the swap-chain length on Vulkan and Metal, the maximum latency on Direct3D 12,
and nothing on OpenGL ([`surface.rs`][wgpu-surface] L835-L866; observed).
No present-wait, scheduled-present, or presentation-timing call exists (same file, searched).
The tracking issue for these has been open since 2022-07-10 and was last updated 2026-10-08
([issue 2869][wgpu-2869]); its first line reads "I'm working on frame pacing and we need some help from the api."
Google's display-timing extension is enabled whenever present, but reachable only through wgpu-hal
([CHANGELOG][wgpu-log] L363; [pull request 6149][wgpu-6149]; observed),
and the author of that change wrote that it could not be tested automatically, having no tests on Android.
So pacing beyond the present mode is the shell's job on iOS ([`R3-02`][r302-rec]) and work beneath wgpu elsewhere.

The pipeline cache works only on Vulkan, and wgpu's page warns that "on some platforms, especially Android,
drivers leave this to the application to implement" ([pipeline cache page][docs-pc]).
It suggests keeping a cache everywhere or only on Android, writing it atomically,
and regenerating after updates since there is no way to shrink it.
Requests for Direct3D 12 and Metal caches are open ([issue 8526][wgpu-8526]; observed).
Pipeline creation is synchronous on native:
an open pull request adds an asynchronous call that on native returns a finished result,
with background compilation "Not included" ([pull request 10438][wgpu-10438]).
So background compilation stays on Rustalgia's worker threads, as [`R2-05`][r205-rec] plans (inference).

### Escape hatches below wgpu

Four routes reach what wgpu does not expose, each read in wgpu's own documents:

- **Passthrough shaders** carry native shader code that wgpu does not parse, on Vulkan, Direct3D 12, Metal, and WebGPU,
  not GLES ([`features.rs`][wgpu-feat] L1067-L1084).
  They reach a shader-language ability, such as framebuffer fetch in MSL, but not the pipeline state that goes with it
  (inference; not tested).
- **A Vulkan device hook**, since 26.0.0,
  lets an app add extensions and feature structures before wgpu-hal creates the device, then wrap it as a wgpu device
  ([CHANGELOG][wgpu-log] L2105-L2142).
  A logic operation could be enabled this way, but wgpu's pipelines would not set it,
  so it means raw Vulkan pipelines beside wgpu's (inference).
- **Raw swap-chain access** through wgpu-hal, as the display-timing change used ([pull request 6149][wgpu-6149]).
- **An app-made Vulkan instance** can be adopted by wgpu-hal: the app passes its loader entry, the instance,
  its API version, the Android SDK version, and the enabled extensions ([hal instance page][docs-hal-inst]; observed).
  So a driver loaded by libadrenotools could be wrapped this way
  (inference; that ash can build its entry from any procedure-address function is from memory),
  which answers [`R3-05`][r305-rec]'s question in principle; no one was found doing it on Android.

wgpu's Vulkan reach is bounded by ash 0.38.0, whose headers are Vulkan 1.3.281 of 2024
([wgpu-hal 31.0.1 record][crates-hal]; [crates.io][crates-ash]; inference).

### The lower-level and alternative crates

| Crate | Hosts | Newest release | State on 2026-12-07 |
|---|---|---|---|
| ash | Vulkan hosts; Apple through a translator | 0.38.0, 2024-04-01 | master at Vulkan 1.4.352, unreleased |
| vulkano | Windows, Linux; Apple through MoltenVK | 0.35.2, 2025-08-16 | master active; no Android set-up |
| objc2-metal | Apple, Metal 4 included | 0.3.2, 2025-10-04 | wgpu depends on it |
| metal (metal-rs) | Apple | 0.33.0, 2025-12-17 | deprecated by its README |
| windows | Windows: C-style, COM, and WinRT APIs | 0.101.0, 2026-11-30 | Microsoft's; wgpu-hal still on 0.62 |
| glow | GL, GLES, WebGL | 0.18.0, 2026-07-09 | one maintainer's account |
| glutin | GL contexts; no iOS (from memory) | 0.32.3, 2025-04-30 | Apache-2.0 only |
| miniquad | six hosts; GL and Metal only | 0.4.11, 2026-06-03 | light layer; high-end APIs a non-goal |
| rend3 | through wgpu | 0.3.0, 2022-02-12 | archived |

Sources by row: [ash README][ash-readme], [`Cargo.toml`][ash-cargo] L3, and [crates.io][crates-ash];
[vulkano README][vulkano] L18-L181; [objc2-metal][docs-objc2]; [metal-rs README][metal-rs] L3-L7;
[windows-rs][windows-rs] and [crates.io][crates-win]; [glow][glow]; [glutin][glutin];
[miniquad README][miniquad] L13-L20 and L163-L179; [rend3][rend3]
(all observed); every release and date from crates.io's record of each crate (observed).

ash has no validation and calls everything unsafe ([ash README][ash-readme] L19).
A collaborator said in 2025 that the volunteer project will release "as soon as our limited resources permit",
bundling breaking changes ([ash issue 1001][ash-1001]),
and a 2025-12-15 request for a date was closed as a duplicate. vulkano checks usage at run time
and manages synchronisation itself, and its README says none of the Rust graphics projects it compares,
wgpu and vulkano included, has reached a stable release
([vulkano README][vulkano] L18-L56; observed);
those checks cost CPU time per command in a state-heavy renderer (inference). objc2-metal leaves many calls
that take buffers, textures, or offsets unsafe ([objc2-metal][docs-objc2]; observed).
Since wgpu-hal 31 requires windows 0.62 and the current release is 0.101,
using the crate beside wgpu means two versions or waiting
(inference from the two records).
femtovg draws 2D vectors on GL, GLES, and wgpu ([femtovg][femtovg]),
a user-interface renderer for [`R4-07`][n407] rather than an emulator back end, as is miniquad (inference).

SDL 3's GPU API, on Vulkan, Direct3D 12, Metal, and WebGPU with no GLES, has no dual-source blend factor
([blend factors][sdl-blend]; observed)
and no logic operation: the wiki's pages for the blend state, colour-target description, target information,
and pipeline creation name none ([blend state][sdl-bstate] and the three pages beside it; searched),
and its overview says the API is built so apps need not query features,
and is not meant for those that need features with limited hardware support ([SDL GPU][sdl-gpu]; observed).
It also enables depth clamping on Direct3D 12 even when clipping is asked for ([rasteriser state][sdl-rast]).
By its own statement it does not fit exact emulation (inference).
Bevy's renderer 0.20.1 sits one wgpu major behind and brings Bevy's engine with it ([`R3-09`][r309-crates]).

### How wgpu is tested

wgpu checks and lints about twenty targets on each change, iOS, visionOS, Android, and OpenHarmony among them,
but runs no GPU code on them ([`ci.yml`][wgpu-ci] L83-L213, L276-L367; observed).
GPU tests run on Linux with Mesa's lavapipe, on Windows with WARP and Mesa's software Vulkan,
and on macOS with the runner's own Metal device ([`ci.yml`][wgpu-ci] L706-L738; [Mesa action][wgpu-mesa] L31-L76).
That the macOS device is a virtual GPU is from memory.
So no wgpu CI test runs on an NVIDIA, AMD, Intel, Adreno, Mali, PowerVR, or iPhone GPU (inference),
and Windows hosts that stall are detected and retried ([`ci.yml`][wgpu-ci] L747-L749, L839-L910).
The test harness runs each GPU test on every adapter present, checks validation layers on Vulkan, Direct3D 12,
and Metal, and records expected failures for driver or wgpu bugs ([testing guide][wgpu-testing] L50-L256; observed).

The W3C's WebGPU conformance suite runs on every pull request and daily, in nine jobs:
three suites on Direct3D 12 through WARP, Metal, and Vulkan through lavapipe, and none on GLES, Android, or iOS
([`cts.yml`][wgpu-cts] L3-L8, L36-L178; counted).
The expected-failure list holds 132 selectors,
and its header warns that many entries were filled in by an AI assistant and may be wrong
([`fail.lst`][wgpu-fail] L1-L8; observed).

On the tracker, 102 open issues carry the Vulkan label, 66 Metal, 64 Direct3D 12, 68 GLES, 47 external driver bugs,
and 4 each Android and iOS ([issue search][wgpu-issues], 2026-12-08 UTC; counted).
Labels are sparse, so these undercount (inference).
Of 125 driver-bug issues, NVIDIA appears in 43, AMD 34, Android 11, Adreno 6, and Mali 3
(keyword search; counted),
which fits a desktop-heavy user base, while emulators' own lists put most workarounds on mobile drivers
([`R3-05`][r305-bugs]; inference).
ash installs only the Vulkan loader ([ash CI][ash-ci] L27-L89); vulkano runs its tests on a self-hosted Windows runner,
Linux, and macOS, with no Android or iOS job ([vulkano CI][vulkano-ci] L17-L144; observed).

Bevy screenshots its examples on macOS Metal, Linux Vulkan, and Windows Direct3D 12, and only builds for mobile
([example runs][bevy-ex] L8-L315; [validation jobs][bevy-val] L27-L159; observed).
It added a daily job on real Android and iOS devices in 0.11
([Bevy 0.11][bevy-11])
and removed it on 2025-01-05 because the "Daily mobile job has been failing for a long time" and was hard to fix
and to watch ([pull request 17163][bevy-17163]).

### Releases, churn, and who ships on wgpu

Eight major releases appeared between 2024-12-07 and 2026-12-07, from v24.0.0 on 2025-01-15 to v31.0.0 on 2026-12-04,
with 25 patch releases and one minor ([releases][wgpu-rel]; counted).
The mean gap between majors is about 98 days, and the last two, 105 and 156 days by the changelog's dates,
both exceed the README's promise of a breaking version every three months ([README][wgpu-readme] L114; calculated).
Each major lists three to ten headed changes, 64 in all
([CHANGELOG][wgpu-log]; counted as the headings under each "Major changes", v24's ending at its feature list),
among them a new surface-acquire result in v29, a new submit result in v31,
and Metal surfaces reporting premultiplied alpha in v31 (L68, L142, L999; observed).
Patches continue on the previous major for a while (observed).
About 1,714 commits reached trunk in the year to 2026-12-05, from a contributors list of 407 entries
([commits][wgpu-commits] and [contributors][wgpu-contrib], GitHub API; counted).

The README says wgpu "serves as the core of the WebGPU integration in Firefox, Servo, and Deno"
([README][wgpu-readme] L10), and ties its minimum Rust version, 1.87, to those of Firefox and Servo (L100-L121).
Firefox shipped WebGPU, built on wgpu, on Windows in version 141, saying other platforms would follow when robust
([Mozilla graphics blog][moz-141]), and later on Apple-silicon Macs, not Linux or Android ([`R3-12`][r312-web]).
Zed draws through wgpu 31.0.1 on Linux and the web
([`gpui_platform`][zed-plat] L73-L90; [`gpui_wgpu`][zed-wgpu] L44-L60; [`gpui_web`][zed-web] L30;
[root manifest][zed-root] L1021; observed), uses Direct3D 11 by default on Windows
([`gpui_windows`][zed-win] L16-L18),
and on macOS a platform crate whose Apple layer depends on objc2-metal, not wgpu
([`gpui_macos`][zed-mac] L38; [`gpui_apple`][zed-apple] L48; observed), so its own Metal renderer (inference).
Ruffle's desktop player draws through wgpu ([Ruffle README][ruffle] L141).
No product evidence for wgpu on Android phones at scale was found (searched the sources above; inference).

The Rust emulators' trouble with wgpu was API churn and GUI bindings forked to keep step ([`R1-67`][r67-comp]),
the GL path, one colour bug on AMD under Vulkan, WebGPU in the browser, and default limits
([TetaNES changelog][teta-log] L107, L472, L637; [jgenesis changelog][jg-log] L169, L230-L268).
None records patching wgpu itself (searched both changelogs for "wgpu", "fork", and "upstream"),
and none ships wgpu on Android or iOS ([`R1-92`][r192-host]).

### Corrections to approved notes

- [`R2-05`][r205-host], the table of host abilities: the Vulkan cell for framebuffer fetch, "not read",
  is the rasterization-order attachment access extension,
  which lets a fragment read the attachments it writes in rasterisation order ([Khronos][vk-roaa]);
  the Metal cell for interlock, "not read", is raster order groups ([MoltenVK guide][mvk-guide] L351-L352).
- [`R3-05`][r305-wgpu]: every AVP 2021 or later device meets wgpu's four Vulkan requirements,
  and the profiles require neither dual-source blending, logic operations, geometry shaders,
  nor depth clamp ([Android](#android-the-profiles-against-wgpu-and-the-guests)).
- [`R3-02`][r302-gfx]: BC textures come from Apple9 by Apple's tables, and from some Apple7 and Apple8 devices by
  wgpu's feature notes ([`features.rs`][wgpu-feat] L1287-L1306), so below Apple9 BC is a query.

## Options and trade-offs

The options differ in which library draws on each host; options 1 and 4 can combine, as can 2 and 4.

### 1. wgpu everywhere

- **What:** one renderer per system on wgpu, over Direct3D 12 or Vulkan on Windows, Vulkan on Linux and Android,
  Metal on Apple, WebGPU or WebGL2 on the web, and GLES 3.1 as Android's fallback,
  behind Rustalgia's own record of required abilities.
- **Costs:** no logic operations, framebuffer fetch, interlock, geometry stage, or last provoking vertex on any host;
  a pipeline cache on Vulkan only; no present timing; no pre-rotation on Android ([`R3-05`][r305-surf]);
  no vendor or phone GPU in CI, only software GPUs and a hosted Mac runner; a major release about every 98 days
  ([wgpu 31](#wgpu-31-against-those-needs); [testing](#how-wgpu-is-tested);
  [releases](#releases-churn-and-who-ships-on-wgpu)).
- **Gains:** one code path on six hosts; driver fixes made once for every user;
  the WebGPU conformance suite on three desktop back ends; a browser vendor among its users; MIT
  or Apache-2.0 ([`R0-03`][r003-deps]).
- **Used by:** Lazuli and four of six Rust emulators on desktops
  ([`R2-05`][r205-crates]; secondary); Firefox; Zed on Linux and the web.

### 2. wgpu, with a native Metal back end on Apple

- **What:** option 1 elsewhere, and a second renderer per system on Metal through objc2-metal on macOS and iOS.
- **Costs:** a second renderer for each system, with its own shaders and bug table,
  as the C++ emulators carry ([`R2-05`][r205-built]); unsafe calls through objc2-metal;
  Metal still lacks logic operations and, in a store build, the last vertex
  ([Apple](#apple-metal-moltenvk-and-kosmickrisp)).
- **Gains:** framebuffer fetch, the reason PPSSPP moved, and raster order groups; binary archives for a pipeline cache;
  direct control of the layer and display link ([`R3-02`][r302-metal]).
- **Used by:** PPSSPP on iOS ([`R3-02`][r302-ios]); Zed on macOS, outside emulation, through its own platform crate
  ([who ships on wgpu](#releases-churn-and-who-ships-on-wgpu); inference).

### 3. Native back ends per host behind Rustalgia's own trait

- **What:** Rustalgia's own interface over Vulkan through ash, Metal through objc2-metal,
  Direct3D 12 through the windows crate, and a GLES path through glow, with no wgpu.
- **Costs:** four back ends, each unsafe and unvalidated; ash unreleased since 2024 and maintained by volunteers;
  a GL path that two Rust emulators found weakest; every driver bug Rustalgia's own
  ([lower-level crates](#the-lower-level-and-alternative-crates)).
  No native API has every ability either: Metal lacks logic operations; Direct3D's leading vertex,
  which carries the primitive's constant data, is its first
  ([primitive topologies][ms-topo], updated 2025-05-12),
  and that it has no switch to the last is from memory; Android guarantees none of them,
  and from Android 17 chipsets requires only dual-source blending and the provoking-vertex extension,
  never logic operations ([Android 17][req17] L33, L52).
- **Gains:** every extension the driver offers: logic operations, interlock, ordered attachment access,
  pipeline libraries and binaries, present timing, and pre-rotation.
- **Used by:** Dolphin, PCSX2, DuckStation, and PPSSPP in C++
  ([`R2-05`][r205-built]; secondary); no Rust emulator studied.

### 4. wgpu plus a software renderer

- **What:** option 1, with the software renderer per 3D system that [`R2-05`][r205-rec] recommends as reference,
  test oracle, and fallback for any host whose GPU path is refused or denied.
- **Costs:** a second renderer per system, though one [`R2-05`][r205-rec] already plans;
  phone speed of software rendering for the later systems is unmeasured.
- **Gains:** a path on every device, GL-only and software-Vulkan devices included;
  an oracle for frame comparison on CI's software GPUs; bit-exact frames across hosts for [`R5-06`][ph5] (inference);
  a way out of the GL path's weakness.
- **Used by:** PPSSPP, Azahar, melonDS, PCSX2, DuckStation, and Dolphin keep a software renderer
  ([`R2-05`][r205-soft]; secondary);
  [`R2-04`][r204-speed] records TetaNES's published timings of software rendering in Rust for the 2D systems.

| Option | Renderers per system | Abilities beyond WebGPU | Hosts with a path | Main standing cost |
|---|---|---|---|---|
| 1. wgpu everywhere | one | through escape hatches | all six | upgrades per major |
| 2. Native Metal on Apple | two | framebuffer fetch on Apple | all six | a second renderer |
| 3. Native per host | four | all the driver offers | all six | four back ends and their bugs |
| 4. wgpu plus software | two, one planned | as option 1 | every device | software speed on phones |

The ratings are inferences from the options above.

### Recommendation

The evidence favours option 4, which is option 1 with [`R2-05`][r205-rec]'s software renderer kept,
for the owner to decide; the ADR on graphics records it.

- **Library per host:** wgpu 31, pinned to one major and upgraded once per major.
  Windows: Direct3D 12 first, Vulkan second, no OpenGL ([`R3-08`][r308-rec]).
  Linux: Vulkan, with GLES best effort only behind its own tests. macOS and iOS: Metal, never MoltenVK or KosmicKrisp.
  Android: Vulkan at the floor below, GLES 3.1 through wgpu as fallback ([`R3-05`][r305-rec]).
  Web: WebGPU, then WebGL2 for systems that need no compute ([`R3-12`][r312-web]).
  Every host: the software renderer as reference and last resort.
- **Minimum feature set:** Vulkan 1.1 with AVP 2022, Metal on the Apple6 floor of [`R3-02`][r302-rec], Direct3D 12,
  or GLES 3.1; compute with storage buffers; and limits from Rustalgia's own table at the AVP 2022 values:
  2D textures of 4096, 4 storage buffers per stage, 16 KiB uniform bindings, 4 colour attachments,
  and 128 compute invocations per workgroup, raised only where the adapter reports more.
  Dual-source blending, unclipped depth, BC, ETC2, ASTC, line fill, texture swizzle,
  and the pipeline cache are queried at run time; logic operations, framebuffer fetch, interlock, geometry shaders,
  wide lines, and the last vertex are never assumed.
- **Escape hatch for missing features:** first a fallback in shaders or compute for every queried ability:
  blend approximation with dual-source output, compute rasterising, compute texture decoding, vertex expansion,
  and vertex reordering (inference: the compute rasteriser from [`R2-05`][r205-rec],
  the rest from [wgpu 31](#wgpu-31-against-those-needs) and Eden's host shaders).
  Then passthrough shaders, then the Vulkan device hook with raw pipelines beside wgpu at wgpu-hal's ash version,
  and a Metal path through objc2-metal only if a spike shows that compute is too slow for a named system.
  Each opens per host and per system, never as a second full stack.
- **Tested where:** frame comparison against the software renderer on CI's lavapipe, WARP, and macOS runners,
  as wgpu and Bevy do; the GLES path with tests of its own, since no conformance job covers it; and on devices,
  [`R4-11`][r411-rec]'s route of an Adreno, a Mali, a PowerVR, and an Xclipse phone and an iPhone,
  to which this note adds an Android 17 launch device, an iPhone at the Apple6 floor beside a current one,
  and desktops with AMD, NVIDIA, and Intel on both Windows APIs
  (inference from [testing](#how-wgpu-is-tested), jgenesis's AMD bug, and [`R3-05`][r305-impl]).

The reasons: no library gives every host the exact-blending abilities, so fallbacks are needed under any option,
and wgpu then costs one GPU renderer where the others cost two to four; its gaps on Android are limits and presentation,
which a table of Rustalgia's own and the hal layer meet, and pre-rotation,
left to the compositor at a cost that [`R3-05`][r305-open] asks phase 5 to measure;
the native libraries are the ones wgpu already uses, or weaker in upkeep or host reach;
and the software renderer gives the oracle that wgpu's software-GPU CI needs to catch Rustalgia's own regressions
(inference from the findings).

## Implications for Rustalgia

- **The ADR on graphics** takes the [Recommendation](#recommendation): the library per host, the floor and limit table,
  the queried abilities with their fallbacks, the order of escape hatches,
  the rule that a native path opens only on a measured gap, and one wgpu upgrade per major, about four a year
  (calculated from the 98-day mean).
  Rustalgia's ability record, filled from wgpu's features and limits at run time,
  is the seam each system's renderer is written against
  ([What an emulator renderer asks](#what-an-emulator-renderer-asks-of-the-library)).
- **[`R4-11`][r411-rec], devices and CI,** has settled its device route and frame tests on Mesa or WARP;
  as a follow-up for it, this note adds an Android 17 launch device, an iPhone at the Apple6 floor beside a current one,
  and AMD, NVIDIA, and Intel desktops on both Windows APIs ([Recommendation](#recommendation)).
  Bevy's removed job shows that a device job needs an owner and a visible result,
  and wgpu's CI will not catch Adreno or Mali regressions ([testing](#how-wgpu-is-tested); inference).
- **[`R5-01`][ph5], the phone spike,** draws through wgpu from a SurfaceView and a Metal layer owned by the shells,
  keeps pacing in the shell on iOS, and tests
  whether wgpu-hal can adopt a Vulkan instance from a driver loaded by libadrenotools
  ([escape hatches](#escape-hatches-below-wgpu)).
- **[`R5-06`][ph5], identical frames on four hosts,** compares the software renderer's frames, not the GPU path's:
  WebGPU leaves line rasterisation open and flat shading's vertex partly open, so GPU frames can differ by host
  (inference from [wgpu 31](#wgpu-31-against-those-needs)).
- **[`R5-07`][ph5], the recompiler on an iPhone,** measures with the wgpu Metal renderer running,
  since the CPU time left for an interpreter depends on it (inference).
- **[`R5-08`][ph5], binary size on Android,** compares wgpu with Vulkan and GLES, naga linked, against ash with glow,
  both at wgpu-hal's versions; and [`R4-13`][n413] takes the unsafe code each escape hatch adds
  ([lower-level crates](#the-lower-level-and-alternative-crates)).

## Open questions

- Can wgpu-hal drive a Vulkan driver loaded by libadrenotools on a real phone?
  The documents allow it in principle; only a run in [`R5-01`][ph5] answers it.
- How fast are compute rasterising, compute texture decoding, and the software renderer on the floor devices?
  Only a run answers it, in [phase 5][ph5], as [`R2-05`][r205-open] also asks.

## Sources

Every outside source was read on 2026-12-07, GitHub counts and issue states on 2026-12-07 and 2026-12-08 UTC;
a commit in an address fixes its version, and other versions are given here or at the point of use.

- Notes of this repository: [`R0-03`][r003-deps], [`R1-62`][r62-video], [`R1-67`][r67-comp], [`R1-92`][r192-host],
  [`R2-04`][r204-screen], [`R2-05`][r205-crates], [`R2-07`][r207-hosts], [`R2-10`][r210-frames], [`R3-02`][r302-gfx],
  [`R3-05`][r305-wgpu], [`R3-07`][r307-wgpu], [`R3-08`][r308-gfx], [`R3-09`][r309-crates], [`R3-12`][r312-web],
  [`R4-10`][r410-gate], and [`R4-11`][r411-rec]; the [register][reg] and [ADR 0006][adr6].
- wgpu at `c1581b3` (31.0.1): [README][wgpu-readme], [CHANGELOG][wgpu-log], [`features.rs`][wgpu-feat],
  [`limits.rs`][wgpu-limits], [`surface.rs`][wgpu-surface], [`render.rs`][wgpu-render], [`Cargo.toml`][wgpu-cargo],
  [Vulkan requirements][wgpu-vkreq], [web page][wgpu-web], [naga README][naga-readme], and [`naga-types`][naga-types].
  At `b5241ea`: [`ci.yml`][wgpu-ci], [`cts.yml`][wgpu-cts], [Mesa action][wgpu-mesa], [testing guide][wgpu-testing],
  and [`fail.lst`][wgpu-fail].
  [Releases][wgpu-rel], [issue 2869][wgpu-2869], [issue 8526][wgpu-8526], [pull request 6149][wgpu-6149],
  [pull request 10438][wgpu-10438], and the [issue search][wgpu-issues]; [`features.rs`][wgpu-feat30] at v30.0.2.
  GitHub API on 2026-12-07: trunk [commits][wgpu-commits] and [contributors][wgpu-contrib] of wgpu,
  and MoltenVK's [repository record][mvk-api] for its open count.
- docs.rs: wgpu 31.0.1 [pipeline cache][docs-pc] and [buffer slice][docs-slice] pages;
  wgpu-hal 31.0.1 [Vulkan instance][docs-hal-inst]; [objc2-metal][docs-objc2] 0.3.2. crates.io:
  [wgpu-hal 31.0.1][crates-hal], [ash][crates-ash], [windows][crates-win],
  and the records of the other crates in the table of alternatives.
  The Vulkan Hardware Database: [Android feature coverage][gpuinfo-and], past year, data under CC BY 4.0.
- Khronos: Vulkan-Profiles at `737b35a8`, [AVP 2021][avp21], [AVP 2022][avp22], [AVP 2025][avp25],
  and the requirements for [Android 16][req16], [Android 17][req17], and [Android 18][req18];
  the [rasterization-order attachment access][vk-roaa] page
  (modified 2026-01-16); the MoltenVK [user guide][mvk-guide] at `5189f8d` and [releases][mvk-rel].
- W3C: [WebGPU][webgpu] (draft of 2026-11-16) and [WGSL][wgsl] (draft of 2026-11-28).
- Apple, documentation data: [`MTLBinaryArchive`][apple-archive], [depth clip mode][apple-clip],
  and [OpenGL ES][apple-gles].
  Microsoft Learn: the [Direct3D 12 guide][ms-d3d12] (2026-09-10) and [primitive topologies][ms-topo] (2025-05-12).
- Mesa: [KosmicKrisp][kk] (latest documentation) and [26.0.0 release notes][mesa26].
- Other tier, pinned: [ash README][ash-readme], [`Cargo.toml`][ash-cargo], and [CI][ash-ci] at `80e5856`,
  and [issue 1001][ash-1001]; [vulkano README][vulkano] and [CI][vulkano-ci] at `697ed6d`;
  [metal-rs README][metal-rs] at `e47bc88`; [miniquad README][miniquad] at `39c928f`;
  Bevy [example runs][bevy-ex] and [validation jobs][bevy-val] at `73e0dab`, [Bevy 0.11][bevy-11],
  and [pull request 17163][bevy-17163]; Zed [`gpui_platform`][zed-plat], [`gpui_wgpu`][zed-wgpu], [`gpui_web`][zed-web],
  [`gpui_windows`][zed-win], [`gpui_macos`][zed-mac], [`gpui_apple`][zed-apple],
  and [root manifest][zed-root] at `2783611`; the [Mozilla graphics blog][moz-141] post of 2025-07-15; SDL's wiki:
  [GPU][sdl-gpu], [blend factors][sdl-blend], [blend state][sdl-bstate], and [rasteriser state][sdl-rast].
- Open tier, pinned: Dolphin [`VideoConfig.h`][dol-vc] at `44a1e00`, PPSSPP [`thin3d.h`][pp-thin3d] at `1cd06ff`,
  Eden [`settings.h`][eden-set], [`settings_enums.h`][eden-enum],
  and the [`host_shaders` listing][eden-hs] at `8caacfe`, the [TetaNES changelog][teta-log] at `f90064a`,
  and the [jgenesis changelog][jg-log] at `2dea1d2`.
- Prose of sources proposed for the register, READMEs on default branches,
  fixed by blob because the guard refuses the commit lists of unregistered repositories: [windows-rs][windows-rs]
  (`f8782aa`), [glow][glow] (`9dd7aca`), [glutin][glutin] (`2473be5`), [rend3][rend3] (`a19de07`), [femtovg][femtovg]
  (`5ddcab2`), and [Ruffle][ruffle] (`ba973c6b8d79203d0b11fbe5b4b8a7fc0dd3b211`).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r003-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r62-video]: ../../emulators/multi-system/R1-62-jgenesis.md#video
[r67-comp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r192-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r204-screen]: ../techniques/R2-04-video-2d.md#from-frame-to-screen
[r204-speed]: ../techniques/R2-04-video-2d.md#speed-of-software-rendering-in-rust
[r205-built]: ../techniques/R2-05-video-3d.md#how-the-studied-renderers-are-built
[r205-host]: ../techniques/R2-05-video-3d.md#host-apis-and-what-they-can-express
[r205-crates]: ../techniques/R2-05-video-3d.md#rust-graphics-crates
[r205-soft]: ../techniques/R2-05-video-3d.md#software-renderer-first-gpu-path-later
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r205-open]: ../techniques/R2-05-video-3d.md#open-questions
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-rec]: ../techniques/R2-07-sync-and-latency.md#recommendation
[r210-frames]: ../techniques/R2-10-core-and-frontend.md#frames-audio-and-input
[r302-gfx]: ../hosts/R3-02-ios-platform.md#graphics-metal-its-families-and-the-layers-over-it
[r302-ios]: ../hosts/R3-02-ios-platform.md#what-the-ios-emulators-do
[r302-metal]: ../hosts/R3-02-ios-platform.md#metal-directly
[r302-wgpu]: ../hosts/R3-02-ios-platform.md#wgpu-on-its-metal-back-end
[r302-rec]: ../hosts/R3-02-ios-platform.md#recommendation
[r305-prof]: ../hosts/R3-05-android-graphics.md#profiles-and-device-share
[r305-bugs]: ../hosts/R3-05-android-graphics.md#the-bugs-emulators-work-around
[r305-wgpu]: ../hosts/R3-05-android-graphics.md#wgpu-and-other-rust-stacks-on-android
[r305-rec]: ../hosts/R3-05-android-graphics.md#recommendation
[r305-impl]: ../hosts/R3-05-android-graphics.md#implications-for-rustalgia
[r305-open]: ../hosts/R3-05-android-graphics.md#open-questions
[r307-wgpu]: ../hosts/R3-07-linux-platform.md#what-winit-sdl-3-wgpu-and-cpal-cover-on-linux
[r308-gfx]: ../hosts/R3-08-windows-platform.md#graphics-apis-and-drivers
[r308-rec]: ../hosts/R3-08-windows-platform.md#recommendation
[r309-crates]: ../hosts/R3-09-cross-platform-layers.md#the-rust-crates-service-by-service
[r312-mac]: ../hosts/R3-12-other-hosts.md#macos-graphics-executable-memory-signing-and-stores
[r312-web]: ../hosts/R3-12-other-hosts.md#the-web-graphics-audio-files-and-generated-code
[r410-gate]: R4-10-testing.md#what-gates-a-merge
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/README.md
[wgpu-log]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/CHANGELOG.md
[wgpu-feat]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-types/src/features.rs
[wgpu-limits]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-types/src/limits.rs
[wgpu-surface]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-types/src/surface.rs
[wgpu-render]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-types/src/render.rs
[wgpu-cargo]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu/Cargo.toml
[wgpu-vkreq]:
https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu/src/documentation/platforms/vulkan_requirements.rs
[wgpu-web]:
  https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu/src/documentation/platforms/web.rs
[naga-readme]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/naga/README.md
[naga-types]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/naga-types/src/lib.rs
[wgpu-ci]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/workflows/ci.yml
[wgpu-cts]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/workflows/cts.yml
[wgpu-mesa]:
  https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/actions/install-mesa/action.yml
[wgpu-testing]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/docs/testing.md
[wgpu-fail]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/cts_runner/fail.lst
[wgpu-rel]: https://github.com/gfx-rs/wgpu/releases
[wgpu-2869]: https://github.com/gfx-rs/wgpu/issues/2869
[wgpu-8526]: https://github.com/gfx-rs/wgpu/issues/8526
[wgpu-6149]: https://github.com/gfx-rs/wgpu/pull/6149
[wgpu-10438]: https://github.com/gfx-rs/wgpu/pull/10438
[wgpu-issues]: https://github.com/gfx-rs/wgpu/issues?q=label%3A%22external%3A%20driver-bug%22
[docs-pc]: https://docs.rs/wgpu/31.0.1/wgpu/struct.PipelineCache.html
[docs-slice]: https://docs.rs/wgpu/31.0.1/wgpu/struct.BufferSlice.html
[docs-hal-inst]: https://docs.rs/wgpu-hal/31.0.1/wgpu_hal/vulkan/struct.Instance.html
[docs-objc2]: https://docs.rs/objc2-metal/0.3.2/objc2_metal/
[crates-hal]: https://crates.io/crates/wgpu-hal/31.0.1
[crates-ash]: https://crates.io/crates/ash
[crates-win]: https://crates.io/crates/windows
[avp21]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_vulkan_profile_2021.json
[avp22]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_vulkan_profile_2022.json
[avp25]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_vulkan_profile_2025.json
[req16]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_16_requirements.json
[req17]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_17_requirements.json
[req18]:
https://github.com/KhronosGroup/Vulkan-Profiles/blob/737b35a8fc91f57a752928f210435da7f199bec9/profiles/Android/VP_ANDROID_18_requirements.json
[vk-roaa]:
  https://registry.khronos.org/vulkan/specs/latest/man/html/VK_EXT_rasterization_order_attachment_access.html
[mvk-guide]:
https://github.com/KhronosGroup/MoltenVK/blob/5189f8de86ec365860f63bf1da736815cfaea5cd/Docs/MoltenVK_Runtime_UserGuide.md
[mvk-rel]: https://github.com/KhronosGroup/MoltenVK/releases
[webgpu]: https://www.w3.org/TR/2026/CRD-webgpu-20261116/
[wgsl]: https://www.w3.org/TR/2026/CRD-WGSL-20261128/
[apple-archive]: https://developer.apple.com/documentation/metal/mtlbinaryarchive
[apple-clip]: https://developer.apple.com/documentation/metal/mtlrendercommandencoder/setdepthclipmode(_:)
[apple-gles]: https://developer.apple.com/tutorials/data/documentation/opengles.json
[ms-d3d12]: https://learn.microsoft.com/en-us/windows/win32/direct3d12/directx-12-programming-guide
[kk]: https://docs.mesa3d.org/drivers/kosmickrisp.html
[mesa26]: https://docs.mesa3d.org/relnotes/26.0.0.html
[ash-readme]: https://github.com/ash-rs/ash/blob/80e5856982af6651d56337f9a10e46308145c2d2/README.md
[ash-cargo]: https://github.com/ash-rs/ash/blob/80e5856982af6651d56337f9a10e46308145c2d2/ash/Cargo.toml
[ash-ci]: https://github.com/ash-rs/ash/blob/80e5856982af6651d56337f9a10e46308145c2d2/.github/workflows/ci.yml
[ash-1001]: https://github.com/ash-rs/ash/issues/1001
[vulkano]: https://github.com/vulkano-rs/vulkano/blob/697ed6d8059bb8d6e246eadd5a346636d58bf478/README.md
[vulkano-ci]:
  https://github.com/vulkano-rs/vulkano/blob/697ed6d8059bb8d6e246eadd5a346636d58bf478/.github/workflows/rust.yml
[metal-rs]: https://github.com/gfx-rs/metal-rs/blob/e47bc888d3837f85ea8b01c9e66ccf73236293b9/README.md
[miniquad]: https://github.com/not-fl3/miniquad/blob/39c928fb7e09fd44e45f37fe9a98503968bca412/README.md
[bevy-ex]:
  https://github.com/bevyengine/bevy/blob/73e0dab4c67c312d84b79fba45b7a98ee105ff41/.github/workflows/example-run.yml
[bevy-val]:
  https://github.com/bevyengine/bevy/blob/73e0dab4c67c312d84b79fba45b7a98ee105ff41/.github/workflows/validation-jobs.yml
[bevy-11]: https://bevy.org/news/bevy-0-11/
[bevy-17163]: https://github.com/bevyengine/bevy/pull/17163
[zed-plat]:
  https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_platform/Cargo.toml
[zed-wgpu]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_wgpu/Cargo.toml
[zed-root]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/Cargo.toml
[moz-141]: https://mozillagfx.wordpress.com/2025/07/15/shipping-webgpu-on-windows-in-firefox-141/
[sdl-gpu]: https://wiki.libsdl.org/SDL3/CategoryGPU
[sdl-blend]: https://wiki.libsdl.org/SDL3/SDL_GPUBlendFactor
[sdl-rast]: https://wiki.libsdl.org/SDL3/SDL_GPURasterizerState
[dol-vc]:
https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoConfig.h
[pp-thin3d]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/thin3d.h
[eden-set]: https://git.eden-emu.dev/eden-emu/eden/src/commit/8caacfe80d70fb09f155f8d547b421666f564520/src/common/settings.h
[teta-log]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/CHANGELOG.md
[jg-log]: https://github.com/jsgroth/jgenesis/blob/2dea1d2c372aa2189090f24deea0f850dbee57f1/CHANGELOG.md
[windows-rs]: https://github.com/microsoft/windows-rs/blob/master/docs/readme.md
[glow]: https://github.com/grovesNL/glow/blob/main/README.md
[glutin]: https://github.com/rust-windowing/glutin/blob/master/README.md
[rend3]: https://github.com/BVE-Reborn/rend3/blob/trunk/README.md
[femtovg]: https://github.com/femtovg/femtovg/blob/master/README.md
[ruffle]: https://github.com/ruffle-rs/ruffle/blob/master/README.md
[r411-rec]: R4-11-devices-and-ci.md#recommendation
[r305-surf]: ../hosts/R3-05-android-graphics.md#the-surface-rotation-colour-and-caches
[wgpu-feat30]: https://github.com/gfx-rs/wgpu/blob/2b38d994b38dd001157d31fd3321111103a8dd80/wgpu-types/src/features.rs
[wgpu-commits]: https://api.github.com/repos/gfx-rs/wgpu/commits?sha=trunk
[wgpu-contrib]: https://api.github.com/repos/gfx-rs/wgpu/contributors
[mvk-api]: https://api.github.com/repos/KhronosGroup/MoltenVK
[gpuinfo-and]: https://vulkan.gpuinfo.org/listfeaturescore10.php?platform=android
[ms-topo]:
  https://learn.microsoft.com/en-us/windows/win32/direct3d11/d3d10-graphics-programming-guide-primitive-topologies
[zed-web]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_web/Cargo.toml
[zed-win]:
  https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_windows/Cargo.toml
[zed-mac]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_macos/Cargo.toml
[zed-apple]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_apple/Cargo.toml
[sdl-bstate]: https://wiki.libsdl.org/SDL3/SDL_GPUColorTargetBlendState
[eden-enum]:
  https://git.eden-emu.dev/eden-emu/eden/src/commit/8caacfe80d70fb09f155f8d547b421666f564520/src/common/settings_enums.h
[eden-hs]:
  https://git.eden-emu.dev/eden-emu/eden/src/commit/8caacfe80d70fb09f155f8d547b421666f564520/src/video_core/host_shaders
[n407]: R4-07-ui-toolkits.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
