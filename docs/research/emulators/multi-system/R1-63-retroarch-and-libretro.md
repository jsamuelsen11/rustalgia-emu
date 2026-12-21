---
title: RetroArch and the libretro API
subject: RetroArch
roadmap_item: R1-63
status: approved
date: 2026-12-01
---

# RetroArch and the libretro API

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [The API: model and entry points](#the-api-model-and-entry-points)
  - [The API: licence of the header](#the-api-licence-of-the-header)
  - [The API: versioning and the environment channel](#the-api-versioning-and-the-environment-channel)
  - [The API: content, timing, video, audio, and input](#the-api-content-timing-video-audio-and-input)
  - [The API: serialisation and what a state is for](#the-api-serialisation-and-what-a-state-is-for)
  - [The API: limits of the contract](#the-api-limits-of-the-contract)
  - [The frontend: parts and the run loop](#the-frontend-parts-and-the-run-loop)
  - [The frontend: drivers, hosts, and builds](#the-frontend-drivers-hosts-and-builds)
  - [The frontend: video, shaders, and pacing](#the-frontend-video-shaders-and-pacing)
  - [The frontend: audio and dynamic rate control](#the-frontend-audio-and-dynamic-rate-control)
  - [The frontend: save states, rewind, run-ahead, and replay](#the-frontend-save-states-rewind-run-ahead-and-replay)
  - [The frontend: netplay](#the-frontend-netplay)
  - [The frontend: content, achievements, and security](#the-frontend-content-achievements-and-security)
  - [Tests and published results](#tests-and-published-results)
  - [Project history and practice](#project-history-and-practice)
  - [What emulator authors record](#what-emulator-authors-record)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

The question is what the libretro API and [RetroArch][ra-repo], its reference frontend, do, why they work,
and whether Rustalgia's own boundary between core and frontend should follow the API.
The family surveys record RetroArch's licence, hosts, and store listings,
for example the [Game Boy survey](../../topics/systems/nintendo/R1-10-game-boy-family.md#frontends-and-mobile-apps).

The API is a C header under an MIT notice of its own: a core is a library with 25 entry points,
the frontend calls one of them to advance the machine by one video frame,
and everything else passes through one numbered request channel that has grown to 100 requests
while the API version has stayed at 1.
RetroArch is a GPL-3.0 program in C89 that puts every host service behind a table of drivers,
builds for 49 listed hosts, and wraps the one "run a frame" call with pacing, audio rate control, shaders, save states,
rewind, run-ahead, input replay, and rollback netplay.
It works because the frontend owns time, devices, and files, and the core exposes its state as one opaque block.

Four points matter most to Rustalgia.
The first is the contract's limits: one frame for each call at fixed rates, one global instance for each library,
thin thread rules, and an untyped channel; SameBoy's author states the cost of the first, in an approved study.
The second is that every frontend feature rests on two properties the frontend cannot check in advance,
determinism and complete states, which a core only declares.
The third is distribution: libretro builds cores itself from mirrors,
a core's version need not change when compatibility breaks, forks lag,
and static and store builds can link cores of mixed licences into one GPL-3.0 program (inference).
The fourth is the recommendation for [R2-10][phase2]:
a boundary of Rustalgia's own that keeps libretro's division of work,
with a libretro adapter in Rustalgia's tree as one frontend among several; the owner decides.

## Scope

- Examined: RetroArch at commit `321fc95591f99e72d4f0dafeb6fd49fdf50f416d` of branch master,
  whose committer date is 2026-12-02 00:16 UTC
  (commit API); the newest release tag is v1.22.2 of 2025-11-20, so the tree holds a year of unreleased work.
  The API was read in the copy inside that tree, [`libretro.h`][h]
  (10,164 lines, 384,327 bytes), with its [Vulkan companion][hv].
  Also read: the [libretro documentation][docs-repo] at commit `f25e7dda983271162e4bbb8ca247129d361f8f77`,
  development pages only, and one test core of [libretro-samples][samples].
- Kinds of source: code and its comments, most of it by comments and named passages and not line by line; the README,
  changelog, contributing guide, coding guidelines, and security policy; GitHub metadata; two issue descriptions;
  the project's site and blog front page; Wikipedia; and approved notes of this repository.
  Published results only: nothing was built or run.
- Licence and tier: GPL-3.0 and open tier for the frontend,
  as the [register](../../../../.claude/hooks/source-register.txt) records;
  the header's own notice is under "Licence of the header" below.
  The code was read, apart from the closed paths below, and none was copied or ported.
  Every description of the API's or the frontend's internals in this note was written after reading the implementation.
  The standalone repositories `libretro/libretro-common` and `libretro/slang-shaders` are walled and were not read.
  No core's repository was opened: the study covers the frontend and the API.
- Not examined, because the register closes them; a folder stands for its files.
  - Encrypted-media hashing and key handling: `deps/rcheevos/src/rhash/hash_encrypted.*`,
    `deps/rcheevos/src/rhash/aes.*`, `cheevos/cheevos_aes.*`, and `samples/cheevos/aes_shim`.
  - Console package tools and maker package material: `tools/ps3/ps3py`, `pkg/ps3`, `pkg/ps3_iso`, `pkg/ps3_dex`,
    `pkg/psl1ght`, `pkg/ctr/tools`, and `pkg/vita/launcher/builder`.
  - Console system kits, system-call stubs, loaders, and exploits: `os/gekko`, `os/ctr`, `os/wiiu`,
    `os/psp1/kernel_functions_prx`, `os/lakka/reboot2payload`, `tools/platform_stubs`, `samples/input/xdk_joypad/xdk/`,
    `samples/input/joypad_bridge_checked/xdk_sdk`, and `gfx/drivers_context/vita_pib`.
  - Key and certificate bytes: `core_signing_keys.*`, `samples/tasks/core_signature/core_signature_fixtures.*`,
    `libretro-common/net/cacert.*`, and `libretro-common/test/fuzz/corpus_x509`.
  - Bundled code with no licence shown: `deps/game_ai_lib` and `deps/libfat`.
  - These are code spans, not links, because a reader bound by
    [ADR 0006](../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md) must not open them.
    What they hold is known from their names and the scout's listing only.
- Not opened as a precaution, though open: the other hashing files of `deps/rcheevos/src/rhash`,
  `cheevos/cheevos_ciso.c`, the disc container readers under `libretro-common/formats`, `tasks/task_database_cue.c`,
  `libretro-common/media/media_detect_cd.c`, `network/netplay/netplay_keys.h`, `core_signature.c`, `tools/core_sign.py`,
  `libretro-common/crypto`, and the platform define headers;
  the third-party folders under `deps` and `cores` and `libretro-common/formats/libchdr`, `7z`, and `rar`;
  and any core info file, database, cheat table, or firmware file.
  Beside the bundled libchdr, RetroArch has its own CHD reader with a description written from files chdman made,
  one section of which was read from MAME's code
  ([R2-11](../../topics/techniques/R2-11-media-formats.md#disc-images-bincue-and-chd)).
  Also unread: the repository's wiki, pull requests, issues other than the two descriptions, the forum,
  and every documentation page under `library/`, `guides/`, and `development/cores/core-specific/`,
  whose "BIOS" sections hold firmware tables with checksums.
- Skipped inside open files under the hazard rule: no line range; the gatherers met no key bytes, firmware data,
  or system-software code in any file read (research log).
  Short code examples inside the header's comments, for instance at L809-L818, L1015-L1026, and L2253-L2275,
  and inside the shader documentation, were not used.
  Two prose pages that held code, `deps/rcheevos/README.md` and `gfx/drivers/rsx_shaders/precompiled/README.md`,
  were dropped by the scout and support no claim here (research log).
- How the claims were checked: four evidence gatherers each read a share, fetching files one at a time.
  The writer wrote from their reports alone.
  Three independent verifiers, who saw only the note, then checked it,
  and a fix pass read each disputed passage again and applied their findings.
- Reading the markers: a claim that cites a linked file with no marker was read in that file at the commit above,
  and "(comment)" means that it rests on the code's own comment.
  A claim that cites an approved note is secondary.
  Counts "from the listing" were made on the saved file listing and are (observed).
  Other markers are those of the [research guide](../../README.md#claim-status).

## Architecture

### The API: model and entry points

The API is one C header, [`libretro.h`][h].
A core is one library that exports 25 entry points, which the frontend calls (L9829-L10158; counted).
Six of them hand the core its callbacks: the environment channel, a video frame, a single audio frame, an audio batch,
an input poll, and an input state query.
The others start and stop the core, report the version, static information, and per-content timing and geometry,
set a port's device, reset, run, serialise (three), take cheats (two), load and unload content (three),
report the region, and expose memory regions (two).

- **One call, one frame.**
  The run call's comment says: "Runs the game for one video frame." (L10001).
  Inside it the core calls the input poll at least once (L10003),
  and the [core guide][dev] ("Running") adds that the video callback is called exactly once;
  a dropped frame still counts (L10005-L10008).
- **Order.**
  The environment callback is set before start-up and the other five before the first run (L9825, L9836-L9872).
  The guide ("Implementing the API") says: "Implementations are designed to be single-instance,
  so global state is allowed.
  Should the frontend call these functions in wrong order, undefined behavior occurs."
- **Division of work.**
  The frontend supplies everything specific to the host, and the core supplies only the program
  ([overview][ov], "Frontends and cores").
  A core is told not to sleep or use timers; the frontend synchronises ([guide][dev], L122-L124).
- **Other frontends.**
  The documentation lists about 30, among them BizHawk, Kodi's RetroPlayer, Lemuroid,
  and several headless test frontends ([frontends page][fe-list]; rows counted).
- **A sample.**
  The [test core][sample-core] of libretro-samples defines all 25 entry points in one file,
  and its run routine is 11 lines that poll, update, draw, and emit audio (observed).

### The API: licence of the header

The header opens with its own notice (L1-L28): the copyright line names "2010-2024 The RetroArch team",
the sentence at L9-L10 reads "The following license statement only applies to this libretro API header (libretro.h).",
and the MIT (Expat) permission text follows.
No SPDX tag is present (observed).
Its permission, condition, and warranty paragraphs are at L14-L27 and are not reproduced here.
The Vulkan header carries the same form of notice, dated 2010-2020 ([`libretro_vulkan.h`][hv], L1-L21).

The documentation agrees: "RetroArch is licensed via GPLv3 whereas the libretro API is a MIT-licensed API."
([overview][ov], "Licensing"), and the [licence table][lic] lists the API as MIT and RetroArch as GPLv3.

As a legal finding (inference): a project under any licence, GPL-3.0 included, may implement the API and use the header;
the frontend is GPL-3.0, and ADR 0006 lets its code be read but not copied.
Three limits apply.
The folder that holds the header has no licence file, and each file carries its own notice;
two were checked beside the header, one [common header][rcommon] (L1-L21) and the [resampler][resampler] (L1-L20),
both MIT for "this file" only.
The guide calls the copy in the walled standalone repository the canonical one, so the two copies were not compared.
The copy beside the [test core][sample-core] of libretro-samples is 157,362 bytes against 384,327 here
(contents API at that core's commit), so copies in use differ widely in age (inference).

### The API: versioning and the environment channel

The API has one version number, and its value is 1.
The header says (L94-L95): "A design goal of libretro is to avoid having to increase this value at all costs.
This is why there are APIs that are 'extended' or 'V2'."

Growth goes through the environment channel instead: a request is a number and an untyped pointer,
and a frontend answers false to a number it does not know, so a core probes and falls back (L9651-L9664).
Many requests accept a null pointer as a pure test of support (L992, L1143-L1146).
The gatherers counted 100 distinct requests, numbered 1 to 107 with gaps: 58 ask the frontend something,
39 declare or register something, and 3 act (L757-L3727; counted by search).
[R2-10](../../topics/techniques/R2-10-core-and-frontend.md#errors-threads-and-versioning) counts 36, 44,
and 71 requests in the copies of 2014, 2017, and 2022, with the version at 1 and the same 25 entry points in each.
The classes below are this note's own arrangement (inference).

| Class | Requests | Examples |
|---|---|---|
| Video and display | 22 | pixel format, rotation, hardware rendering, HDR, stereo views |
| Content, files, directories | 16 | system and save directories, subsystems, file interface, disk control |
| Messages and host services | 14 | messages, logging, CPU features, language, executable memory |
| Input and devices | 12 | descriptors, controller types, rumble, sensors, camera, LEDs |
| Core options | 11 | three generations of definitions, read, write, visibility |
| Timing and execution | 10 | new timing, frame-time callback, fast-forward, throttle state |
| State, memory, netplay | 8 | memory maps, state quirks and contexts, packet interface |
| Audio | 7 | callback mode, buffer status, latency, float and multi-channel batches |

- **Sub-interfaces have versions of their own**: core options
  (0 to 2; L1874-L1886),
  disk control, messages, the file interface (up to 7), hardware context negotiation, and the Vulkan interface (5).
- **Nothing is removed.**
  Retired numbers stay reserved (L797-L800, L1100-L1103), and deprecation is by comment:
  the word occurs 19 times on 18 lines (counted by search).
- **A flag that no longer means what it says.**
  One bit once marked a request as experimental
  and is now part of its number; frontends are told not to mask it (L751-L760).
  Number 44 is used twice, with the bit and without (L1728, L1742).
  Thirty-nine requests carry the bit; one of them is defined twice (L2578, L2623), so a search finds 40 lines.
- **Policy.**
  New API is accepted "only when necessary for an existing libretro core to properly function"
  ([contributing guide][contrib], L89-L90).
  The unreleased section of the [changelog][changes] lists ten entries tagged for the API, four of them additions
  (L11, L82, L84, L90).
  One, a request to switch off the frontend's save-state undo (L84), is not defined in the header at this commit
  (searched the header for the name; no match).

### The API: content, timing, video, audio, and input

- **Content.**
  A core chooses whether the frontend loads the file into memory or passes only a path;
  the buffer form is recommended because the frontend can then patch content (L8211-L8231).
  Subsystems load several files at once (L1422-L1476), and a core may run with no content (L1068-L1083).
  A file interface gives the core file operations through the frontend, with opaque handles (L3886-L3940).
  Identification, patching, archives, and databases are the frontend's business;
  system files are found by a naming convention in the system directory (L1457-L1459).
- **Timing.**
  Timing is two floating-point numbers, frames per second and sample rate (L8501-L8513).
  The [guide][dev] (L122-L124) says: "Libretro is based on fixed rates;
  video FPS and audio sampling rates are always assumed to be constant."
  A full change is allowed only inside the run call and may reinitialise the frontend's drivers (L1361-L1397).
  A calendar clock gives the core the time at load, which the core advances by emulated time and keeps in its states;
  the frontend holds the clock fixed during netplay and input replays, and the header warns:
  "Reading it on every access to an emulated clock register breaks run-ahead"
  (L3753-L3786, read again on 2026-12-04;
  [R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md#determinism-threads-and-host-time)).
- **Video.**
  The software path passes a pointer, size, and pitch once a frame (L9667-L9684).
  For hardware rendering the frontend creates and owns the context and tells the core when it is created or lost;
  the core draws into a target that the frontend names (L955-L977, L7086-L7234).
  The [OpenGL page][gl] says: "In libretro, the frontend owns the OpenGL context".
  Scaling, shaders, aspect correction, and presentation timing are the frontend's.
  Newer pixel formats add 10-bit, HDR10, and scRGB, with an SDR fallback required,
  and an experimental request divides one frame into up to eight views
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#from-frame-to-screen)).
- **Audio.**
  The default is signed 16-bit stereo, one frame or a batch for each call (L9687-L9713);
  float and multi-channel batches are negotiated.
  Before each run the frontend can report how full its buffer is and the time since the last run (L7022-L7082).
- **Input.**
  Devices are abstract classes: the "RetroPad", mouse, keyboard, light gun, analogue pad, pointer,
  and a touchpad (L141-L332).
  The core polls, then asks for state by port, device, index, and identifier (L9783-L9818).
  The header does not say when within the host's frame the poll happens (searched those comments).
- **Memory.**
  Save RAM, clock, system RAM, video RAM, and ROM are exposed as a pointer and a size (L522-L551),
  and the frontend persists save RAM from that pointer.
  Memory maps describe address spaces for cheats and achievements (L1541-L1562).
  Their descriptors are host pointers with flags and offer no read routine
  ([R2-10](../../topics/techniques/R2-10-core-and-frontend.md#states-memory-regions-and-session-modes)), and the
  achievements request's comment names a request to get the maps that the header does not define (L1675-L1692, read
  again on 2026-12-04; searched the header for the name).

### The API: serialisation and what a state is for

Three entry points give a state's size, write it, and read it.
Between load and unload the size may never grow, so a frontend allocates once (L10014-L10048).

A core can declare quirks: incomplete for frame-exact features, needs time to initialise, variable size,
single session only, endian dependent, and platform dependent (L5280-L5322).
A core can also ask what a state is for (L7769-L7840):

| Context | What the header asks of the state |
|---|---|
| Normal | for disk; loadable anywhere; no pointers |
| Same instance | pointers allowed; taken several times a second; fast |
| Second instance | same binary, another address space; no pointers |
| Rollback netplay | another machine; small; no pointers; big-endian integers |
| Managed same instance | registered release callbacks; at most 16 live states |

At this commit a core can also ask whether the frame it is running is kept, replayed with corrected input,
or speculative and to be discarded, and is told when video or audio will be thrown away,
with the rule that skipping output must not change emulated state (L2483-L2504, L5055-L5138, L7829-L7921).
State format, versioning, and determinism are left to the core by silence (searched the 100 requests by name).

### The API: limits of the contract

- **A frame is the only unit.**
  No request hands control back in the middle of a frame
  (searched the 100 request names),
  so a machine whose frame length varies has to return once for each nominal frame (inference).
  The guide gives the founding assumption:
  "libretro targets classic systems where one can assume that 100% real-time performance will always be met"
  ([guide][dev], L122-L124).
- **Latency.**
  Input is polled inside the run call, at least once and at a time the header does not fix (L10003),
  and a frame can be shown only once the core has handed it over (inference).
  A request of 2018 for beam-synchronised output is still open
  ([issue 6984][i-6984], description only); the link to the frame model is an inference.
- **One global instance.**
  No entry point or callback takes an instance handle or a user-data pointer (L9664-L9818, L9829-L10158; observed).
  Two machines need two loaded copies of the library, which is what second-instance run-ahead does (L7803-L7811),
  and a statically linked core has to reset every global at shutdown (L9883-L9922).
- **Threads.**
  The [guide][dev] ("Thread safety") says: "The libretro API does not make guarantees about thread safety."
  Two callbacks may still arrive from any thread (L1147).
- **An untyped channel.**
  The meaning of each pointer is fixed only by comment, with "Behavior is undefined" for many null arguments
  (L826, L1061); nothing in the binary interface checks it (inference).
- **What a core cannot ask for.**
  The gatherer found no request for a window or menu of the core's own, a debugger or trace channel,
  or state transfer between different cores (searched by name and opening comment).

### The frontend: parts and the run loop

The [README][readme] (L5-L21) calls RetroArch "the reference frontend for the libretro API".
The tree has 8,865 files; 2,645 are tests under `samples` (listing).
Single files are large by habit: the main program, the run loop, the configuration code,
and the video and audio driver layers are each over 400 kB, and the menu settings file over 800 kB (listing).

```mermaid
flowchart TD
  HOST["Host main loop and platform driver"]
  LOOP["Run loop: state check, then one outcome"]
  CORE["Core: loaded library, or linked in"]
  VID["Video driver, shader chain, optional video thread"]
  AUD["Audio: filters, rate control, resampler, mixer, driver"]
  INP["Input: device drivers, binds, remaps"]
  STATE["State features: save states, rewind, run-ahead, replay, netplay"]
  TASK["Task queue: sliced background work"]
  MENU["Menu, settings layers, playlists, database"]
  HOST --- LOOP
  LOOP --- CORE
  LOOP --- STATE
  LOOP --- MENU
  LOOP --- TASK
  CORE --- VID
  CORE --- AUD
  CORE --- INP
  STATE --- CORE
```

- **The loop.**
  The host's main loop calls one function for each iteration.
  It polls input, handles hotkeys and the menu, and ends in one of six outcomes: quit, continue, sleep, pause, menu,
  or run a core frame ([`runloop.c`][runloop], L8272-L10137 and L10214-L10600).
- **Around the frame.**
  On each iteration, before the outcome is chosen,
  a core that asked for them is told the frame time and the audio buffer's fill (L10334-L10400).
  A core frame is exactly one of run-ahead, preemptive frames, or a plain frame.
  The same outcome holds the rewind push, rumble, the input-replay step, and the pacing: an exact-rate limit,
  a limiter sleep, and the frame delay (L10587-L10973).
  Pause, frame advance, fast-forward, and slow motion are also built round that one call (L9380-L9430, L10896-L10968).
- **Loading a core.**
  A core is opened at run time and each entry point resolved by name,
  or one core is linked in at build time (L5290-L5560).
  On a host that cannot load libraries each core is its own executable (inference),
  and a small [launcher][launcher] remembers the last one and refuses to relaunch a core that never came up (L60-L232).
- **Core information.**
  One text file for each core gives its name, system, extensions, licences, firmware entries, and a save-state level:
  none, basic, serialised, or deterministic, the last being needed for netplay and run-ahead
  ([`core_info.h`][coreinfo], L28-L43 and L72-L115).
  No such file was opened, because they name firmware.
- **Tasks.**
  Background work is written as tasks that do a slice for each call.
  One runner steps them on the main thread; another moves them to worker threads,
  with completion callbacks still run on the main thread ([`task_queue.c`][taskq], L804-L812 and L3831-L3870).
- **Settings.**
  Defaults are compiled in and the configuration file holds deviations.
  On content load three override files are stacked, for the core, the content directory, and the game
  ([`configuration.c`][config], L8337-L8540); input remaps are a separate layer with the same scopes.
  The sample configuration documents 329 keys, 222 of them with an example value ([`retroarch.cfg`][cfg]; counted).

### The frontend: drivers, hosts, and builds

Each family of host service is a table of driver records, chosen by name at run time: among them audio, video, input,
joypad, camera, location, menu, MIDI, microphone, recording, resampler, Bluetooth, Wi-Fi, and cloud sync
([`retroarch.c`][retroarch], L1360-L1470).
There are 42 video drivers, from Vulkan, three OpenGL generations, Direct3D 8 to 12,
and Metal to console GPUs and terminal output, 28 input drivers, and four menu drivers;
each table also ends in a null driver
([`video_driver.c`][vdrv], L729-L862; [`input_driver.c`][idrv], L860-L949; [`menu_driver.c`][mdrv], L374-L389; counted).
Video and input are initialised as one unit,
because input is initialised inside video initialisation and several video drivers return the input driver themselves
([`driver.h`][driver], L68-L72, comment).

The README lists 49 hosts, from DOS and Windows NT 3.5 to the Switch and PlayStation 4
(L62-L113; counted), and says "There are no true hard dependencies per se" (L112-L120).
The rules that make this possible are in the [contributing guide][contrib] and the [coding guidelines][guide-code]:
code is both C89 and ISO C++ (L103-L104), and the smallest host sets the budget.
Thread stacks range from 8 KiB on the GameCube and Wii to 2 MiB on Apple hosts, "8 KiB on GEKKO is the floor",
and a stack frame may use 4 KiB, or 2 KiB in the common library, where CI enforces it (L70-L103).
The guidelines admit that an oversized buffer "builds everywhere
and overflows only on a target most contributors cannot build" (L112-L121).

The project's build service has 52 jobs for the frontend,
among them thirteen static builds for twelve host families and one that triggers the static builds of cores
([`.gitlab-ci.yml`][gitlab], job names; counted).
To enter the online downloader a core needs an information file, a build recipe for libretro's CI, a documentation page,
and, for playlist support, icons and database entries ([guide][dev], L172-L182).
The [security policy][security] (L5-L7) says the builds come "from a direct mirror" of the repositories,
and that "source for the core repositories may be outside libretro team control".

### The frontend: video, shaders, and pacing

- **Driver interface.**
  A video driver presents a frame, switches vertical sync off for fast-forward, sets a shader and viewport,
  and reads the viewport back ([`video_driver.h`][vdrv-h], L1604-L1662).
- **Threaded video.**
  A wrapper runs the real driver on its own thread, and frames cross through a two-slot ring
  ([`video_thread_wrapper.h`][vthread], L806-L812, comment).
  It is off by default except on the Switch and Android
  ([`config.def.h`][defaults], L552-L561),
  the sample configuration warns of latency and stutter, and the [changelog][changes] carries three crash fixes for it
  (L646, L2128, L2723) and two entries that force it off on Apple hosts (L2844, L2916).
- **Shaders.**
  The current format is written in a Vulkan dialect of GLSL.
  At run time it is compiled to SPIR-V, reflection on the binary deduces each pass's inputs,
  and the result is translated to the language of the active driver ([shader specification][slang], L3-L53).
  The page states: "Design principle: Avoid mandating high-level features which do not work for GLES2." (L12).
  A pass may read the original frame, earlier passes, earlier frames, feedback, and lookup textures
  (L55-L116, L335-L360);
  a preset holds up to 64 passes and 128 history frames ([`video_shader_parse.h`][shparse], L34-L48).
  Compiled stages are shared between passes through a table keyed by a hash of the pass's sources and compiler
  ([`slang_blob.h`][blob], L33-L88, comment).
  The translation code itself was not traced.
  The specification calls RetroArch's implementation an MIT-licensed reference,
  but RetroArch's Vulkan filter chain carries a GPL-3.0-or-later header
  ([R2-04](../../topics/techniques/R2-04-video-2d.md#from-frame-to-screen)).
- **Pacing.**
  By default the display paces the loop and audio follows it (next section).
  The options below sit round the frame call
  ([`config.def.h`][defaults]; [`runloop.c`][runloop], L6714-L6760; [`video_driver.c`][vdrv], L11857-L12245, comments;
  this note's arrangement).

| Option | Mechanism |
|---|---|
| Swap interval | present every Nth refresh; an automatic mode picks the nearest multiple |
| Exact content rate | a timer runs the loop at the core's rate, for variable-refresh displays |
| Black frames, sub-frames | extra presents on a display at a multiple of the content rate |
| Frame delay | sleep after present, before input and the core; an automatic mode tunes it |
| Input polling time | early, normal, or late; the default is late, at the core's first state query |
| Run-ahead, preemptive frames | hide a game's own input lag with save states |
| Hard GPU sync, waitable swap chains | cap the frames queued ahead of the GPU; Direct3D adds a frame-latency cap |
| Scanline sync | present at a scanline predicted from core time; vertical sync and frame delay off |
| Threaded display pacing | with threaded video, start each core frame as late as the next refresh allows |
| Driver pacing | NVIDIA Reflex or AMD Anti-Lag releases each frame; off by default |

The last four rows are from [`settings_def_video_sync.h`][syncdefs]
(L55-L119, read on 2026-12-04)
and [R2-07](../../topics/techniques/R2-07-sync-and-latency.md#what-cuts-latency-link-by-link).
A frame delay of 20 or more is a percentage of the frame time,
and the automatic mode starts from 3/4 of a frame when the delay is 0 ([strings][strings], L8506-L8511, same date).

Black frames and sub-frames exclude each other, a swap interval above 1, frame delay, and exact-rate sync,
and the rules live in the menu's help text ([strings][strings], L4072 and L4113).
The sample configuration disagrees with the defaults on two values:
it gives the frame delay a maximum of 15 and normal polling, where the defaults give 99 and late
([`retroarch.cfg`][cfg], L200-L203 and L438; [`config.def.h`][defaults], L471 and L2097).

### The frontend: audio and dynamic rate control

Each batch from the core passes an optional filter chain, the rate-control decision, a resampler, volume, a mixer,
and the device write, which blocks unless the driver is set non-blocking ([`audio_driver.c`][adrv], L4692-L5434).
The default resampler is a windowed sinc ([`audio_resampler.c`][resampler], L46-L56).
Defaults are 48,000 Hz output, 64 ms latency, and rate control on except on consoles
([`config.def.h`][defaults], L1452-L1540).
Read again on 2026-12-04, the same lines also give 128 ms on Android, whose comment calls 64 ms too low,
an 8 ms floor on the latency setting, and, wherever threads exist, a threaded pipeline on by default: conversion,
filters, resampling, and volume run on the audio thread, rate control is measured at the device's pace,
the queue is capped at the synchronous path's fill, and the thread asks for raised priority
(L1468-L1525; drivers that cannot take it fall back, by the comment).

**The documented design.**
The [paper][drc-paper] (Arntzen, 2012; sections 1 to 2.3) states the problem:
a console makes a fixed number of samples for each frame,
and the host's display and sound clocks match neither the console's rates nor their own nominal ones.
Blocking on audio risks a missed refresh, and not blocking risks an underrun.
Only the resampling ratio is adjusted.
It is multiplied by 1 + d × (capacity − 2 × fill) / capacity, where d is the largest pitch deviation allowed,
so the factor is 1 + d for an empty buffer, 1 at half full, and 1 − d when full (equation 2).
Treated as a continuous system, the fill converges to a fixed level,
which is half the buffer when the estimated rate ratio is exact (equations 3 to 7).
The paper limits the method to content close to the display rate
(section 1.2), and reports that d between 0.002 and 0.005 worked (section 4.1).
Its published result is a simulation: a Super Nintendo's rates on a 59.88 Hz host with 2 % jitter and d of 0.005,
in which the buffer never filled or emptied (section 3).
At d of 0.005 the deviation is at most 8.6 cents of pitch (calculated from the formula).

**As implemented** ([`audio_driver.c`][adrv], L2499-L2650; [`retroarch.c`][retroarch], L1542-L1705):

- A static stage at core load retunes the core's sample rate by the ratio of display rate to content rate,
  when they differ by no more than 5 %; 50 Hz content on a 60 Hz display is refused, with a log line.
  The dynamic stage then applies the paper's law round that rate.
- Three changes go beyond the paper, each with its cause in a comment.
  The correction is divided by the resampling ratio when that exceeds 1,
  because high output rates turned it into audible "volume pumping".
  When audio alone paces the loop, a full buffer is not corrected.
  A slow estimate of the device's real rate adds a long-term bias.
- Exact-rate sync bypasses rate control, and with vertical sync off the blocking audio write is the clock
  (inference from the passages above).
- Whether release 1.22.2 holds these three changes was not checked; they are described as of the commit.

### The frontend: save states, rewind, run-ahead, and replay

**Save states.**
A state file is a wrapper: an eight-byte identifier that ends in a version number, then tagged blocks with sizes,
for the core's memory, achievement progress, and an embedded input replay
([`task_save.c`][tsave], L105-L113, L722-L885).
The core is serialised before the file is opened, the data goes to a temporary file that is renamed over the old one,
and a failed close counts as a failed save (L663-L690, L1071-L1075).
Saving runs in slices with a time budget of about 12 % of a 60 Hz frame (comment, L93-L100).
The state before a load and the file before a save are kept, so either can be undone (L194-L215).
Save RAM is written through a temporary file too, and while a core runs its memory, not the file, is authoritative
([`save.c`][save], L467-L570 and L644-L658).

**Rewind.**
Rewind keeps a ring of reverse deltas: two full states are compared,
and for each run of words that differ the old words are stored ([`state_manager.c`][rewind], L509-L519).
The compare uses the host's vector instructions (L74-L110).
Every size derived from the core's reported state size is checked for overflow,
and a patch is validated before it is applied (L470-L477, L631-L636).

**Run-ahead and preemptive frames** ([`runahead.c`][runahead], L2040-L2160 and L2517-L2640):

| Mode | For each displayed frame | Needs |
|---|---|---|
| Single instance | run a kept frame unseen, save, run N frames ahead, show only the last, load | fast, full states |
| Second instance | a second copy shows the picture, resynced when input changes; the first is heard | a loadable core |
| Preemptive frames | save into a ring; when input changes, load the oldest and re-run N frames | as single instance |

In the second-instance mode the first copy runs every frame and never loads a state,
which keeps the heard audio clean ([R2-08](../../topics/techniques/R2-08-save-states.md#run-ahead)).
A hardware-rendered core gets no second instance (L1293-L1303).
A refused load is tried twice and then the core is reset (L1888-L1890),
and a core whose information file reports too little state support has run-ahead switched off,
with a log warning and no on-screen message (L1998-L2017, comment).

**Input replay.**
A replay holds an initial state and, for each frame, the input answers given to the core, with optional checkpoints
([`bsvmovie.c`][bsv], L110-L303 and L1022-L1079).
Checkpoints are encoded incrementally by blocks, and the [changelog][changes] gives an example:
60 states of one PlayStation core take 267 MB raw, 77 MB encoded, and 4 MB when also compressed
(L261; the changelog's units).
A save state made while recording embeds the replay so far (L1722-L1803).
Counts read from a replay file were once trusted, which gave heap overflows; they are now bounded
(comments, L1022-L1079 and L1705-L1709).

### The frontend: netplay

The [design document][np-readme] (L1-L8) assumes a deterministic core, only pad and analogue input,
and identical core and content on both sides; a footnote (L131) admits that its guarantee is not a real one.
It works, in its words, "by expecting input to come delayed from the network,
then rewinding and re-playing with the delayed input to get a consistent state" (L14-L15).

- **Rollback.**
  A ring holds, for each frame, the state before it and every player's input.
  Missing remote input is predicted; when real input shows a prediction was wrong,
  the last confirmed state is loaded and the frames are run again (L20-L84).
- **Topology.**
  One server forwards inputs and its clock decides joins, partings, and state saves and loads (L49-L110).
  At connection the core's name and version and a content checksum have to match (L197-L209).
  Peers connect over TCP on port 55435,
  and the lobby a host announces to is plain HTTP
  ([R2-09](../../topics/techniques/R2-09-netplay.md#transport-discovery-and-nat)).
- **Drift.**
  Peers exchange a state checksum at intervals, and on a mismatch the client asks
  for the server's full state (L289-L312).
  If a core's checksums turn out not to be comparable, the checks are turned off
  ([`netplay_frontend.c`][np-code], L3904-L3909, comment).
- **Lockstep.**
  A second mode waits for real input and never rewinds.
  It is used by choice, for a core whose information file allows states but not netplay, or when a state exceeds 32 MiB
  (L7993-L7995, L8303-L8335; [`netplay_private.h`][np-priv], L52).
- **Core packets.**
  A core that emulates its own link registers a packet interface; the frontend then carries packets only,
  and once two or more players are connected pause, slow motion, fast-forward, rewind, and state loads are disabled
  ([`libretro.h`][h], L2580-L2598 and L7552-L7660;
  [R2-10](../../topics/techniques/R2-10-core-and-frontend.md#states-memory-regions-and-session-modes)).
- **Versions.**
  An open issue of 2022, whose author says they work on netplay, says:
  "Core can break backwards compatibility within days apart, without version increments",
  and that the downloader offers only unstable cores ([issue 14149][i-14149], description only; a user report).

### The frontend: content, achievements, and security

- **Database and scanner.**
  The database is "A small read only database" of records with optional indexes ([its README][db-readme], L1-L3).
  The scanner matches a file by CRC-32, a one-file archive by the stored CRC,
  and disc content by a serial read from the image ([`task_database.c`][scan], L335-L409, comment).
  The serial code was not opened.
- **Achievements.**
  The bundled RetroAchievements client receives the core's memory map and file hooks,
  and its progress is stored inside save states ([`cheevos.c`][cheevos], L154-L199 and L1216-L1352).
  Its hardcore mode shuts rewind down and refuses frontend cheats (L940-L1023).
  It also stops slow motion, and pauses hardcore for a manual frame delay, black-frame insertion,
  or a core option the library lists as disallowed
  ([R2-14](../../topics/techniques/R2-14-debugging-and-tools.md#hardcore-mode-and-its-enforcement)).
- **Control.**
  A network command interface takes text commands over UDP and is off by default ([documentation][nci]).
  At this commit an MCP server on the loopback address exposes most of the same commands to AI assistants, with a token,
  and is also off by default ([`mcp-server.md`][mcp], L1-L36).
- **Security.**
  The [policy][security] (L5) says cores "are not restricted by RetroArch in any way" and can read, write,
  and delete files, spawn processes, and use the network, and that core binaries "are not signed".
  The code has moved on: a [signature design][sig] gives each core a detached signature over its hash,
  with a trust store that refuses an older signed build (L16-L18, L167-L174, L246-L255).
  The policy was not updated with it (inference).
  The team "can not recall any given version universally" (L11-L26), and GitHub lists no published advisory
  (advisories API; observed).

### Tests and published results

Every test is of the frontend, with fake cores; no accuracy result for any emulator is published here
(inference from the READMEs and the listing).

- **Method.**
  A harness includes the shipping source file whole, or a marked fragment, stubs the rest, and uses a fake core.
  The [README of one suite][lifetime] says (L3): "No games, BIOS, graphics driver or display server are needed."
- **State tests.**
  The rewind ring, the core-copy protocol, and instance slots run plain and under two sanitisers
  ([workflow][wf-state], L1-L6).
- **Netplay end to end.**
  Two real frontend processes on the loopback run a test core that logs a checksum of its memory each frame.
  The test passes when every shared frame matches, and it covers rollback, lockstep, mixed peers,
  and an induced desynchronisation healed by a state transfer ([test][np-e2e], L1-L26).
- **Common library.**
  Its unit suites run under sanitisers, and four fuzzing harnesses cover the network parsers
  ([fuzzing makefile][fuzz], L1-L3).
  The [workflow][wf-common] (L3-L7) says nothing ran the suites before,
  "which is how three of its suites came to reference sources that had moved".
- **Continuous integration.**
  GitHub Actions holds 109 workflow files (listing), with hosts from Linux and Windows to consoles, by file name.
  A stress harness drives the real binary through the command interface
  ([`ra_stress.md`][stress], L1-L20); it publishes no results as far as its head and headings show.

### Project history and practice

- **History.**
  The repository dates from 2010-05-27 and the organisation, which holds 283 public repositories, from 2012-06-03
  (GitHub API; observed).
  [Wikipedia][wp] says the project began in 2010 as SSNES, on the libsnes interface, was renamed on 2012-04-21,
  and released 1.0.0.0 on 2014-01-11;
  it dates run-ahead to April 2018 and an intrusion into the build server
  and the GitHub account to August 2020 (secondary).
- **Releases.**
  Fifteen releases appeared from 1.14.0 on 2022-12-12 to 1.22.2 on 2025-11-20, and none in the 376 days since
  (releases list; calculated).
  In that gap the history gained 11,972 of its 78,013 commits
  (commits API; observed), and the [blog][blog] front page shows no post after April 2025 (observed).
- **Who writes it.**
  Two accounts hold 61 % of all commits (contributors list; calculated).
  Of the 400 newest commits at the commit examined,
  321 are by one maintainer account and 7 by the account of an AI coding agent, which is fourth among all contributors;
  3 more carry a co-author line that names an AI assistant (commit list; counted).
  The bus factor is one (inference).
- **AI use.**
  The [contributing guide][contrib], the coding guidelines, the README,
  and the pull request template state no rule on it
  (searched for "AI", "agent", "LLM", "generated", "claude", and "copilot"),
  but the tree carries [instruction files for coding agents][agents].
  They tell an agent to keep to C89 and the smallest change (L5-L12), and one rule reads:
  "A test never seen to fail proves nothing." (L299).
- **Stores.**
  [R0-03](../../topics/policy/R0-03-licence-strategy.md#android) records the listings.
  New here, from the [platforms page][ra-site] (observed):
  the Steam build has no core updater and offers its cores through Steam itself, to comply with the store's rules.
  The App Store build includes its cores ([changelog][changes], L219-L221).
  The security policy calls the Google Play build "years behind" (L16),
  while the [Game Boy survey](../../topics/systems/nintendo/R1-10-game-boy-family.md#frontends-and-mobile-apps) records
  a Play update of 2026-10-30: the statements disagree, and [`R3-06`][r306-play] finds the listing current, so the
  policy is stale.
- **Licences in one package.**
  The [licence table][lic] has about 190 core rows: 61 GPLv2, 48 GPLv3, 18 MIT, and 26 non-commercial (counted).
  A dynamic core is a separate library that the user fetches,
  but a static build links its core into one program with the GPL-3.0 frontend,
  and the App Store build ships its cores inside one package;
  whether those are linked or bundled as libraries was not checked.
  A non-commercial core in one program adds a restriction that the GPL does not allow,
  and a core under GPL-2.0 only cannot be combined with GPL-3.0 code (inference; a legal risk recorded as a finding).
  Which cores each static build ships was not checked.
- **Console ports.**
  The site marks seven console downloads as "an unauthorized homebrew port" (observed),
  and the tree carries the system kits and loaders those ports need, which the register closes.

### What emulator authors record

These rows come from approved studies and are secondary here.

| Emulator | What its study records |
|---|---|
| [SameBoy](../nintendo/R1-30-sameboy.md#what-works-poorly) | the API cannot handle variable frame rates; libretro's fork lags |
| [mGBA](../nintendo/R1-32-mgba.md#project-and-embedding) | the FAQ warns that the core is not always in step with upstream |
| [DuckStation](../sony/R1-40-duckstation.md#history-and-maintenance) | the core left the author's tree; the fork stopped merging |
| [Azahar](../nintendo/R1-36-azahar.md#what-works-poorly) | a user measured one to two frames more lag in the core; no cause given |
| [Flycast](../sega/R1-52-flycast.md#threads) | thread-safety repairs, and a fix for audio drift under libretro |
| [Panda3DS](../nintendo/R1-37-panda3ds.md#what-works-poorly) | the core reports no save states; libretro's page lists them |
| [melonDS](../nintendo/R1-34-melonds.md#parts-and-the-boundary) | the counter-example: a core that links the emulator as a library |
| [bsnes](../nintendo/R1-50-bsnes.md#games-options-and-per-game-rules) | the libretro target repeats the per-game rule list |
| [Snes9x](../nintendo/R1-51-snes9x.md#history-and-maintenance) | in the main tree since 1.54; four old snapshot cores live on as separate code bases |
| [Mesen](R1-61-mesen.md#parts-and-the-console-contract) | the MesenCE port is a fork with one added folder |

Cores kept in the author's own tree are the ones that these studies do not describe as lagging,
apart from SameBoy's mirror (inference from the set); Snes9x's in-tree core still ships beside old snapshot forks.
The [Dolphin](../nintendo/R1-53-dolphin.md) and [MAME](R1-54-mame.md) studies record nothing on libretro
(searched both for "libretro" and "RetroArch").

## What works well

- **A version number that has never been raised.**
  Additions are new request numbers that an old frontend refuses, and sub-interfaces carry their own versions,
  so the version has stayed at 1 ([`libretro.h`][h], L87-L97; inference from the version and the stated goal).
- **A small mandatory surface under a permissive notice.**
  Twenty-five entry points and five data callbacks make a working core,
  and the MIT header lets a core or frontend under any licence implement it;
  about 30 frontends and about 190 documented cores followed ([frontends page][fe-list]; [licence table][lic]).
- **Features that sit outside the core.**
  Because the frontend owns time, input, and presentation, and the state is one opaque block, rewind, run-ahead, replay,
  rollback netplay, shaders, and pacing work for every core that keeps the contract
  ([`runloop.c`][runloop], L10340-L10980).
- **Smooth audio and video together.**
  A static retune and a bounded proportional correction steer the buffer toward half full,
  with a published analysis and a shipped default of 0.005
  ([paper][drc-paper]; [`audio_driver.c`][adrv]; [`config.def.h`][defaults], L1534-L1536).
- **Reach.**
  Driver tables with null fallbacks, C89, no hard dependencies,
  and static linking with a launcher carry one program to 49 listed hosts ([README][readme], L62-L120).
- **Durable and sliced work.**
  States, save RAM, and the trust store are written to a temporary file and renamed,
  and long work runs in slices under a time budget
  ([`task_save.c`][tsave]; [`save.c`][save]; [`core_signature.h`][sig], L312-L314, comment).
- **Tests that need no games.**
  Fake cores and a checksum for each frame let the state features and netplay be tested end to end in public CI
  ([netplay test][np-e2e]; [lifetime suite][lifetime]).

## What works poorly

- **The frame is the only unit, at fixed rates.**
  A core cannot return in mid-frame or report a variable frame length, and input is sampled inside the frame call,
  at a time the header does not fix.
  The cause is the founding assumption of classic systems that always reach real time ([guide][dev], L122-L124).
  [SameBoy's](../nintendo/R1-30-sameboy.md#what-works-poorly) author states the limit.
  [Azahar's study](../nintendo/R1-36-azahar.md#what-works-poorly) records one to two frames more lag in the libretro
  core, measured by a user with no cause given; that it follows from the frame model is an inference.
- **Global state and thin thread rules.**
  With no instance handle, two machines need two copies of the library, and static builds lose second-instance run-ahead
  ([`runahead.c`][runahead], L474-L481); thread rules are by comment.
- **Everything rests on what a core declares.**
  Determinism and complete states cannot be checked by the frontend in advance;
  netplay detects a divergence only after it happens (inference),
  and the design document admits its guarantee is not one ([netplay README][np-readme], L131).
  A declaration can be wrong: Panda3DS's information file lists save states
  that the core refuses ([R1-37](../nintendo/R1-37-panda3ds.md#what-works-poorly)).
- **An API that only grows.**
  One hundred untyped requests, three generations of options, a reused number told apart by a flag,
  and a header of 10,164 lines; the changelog names a request that the header lacks.
- **Core versions do not track compatibility, and forks lag.** libretro builds every core from its own mirrors
  ([security policy][security], L7).
  A user report of 2022 says the downloader offers only unstable cores,
  and that core versions are not raised when compatibility breaks,
  so a version match does not prove two netplay peers compatible ([issue 14149][i-14149], description).
  The studies of [SameBoy](../nintendo/R1-30-sameboy.md#what-works-poorly),
  [mGBA](../nintendo/R1-32-mgba.md#project-and-embedding),
  and [DuckStation](../sony/R1-40-duckstation.md#history-and-maintenance) record forks that lag.
- **Options collide.**
  The pacing options exclude one another by rules kept in help text, rate control works only near the display rate,
  and the sample configuration contradicts the defaults.
  Threaded video is off by default except on two hosts, and the changelog carries crash fixes for it.
  The options arrived one at a time across releases from 1.7.2 to 1.18.0
  ([changelog][changes], version headings; observed).
  At the same commit the run loop also decides a pacing plan when rates are set, records which source held each frame,
  and tests those decisions, though the record does not
  yet set a priority ([R2-07](../../topics/techniques/R2-07-sync-and-latency.md#corrections-to-the-studies)).
- **Exposure.**
  Cores are native code with full access, from repositories that may be outside the team's control,
  and the policy and the signing code disagree ([security policy][security], L5-L26).
  One maintainer account carries most of the work, with no release in over a year (GitHub records, above).
  Static and store builds can link cores of mixed licences into one GPL-3.0 program
  ([licence table][lic]; inference; which cores each build ships was not checked).

## Implications for Rustalgia

These are recommendations for the owner, who decides.
Roadmap items are those of the [research roadmap][phase2].

- **The boundary (R2-10).**
  Three options exist: a boundary that is libretro-compatible, one that is libretro-shaped but Rustalgia's own,
  and one that differs, with a libretro adapter as one frontend.
  Recommended: the third.
  Rustalgia designs its own boundary first and writes the adapter as a thin, lossy client of it, not the reverse.
  The reasons are the limits above: a compatible boundary inherits the frame as the only unit, fixed rates,
  global state, and an untyped channel; SameBoy's study records the cost of the frame limit,
  and Flycast's records repairs to thread safety, whose link to the API's thin thread rules is an inference.
  The adapter then flattens the richer contract to one frame for each call,
  and melonDS shows that a core which links the emulator as a library needs no fork.
- **What to keep from libretro.**
  Its division of work is what made the features above possible: the frontend owns pacing, devices, files,
  and presentation, and the core is a machine that is asked to advance.
  State as an opaque block of bounded size, capability discovery that lets old and new parts meet,
  and an interface definition under terms of its own are worth keeping too.
- **What to change.**
  Recommended: an instance handle, so that two machines fit in one process; typed and versioned negotiation;
  a call that runs until a time or an event, with "run one frame" as a wrapper; reported frame lengths;
  a stated time at which input is sampled; and a rule for which call may come from which thread.
  Each answers one limit under "The API: limits of the contract".
- **States and determinism (R2-08, R2-09).**
  Recommended: decide the kinds of state at the start, a portable versioned one and a fast one for the same process,
  and say which feature uses which, as the header came to do late and through several requests.
  A tagged and versioned wrapper with room for frontend blocks, atomic writes, rewind stored as deltas,
  and a bound on every count read from a file follow RetroArch's practice and its repaired faults.
  Determinism and declared capabilities should be tested in CI, with a checksum of the state for each frame;
  RetroArch's two-process test is the model.
- **Sync (R2-06, R2-07).**
  Recommended: dynamic rate control as documented, with the three later changes,
  an exact-rate mode for variable-refresh displays and for content far from the display rate,
  and one pacing plan decided for each session from display rate, content rate, and settings,
  so that options cannot collide.
- **The adapter and its distribution.**
  Recommended: keep the adapter in Rustalgia's tree and build it in Rustalgia's CI,
  written from the header and the documentation and from no other core's code.
  A GPL-3.0 core with the MIT header is sound as a dynamic library;
  entering libretro's static and store builds raises the licence risk recorded above, and its distribution,
  which a user reports as unstable builds only, is outside Rustalgia's release control.
  Console ports of Rustalgia's own are not recommended, because they bring system kits that the register closes.
- **Practice.**
  Version both cores and states, so that netplay and saved states can refuse a mismatch.
  Generate the sample configuration and the documentation from the defaults.
  RetroArch's reach came with files of several hundred kilobytes and 329 documented settings;
  the design phase should ask which hosts earn that cost.

## Open questions

- How much latency does a libretro adapter add beside Rustalgia's own frontend on the same host?
  Only a measurement on a running core answers it; a phase 5 spike after [R5-01][phase5] would.
- Do states of Rustalgia's core compare equal across hosts, as RetroArch's netplay and replay need?
  [R5-06][phase5] tests the property.
- Do the three changes to rate control hold the buffer steady on real devices?
  The paper's result is a simulation and the code publishes none; a measurement in phase 5 would answer it.

## Sources

All sources were read on 2026-12-01; the corrections of 2026-12-04 read the files they name again that day,
at the same commit, and added [`settings_def_video_sync.h`][syncdefs].
RetroArch's files are fixed by commit `321fc95591f99e72d4f0dafeb6fd49fdf50f416d`,
the documentation's by commit `f25e7dda983271162e4bbb8ca247129d361f8f77`,
and the sample core's by commit `7c2ad112d7a5176de2191e473369668da8946b16`.
The closed paths named in Scope are not sources and are not listed.

RetroArch repository, [libretro/RetroArch][ra-repo]:

- The API: [`libretro.h`][h], by sections and by search; [`libretro_vulkan.h`][hv]; [`retro_common.h`][rcommon],
  notice only.
- Documents: [README][readme]; [changelog][changes], by keyword and its unreleased section;
  [contributing guide][contrib]; [coding guidelines][guide-code]; [security policy][security]; [`AGENTS.md`][agents],
  as data; [`.gitlab-ci.yml`][gitlab], job names; [netplay README][np-readme]; [database README][db-readme];
  [`mcp-server.md`][mcp]; [`ra_stress.md`][stress].
- Loop, drivers, and settings: [`runloop.c`][runloop]; [`retroarch.c`][retroarch]; [`driver.h`][driver];
  [`config.def.h`][defaults]; [`retroarch.cfg`][cfg]; [`configuration.c`][config]; [`core_info.h`][coreinfo];
  [`frontend_salamander.c`][launcher]; [`task_queue.c`][taskq]; [`msg_hash_us.h`][strings], by keyword;
  [`settings_def_video_sync.h`][syncdefs].
- Video and audio: [`video_driver.c`][vdrv]; [`input_driver.c`][idrv] and [`menu_driver.c`][mdrv], driver tables;
  [`video_driver.h`][vdrv-h]; [`video_thread_wrapper.h`][vthread]; [`video_shader_parse.h`][shparse];
  [`slang_blob.h`][blob]; [`audio_driver.c`][adrv]; [`audio_resampler.c`][resampler].
- State and network: [`task_save.c`][tsave]; [`save.c`][save]; [`state_manager.c`][rewind]; [`runahead.c`][runahead];
  [`bsvmovie.c`][bsv]; [`netplay_frontend.c`][np-code]; [`netplay_private.h`][np-priv]; [`task_database.c`][scan];
  [`cheevos.c`][cheevos]; [`core_signature.h`][sig].
- Tests: [lifetime suite README][lifetime]; [`netplay_e2e.py`][np-e2e], its opening description;
  workflows for [state tests][wf-state] and the [common library][wf-common]; the [fuzzing makefile][fuzz], its head.
- Records, through the GitHub API: the repository and organisation records, releases, tags, contributors, commit lists,
  advisories, and the descriptions of issues [6984][i-6984] and [14149][i-14149];
  and the saved file listing of the commit.

libretro documentation, [libretro/docs][docs-repo], development pages only: ["Developing Libretro Cores"][dev];
[overview][ov]; [licences][lic]; [frontends][fe-list]; [OpenGL cores][gl]; the rate-control [paper][drc-paper],
"Dynamic Rate Control for Retro Game Emulators", Arntzen, 2012-12-12; [slang shaders][slang], prose sections;
[network control interface][nci].

Other sources:

- [libretro-samples][samples]: its [test core][sample-core],
  and the size of the header copy beside it, from the contents API at the same commit.
- [RetroArch platforms page][ra-site], no version shown; [libretro blog][blog], front page.
- Wikipedia, ["RetroArch"][wp], revision 1388572261 of 2026-11-28; the article carries a "primary sources" banner.
- Approved notes: the studies [R1-30](../nintendo/R1-30-sameboy.md), [R1-32](../nintendo/R1-32-mgba.md),
  [R1-34](../nintendo/R1-34-melonds.md), [R1-36](../nintendo/R1-36-azahar.md), [R1-37](../nintendo/R1-37-panda3ds.md),
  [R1-40](../sony/R1-40-duckstation.md), [R1-50](../nintendo/R1-50-bsnes.md), [R1-51](../nintendo/R1-51-snes9x.md),
  [R1-52](../sega/R1-52-flycast.md), [R1-53](../nintendo/R1-53-dolphin.md), [R1-54](R1-54-mame.md),
  and [R1-61](R1-61-mesen.md); the survey [R1-10](../../topics/systems/nintendo/R1-10-game-boy-family.md);
  [R0-03](../../topics/policy/R0-03-licence-strategy.md); and, for the corrections of 2026-12-04,
  the phase 2 studies [R2-03](../../topics/techniques/R2-03-timing-and-scheduling.md),
  [R2-04](../../topics/techniques/R2-04-video-2d.md), [R2-07](../../topics/techniques/R2-07-sync-and-latency.md),
  [R2-08](../../topics/techniques/R2-08-save-states.md), [R2-09](../../topics/techniques/R2-09-netplay.md),
  [R2-10](../../topics/techniques/R2-10-core-and-frontend.md), [R2-11](../../topics/techniques/R2-11-media-formats.md),
  and [R2-14](../../topics/techniques/R2-14-debugging-and-tools.md).

[adrv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/audio/audio_driver.c
[agents]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/AGENTS.md
[blob]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/drivers_shader/slang_blob.h
[blog]: https://www.libretro.com/
[bsv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/bsv/bsvmovie.c
[cfg]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/retroarch.cfg
[changes]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[cheevos]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/cheevos/cheevos.c
[config]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/configuration.c
[contrib]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CONTRIBUTING.md
[coreinfo]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/core_info.h
[db-readme]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-db/README.md
[defaults]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/config.def.h
[dev]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/cores/developing-cores.md
[docs-repo]: https://github.com/libretro/docs
[drc-paper]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/archive/ratecontrol.pdf
[driver]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/driver.h
[fe-list]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/frontends.md
[fuzz]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/test/fuzz/Makefile
[gitlab]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.gitlab-ci.yml
[gl]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/cores/opengl-cores.md
[guide-code]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CODING-GUIDELINES
[h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[hv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro_vulkan.h
[i-14149]: https://github.com/libretro/RetroArch/issues/14149
[i-6984]: https://github.com/libretro/RetroArch/issues/6984
[idrv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/input_driver.c
[launcher]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/frontend/frontend_salamander.c
[lic]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/licenses.md
[lifetime]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/samples/runahead/lifetime/README.md
[mcp]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/docs/mcp-server.md
[mdrv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/menu/menu_driver.c
[nci]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/retroarch/network-control-interface.md
[np-code]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/netplay_frontend.c
[np-e2e]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/samples/network/netplay_e2e/netplay_e2e.py
[np-priv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/netplay_private.h
[np-readme]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/README
[ov]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/libretro-overview.md
[phase2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[phase5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ra-repo]: https://github.com/libretro/RetroArch
[ra-site]: https://www.retroarch.com/?page=platforms
[rcommon]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/retro_common.h
[readme]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/README.md
[resampler]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/audio/resampler/audio_resampler.c
[retroarch]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/retroarch.c
[rewind]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/state_manager.c
[runahead]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runahead.c
[runloop]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runloop.c
[sample-core]: https://github.com/libretro/libretro-samples/blob/7c2ad112d7a5176de2191e473369668da8946b16/tests/test/libretro-test.c
[samples]: https://github.com/libretro/libretro-samples
[save]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/save.c
[scan]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/tasks/task_database.c
[security]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/SECURITY.md
[shparse]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_shader_parse.h
[sig]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/core_signature.h
[slang]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/development/shader/slang-shaders.md
[strings]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/intl/msg_hash_us.h
[stress]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/tools/ra_stress.md
[syncdefs]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/settings/settings_def_video_sync.h
[taskq]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/queues/task_queue.c
[tsave]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/tasks/task_save.c
[vdrv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_driver.c
[vdrv-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_driver.h
[vthread]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_thread_wrapper.h
[wf-common]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.github/workflows/Linux-libretro-common-tests.yml
[wf-state]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/.github/workflows/Linux-state-runahead-tests.yml
[wp]: https://en.wikipedia.org/w/index.php?title=RetroArch&oldid=1388572261
[r306-play]: ../../topics/hosts/R3-06-android-distribution.md#google-play-how-emulators-meet-the-code-rule
