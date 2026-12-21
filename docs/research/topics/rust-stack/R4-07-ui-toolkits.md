---
title: User interface toolkits
roadmap_item: R4-07
status: approved
date: 2026-12-07
---

# User interface toolkits

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Churn, maintainers, and the layers underneath](#churn-maintainers-and-the-layers-underneath)
  - [Debugger needs: docking, large tables, and the game view](#debugger-needs-docking-large-tables-and-the-game-view)
  - [Desktop chrome: dialogs, menus, scaling, and themes](#desktop-chrome-dialogs-menus-scaling-and-themes)
  - [Accessibility and text in drawn toolkits](#accessibility-and-text-in-drawn-toolkits)
  - [The overlay and fullscreen mode](#the-overlay-and-fullscreen-mode)
  - [Native phone screens over a Rust model](#native-phone-screens-over-a-rust-model)
  - [Legal risks](#legal-risks)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. egui for the desktop shell, debugger, and overlay](#1-egui-for-the-desktop-shell-debugger-and-overlay)
  - [2. Slint for the desktop shell, egui for the debugger and overlay](#2-slint-for-the-desktop-shell-egui-for-the-debugger-and-overlay)
  - [3. iced or another retained toolkit for the shell](#3-iced-or-another-retained-toolkit-for-the-shell)
  - [4. A small renderer of Rustalgia's own for the overlay](#4-a-small-renderer-of-rustalgias-own-for-the-overlay)
  - [5. Dear ImGui through Rust bindings for the overlay](#5-dear-imgui-through-rust-bindings-for-the-overlay)
  - [6. A shared app framework under the phone screens](#6-a-shared-app-framework-under-the-phone-screens)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

[`R3-10`][r310-rec] split Rustalgia's interface into a desktop shell, debugger views,
a drawn overlay with a controller-first fullscreen mode, and native phone screens.
This note asks which toolkit draws each part, and how the choice is pinned and checked.

The evidence favours egui on every drawn surface, drawn into the renderer's own wgpu pass:
the desktop shell and debugger, with egui_tiles for docking and visible-row tables for memory views,
and the overlay and fullscreen mode.
The phone library and settings screens stay native, SwiftUI and Compose,
over a Rust model that declares each setting once.

egui alone among the candidates read has docking, large tables, a copy-free game view on wgpu,
and AccessKit one feature switch away on all three desktops, under a licence
that keeps [ADR 0002][adr2] whole (inference);
Slint's stability comes with the GPL-3.0-only route and no dock. egui breaks often, nine releases in two years, so it,
wgpu, winit, and AccessKit are pinned and moved together,
with a fork of egui's wgpu binding as the only fork allowed. egui has no gamepad layer
and no released bidirectional text, so Rustalgia writes the overlay's focus navigation, touch controls, and widget kit,
more than PCSX2 wrote over Dear ImGui,
and right-to-left text is the gate that would move the overlay to a renderer of Rustalgia's own.

## Scope

- Question: which toolkit draws each part of Rustalgia's interface, and with what pinning, fork,
  and accessibility rules?
- Covered: Rust toolkits for the desktop shell and debugger; libraries for the drawn overlay;
  the binding shape between the phone shells and a Rust model; release churn, maintainers, and licences.
  Left to other items: the Swift and Kotlin bindings themselves
  ([`R4-02`][r402-rec], [`R4-03`][r403-rec]),
  graphics libraries ([`R4-05`][r405]), workspace and releases ([`R4-12`][r412-rec]),
  the minimum Rust version and supply chain ([`R4-13`][n413]), and every measurement ([`R5-01`, `R5-09`][ph5]).
- Builds on the approved notes by link and does not repeat them: chiefly [`R3-10`][r310-tk] and [`R3-11`][r311-rec],
  with [`R1-92`][r92-impl], [`R2-10`][r210-files], [`R2-13`][r213-touch], [`R2-14`][r214-rec], [`R4-02`][r402-rec],
  [`R4-03`][r403-rec], [`R4-04`][r404-libs], [`R4-12`][r412-rec], [`R1-91`][r91-front],
  and the studies of the [Rust emulators][r67-cmp], [jgenesis][r62-video], [DuckStation][r40-parts],
  and [PCSX2][r42-parts].
- Outside sources, read on 2026-12-07 by tier under [ADR 0006][adr6] and the [register][reg], versions as named at use.
  Open tier, at pinned commits and described at the level of parts: PCSX2's fullscreen headers and folder listings,
  TetaNES's manifest and painter, MartyPC's manifest, Dolphin's Android settings files, and Lemuroid's option files.
  Tier "other", at pinned commits: egui, iced, Slint, Makepad, Xilem, Parley, Zed's gpui crates
  (doc comments, manifests, and listings),
  Freya's examples listing, AccessKit, cosmic-text, Dear ImGui's documentation, imgui-rs, UniFFI's manual,
  matrix-rust-sdk, Element X iOS, application-services, and libsignal.
  Prose only, through a filter that drops code blocks, as they are not yet in the register: egui_dock, egui_crates,
  GPUI Kit, Blitz, rfd, dear-imgui-rs, glyphon, Crux, BoltFFI, and the PhotoRoom and Proton blogs;
  the pull request proposes their lines.
  Maker material: Apple's documentation and HIG
  (Observation needs iOS 17 and Form iOS 13; HIG focus change log 2023-10-24),
  Android's guides (updated 2026-10-23 to 2026-12-04), and Microsoft Learn (ms.date 2020-09-24).
  Release data come from the [crates.io][crates] API and docs.rs; commit shares from GitHub's contributor statistics.
- Not examined: the paths the register closes in the open repositories read.
  PCSX2, as the register writes them: `pcsx2/iopbios`, `pcsx2/iopmodulenames`, `pcsx2/ps2/iop/psxbios`,
  `pcsx2/ps2/biostools`, `pcsx2/debugtools/biosdebugdata`, `pcsx2/rdebug`, `pcsx2/cdvd/cdvd.cpp`,
  `pcsx2/cdvd/cdvd_internal.h`, `pcsx2/sio/memcard/memorycardprotocol`, `pcsx2/docs/configuration_guide`,
  `pcsx2/r5900opcodeimpl`, `pcsx2/elfheader`, `pcsx2/spu2/interpolate_table`, and the `pcsx2_patches` repository;
  and ARMSX2's arcade fullscreen paths.
  TetaNES: `tetanes-core/game_d`, `tetanes-core/test_roms`, `tetanes-utils/src/bin/generate-db`, `docs`,
  `tetanes/shaders/crt-easymode`, `tetanes/assets/roms`, and `vendored`.
  MartyPC: `install/media/roms`, `install/media/hdds/default_xtide`, `install/configs/rom_definitions`,
  the `assets` font folders, `marty_core/assets`, `marty_vhd/assets`, `marty_vhd/src/bios`,
  the processors' `microcode` and `gdr` folders, `martypc_eframe/assets/ide_xtl`, and the wiki's ROM page.
  Dolphin: the 46 closed paths under `Data/Sys`, `docs`, `Source/Core/Core`, `Source/Core/DiscIO`,
  `Source/Core/Common/Crypto`, `Source/DSPSpy`, `Source/UnitTests`, and `Tools`; none lies in the Android files read.
  Lemuroid: `debug.keystore`.
  Skipped under the hazard rule: Dolphin's
  `Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/ui/main/MainPresenter.kt`, lines 260 to 345, which install
  system titles, import console storage images, and launch the system menu through a wrapper of a closed path; only
  method names were seen in a line search, and nothing there is described.
  Dolphin's boolean settings were counted, not recorded one by one.
- How claims were checked: four evidence gatherers read the notes and sources;
  this writer worked from their reports alone; three independent verifiers who saw only this note tested its claims;
  a fix pass re-read each disputed source and applied the corrections.
  A claim restating a note carries that note's markers.
  Nothing was built or run; every figure is published or counted from a pinned file or the crates.io API.
  Research log: the guard refused the commit endpoints of egui_dock, egui_crates, dear-imgui-rs, glyphon, and Crux,
  which are not in the register, so they are fixed by a README blob or a crate version;
  PhotoRoom's post renders its text by script, so its prose was read from the page's markup with the tags removed.

## Findings

### What the approved notes already settle

[`R3-10`][r310-impl] fixes the split and asks this item to choose on six grounds: AccessKit wired on every target,
Android included; a licence that keeps [ADR 0002][adr2] and [ADR 0003][adr3] whole; drawing into the renderer's surface;
a focus model a controller layer can drive; bidirectional text and input methods;
and a release cadence pinned with the GPU crate.
[`R3-11`][r311-impl] adds reading the host's text scale, contrast, and reduced motion,
and rendering Fluent text with bidirectional layout.
Its survey of toolkits, licences, and hosts ([`R3-10`, "Rust toolkits"][r310-tk]) and its analysis of Slint's licences
([`R3-10`, "Legal risks"][r310-legal]) are not repeated here.

[`R2-14`][r214-rec] puts every debugger behind one typed memory-region view with events pushed from the emulation
thread, so debugger panels read snapshots, never the live core (inference).
[`R1-67`][r67-cmp] finds forks of a GUI binding in dust, MartyPC, and jgenesis,
two of them blamed on drift between GUI and GPU crates;
[`R1-62`][r62-video] records jgenesis's in-tree fork of egui's wgpu binding,
made to take a newer wgpu without leaving egui 0.34. [`R1-91`][r91-front] finds
that frontends tied to one toolkit aged badly (inference).

### Churn, maintainers, and the layers underneath

Counting a new 0.x minor or a new major as breaking, over 2024-12-07 to 2026-12-07
([crates.io][crates] versions API; counted and calculated):

| Toolkit | Breaking releases | Newest stable release | Days since | Minimum Rust | Main maintainers |
|---|---|---|---|---|---|
| egui | 9 | 0.38.0, 2026-12-01 | 6 | 1.95 | one author, sponsored by Rerun |
| iced | 1 | 0.14.0, 2025-12-07 | 365 | 1.88 | one author, 89% of commits |
| Slint | 0 (11 minors) | 1.19.1, 2026-11-24 | 13 | 1.95 | SixtyFPS GmbH, 197 accounts |
| Xilem | 3 | 0.5.0, 2026-12-03 | 4 | 1.100 | Linebender, four crate owners |
| Freya | 3 | 0.5.4, 2026-11-22 | 15 | none declared | one crate owner |
| Makepad widgets | 2 (0.9.0, 1.0.0) | 1.0.0, 2025-05-13 | 573 | none declared | one crate owner account |
| gpui | 1 | 0.2.2, 2025-10-22 | 411 | none declared | Zed Industries staff |

Freya's 0.6.0-alpha.4 of 2026-12-06 is newer than its stable release; Makepad's 0.9.0 and 1.0.0 came a day apart
(crates.io; observed).
Maintainer shares come from GitHub's contributor statistics for [egui][gh-egui-stats], [iced][gh-iced-stats],
and [Slint][gh-slint-stats] and crates.io's owner lists (counted).

egui's breaking releases came about every 89 days, from 41 to 168 days apart,
and its README warns "If you want something that doesn't break when you upgrade it, egui isn't for you (yet)."
([egui README][egui-readme], line 156).
Its maintainer made 53% of 1,233 default-branch commits in the window,
and a Rerun account published 15 of its 20 releases
([contributor statistics][gh-egui-stats]; crates.io; counted).
egui's wgpu binding moved to every wgpu major up to 30, mostly inside a breaking egui release,
7 to 98 days after the wgpu release; wgpu 31 of 2026-12-04 is not yet adopted
([egui-wgpu CHANGELOG][egui-wgpu-log]; calculated from crates.io dates).
An application that also draws with wgpu cannot move to a new wgpu major before egui does, or must fork the binding,
which is jgenesis's stated reason (inference; [`R1-62`][r62-video]).

Slint shipped no breaking release; its README says "Slint follows a stable 1.x API.
We evolve carefully without breaking your code." ([Slint README][slint-readme]).
The guarantee works by keeping fast-moving crates out of the stable surface:
its wgpu and winit interfaces sit behind features named for the third party's major version,
outside the guarantee and replaceable in a minor release; its main branch already offers wgpu 31
([Slint manifest][slint-cargo], lines 276 to 311; observed),
while the released 1.19.1 offers wgpu 29 and 30 ([crates.io feature table][crates-slint]; observed).
Its minimum Rust rose from 1.77 to 1.95 over the window
(crates.io; observed).
iced's development branch takes winit and cosmic-text from forks pinned by revision
([iced manifest][iced-cargo]; observed),
its README calls it "experimental software"
([iced README][iced-readme], line 44), and its release sits four wgpu majors behind (calculated).
Xilem says a raised minimum Rust "will not be treated as a breaking change and
as such can even happen with small patch releases." ([Xilem README][xilem-readme], lines 139 to 143).

Underneath, wgpu shipped eight majors in two years, about one every 98 days;
winit 0.31 has been in beta since 2025-11-16; AccessKit made eight breaking releases
(crates.io; counted and calculated).
Every winit-based toolkit therefore has one more breaking move ahead (inference).

### Debugger needs: docking, large tables, and the game view

The table tests each candidate against the debugger's needs; "not stated" means the sources read do not claim it.

| Toolkit | Docking | Large tables | Game view on wgpu | AccessKit, desktops | Bidi text |
|---|---|---|---|---|---|
| egui 0.38.0 | egui_dock, egui_tiles | visible rows only | callback or texture | eframe default | open pull request |
| iced 0.14.0 | pane grid, no tabs | table, virtualisation not stated | shader widget | no | cosmic-text |
| Slint 1.19.1 | none | lazy list rows | unstable versioned feature | yes | mixed direction |
| Makepad main | dock widget, also in 1.0.0 | portal list, table | own back ends, no wgpu | own tree | not checked |
| Xilem 0.5.0 | split only | virtual scroll | Vello on wgpu | yes | Parley |
| gpui main | GPUI Kit's dock | GPUI Kit's tables | Direct3D 11 on Windows | on main | open issue |
| Freya 0.6 alpha | examples on main | virtual table on main | Skia | yes, by R3-10 | not checked |

The rows for Makepad, Xilem, gpui, and Freya rest on file names in pinned listings, not on reading the files:
Makepad's [tree][makepad-tree] has dock, splitter, portal-list, and table widgets, accessibility files,
and back-end folders for Direct3D 11, Metal, Vulkan, and GL, with no path naming wgpu;
[Masonry's widgets][masonry-widgets] include a split and a virtual scroll but no dock or table,
and [Masonry's README][masonry-readme]
(lines 55 to 59)
names Vello on wgpu; [Freya's examples][freya-ex] include docking, a virtual table, and accessibility,
and its [README][freya-readme] (line 777) credits rust-skia;
Zed's [crates][zed-crates] include gpui crates for Direct3D 11, wgpu, iOS, and the web,
and right-to-left text is open as [Zed #31102][zed-rtl] (observed).

**Docking.** egui's core has panels and floating windows but no docking
([egui README][egui-readme], lines 119 to 134; observed).
Two crates add it: egui_dock 0.23.0 (MIT) with tabs that move, close, and tear out into new windows,
and egui_tiles 0.19.0 (MIT OR Apache-2.0, by Rerun) with horizontal, vertical, and grid layouts;
each README says egui_tiles can split a node into more than two children and egui_dock has per-tab close buttons
([egui_dock][egui-dock], README blob `ae054475`; [egui_crates][egui-crates]; [crates.io][crates]).
Both published a release one day after egui 0.38.0, so they track egui
(crates.io dates; inference).
iced's pane grid splits and resizes regions ([iced pane grid][docsrs-iced]); Slint's widget list has no splitter or dock
([Slint widgets][slint-widgets]; observed);
GPUI Kit claims a serialisable dock ([GPUI Kit][gpui-kit], a vendor claim, not tested);
Makepad has a dock widget in its released 1.0.0 and on main
([docs.rs makepad-widgets][docsrs-makepad]; [Makepad tree][makepad-tree]; observed).

**Large tables.** egui lays out every visible widget each frame, expects one to two milliseconds a frame,
and warns that a large interface inside a scroll area can be slow unless only the visible part is laid out
([egui README][egui-readme], lines 231 to 236; observed).
egui_extras' table renders only visible rows in its row-count modes
([egui_extras table][docsrs-extras]),
and egui_table 0.12.0 claims millions of rows with sticky headers
([egui_table README][crates-table]; a claim, not tested).
A memory view that changes every emulated frame
therefore keeps egui repainting, at the cost of its visible rows (inference).
Slint's list views create rows lazily ([Slint CHANGELOG][slint-log], lines 77 and 257 to 261; observed).

**The game view.** egui-wgpu draws egui's meshes into a render pass the caller owns,
with callbacks that let other wgpu drawing share the pass, or shows an application's wgpu texture as an image
([egui-wgpu renderer][egui-wgpu-r], lines 44 to 83 and 552; [docs.rs egui-wgpu][docsrs-egui-wgpu]; observed),
so the game frame stays on the GPU with no copy (inference).
TetaNES does the reverse arrangement: one pass draws egui's meshes with the game texture among them,
through a painter of its own ([TetaNES painter][tetanes-painter], lines 176 to 223; observed).
Slint's wgpu module needs the application to share Slint's device and queue,
and "may be removed or changed in future minor releases, as new major WGPU releases become available"
([docs.rs Slint wgpu][docsrs-slint-wgpu]).
iced has a shader widget for wgpu since 0.12.0 ([iced CHANGELOG][iced-log], line 632).
Makepad draws through its own Direct3D 11, Metal, Vulkan, and GL back ends
([Makepad tree][makepad-tree]),
and gpui on Windows defaults to Direct3D 11 and takes wgpu only on Linux
([gpui Windows manifest][gpui-win], lines 15 to 30; [gpui Linux manifest][gpui-linux], lines 14 to 38),
so either would need texture sharing across graphics APIs on Windows (observed; inference).

Precedent: MartyPC uses egui 0.34.2 with egui_extras and rfd and takes eframe from the author's fork by branch;
TetaNES uses egui with its own winit and wgpu and wires AccessKit itself; neither names a docking crate
([MartyPC manifest][martypc-cargo]; [TetaNES manifest][tetanes-cargo]; observed).

### Desktop chrome: dialogs, menus, scaling, and themes

rfd 0.18.0 (MIT) gives native open and save dialogs on Windows, macOS, Linux, and the BSDs;
on Linux it uses the XDG desktop portal by default, needs a GTK, GNOME, or KDE portal at run time,
and notes that "The wlroots portal backend does not implement the D-Bus API that RFD requires",
with Zenity as the fallback ([docs.rs rfd][docsrs-rfd]; [rfd][rfd]).
MartyPC and TetaNES use it beside egui,
so the dialog does not depend on the toolkit (inference). egui draws its menus inside the window
(inference from no hit for "native menu" or "menu bar" in its [changelog][egui-log]);
Slint shows shortcuts in the macOS menu bar through muda, a crate Blitz uses too
([Slint CHANGELOG][slint-log], line 904; [Blitz][blitz]; muda's README was not read).
egui re-rasterises fonts on a scale change and chooses a viewport's monitor;
Slint fixed window sizing with fractional scale factors on Wayland in 1.18
([egui CHANGELOG][egui-log], lines 404 and 1572; [Slint CHANGELOG][slint-log], lines 478 and 479).
egui follows the system's light or dark theme and lists a native look as a non-goal
([egui CHANGELOG][egui-log], lines 1173 and 1203; [egui README][egui-readme], lines 108 to 111).

### Accessibility and text in drawn toolkits

eframe 0.38.0 enables AccessKit by default; egui-winit 0.38.0 leaves it as a feature, off by default,
which pulls in accesskit_winit 0.34 with the Unix adapter beside the Windows and macOS ones
([crates.io][crates] feature tables; observed),
so a default eframe build, or egui-winit with that feature, exposes a tree on all three desktops (inference),
though egui's README still names only Windows and macOS
([egui README][egui-readme], line 276).
egui has depended on AccessKit always since 0.34.0, uses AccessKit roles as its widget types since 0.37.0,
and since 0.35.0 has an inspection protocol that reads the tree of a running app
([egui CHANGELOG][egui-log], lines 158, 336 to 347, and 547).
Slint's accessibility is a default feature
([Slint manifest][slint-cargo], lines 28 and 81 to 85; observed),
and 1.18 and 1.19 fixed text, focus, and list values for assistive technology
([Slint CHANGELOG][slint-log], lines 75 to 78 and 448). iced 0.14.0 depends on no AccessKit crate (crates.io; observed).
On Zed's main branch gpui now reports elements to AccessKit
([gpui accessibility doc][gpui-a11y]; observed), after the 0.2.2 release that R3-10 read.

For the phones, AccessKit now ships an iOS adapter that exposes the tree through UIKit's UIAccessibility protocol,
and an Android adapter that "injects accessibility into an arbitrary Android view without requiring the view class to be
modified" ([AccessKit Android][ak-android]; [AccessKit iOS][ak-ios]; commit `6d0a5fef`). accesskit_winit 0.34.3 of
2026-12-06 takes the iOS adapter always on iOS and the Android one as an option, and its Android path "currently only
works with GameActivity" ([accesskit_winit manifest][ak-winit-cargo], lines 37 to 41;
[accesskit_winit README][ak-winit-readme]). egui's winit glue does not switch the Android adapter on
([egui-winit manifest][egui-winit-cargo], lines 29 to 39; observed), so R3-10's finding that no toolkit enables it by
default stands.
A drawn overlay inside a SwiftUI or Compose shell can attach its tree to the game's own view without winit
(inference from the two adapter READMEs; not tested).

**Text.** egui shapes with harfrust since 0.35.0 and renders non-Latin scripts
and colour emoji through a system font provider since 0.37.0
([egui CHANGELOG][egui-log], lines 100 to 110 and 413),
but its paint crate depends on no bidirectional-text crate ([epaint manifest][epaint-cargo], lines 88 to 100; observed).
Bidirectional layout is an open pull request, [egui #8836][egui-bidi], opened 2026-11-04 and updated 2026-11-13,
which promises mirrored layout, a bidi-aware caret and input method,
and direction data for AccessKit. cosmic-text states bidirectional layout and editing, and says "Linux, macOS,
and Windows are supported with the full feature set.
Other platforms may need to implement font fallback capabilities." ([cosmic-text README][cosmic]).
Parley 0.14.0 does bidi through ICU4X, and its fontique finds system fonts through DirectWrite, Core Text, fontconfig,
and a parser on Android ([Parley README][parley]; [fontique manifest][fontique-cargo]; observed).
Slint fixed elision "with right-to-left and mixed-direction text" in 1.19.0 ([Slint CHANGELOG][slint-log], line 74).

### The overlay and fullscreen mode

**What the makers ask.**
Android TV's guide says "The D-pad transfers focus from one object to the nearest object in the direction of the button
pressed", and asks that every control be reachable, with a clear focus indicator and an item in focus at start
([TV navigation][and-tvnav], updated 2026-11-30).
Apple asks apps to rely on system focus effects and make custom ones "only if it's absolutely necessary"
([HIG focus][hig-focus], change log 2023-10-24).
Microsoft notes that up-down-left-right navigation can leave elements unreachable without overrides,
and that B means back ([gamepad interactions][ms-gamepad], ms.date 2020-09-24).
A platform's directional focus serves its own views; a drawn layer gets none of it (inference).

**egui as the overlay.** egui moves focus with arrow keys since 0.23.0,
records the direction that gave a widget focus in 0.38.0, and has no entry for "gamepad" or "joystick"
([egui CHANGELOG][egui-log], lines 53 and 1673; searched).
It folds touches into one pointer plus a gesture for two or more fingers
([egui touch state][egui-touch], lines 10 to 66; observed),
so simultaneous presses on a d-pad and a face button need Rustalgia's own hit testing from raw touches,
as [`R2-13`][r213-touch]'s layout format assumes (inference). egui works wherever textured triangles can be drawn,
so a phone shell can feed it input without eframe or winit
([egui README][egui-readme], lines 26 and 161 to 171; inference).
Its renderer prefers a gamma-space output, so an sRGB swap chain needs a colour check
([renderer][egui-wgpu-r], lines 272 to 277; inference, not tested).

**Dear ImGui.**
Its FAQ says gamepad navigation is "fairly functional" and that "The initial focus was to support game controllers",
but also "Dear ImGui is NOT designed to create a user interface for games,
although with ingenious use of the low-level API you can do it." ([Dear ImGui FAQ][imgui-faq], v1.93.1 and later).
Its FAQ, font guide, and to-do list have no hit for bidi, shaping, accessibility, or screen readers
(searched those three files: [FAQ][imgui-faq], [fonts][imgui-fonts], [to-do][imgui-todo]).
In Rust, imgui-rs 0.12.0 of 2024-05-05 wraps Dear ImGui 1.89.2 and has no wgpu renderer of its own;
the community imgui-wgpu 0.28.0 renderer needs wgpu 29
([imgui-rs README][imgui-rs], lines 6, 55, and 96; [imgui-wgpu on crates.io][crates-imgui-wgpu]);
dear-imgui-rs 0.23.0 binds a work-in-progress Dear ImGui 1.93.1
(docking branch)
through cimgui, with wgpu 30 by default ([dear-imgui-rs][dear-imgui-rs]); both compile C++ into the Rust build,
the cost [`R4-04`][r404-libs] records.

**What a fullscreen mode is made of.**
PCSX2's Big Picture, which [`R3-10`][r310-menus] records beside DuckStation's ([`R1-40`][r40-parts]),
is a layer of PCSX2's own over Dear ImGui: a widget kit on a fixed 1280 by 720 virtual canvas with three font sizes,
queued focus resets, a sidebar with default focus, menu buttons with summaries, its own file, choice, text, message,
and progress dialogs, toasts, and per-dialog button-help footers
([ImGuiFullscreen.h][pcsx2-fs], lines 29 to 358; observed).
Its manager hands controller input to Dear ImGui's navigation, can swap two face buttons, draws software cursors,
and tells the host when a text field gains focus, so the host can open an on-screen keyboard
([ImGuiManager.h][pcsx2-mgr], lines 107 to 138; observed).
Neither header mentions touch (searched).
The folder's five C++ source files, which also hold the on-screen overlays and the ImGui manager, total 745,192 bytes,
and 801,113 with the six headers ([PCSX2 ImGui folder][pcsx2-imgui]; counted), and it bundles PromptFont,
a controller-glyph font under the SIL OFL 1.1 ([PCSX2 fonts][pcsx2-fonts]; observed).
So a fullscreen mode is mostly an own widget kit, focus policy, and glyph set; the library under it decides text,
accessibility, and build cost (inference).

**An own renderer.** glyphon 0.12.0 draws cosmic-text's layout from a glyph atlas, and "To avoid extra render passes,
rendering uses existing render passes" ([glyphon][glyphon]).
Building on it or on Parley means writing widgets, a focus graph, an AccessKit tree, input-method handling, scaling,
and animation, more than PCSX2 added over Dear ImGui, which supplies navigation and text input (inference).

### Native phone screens over a Rust model

**How the platforms observe state.**
Apple's Observation framework, from iOS 17, tracks only the properties a view reads,
and "SwiftUI updates a view only when an observable property changes and the view's body reads the property directly."
([Observation][apple-obs]; [migration article][apple-migrate]);
below iOS 17 the older protocol redraws on any published change.
SwiftUI's form styles data-entry controls per platform, from iOS 13 ([Form][apple-form]; observed).
Compose recomposes only on its own state:
plain mutable objects "are not observable by Compose and don't trigger a recomposition", and other observables,
flows among them, are converted first ([Compose state][and-state], updated 2026-12-04).
Android's settings guide covers only the views-based AndroidX Preference library, with no Compose path
([settings guide][and-settings], updated 2026-10-23; counted no "compose" in the article body).

**Crossing the boundary.**
UniFFI 0.33.0 prefers foreign traits to its soft-deprecated callback interfaces,
warns that they can create leaking cycles, and offers no built-in cancellation of futures
([foreign traits][uniffi-ft], lines 140 to 143; [callback interfaces][uniffi-cb], lines 7 and 8; [futures][uniffi-fut],
lines 106 to 112); [`R4-02`][r402-uniffi] records the rest. matrix-rust-sdk exposes each observable value as a call
that takes a listener and returns a handle whose cancel or drop stops the stream,
and sends lists as batches of positional changes with a reset
([room list][matrix-rl]; [task handle][matrix-th]; observed, described at the level of parts).
Element X iOS puts each batch into one ordered Swift stream, does the costly work off the main actor, publishes on it,
and pads with placeholders when details are missing so indices stay aligned
([RoomSummaryProvider.swift][elx-rsp]; observed).
Crux instead hands the shell a whole view model on each change, generated types catch drift at build time,
it now generates bindings with BoltFFI, and it calls itself "production-ready,
but occasional breaking changes to the API can be expected"
([Crux][crux], README blob `58d003da`; [BoltFFI][boltffi];
its [repository record][boltffi-repo] gives 2025-12-23 as its creation date).
PhotoRoom's engineers report that a whole view model per edit did not scale
and moved to diffs of before-and-after snapshots, at the cost of building the view model twice
([PhotoRoom][photoroom], 2026-01-15; the company's account).

**Precedents.**
Proton rebuilt its mail apps in Compose and SwiftUI over a Rust core that holds navigation logic too,
says "almost 80% of the codebase is now shared", and names bugs that hit both platforms at once as a cost
([Proton][proton], 2026-02-02; the company's account).
1Password's Core drives view models: "We changed the grouping in the Core and our frontends updated automatically."
([1Password][onepw], 2021-08-12).
Mozilla's and Signal's Rust components carry data and services, not view models
([application-services][appsvc]; [libsignal][libsignal]; observed; inference).
Dolphin's Android app repeats each setting by hand in Kotlin,
about 200 booleans each naming its configuration file in the core, section, key, and default,
reads them through one native object by layer, and keeps a separate list of settings not editable while running
([BooleanSetting.kt][dol-bool]; [Settings.kt][dol-settings], lines 101 to 107; [NativeConfig.kt][dol-native];
counted and observed).
Lemuroid guesses a switch or a list from a libretro option's value strings
([core options][lem-opts], lines 65 to 120; observed),
and takes the labels of the options it exposes from its own string resources
([option labels][lem-labels], lines 15 to 33; observed).

### Legal risks

These are recorded as risks; nothing here is legal advice.

- **Slint's licensing is one company's.**
  Contributors license their work to the project under MIT-0,
  so SixtyFPS can offer the whole code under its own licences and could change future outbound terms;
  its pledge to stay open source sits in a contributing guide, not a licence
  ([Slint CONTRIBUTING][slint-contrib], lines 30 to 57; observed; inference).
  Released versions stay under GPL-3.0-only (from memory), so the exit is the cost of any toolkit change (inference).
  The GPL-3.0-only consequence itself is R3-10's ([`R3-10`, "Legal risks"][r310-legal]).
- **Notices.** egui, egui_tiles, AccessKit
  (with Chromium-derived BSD parts),
  cosmic-text, Parley, glyphon, and Dear ImGui are MIT, Apache-2.0, or both, so they combine into a GPL-3.0 work,
  but each binary, phones included, carries their notices
  ([crates.io][crates] licence fields; [register][reg]; inference);
  a fork of egui's wgpu binding keeps its MIT and Apache-2.0 notices, as jgenesis's does ([`R1-62`][r62-video]).
- **Glyphs.**
  Console face-button symbols are recognisable maker marks;
  drawing them to label the player's own connected controller is a nominative use,
  while using them as decoration is the exposure R3-10 names
  (inference; no source on glyph fonts' trade-mark status was read).
  A bundled OFL font with a Reserved Font Name needs renaming when subset ([`R3-11`][r311-fonts]; inference).
- **Reading.**
  PCSX2's GPL-3.0 headers were read at the level of parts; nothing is copied ([ADR 0006][adr6]).

### Corrections to approved notes

- [`R3-10`, "Rust toolkits"][r310-tk]: Xilem's main branch has six Android examples and Masonry's README names an
  Android view adapter ([Masonry README][masonry-readme], line 63; observed);
  Zed's main branch has gpui crates for iOS and the web ([Zed crates][zed-crates]; observed) and AccessKit integration
  ([gpui accessibility doc][gpui-a11y]);
  Makepad's main branch has its own accessibility tree with adapter files for Windows, Linux, AppKit, UIKit,
  and Android, unreleased ([Makepad tree][makepad-tree]; observed as paths);
  Makepad's README now says a fast `work` branch is squashed onto `main` about weekly
  ([Makepad README][makepad-readme], lines 182 to 186).
- [`R3-10`, "Accessibility"][r310-a11y]: eframe 0.38.0's defaults include AccessKit's Unix adapter,
  and accesskit_winit 0.34.3 now carries the iOS adapter and an optional Android one.
- R3-10's count of five breaking egui releases holds for 2026; the two-year count is nine.

## Options and trade-offs

Every option keeps the interface model in Rust and toolkit-free, as [`R3-10`][r310-rec] recommends;
they differ in what draws each surface.

### 1. egui for the desktop shell, debugger, and overlay

- **What:** egui with egui-winit, its AccessKit feature on, and egui-wgpu on Rustalgia's own window and wgpu device;
  egui_tiles for docking, visible-row tables for memory views, rfd for dialogs;
  the same egui draws the overlay and fullscreen mode into the renderer's pass on every host,
  with Rustalgia's own focus graph, touch hit testing, and widget kit.
- **Costs:** nine breaking releases in two years, with wgpu held to egui's major
  ([churn](#churn-maintainers-and-the-layers-underneath)); no released bidi text and no gamepad layer
  ([text](#accessibility-and-text-in-drawn-toolkits)); a tool look that a television menu must restyle; per-frame layout
  of visible content.
- **Gains:** docking, large tables, and a copy-free game view today; AccessKit roles as its own widget types,
  and AccessKit in egui-winit one feature switch that brings the Unix adapter beside the Windows and macOS ones
  (on by default only in eframe; inference for all three desktops);
  one library, one text stack, and one tree across surfaces; MIT OR Apache-2.0.
- **Used by:** TetaNES, MartyPC, and jgenesis ([`R1-67`][r67-cmp]).

### 2. Slint for the desktop shell, egui for the debugger and overlay

- **What:** Slint draws the windowed shell; egui draws debugger windows and the overlay.
- **Costs:** the GPL-3.0-only route and its store conflict
  ([`R3-10`, "Legal risks"][r310-legal]);
  no dock or splitter; a wgpu bridge outside Slint's guarantee; two toolkits, two text stacks,
  and two AccessKit trees on one desktop (inference).
- **Gains:** no breaking release in two years, a company behind it, AccessKit by default, native macOS menu shortcuts,
  lazy lists, and laid-out mixed-direction text ([Slint CHANGELOG][slint-log]).
- **Used by:** gopher64, which moved from egui to Slint ([`R1-67`][r67-gopher]).

### 3. iced or another retained toolkit for the shell

- **What:** iced, or Xilem, Makepad, gpui with GPUI Kit, or Freya, for the shell,
  with egui or another library for the overlay.
- **Costs:** iced has no AccessKit, no tabbed docking, one maintainer, and a release a year old,
  with its development branch on forks of winit and cosmic-text;
  Xilem has no dock or table and calls itself experimental;
  Makepad's last release is 573 days old and its accessibility tree unreleased, gpui's AccessKit work is unreleased,
  and both draw outside wgpu on Windows; Freya's dock and virtual table are on an alpha line
  ([churn](#churn-maintainers-and-the-layers-underneath);
  [debugger needs](#debugger-needs-docking-large-tables-and-the-game-view)).
- **Gains:** retained layout scales with change, not with visible content (inference);
  iced's shader widget and pane grid; Xilem's Parley text and AccessKit; GPUI Kit's claimed dock and tables.
- **Used by:** no studied emulator (searched the emulator studies for iced, Xilem, Makepad, gpui, and Freya).

### 4. A small renderer of Rustalgia's own for the overlay

- **What:** the overlay drawn by Rustalgia on glyphon or Parley,
  with its own widgets and an AccessKit tree built by hand; a desktop toolkit for the shell and debugger.
- **Costs:** every widget, the focus graph, input methods, scaling, animation, and the tree are Rustalgia's;
  cosmic-text supports full font fallback only on Linux, macOS, and Windows, and says other platforms may need their own
  ([cosmic-text README][cosmic], line 17);
  PCSX2's comparable folder holds 745,192 bytes in its five C++ source files, 801,113 with headers, even over a library
  (counted from the [listing][pcsx2-imgui]).
- **Gains:** bidi text from cosmic-text or Parley today; no toolkit's release cadence on the overlay;
  draws in existing passes ([glyphon][glyphon]).
- **Used by:** PPSSPP draws its interface with its own toolkit, in C++ ([`R3-10`, option 1][r310-opt1]).

### 5. Dear ImGui through Rust bindings for the overlay

- **What:** Dear ImGui through dear-imgui-rs and its wgpu renderer, with a fullscreen kit on top.
- **Costs:** no accessibility tree, shaping, or bidi stated; not designed for game interfaces by its FAQ;
  a C++ build on every target ([`R4-04`][r404-libs]); the older binding stalled at 1.89.2 and the newer one young.
- **Gains:** the only library read with gamepad navigation built in ([Dear ImGui FAQ][imgui-faq]).
- **Used by:** DuckStation and PCSX2 for Big Picture
  ([`R1-40`][r40-parts]; [PCSX2 ImGui folder][pcsx2-imgui]);
  dust through the author's own bindings, one of them a fork ([`R1-67`][r67-dust]).

### 6. A shared app framework under the phone screens

- **What:** Crux's event, effect, and view-model core under SwiftUI and Compose,
  against a model of Rustalgia's own exposed through UniFFI ([`R4-02`][r402-rec]; [`R4-03`][r403-rec]).
- **Costs:** pre-1.0 with breaking changes expected; a move to BoltFFI,
  a generator whose repository was created in December 2025
  ([BoltFFI repository record][boltffi-repo]);
  a whole view model per change, which PhotoRoom had to replace with diffs ([Crux][crux]; [PhotoRoom][photoroom]).
- **Gains:** generated shell types catch drift at build time; tests act as another shell ([Crux][crux]).
- **Used by:** Crux's README links a talk on Crux at Proton, though Proton's post names no binding tool
  ([Proton][proton]; [Crux][crux]; observed).

### Recommendation

The evidence favours option 1, with option 4 as the overlay's fallback and native screens on phones; the owner decides,
and the ADR on the frontend records it:

| Surface | Toolkit |
|---|---|
| Desktop shell, Windows, Linux, macOS | egui on egui-winit and egui-wgpu, Rustalgia's own device; rfd for dialogs |
| Debugger views | egui with egui_tiles and visible-row tables, reading [`R2-14`][r214-rec]'s snapshots |
| Overlay and fullscreen mode | egui in the renderer's pass; Rustalgia's focus graph, touch controls, and widget kit |
| Phone library and settings | SwiftUI and Compose over the Rust model on UniFFI, no Crux |

Why: egui alone meets the debugger's needs today and keeps ADR 0002 and ADR 0003 whole;
one library on every drawn surface means one text stack and one accessibility tree.
The parts egui lacks, gamepad focus and touch, go beyond what PCSX2 wrote:
PCSX2 wrote a widget kit and focus policy over Dear ImGui's own gamepad navigation,
so Rustalgia also writes the navigation (inference).
Slint's stability is real, but its licence route and missing dock cost more than egui's churn,
which the pinning rule contains (inference). egui_tiles is preferred to egui_dock because egui's sponsor keeps it,
it is dual-licensed like egui, and it splits a node into more than two children;
egui_dock's tear-out windows make it the alternative (inference).
On phones the model follows matrix-rust-sdk's shape: each setting declared once with key, type, default, group,
editable-while-running flag, and per-game layer, labels as Fluent identifiers, lists as ordered batches with a reset.
Swift receives the batches through a listener with a cancel handle into one ordered stream;
Kotlin pulls them with a blocking call on a background thread into a flow, as [`R4-03`][r403-rec] recommends for events
(inference from [phone screens](#native-phone-screens-over-a-rust-model)).

**Pinning and forks.** egui, its companion crates, wgpu, winit,
and AccessKit are pinned to exact versions and moved together in one change per egui breaking release,
about every 89 days.
The renderer stays on egui's wgpu major.
The one fork allowed is egui's wgpu binding, when a new wgpu is needed first, kept in the tree with its notices,
as jgenesis does ([`R1-62`][r62-video]), pinned by revision, and dropped at the next egui release.
No branch pins, as MartyPC has, and no unpinned git crates, as dust has
([`R1-67`, MartyPC][r67-marty]; [dust][r67-dust]).
egui stays in frontend crates and debugger panels read snapshots, so a toolkit change touches one layer
([`R1-91`][r91-regrets]; inference).

**Accessibility checks** for each drawn surface: an AccessKit tree on Windows, macOS, and Linux builds,
read in CI through egui's inspection protocol
(inference that it can run there);
the iOS and Android adapters attached to the shell's game view and tried under VoiceOver and TalkBack;
every control reachable by D-pad from an initial focus, with a visible focus indicator;
the host's text scale to 200 percent, contrast, and reduced motion read ([`R3-11`][r311-rec]);
and a right-to-left pseudolocale.
If egui's bidi work ([egui #8836][egui-bidi]) has not shipped when the first right-to-left translation arrives,
the overlay moves to option 4 on Parley (inference).

## Implications for Rustalgia

- **The ADR on the frontend** records the toolkit per surface, the pinning and fork rule,
  and the accessibility checks ([Recommendation](#recommendation)).
  It also sets an upgrade task about every 89 days
  and any in-tree fork with its notices ([churn](#churn-maintainers-and-the-layers-underneath)).
- **[`R4-12`][r412-rec]'s layout fits it:** egui, wgpu, winit,
  and AccessKit sit in the workspace's shared dependency table as R4-12 recommends for every third-party crate,
  used only by the frontend crates, with exact versions; [`R4-13`][n413] sets the minimum Rust at 1.95 or above.
- **The ADR on hosts**, which [`R4-02`][r402-rec] and [`R4-03`][r403-rec] feed, takes the phone model's shape:
  settings declared once, positional batches with a reset, a listener into one Swift stream,
  and batches pulled by Kotlin into a flow ([phone screens](#native-phone-screens-over-a-rust-model)).
- **[`R5-09`][ph5]** tests egui and Slint on a real iPhone and Android phone for VoiceOver,
  TalkBack through AccessKit's adapters, input methods, safe areas, and D-pad focus,
  which decides whether option 1 ever reaches the phone screens
  ([accessibility](#accessibility-and-text-in-drawn-toolkits)).
- **[`R6-02`][ph6]** takes measurable targets: the overlay and debugger within one to two milliseconds a frame,
  egui's own expectation ([egui README][egui-readme]); every control reachable by D-pad;
  a non-empty accessibility tree on every host; zero clipped strings in pseudolocales;
  and toolkit upgrades no more than one egui release behind.
- **The interface's design** keeps controller glyphs to the connected controller and no maker branding
  ([legal risks](#legal-risks)).

## Open questions

- egui's per-frame cost as overlay and debugger on a phone and a handheld, and its gamma output on an sRGB swap chain:
  a run in [`R5-01`][ph5] or [`R5-09`][ph5].
- Whether AccessKit's Android injection makes a drawn overlay over a game view usable with TalkBack: [`R5-09`][ph5].
- Whether egui ships bidirectional text, which no source read can answer:
  re-read its changelog in [`R5-09`][ph5] and before the first right-to-left translation.

## Sources

Every outside source was read on 2026-12-07; a commit in an address, a README blob, a crate version,
or a page's own date fixes its version; an unpinned repository address is its default branch on that day.
The approved notes were read at commit `a918262` of `main`.

- Notes of this repository: [`R1-40`][r40-parts], [`R1-42`][r42-parts], [`R1-62`][r62-video], [`R1-67`][r67-cmp],
  [`R1-91`][r91-front], [`R1-92`][r92-impl], [`R2-10`][r210-files], [`R2-13`][r213-touch], [`R2-14`][r214-rec],
  [`R3-10`][r310-rec], [`R3-11`][r311-rec], [`R4-02`][r402-rec], [`R4-03`][r403-rec], [`R4-04`][r404-libs],
  and [`R4-12`][r412-rec]; [ADR 0002][adr2], [ADR 0003][adr3], [ADR 0006][adr6], and the [register][reg].
- egui at `9ef54797`: [README][egui-readme], [CHANGELOG][egui-log], [egui-wgpu renderer][egui-wgpu-r],
  [touch state][egui-touch], [epaint manifest][epaint-cargo], and [egui-winit manifest][egui-winit-cargo];
  [egui-wgpu CHANGELOG][egui-wgpu-log] at `daf857d1`; [pull request #8836][egui-bidi];
  [egui_dock][egui-dock] and [egui_crates][egui-crates] READMEs; [egui_table 0.12.0 README][crates-table].
- Other toolkits: iced [README][iced-readme], [CHANGELOG][iced-log], and [manifest][iced-cargo] at `82c1e9ef`;
  Slint [README][slint-readme], [CHANGELOG][slint-log], [manifest][slint-cargo],
  and [CONTRIBUTING][slint-contrib] at `5be8ace9`, and its [1.19.1 widget list][slint-widgets];
  [Makepad README][makepad-readme] and [tree listing][makepad-tree] at `15cf31c3`; [Xilem README][xilem-readme],
  [Masonry README][masonry-readme], and [Masonry widgets][masonry-widgets] at `07621435`; Zed at `27836118`:
  [crates listing][zed-crates], [gpui accessibility doc][gpui-a11y], [gpui Windows manifest][gpui-win],
  and [gpui Linux manifest][gpui-linux]; [Zed #31102][zed-rtl];
  [Freya examples][freya-ex] and [README][freya-readme] at `062d9791`; [GPUI Kit][gpui-kit]; [Blitz][blitz].
- Text, accessibility, and dialogs: AccessKit [Android][ak-android], [iOS][ak-ios], [winit README][ak-winit-readme],
  and [winit manifest][ak-winit-cargo]; [cosmic-text][cosmic]; [Parley][parley] and [fontique][fontique-cargo];
  [glyphon][glyphon]; [rfd][rfd].
- Dear ImGui at `2a38b6df`: [FAQ][imgui-faq], [fonts guide][imgui-fonts], and [to-do list][imgui-todo];
  [imgui-rs][imgui-rs]; [dear-imgui-rs][dear-imgui-rs]; [imgui-wgpu 0.28.0][crates-imgui-wgpu].
- docs.rs: [egui_extras table][docsrs-extras], [egui-wgpu][docsrs-egui-wgpu], [iced pane grid][docsrs-iced],
  [Slint wgpu module][docsrs-slint-wgpu], [rfd][docsrs-rfd], [makepad-widgets 1.0.0][docsrs-makepad];
  [crates.io][crates] records, including [Slint 1.19.1's features][crates-slint];
  GitHub contributor statistics for [egui][gh-egui-stats], [iced][gh-iced-stats], and [Slint][gh-slint-stats].
- Emulators, open tier: PCSX2 [ImGuiFullscreen.h][pcsx2-fs], [ImGuiManager.h][pcsx2-mgr], [ImGui folder][pcsx2-imgui],
  and [fonts][pcsx2-fonts]; TetaNES [manifest][tetanes-cargo] and [painter][tetanes-painter];
  [MartyPC manifest][martypc-cargo]; Dolphin [BooleanSetting.kt][dol-bool], [Settings.kt][dol-settings],
  and [NativeConfig.kt][dol-native]; Lemuroid [core options][lem-opts] and [option labels][lem-labels].
- Bindings and precedents: UniFFI [foreign traits][uniffi-ft], [callback interfaces][uniffi-cb],
  and [futures][uniffi-fut]; matrix-rust-sdk [room list][matrix-rl] and [task handle][matrix-th];
  [Element X iOS][elx-rsp]; [Crux][crux]; [BoltFFI][boltffi] and its [repository record][boltffi-repo];
  [PhotoRoom][photoroom]; [Proton][proton]; [1Password][onepw]; [application-services][appsvc]; [libsignal][libsignal].
- Platform makers: Apple [Observation][apple-obs], [migration to the Observable macro][apple-migrate],
  [Form][apple-form], and [HIG focus][hig-focus]; Android [TV navigation][and-tvnav], [Compose state][and-state],
  and [settings][and-settings]; Microsoft [gamepad interactions][ms-gamepad].

[r403-rec]: R4-03-rust-with-kotlin.md#recommendation
[r412-rec]: R4-12-workspace-and-releases.md#recommendation
[r311-impl]: ../hosts/R3-11-accessibility-localisation-privacy.md#implications-for-rustalgia
[gh-egui-stats]: https://api.github.com/repos/emilk/egui/stats/contributors
[gh-iced-stats]: https://api.github.com/repos/iced-rs/iced/stats/contributors
[gh-slint-stats]: https://api.github.com/repos/slint-ui/slint/stats/contributors
[crates-slint]: https://crates.io/crates/slint/1.19.1/features
[crates-table]: https://crates.io/crates/egui_table/0.12.0
[crates-imgui-wgpu]: https://crates.io/crates/imgui-wgpu/0.28.0
[docsrs-makepad]: https://docs.rs/makepad-widgets/1.0.0/makepad_widgets/dock/index.html
[masonry-widgets]: https://github.com/linebender/xilem/tree/07621435189ae95f8cb0513066d745ef700b1774/masonry/src/widgets
[freya-ex]: https://github.com/freya-rs/freya/tree/062d979192a267a8693052f345eebc72e2748749/examples
[zed-crates]: https://github.com/zed-industries/zed/tree/278361180c07efbbe137a99321888c3c5a014aa4/crates
[gpui-win]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_windows/Cargo.toml
[gpui-linux]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui_linux/Cargo.toml
[zed-rtl]: https://github.com/zed-industries/zed/issues/31102
[imgui-fonts]: https://github.com/ocornut/imgui/blob/2a38b6df8cd6e170c652fc163d823a9e7e940eaa/docs/FONTS.md
[imgui-todo]: https://github.com/ocornut/imgui/blob/2a38b6df8cd6e170c652fc163d823a9e7e940eaa/docs/TODO.txt
[dol-settings]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/features/settings/model/Settings.kt#L101-L107
[lem-labels]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app/src/main/java/com/swordfish/lemuroid/app/shared/coreoptions/LemuroidCoreOption.kt#L15-L33
[boltffi-repo]: https://api.github.com/repos/boltffi/boltffi
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r40-parts]: ../../emulators/sony/R1-40-duckstation.md#parts-and-frontends
[r42-parts]: ../../emulators/sony/R1-42-pcsx2.md#parts-and-the-boundary
[r62-video]: ../../emulators/multi-system/R1-62-jgenesis.md#video
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[r67-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#gopher64
[r67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[r91-front]: ../synthesis/R1-91-development-patterns.md#frontends-and-platforms-host-free-cores-aged-well-tied-frontends-badly
[r91-regrets]: ../synthesis/R1-91-development-patterns.md#regrets-and-their-lessons
[r92-impl]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[r210-files]: ../techniques/R2-10-core-and-frontend.md#files-firmware-and-settings
[r213-touch]: ../techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins
[r214-rec]: ../techniques/R2-14-debugging-and-tools.md#recommendation
[r310-rec]: ../hosts/R3-10-user-interface.md#recommendation
[r310-impl]: ../hosts/R3-10-user-interface.md#implications-for-rustalgia
[r310-tk]: ../hosts/R3-10-user-interface.md#rust-toolkits-hosts-upkeep-and-licences
[r310-a11y]: ../hosts/R3-10-user-interface.md#accessibility-text-and-controller-navigation-in-drawn-interfaces
[r310-legal]: ../hosts/R3-10-user-interface.md#legal-risks
[r310-opt1]: ../hosts/R3-10-user-interface.md#1-one-rust-toolkit-on-every-host
[r310-menus]: ../hosts/R3-10-user-interface.md#menus-and-notices-over-the-game
[r311-rec]: ../hosts/R3-11-accessibility-localisation-privacy.md#recommendation
[r311-fonts]: ../hosts/R3-11-accessibility-localisation-privacy.md#plurals-right-to-left-text-and-fonts
[r402-rec]: R4-02-rust-with-swift.md#recommendation
[r402-uniffi]: R4-02-rust-with-swift.md#uniffis-swift-output
[r404-libs]: R4-04-rust-with-c-and-cpp.md#the-candidate-libraries
[egui-readme]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/README.md
[egui-log]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/CHANGELOG.md
[egui-wgpu-r]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/crates/egui-wgpu/src/renderer.rs
[egui-touch]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/crates/egui/src/input_state/touch_state.rs#L10-L66
[epaint-cargo]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/crates/epaint/Cargo.toml#L88-L100
[egui-winit-cargo]: https://github.com/emilk/egui/blob/9ef547976b77601154a42f8f6da21349c274b461/crates/egui-winit/Cargo.toml#L29-L39
[egui-wgpu-log]: https://github.com/emilk/egui/blob/daf857d151953189a1c52cbd805d76ebce7da761/crates/egui-wgpu/CHANGELOG.md
[egui-bidi]: https://github.com/emilk/egui/pull/8836
[egui-dock]: https://github.com/anhosh/egui_dock
[egui-crates]: https://github.com/rerun-io/egui_crates
[iced-readme]: https://github.com/iced-rs/iced/blob/82c1e9ef77dd14182945b6872ab9d92cc447e901/README.md
[iced-log]: https://github.com/iced-rs/iced/blob/82c1e9ef77dd14182945b6872ab9d92cc447e901/CHANGELOG.md
[iced-cargo]: https://github.com/iced-rs/iced/blob/82c1e9ef77dd14182945b6872ab9d92cc447e901/Cargo.toml
[slint-readme]: https://github.com/slint-ui/slint/blob/5be8ace9d017fca5527bf98d444715538b254fc6/README.md
[slint-log]: https://github.com/slint-ui/slint/blob/5be8ace9d017fca5527bf98d444715538b254fc6/CHANGELOG.md
[slint-cargo]: https://github.com/slint-ui/slint/blob/5be8ace9d017fca5527bf98d444715538b254fc6/api/rs/slint/Cargo.toml
[slint-contrib]: https://github.com/slint-ui/slint/blob/5be8ace9d017fca5527bf98d444715538b254fc6/CONTRIBUTING.md
[slint-widgets]: https://docs.slint.dev/1.19.1/docs/slint/reference/std-widgets/overview/
[makepad-readme]: https://github.com/makepad/makepad/blob/15cf31c3a0f67f762acf7c382b8322554b6415d3/README.md
[makepad-tree]: https://github.com/makepad/makepad/tree/15cf31c3a0f67f762acf7c382b8322554b6415d3
[xilem-readme]: https://github.com/linebender/xilem/blob/07621435189ae95f8cb0513066d745ef700b1774/README.md
[masonry-readme]: https://github.com/linebender/xilem/blob/07621435189ae95f8cb0513066d745ef700b1774/masonry/README.md
[gpui-a11y]: https://github.com/zed-industries/zed/blob/278361180c07efbbe137a99321888c3c5a014aa4/crates/gpui/src/_accessibility.rs
[gpui-kit]: https://github.com/longbridge/gpui-kit
[blitz]: https://github.com/DioxusLabs/blitz
[ak-android]: https://github.com/AccessKit/accesskit/blob/6d0a5fef47a2b4a4395b8689eb6db9d35874f7f8/adapters/android/README.md
[ak-ios]: https://github.com/AccessKit/accesskit/blob/6d0a5fef47a2b4a4395b8689eb6db9d35874f7f8/adapters/ios/README.md
[ak-winit-readme]: https://github.com/AccessKit/accesskit/blob/6d0a5fef47a2b4a4395b8689eb6db9d35874f7f8/adapters/winit/README.md
[ak-winit-cargo]: https://github.com/AccessKit/accesskit/blob/6d0a5fef47a2b4a4395b8689eb6db9d35874f7f8/adapters/winit/Cargo.toml#L37-L41
[cosmic]: https://github.com/pop-os/cosmic-text/blob/b07cb90a872cb9fec7fea1c72d734f81907fe3ad/README.md
[parley]: https://github.com/linebender/parley/blob/25f092510ed54846bdb301f27e9431fcca1ff255/README.md
[fontique-cargo]: https://github.com/linebender/parley/blob/25f092510ed54846bdb301f27e9431fcca1ff255/fontique/Cargo.toml
[glyphon]: https://github.com/grovesNL/glyphon
[rfd]: https://github.com/PolyMeilex/rfd
[imgui-faq]: https://github.com/ocornut/imgui/blob/2a38b6df8cd6e170c652fc163d823a9e7e940eaa/docs/FAQ.md
[imgui-rs]: https://github.com/imgui-rs/imgui-rs/blob/e06b05c0f97062af4ea7856ecc5a7216feb3ace2/README.md
[dear-imgui-rs]: https://github.com/Latias94/dear-imgui-rs
[docsrs-extras]: https://docs.rs/egui_extras/0.38.0/egui_extras/
[docsrs-egui-wgpu]: https://docs.rs/egui-wgpu/0.38.0/egui_wgpu/
[docsrs-iced]: https://docs.rs/iced/0.14.0/iced/widget/pane_grid/index.html
[docsrs-slint-wgpu]: https://docs.rs/slint/1.19.1/slint/wgpu_30/index.html
[docsrs-rfd]: https://docs.rs/rfd/0.18.0/rfd/
[crates]: https://crates.io/
[pcsx2-fs]: https://github.com/PCSX2/pcsx2/blob/8f1e37b59d2b0fa8195ac5b9b28dab0ddd550c70/pcsx2/ImGui/ImGuiFullscreen.h
[pcsx2-mgr]: https://github.com/PCSX2/pcsx2/blob/8f1e37b59d2b0fa8195ac5b9b28dab0ddd550c70/pcsx2/ImGui/ImGuiManager.h
[pcsx2-imgui]: https://github.com/PCSX2/pcsx2/tree/8f1e37b59d2b0fa8195ac5b9b28dab0ddd550c70/pcsx2/ImGui
[pcsx2-fonts]: https://github.com/PCSX2/pcsx2/tree/8f1e37b59d2b0fa8195ac5b9b28dab0ddd550c70/bin/resources/fonts
[tetanes-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/Cargo.toml#L42-L90
[tetanes-painter]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/renderer/painter.rs#L176-L223
[martypc-cargo]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/Cargo.toml
[dol-bool]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/features/settings/model/BooleanSetting.kt
[dol-native]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/features/settings/model/NativeConfig.kt#L5-L98
[lem-opts]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app/src/main/java/com/swordfish/lemuroid/app/shared/coreoptions/CoreOptionsPreferenceHelper.kt
[uniffi-ft]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/foreign_traits.md
[uniffi-cb]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/types/callback_interfaces.md
[uniffi-fut]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/futures.md
[matrix-rl]: https://github.com/matrix-org/matrix-rust-sdk/blob/7e068899084279dd9eb2b5e7774b0d3a35ab0e1a/bindings/matrix-sdk-ffi/src/room_list.rs
[matrix-th]: https://github.com/matrix-org/matrix-rust-sdk/blob/7e068899084279dd9eb2b5e7774b0d3a35ab0e1a/bindings/matrix-sdk-ffi/src/task_handle.rs
[elx-rsp]: https://github.com/element-hq/element-x-ios/blob/332282ed56dc757e0c0c6af1d39e8ee73f38581f/ElementX/Sources/Services/Room/RoomSummary/RoomSummaryProvider.swift
[crux]: https://github.com/redbadger/crux
[boltffi]: https://www.boltffi.dev/
[photoroom]: https://www.photoroom.com/inside-photoroom/building-live-collaboration-in-rust-for-millions-of-users-part-3
[proton]: https://proton.me/blog/next-generation-proton-mail-mobile-apps
[onepw]: https://1password.com/blog/1password-8-the-story-so-far
[appsvc]: https://github.com/mozilla/application-services/blob/5bba91d071d3c567821b635883f49ab8e65f399c/README.md
[libsignal]: https://github.com/signalapp/libsignal/blob/10415b1cce9e96880e6c0161d0380ec133790efc/README.md
[apple-obs]: https://developer.apple.com/documentation/observation
[apple-migrate]: https://developer.apple.com/documentation/swiftui/migrating-from-the-observable-object-protocol-to-the-observable-macro
[apple-form]: https://developer.apple.com/documentation/swiftui/form
[hig-focus]: https://developer.apple.com/design/human-interface-guidelines/focus-and-selection
[and-tvnav]: https://developer.android.com/training/tv/get-started/navigation
[and-state]: https://developer.android.com/develop/ui/compose/state
[and-settings]: https://developer.android.com/develop/ui/views/components/settings
[ms-gamepad]: https://learn.microsoft.com/en-us/windows/apps/design/input/gamepad-and-remote-interactions
[freya-readme]: https://github.com/freya-rs/freya/blob/062d979192a267a8693052f345eebc72e2748749/README.md
[r405]: R4-05-graphics-libraries.md#recommendation
[n413]: R4-13-supply-chain-msrv-unsafe.md
