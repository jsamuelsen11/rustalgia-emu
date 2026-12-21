---
title: Audio, windowing, and input libraries
roadmap_item: R4-06
status: approved
date: 2026-12-07
---

# Audio, windowing, and input libraries

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Who owns the event loop](#who-owns-the-event-loop)
  - [Apple's scene life cycle](#apples-scene-life-cycle)
  - [Frame timing, scaling, and fullscreen](#frame-timing-scaling-and-fullscreen)
  - [Releases, tiers, and maintenance of the window layers](#releases-tiers-and-maintenance-of-the-window-layers)
  - [Audio: cpal 0.18](#audio-cpal-018)
  - [Audio: SDL 3 and the native paths](#audio-sdl-3-and-the-native-paths)
  - [Real-time priority and resamplers](#real-time-priority-and-resamplers)
  - [Input: gilrs, SDL 3, and the mapping file](#input-gilrs-sdl-3-and-the-mapping-file)
  - [Input on the phones, Windows, Linux, and Steam](#input-on-the-phones-windows-linux-and-steam)
  - [What each combination costs](#what-each-combination-costs)
  - [The web and a mixed desktop](#the-web-and-a-mixed-desktop)
  - [Legal risks](#legal-risks)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. SDL 3 for all three on desktop](#1-sdl-3-for-all-three-on-desktop)
  - [2. winit with cpal and gilrs](#2-winit-with-cpal-and-gilrs)
  - [3. winit for windows, SDL 3 for input and audio](#3-winit-for-windows-sdl-3-for-input-and-audio)
  - [4. Native per-host code behind Rustalgia's own traits](#4-native-per-host-code-behind-rustalgias-own-traits)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which windowing, audio, and input libraries Rustalgia's desktop and web frontend should use,
and what the Swift and Kotlin phone shells that [`R3-09`][r309-rec] recommends take from Rust.

The evidence favours, for the owner to decide, SDL 3 for all three services on Windows, Linux, and macOS,
reached through the thin sdl3-sys binding behind Rustalgia's own traits; winit, cpal, and gilrs on the web;
and on the phones native windows, life cycle, and input in the shells, with only the shared Rust library,
wgpu through a window handle, and cpal for the audio device stream taken from Rust,
each service with a fallback named in the [Recommendation](#recommendation).

winit has not adopted Apple's scene life cycle in any release or on master, while SDL shipped it in 3.4.0,
and Apple says the next major SDK after iOS 26 will require it.
Of the desktop libraries, only SDL 3 gives pads motion, touchpads, and the real type behind Steam's virtual pads.
And the Rust route adds 149 packages beyond wgpu against 12 for SDL through sdl3-sys,
but needs no CMake and reaches the browser, which SDL reaches only through Emscripten
(calculated from two published lock files).

## Scope

- Question: which windowing, audio, and input libraries should the desktop and web frontend use,
  and what do the phone shells take from Rust?
- Covered: window and event-loop ownership, frame timing, scaling and fullscreen, audio device output,
  real-time priority and device changes, gamepads, sensors, rumble, and mapping data,
  the cost of each combination in dependencies, build tools, churn, and licences, and the web.
  Left to other items: graphics libraries ([`R4-05`][r405]), interface toolkits ([`R4-07`][n407]),
  the Swift and Kotlin bridges ([`R4-02`][r402-frames], [`R4-03`][r403]), build times and releases ([`R4-12`][r412]),
  and every measurement (phase 5, [`R5-01`][ph5] above all).
  Builds by link on the approved notes listed under [Sources](#sources), chiefly [`R3-09`][r309-crates]
  (crate table, SDL's mobile shape, the host split),
  [`R2-13`][r213-rec] (the host input layer), and [`R2-06`][r206-impl] and [`R2-07`][r207-hosts]
  (what audio output and pacing need).
- Researched on 2026-12-07 against iOS 26 and the iOS 27 SDK
  (Apple's TN3187, revision of 2026-03-16),
  Android API levels as the reference pages give them (last updated 2026-11-26 and 2026-12-04), Windows 10 and 11
  (Microsoft Learn pages dated 2018-05-31 and 2024-12-13),
  PipeWire 1.6.12, winit 0.30.13 and 0.31.0-beta.4, SDL 3.4.22, cpal 0.18.2, gilrs 0.11.2, sdl3 0.23.0,
  and sdl3-sys 0.7.4.
- Sources, read by tier under [ADR 0006][adr6] and the [register][reg]: open-tier code,
  pinned and described at the level of parts, of SDL, TetaNES, jgenesis, and SDL_GameControllerDB;
  code and issues of repositories registered as other, pinned: winit, cpal, gilrs, sdl3-rs, and cubeb's README;
  docs.rs and crates.io; the SDL wiki; maker documentation from Apple, Android, Microsoft Learn, the Rust project, MDN,
  PipeWire, and Valve.
  Prose only, for lines the result proposes: the READMEs of raw-window-handle, audio_thread_priority, and evdev,
  and the AGDK game SDK's licence.
  No reader session was used.
  Not examined, as the register closes them: TetaNES's `tetanes-core/test_roms`, `tetanes-core/game_d*`,
  `tetanes-utils/src/bin/generate-db`, `docs`, `vendored`, `tetanes/assets/roms`, and `tetanes/shaders/crt-easymode`;
  jgenesis's `backend/s32x-core/src/bootro*`, `backend/s32x-core/src/sh2_*`, `backend/s32x-core/src/m68k_vectors*`,
  `backend/snes-core/src/apu/bootro*`, `backend/snes-core/src/apu/dsp/tables*`, `backend/snes-coprocessors/src/cx4*`,
  `backend/ym-opll/src`, `backend/genesis-components/src/cartridge/external/`,
  `backend/smsgg-core/src/memory/metadata*`, the three `cheats` folders under `config` and `common`,
  and `frontend/jgenesis-renderer/src/glsl/mmpx_e*`; and Valve's `partner.steamgames.com/documentation/` pages,
  which carry a confidentiality banner and are not cited.
  No section of an open file was skipped under the hazard rule, and code examples in prose pages were not read.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass re-read each disputed source and corrected the note.
  Blocked (research log): the guard refused metadata and commit look-ups for raw-window-handle, audio_thread_priority,
  windows-rs, and evdev, so their READMEs are cited on the default branch or through crates.io;
  it also refused the verifiers' and the fix pass's fetches of gilrs at GitLab,
  so the gilrs claims rest on a gatherer's reading alone.
  Leads in a winit issue (forks, a gist, app-delegate crates) were not opened.
  Nothing was built or run; every count is a published figure or a calculation over a pinned file.

## Findings

### What the approved notes already settle

[`R3-09`][r309-rec] recommends one Rust frontend for the desktops and the web over a "library band",
Rust crates or SDL 3, and thin Swift and Kotlin shells on the phones over one shared Rust library,
and leaves the band to this note with its criteria; on its evidence SDL 3 leads for desktop input and audio,
and winit is needed for the web (an inference there).
Its [crate table][r309-crates] records what winit, cpal, gilrs, and SDL cover per service,
and its [SDL section][r309-sdl] infers that SDL owns the Java activity or the iOS app delegate.
[`R2-13`][r213-rec] recommends SDL 3 for desktop input and platform APIs on phones behind one layer of Rustalgia's own,
and lists what that layer needs ([`R2-13`, "Implications"][r213-impl]).
[`R2-06`][r206-impl] says the audio library is chosen by what it reports, and leaves rubato or an own resampler here.
[`R3-08`][r308-rec] recommends SDL 3's audio on Windows for its smaller periods,
[`R3-04`][r304-rec] cpal on Android with own AAudio as fallback,
and [`R3-02`][r302-rec] a RemoteIO unit through cpal or a thin own layer on iOS, the Swift shell owning the session.
[`R4-04`][r404-rec] admits SDL 3 as a C library worth binding.
The findings below add what those notes leave open.

### Who owns the event loop

winit's event loop must be created once, on the main thread,
and running it blocks until exit on the desktops and Android; on iOS it calls UIKit's application main,
which never returns, and on the web it returns at once while the browser delivers events
([winit event_loop.rs][w-loop], lines 58 to 75 and 240 to 276; observed).
Its docs say the older polling style was dropped because it "can't be implemented properly on some platforms
(e.g Web, iOS) and works poorly on most other platforms" ([winit 0.31 beta docs][w-docs], "Event handling").
A pump mode, where the app calls in, exists only on Windows, macOS, Android, Redox, X11, and Wayland,
and the docs discourage it beyond compatibility (same page; observed).

SDL 3 offers two shapes: the app keeps its own main loop and polls, or SDL calls the app back each frame,
which iOS prefers, Emscripten requires, and which works everywhere; SDL still expects most apps to keep their own main
([README-main-functions][sdl-main], lines 65 to 104; observed).
The callback rate is a hint in hertz that respects fractions such as 59.94, or "waitevent" to run only on events
([SDL wiki, callback rate][wiki-rate]; observed).
On Android SDL's loop blocks while the app is paused, which its README calls better for battery
([README-android][sdl-android], "Activity lifecycle"; observed).
SDL's fullscreen-mode call is to be made only on the main thread
([SDL wiki, fullscreen mode][wiki-fs], "Thread Safety"), and so, by inference, are its other window calls.

So on desktops winit owns the loop until exit, while SDL can be polled by Rustalgia's loop or drive it by callback
(inference from the sources above).
winit's master merged external event-loop providers on 2026-12-02, letting a back end plug in from outside winit
([pull request 4818][w-4818]); none is published (inference; nothing searched beyond the pull request).

### Apple's scene life cycle

Apple's TN3187 says, in its overview: "In the next major release following iOS 26,
UIScene lifecycle will be required when building with the latest SDK" ([TN3187][tn3187], revision of 2026-03-16).
Apple's Upcoming Requirements page lists, as current on 2026-12-07,
that uploads since 2026-04-28 must be built with Xcode 26 and the iOS 26 SDK,
and lists no requirement yet for the iOS 27 SDK
([Upcoming Requirements][apple-req]; searched for "scene", "27", and "SDK"; observed).
A user reported on 2026-11-08 that with the iOS 27.2 SDK an app without scenes is refused at launch,
and that winit 0.30 then shows a black window ([winit issue 4224][w-4224]; lead, not checked against Apple).

winit has no scene support at 0.30.13, 0.31.0-beta.4, or master `8308b12`: neither changelog names scenes or UIKit
([unreleased changelog][w-unrel]; [0.31 changelog][w-031]; both searched),
and the UIKit back end's seven files include none for scenes ([winit-uikit folder][w-uikit]; listing only; observed).
The tracking issue, opened 2025-05-15, is open;
the Apple maintainer said that day he was migrating and on 2026-02-15 answered "No update sorry" ([issue 4224][w-4224]).
Two community pull requests would add it, both open and unreviewed by a maintainer: [4723][w-4723]
(opened 2026-09-29, tested by its author on iOS 17, 26, and 27 simulators)
and [4888][w-4888] (opened 2026-12-07 by a Slint developer; sizes windows to the scene, not the screen; observed).

SDL merged scene support on 2025-10-31
([SDL pull request 14366][sdl-14366]; metadata only)
and shipped it in 3.4.0, whose notes say "SDL now supports window scenes" ([SDL 3.4.0][sdl-340], iOS section).
So a winit iOS app needs a fork, a patch, or a custom delegate once the iOS 27 SDK is required,
while a Swift shell owns its scene itself (inference; [`R3-02`][r302-life] covers the shell's life cycle).

### Frame timing, scaling, and fullscreen

winit's redraw request "aligns with the windowing system drawing loop";
its pre-present notification schedules a Wayland frame callback and is "Unsupported" on every other host
([winit-core window.rs][w-win], doc comments before lines 819 and 853; observed).
The same comment says redraws follow the system's paint messages on Windows
and the browser's animation frame on the web.
So winit gives no vsync, display-link, or Choreographer callback anywhere but Wayland and the web;
timing comes from the graphics present mode or native code (inference, as [`R2-07`][r207-hosts] records per host).
SDL's per-frame callback may run at the display's refresh rate or a rate the platform sets,
and iOS and Wayland can pace it ([README-main-functions][sdl-main], lines 94 to 98 and 160 to 180; observed);
its rate hint, by contrast, defaults to running as fast as possible ([SDL wiki, callback rate][wiki-rate]).

On scale, winit returns physical sizes and sends a change event when a window moves between monitors
([winit 0.31 beta docs][w-docs], "UI scaling").
On Android its scale query says: "This is currently unimplemented, and this function always returns 1.0",
at master and at 0.30.13 ([window.rs at `8308b12`][w-win]; [window.rs at `e9809ef`][w-win30], lines 546 to 549),
so a winit Android build reads density natively (inference).
On Windows winit makes the process per-monitor DPI aware, version 2 first
([winit-win32 dpi.rs][w-dpi], lines 21 to 36; observed).
SDL 3 separates a display's content scale, a window's pixel density, and their product,
and tells apps to take the pixel size from SDL rather than multiply,
since its back ends compute what each compositor requires ([README-highdpi][sdl-hidpi], lines 1 to 50; observed).

Exclusive fullscreen: winit's Wayland back end ignores the request, and on macOS it hides the dock and menu bar,
so borderless is suggested there ([winit-core window.rs][w-win], doc comment before line 1274; observed).
SDL sets borderless or an exclusive mode with one call;
on some window systems the change lands later unless the app waits for it with a separate call
([SDL wiki, fullscreen mode][wiki-fs]; observed).
An emulator that scales its own output needs only borderless, which both give everywhere
(inference; [`R2-04`][ph2] covers scaling).

### Releases, tiers, and maintenance of the window layers

winit's stable line is 0.30.13 of 2026-03-02; 0.31 has been in beta since 2025-11-16, beta 4 on 2026-10-24,
with its milestone at 25 open and 61 closed items and no due date
([winit releases][w-rel]; [milestones][w-ms]; observed).
Downloads favour 0.30.13 (about 24.5 million) over all 0.31 betas
(about 0.43 million),
and bevy_winit 0.20.1, eframe 0.38.0, and iced_winit 0.14.1 all require 0.30
([winit on crates.io][cr-winit]; calculated from its figures).
0.31 splits winit into per-platform crates
([CODEOWNERS][w-owners], per-crate paths; observed),
changes how the loop takes its handler, and raises the minimum Rust to 1.86, 1.88 on master
([0.31 changelog][w-031], lines 161 to 381; [winit README][w-readme], lines 40 to 67; observed).
Its tier table guarantees x86 Windows and Linux, macOS, Android on 64-bit Arm, and the web; Windows on Arm,
Linux on 64-bit Arm, and iOS are only guaranteed to build
([winit 0.31 beta docs][w-docs], "Platform/Architecture Support"; observed).
The per-feature table that [`R3-07`][r307-libs] cited is gone from master's FEATURES file,
which says platform-specific features are not kept by the core maintainers ([FEATURES.md][w-feat], lines 1 to 49).

winit's code owners file names one owner each for Android, Apple, Wayland with X11, the web, and Redox,
and marks the Windows back end "UNOWNED" ([CODEOWNERS][w-owners]).
On 2026-12-07 winit had 543 open issues, Windows the largest platform label at 115;
the Apple maintainer's last master commit in the year was dated 2026-07-23
([winit issue search][w-issues] and [commit list][w-commits]; observed).

SDL released 3.4.22 on 2026-12-01 and a patch release monthly since 3.4.8
([SDL 3.4.22][sdl-rel]; observed).
sdl3-sys 0.7.4+SDL-3.4.22 (Zlib) carries the SDL release it binds in its version,
while the safe sdl3 crate (MIT) made seven breaking releases in a year
(0.17 to 0.23),
five since 2026-09-06, declares no minimum Rust, and its README warns "Expect some bugs and missing features"
([sdl3-rs README][sdl3rs], lines 12 to 28; [sdl3 on crates.io][cr-sdl3]; counts calculated).
One maintainer wrote about 61 % of sdl3-rs's human commits in the year
(calculated from the [sdl3-rs commit list][sdl3rs-commits]).
raw-window-handle 0.6.2, required by wgpu 31 and optional in winit and sdl3, is the common handle type
([raw-window-handle][rwh], default branch; crates.io dependency records);
[`R3-09`][r309-crates] records that wgpu takes a surface from any provider.

### Audio: cpal 0.18

cpal 0.18.2 of 2026-08-16 (Apache-2.0, minimum Rust 1.85) is callback only:
the app hands a closure that a back-end or system thread calls, and supplies its own ring
([cpal changelog][cpal-log]; observed; no push interface, by inference from the changelog and [`R2-06`][r206-crates]).
Version 0.18.0 unified errors, with kinds for device busy, device changed, real-time refused, and permission denied,
stopped starting streams on creation, and added native PipeWire and PulseAudio hosts, with PipeWire, then PulseAudio,
then ALSA as the Linux default order (same file, lines 153 to 255).
On a lost default device, WASAPI streams reroute,
CoreAudio now reroutes or reports the device gone instead of falling silent,
and iOS reports a changed device when headphones are unplugged (same file, lines 214 to 255 and 323 to 324).
0.18.2 reports xruns (underruns or overruns) as an error kind on AAudio, CoreAudio, PipeWire, and WASAPI capture,
adds hardware latency to iOS timestamps, and resumes iOS streams after an interruption (same file, lines 93 to 142).
Unreleased changes on main rename parts of the interface, so the next release breaks it
(same file, lines 8 to 91; inference from the entries marked breaking).

Per host at main `0fe035a`: WASAPI is shared mode with the older initialisation call and the engine's own conversion,
with no `IAudioClient3` and no exclusive mode
([wasapi device.rs][cpal-wasapi], lines 61 to 63, 650 to 712, and 915 to 960; observed),
which has been an open request since 2016-03-02
([cpal issue 106][cpal-106]);
an open proposal would replace the WASAPI host to escape COM threading bugs ([cpal issue 1416][cpal-1416]).
The iOS host is a RemoteIO unit that sets no session category (searched [ios.rs][cpal-ios] for "category"; observed).
On Android cpal's maintainer wrote that AAudio has no native device-change hook and that the Java-only class
that offers one is out of cpal's reach ([cpal issue 1255][cpal-1255], comment of 2026-07-10).

Of 83 open cpal issues, ALSA has 15, WASAPI 9, CoreAudio 7, and AAudio 3 ([cpal issues][cpal-issues]; counted by label).
Three bear on Rustalgia: an AAudio buffer tuner that never grows the buffer
because ndk 0.9.0 misreports a successful call, shrinking 768 frames to 288 on a Galaxy A56 with Android 16,
in 0.18.2 and on main ([issue 1414][cpal-1414];
the reporter tested the ndk call on the device and reasoned the cpal path from code);
playback timestamps seconds ahead after a pause on AAudio (issue 1424) and double-counted on macOS (issue 1398)
(titles; [cpal issues][cpal-issues]).
TetaNES, the one studied Rust emulator on cpal read here, feeds a lock-free ring steered to half full,
falls back to the device's rate, and only logs a stream error, so a lost device is not reopened
([TetaNES audio.rs][teta-audio], lines 4 to 24, 80 to 95, 150 to 151, and 697; observed).

### Audio: SDL 3 and the native paths

SDL 3 routes all audio through streams that accept any amount of data in any supported format and convert it,
and that can also call the app back, so it offers both push and pull;
a device opened as the default migrates when headphones arrive or the system default changes
([SDL wiki, audio][wiki-audio]).
At 3.4.22 a lost device is replaced by a stand-in that keeps consuming data,
the device thread runs at "time critical" priority for playback,
and with no hint the default buffer is 1,024 frames from above 22.05 kHz to 48 kHz
([SDL_audio.c][sdl-audio-c], lines 151 to 170, 302 to 335, and 858; observed), 21.3 ms at 48 kHz (calculated).
On Apple hosts SDL uses Audio Queue services, not RemoteIO, with three buffers, more when each would be under 15 ms
([SDL_coreaudio.m][sdl-ca], lines 812 to 830; observed),
and on iOS it sets the session itself, playback category with mixing by default
(same file, lines 404 to 465; observed; [SDL wiki, audio category][wiki-cat]).
On Android it loads AAudio at run time, asks for low latency and a 20 ms callback by default,
sizes the buffer from bursts only when the app sets the buffer-size hint,
and rebuilds the stream on another thread after a disconnect or a background freeze
([SDL_aaudio.c][sdl-aaudio], lines 85 to 98, 362 to 380, 418 to 432, and 550 to 566; observed).
23 open SDL issues name audio, among them PipeWire stutter in one game and brief WASAPI dropouts
([SDL issues][sdl-issues]; titles only).

The makers' rules set what any library must do.
Microsoft: since Windows 10 version 1607 a WASAPI app can join automatic stream routing
([automatic stream routing][ms-route], dated 2018-05-31);
an app on the default device recovers from an invalidated endpoint by releasing and re-creating its client
([invalid-device error][ms-invalid], 2018-05-31);
and "by default all applications in Windows 10 and later will use 10-ms buffers",
smaller ones needing `IAudioClient3` or AudioGraph ([low latency audio][ms-lowlat], 2024-12-13).
So cpal's shared-mode default sits near 10 ms per period and SDL can go lower where the driver allows
(inference with [`R3-08`][r308-audio]).
Google: a disconnected AAudio stream must be closed,
and from an error callback "the stopping and closing of the stream must be done from another thread.
Otherwise you may have a deadlock." ([AAudio guide][aaudio], last updated 2026-11-26).
Apple: audio workgroups exist since macOS 11 and iOS 14,
and an app whose only real-time thread is the one the audio frameworks provide needs no extra work
([audio workgroups][apple-wg]; observed), so emulation on its own thread feeding a ring needs none (inference).

cubeb, the C library that PCSX2 ([`R1-42`][r42-audio]), DuckStation ([`R1-40`][r40-audio]), Azahar
([`R1-36`][r36-audio]), and Dolphin ([`R3-08`][r308-cpal]) use, lists no iOS back end and puts ALSA and JACK at Tier 3,
"Status unclear" ([cubeb README][cubeb]; searched the table).

### Real-time priority and resamplers

cpal's real-time feature pulls in audio_thread_priority, and on AAudio asks for the low-latency mode,
reporting a refusal ([cpal Cargo.toml][cpal-cargo], lines 16 to 76; [cpal changelog][cpal-log], lines 177 to 178).
audio_thread_priority 0.38.0 (MPL-2.0) promotes threads on macOS, Windows (the "Pro Audio" scheduler task), and Linux
(rtkit, or the scheduler directly where allowed), and elsewhere is "a no-op that reports success"
([audio_thread_priority][atp]), so on the phones the system's callback thread is what counts (inference).
PipeWire 1.6.12's real-time module sets real-time scheduling directly where the process's real-time limit allows,
and otherwise falls back to the realtime portal or rtkit, all three on by default ([PipeWire RT module][pw-rt]).

Both device libraries convert rates themselves: WASAPI's engine for cpal, SDL's streams, PipeWire's graph
(sections above).
Under [`R2-06`][r206-impl] the core resamples to the rate the frontend sets and takes the ratio,
so device-side conversion only meets a granted rate (inference).
For that resampler, rubato 5.1.0 (MIT OR Apache-2.0) released two major versions in five months;
the alternatives are older: [samplerate 0.2.4][cr-samplerate] (BSD-2-Clause, 2021), [speexdsp-resampler 0.1.0][cr-speex]
(BSD-3-Clause, 2020; a 2022 release was yanked),
and [soxr 0.6.0][cr-soxr] (LGPL-2.1, 2024, a C library) ([rubato on crates.io][cr-rubato]; crates.io records).

### Input: gilrs, SDL 3, and the mapping file

The gilrs claims in this paragraph rest on a gatherer's reading of the pinned README and tracker;
the guard refused later fetches (research log). gilrs 0.11.2 of 2026-05-30 gives one named layout,
SDL-format mapping strings, hot-plug that reuses an identity on reconnect, rumble, and power information;
its table supports Linux, BSD, Windows, and macOS (no rumble) and the web, and Android not at all
([gilrs README][gilrs-readme], lines 11 to 19 and 65 to 74; observed).
On Windows its default back end "requires an in focus window"
(same README, lines 93 to 100); on Linux it reads event nodes directly and needs libudev to build (lines 82 to 90).
Android support has been an open issue since 2017
([gilrs issue 56][gilrs-56]),
an iOS back end on Game Controller waits for a rebase, with no rumble and a 16 ms sampling poll
([merge request 177][gilrs-177]; observed),
and gyroscope and accelerometer have been requested since 2021 ([gilrs issue 106][gilrs-106]).
Until an unreleased fix, its rumble worker sent idle pads a zero-strength update every 50 ms, crashing Switch Pro pads
([gilrs issue 210][gilrs-210]; observed).

SDL 3's gamepad layer sits over a joystick layer and turns a mapping string into named positions;
optional features are "rumble, color LEDs, touchpad, gyro, etc." as controller and OS allow,
and the wiki asks every app to support hot-plugging ([SDL wiki, gamepads][wiki-pad]).
Device events carry nanosecond timestamps, and sensor events a separate sensor clock
([device events][wiki-padev]; [sensor events][wiki-sensor]).
Rumble takes two motors with a duration, each call replacing the last ([SDL wiki, rumble][wiki-rumble]).
The safe sdl3 0.23.0 gamepad type offers rumble, LED, touchpads, and identity but no sensor reads,
and its events include no gamepad sensor event
([sdl3 gamepad][sdl3-pad]; observed), so pad motion needs sdl3-sys (inference).

SDL_GameControllerDB (zlib) is a community database for SDL 2.0.10 and later, keyed by GUID and platform
([GameControllerDB README][gcdb], lines 1 to 25).
At commit `7593c5f` [its mapping file][gcdb-txt] held 2,302 mappings: 874 Windows, 754 Linux, 333 macOS, 299 Android,
and 42 iOS (counted by a gatherer).
The README asks apps to download the file and load it ([GameControllerDB README][gcdb], lines 6 to 15).
SDL ships its own built-in mappings in the same format,
whose comment points to Steam's configuration and SDL's mapping tool as their sources
([SDL_gamepad_db.h][sdl-gpdb], lines 23 to 30; observed).
gilrs bundles the community file, and Steam passes mappings in the same format through an environment variable
([gilrs README][gilrs-readme], lines 11 to 13 and 25 to 26; [gilrs changelog][gilrs-log], line 277; gatherer's reading,
as above).

### Input on the phones, Windows, Linux, and Steam

Apple: Game Controller's live-input class (iOS 17, macOS 14) buffers snapshots in a queue when asked
([live input][gc-live]; observed),
and motion profiles carry capability flags and may need switching on
([GCMotion][gc-motion]; observed).
objc2-game-controller 0.3.2 (Zlib, Apache-2.0, or MIT, released 2025-10-04) binds the framework,
live input and motion included ([objc2-game-controller features][objc2-gc]; observed).
The framework posts a notice when a pad connects
([connect notification][gc-connect], from iOS 7),
and drives rumble through haptic engines created per actuator location ([GCDeviceHaptics][gc-haptics], from iOS 14).

Android: android-activity 0.6.1 enables only the X and Y axes by default, so stick, trigger,
and hat axes are switched on by the app, and it exposes no device list, vibration, lights, or sensors
([android-activity][aa-docs]; observed).
The platform reports added and removed devices from API 16
([device listener][and-listener]),
and per-device sensor, vibrator, lights, and battery managers from API 31, Android 12
([InputDevice][and-device]; pages last updated 2026-12-04; observed).
Motion events batch earlier samples as history within one event
([MotionEvent][and-motion], "Batching"),
and the system maps a pad's key and axis codes through key layout files chosen by vendor and product
([key layout files][aosp-kl]; observed).
Google's Game Controller library (Paddleboat) adds layouts, rumble, lights, motion, and mapping from API 19
([Game Controller library][agdk-pad]);
its source is Apache-2.0 by its licence file ([game SDK][gamesdk]), and no Rust crate binds it
([crates.io search][cr-paddle] for "paddleboat").

Windows: the windows crate 0.101.0 has features for Windows.Gaming.Input, XInput, and HID, but none for GameInput
(searched its 674 feature names; [windows on crates.io][cr-windows]); [`R3-08`][r308-libs] has the rest.
Linux: the evdev crate 0.13.2 is a transport:
"There is no abstraction for gamepad-like devices that allows mapping button numbers to logical buttons,
nor is one planned." ([evdev][evdev], "Limitations").
Steam: Steam Input gives an action API and raw motion through the Steamworks SDK
([Steam Input][steam-input]), which is taken under Valve's own terms.
Those terms sit on a page marked confidential, `partner.steamgames.com/documentation/`,
so it is not linked and its terms are not described (research log: a verifier's fetch showed the banner).

| Need from [`R2-13`][r213-impl] | gilrs 0.11.2 | SDL 3, through sdl3-sys | Apple Game Controller | Android platform |
|---|---|---|---|---|
| Hosts | desktops, web | desktops and phones | iOS, macOS, tvOS | Android |
| Timestamps | per event | nanoseconds per event | snapshots in a queue | per event, with history |
| Identity, hot-plug | ID kept on reconnect | GUID, path, serial | connect notices | listener from API 16 |
| Mapping data | SDL file, bundled | own table built in; SDL file loadable | user remap (from memory) | key layouts |
| Rumble | two motors, none on macOS | two motors, triggers | haptic engines | vibrator manager, API 31 |
| Motion, touchpad | no | yes | motion profile, touchpad | sensor manager, API 31 |

Sources: this section and the one before; the table is the note's own arrangement.

### What each combination costs

Counted over published lock files, beyond wgpu, which Rustalgia takes either way: winit, cpal,
and gilrs add 149 packages (winit 126, cpal 32, gilrs 14 alone),
while SDL 3 adds 21 through the safe crate and 12 through sdl3-sys, mostly build tools;
jgenesis's SDL 3 and winit together add 148
([TetaNES Cargo.lock][teta-lock]; [jgenesis Cargo.lock][jg-lock];
calculated by a gatherer with a script over each lock's package lists, upper bounds
since a lock covers every target). winit's default closure carries Wayland decorations, X11 and Wayland loaders,
Android glue, and 16 objc2 crates (observed in the TetaNES lock).

Neither route is free of C on Linux: cpal needs the ALSA development files even with PipeWire, and gilrs needs libudev
([cpal README][cpal-readme]; [gilrs README][gilrs-readme]).
SDL built from source needs CMake and a C compiler,
and sdl3-sys says "Typically it's better to use a prebuilt SDL library" and that SDL advises against static linking
([sdl3-sys README][sdl3-sys]).
SDL links only against glibc on Linux and loads the rest at run time,
and its guide lists 32 packages for a full build on Ubuntu 18.04 plus 4 more from 22.04
([README-linux][sdl-linux], lines 3 to 25; count calculated).
SDL's dynamic API lets a user replace a statically linked SDL, though SDL would "rather you ship a shared library"
([README-dynapi][sdl-dynapi], lines 22 to 30 and 79 to 80).
jgenesis builds SDL 3 from source by default, links it statically for its AppImage,
and keeps its own egui-to-SDL glue crate
([jgenesis BUILD.md][jg-build], lines 5 to 30; [jgenesis GUI manifest][jg-gui], lines 12 to 18 and 68 to 79;
[jgenesis manifest][jg-cargo]; observed).

The compressed source of sdl3-src 3.4.22 is 5,759,611 bytes, about 5.5 MiB, against 984,985 bytes for winit, cpal,
and gilrs together; SDL's Windows x64 runtime archive is 1,168,379 bytes, about 1.1 MiB
([sdl3-src on crates.io][cr-sdl3src] and the crates.io records of the three; [SDL 3.4.22][sdl-rel], asset list;
sums and conversions calculated).
No published build time for either route was found
(searched the READMEs of sdl3-sys, cpal, and gilrs, jgenesis's build guide and manifests,
SDL's Linux and dynamic-API READMEs, and [`R4-04`][r404-link]).
Minimum Rust: 1.87 from [wgpu 31.0.1][cr-wgpu] and [rodio 0.23.0][cr-rodio],
1.88 with cpal's PulseAudio host or winit master, 1.85 for sdl3-sys; cpal also sets macOS 14.2 and Android 8.0 as floors
([cpal README][cpal-readme], "Minimum Supported Versions"; crates.io records).
Licences fit GPL-3.0 on both routes: SDL, sdl3-sys, and the mapping file zlib, sdl3 MIT, winit and cpal Apache-2.0,
gilrs MIT or Apache-2.0 ([`R3-09`][r309-lic]; crates.io records).

### The web and a mixed desktop

SDL reaches the browser only through Emscripten
([sdl3-sys README][sdl3-sys]),
and the rustc book says the wasm32-unknown-unknown target that wgpu
and winit use "does not (easily) support interop with C/C++ code"
([wasm32-unknown-emscripten][rustc-ems], tier 2; [winit web module][w-web]).
gilrs reads the browser Gamepad API, generating events only when asked
([gilrs README][gilrs-readme], line 110),
and the API is widely available since 2019
([MDN Gamepad API][mdn-pad], last modified 2025-12-27).
cpal's default web back end runs on the main thread
(inference from the README's note that only the worklet back end runs audio on its own thread);
its audio-worklet back end needs nightly Rust, a rebuilt standard library, and cross-origin isolation
([cpal README][cpal-readme]; observed),
the price jgenesis pays ([`R1-62`][r62-front]),
since shared memory needs "a secure context and cross-origin isolated" document
([MDN SharedArrayBuffer][mdn-sab], last modified 2026-10-28; [MDN AudioWorklet][mdn-worklet]).
Audio started before any user interaction is generally blocked
([MDN autoplay guide][mdn-autoplay], last modified 2026-09-10),
so a web build starts sound on the first click or key (inference).

A mixed desktop is possible on SDL's terms: its gamepad subsystem needs the joystick and event subsystems, not video,
and initialisation and the event pump belong on the main thread
([SDL wiki, initialisation][wiki-init]; [SDL wiki, event pump][wiki-pump]).
So winit can own the window while SDL supplies pads and audio,
if SDL's pump runs inside winit's handler on the main thread (inference; not tested).
PCSX2 and ares use SDL for input or audio under their own windows ([`R3-09`][r309-hosts]).

### Legal risks

These are findings, not legal advice.

- Steam Input is reached only through the Steamworks SDK, taken under Valve's own terms, which this note does not read
  ([Steam Input][steam-input]; see [Input on the phones](#input-on-the-phones-windows-linux-and-steam));
  linking a GPL-3.0 program to the SDK's binary, which is not open source
  (from memory), raises a licence conflict that the system-library exception does not plainly cover (inference).
  Reading Steam's virtual pads through SDL avoids the SDK (inference from [`R3-07`][r307-steam]).
- GameInput's redistributable terms bind a build that ships the redistributable;
  a binding to the in-box API avoids them ([`R3-08`][r308-legal]).
- SDL_GameControllerDB is zlib and contributions come under the repository's licence, no separate terms being seen
  ([GameControllerDB README][gcdb], "Contributing"; inference).
- audio_thread_priority is MPL-2.0, which names the GPL as a secondary licence ([`R0-03`][r03-deps]); soxr is LGPL-2.1,
  which allows the GPL instead; both fit GPL-3.0 (inference).
- An iOS build that will not launch under the iOS 27 SDK is a store risk, not a legal one, for any winit-based iOS app
  ([TN3187][tn3187]; inference).

### Corrections to approved notes

- [`R3-04`, audio][r304-crates] says cpal grows the AAudio buffer by bursts on underrun;
  [cpal issue 1414][cpal-1414] reports that with ndk 0.9.0 it never grows and can shrink, in 0.18.2 and on main.
- [`R3-08`, audio][r308-audio] says 0.18.0 added rerouting of default streams, which stands;
  0.18.2 stopped reporting the change event on WASAPI and main restores it
  ([cpal changelog][cpal-log], lines 85 and 136).
- [`R3-09`, open questions][r309-open] asks whether winit 0.31 adopts scenes: it does not, at beta 4 or on master
  ([Apple's scene life cycle](#apples-scene-life-cycle)).
  Its crate table omits cpal's PulseAudio and JACK hosts and the PipeWire-first Linux order
  ([cpal changelog][cpal-log], lines 181 to 182 and 253; [cpal README][cpal-readme], "Minimum Supported Versions").

## Options and trade-offs

Each option keeps the core and its contract in Rust ([`R2-10`][r210-rec])
and the phones on native shells ([`R3-09`][r309-rec]); they differ in what serves the desktops and the web.

### 1. SDL 3 for all three on desktop

- **What:** SDL 3 owns the window, loop, audio, and pads on Windows, Linux, and macOS through sdl3-sys,
  wrapped by Rustalgia's own traits, with wgpu drawing through the window handle; winit, cpal, and gilrs on the web.
- **Costs:** a C library and CMake wherever no prebuilt SDL is found; two window layers, as jgenesis has;
  interface-toolkit glue to own, as jgenesis's crate shows;
  the safe crate's churn and missing sensors avoided only by writing over sdl3-sys
  ([costs](#what-each-combination-costs)).
- **Gains:** one main-thread owner; motion, touchpads,
  and trigger rumble ([input](#input-gilrs-sdl-3-and-the-mapping-file)),
  and Steam's real pad type ([`R3-07`][r307-steam]); smaller WASAPI periods and default-device migration
  ([SDL audio](#audio-sdl-3-and-the-native-paths));
  a fractional callback rate and a three-part scale model; 12 extra packages through sdl3-sys
  (21 through the safe crate); monthly releases from one group.
- **Used by:** jgenesis on desktops with winit on the web ([`R1-62`][r62-front]); PCSX2
  and ares in part ([`R3-09`][r309-hosts]).

### 2. winit with cpal and gilrs

- **What:** one pure-Rust band on the desktops and the web, as TetaNES, Bevy, and option 1 of [`R3-09`][r309-rec] use.
- **Costs:** 149 extra packages; ALSA and libudev still on Linux; no pad motion, touchpad, or Android and iOS pads;
  shared-mode 10 ms WASAPI periods; no frame timing beyond Wayland and the web;
  an unowned Windows back end and a 0.31 beta of over a year;
  cpal's interface breaks again and its AAudio tuner is faulty
  ([window layers](#releases-tiers-and-maintenance-of-the-window-layers); [cpal](#audio-cpal-018)).
- **Gains:** Cargo alone on Windows and macOS (inference); one window and audio path shared with the web;
  the toolkits' existing winit glue, as eframe shows (inference); cpal also reaches both phones;
  per-callback timestamps.
- **Used by:** TetaNES, all three ([TetaNES Cargo.lock][teta-lock]); in part, dust (winit and cpal) and MartyPC
  (eframe and rodio) ([`R1-67`][r67-cmp]).

### 3. winit for windows, SDL 3 for input and audio

- **What:** winit owns the window and loop on every desktop and the web;
  a lean SDL build without video supplies desktop pads and audio, pumped from winit's handler on the main thread.
- **Costs:** both closures, 148 packages beyond wgpu in jgenesis's lock (calculated); two libraries on the main thread,
  a pattern no read source documents for this pairing; winit's maintenance risks; still a C build.
- **Gains:** one window layer for desktop and web; SDL's input and audio strengths; toolkit glue from crates.
- **Used by:** PCSX2 and ares use SDL under their own windows ([`R3-09`][r309-hosts]); no Rust emulator read.

### 4. Native per-host code behind Rustalgia's own traits

- **What:** Win32, AppKit, Wayland and X11 windows, WASAPI, Core Audio, PipeWire,
  and per-host input written by Rustalgia, with the windows crate and objc2 bindings, behind its own traits;
  the phone shells take this shape.
- **Costs:** three desktop back ends per service to write and keep, each with the maker's recovery rules
  ([native paths](#audio-sdl-3-and-the-native-paths)); no shared mapping work; GameInput has no Rust binding.
- **Gains:** full control of periods, priority, device changes, and timing; no third-party churn.
- **Used by:** every studied phone app but gopher64's, and DeSmuME and Snes9x per desktop ([`R3-09`][r309-opt3]).

### Recommendation

The evidence favours option 1 on the desktops, with traits shaped so that option 3 can replace the window,
and option 4 on the phones for windows and input; the owner decides.
SDL already serves desktop input, and audio on Windows, better
([`R2-13`][r213-rec], [`R3-08`][r308-rec]),
so a second library for the window adds a main-thread owner and 126 packages for no service SDL lacks,
while winit's scene support waits on one maintainer and its Windows back end has none.
The web needs winit in every option but the native one,
and cpal stays first on the phones as the one library that crosses into the shells,
once issue 1414 is fixed or worked around (inference).

| Service and host | First choice | Fallback when it fails |
|---|---|---|
| Window, Windows, Linux, macOS | SDL 3 through sdl3-sys | winit 0.30, as option 3 |
| Window, web | winit | web-sys canvas code of Rustalgia's own |
| Window, iOS and Android | Swift and Kotlin shells, view handle to wgpu | none needed |
| Audio, desktops | SDL 3 streams | cpal 0.18 |
| Audio, web | cpal's Web Audio back end | own web-sys code |
| Audio, iOS | cpal's RemoteIO, the shell owning the session | own RemoteIO layer |
| Audio, Android | cpal with its real-time feature, API 27 floor | own AAudio through the ndk crate |
| Input, desktops | SDL 3 through sdl3-sys | gilrs, without motion |
| Input, web | gilrs | own Gamepad API code |
| Input, iOS | Game Controller live input in the shell | objc2-game-controller from Rust |
| Input, Android | shell events and per-device managers | Paddleboat bound from C |
| Resampler, core | rubato, pinned, in a chip crate ([`R4-01`][r401-rec]) | Rustalgia's own, if rubato breaks again |

## Implications for Rustalgia

- **An ADR on the host library band** takes the [Recommendation](#recommendation): Rustalgia's own window, audio,
  and input traits, raw-window-handle 0.6 as the only window type the renderer sees,
  sdl3-sys rather than the safe crate, a shared SDL where packaging allows,
  and cpal and the native fallbacks behind the same traits.
- **The interface toolkits ([`R4-07`][n407])** decide between options 1 and 3 on the desktop:
  a toolkit with only winit glue makes option 3 cheaper than writing SDL glue
  as jgenesis did ([costs](#what-each-combination-costs)).
- **The CI matrix ([`R4-11`][r411-rec])** gains CMake and a C compiler or a prebuilt SDL per desktop runner,
  the ALSA and libudev packages if the Rust fallbacks are built, the Emscripten-free web target,
  and a nightly job only if the audio worklet is adopted ([the web](#the-web-and-a-mixed-desktop)).
- **The phone spike ([`R5-01`][ph5])** runs cpal inside both shells: the iOS session set by Swift,
  Android reopen driven by the Kotlin device callback, issue 1414's buffer tuning, and timestamps
  after a pause ([cpal](#audio-cpal-018)).
- **The quality targets ([`R6-02`][ph6])** take the published defaults as starting points: SDL's 1,024-frame buffer
  (21.3 ms at 48 kHz)
  and Windows' 10 ms engine period for latency,
  and SDL's Windows x64 runtime archive of about 1.1 MiB and the package counts for binary size
  and supply chain ([costs](#what-each-combination-costs)).

## Open questions

- Can winit and SDL share the main thread on all three desktops, SDL pumped from winit's handler?
  Only a run can answer it; a phase 5 spike ([phase 5][ph5]) would test it if option 3 is chosen.
- How long does a clean build take on each route, and how large is the shipped binary?
  No published figure was found (searched as under [costs](#what-each-combination-costs)); [`R5-10`][ph5] measures them.
- Does cpal's AAudio tuning and timestamping hold on real phones once issue 1414 is fixed?
  [`R5-01`][ph5] tests it on devices.
- When will App Store uploads require the iOS 27 SDK?
  Apple has not said; its Upcoming Requirements page will, and [`R5-01`][ph5] builds against the newest SDK.

## Sources

Every outside source was read on 2026-12-07; a commit or version in an address fixes it.
The approved notes were read on the branch of this note, from `main`.

- Notes of this repository: [`R3-09`][r309-rec], [`R2-13`][r213-rec], [`R2-06`][r206-impl], [`R2-07`][r207-hosts],
  [`R2-10`][r210-rec], [`R3-02`][r302-rec], [`R3-04`][r304-rec], [`R3-07`][r307-libs], [`R3-08`][r308-rec],
  [`R4-01`][r401-rec], [`R4-02`][r402-frames], [`R4-04`][r404-cand], [`R4-11`][r411-rec], [`R1-92`][r92-hosts],
  [`R0-03`][r03-deps], [`R1-36`][r36-audio], [`R1-40`][r40-audio], [`R1-42`][r42-audio], [jgenesis][r62-front],
  and [the Rust emulators][r67-cmp].
- winit at `8308b12`: [unreleased changelog][w-unrel], [0.31 changelog][w-031], [FEATURES.md][w-feat],
  [README][w-readme], [CODEOWNERS][w-owners], [event_loop.rs][w-loop], [winit-core window.rs][w-win],
  [winit-win32 dpi.rs][w-dpi], and the [winit-uikit folder][w-uikit]; [window.rs at 0.30.13][w-win30];
  [releases][w-rel], [milestones][w-ms], [open issues][w-issues], [commit list][w-commits], [issue 4224][w-4224],
  and pull requests [4723][w-4723], [4818][w-4818], and [4888][w-4888];
  docs.rs [0.31.0-beta.4][w-docs] and [the 0.30.13 web module][w-web]; [crates.io record][cr-winit].
- SDL: at `f1a4909`, [README-main-functions][sdl-main], [README-highdpi][sdl-hidpi], [README-android][sdl-android];
  at release 3.4.22 (`4efb4a0`), [README-linux][sdl-linux], [README-dynapi][sdl-dynapi], [SDL_audio.c][sdl-audio-c],
  [SDL_coreaudio.m][sdl-ca], [SDL_aaudio.c][sdl-aaudio], and [SDL_gamepad_db.h][sdl-gpdb]; [3.4.0 notes][sdl-340],
  [3.4.22 release][sdl-rel] and its asset list, [pull request 14366][sdl-14366], [issues][sdl-issues].
- SDL wiki (no revision shown): [callback rate][wiki-rate], [fullscreen mode][wiki-fs], [audio][wiki-audio],
  [audio category][wiki-cat], [gamepads][wiki-pad], [device events][wiki-padev], [sensor events][wiki-sensor],
  [rumble][wiki-rumble], [initialisation][wiki-init], [event pump][wiki-pump].
- Rust bindings: [sdl3-rs README][sdl3rs] at `98a40a2` and its [commit list][sdl3rs-commits];
  [sdl3 0.23.0 gamepad][sdl3-pad], [sdl3][cr-sdl3], [sdl3-sys 0.7.4][sdl3-sys], [sdl3-src 3.4.22][cr-sdl3src],
  [raw-window-handle][rwh] (default branch), [objc2-game-controller 0.3.2][objc2-gc], [android-activity 0.6.1][aa-docs],
  [windows 0.101.0][cr-windows], [evdev 0.13.2][evdev], [audio_thread_priority 0.38.0][atp].
- crates.io records: [wgpu 31.0.1][cr-wgpu], [rodio 0.23.0][cr-rodio], [rubato 5.1.0][cr-rubato],
  [samplerate 0.2.4][cr-samplerate], [speexdsp-resampler][cr-speex], [soxr 0.6.0][cr-soxr],
  and a [search for "paddleboat"][cr-paddle].
- cpal: [changelog][cpal-log], [wasapi device.rs][cpal-wasapi], and [ios.rs][cpal-ios] at `0fe035a`;
  [Cargo.toml][cpal-cargo] at 0.18.2; [README 0.18.2][cpal-readme]; [issues][cpal-issues], [106][cpal-106],
  [1414][cpal-1414], [1416][cpal-1416], [1255][cpal-1255].
- gilrs at `21882c2`: [README][gilrs-readme], [changelog][gilrs-log]; [issue 56][gilrs-56], [issue 106][gilrs-106],
  [issue 210][gilrs-210], [merge request 177][gilrs-177]; read by a gatherer only, as Scope says.
- Other repositories, pinned: [SDL_GameControllerDB README][gcdb] and [mapping file][gcdb-txt] at `7593c5f`,
  [cubeb README][cubeb] at `0f20bf7`, TetaNES [audio.rs][teta-audio] and [Cargo.lock][teta-lock] at `f90064a`,
  jgenesis [Cargo.toml][jg-cargo], [Cargo.lock][jg-lock], [GUI manifest][jg-gui], and [BUILD.md][jg-build] at `4f20192`;
  the AGDK game SDK's [licence][gamesdk] at `044fd03c4a`.
- Apple: [TN3187][tn3187] (revision 2026-03-16), [Upcoming Requirements][apple-req], [audio workgroups][apple-wg],
  [live input][gc-live], [GCMotion][gc-motion], [connect notification][gc-connect], [GCDeviceHaptics][gc-haptics].
- Android: [AAudio guide][aaudio] (2026-11-26), [device listener][and-listener], [InputDevice][and-device],
  [MotionEvent][and-motion], and [Game Controller library][agdk-pad] (2026-12-04); AOSP [key layout files][aosp-kl].
- Microsoft Learn: [automatic stream routing][ms-route] and [invalid-device error][ms-invalid] (2018-05-31),
  [low latency audio][ms-lowlat] (2024-12-13).
- Web and Rust: [MDN Gamepad API][mdn-pad], [SharedArrayBuffer][mdn-sab], [AudioWorklet][mdn-worklet],
  [autoplay guide][mdn-autoplay]; the rustc book, [wasm32-unknown-emscripten][rustc-ems].
- Others: [PipeWire RT module][pw-rt] (1.6.12); Valve's [Steam Input][steam-input] (no date shown).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r309-crates]: ../hosts/R3-09-cross-platform-layers.md#the-rust-crates-service-by-service
[r309-sdl]: ../hosts/R3-09-cross-platform-layers.md#sdl-3-as-the-whole-layer
[r309-rec]: ../hosts/R3-09-cross-platform-layers.md#recommendation
[r309-hosts]: ../hosts/R3-09-cross-platform-layers.md#how-the-studied-emulators-reach-their-hosts
[r309-opt3]: ../hosts/R3-09-cross-platform-layers.md#3-a-native-shell-for-each-platform-over-the-rust-core
[r309-open]: ../hosts/R3-09-cross-platform-layers.md#open-questions
[r309-lic]: ../hosts/R3-09-cross-platform-layers.md#licences-and-legal-risks
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r213-impl]: ../techniques/R2-13-input-and-peripherals.md#implications-for-rustalgia
[r206-crates]: ../techniques/R2-06-audio.md#rust-crates-and-simd
[r206-impl]: ../techniques/R2-06-audio.md#implications-for-rustalgia
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r210-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r302-life]: ../hosts/R3-02-ios-platform.md#the-app-lifecycle
[r302-rec]: ../hosts/R3-02-ios-platform.md#recommendation
[r304-crates]: ../hosts/R3-04-android-platform.md#rust-audio-crates-and-two-emulators-audio-and-input
[r304-rec]: ../hosts/R3-04-android-platform.md#recommendation
[r307-libs]: ../hosts/R3-07-linux-platform.md#what-winit-sdl-3-wgpu-and-cpal-cover-on-linux
[r307-steam]: ../hosts/R3-07-linux-platform.md#steam-input-and-handheld-input-daemons
[r308-audio]: ../hosts/R3-08-windows-platform.md#audio
[r308-libs]: ../hosts/R3-08-windows-platform.md#controller-libraries-and-steam
[r308-legal]: ../hosts/R3-08-windows-platform.md#legal-risks
[r308-cpal]: ../hosts/R3-08-windows-platform.md#audio-2-cpal
[r308-rec]: ../hosts/R3-08-windows-platform.md#recommendation
[r401-rec]: R4-01-rust-core-architecture.md#recommendation
[r402-frames]: R4-02-rust-with-swift.md#frames-the-display-link-and-audio
[r404-cand]: R4-04-rust-with-c-and-cpp.md#the-candidate-libraries
[r404-link]: R4-04-rust-with-c-and-cpp.md#linking-and-packaging-on-each-host
[r404-rec]: R4-04-rust-with-c-and-cpp.md#recommendation
[r411-rec]: R4-11-devices-and-ci.md#recommendation
[r92-hosts]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r36-audio]: ../../emulators/nintendo/R1-36-azahar.md#audio
[r40-audio]: ../../emulators/sony/R1-40-duckstation.md#how-audio-is-produced
[r42-audio]: ../../emulators/sony/R1-42-pcsx2.md#audio-and-frame-pacing
[r62-front]: ../../emulators/multi-system/R1-62-jgenesis.md#frontends-and-threads
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[w-unrel]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit/src/changelog/unreleased.md
[w-031]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit/src/changelog/v0.31.md
[w-uikit]: https://github.com/rust-windowing/winit/tree/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit-uikit/src
[w-feat]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/FEATURES.md
[w-readme]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/README.md
[w-owners]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/.github/CODEOWNERS
[w-loop]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit/src/event_loop.rs
[w-win]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit-core/src/window.rs
[w-dpi]: https://github.com/rust-windowing/winit/blob/8308b1294eb16670db5d3396ff2a2ee7af6577bc/winit-win32/src/dpi.rs
[w-win30]: https://github.com/rust-windowing/winit/blob/e9809ef54b18499bb4f2cac945719ecc2a61061b/src/window.rs
[w-rel]: https://github.com/rust-windowing/winit/releases
[w-ms]: https://github.com/rust-windowing/winit/milestones
[w-issues]: https://github.com/rust-windowing/winit/issues
[w-commits]: https://github.com/rust-windowing/winit/commits/master
[w-4224]: https://github.com/rust-windowing/winit/issues/4224
[w-4723]: https://github.com/rust-windowing/winit/pull/4723
[w-4818]: https://github.com/rust-windowing/winit/pull/4818
[w-4888]: https://github.com/rust-windowing/winit/pull/4888
[w-docs]: https://docs.rs/winit/0.31.0-beta.4/winit/
[w-web]: https://docs.rs/winit/0.30.13/winit/platform/web/index.html
[cr-winit]: https://crates.io/crates/winit
[sdl-main]: https://github.com/libsdl-org/SDL/blob/f1a49093229dc7246ca1417d7307e49bf6c80306/docs/README-main-functions.md
[sdl-hidpi]: https://github.com/libsdl-org/SDL/blob/f1a49093229dc7246ca1417d7307e49bf6c80306/docs/README-highdpi.md
[sdl-android]: https://github.com/libsdl-org/SDL/blob/f1a49093229dc7246ca1417d7307e49bf6c80306/docs/README-android.md
[sdl-linux]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/docs/README-linux.md
[sdl-dynapi]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/docs/README-dynapi.md
[sdl-audio-c]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/SDL_audio.c
[sdl-ca]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/coreaudio/SDL_coreaudio.m
[sdl-aaudio]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/aaudio/SDL_aaudio.c
[sdl-gpdb]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/SDL_gamepad_db.h
[sdl-340]: https://github.com/libsdl-org/SDL/releases/tag/release-3.4.0
[sdl-rel]: https://github.com/libsdl-org/SDL/releases/tag/release-3.4.22
[sdl-14366]: https://github.com/libsdl-org/SDL/pull/14366
[sdl-issues]: https://github.com/libsdl-org/SDL/issues
[wiki-rate]: https://wiki.libsdl.org/SDL3/SDL_HINT_MAIN_CALLBACK_RATE
[wiki-fs]: https://wiki.libsdl.org/SDL3/SDL_SetWindowFullscreenMode
[wiki-audio]: https://wiki.libsdl.org/SDL3/CategoryAudio
[wiki-cat]: https://wiki.libsdl.org/SDL3/SDL_HINT_AUDIO_CATEGORY
[wiki-pad]: https://wiki.libsdl.org/SDL3/CategoryGamepad
[wiki-padev]: https://wiki.libsdl.org/SDL3/SDL_GamepadDeviceEvent
[wiki-sensor]: https://wiki.libsdl.org/SDL3/SDL_GamepadSensorEvent
[wiki-rumble]: https://wiki.libsdl.org/SDL3/SDL_RumbleGamepad
[wiki-init]: https://wiki.libsdl.org/SDL3/SDL_Init
[wiki-pump]: https://wiki.libsdl.org/SDL3/SDL_PumpEvents
[sdl3rs]: https://github.com/vhspace/sdl3-rs/blob/98a40a2135ecf0ac100036396a1c14b4750589f0/README.md
[sdl3rs-commits]: https://github.com/vhspace/sdl3-rs/commits/master
[sdl3-pad]: https://docs.rs/sdl3/0.23.0/sdl3/gamepad/struct.Gamepad.html
[cr-sdl3]: https://crates.io/crates/sdl3
[sdl3-sys]: https://crates.io/crates/sdl3-sys/0.7.4%2BSDL-3.4.22
[cr-sdl3src]: https://crates.io/crates/sdl3-src/3.4.22
[rwh]: https://github.com/rust-windowing/raw-window-handle
[cpal-log]: https://github.com/RustAudio/cpal/blob/0fe035a5fdf12c8eb9fe1640edd187e60106ae23/CHANGELOG.md
[cpal-wasapi]: https://github.com/RustAudio/cpal/blob/0fe035a5fdf12c8eb9fe1640edd187e60106ae23/src/host/wasapi/device.rs
[cpal-ios]: https://github.com/RustAudio/cpal/blob/0fe035a5fdf12c8eb9fe1640edd187e60106ae23/src/host/coreaudio/ios.rs
[cpal-cargo]: https://github.com/RustAudio/cpal/blob/e1612d5d98152f8dc2a62e1b51ef7cbf4f7f26b7/Cargo.toml
[cpal-readme]: https://crates.io/crates/cpal/0.18.2
[cpal-issues]: https://github.com/RustAudio/cpal/issues
[cpal-106]: https://github.com/RustAudio/cpal/issues/106
[cpal-1414]: https://github.com/RustAudio/cpal/issues/1414
[cpal-1416]: https://github.com/RustAudio/cpal/issues/1416
[cpal-1255]: https://github.com/RustAudio/cpal/issues/1255
[atp]: https://docs.rs/audio_thread_priority/0.38.0/audio_thread_priority/
[pw-rt]: https://docs.pipewire.org/page_module_rt.html
[cr-rubato]: https://crates.io/crates/rubato/5.1.0
[cr-samplerate]: https://crates.io/crates/samplerate/0.2.4
[cr-speex]: https://crates.io/crates/speexdsp-resampler/versions
[cr-soxr]: https://crates.io/crates/soxr/0.6.0
[cr-wgpu]: https://crates.io/crates/wgpu/31.0.1
[cr-rodio]: https://crates.io/crates/rodio/0.23.0
[cr-paddle]: https://crates.io/search?q=paddleboat
[cubeb]: https://github.com/mozilla/cubeb/blob/0f20bf772686988f1504888b63e4ce8e9ce8c970/README.md
[teta-audio]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/audio.rs
[teta-lock]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.lock
[jg-cargo]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[jg-lock]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.lock
[jg-gui]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-gui/Cargo.toml
[jg-build]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/BUILD.md
[gilrs-readme]: https://gitlab.com/gilrs-project/gilrs/-/blob/21882c2f19e92b761ed6da299e0f6e0170ce0bf0/README.md
[gilrs-log]: https://gitlab.com/gilrs-project/gilrs/-/blob/21882c2f19e92b761ed6da299e0f6e0170ce0bf0/CHANGELOG.md
[gilrs-56]: https://gitlab.com/gilrs-project/gilrs/-/work_items/56
[gilrs-106]: https://gitlab.com/gilrs-project/gilrs/-/work_items/106
[gilrs-210]: https://gitlab.com/gilrs-project/gilrs/-/work_items/210
[gilrs-177]: https://gitlab.com/gilrs-project/gilrs/-/merge_requests/177
[gcdb]: https://github.com/mdqinc/SDL_GameControllerDB/blob/7593c5fe37f730b9a0dba7f60e1cb2d22ee6e4de/README.md
[gcdb-txt]: https://github.com/mdqinc/SDL_GameControllerDB/blob/7593c5fe37f730b9a0dba7f60e1cb2d22ee6e4de/gamecontrollerdb.txt
[objc2-gc]: https://docs.rs/crate/objc2-game-controller/0.3.2/features
[aa-docs]: https://docs.rs/android-activity/0.6.1/android_activity/struct.AndroidApp.html
[cr-windows]: https://crates.io/crates/windows/0.101.0
[evdev]: https://crates.io/crates/evdev/0.13.2
[tn3187]: https://developer.apple.com/documentation/technotes/tn3187-migrating-to-the-uikit-scene-based-life-cycle
[apple-req]: https://developer.apple.com/news/upcoming-requirements/
[apple-wg]: https://developer.apple.com/documentation/audiotoolbox/understanding-audio-workgroups
[gc-live]: https://developer.apple.com/documentation/gamecontroller/gccontrollerliveinput
[gc-motion]: https://developer.apple.com/documentation/gamecontroller/gcmotion
[gc-connect]: https://developer.apple.com/documentation/gamecontroller/gccontrollerdidconnectnotification
[gc-haptics]: https://developer.apple.com/documentation/gamecontroller/gcdevicehaptics
[aaudio]: https://developer.android.com/ndk/guides/audio/aaudio/aaudio
[and-listener]: https://developer.android.com/reference/android/hardware/input/InputManager.InputDeviceListener
[and-device]: https://developer.android.com/reference/android/view/InputDevice
[and-motion]: https://developer.android.com/reference/android/view/MotionEvent
[aosp-kl]: https://source.android.com/docs/core/interaction/input/key-layout-files
[agdk-pad]: https://developer.android.com/games/sdk/game-controller
[gamesdk]: https://android.googlesource.com/platform/frameworks/opt/gamesdk/+/044fd03c4a/LICENSE
[ms-route]: https://learn.microsoft.com/en-us/windows/win32/coreaudio/automatic-stream-routing
[ms-invalid]: https://learn.microsoft.com/en-us/windows/win32/coreaudio/recovering-from-an-invalid-device-error
[ms-lowlat]: https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/low-latency-audio
[mdn-pad]: https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API
[mdn-sab]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
[mdn-worklet]: https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet
[mdn-autoplay]: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
[rustc-ems]: https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-emscripten.html
[steam-input]: https://partner.steamgames.com/doc/api/isteaminput
[r405]: R4-05-graphics-libraries.md#recommendation
[r403]: R4-03-rust-with-kotlin.md#recommendation
[r412]: R4-12-workspace-and-releases.md#recommendation
[n407]: R4-07-ui-toolkits.md
