---
title: "Cross-platform layers: one shared layer, Rust libraries, or native code for each platform"
roadmap_item: R3-09
status: approved
date: 2026-12-04
---

# Cross-platform layers: one shared layer, Rust libraries, or native code for each platform

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [How the studied emulators reach their hosts](#how-the-studied-emulators-reach-their-hosts)
  - [What one desktop layer saved, and what it cost](#what-one-desktop-layer-saved-and-what-it-cost)
  - [What native shells cost on phones](#what-native-shells-cost-on-phones)
  - [What the platforms require now](#what-the-platforms-require-now)
  - [The Rust crates, service by service](#the-rust-crates-service-by-service)
  - [SDL 3 as the whole layer](#sdl-3-as-the-whole-layer)
  - [Maintenance, churn, and build tools](#maintenance-churn-and-build-tools)
  - [Licences and legal risks](#licences-and-legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. One shared layer of Rust libraries](#1-one-shared-layer-of-rust-libraries)
  - [2. SDL 3 as the shared layer](#2-sdl-3-as-the-shared-layer)
  - [3. A native shell for each platform over the Rust core](#3-a-native-shell-for-each-platform-over-the-rust-core)
  - [4. A shared Rust layer on desktop and native shells on mobile](#4-a-shared-rust-layer-on-desktop-and-native-shells-on-mobile)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia's frontends should reach iOS, Android, Linux, and Windows, and the optional hosts:
through Rust libraries, through SDL 3, through native code for each platform, or through a mix.

The evidence favours the mix, for the owner to decide: one Rust frontend on the desktops and the web,
and thin Swift and Kotlin shells on the phones, all over one Rust library that owns the core, pacing decisions, mapping,
states, settings, and the wgpu renderer, while the shells own the life cycle, the surface, storage grants, haptics,
input queues, and frame timing.

Every studied iOS and Android app is a native shell over a C, C++, or Rust library, RetroArch's included,
except gopher64, whose Android build uses SDL's glue by inference.
On phones the shared layers stop short where the platforms change fastest:
winit returns no Android insets while Android 16 forces edge-to-edge drawing, gilrs has no phone back end,
and Apple will require the scene life cycle after iOS 26.
A window handle keeps the choice open, since wgpu takes a surface from any provider of window handles (inference),
and the libraries are left to `R4-05` and `R4-06`,
with what decides them under [Implications](#implications-for-rustalgia).

## Scope

- Question: how should Rustalgia's frontends reach iOS, Android, Linux, and Windows, and the optional hosts,
  and which platform services does shared code own and which does native code own?
- Covered: window and surface, life cycle, frame timing, audio device, input, files, settings paths, haptics, sensors,
  build tooling, and the maintenance of each route.
  Left to other items: the user interface ([`R3-10`][ph3]), each platform in depth
  ([`R3-01` to `R3-08`, `R3-12`][ph3]),
  the language bridges ([`R4-02`][n402], [`R4-03`][n403]), the graphics and the audio, window, and input libraries
  ([`R4-05`][n405], [`R4-06`][n406]), and measurements, left to phase 5 ([`R5-01`][ph5] and the other spikes).
- Sources: the approved notes, by link and not repeated: [`R2-10`][r210-impl], [`R1-92`][r92-hosts],
  [`R1-91`][r91-front], [`R2-05`][r205-rec], [`R2-06`][r206-out], [`R2-07`][r207-hosts], [`R2-11`][r211-hosts],
  [`R2-13`][r213-rec], and the emulator studies listed under [Sources](#sources),
  whose Scope sections give their tiers and closed parts.
  Outside sources, read on 2026-12-04 under [ADR 0006][adr6] and the [register][reg]:
  makers' own documentation from Apple, Google's Android site, Microsoft Learn, and the Rust project;
  open-tier code and prose of SDL at a pinned commit, and tree listings of PPSSPP, Dolphin, DolphiniOS, and RetroArch;
  open-tier prose of the PCSX2 blog and of the melonDS Android and Lemuroid READMEs; registered other-tier sources:
  cpal and wgpu at pinned commits, the eframe README, the SDL wiki, crate documentation on docs.rs,
  and records on crates.io; and the prose of sources not yet in the register, for which the pull request proposes lines:
  the READMEs of android-activity, cargo-apk, sdl3-rs, cargo-mobile2, Bevy's examples, and miniquad,
  the Qt supported-platforms page, the XDG Desktop Portal and Flatpak documentation,
  and Microsoft Learn's packaging overview under `/windows/apps/get-started`.
  No reader session was used.
- Platform facts rest on these versions, all read 2026-12-04: iOS and iPadOS 26 as Apple's pages describe them,
  with Technote TN3187 at its revision of 2026-03-16; Android 15, 16, and 17
  (API levels 35 to 37),
  Android pages last updated between 2026-11-13 and 2026-12-04,
  and Google Play's target-level rule as published that day;
  Windows 10 and 11 from a Microsoft Learn page dated 2026-10-02; Flatpak's "latest" documentation
  (it names 1.17); and the stable rustc book.
  Library versions: winit 0.30.13 and 0.31.0-beta.4, android-activity 0.6.1, wgpu 31.0.1, cpal 0.18.2, gilrs 0.11.2,
  SDL 3.4.22, sdl3 0.23.0, sdl3-sys 0.7.4, rfd 0.18.0, dirs 7.0.0, ndk 0.9.0, and egui 0.38.0.
- Not examined: the paths the register closes in the repositories whose listings were counted,
  among them PPSSPP's `Core/HLE` and `UWP/libkirk_UWP`, Dolphin's `Source/Core/Core/IOS` and `Source/Core/Core/HLE`,
  DolphiniOS's copies of them, and RetroArch's `core_signing_keys` and `deps/rcheevos/src/rhash/hash_encrypted*`;
  only folder totals were taken and no file in a closed path was opened.
  No section of an open file was skipped under the hazard rule; none was met.
  Blocked by the guard as unregistered
  (research log):
  winit's commit, contributor, release, and changelog endpoints and its tracker, gilrs's README on gitlab.com,
  sdl3-sys's README on codeberg.org, sdl3-rs's commit query, and LibretroDroid's README;
  READMEs read without a pin are cited on the default branch with the crate version current that day.
  How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned listing.

## Findings

### What the approved notes already settle

The cross-platform layer sits wholly on the frontend side of the core contract: window, graphics context, audio device,
input devices, files, and pacing ([`R2-10`][r210-impl]).
That note also settles the bridges: Swift imports C directly, Kotlin reaches native code through JNI,
and both meet the core through few coarse calls, one owning thread, and buffers the host owns
([`R2-10`][r210-impl]; [`R2-10`][r210-cross]);
and it proposes a cargo-deny ban to keep host crates out of cores ([`R2-10`][r210-keep]).

The phase 2 studies have already leaned on this item.
[`R2-05`][r205-rec] recommends wgpu as the graphics API layer.
[`R2-06`][r206-impl] chooses the audio library by what it reports, with cpal and SDL 3 as candidates.
[`R2-07`][r207-impl] makes pacing one frontend part for every host
and records the hosts' timing facilities ([`R2-07`][r207-hosts]).
[`R2-13`][r213-rec] recommends native input APIs on iOS and Android and SDL 3 on desktops,
behind one frontend layer of Rustalgia's own, and leaves this note and `R4-06` to confirm the library.
[`R2-11`][r211-hosts] shows that each examined path-based Android port bridges storage grants natively,
and that iOS folder access goes through Apple's picker and bookmarks.
[`R1-92`][r92-hosts] records what mobile and store builds lose,
and [`R1-91`][r91-front] that host-free cores aged well and toolkit-bound frontends badly.

### How the studied emulators reach their hosts

| Emulator | Desktop layer | Android | iOS |
|---|---|---|---|
| SameBoy | SDL; native Cocoa on macOS | none | shares view and audio code with Cocoa |
| mGBA, melonDS | Qt and SDL | none official; melonDS by another author, Kotlin | none |
| Azahar, Panda3DS | Qt; SDL as audio sink or frontend | Kotlin or Java over JNI | Panda3DS: Swift, small bridge |
| DuckStation | Qt and an immediate-mode UI | separate app in Jetpack Compose | none |
| PCSX2 | Qt; SDL for input and as one audio back end | none | none |
| PPSSPP | Win32, UWP, and an SDL port for Linux and macOS | Java app over one C++ file | Objective-C++ shell |
| Dolphin | Qt | Kotlin app | DolphiniOS, a separate fork |
| ares | house toolkit and driver layer; SDL 3 for audio | none | none |
| RetroArch | its own driver tables for every service | Java activity | Objective-C and a few Swift files |
| Delta, Provenance | macOS only | none | Swift; Provenance SwiftUI with older UIKit screens |
| jgenesis, TetaNES | SDL 3 with wgpu; winit, wgpu, and cpal | none | none |
| rustboyadvance-ng, gopher64 | SDL 2; SDL 3 | Java over JNI; an APK, SDL's glue by inference | none |

Sources for the table, each from the study's parts or frontends section: [`R1-30`][r30-parts], [`R1-32`][r32-parts],
[`R1-34`][r34-parts], [`R1-36`][r36-parts], [`R1-37`][r37-front], [`R1-40`][r40-parts], [`R1-42`][r42-parts],
[`R1-44`][r44-parts], [`R1-53`][r53-parts], [`R1-17`][r17-forks], [`R1-60`][r60-parts], [`R1-63`][r63-drivers],
[`R1-65`][r65-host], [`R1-66`][r66-host], [`R1-62`][r62-threads], and [`R1-67`][r67-cmp];
the PCSX2 input role from [PCSX2 2.0][pcsx2-20], "The New Input Options";
the melonDS Android author and language from its [README][mda-readme], line 2,
and the repository's owner and language listing (observed).

Three patterns follow (inference, counted across the studies `R1-30` to `R1-67`, more than the table shows).
Qt is the commonest desktop layer among the C++ emulators: it is the current, shipped desktop layer of eight
(mGBA, melonDS, Azahar, Panda3DS, DuckStation, PCSX2, Play!, and Dolphin),
not counting Gambatte's old Qt 4 frontend, Snes9x's unreleased one, or the Qt 4 that bsnes dropped.
SDL appears in at least fourteen studies in some role, as a whole frontend or as the input, audio,
or window part under another layer.
No studied emulator uses Qt, SDL, or a Rust window crate as its iOS layer: every iOS app is a Swift, Objective-C,
or Objective-C++ shell over a C or C++ core.
Every Android app is a Kotlin or Java shell over a native library through JNI, except gopher64,
whose use of SDL's Android glue is an inference in [`R1-67`][r67-gopher].

### What one desktop layer saved, and what it cost

PCSX2 moved from wxWidgets to Qt at 2.0 (2024-07-12).
Its team gives the reason as "Threading issues resulted in deadlocks and race conditions,
because it was not properly separated from the emulation core." ([PCSX2 2.0][pcsx2-20], "The Elephant in the Room").
The same post ties the move to one input system in which SDL serves Windows, macOS,
and Linux in place of per-OS plugins, and to automatic controller mapping
("The New Era of Controller Mapping", "The New Input Options", "Introducing Automatic Mapping"),
and it puts a new translation path down to the limits of wxWidgets ("A Fresh Approach to Translation").
The same release added a fullscreen mode drawn with a new ImGui implementation and restored macOS with feature parity,
each credited to a developer rather than to the toolkit
(the sections headed "Big Picture Mode" and "The Rumors Were True, MacOS Is Back", without their final marks).
The cost lay in user-interface code entangled with the core's threads more than in the toolkit (inference).

Costs of the other desktop routes are already recorded: bsnes's house toolkit grew past its cores,
and ares's reached about half the size of its cores ([`R1-91`][r91-house]);
DeSmuME keeps features in its per-OS frontends by policy, and a developer saw them drift apart
(lead, as [`R1-91`][r91-front] marks it).
SkyEmu's single small layer ties its Linux builds to X11 even where SDL is linked ([`R1-33`][r33-parts]).
RetroArch's driver tables reach 49 hosts at the price of the smallest host setting the budget ([`R1-63`][r63-drivers]).

### What native shells cost on phones

Counts on PPSSPP at commit `35d5a3a`, source files only, by top-level folder ([PPSSPP tree][pp-tree]; counted):

| Folder | Role | Files | Bytes |
|---|---|---|---|
| `UI` | shared application layer | 151 | 1,916,159 |
| `Windows` | Win32 frontend | 97 | 779,341 |
| `android` | Android shell, Java and JNI | 32 | 327,364 |
| `SDL` | SDL frontend for Linux and macOS | 15 | 156,631 |
| `ios` | iOS shell, Objective-C++ | 20 | 151,960 |
| `UWP` | Xbox and UWP shell | 62 | 129,222 |

The four native shells sum to 1,387,887 bytes, 72 % of the shared layer and nearly nine times the SDL frontend,
and the two phone shells together are about 479 kB (calculated from the table).
The phone shells stay small beside the shared layer,
which fits the coarse interfaces whose sizes [`R2-10`][r210-cross] counts (inference).

The other counts show the larger end.
Dolphin's Android folder at commit `44a1e00` holds 690 files, 244 of them Kotlin, beside 450 files of the Qt frontend,
so Android carries a second full interface in a second language ([Dolphin tree][dol-tree]; counted; inference).
DolphiniOS's iOS folder at `7cac541` holds 608 files, among them 69 Objective-C++, 37 Objective-C, and 36 Swift,
kept in a fork outside Dolphin ([DolphiniOS tree][dios-tree]; counted; [`R1-17`][r17-forks]).
RetroArch at `321fc95` keeps 17 Java files (205,744 bytes) under `pkg/android`, 20 Objective-C files
(363,530 bytes)
under its Cocoa and Apple folders, and 3 Swift files (59,905 bytes)
([RetroArch tree][ra-tree]; counted from the saved listing).

Native shells buy integration the shared layers lack.
Delta brought multiple iPad windows, Handoff, and Apple silicon Macs,
and needed adaptation work at each iOS release ([`R1-65`][r65-host]);
Provenance's three ways of hosting a core cost parity between them ([`R1-66`][r66-host]). melonDS Android,
kept by another author, lists local multiplayer and DSi SD card support as missing
([melonDS Android README][mda-readme], lines 10 to 12).
Lemuroid is an Android project "based on Libretro"
(line 12)
with Android TV support, touch controls, and cloud save sync (lines 46 to 57)
([Lemuroid README][lem-readme]);
it is GPL-3.0 by the [register][reg] and written in Kotlin by its repository's language listing (observed),
so a native shell can sit over the libretro contract without RetroArch (inference).

### What the platforms require now

**iOS and iPadOS.**
Apple's Technote TN3187 says: "In the next major release following iOS 26,
UIScene lifecycle will be required when building with the latest SDK; otherwise, your app won't launch."
([TN3187][tn3187], "Overview").
Only adopting the scene life cycle is required, not several scenes (same page).
The next major release is iOS 27, which [SDL 3.4.20][sdl-3420]'s release notes of 2026-11-03 already name,
so the rule reaches builds made with its SDK (inference; the technote's revision of 2026-03-16 still uses the future).
UIKit can disconnect a background or suspended scene at any time,
and a background app should do as little work as possible ([app life cycle][ap-life]).
The app delegate's background callback "has approximately five seconds to perform any tasks and return",
or the app is terminated, and more time comes from a background-task request made early
([`applicationDidEnterBackground`][ap-bg], "Discussion");
but UIKit does not call that method once an app uses scenes
(same page),
and the scene delegate's equivalent states no time limit ([`sceneDidEnterBackground`][ap-scbg]),
so the limit for a scene-based app is not documented there.
The key that kept an iPad app full screen is deprecated at 26.0, and in iPadOS 26 windowed mode such an app is scaled,
not resized ([`UIRequiresFullScreen`][ap-full]), so an iPad app has to handle any window size (inference).
Since iOS 10 the system deactivates a suspended app's audio session ([interruption notification][ap-int]).

**Android.**
Apps targeting Android 15 (API 35) are drawn edge to edge by default and "must handle insets"
([Android 15 changes][and15], "Edge-to-edge enforcement");
for apps targeting Android 16 (API 36) the opt-out is disabled ([Android 16 changes][and16]).
Google Play requires new apps and updates to target API 36 from 31 August 2026 ([Play target API][play-target]).
For apps targeting Android 16 (API 36), on displays whose smallest width is at least 600 dp,
the system ignores orientation, resizing, and aspect-ratio restrictions, with games exempt by a manifest declaration
([Android 16 changes][and16]).
Configuration changes recreate an activity by default, among them rotation, multi-window, folding, and keyboards
([runtime changes][and-cfg]),
but "Starting with Android 17 (API level 37),
the system no longer restarts activities by default for several configuration changes
that typically don't require full UI recreation." (same page).
Pausing is brief and not a safe time to save; heavy saving belongs in the stop callback,
and the system kills whole processes ([activity life cycle][and-life]).
Google strongly recommends GameActivity, a Jetpack library descended from NativeActivity,
for new games and other C/C++-intensive apps;
it renders into a surface view that can sit beside other interface components
and ships about every two weeks ([GameActivity][and-ga]).
The NDK's module list holds no vibrator and no document picker
([NDK reference][and-ndk]),
so phone vibration and the Storage Access Framework are reached through Java or Kotlin (inference).

**Windows.**
Only packaged apps, MSIX or packaged with an external location, have package identity, which background tasks,
some notifications, and share targets need; Win32 app isolation is available from Windows 11 24H2
([packaging overview][ms-pack]).
Beyond that a Win32 program needs no life-cycle callbacks besides window messages (from memory).

**Linux.**
The XDG Desktop Portal offers one desktop-neutral interface with user-controlled permissions,
encouraged even for unsandboxed apps; its portals include File Chooser, Inhibit, Global Shortcuts, Game Mode, and USB
([portal reasons][xdg-why]); a Rust crate, ASHPD, wraps them ([portal libraries][xdg-libs]).
A Flatpak sandbox grants game controllers through the input device permission since Flatpak 1.15.6
([Flatpak permissions][fp-perm]).

**Rust targets.**
The iOS, iOS simulator, tvOS, visionOS, and Android targets are tier 2, "guaranteed to build" but not always tested,
while 64-bit Windows, Linux, and Apple silicon macOS are tier 1 with host tools ([platform support][rustc-tiers]).

### The Rust crates, service by service

| Service | Rust crates | SDL 3 | Native code needed |
|---|---|---|---|
| Window, surface | winit: six hosts; Android and iOS "mostly works" | all six; one iOS window | none for one surface |
| Frame timing | refresh rate, present modes | not examined | Choreographer, CADisplayLink, Wayland feedback |
| Audio device | cpal: WASAPI, CoreAudio, ALSA, PipeWire, AAudio, web | all six | iOS session category; Android hints |
| Gamepads | gilrs: desktops and web; no Android, no iOS | all six, mapping database | Apple's live-input queue |
| Text input | winit: no IME purpose; NativeActivity no IME | on-screen keyboard events | keyboard type, insets |
| File pickers | rfd: desktops and web; no iOS, no Android | dialogs; none on iOS | SAF grants, iOS bookmarks |
| Life cycle | winit: suspend, resume, memory warning | background and foreground events | iOS scenes, save deadline |
| Data paths | dirs: Linux, Redox, Windows, macOS; no phones | pref path on every host | Android and iOS paths |
| Haptics, sensors | pad force feedback; no sensors in ndk | haptic, sensor back ends | phone vibrator, Core Haptics |

Sources by row: [winit features][winit-feat]
(its compatibility matrix, observed),
[`R2-07`][r207-hosts], [cpal README][cpal-readme] lines 19 to 66, [gilrs][gilrs],
[winit Window 0.30][winit-win30] and [android-activity README][aa-readme], [rfd][rfd],
the [SDL dialog category][sdl-dialog], and SDL's [dialog back ends][sdl-dlg-src] at `c77564f`
(Android, Cocoa built for macOS only, Emscripten, Haiku, Unix, and Windows; observed),
[winit application handler][winit-app], [dirs][dirs],
[ndk][ndk-crate] and the SDL wiki's [haptic][sdl-haptic] and [sensor][sdl-sensor] categories;
the last column is the gatherers' inference from them and from [`R2-11`][r211-hosts] and [`R2-13`][r213-host].

winit is "designed to be a low-level brick in a hierarchy of libraries"
([winit README][winit-docs]) and does not draw inside windows ([winit features][winit-feat], "Winit Scope").
It names iOS and Android among its main platforms, but its platform-specific features, unlike its core features,
are not kept by the core maintainers:
the submitter of one "is considered the expert in the feature
and may be asked to support the feature should it break in the future" (same section).
Its stable line is 0.30.13 of 2026-03-02, with 0.31 in beta since 2025-11-16, beta 4 on 2026-10-24
([winit on crates.io][cr-winit]), and the betas change the handler and window model (observed on docs.rs).
On Android it creates surfaces only after resume and must drop them before suspend returns
([winit application handler][winit-app]).
Its 0.30 window reports no inner position on Android
([winit Window 0.30][winit-win30]),
and the 0.31 beta's safe-area query returns zero insets on Android, Wayland, Windows, and X11
([winit Window 0.31][winit-win31]);
with Play forcing edge-to-edge, a winit-only Android build takes its insets from Java or Kotlin
(inference from the three sources).
Its iOS page in 0.30.13 still names iOS 8 and 32-bit targets
([winit iOS][winit-ios]);
neither it nor the winit-uikit page of the beta mentions scenes
([winit-uikit][winit-uikit]; searched both for "scene"),
nor does winit's changelog as docs.rs publishes it with the beta, which runs to 0.30.13
([winit changelog][winit-log]; searched for "scene").
Its unreleased sources do not adopt scenes either ([`R4-06`][p406-scene]).

On Android, winit depends on android-activity, which supports NativeActivity, built in and needing no Java,
or GameActivity, which needs Gradle; NativeActivity has no input-method support and gets only physical keys
([android-activity README][aa-readme], "Should I use NativeActivity or GameActivity?").
The README states the model plainly:
"Android's application programming model is fundamentally based around a Java VM running Java/Kotlin code
that can optionally call into native code (not the other way around)."
It adds that most moderately complex apps will eventually need their own Activity subclass,
and so at least a little Java or Kotlin (same README).

raw-window-handle 0.6.2 defines handles for Win32, AppKit, UIKit, Xlib, Xcb, Wayland, the Android NDK, and the web,
among others, for window libraries such as winit and SDL to hand to graphics libraries ([raw-window-handle][rwh]),
and wgpu creates a surface from any provider of window handles
([wgpu Instance][wgpu-inst]; observed),
so wgpu can take a surface from winit, SDL, or a native view (inference). wgpu treats Vulkan, Metal, DX12,
and WebGPU as first-class and OpenGL and WebGL2 as best effort
([wgpu README][wgpu-readme], lines 66 to 79).
cpal needs Android 8.0 for AAudio, and outside cargo-apk it panics unless handed the Java VM and activity first
([cpal README][cpal-readme], lines 41 to 86);
0.18.2 resumes iOS streams when an interruption ends, and its iOS timestamps update when the audio route changes
([cpal changelog][cpal-log]; observed).
Bevy 0.20.1's platform layer is built on winit, android-activity on Android, raw handles, wgpu 30, cpal through rodio,
and gilrs ([Bevy on crates.io][cr-bevy], dependency lists of its crates; observed),
and its Android example builds GameActivity with cargo-ndk and Gradle
([Bevy examples][bevy-ex]).
miniquad takes its own thin window layer, with GL or Metal, to six hosts, without winit
(inference from the README's one-file-per-platform design)
([miniquad README][miniquad]).
eframe runs natively on Linux, Mac, Windows, and Android, and on the web; iOS is not named
([eframe README][eframe], line 8).

### SDL 3 as the whole layer

SDL 3 has "been known to work on the following platforms at some point", among them Android, iOS, tvOS, visionOS, macOS,
Windows, Linux, and Emscripten; its maintainers do not test every platform, and UWP is unsupported in SDL 3
([SDL platforms][sdl-plat]).
Its 3.2.0 release added main callbacks, a GPU API, file dialogs, storage and user folders, camera, pen,
audio streams with resampling, and virtual keyboards on iOS and Android ([SDL 3.2.0][sdl-320]).
In the main-callback shape SDL calls the app's start, per-frame, event, and quit functions;
iOS prefers it and Emscripten requires it ([SDL main functions][sdl-main], lines 73 to 190).

On Android, SDL is a Java activity that the app subclasses, a shim that "uses JNI to talk to the SDL library",
with minimum API 21, and an optional Android archive in place of copying SDL's sources;
life-cycle events must be handled in a callback "because the OS may not give you any processing time
after the events are delivered", and from Android 15 SDL reports a safe area
([SDL Android][sdl-android], lines 15 to 38, 124, 127 to 142, 286 to 292, and 369 to 376).
Its template activity handles thirteen kinds of configuration change in place, among them rotation and resizing
([SDL manifest][sdl-manifest], line 85; observed),
a wider set than the six that Android 17 stops restarting for by default ([runtime changes][and-cfg]).
On iOS SDL ships an xcframework embedded in the app's Xcode project,
and "You cannot create multi-window SDL applications for iPhone OS."
([SDL iOS][sdl-ios], lines 18 to 25 and 230);
Bluetooth controllers through HIDAPI are off by default there (lines 236 to 250).
SDL added scene support in pull request 14366, released in 3.4.0, and two later issues reported regressions from it
([SDL scene pull request][sdl-scene]; titles and dates only, observed).
Neither README describes placing SDL inside a SwiftUI or Compose screen
(searched for "fragment", "compose", "kotlin", "swiftui", "uiview", and "embed"),
so SDL owns the activity or the app delegate (inference).
On Linux SDL 3 prefers Wayland, whose limits it passes through
([SDL Wayland][sdl-wayland]), and its dialogs may need portals over D-Bus ([SDL open-file dialog][sdl-open]).

From Rust, sdl3-sys 0.7.4 tracks each SDL release, links a system or prebuilt SDL by default,
and can build SDL from source with CMake and a C compiler as an opt-in feature,
though it calls a prebuilt library "typically" better ([sdl3-sys][sdl3-sys]);
it documents no Android or iOS build steps (searched).
The safe sdl3 crate 0.23.0 says "Expect some bugs and missing features"
([sdl3-rs README][sdl3-rs]).
jgenesis already builds SDL 3 from C source by default ([`R1-62`][r62-rust]) and switches to a winit event loop
for its browser build ([`R1-62`][r62-parts]).

### Maintenance, churn, and build tools

| Project | Contributors | Commits since 2025-12-01 | Authors in that span | Top author's share |
|---|---|---|---|---|
| SDL | 412 | 2,309 | 265 | 30 % |
| cpal | 210 | 510 | 38 | 73 % |

Counts from the [SDL contributors][sdl-contrib] and [commits][sdl-commits] and the [cpal contributors][cpal-contrib]
and [commits][cpal-commits] lists on 2026-12-04, anonymous contributors excluded; shares calculated;
a verifier's recount matched both rows. winit is left out: its repository is not yet in the register,
and the guard refuses its lists (research log).
SDL shipped eleven 3.4 patch releases from 2026-02-21 to 2026-12-01,
with 19 of 157 bullet lines naming Android and 5 naming an Apple mobile system
([SDL releases][sdl-rel]; counted by keyword).
Among them, 3.4.20 fixed orientation on iOS 27, and 3.4.22 updated the Android build for the latest Gradle plugin
(same page; observed). cpal's year rests on one author, the pattern [`R1-91`][r91-one] finds for emulators (inference).

The Rust emulators paid for crate churn:
MartyPC archived a raw winit and wgpu frontend when winit 0.30 changed its interface ([`R1-67`][r67-marty]);
gopher64 moved from egui to Slint and from SDL 2 to SDL 3 ([`R1-67`][r67-gopher]);
and three of six carry a forked GUI binding ([`R1-67`][r67-cmp]),
of which [`R1-91`][r91-rust] puts MartyPC's and jgenesis's down to crate churn and leaves dust's unexplained.
Earlier, SDL 3.2.20 (2025-08-04) added support for Google Play's 16 KiB page-size rule ([SDL releases][sdl-rel]).

Mobile build tooling is thin. cargo-mobile2 generates Xcode and Android Studio projects
but "We currently cannot offer support or fix issues for uses outside of Tauri." ([cargo-mobile2][cm2]);
xbuild's last release, 0.2.0, is of 2022-12-21
([xbuild on crates.io][cr-xbuild]);
cargo-apk is aimed at NativeActivity apps ([cargo-apk][cargo-apk]),
and android-activity recommends Gradle with cargo-ndk instead ([android-activity README][aa-readme]).
Every iOS route needs Xcode on macOS ([winit-uikit][winit-uikit]; [SDL iOS][sdl-ios]).
Qt 6.12 reaches Android 9 to 17 and iOS 18 and later
([Qt platforms][qt-plat]), though no studied emulator uses Qt on a phone (inference from the table above).

### Licences and legal risks

These are recorded as findings.
SDL's zlib licence requires its notice only in source distributions,
so a GPL-3.0 binary carrying SDL owes no notice under it, though it must not misrepresent SDL's origin
([SDL licence][sdl-lic], lines 1 to 17; inference for the binary case).
winit and cpal declare Apache-2.0 alone and gilrs Apache-2.0 or MIT
([winit][cr-winit], [cpal][cr-cpal], and [gilrs][cr-gilrs] on crates.io),
which fits a GPL-3.0 program; winit's and cpal's Apache-2.0 alone would not fit GPL-2.0 alone
(inference, consistent with [`R0-03`][r03-deps]).
cpal's ASIO feature fetches Steinberg's SDK at build time
([cpal README][cpal-readme], lines 91 to 97; observed),
whose licence [`R2-06`][r206-lic] records as not read, so Rustalgia's builds leave it off,
as [`R2-06`][r206-impl] already says.
A native Kotlin or Swift shell is Rustalgia's own GPL-3.0 code;
its store terms are the subject of [`R0-03`][r03-apple] on Apple's App Store and [`R0-03`][r03-android] on Android.

## Options and trade-offs

Every option keeps the core and its contract in Rust ([`R2-10`][r210-impl]); they differ in who owns the window,
the life cycle, and the platform services.

### 1. One shared layer of Rust libraries

- **What:** one Rust frontend on every host over winit, raw-window-handle, wgpu, cpal, and gilrs,
  with android-activity on Android, as Bevy does, and rfd and dirs on desktops.
- **Costs:** on phones it stops short: no Android insets, no IME purpose, NativeActivity without IME, no phone gamepads,
  pickers, data paths, haptics, or sensors, and no stated scene support on iOS
  ([crate table](#the-rust-crates-service-by-service));
  most moderately complex apps eventually need an Activity subclass in Java or Kotlin
  ([android-activity README][aa-readme]),
  as an emulator with storage grants and insets would (inference);
  winit's platform-specific features rest on their submitters, and 0.31 breaks the API.
- **Gains:** one language and one build on the desktops and the web, no C compiler for the desktop crates (inference),
  though system C libraries load at run time ([`R4-04`][r404-set]), wgpu shared with web builds, permissive licences.
- **Used by:** TetaNES, dust, and MartyPC on desktops and the web, and Bevy; no studied emulator on iOS.

### 2. SDL 3 as the shared layer

- **What:** SDL 3 owns the window, life cycle, input, audio, and dialogs on every host,
  with wgpu drawing through the window handle, and SDL's own Java activity and iOS app delegate.
- **Costs:** a C library in every build,
  built from source with CMake and a C compiler wherever no prebuilt SDL is linked ([sdl3-sys][sdl3-sys]);
  Rust bindings that admit missing features ([sdl3-rs][sdl3-rs]); one window on iOS against Delta's iPad windows;
  SDL owns the activity, so a SwiftUI or Compose interface around it is undocumented; no iOS file dialog
  ([dialog back ends][sdl-dlg-src]); SDL's frame timing not examined.
- **Gains:** the most services on the most hosts in one dependency,
  scene support and Android safe areas already shipped, a gamepad mapping database,
  audio streams that report fill and take a rate ratio ([`R2-06`][r206-out]),
  and platform fixes from 265 authors a year.
- **Used by:** jgenesis, PCSX2 and ares for input or audio, SameBoy and PPSSPP for some desktops,
  and gopher64 on Android by inference ([`R1-67`][r67-gopher]).

### 3. A native shell for each platform over the Rust core

- **What:** Swift on Apple hosts, Kotlin on Android, and a native program per desktop
  (Win32, GTK or Qt), each over a Rust library holding the core and the shared frontend logic.
- **Costs:** a shell per host in three or more languages; PPSSPP's Win32 shell alone is five times its SDL frontend
  ([PPSSPP tree][pp-tree]; calculated);
  per-OS frontends drift in features ([`R1-91`][r91-front], a lead there);
  each desktop needs its own tester (inference).
- **Gains:** full platform integration everywhere, each host's own packaging (inference),
  the platform's own interface idioms.
- **Used by:** DeSmuME ([`R1-35`][r35-parts]) and Snes9x ([`R1-51`][r51-parts]) per desktop; PPSSPP for Windows and UWP;
  every studied mobile app but gopher64's.

### 4. A shared Rust layer on desktop and native shells on mobile

- **What:** one Rust frontend for Windows, Linux, macOS, and the web over a library band
  (Rust crates or SDL 3),
  and a thin Swift shell and a thin Kotlin shell on the phones,
  all calling one Rust frontend library that holds the core, pacing, mapping, states, settings, and the wgpu renderer.
- **Costs:** three codebases at the top: a Swift shell and a Kotlin shell,
  which PPSSPP's sizes put at about 150 to 330 kB each
  ([PPSSPP tree][pp-tree]),
  and work at each iOS release, as Delta shows ([`R1-65`][r65-host]), and at each Android release,
  as SDL's Gradle update and the Android 16 and 17 changes suggest (inference);
  the Rust library's interface has to suit both bridges.
- **Gains:** each phone gets its own life cycle, scenes, insets, storage grants, haptics, input queues,
  and frame timing; desktops keep one codebase; features live in the shared Rust library, not the shells,
  avoiding DeSmuME's drift; the window library can still change, since wgpu takes any window handle.
- **Used by:** PPSSPP in C++, in part
  (shared layer under thin Android and iOS shells, SDL on Linux and macOS, but native Win32 and UWP shells on Windows);
  Panda3DS's Swift and JNI bridges over one core ([`R1-37`][r37-front]).

### Recommendation

The evidence favours option 4, for the owner to decide: a Swift app on iOS and iPadOS and a Kotlin app on Android,
each over the shared Rust library, and one Rust frontend for Windows, Linux, macOS, and the web,
with the services split as the [owned-services table](#implications-for-rustalgia) shows.
The reasons: every studied phone app but gopher64's is a native shell, even RetroArch's,
the Rust crates and SDL both leave native work on phones, and the platforms are moving there now
(scenes, edge-to-edge, configuration changes);
on desktops one shared layer paid off for PCSX2, and PPSSPP shows phone shells can stay small beside a shared layer.
It confirms [`R2-13`][r213-rec]'s split: native input on phones, a shared library on desktops.

## Implications for Rustalgia

The route per host and the services each side owns, as the recommendation proposes them:

- **iOS and iPadOS:** a Swift app over the Rust library; tvOS and visionOS later through the same shell.
- **Android:** a Kotlin app with its own Activity over the Rust library; Android TV through the same shell.
- **Windows and Linux:** one Rust frontend over the library band, packaged per host ([`R3-07`, `R3-08`][ph3]).
- **Optional hosts:** macOS takes the desktop route, Apple silicon only ([`R3-12`][r312-mac]);
  the web takes winit and wgpu, as jgenesis and TetaNES do, since SDL reaches it only through Emscripten;
  Linux handhelds take the desktop route; Xbox has no route,
  since SDL 3 dropped UWP and the Microsoft Store bars emulators ([`R1-92`][r92-hosts]), beyond Developer Mode
  ([`R3-12`][r312-xbox]).

| Service | Shared Rust library | Desktop band | iOS shell | Android shell |
|---|---|---|---|---|
| Core, states, settings model | owns | - | - | - |
| Pacing decisions, mapping | owns | feeds ticks and events | feeds ticks and events | feeds ticks and events |
| Rendering | wgpu renderer | window handle | view handle | surface handle |
| Life cycle | pause, save, resume on request | window events | scenes, save deadline | Activity, configuration |
| Frame timing | target time in | present modes, refresh | CADisplayLink | Choreographer |
| Audio | mixing, resampling, ring | device stream | session category | performance hints |
| Input | packets, mapping | pads, keys | Game Controller, touch | input events, touch |
| Files | bytes and descriptors | pickers, paths | picker, bookmarks | SAF grants |
| Haptics, sensors | requests | pad rumble | Core Haptics, Core Motion | Vibrator, sensors |

The audio device stream on phones may come from cpal or native code; `R4-06` decides by what each reports.

- **An ADR on host layering** takes the [Recommendation](#recommendation): Rust library below,
  desktop band or phone shell above, with the table of owned services,
  and the rule that features live in the shared library so the shells stay thin.
- **The user interface ([`R3-10`][ph3])** inherits native shells on phones,
  which makes a native interface there the cheap case and an embedded shared interface the extra work;
  SDL owning the activity would make the native case hard
  ([SDL as the whole layer](#sdl-3-as-the-whole-layer)),
  and eframe names no iOS ([crate findings](#the-rust-crates-service-by-service)).
- **Swift ([`R4-02`][n402]) and Kotlin ([`R4-03`][n403])** shape the shells: the scene life cycle from the first build,
  a save started on the first background signal with a background-task request, display ticks passed into Rust,
  and a view or surface handle handed to wgpu; on Android an Activity subclass,
  GameActivity or a surface view in an ordinary activity, insets, configuration changes handled in place,
  and SAF grants turned into descriptors ([What the platforms require now](#what-the-platforms-require-now)).
- **Graphics ([`R4-05`][n405])** takes wgpu's surface from any owner through raw-window-handle,
  treats surfaces as lost on every suspend, and leaves presentation timing to the host
  ([crate findings](#the-rust-crates-service-by-service)).
- **Audio, window, and input libraries ([`R4-06`][n406])** choose the desktop band, Rust crates or SDL 3, by:
  audio fill and rate reporting ([`R2-06`][r206-impl]); gamepad coverage, mapping data,
  and sensors ([`R2-13`][r213-rec]); Wayland and portal support; a C toolchain in the build; binding maturity;
  release churn and bus factor ([maintenance](#maintenance-churn-and-build-tools)); and licence.
  On the evidence so far SDL 3 leads for desktop input and audio and winit is needed for the web (inference).
- **The phone spike ([`R5-01`][ph5])** tests the route: a wgpu surface inside a SwiftUI view and a Compose screen,
  driven by CADisplayLink and Choreographer, surviving rotation, suspension, and scene disconnection, and,
  if its scope takes them in, a battery save and a state written inside Apple's background window.

## Open questions

- Can a wgpu surface inside SwiftUI and Compose present at the display's rate, driven by the host's frame callback,
  without a copy?
  Only a run can answer it; [`R5-01`][ph5] does.
- Can a full state of the largest planned system be written within Apple's background time on a phone?
  Only a run can answer it; [`R5-01`][ph5] could measure it if its scope takes in a state write.

## Sources

Every outside source was read on 2026-12-04; a commit or a version in an address fixes it.
The approved notes were read at commit `f631220` of `main`.

- Notes of this repository: [`R0-03`][r03-deps], [`R1-17`][r17-forks], [`R1-91`][r91-front], [`R1-92`][r92-hosts],
  [`R2-05`][r205-rec], [`R2-06`][r206-out], [`R2-07`][r207-hosts], [`R2-10`][r210-impl], [`R2-11`][r211-hosts],
  [`R2-13`][r213-rec], and the studies of [SameBoy][r30-parts], [DeSmuME][r35-parts], [Snes9x][r51-parts],
  [mGBA][r32-parts], [SkyEmu][r33-parts], [melonDS][r34-parts], [Azahar][r36-parts], [Panda3DS][r37-front],
  [DuckStation][r40-parts], [PCSX2][r42-parts], [PPSSPP][r44-parts], [Dolphin][r53-parts], [ares][r60-parts],
  [jgenesis][r62-threads], [RetroArch][r63-drivers], [Delta][r65-host], [Provenance][r66-host],
  and [the Rust emulators][r67-cmp].
- Makers' documentation: Apple [TN3187][tn3187]
  (revision 2026-03-16),
  [app life cycle][ap-life], [`applicationDidEnterBackground`][ap-bg], [`sceneDidEnterBackground`][ap-scbg],
  [`UIRequiresFullScreen`][ap-full], [interruption notification][ap-int];
  Android [GameActivity][and-ga] and [Android 16 changes][and16]
  (last updated 2026-12-04),
  [runtime changes][and-cfg] (2026-12-03), [NDK reference][and-ndk] (2026-12-01), [activity life cycle][and-life]
  (2026-11-13), [Android 15 changes][and15], [Play target API][play-target]; Microsoft [packaging overview][ms-pack]
  (2026-10-02); Rust [platform support][rustc-tiers] (stable book).
- Open-tier code and prose, pinned: SDL at `c77564f`: [platforms][sdl-plat], [Android][sdl-android], [iOS][sdl-ios],
  [main functions][sdl-main], [Wayland][sdl-wayland], [licence][sdl-lic], [template manifest][sdl-manifest],
  [dialog back ends][sdl-dlg-src]; SDL [releases][sdl-rel], [3.2.0][sdl-320], [3.4.20][sdl-3420],
  and [scene pull request][sdl-scene]; the contributor and commit lists of SDL
  ([contributors][sdl-contrib], [commits][sdl-commits]);
  tree listings of [PPSSPP][pp-tree], [Dolphin][dol-tree], [DolphiniOS][dios-tree], and [RetroArch][ra-tree];
  [melonDS Android README][mda-readme] at `909647b`; [Lemuroid README][lem-readme] at `3625bc1`; [PCSX2 2.0][pcsx2-20]
  (2024-07-12).
- Registered as other: [cpal README][cpal-readme] and [changelog][cpal-log] at `bcd2577`,
  and cpal's [contributors][cpal-contrib] and [commits][cpal-commits] lists; [wgpu README][wgpu-readme] at `b5241ea`;
  [eframe README][eframe] (egui 0.38.0); SDL wiki [dialogs][sdl-dialog], [open-file dialog][sdl-open],
  [haptics][sdl-haptic], [sensors][sdl-sensor]; docs.rs pages of [winit's README][winit-docs],
  [its features file][winit-feat], [changelog][winit-log], [application handler][winit-app], [Window 0.30][winit-win30],
  [Window 0.31 beta][winit-win31], [iOS][winit-ios], [winit-uikit][winit-uikit], [raw-window-handle][rwh],
  [wgpu Instance][wgpu-inst], [gilrs][gilrs], [rfd][rfd], [dirs][dirs], [ndk][ndk-crate], and [sdl3-sys][sdl3-sys];
  crates.io records of [winit][cr-winit], [cpal][cr-cpal], [gilrs][cr-gilrs], [xbuild][cr-xbuild],
  and [Bevy][cr-bevy] with its crates' dependency lists.
- Prose of sources proposed for the register, on the default branch with the crate version current that day:
  the READMEs of [android-activity][aa-readme] (0.6.1), [sdl3-rs][sdl3-rs]
  (sdl3 0.23.0),
  [cargo-mobile2][cm2] (0.23.0), [cargo-apk][cargo-apk] (0.10.0), [miniquad][miniquad] (0.4.11),
  and [Bevy's examples][bevy-ex] (Bevy 0.20.1); [Qt platforms][qt-plat]
  (Qt 6.12); [portal reasons][xdg-why] and [portal libraries][xdg-libs]; [Flatpak permissions][fp-perm].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r03-apple]: ../policy/R0-03-licence-strategy.md#apples-app-store
[r03-android]: ../policy/R0-03-licence-strategy.md#android
[r17-forks]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[r91-one]: ../synthesis/R1-91-development-patterns.md#one-person-carries-most-projects
[r91-front]: ../synthesis/R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r91-rust]: ../synthesis/R1-91-development-patterns.md#what-the-six-rust-emulators-add
[r91-house]: ../synthesis/R1-91-development-patterns.md#house-libraries
[r92-hosts]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r206-out]: ../techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core
[r206-impl]: ../techniques/R2-06-audio.md#implications-for-rustalgia
[r206-lic]: ../techniques/R2-06-audio.md#licences-and-provenance-of-sound-cores
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-impl]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-keep]: ../techniques/R2-10-core-and-frontend.md#keeping-host-crates-out-of-the-core
[r210-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r211-hosts]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r213-host]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r30-parts]: ../../emulators/nintendo/R1-30-sameboy.md#parts-and-what-each-owns
[r32-parts]: ../../emulators/nintendo/R1-32-mgba.md#parts
[r33-parts]: ../../emulators/nintendo/R1-33-skyemu.md#parts-and-ownership
[r34-parts]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[r36-parts]: ../../emulators/nintendo/R1-36-azahar.md#parts
[r37-front]: ../../emulators/nintendo/R1-37-panda3ds.md#core-and-frontends
[r40-parts]: ../../emulators/sony/R1-40-duckstation.md#parts-and-frontends
[r42-parts]: ../../emulators/sony/R1-42-pcsx2.md#parts-and-the-boundary
[r44-parts]: ../../emulators/sony/R1-44-ppsspp.md#parts-and-ownership
[r53-parts]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[r60-parts]: ../../emulators/multi-system/R1-60-ares.md#parts-and-the-boundary
[r35-parts]: ../../emulators/nintendo/R1-35-desmume.md#parts-and-frontends
[r51-parts]: ../../emulators/nintendo/R1-51-snes9x.md#parts-and-ports
[r62-threads]: ../../emulators/multi-system/R1-62-jgenesis.md#frontends-and-threads
[r62-parts]: ../../emulators/multi-system/R1-62-jgenesis.md#parts-and-ownership
[r62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[r63-drivers]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-drivers-hosts-and-builds
[r65-host]: ../../emulators/multi-system/R1-65-delta.md#host-integration
[r66-host]: ../../emulators/multi-system/R1-66-provenance.md#how-a-core-is-hosted
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[pcsx2-20]: https://pcsx2.net/blog/2024/pcsx2-2-release
[pp-tree]: https://github.com/hrydgard/ppsspp/tree/35d5a3a11c52718c4b4fb2cac91f64f799b56412
[dol-tree]: https://github.com/dolphin-emu/dolphin/tree/44a1e006d172b426c489581ee1c362b82438438d
[dios-tree]: https://github.com/oatmealdome/dolphin-ios/tree/7cac54161659421ed95c2cd1c0b0746539a4cd38/Source/iOS
[ra-tree]: https://github.com/libretro/RetroArch/tree/321fc95591f99e72d4f0dafeb6fd49fdf50f416d
[mda-readme]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/README.md
[lem-readme]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/README.md
[tn3187]: https://developer.apple.com/documentation/technotes/tn3187-migrating-to-the-uikit-scene-based-life-cycle
[ap-life]: https://developer.apple.com/documentation/uikit/managing-your-app-s-life-cycle
[ap-bg]: https://developer.apple.com/documentation/uikit/uiapplicationdelegate/applicationdidenterbackground(_:)
[ap-scbg]: https://developer.apple.com/documentation/uikit/uiscenedelegate/scenedidenterbackground(_:)
[ap-full]: https://developer.apple.com/documentation/bundleresources/information-property-list/uirequiresfullscreen
[ap-int]: https://developer.apple.com/documentation/avfaudio/avaudiosession/interruptionnotification
[and15]: https://developer.android.com/about/versions/15/behavior-changes-15
[and16]: https://developer.android.com/about/versions/16/behavior-changes-16
[play-target]: https://developer.android.com/google/play/requirements/target-sdk
[and-cfg]: https://developer.android.com/guide/topics/resources/runtime-changes
[and-life]: https://developer.android.com/guide/components/activities/activity-lifecycle
[and-ga]: https://developer.android.com/games/agdk/game-activity
[and-ndk]: https://developer.android.com/ndk/reference
[ms-pack]: https://learn.microsoft.com/en-us/windows/apps/get-started/intro-pack-dep-proc
[xdg-why]: https://flatpak.github.io/xdg-desktop-portal/docs/reasons-to-use-portals.html
[xdg-libs]: https://flatpak.github.io/xdg-desktop-portal/docs/convenience-libraries.html
[fp-perm]: https://docs.flatpak.org/en/latest/sandbox-permissions.html
[rustc-tiers]: https://doc.rust-lang.org/rustc/platform-support.html
[winit-docs]: https://docs.rs/crate/winit/0.30.13
[winit-feat]: https://docs.rs/crate/winit/0.30.13/source/FEATURES.md
[winit-app]: https://docs.rs/winit/0.30.13/winit/application/trait.ApplicationHandler.html
[winit-win30]: https://docs.rs/winit/0.30.13/winit/window/struct.Window.html
[winit-win31]: https://docs.rs/winit/0.31.0-beta.4/winit/window/trait.Window.html
[winit-ios]: https://docs.rs/winit/0.30.13/winit/platform/ios/index.html
[winit-uikit]: https://docs.rs/winit-uikit/0.31.0-beta.4/winit_uikit/index.html
[winit-log]: https://docs.rs/winit/0.31.0-beta.4/winit/changelog/index.html
[wgpu-inst]: https://docs.rs/wgpu/31.0.1/wgpu/struct.Instance.html
[cr-winit]: https://crates.io/crates/winit
[cr-cpal]: https://crates.io/crates/cpal
[cr-gilrs]: https://crates.io/crates/gilrs
[cr-xbuild]: https://crates.io/crates/xbuild
[cr-bevy]: https://crates.io/crates/bevy/0.20.1
[aa-readme]: https://github.com/rust-mobile/android-activity/blob/HEAD/README.md
[rwh]: https://docs.rs/raw-window-handle/0.6.2/raw_window_handle/index.html
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/README.md
[cpal-readme]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[cpal-log]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/CHANGELOG.md
[gilrs]: https://docs.rs/gilrs/0.11.2/gilrs/index.html
[rfd]: https://docs.rs/rfd/0.18.0/rfd/
[dirs]: https://docs.rs/dirs/7.0.0/dirs/
[ndk-crate]: https://docs.rs/ndk/0.9.0/ndk/
[bevy-ex]: https://github.com/bevyengine/bevy/blob/HEAD/examples/README.md
[miniquad]: https://github.com/not-fl3/miniquad/blob/HEAD/README.md
[eframe]: https://github.com/emilk/egui/blob/41b4e10d14ab9f0ca6cf19c0074a9c1f13813f9e/crates/eframe/README.md
[sdl-plat]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/docs/README-platforms.md
[sdl-android]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/docs/README-android.md
[sdl-ios]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/docs/README-ios.md
[sdl-main]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/docs/README-main-functions.md
[sdl-wayland]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/docs/README-wayland.md
[sdl-lic]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/LICENSE.txt
[sdl-manifest]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/android-project/app/src/main/AndroidManifest.xml
[sdl-rel]: https://github.com/libsdl-org/SDL/releases
[sdl-320]: https://github.com/libsdl-org/SDL/releases/tag/release-3.2.0
[sdl-3420]: https://github.com/libsdl-org/SDL/releases/tag/release-3.4.20
[sdl-dlg-src]: https://github.com/libsdl-org/SDL/tree/c77564fe929f15bfdff9d480abcbb3a48d1bf114/src/dialog
[sdl-contrib]: https://github.com/libsdl-org/SDL/graphs/contributors
[sdl-commits]: https://github.com/libsdl-org/SDL/commits/main
[cpal-contrib]: https://github.com/RustAudio/cpal/graphs/contributors
[cpal-commits]: https://github.com/RustAudio/cpal/commits/master
[sdl-scene]: https://github.com/libsdl-org/SDL/pull/14366
[sdl-dialog]: https://wiki.libsdl.org/SDL3/CategoryDialog
[sdl-open]: https://wiki.libsdl.org/SDL3/SDL_ShowOpenFileDialog
[sdl-haptic]: https://wiki.libsdl.org/SDL3/CategoryHaptic
[sdl-sensor]: https://wiki.libsdl.org/SDL3/CategorySensor
[sdl3-sys]: https://docs.rs/sdl3-sys/0.7.4+SDL-3.4.22/sdl3_sys/index.html
[sdl3-rs]: https://github.com/vhspace/sdl3-rs/blob/HEAD/README.md
[cm2]: https://github.com/tauri-apps/cargo-mobile2/blob/HEAD/README.md
[cargo-apk]: https://github.com/rust-mobile/cargo-apk/blob/HEAD/README.md
[qt-plat]: https://doc.qt.io/qt-6/supported-platforms.html
[r312-mac]: R3-12-other-hosts.md#macos-apple-silicon-rosetta-and-the-toolchain
[r312-xbox]: R3-12-other-hosts.md#televisions-samsung-lg-and-xbox
[r404-set]: ../rust-stack/R4-04-rust-with-c-and-cpp.md#what-the-approved-notes-already-settle
[n402]: ../rust-stack/R4-02-rust-with-swift.md
[n403]: ../rust-stack/R4-03-rust-with-kotlin.md
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[p406-scene]: ../rust-stack/R4-06-audio-windowing-input.md#apples-scene-life-cycle
