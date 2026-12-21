---
title: "User interface: one shared interface or a native one for each platform"
roadmap_item: R3-10
status: approved
date: 2026-12-04
---

# User interface: one shared interface or a native one for each platform

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [How the studied emulators divide their interfaces](#how-the-studied-emulators-divide-their-interfaces)
  - [Why interfaces were rewritten](#why-interfaces-were-rewritten)
  - [What the platform makers ask](#what-the-platform-makers-ask)
  - [Menus and notices over the game](#menus-and-notices-over-the-game)
  - [Rust toolkits: hosts, upkeep, and licences](#rust-toolkits-hosts-upkeep-and-licences)
  - [Accessibility, text, and controller navigation in drawn interfaces](#accessibility-text-and-controller-navigation-in-drawn-interfaces)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. One Rust toolkit on every host](#1-one-rust-toolkit-on-every-host)
  - [2. A native interface for each platform](#2-a-native-interface-for-each-platform)
  - [3. A hybrid: native shells, a shared drawn overlay](#3-a-hybrid-native-shells-a-shared-drawn-overlay)
  - [4. A web-technology interface](#4-a-web-technology-interface)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

Should Rustalgia build one interface that runs on every host, or a native interface for each platform, for the library,
settings, in-game menus, touch controls, a television mode, and debugger views?

The evidence favours a hybrid: an interface model in Rust shared everywhere; the in-game menu, notices, touch controls,
and a controller-first fullscreen mode drawn by the renderer on every host; native library
and settings screens on iOS (SwiftUI) and Android
(Jetpack Compose); and one Rust toolkit for the windowed shell and debugger views on desktops.

Three points matter most.
The makers ask that a controller or remote reach the whole interface on television and handheld targets
(inference from the makers' pages), so controller-first navigation belongs to the model, not to one toolkit.
A drawn interface rebuilds what the platform gives a native one, focus, screen readers, text scaling,
and right-to-left layout, and no Rust toolkit read wires AccessKit's Android adapter or offers controller navigation;
and toolkits age, while the projects whose interfaces lasted kept the logic out of the toolkit
(inference from the studies).
The owner decides, and [`R4-07`][n407] picks the toolkits.

## Scope

- Question: should Rustalgia build one shared interface or a native one for each platform,
  and which surfaces belong where?
- Covered: the interface surfaces of an emulator, the platform makers' interface rules and review criteria for phones,
  televisions, desktops, and handheld PCs, the Rust toolkits that could draw a shared interface,
  and web-view frameworks.
  Left to other items: the choice of a specific toolkit ([`R4-07`][n407]), accessibility, localisation,
  and privacy in depth ([`R3-11`][ph3]), the Swift and Kotlin bindings ([`R4-02`][n402], [`R4-03`][n403]), store policy
  ([`R3-03`, `R3-06`][ph3]),
  other hosts such as macOS, the web, and televisions ([`R3-12`][ph3]), and every measurement ([`R5-01`, `R5-09`][ph5]).
- Sources and versions, all read on 2026-12-04: the approved notes by link, without repeating them,
  chiefly [`R2-10`][r210-rec], [`R1-92`][r92-impl], [`R1-91`][r91-front], [`R2-13`][r213-touch], [`R2-14`][r214-rec],
  [`R2-07`][r207-cut], [`R0-02`][r002-design], [`R0-03`][r003-deps], and the emulator studies listed in Sources,
  whose Scopes give their tiers and closed parts.
  Outside sources were read by tier under [ADR 0006][adr6] and the [register][reg]: open-tier files of RetroArch,
  the libretro documentation, Dolphin, ares, Lemuroid, PPSSPP, and egui, each pinned to a commit;
  open-tier prose of PCSX2's blog and Delta's FAQ; platform makers' documentation; and,
  through a filter that drops code blocks, the prose only of walled sources and of those not yet in the register
  (Valve, GNOME, Qt, and the toolkits in Sources), for which the pull request proposes lines.
  Platform facts rest on App Review Guidelines of 16 October 2026,
  Apple HIG pages with change logs of 9 June 2025 and 24 October 2023,
  Android pages updated between 4 May and 3 December 2026, Microsoft Learn pages dated 2018-05-31, 2020-09-24
  (UWP era),
  2026-09-10, and 2026-10-02, Microsoft Store Policies 7.20 as [`R1-24`][r124-legal] records them, Qt 6.12,
  undated GNOME and Valve pages, and crate versions as named.
- Not examined, blocked, or refused: the paths the register closes in the repositories read,
  among them PPSSPP's `Core/HLE` and `UI/FirmwareScreen`, Dolphin's `Source/Core/Core/IOS` and `Source/Core/Core/HLE`,
  RetroArch's `core_signing_keys`, and the libretro core pages that hold firmware tables;
  as a precaution Dolphin's `Source/Android/jni/WiiUtils.cpp` and every Dolphin Android file beyond the two read;
  Delta's FAQ pages on BIOS, cheat codes, importing games, and extra skins
  (closed in the register);
  PCSX2's BIOS dumping guide (`pcsx2.net/docs/setup/gather`, a firmware guide, so not linked)
  and a 2007 post on BIOS dumping seen in its site map.
  DuckStation is closed and only its study is used; PCSX-Redux, Delta, Provenance,
  and gopher64 are walled and only their studies are used, apart from Delta's FAQ site, which the register holds open.
  No line range inside an open file was skipped under the hazard rule; none was met.
  In the research log: the guard refused the commit lists of iced, Slint, Dioxus, Tauri, AccessKit, Makepad,
  and Dear ImGui, and Slint's tag list, as they are not in the register,
  so their READMEs and Slint's licence are fixed by the blob the GitHub API returned, given in Sources,
  with the crate version as the version; it refused Dear ImGui's documentation README,
  so Dear ImGui's own statements on accessibility and gamepad navigation were not read; dolphin-emu.org answered 403,
  so Dolphin's move off wxWidgets rests on its commit list;
  one gatherer fetched six libretro guide pages in one command looping over file names in that one named repository,
  then read each page singly.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again and applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file.
  No reader session was used: Delta's and Provenance's notes already give their interface toolkits.

## Findings

### What the approved notes already settle

[`R2-10`][r210-rec] recommends a Rust contract owned by Rustalgia,
with typed settings split into those that affect emulation and those that do not, a channel for messages to the user,
and debugger access; Swift and Kotlin shells meet the core through few coarse calls and never block it
([`R2-10`, "Implications"][r210-impl]).
So every interface surface sits on the frontend side of one contract,
and the choice made here does not reach the cores (inference).
[`R1-91`][r91-front] finds that host-free cores aged well and frontends tied to one toolkit aged badly
(an inference in R1-91), and draws the lesson "Keep the UI replaceable" from Mesen ([`R1-91`, "Regrets"][r91-regrets]).
[`R1-92`][r92-mob] finds the mobile feature set
(touch skins, controller mapping, a library with artwork, cloud sync, per-game settings,
host integration such as AirPlay, iPad multi-window, Handoff, and a television shelf row) only in Delta and Provenance,
records no accessibility or interface-language choice in any note beyond RetroArch's language request in its API,
and sends skins and a library to this item ([`R1-92`, "Implications"][r92-impl]).
[`R2-13`][r213-rec] recommends a declarative touch-layout format of Rustalgia's own, and holds the touch formats
([`R2-13`, "Touch layouts and skins"][r213-touch])
and their accessibility gaps ([`R2-13`, "Haptics and accessibility"][r213-a11y]); this note does not repeat them.

### How the studied emulators divide their interfaces

Five patterns appear, each with its cost.
The table restates the studies, with gaps closed today where a source is named.

| Pattern | Examples | Cost recorded |
|---|---|---|
| Native toolkit per host | SameBoy, DeSmuME, Snes9x; Delta, Provenance (Apple) | features drift between frontends |
| Desktop toolkit plus native mobile app | Dolphin, DuckStation, Azahar, Panda3DS, Play! | two full frontends |
| One interface drawn everywhere | RetroArch, PPSSPP, MAME, PCSX-Redux, SkyEmu, Rust ones | rebuilds host behaviour |
| One interface over native widgets | ares and bsnes (hiro), RetroArch's companion | a house toolkit to maintain |
| Desktop toolkit plus drawn fullscreen mode | DuckStation and PCSX2 (Big Picture) | two interfaces on one host |

**Native per host.**
SameBoy has a Cocoa frontend on macOS that shares view and audio code with iOS, an SDL frontend elsewhere,
and keeps its memory viewers, cheat search, and link cable in the Cocoa frontend only
([`R1-30`][r30-parts]; [`R1-30`, "What works poorly"][r30-poor]).
DeSmuME keeps features in its frontends by policy, and a developer saw the disparity between them grow
([`R1-35`][r35-parts]; a lead in that study).
Delta's examples are UIKit storyboards ([`R1-65`][r65-parts]); Provenance runs SwiftUI with older UIKit screens,
both generations still shipping ([`R1-66`][r66-parts]), and its release table lists a new tvOS interface at 3.3.0
([`R1-66`, "History and maintenance"][r66-hist]).

**Desktop toolkit plus native mobile app.**
Dolphin's Qt frontend is 450 files beside 698 for the core,
and its Android app 690 of 6,670 paths ([`R1-53`][r53-parts]).
Today's read of the Android [build file][dol-gradle]
(lines 3, 14, 40 to 41, and 130 to 174)
shows Jetpack Compose with Material 3 and its adaptive layouts beside the older AndroidX view libraries,
and Leanback and TV Provider under a comment marking them
as Android TV libraries; minimum SDK 24, target SDK 37 (observed).
The app's package holds 242 Kotlin files and no Java, five of them in paths named for TV
([package tree][dol-tree]; counted),
and the TV home screen is one 306-line file on Leanback's browse screen that reuses the phone home screen's presenter
([TvMainActivity.kt][dol-tv], line 42; observed).
DuckStation's Android app was "completely rewritten in Jetpack Compose" ([`R1-40`][r40-parts]).
Azahar, Panda3DS, and Play!
pair Qt on desktops with separate mobile frontends ([`R1-36`][r36-parts]; [`R1-37`][r37-parts]; [`R1-43`][r43-parts]).
Lemuroid, an Android-only GPL-3.0 frontend,
uses Compose with Material 3 for its main interface and Leanback with TV Provider for television
([build file][lem-gradle], lines 8, 113, and 143 to 196; observed).
No studied project ships its desktop Qt interface on Android or iOS (inference from the studies).

**Drawn everywhere.**
PPSSPP keeps an interface toolkit of its own and a shared application shell beside thin ports ([`R1-44`][r44-parts]).
Counted today at commit `1cd06ff`, its toolkit folder holds 30 files and 384,804 bytes and the shell 128 files
and 1,486,282 bytes, while the Android Java folder holds 211,074 bytes and the iOS folder 169,553
([PPSSPP tree][pp-tree]; top-level files only).
So each of those two ports is about a ninth and an eleventh of the shared code (calculated).
One Android activity is registered in both the phone and the TV launcher, with touchscreen, Leanback,
and gamepad marked optional ([manifest][pp-manifest], lines 12 to 14, 52, and 56 to 68; observed):
one drawn interface serves phone and television (inference).
RetroArch's menu list holds four optional menu drivers, each behind its own build switch
([menu_driver.c][ra-menu], lines 373 to 389; observed):
Ozone, the default on many hosts, XMB, GLUI for touch screens, and RGUI, the basic one; changing driver needs a restart
([libretro GUI guide][lr-gui]).
RGUI was refitted "for use on low-powered and/or low-resolution devices" ([RGUI guide][lr-rgui]).
GLUI does not follow the system's light or dark mode ([GLUI guide][lr-glui], line 45).
MAME draws its own interface ([`R1-54`][r54-status]); PCSX-Redux is wholly Dear ImGui on OpenGL 3,
on the same thread as its Lua engine and emulated processor,
so a stalled script freezes the interface ([`R1-41`][r41-parts]); SkyEmu draws an immediate-mode library through sokol
([`R1-33`][r33-parts]).
Of six Rust emulators, three use egui
([`R1-67`, "Comparison"][r67-cmp]);
dust uses Dear ImGui through its author's own repositories, one a fork, and gopher64 moved from egui to Slint
([`R1-67`][r67], the dust and gopher64 "Frontends" sections).

**One interface over native widgets.** ares's house toolkit has back-end folders for Cocoa, GTK, Qt,
and Windows beside a shared part ([hiro folder][ares-hiro]; observed,
and that each folder is a widget back end is an inference from the names); it is 795 files against 2,174
for cores ([`R1-60`][r60-parts]).
RetroArch added a "companion" desktop interface on 2026-09-07: native Win32 and Cocoa menus over a shared C core,
with Qt as one back end of three ([companion commits][ra-comp-log]).
The Win32 file's header says the model lives in the shared layer, the file holds only windows, controls,
and event wiring, runs on the main thread, and does time-budgeted work each frame so it never blocks the run loop
([ui_win32_companion.c][ra-w32], lines 17 to 27; observed, paraphrased).

**Desktop toolkit plus drawn fullscreen mode.**
DuckStation's Qt program can start straight into Big Picture, a fullscreen interface on Dear ImGui,
which its Android app also hosts "mainly for TVs" ([`R1-40`][r40-parts]).
PCSX2 2.0 added the same kind of mode, by DuckStation's author, reachable by a button or a launch option,
and says every critical menu has a Big Picture option ([PCSX2 2.0][pcsx2-2]).

### Why interfaces were rewritten

PCSX2 left wxWidgets for Qt in 2.0 and gives the reason: "Threading issues resulted in deadlocks and race conditions,
because it was not properly separated from the emulation core."
The same post says the old interface looked dated and its translation system delayed a release ([PCSX2 2.0][pcsx2-2]).
Dolphin's commit list shows a dialog asking users why they still used the wx frontend on 2018-06-24
and the frontend's removal two days later ([DolphinWX commits][dol-wx]).
Mesen's author says a macOS port "was impossible with the old UI toolkit",
and its move to Avalonia 12 rewrote the view-model layer ([`R1-61`][r61-hist]).
Gambatte's Qt 4 frontend and bsnes's house toolkit aged the same way, and so did BizHawk's .NET (an inference in R1-91)
([`R1-91`, "Frontends and platforms"][r91-front]);
house libraries cost 1,071 files in ares beside 2,174 for cores ([`R1-91`, "House libraries"][r91-house]).
Among the Rust emulators, binding forks appear in dust, MartyPC, and jgenesis,
and MartyPC and jgenesis give drift between GUI and GPU crates as the reason
(the pattern an inference in R1-67);
MartyPC archived two earlier frontends for one on eframe
([`R1-67`, "Comparison"][r67-cmp]), and gopher64 changed toolkit once ([`R1-67`][r67], gopher64 "Frontends").
The shared cause is coupling: interface code tied to a toolkit or to the emulation thread (inference from the above).

### What the platform makers ask

Each maker documents conventions; none of the store rules read requires a native toolkit.

**Apple.**
The App Review Guidelines of 16 October 2026 name SwiftUI, UIKit, and AppKit only as further reading;
no guideline requires them (observed; searched the page for each name).
Guideline 4.2 asks for features, content, and interface beyond a repackaged website;
2.5.9 rejects apps that alter native interface elements or behaviours;
2.4.3 asks that an Apple TV app work with the Siri Remote or third-party game controllers and
that a required controller be stated in the metadata ([App Review Guidelines][apple-arg]).
The Human Interface Guidelines ask a game to support each platform's default input, with a controller as an addition:
touch on iOS and iPadOS, keyboard and pointer on macOS, the remote on tvOS
([Designing for games][hig-games], change log 2025-06-09).
Outside gameplay, Apple fixes one controller mapping on all its platforms
(A activates, B goes back, shoulders change section, Menu opens settings or pauses, Home is the system's),
because "Outside of gameplay, players expect to navigate your game's UI in a way
that matches the familiar behavior of the platform they're playing on."
([Game controls][hig-controls], change log 2025-06-09).
The same page asks for the connected controller's own glyphs,
touch controls of at least 44 by 44 pt for frequent use and 28 by 28 pt for menus,
and no controller-based naming such as A, X, or R1 as artwork; skins show a console's buttons by nature,
so this advice and emulator skins pull apart (inference; the guidelines are advice, not a review rule).
On tvOS every element must take focus by directional input, and Apple prefers its system focus effects to custom ones
([Focus and selection][hig-focus], change log 2023-10-24).
Minimum sizes differ by platform: buttons 28 pt on iOS, 20 pt on macOS, 56 pt on tvOS; text 11, 10, and 23 pt
([Designing for games][hig-games]).
One fixed menu layout cannot meet the iPhone and tvOS minimums at once without scaling per platform,
and a drawn interface must rebuild tvOS focus that a native one inherits (inference from those pages).

**Google.**
Compose for TV is Google's stated "modern approach" for Android TV interfaces
([Compose on Android TV][and-tvcompose], updated 2026-12-03),
and the Leanback releases page marks that library deprecated in favour of Compose for TV,
though it still had alpha releases on 2026-06-17 ([Leanback releases][and-leanback]).
Play's TV quality criteria ([TV app quality][and-tvq], updated 2026-12-02) put these in the base tier that decides
whether an app appears on TV devices: TV-DP, "The app functionality is navigable using five-way D-pad controls", or,
for an app that requires a controller, every function by standard controller keys (TV-DK);
no dependence on a Menu button (TV-DM); controller instructions free of branding (TV-GC);
and nothing cut off by the screen edges (TV-OV).
A higher tier asks for both physical and virtual gamepads (TV-GF).
Compose's focus guide asks for logical initial focus, predictable one- and two-dimensional traversal,
and restored focus after interruptions ([Focus in Compose][and-focus], updated 2026-11-13).

**Microsoft.**
WinUI 3 is "the recommended native UI framework" for new Windows desktop apps, written in C# or C++ with XAML,
on Windows 10 1809 and later; the page does not mention Rust
([WinUI 3][ms-winui], dated 2026-10-02; observed, searched for "Rust"; [App SDK requirements][ms-sdk], 2026-09-10).
Store Policies 7.20, policy 10.13.10, bars emulators of game systems from the Microsoft Store on every device family
([`R1-24`][r124-legal]), so a Windows interface is judged for direct download only (inference).
Microsoft's ten-foot guidance is UWP-era: XY focus navigation, a mouse mode,
keyboard focus that carries over to a gamepad, interactive elements at least 32 effective pixels high,
and only non-essential visuals in the outer 5% of the screen
([Designing for Xbox and TV][ms-tv]; [Gamepad interactions][ms-gamepad]; both dated 2020-09-24).

**Valve and Linux.**
Steam Deck's Verified badge requires
that "The default controller configuration must provide users with the ability to access all content.",
glyphs that match the input, text entry by controller through Steam's on-screen keyboard or the game's own,
a launcher navigable by controller, and text never below 9 pixels high at 1280 by 800, with 12 advised
([Steam Deck review][steam-deck], undated).
The review binds Steam titles only (Dolphin left Steam in 2023, [`R1-92`][r92-host]),
so for Rustalgia it is a bar for handheld PCs, not a gate (inference).
GNOME's guidelines describe adaptive apps that scale from phone widths to large desktops,
ask every app to support at least 1024 by 600, and say nothing of controllers
([GNOME adaptive][gnome-hig], undated; searched for "controller" and "gamepad").
Qt 6.12 is offered under LGPL-3.0, GPL-3.0, or commercial terms, with some modules GPL-3.0 only,
and supports Android 9 to 17 and iOS 18 or later; its module list has no gamepad module
([Qt licensing][qt-lic]; [Qt platforms][qt-plat]; [Qt modules][qt-mods], searched for "gamepad").

Across the four makers, every television or handheld target asks that a controller or remote reach the whole interface
(inference from the pages above).

### Menus and notices over the game

RetroArch's Quick Menu is its pause menu, opened by a pad combination, a key, or a touch-overlay button,
and holds core options, remapping, states, cheats, shaders, and disc control ([Quick Menu guide][lr-quick]).
Delta pauses from the controller's Menu button into states, cheats, and fast forward
([Delta FAQ][delta-pause], updated 2024-05-17).
DuckStation and PCSX2 offer their menus in Big Picture, and PCSX2 says every critical menu has a Big Picture option
([`R1-40`][r40-parts]; [PCSX2 2.0][pcsx2-2]); that this covers the in-game menus is an inference.
Provenance's in-game menus differ by core family,
and one scaling setting did nothing on three families that draw into their own view
([`R1-66`, "How a core is hosted"][r66-host]).
On Windows, a full-screen flip-model swap chain reaches the screen without composition,
and when other desktop content comes on top the compositor can return to composed mode
([DXGI flip model][ms-flip], dated 2018-05-31; [`R2-07`][r207-cut] cites its one-frame figure).
So a native window over the game can cost the direct path, while a menu drawn into the game's own surface keeps it
(inference; not measured, and hardware overlays may keep it either way).
Achievements, netplay messages, and the contract's user messages need notices over the game in every mode
(inference from [`R2-10`][r210-impl] and [`R2-14`][r214-ach]).

### Rust toolkits: hosts, upkeep, and licences

The table gathers what each project states, read today; "no" means the source read does not claim it.
Versions and dates are the crates.io releases.

| Toolkit | Newest release | Licence | iOS | Android | Web | Draws with |
|---|---|---|---|---|---|---|
| egui and eframe | 0.38.0, 2026-12-01 | MIT OR Apache-2.0 | not listed | yes | yes | own widgets, wgpu or glow |
| iced | 0.14.0, 2025-12-07 | MIT | no | no | yes | own widgets, wgpu or tiny-skia |
| Slint | 1.19.1, 2026-11-24 | GPL-3.0-only or two Slint licences | yes | yes | limited | own widgets, Skia or FemtoVG |
| Dioxus | 0.7.10, 2026-07-30 | MIT OR Apache-2.0 | yes | yes | DOM | system web view |
| Tauri | 2.13.0, 2026-11-28 | Apache-2.0 OR MIT | 9+ | 8+ (7 stated) | n/a | system web view |
| Makepad widgets | 1.0.0, 2025-05-13 | MIT OR Apache-2.0 | yes | yes | yes | own widgets, own renderer |
| Xilem and Masonry | 0.5.0, 2026-12-03 | Apache-2.0 | no | no | Xilem | own widgets, Vello on wgpu |
| gpui | 0.2.2, 2025-10-22 | Apache-2.0 | no | no | no | own widgets, Metal on macOS |

Sources: the [egui README][egui-readme], [iced README][iced], [Slint README][slint], [Dioxus README][dioxus],
[Tauri README][tauri], [Makepad README][makepad], [Xilem README][xilem], [gpui crate page][gpui],
and [crates.io][crates] records.
Freya 0.5.4 (MIT, Skia) names Android and the web in a platforms chapter ([Freya docs][freya-docs]; observed).

**Upkeep.** egui shipped five breaking 0.x releases, 0.34.0 to 0.38.0, between 2026-03-26 and 2026-12-01
([crates.io][crates]; counted).
iced calls itself "experimental software", and Xilem "an experimental high-level architecture";
gpui warns of frequent breaking changes and follows the Zed editor;
Makepad's newest crates.io release is of 2025-05-13 while its README says its main branch is squashed weekly
([`R4-07`][p407-churn] corrects the branch),
so the crates trail the repository by over 18 months
(calculated from the release date and the read date; its commit list was not read, research log).
Slint alone promises a stable 1.x API, and a company, SixtyFPS GmbH, stands behind it
([Slint README][slint]; [royalty-free licence][slint-rf], preamble).
egui says of itself, "If you want a GUI that looks native, egui is not for you."
([egui README][egui-readme]),
and states that immediate-mode layout needs a frame of delay
or a second pass ("Disadvantages"). egui integrates into any engine that feeds it input and paints its triangles
(same README, lines 161 to 190),
so it can draw into a renderer's own surface (inference), and 0.38.0 can embed native views inside an egui app
([egui CHANGELOG][egui-log], lines 17 to 30).

**Web views.**
Tauri draws through the system web view
(WKWebView, WebView2, WebKitGTK, Android System WebView),
with minimums of Windows 10, macOS 10.15, iOS 9, and Android "7 and above (currently 8 and above)" by its README table
([Tauri README][tauri]).
Dioxus renders the DOM on the web and a web view, or experimentally wgpu, elsewhere ([Dioxus README][dioxus]).
Text input, input methods, bidirectional text, and screen readers then come from the browser engine (inference);
the emulator's frame has to cross into the web view or sit beside it,
and the Linux build depends on the distribution's WebKitGTK (inference from the README; the cost was not measured).

### Accessibility, text, and controller navigation in drawn interfaces

A native interface gets screen readers, text scaling, contrast settings, and mirroring from the platform:
Apple advises that text ideally enlarge by at least 200 percent and asks for VoiceOver descriptions
([HIG accessibility][hig-a11y], change log 2025-06-09),
and "System-provided UI frameworks support right-to-left (RTL) by default" ([HIG right to left][hig-rtl]).
Android 13 added a per-app language setting with public APIs to keep an in-app picker in step
([per-app languages][and-lang], updated 2026-12-03).
A drawn interface is one opaque view to TalkBack unless the app supplies a virtual hierarchy
([custom views][and-views], updated 2026-10-23);
Compose components carry semantics that accessibility services read
([Compose accessibility][and-compose-a11y], updated 2026-05-04).

AccessKit gives drawn toolkits one tree that adapters translate for Windows, macOS, Unix, Android, and iOS;
a web adapter is only planned, and the design suits immediate-mode toolkits "as long as they can provide a stable ID
for each UI element" ([AccessKit README][accesskit]).
Its adapters do not yet support rich text.
From the crates.io dependency tables (observed): egui 0.38.0, Slint 1.19.1, Masonry 0.5.0,
and Freya 0.5.4 depend on AccessKit, and Dioxus's native renderer optionally; iced 0.14.0, Makepad, and gpui do not;
none enables AccessKit's Android adapter; accesskit_winit now offers it and the iOS one ([`R4-07`][p407-a11y]).
So an Android build of any of them has no TalkBack path from AccessKit
unless the app enables it (inference). egui has depended on AccessKit always since 0.34.0
([egui CHANGELOG][egui-log], line 547; [egui accessibility guide][egui-a11y]).
On the web, Slint states that screen readers are not available, and egui has only an experimental built-in reader
([Slint web docs][slint-web]; [egui README][egui-readme], line 276).

For text, cosmic-text (under iced) and Parley
(under Slint and Masonry, an inference for Slint from its dependency)
state bidirectional layout ([cosmic-text README][cosmic]; [Parley README][parley]);
egui's CHANGELOG has input-method fixes for its web build in iOS and Android browsers
(line 289) but no entry for bidirectional text (searched "bidi", "right-to-left", "arabic", "hebrew").
PPSSPP translates its drawn interface with one file per locale, 46 of them at commit `6f6efc02`
([language folder][pp-lang]; counted), so a drawn interface can be localised by data (inference).

No toolkit read depends on a gamepad crate or mentions controller navigation
(searched each README and dependency table for "gilrs", "gamepad", "controller", and "joystick").
Keyboard focus is the hook: Slint documents programmatic focus, an initial focus element,
and Tab moving to a focusable element ([Slint focus][slint-focus]), and egui takes keyboard input each frame.
A controller-first mode would translate Rustalgia's own input layer, SDL 3 on desktops by [`R2-13`][r213-api],
into focus moves (inference).

### Legal risks

These are recorded as risks; nothing here is legal advice.

- **Slint's licences.**
  The royalty-free licence 2.0 bars embedded systems, requires attribution,
  by an About-screen widget or a badge on a web page, and covers use only as part of an application;
  "The License does not permit the use of the Software within Embedded Systems."
  ([royalty-free licence][slint-rf], sections 1 to 3).
  Its conditions are further restrictions in the GPL's sense,
  so Rustalgia would take Slint under GPL-3.0-only (inference).
  A build combining it is then distributable under GPL-3.0 alone, not "or later"
  ([ADR 0002][adr2]),
  and the store permission of [ADR 0003][adr3] covers only Rustalgia's own code, not SixtyFPS's,
  leaving the store conflict [`R0-03`][r003-apple] records open for that part (inference).
  Using the royalty-free licence instead would need Rustalgia to add a section 7 permission to link Slint under its own
  terms ([`R0-03`, "Additional permissions"][r003-s7]; inference).
  Handheld Linux devices may count as embedded systems under the royalty-free definition (inference);
  the GPL option has no such limit.
- **Imitating a console's system menu.**
  RetroArch's XMB is based on Sony's cross-media bar and Ozone on the Switch's menu design
  ([XMB guide][lr-xmb]; [Ozone guide][lr-ozone]);
  PPSSPP's FAQ calls the XMB patented ([`R1-20`][r120-legal]),
  and EU design law covers graphical interfaces ([`R0-02`][r002-design]).
  An interface that copies a system menu carries patent and design exposure;
  one designed independently does not borrow it (inference).
- **Glyphs and branding.**
  Android's TV-GC asks for brand-free controller instructions
  ([TV app quality][and-tvq]),
  and controller shapes can carry design rights ([`R0-02`][r002-design]):
  maker logos or controller art in menus and skins are a trade mark and design exposure (inference).
- **Notices.**
  AccessKit carries Chromium-derived parts under a BSD-style licence
  ([AccessKit README][accesskit]), a notice duty in each build (inference).
  Lemuroid builds a separate free flavour because its Play build links closed libraries
  ([build file][lem-gradle], line 47), so store service libraries can split a build by licence (inference).

## Options and trade-offs

Every option keeps the interface on the frontend side of [`R2-10`][r210-rec]'s contract;
they differ in what draws each surface.

### 1. One Rust toolkit on every host

- **What:** one Rust toolkit draws the library, settings, in-game menus, and debugger on every host,
  as egui does for TetaNES and jgenesis, or PPSSPP's own toolkit does in C++.
- **Costs:** the toolkit must rebuild tvOS focus, D-pad reachability, screen readers, text scaling,
  and right-to-left layout ([platform makers](#what-the-platform-makers-ask);
  [accessibility](#accessibility-text-and-controller-navigation-in-drawn-interfaces));
  no toolkit read wires AccessKit's Android adapter or offers controller navigation,
  iOS is outside egui's and iced's stated hosts, and 0.x churn has forced forks ([`R1-67`][r67-cmp]).
- **Gains:** one code path and one look; PPSSPP's Android Java folder and iOS folder
  (top-level files)
  are about a ninth and an eleventh of its shared code
  ([PPSSPP tree][pp-tree]; calculated); controller use works wherever games need it (inference).
- **Used by:** PPSSPP, RetroArch, MAME, PCSX-Redux, SkyEmu, and the Rust emulators
  ([`R1-44`][r44-parts]; [`R1-63`][r63-front]; [`R1-67`][r67-cmp]).

### 2. A native interface for each platform

- **What:** SwiftUI on Apple hosts, Jetpack Compose on Android, and a desktop toolkit
  (Qt, GTK, or WinUI) per desktop, each over the Rust core.
- **Costs:** one frontend per platform in its own language; WinUI names only C# and C++
  ([WinUI 3][ms-winui]);
  makers move their recommended toolkit on their own schedule,
  so Provenance still ships two generations ([`R1-66`][r66-parts]), and Dolphin's Android app depends on AndroidX views,
  Leanback for TV, and Compose side by side
  ([build file][dol-gradle], lines 130 to 174; observed);
  features drift between frontends ([`R1-30`][r30-poor]; [`R1-35`][r35-parts]);
  debugger views have no ready native widget (inference).
- **Gains:** platform focus, screen readers, text scaling, mirroring,
  and the language picker come largely from the platform
  ([HIG accessibility][hig-a11y]),
  and host features such as iPad multi-window, Handoff, and a Top Shelf row are reached through the platform's own APIs,
  though Delta needed fixes for them and work at each iOS release
  ([`R1-65`][r65-host]; [`R1-66`, "What iOS and tvOS impose"][r66-ios]; inference).
- **Used by:** Delta and Provenance on Apple, SameBoy
  (Cocoa on macOS, SDL elsewhere)
  and DeSmuME, Dolphin and DuckStation on Android;
  hiro and RetroArch's companion put one shared model over native widgets
  ([`R1-60`][r60-parts]; [companion commits][ra-comp-log]).

### 3. A hybrid: native shells, a shared drawn overlay

- **What:** the interface model in Rust
  (library, settings declared as data, per-game layer, state lists, actions, and focus order);
  native shells for the library and settings on phones; one drawn layer, in the renderer's surface,
  for the in-game menu, notices, touch controls, and a controller-first fullscreen mode on every host.
- **Costs:** two kinds of interface on one host,
  and two native shells that need the model exposed to Swift and Kotlin beyond the core's calls (inference);
  the drawn layer still needs its own accessibility tree and focus handling.
- **Gains:** native shells get platform behaviour where most text and lists are,
  and the drawn layer keeps the game's present path
  ([DXGI flip model][ms-flip]; inference)
  and looks the same on every host; a toolkit change touches only one layer (inference from [`R1-91`][r91-regrets]).
- **Used by:** DuckStation (Qt or Compose, plus Big Picture on Dear ImGui) and PCSX2 (Qt plus Big Picture)
  ([`R1-40`][r40-parts]; [PCSX2 2.0][pcsx2-2]); Dolphin and Lemuroid meet television with Leanback instead.

### 4. A web-technology interface

- **What:** the shell in HTML, CSS, and a web view through Tauri or Dioxus, with the game in a native surface.
- **Costs:** the frame crosses into or beside a web view at a cost not measured here; Linux depends on WebKitGTK;
  no studied emulator uses one (searched the studies' toolkit findings);
  an App Store app must offer more than a repackaged website ([App Review Guidelines][apple-arg], 4.2).
- **Gains:** text, input methods, bidirectional layout, and screen readers from the browser engine (inference);
  Tauri states minimum versions for five hosts ([Tauri README][tauri]).
- **Used by:** no studied emulator.

### Recommendation

The evidence favours option 3, sharing the interface model in Rust, core settings declared as typed data,
the in-game overlay, notices, touch controls in [`R2-13`][r213-rec]'s layout format,
and a controller-first fullscreen mode drawn by the renderer, which can meet the makers' controller rules in one place
(inference; tvOS focus effects must be rebuilt).
The library, settings, and first-run screens are native on iOS in SwiftUI and on Android in Compose.
On Windows and Linux one Rust toolkit draws the windowed shell and debugger views,
because no maker's own toolkit reaches both, WinUI names only C# and C++, and Qt or GTK would add a C++
or C binding (inference).

```mermaid
flowchart TB
  core["Cores behind the R2-10 contract"]
  model["Interface model in Rust: library, settings, actions, focus"]
  overlay["Drawn layer: in-game menu, notices, touch, fullscreen mode"]
  phone["Native shells: SwiftUI on iOS, Compose on Android"]
  desk["Rust toolkit shell and debugger on desktops"]
  core --> model
  model --> overlay
  model --> phone
  model --> desk
```

Why: the rewrites recorded followed coupling to a toolkit or thread
([why rewritten](#why-interfaces-were-rewritten); inference);
native shells meet the phones' accessibility
and host-integration rules largely through the platform's own support
([accessibility](#accessibility-text-and-controller-navigation-in-drawn-interfaces)); a menu drawn into the game's
surface looks the same on every host and keeps the direct present path (inference, not measured); and DuckStation shows
the drawn fullscreen mode beside a native shell on desktop and Android, PCSX2 on desktop ([`R1-40`][r40-parts];
[PCSX2 2.0][pcsx2-2]).
Option 1 stays the fallback if [`R5-09`][ph5] shows a Rust toolkit meeting TalkBack, VoiceOver, input methods,
and safe areas on phones.

## Implications for Rustalgia

- **[`R4-07`][n407]** chooses the desktop and overlay toolkits on these grounds: AccessKit wired on every target,
  Android included ([accessibility](#accessibility-text-and-controller-navigation-in-drawn-interfaces));
  a licence that keeps [ADR 0002][adr2] and [ADR 0003][adr3] whole,
  which rules out Slint's GPL-only route for store builds unless SixtyFPS grants a store permission,
  while its royalty-free route would need Rustalgia to add a section 7 permission to link Slint
  ([legal risks](#legal-risks); inference);
  drawing into the renderer's surface; a focus model that a controller layer can drive;
  bidirectional text and input methods; and a release cadence pinned with its GPU crate ([`R1-67`][r67-cmp]).
- **[`R3-11`][ph3]** takes the accessibility of the drawn layer
  (an AccessKit tree or a hand-built one, 200 percent text, Apple's accessibility labels on the product page)
  and a translation format for drawn text that matches the native shells' string catalogues;
  the native shells inherit the rest ([HIG accessibility][hig-a11y]; [per-app languages][and-lang]).
- **[`R5-09`][ph5]** tests two Rust toolkits on phones for screen readers, input methods, safe areas,
  and controller focus, which decides whether option 1 can replace the native phone shells.
- **[`R4-02`][n402] and [`R4-03`][n403]** expose the interface model, not only the core, to Swift and Kotlin:
  library queries, settings declarations, actions, and events,
  in the same few-coarse-calls style that [`R2-10`][r210-impl] sets for the core.
- **The ADR on the core boundary** fixes settings as typed declarations a core publishes and any shell renders,
  as libretro does with its string options, but typed
  ([`R2-10`, "Files, firmware, and settings"][r210-files]),
  so no core needs interface code and Provenance's split menus do not recur ([`R1-66`][r66-host]).
- **The interface's design** avoids imitating any console's system menu, uses the connected controller's own glyphs,
  and keeps maker branding out of menus and skins ([legal risks](#legal-risks); [TV app quality][and-tvq]).

## Open questions

- Can the overlay sit over a native shell without a frame copy or added latency?
  A run in [`R5-01`][ph5] answers it.
- Does a Rust toolkit on a phone meet TalkBack, VoiceOver, input methods, and safe areas?
  [`R5-09`][ph5] measures it.

## Sources

Every outside source was read on 2026-12-04; a commit in an address, a crate version,
or a page's own date fixes its version.
The approved notes were read at commit `f631220` of `main`.
Apple's guideline pages were read as their JSON data on the same host.

- Notes of this repository: [`R0-02`][r002-design], [`R0-03`][r003-deps], [`R1-20`][r120-legal], [`R1-24`][r124-legal],
  [`R1-91`][r91-front], [`R1-92`][r92-impl], [`R2-07`][r207-cut], [`R2-10`][r210-rec], [`R2-13`][r213-touch],
  [`R2-14`][r214-rec], and the studies of [SameBoy][r30-parts], [SkyEmu][r33-parts], [DeSmuME][r35-parts],
  [Azahar][r36-parts], [Panda3DS][r37-parts], [DuckStation][r40-parts], [PCSX-Redux][r41-parts], [Play!][r43-parts],
  [PPSSPP][r44-parts], [Dolphin][r53-parts], [MAME][r54-status], [ares][r60-parts], [Mesen][r61-hist],
  [RetroArch][r63-front], [Delta][r65-parts], [Provenance][r66-parts], and [the Rust emulators][r67].
- ADRs of this repository: [ADR 0002][adr2], [ADR 0003][adr3], and [ADR 0006][adr6].
- Open-tier files, pinned: RetroArch [menu_driver.c][ra-menu], [ui_win32_companion.c][ra-w32],
  and the [companion commit list][ra-comp-log]; libretro guides [GUI][lr-gui], [RGUI][lr-rgui], [Ozone][lr-ozone],
  [XMB][lr-xmb], [GLUI][lr-glui], and [Quick Menu][lr-quick]; Dolphin [build.gradle.kts][dol-gradle],
  [TvMainActivity.kt][dol-tv], the [package tree][dol-tree], and the [DolphinWX commit list][dol-wx];
  ares [hiro][ares-hiro]; Lemuroid [build file][lem-gradle]; PPSSPP [tree][pp-tree], [AndroidManifest.xml][pp-manifest],
  and [language folder][pp-lang]; egui [README][egui-readme], [CHANGELOG][egui-log],
  and [accessibility guide][egui-a11y].
- Open-tier prose: [PCSX2 2.0][pcsx2-2] (2024-07-12); Delta FAQ, [Pausing][delta-pause].
- Platform makers: Apple [App Review Guidelines][apple-arg], HIG [Designing for games][hig-games],
  [Game controls][hig-controls], [Focus and selection][hig-focus], [Accessibility][hig-a11y],
  and [Right to left][hig-rtl]; Android [TV app quality][and-tvq], [Compose on Android TV][and-tvcompose],
  [Leanback releases][and-leanback], [Focus in Compose][and-focus], [custom views][and-views],
  [Compose accessibility][and-compose-a11y], and [per-app languages][and-lang]; Microsoft [WinUI 3][ms-winui],
  [App SDK requirements][ms-sdk], [Designing for Xbox and TV][ms-tv], [Gamepad interactions][ms-gamepad],
  and [DXGI flip model][ms-flip].
- Prose of sources proposed for the register: Valve [Steam Deck review][steam-deck]; [GNOME adaptive][gnome-hig];
  Qt [licensing][qt-lic], [platforms][qt-plat], and [modules][qt-mods]
  (Qt 6.12);
  the READMEs on each default branch, fixed by the blob the GitHub API returned, of [AccessKit][accesskit] (`944319df`),
  [iced][iced] (`160176e8`), [Slint][slint] (`3b67fc86`), [Dioxus][dioxus] (`a0a4244d`), [Tauri][tauri] (`4ce52087`),
  [Makepad][makepad] (`a88969d9`), [Xilem][xilem] (`41ca242d`), [Parley][parley] (`972921c7`),
  and [cosmic-text][cosmic] (`8118ac70`); the Slint [royalty-free licence][slint-rf]
  (blob `f0870097`, "Version 2.0"),
  [web][slint-web] and [focus][slint-focus] pages; the [gpui crate page][gpui] and [Freya docs][freya-docs];
  records on [crates.io][crates].

[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r002-design]: ../policy/R0-02-legal-baseline.md#design-rights-stores-and-project-names
[r003-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r003-apple]: ../policy/R0-03-licence-strategy.md#apples-app-store
[r003-s7]: ../policy/R0-03-licence-strategy.md#additional-permissions-and-terms-under-section-7
[r120-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r124-legal]: ../systems/microsoft/R1-24-xbox-family.md#legal-exposure
[r91-front]: ../synthesis/R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r91-house]: ../synthesis/R1-91-development-patterns.md#house-libraries
[r91-regrets]: ../synthesis/R1-91-development-patterns.md#regrets-and-their-lessons
[r92-mob]: ../synthesis/R1-92-feature-baseline.md#features-common-in-one-class
[r92-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r92-impl]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[r207-cut]: ../techniques/R2-07-sync-and-latency.md#what-cuts-latency-link-by-link
[r210-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r210-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r210-files]: ../techniques/R2-10-core-and-frontend.md#files-firmware-and-settings
[r213-touch]: ../techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins
[r213-a11y]: ../techniques/R2-13-input-and-peripherals.md#haptics-and-accessibility
[r213-api]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r214-ach]: ../techniques/R2-14-debugging-and-tools.md#achievements-rcheevos-and-what-a-host-supplies
[r214-rec]: ../techniques/R2-14-debugging-and-tools.md#recommendation
[r30-parts]: ../../emulators/nintendo/R1-30-sameboy.md#parts-and-what-each-owns
[r30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[r33-parts]: ../../emulators/nintendo/R1-33-skyemu.md#parts-and-ownership
[r35-parts]: ../../emulators/nintendo/R1-35-desmume.md#parts-and-frontends
[r36-parts]: ../../emulators/nintendo/R1-36-azahar.md#parts
[r37-parts]: ../../emulators/nintendo/R1-37-panda3ds.md#parts-and-ownership
[r40-parts]: ../../emulators/sony/R1-40-duckstation.md#parts-and-frontends
[r41-parts]: ../../emulators/sony/R1-41-pcsx-redux.md#parts-and-ancestry
[r43-parts]: ../../emulators/sony/R1-43-play.md#parts-and-ownership
[r44-parts]: ../../emulators/sony/R1-44-ppsspp.md#parts-and-ownership
[r53-parts]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[r54-status]: ../../emulators/multi-system/R1-54-mame.md#status-review-and-releases
[r60-parts]: ../../emulators/multi-system/R1-60-ares.md#parts-and-the-boundary
[r61-hist]: ../../emulators/multi-system/R1-61-mesen.md#project-history-and-practice
[r63-front]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-drivers-hosts-and-builds
[r65-parts]: ../../emulators/multi-system/R1-65-delta.md#parts-and-the-core-boundary
[r65-host]: ../../emulators/multi-system/R1-65-delta.md#host-integration
[r66-parts]: ../../emulators/multi-system/R1-66-provenance.md#parts-and-shared-packages
[r66-host]: ../../emulators/multi-system/R1-66-provenance.md#how-a-core-is-hosted
[r66-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[r66-hist]: ../../emulators/multi-system/R1-66-provenance.md#history-and-maintenance
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[ra-menu]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/menu/menu_driver.c#L373-L389
[ra-w32]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/ui/drivers/ui_win32_companion.c
[ra-comp-log]: https://github.com/libretro/RetroArch/commits/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/ui/companion
[lr-gui]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/gui.md
[lr-rgui]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/rgui.md
[lr-ozone]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/ozone.md
[lr-xmb]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/xmb.md
[lr-glui]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/glui.md
[lr-quick]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/quick-menu.md
[dol-gradle]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/build.gradle.kts
[dol-tv]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/ui/main/TvMainActivity.kt
[dol-tree]: https://github.com/dolphin-emu/dolphin/tree/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu
[dol-wx]: https://github.com/dolphin-emu/dolphin/commits/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/DolphinWX
[ares-hiro]: https://github.com/ares-emulator/ares/tree/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/hiro
[lem-gradle]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app/build.gradle.kts
[pp-tree]: https://github.com/hrydgard/ppsspp/tree/1cd06ff11dd7010123e0b5ada244f76597c42ea5
[pp-manifest]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/AndroidManifest.xml
[pp-lang]: https://github.com/hrydgard/ppsspp/tree/6f6efc02e5b3b95c58a5c62eff3169ad4d5f7d68/assets/lang
[egui-readme]: https://github.com/emilk/egui/blob/daf857d151953189a1c52cbd805d76ebce7da761/README.md
[egui-log]: https://github.com/emilk/egui/blob/daf857d151953189a1c52cbd805d76ebce7da761/CHANGELOG.md
[egui-a11y]: https://github.com/emilk/egui/blob/daf857d151953189a1c52cbd805d76ebce7da761/docs/accessibility.md
[pcsx2-2]: https://pcsx2.net/blog/2024/pcsx2-2-release
[delta-pause]: https://faq.deltaemulator.com/using-delta/pausing
[apple-arg]: https://developer.apple.com/app-store/review/guidelines/
[hig-games]: https://developer.apple.com/design/human-interface-guidelines/designing-for-games
[hig-controls]: https://developer.apple.com/design/human-interface-guidelines/game-controls
[hig-focus]: https://developer.apple.com/design/human-interface-guidelines/focus-and-selection
[hig-a11y]: https://developer.apple.com/design/human-interface-guidelines/accessibility
[hig-rtl]: https://developer.apple.com/design/human-interface-guidelines/right-to-left
[and-tvq]: https://developer.android.com/docs/quality-guidelines/tv-app-quality
[and-tvcompose]: https://developer.android.com/training/tv/playback/compose
[and-leanback]: https://developer.android.com/jetpack/androidx/releases/leanback
[and-focus]: https://developer.android.com/develop/ui/compose/touch-input/focus
[and-views]: https://developer.android.com/guide/topics/ui/accessibility/views/custom-views
[and-compose-a11y]: https://developer.android.com/guide/topics/ui/accessibility/custom-views
[and-lang]: https://developer.android.com/guide/topics/resources/app-languages
[ms-winui]: https://learn.microsoft.com/en-us/windows/apps/winui/winui3/
[ms-sdk]: https://learn.microsoft.com/en-us/windows/apps/windows-app-sdk/system-requirements
[ms-tv]: https://learn.microsoft.com/en-us/windows/apps/design/devices/designing-for-tv
[ms-gamepad]: https://learn.microsoft.com/en-us/windows/apps/design/input/gamepad-and-remote-interactions
[ms-flip]: https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/for-best-performance--use-dxgi-flip-model
[steam-deck]: https://partner.steamgames.com/doc/steamdeck/compat
[gnome-hig]: https://developer.gnome.org/hig/guidelines/adaptive.html
[qt-lic]: https://doc.qt.io/qt-6/licensing.html
[qt-plat]: https://doc.qt.io/qt-6/supported-platforms.html
[qt-mods]: https://doc.qt.io/qt-6/qtmodules.html
[accesskit]: https://github.com/AccessKit/accesskit
[iced]: https://github.com/iced-rs/iced
[slint]: https://github.com/slint-ui/slint
[slint-rf]: https://github.com/slint-ui/slint/blob/master/LICENSES/LicenseRef-Slint-Royalty-free-2.0.md
[slint-web]: https://docs.slint.dev/latest/docs/slint/guide/platforms/web/
[slint-focus]: https://docs.slint.dev/latest/docs/slint/guide/development/focus/
[dioxus]: https://github.com/DioxusLabs/dioxus
[tauri]: https://github.com/tauri-apps/tauri
[makepad]: https://github.com/makepad/makepad
[xilem]: https://github.com/linebender/xilem
[parley]: https://github.com/linebender/parley
[cosmic]: https://github.com/pop-os/cosmic-text
[freya-docs]: https://docs.rs/freya/0.5.4/freya/
[gpui]: https://crates.io/crates/gpui/0.2.2
[crates]: https://crates.io/
[n402]: ../rust-stack/R4-02-rust-with-swift.md
[n403]: ../rust-stack/R4-03-rust-with-kotlin.md
[n407]: ../rust-stack/R4-07-ui-toolkits.md
[p407-churn]: ../rust-stack/R4-07-ui-toolkits.md#churn-maintainers-and-the-layers-underneath
[p407-a11y]: ../rust-stack/R4-07-ui-toolkits.md#accessibility-and-text-in-drawn-toolkits
