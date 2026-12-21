---
title: "iOS: graphics, audio, files, controllers, and app lifecycle"
roadmap_item: R3-02
status: approved
date: 2026-12-04
---

# iOS: graphics, audio, files, controllers, and app lifecycle

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Devices, the Rust toolchain, and packaging](#devices-the-rust-toolchain-and-packaging)
  - [Graphics: Metal, its families, and the layers over it](#graphics-metal-its-families-and-the-layers-over-it)
  - [Presentation, memory, and heat](#presentation-memory-and-heat)
  - [The audio session and the output path](#the-audio-session-and-the-output-path)
  - [Controllers, touch, and haptics](#controllers-touch-and-haptics)
  - [The app lifecycle](#the-app-lifecycle)
  - [Files, types, and sync](#files-types-and-sync)
  - [What the iOS emulators do](#what-the-ios-emulators-do)
  - [Legal and policy risks](#legal-and-policy-risks)
  - [Corrections to approved notes](#corrections-to-approved-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [Metal directly](#metal-directly)
  - [wgpu on its Metal back end](#wgpu-on-its-metal-back-end)
  - [Vulkan through MoltenVK](#vulkan-through-moltenvk)
  - [AVAudioEngine with a source node](#avaudioengine-with-a-source-node)
  - [A RemoteIO audio unit, through cpal or Rustalgia's own](#a-remoteio-audio-unit-through-cpal-or-rustalgias-own)
  - [Document picker with bookmarks, opened in place](#document-picker-with-bookmarks-opened-in-place)
  - [Importing files into the container](#importing-files-into-the-container)
  - [Native Game Controller, with Apple's virtual controller for touch](#native-game-controller-with-apples-virtual-controller-for-touch)
  - [Rustalgia's own touch overlay](#rustalgias-own-touch-overlay)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what iOS offers and demands for graphics, audio, files, controllers, and the app lifecycle,
and how Rustalgia's iOS frontend should use it.

On iOS 27 the evidence favours a thin Swift shell that owns Metal presentation, the audio session,
Game Controller input, security-scoped files, and the scene life cycle, over the Rust core linked as one static library,
rendering through wgpu on Metal and playing through a low-level audio unit.

Deactivation is the last safe moment: the system refuses GPU work in the background, suspends the app within seconds,
and can end a suspended app with no callback, so the core has to stop between calls,
snapshot quickly off the main thread, and run without a renderer.
The Rust crates stop at the device layer
(cpal sets no session category, gilrs has no iOS back end, and winit's iOS page still cites iOS 9.3),
and no memory limit is published, so session, input, lifecycle, and memory budgeting are Swift work.

The note recommends one option for each of four choices and lists what the core must allow; the owner decides.

## Scope

- Question: what does iOS offer and demand for graphics, audio, files, controllers, and the app lifecycle,
  and how should Rustalgia's iOS frontend use it?
  Covered: those five areas, with memory, heat, and packaging for iOS.
  Left to other items: store policy and distribution ([`R3-03`][ph3]), the Swift binding ([`R4-02`][n402]),
  library maturity ([`R4-05`][n405], [`R4-06`][n406]), and every measurement ([`R5-01`][ph5]).
  Store rules appear only where they constrain the lifecycle or files; this is not legal advice.
- Builds on the approved notes listed in the Sources by link and does not repeat them.
- Versions and sources: on 2026-12-04 Apple's [release-notes index][ap-relnotes] lists iOS and iPadOS 27, 27.2,
  and 27.3 beta 3 (observed), and platform facts hold for iOS 27;
  a version in parentheses is the release from which Apple's page metadata says an interface is available,
  since the pages carry no edit date.
  Policy rests on the App Review Guidelines last updated 2026-10-16,
  Human Interface Guidelines pages whose change logs end 2025-06-09, and the Metal feature tables dated 2026-10-23;
  Rust facts on Rust 1.100.1.
  Sources were read by the tiers that [ADR 0006][adr6] and the [register][reg] give them, as the Sources groups them;
  Apple pages through the JSON they load from the same host, walled prose through the prose filter.
  Not yet in the register, read as prose only, with lines proposed in the pull request: Apple's iPhone User Guide,
  VirtualFriend's and ruffle-ios's READMEs, and crate pages for objc2, cargo-swift, cargo-xcode, and gilrs.
  No reader session was used.
- Not examined: the paths the register closes in the repositories read, among them PPSSPP's `Core/HLE`, `Core/Dialog`,
  `Core/Font`, and `assets/flash0`, Play!'s `Source/iop`, `Source/ee/ps2os`, and `Source/psx`,
  RetroArch's `deps/rcheevos/src/rhash/hash_encrypted*`, and DolphiniOS's `docs/dsp/free_dsp_rom`;
  and pages a reader must not open, so not linked:
  Delta's DS firmware guide `faq.deltaemulator.com/using-delta/nintendo-ds/nintendo-ds-bios`,
  PPSSPP's dumping guide `ppsspp.org/docs/getting-started/dumping-game`, and the sideload, download,
  and signing pages that PPSSPP's and libretro's iOS guides link.
  No section of an open file was skipped under the hazard rule: none held system software, key bytes,
  or firmware data in the parts read.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again, reread the notes on `main` at `2925a48`, and applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a calculation from one.

## Findings

### What the approved notes already settle

[`R2-10`][r210-cross] puts window, graphics, audio, input, files, and pacing in the frontend,
with a run-until-time call, host-owned buffers, and one owning thread per machine,
and records the binding tools ([`R2-10`][r210-bind]).
[`R2-07`][r207-hosts] records ProMotion's rates, the display link's target time, the drawable pool,
the 5 ms audio buffer floor, and AirPlay's two-second delay.
[`R2-05`][r205-api] recommends wgpu and shows framebuffer fetch as an Apple-GPU ability wgpu lacks.
[`R2-06`][r206-out] has the frontend set the core's output rate.
[`R2-13`][r213-rec] recommends platform input APIs on iOS and a touch-layout format of Rustalgia's own.
[`R2-11`][r211-files] records the sandbox, its purged folders, folder picks with bookmarks,
and the doubled space of imports; [`R2-08`][r208-rec] recommends a fast snapshot beside a durable keyed format.
[`R3-01`][r301-rust] records the Rust targets for iOS as tier 2, Xcode's SDK as a build need,
and one Rust static library per app in an XCFramework.
[`R3-09`][r309-crates] recommends a Swift shell on iOS over the shared Rust library and tables what winit, cpal,
and gilrs leave to native code; [`R3-10`][r310-rec] puts the library and settings screens in SwiftUI.

### Devices, the Rust toolchain, and packaging

Apple's iPhone User Guide says iOS 27.2 is compatible with the iPhone 11 and later and the second-generation iPhone SE
([iPhone models][ap-models]); the oldest of these carry the A13 (from memory). iPad models were not read.
DolphiniOS's v5.0.0b4 notes still speak of iOS 26 on A12 devices
([DolphiniOS releases][dios-rel]; secondary, project prose).

Beyond what [`R3-01`][r301-rust] records, cargo-xcode's README says to "almost always use static libraries"
([cargo-xcode][cargo-xcode]).
Apple puts release symbols in a dSYM, and without uploading it crash reports from the store carry no symbol names
([debugging information][ap-dsym]);
rustc's split debug information defaults to a separate dSYM on macOS
([codegen options][rust-cg]), and that the iOS targets share that default is an inference to check in [`R5-01`][ph5].
For a static library Xcode's link makes the dSYM, and the table's "DIY-Tier" is stale ([`R4-02`][r402-fix]).
An app may be 4 GB uncompressed, with at most 500 MB in all its code sections ([build file sizes][ap-sizes]).

| Tool | Version | What its README says | Limit stated |
|---|---|---|---|
| [cargo-xcode][cargo-xcode] | 1.11.2, 2026-11-06 | an Xcode project; no bridging headers | tvOS, visionOS "DIY-Tier" |
| [cargo-swift][cargo-swift] | 0.11.1, 2026-05-20 | a Swift package via UniFFI; macOS only | UniFFI up to 0.31.1 |
| [cargo-mobile2][cargo-mobile2] | 0.23.0, 2026-11-22 | Xcode and Android Studio projects | support only within Tauri |

UniFFI itself is at 0.33.0 ([UniFFI][cr-uniffi]; crates.io metadata). winit 0.30.13 says it "is regularly tested on iOS
9.3", maps the app's activation callbacks onto its resume, suspend, and exit events, and warns that a suspended app may
be killed without the exit event ([winit iOS][winit-ios]; observed); 0.31.0-beta.4 puts iOS in its tier 2, "guaranteed
to build" ([winit 0.31][winit-031]), and [`R3-09`][r309-crates] found no mention of scenes in either. objc2's crates
bind Metal, UIKit, Game Controller, AVFAudio, and others, each 0.3.2 under Zlib, Apache-2.0, or MIT
([objc2-metal][objc2-metal]; crates.io metadata).

### Graphics: Metal, its families, and the layers over it

OpenGL ES has been deprecated on iOS since 12.0 and has no removal version
([OpenGL ES][ap-gles]; observed),
and the [iOS 27 release notes][ap-27] say nothing of it
(searched for "opengl", "eagl", "glkit", and "removed"),
so it still runs on iOS 27, deprecated, with no promise beyond (inference).
No Vulkan driver ships with iOS (from memory), which fits wgpu's table marking Vulkan on iOS as needing MoltenVK
([wgpu README][wgpu-readme], L66-L79).
Metal 4 is a second API family with no automatic hazard tracking, which an app may adopt piece by piece
([Metal 4 core API][ap-metal4]; observed);
its command queue is available from iOS 26.0 ([Metal 4 command queue][ap-mtl4q]).

| Chip | GPU family | Metal 3 and 4 |
|---|---|---|
| A13 | Apple6 | no |
| A14, M1 | Apple7 | yes |
| A15, A16, M2 | Apple8 | yes |
| A17 Pro, A18, M3, M4 | Apple9 | yes |
| A19, M5 | Apple10 | yes |

Source: Apple's [Metal feature set tables][ap-fst], page 2, dated 2026-10-23 (observed);
the [family list][ap-fam] agrees for Apple7 to Apple9.
Page 3 gives programmable blending (framebuffer fetch), dual-source blending, memoryless targets,
and function specialisation from Apple2, layered rendering from Apple5, border colour from Apple7,
and BC textures only from Apple9 (observed; wgpu 31 adds some Apple7 and Apple8 devices, [`R4-05`][p405-needs]).
A renderer that needs Metal 3 or 4 drops the A13 iPhones that iOS 27 still runs
(inference from the table and the device list),
and Apple suggests that on iOS an app "might design two major rendering paths: one for current and future GPUs,
and one for earlier GPUs" ([detecting GPU features][ap-detect]).

Khronos has deprecated MoltenVK: "This repository is now maintained by the community on a best-effort basis.",
yet "MoltenVK remains the recommended option for Intel-based Macs and for iOS."
([MoltenVK README][mvk-readme], L6-L9, at a `main` commit of 2026-10-13); its last release is v1.4.2 of 2026-07-24.
It uses public Apple interfaces only, unless built with an opt-in to private Metal calls,
which "will also disqualify the app from being distributed via Apple App Stores" (same file, L64-L67 and L309-L315).

wgpu 31.0.1 treats Metal as first class on iOS, Vulkan there as needing MoltenVK, and OpenGL as needing ANGLE,
with a minimum Rust of 1.87 ([wgpu README][wgpu-readme], L66-L79 and L98-L111, at a trunk commit after the release).
Its Metal surface maps synchronised and immediate presentation
([surface.rs][wgpu-surface], L268-L272),
but the adapter offers immediate only where display sync can be switched, on macOS 10.13 and Mac Catalyst,
so iOS gets synchronised presentation only ([adapter.rs][wgpu-adapter], L573-L578; [mod.rs][wgpu-mod], L133-L136).
The adapter offers a frame latency of 1 or 2 from iOS 11.2
(adapter.rs, L559-L572),
and the surface sets the pool to the latency plus one, within the 2 or 3 Apple accepts
(surface.rs, L343-L352; [`maximumDrawableCount`][ap-drawables]).
The surface uses no display link or rate range
(searched for "displaylink", "CADisplay", and "frameRate"; observed),
so rate ranges, the latency control below, and Game Mode are the shell's work under wgpu (inference).

### Presentation, memory, and heat

An iPhone app gets rates above 60 Hz only with `CADisableMinimumFrameDurationOnPhone` set
(iOS 15):
"If you don't enable this support, Core Animation won't access higher frame rates (above 60Hz)."
([ProMotion][ap-promotion]; [the key][ap-cadisable]); iPad Pro needs no key.
A display link takes a minimum, maximum, and preferred rate from iOS 15,
usually served as a factor of the panel's maximum; Low Power Mode, a critical thermal state,
and accessibility settings narrow the choice ([`preferredFrameRateRange`][ap-range]; observed).
`CAMetalDisplayLink` (iOS 17) hands a drawable to a Metal layer on a schedule set by the rate range
and a preferred latency of 1.0 or 2.0 frames ([`CAMetalDisplayLink`][ap-mdl]; [`preferredFrameLatency`][ap-mdl-lat]).
`LSSupportsGameMode` (iOS 18.6) declares Game Mode, which "minimizes background activity";
without it Game Mode "might not turn on", and the earlier `GCSupportsGameMode` is deprecated at 18.6
([`LSSupportsGameMode`][ap-gamemode]; [`GCSupportsGameMode`][ap-gcgamemode]).

Apple publishes no memory limit.
`os_proc_available_memory` (iOS 13) returns what the app may still allocate,
and "Memory limits can change during the app life cycle"
([`os_proc_available_memory`][ap-avail-mem]; searched the entitlement and jetsam pages for a figure).
The increased-memory entitlement (iOS 15) "is only available on some device models", and the app must work without it
([increased memory limit][ap-mem-ent]).
When memory runs short the system ends apps; a visible app's end "will look like your app crashed",
and the reasons include the per-process limit, the foreground app's need, too many open files system-wide,
and file-cache thrashing by memory-mapped files ([jetsam reports][ap-jetsam]).
GPU memory counts against the same footprint on Apple's unified memory
(from memory),
so upscaled targets and texture caches compete with emulated RAM for a budget the app can only query (inference).

The system reports four thermal states; at serious Apple asks apps to cut CPU and GPU work,
at critical to the minimum for interaction, and the change notification arrives only after the app has read the state
([thermal state][ap-thermal]; [notification][ap-thermal-note]);
"the system disables faster refresh rates in low power mode or if a device gets hot" ([ProMotion][ap-promotion]).
No studied iOS emulator's prose mentions heat
(searched Provenance's changelog, DolphiniOS's notes, [`R1-65`][r65-host], and [`R1-66`][r66-ios] for "thermal").
A console's frame rate is fixed, so the levers are on the host side: internal resolution, filters,
and run-ahead (inference).

### The audio session and the output path

Every app starts with a session that plays, silences other apps' audio,
and falls silent with the Ring/Silent switch and when the device locks ([`AVAudioSession`][ap-session]).

| Category | Other apps' audio | Silent switch and screen lock |
|---|---|---|
| [Ambient][ap-ambient] | mixes in | silence it |
| [Solo ambient][ap-solo], the default | not mixable by default; interrupts other such sessions | silence it |
| [Playback][ap-playback] | not mixable unless the mixing option is set | do not silence it |

Playback continues in the background only with the audio background mode declared (same page).

Mixing can be set explicitly only with play-and-record, playback, or multi-route
([mix with others][ap-mix]),
and Apple advises activating the session only when playback starts ([media playback][ap-media]).
Delta's "Respect Silent Mode" ([`R1-65`][r65-audio]) and its 2.0 settings "Mix with Other Audio" and "Pause Other Audio"
([Delta release notes][delta-rn]) map onto these categories and the mixing option (inference).

An interruption such as a call fades out and pauses the session. iOS 27 adds three lifecycle notifications,
posted on the main queue, that "don't get out of sync when the system can't deliver an end event";
apps deploying to 26 and earlier keep the begin and end notification,
which later releases deprecate ([interruptions][ap-interrupt]).
The session also reports media-server resets and route changes ([`AVAudioSession`][ap-session]).

The sample rate is a request whose result is read back
([sample rate][ap-rate]);
so is the I/O buffer duration, and the session reports output latency ([`R2-07`][r207-hosts]) and input latency
([input latency][ap-inlat]).
AVAudioEngine (iOS 8) renders a graph of nodes to the device in real time,
or in a manual mode that the app drives at or faster than real time ([AVAudioEngine][ap-engine]); a source node
(iOS 13)
supplies audio from a render block, which Apple presents as a convenience over an audio unit's input callback
([source node][ap-source]).
When the hardware's rate or channel count changes, the engine stops and uninitialises itself,
nodes keep their old formats, and tearing the engine down inside the notification can deadlock
([configuration change][ap-engine-cfg]).
A route change can therefore change the rate the frontend resamples to in mid-game,
which R2-06's frontend-set rate absorbs without the core (inference).

cpal's main branch at `bcd2577` (version 0.19.0, unreleased;
the latest release is 0.18.2 of 2026-08-16 by [crates.io][cr-cpal]) drives a RemoteIO audio unit under the session:
a buffer request becomes a preferred I/O duration, frames per call follow the granted one,
playback depth adds the session's output latency, and the only rate offered is the session's current one
([ios.rs][cpal-ios], L416-L530; observed).
It never sets the category or the mixing option
(searched its iOS files for "category" and "setCategory"),
so a shell that does nothing inherits solo ambient, silenced by the switch (inference).
Its session part stops the stream when an interruption begins,
reactivates the session and resumes only when the legacy end event says to,
and reports route changes and media-server loss and reset as stream errors
([session_event_manager.rs][cpal-sess], L48-L70, L94-L130, and L160-L205; observed),
so Apple's missing-end case applies to it (inference); its [README][cpal-readme] says nothing of the session
(searched for "session" and "AVAudio").
[`R2-06`][r206-open] leaves the accuracy of cpal's iOS timestamps open.

### Controllers, touch, and haptics

The [Game Controller][ap-gc] framework
(iOS 7)
serves physical and virtual controllers through profiles that hide the hardware layout;
the app declares the profiles it supports in its information property list.
Input is polled or delivered to handlers on the main queue unless a dedicated queue is set,
and a snapshot gives a consistent state ([input events][ap-gc-input]).
Live input (iOS 17) can queue input states: the default depth of 1 buffers nothing,
and with a larger depth the framework drops the oldest states and reports an overflow
([input events][ap-gc-input]; [live input][ap-live]).
With the depth raised, presses shorter than a frame survive to the next poll (inference).
The extended profile guarantees no pair of Select- and Start-style buttons
([extended gamepad][ap-ext]);
Provenance fills missing ones with combinations or on-screen buttons ([Provenance controllers][pv-ctrl]).
From iOS 27 an app can partly read the action that the user assigns to a long press of a controller's Home button,
such as launching a chosen app ([Home button settings][ap-home]),
so an emulator can tell whether the system will take a press it maps to its menu (inference). gilrs 0.11.2 lists no iOS
back end ([gilrs][gilrs]; an unmerged iOS back end is in [`R4-06`][p406-gilrs]).

`GCVirtualController` (iOS 15) builds on-screen controls from input elements chosen in a configuration,
with custom images, and appears to the app as an ordinary controller ([virtual controller][ap-vc]).
Apple's guide says to show it when no pad is connected, and for custom drawing to hide it, draw one's own controls,
and feed gestures into it, passing touch state off the main thread safely ([virtual controls][ap-vc-guide]).
Touch Controller (iOS 26) renders buttons, d-pads, sticks, switches, throttles,
and touchpads with Metal into the game's own render encoder and surfaces them as a controller
([Touch Controller][ap-tc]).
Its control images come from a `CGImage`, a `UIImage`, or a Metal texture, with highlight, offset, and tint
([control image][ap-tc-img]): skin artwork can be drawn, but only by an app on Metal and iOS 26 (inference).

The Human Interface Guidelines ask for frequent touch controls of at least 44 by 44 points and others of 28 by 28,
and advise against controller labels such as A or R1 as artwork,
which an emulator mirroring a console's pad cannot follow (inference);
on iOS a controller is optional and a touch fallback expected ([game controls][ap-hig-game]).
UIKit delivers touches at about 60 Hz and coalesces samples up to 240 Hz, fetched while handling the event
([coalesced touches][ap-coalesced]), which gives a DS touch screen positions finer than a frame (inference).

[Core Haptics][ap-haptics] (iOS 13) finds no haptic hardware on iPad, iPod touch, or Vision Pro, so apps check first,
and an engine stops on interruptions and in the background ([preparing haptics][ap-haptics-prep]).
A controller's haptics object (iOS 14) makes an engine per group of actuators,
and the engine's capability flag describes the phone, not the pad ([controller haptics][ap-gc-haptics]).

### The app lifecycle

Since iOS 13 each scene has its own life cycle, UIKit "can disconnect a background or suspended scene at any time",
and an app leaving the foreground should "save data and quiet your app's behavior" ([life cycle][ap-lifecycle]).
With the iOS 27 SDK, "Apps built with the latest SDK must adopt the scene-based life cycle or they fail to launch."
([iOS 27 notes][ap-27], UIKit);
one scene suffices ([TN3187][ap-tn3187]), and a launch screen is required (iOS 27 notes).

At deactivation Apple asks apps to save to disk, close files, "Pause gameplay automatically",
and "Don't commit any new Metal work"; in the background, to free memory,
since "the system terminates background apps as needed" ([background UI][ap-bg-ui]).
Command buffers committed in the background fail: "iOS and tvOS restrict a background app's access to the GPU"
([Metal in the background][ap-metal-bg]).
The app delegate's background callback "has five seconds to perform any tasks and return";
more time needs a background task that is ended, or "the system terminates your app" ([background time][ap-bg-time]).
Whether a scene's callback has the same budget is not stated
(searched that page, the life-cycle and background pages, and TN3187).
The termination callback "may be called in situations where the app is running in the background
(not suspended)"
([`applicationWillTerminate`][ap-willterm]), so a suspended app is ended with no callback
(inference from that page; winit's iOS page warns the same, above).
Apps get no time in the background beyond listed modes, which Apple asks apps to use "sparingly"
([background modes][ap-bg-modes]),
and Apple's archived energy guide names "Playing silent audio" as waste ([energy guide][ap-energy], 2016-09-13).
A watchdog ends an app whose main thread blocks, with 5 s as Apple's example ([watchdog][ap-watchdog]),
so loading a large state on the main thread is a risk (inference).

```mermaid
stateDiagram-v2
  direction LR
  Active: Foreground active
  Inactive: Foreground inactive
  Background: Background, GPU refused
  Suspended: Suspended
  Active --> Inactive: alert, call, switch
  Inactive --> Active: user returns
  Inactive --> Background: user leaves
  Background --> Suspended: about 5 s
  Background --> Inactive: user returns
  Suspended --> [*]: ended, no callback
```

The diagram is this note's arrangement of the pages above (inference).
On iPad, apps run full screen or windowed
and "don't control multitasking configurations" ([multitasking][ap-hig-multi]);
`UIRequiresFullScreen` is deprecated from 26.0, and an app
that sets it is scaled on resize ([`UIRequiresFullScreen`][ap-fullscreen]).
With the iOS 27 SDK, the non-interactive external-display scene is no longer offered automatically;
an accessory registration replaces it ([iOS 27 notes][ap-27], UIKit).

The studied apps act at deactivation: PPSSPP asks its render thread to exit and joins it, shuts its Core Audio output,
and tells its shared layer it lost focus
([ViewController.mm][pp-vc], L285-L297 and L348-L349; [SceneDelegate.mm][pp-scene], L232-L250; observed);
RetroArch pauses on resigning active from 1.18.0 and flushes save files on backgrounding from 1.20.0
([CHANGES.md][ra-changes], L672 and L525);
Delta pauses on Stage Manager switches and keeps an online session up to 30 seconds in the background
([Delta release notes][delta-rn], 1.7, 2025-03-31).

### Files, types, and sync

`UIFileSharingEnabled` lets the app share files with the user from a Documents folder in its home directory
([file sharing][ap-filesharing]),
and `LSSupportsOpeningDocumentsInPlace` lets it open a provider's original ([open in place][ap-inplace-key]).
With both keys set, other apps' document browsers can reach that folder and edit its files in place
([document browser][ap-browser]).

The [document picker][ap-picker] opens in place or as a copy and says "Don't copy the document if you can avoid it.";
outside files come as security-scoped addresses, used under a file coordinator and kept as bookmarks.
A picked folder grants recursive access and can be bookmarked, but users revoke access in Settings, so starting access,
reads, and writes can fail ([directories][ap-dirs]).
Each start of access needs a stop; leaks stop the app adding locations to its sandbox until relaunch,
with no limit stated ([security scope][ap-scoped]).
Apple warns "Don't assume that the files you access are local"
([document browser][ap-browser]),
so a disc image in iCloud Drive may need downloading and may change under a running core (inference).
Guideline 2.5.15 says apps that let users select files "should include items from the Files app
and the user's iCloud documents", and 2.5.2 bars writing "outside the designated container area"
([App Review Guidelines][ap-guidelines]).

Apps import types others own and export only their own, under a reverse-DNS prefix, conforming to data,
and to content for AirDrop ([file types][ap-types]).
RetroArch exports 112 one-extension types under its own prefix conforming to data only,
and PPSSPP four that are not reverse-DNS
([RetroArch Info.plist][ra-plist], L161-L2069, counted; [PPSSPP Info.plist][pp-plist], L85-L218; observed);
exporting formats another app may also claim invites clashes (inference).

Apple asks apps to check capacity before large writes and states no quota ([capacity][ap-capacity]).
Its backup page asks apps not to exclude files the user imports, which may be impossible to recreate,
and notes that the exclusion flag is reset by some file operations,
so it is set on each save ([backup][ap-backup]). iCloud key-value storage holds 1 MB in up to 1,024 pairs
([iCloud services][ap-icloud]),
so one 128 KiB PlayStation memory card
([`R2-11`][r211-save]; secondary in R2-11) takes about an eighth of it (calculated).
CloudKit's private data counts against the user's iCloud quota ([`CKContainer`][ap-ckcontainer]), and its sync engine
(iOS 17)
sends at most 250 records a request on a schedule that "is indeterminate" ([`CKSyncEngine`][ap-cksync]);
conflict policy is left to the app (inference).
RetroArch requests CloudKit and iCloud Documents
([entitlements][ra-ent], L9-L16),
and Provenance fetches saves, firmware, and games back from iCloud because tvOS "can silently delete" app data
([Quick Continue][pv-qc]; observed).

Files reach the store emulators by different routes: RetroArch copies them in through the Files app or a picker
([RetroArch on iOS][lr-ios]);
PPSSPP takes them over USB and, from 1.20, by upload over the local network
([PPSSPP for iOS][pp-iosdoc]);
ruffle-ios stores no copies, keeping bookmarks to files the user keeps in Files,
and notes that after an iCloud sync the user may have to pick a locally stored file again
([ruffle-ios][ruffle-ios], "Storage"; observed).

### What the iOS emulators do

| Emulator on iOS | Graphics path | Source |
|---|---|---|
| PPSSPP | Metal only; MoltenVK no longer shipped | [metal-backend.md][pp-metal], L3-L5 |
| DolphiniOS | Vulkan through MoltenVK, held at 1.2.8 | [releases][dios-rel], v4.0.0b8 |
| Play! | OpenGL ES; Vulkan only if the SDK is found at build | [CMakeLists.txt][play-cmake], L11-L44 |
| Delta | N64 on GLES 3.0, falling back to 2.0; Metal opt-in, in a commit title only | [`R1-65`][r65-video], observed |
| Provenance | Metal presents; GLES3 and Vulkan cores bridged | [changelog][pv-log], "Unreleased" |
| Panda3DS | not OpenGL by default on iOS; Metal its other working back end | [`R1-37`][r37-video] |

PPSSPP moved for programmable blending,
which lets a fragment shader read the colour it blends with and which "MoltenVK can't expose"
([metal-backend.md][pp-metal], L7-L9).
Its shaders stay one Vulkan source, translated to Metal's language in about 1 ms against about 100 ms
for Metal's own compile when the shader is not in the system cache, six frames at 60 Hz
(L25-L29; calculated); any path to Metal ends in that compile (inference).
1,049 of 1,061 frame dumps matched Vulkan on a Mac,
and wall time ranged from 11.7 % lower to 2.6 % higher than MoltenVK (L98-L110).
Its information file sets the deprecated Game Mode key, not the 120 Hz key, and the full-screen opt-out
([PPSSPP Info.plist][pp-plist], L54-L65 and L79-L80; observed).
DolphiniOS calls newer MoltenVK "incompatible with Dolphin due to a bug" (v4.0.0b8, 2025-01-17) ([releases][dios-rel]).
Provenance bundles MoltenVK 1.2.8 for Vulkan cores ([changelog][pv-log]; observed).

| App | Version, date | Download size | Minimum iOS |
|---|---|---|---|
| VirtualFriend (Rust core) | 1.1, 2026-08-11 | 14,783,488 | 17.0 |
| PPSSPP | 1.20.4, 2026-05-19 | 45,683,712 | 13.0 |
| Delta | 2.0.2, 2026-11-23 | 239,223,808 | 17.4 |
| RetroArch | 1.22.2, 2025-11-18 | 683,190,272 | 12.0 |
| Provenance | 3.3.0, 2026-01-29 | 2,535,225,344 | 16.0 |

Source: Apple's [lookup service][ap-lookup], United States store, sizes in bytes.
RetroArch and Provenance, which bundle many cores, reach 0.68 and 2.5 GB, the others stay under 250 MB,
and all sit under the 4 GB cap (calculated).
RetroArch's iOS guide says cores cannot be added after installation because they are signed executables,
said of its sideloaded builds, and that the store build carries only cores the team maintains
or is approved to distribute ([RetroArch on iOS][lr-ios]).
VirtualFriend is a Virtual Boy emulator
for Vision Pro, also on iOS, with an App Store link in its README ([VirtualFriend][vf]);
GitHub's [repository search][gh-search] for "emulator ios language:Rust"
(49 results on 2026-12-04, first ten read)
gives its description as a "Multiplatform Rust Virtual Boy emulator" and its licence as MIT,
which the licence endpoint confirms (observed).
The same ten list nds-plus, a DS emulator naming iOS, unopened.
VirtualFriend's README does not say how Rust meets Swift. ruffle-ios's author, who maintains objc2,
writes of wrapping the Rust in C-ABI functions under a SwiftUI or Objective-C shell:
"I would probably recommend that for most use-cases." ([ruffle-ios][ruffle-ios], "Design choices").

### Legal and policy risks

- Keeping a game running in the background under the audio mode would fall outside guideline 2.5.4,
  which allows background services "for their intended purposes"
  ([App Review Guidelines][ap-guidelines]; inference); [`R3-03`][ph3] owns store policy.
- Guideline 2.4.2 bars "excessive write cycles to the solid state drive"
  (same page), which bounds how often automatic resume states are written (inference).
- Syncing game images through iCloud copies them between devices through Apple's servers,
  as Provenance's paid tier does ([`R1-66`][r66-sync]); syncing saves and states only avoids that,
  and [`R2-11`][r211-impl] keeps user firmware out of sync and records cloud sync of images and firmware as a risk.
- MoltenVK's private-interface build is disqualified from the store ([MoltenVK README][mvk-readme]).

### Corrections to approved notes

- [`R1-65`][r65-host] dates Delta's Stage Manager pause and resume to 1.4;
  the release-notes page read on 2026-12-04 has that line once, under 1.7 (2025-03-31)
  ([Delta release notes][delta-rn]).
  Entries from 1.4 to 1.6.5 came through only as headings, so a 1.4 mention cannot be ruled out (research log).
- [`R2-13`][r213-touch] left open whether Touch Controller draws user artwork: it does, from images or Metal textures
  ([control image][ap-tc-img]).

## Options and trade-offs

### Metal directly

- **What:** a renderer written against Metal, from Swift or from Rust through objc2's Metal crate.
- **Costs:** a back end apart from every other host's ([`R2-05`][r205-rec]); two paths for Apple6 and Metal 4 devices,
  as Apple suggests ([detecting GPU features][ap-detect]).
- **Gains:** framebuffer fetch, the reason PPSSPP moved
  ([metal-backend.md][pp-metal], L7-L9);
  memoryless depth and 16-bit textures on Apple GPUs (L64-L65 and L76-L78); direct use of `CAMetalDisplayLink`.
- **Used by:** PPSSPP as its only iOS back end; Provenance ([changelog][pv-log]) for presentation;
  Delta's opt-in renderer, named in a commit title ([`R1-65`][r65-video]).

### wgpu on its Metal back end

- **What:** one Rust renderer on wgpu on every host, reaching Metal on iOS, with the shell owning the layer and pacing.
- **Costs:** no framebuffer fetch ([`R2-05`][r205-api]); on iOS synchronised presentation only,
  a frame latency of 1 or 2, and no display link or rate range
  ([adapter.rs][wgpu-adapter]; [surface.rs][wgpu-surface]); API breaks every three months ([`R2-05`][r205-rust]).
- **Gains:** the same code as on desktop, Android, and the web; Metal first class
  ([wgpu README][wgpu-readme]); passthrough shaders as an escape hatch ([`R2-05`][r205-rust]).
- **Used by:** four of six Rust emulators, on other hosts ([`R2-05`][r205-rust]); no studied iOS emulator
  ([`R1-92`][r192-host]; inference; VirtualFriend's renderer was not read).

### Vulkan through MoltenVK

- **What:** a Vulkan renderer, translated to Metal by MoltenVK bundled in the app.
- **Costs:** deprecated by Khronos and kept on a best-effort basis
  ([MoltenVK README][mvk-readme]);
  DolphiniOS is held to an old version by a bug ([releases][dios-rel]); translation is its slowest shader step
  ([`R2-05`][r205-api]); no framebuffer fetch ([metal-backend.md][pp-metal]).
- **Gains:** one Vulkan renderer shared with Android, Linux, and Windows; still Khronos's recommendation for iOS.
- **Used by:** DolphiniOS, Provenance's Vulkan cores, and Play!'s builds that find the SDK;
  PPSSPP's iOS apps no longer ship it ([metal-backend.md][pp-metal], L3-L5, written 2026-10-19).

### AVAudioEngine with a source node

- **What:** the Swift shell builds an engine whose source node pulls samples from the frontend's buffer.
- **Costs:** the engine stops itself when the hardware's rate or channel count changes and must be restarted,
  with connections redone if formats change, and must not be torn down inside the notification
  ([configuration change][ap-engine-cfg]); a graph with nothing to mix (inference).
- **Gains:** Apple's high-level interface; a manual mode that renders at
  or faster than real time ([AVAudioEngine][ap-engine]), usable for recording or tests (inference).
- **Used by:** no studied emulator in the files read; PPSSPP drives Core Audio output ([SceneDelegate.mm][pp-scene]).

### A RemoteIO audio unit, through cpal or Rustalgia's own

- **What:** the low-level output unit with a render callback, as cpal's iOS host uses, fed by the frontend's resampler.
- **Costs:** the shell still sets category and activation ([ios.rs][cpal-ios]) and covers the interruption cases
  that cpal's legacy handling misses ([session_event_manager.rs][cpal-sess]); timestamp accuracy is open
  ([`R2-06`][r206-open]).
- **Gains:** the same Rust audio path as other hosts ([`R2-06`][r206-out]); no graph to restart;
  the granted buffer and latency read back.
- **Used by:** cpal's iOS host; PPSSPP's Core Audio output, at a level not recorded.

### Document picker with bookmarks, opened in place

- **What:** the user picks a library folder or files; the app keeps security-scoped bookmarks and reads in place.
- **Costs:** access can fail at any open after the user revokes it ([directories][ap-dirs]); every start needs a stop
  ([security scope][ap-scoped]); files may be remote or change ([document browser][ap-browser]).
- **Gains:** no second copy of multi-gigabyte images ([`R2-11`][r211-files]); Apple's own advice against copying
  ([document picker][ap-picker]); the user keeps the files in Files and iCloud.
- **Used by:** ruffle-ios; Delta and Provenance import instead ([Delta release notes][delta-rn]; [`R1-66`][r66-ios]).

### Importing files into the container

- **What:** each file is copied into the app's container, in the Documents folder shared with the user.
- **Costs:** double space for disc images; backup size,
  since Apple advises against excluding files the user imports ([backup][ap-backup]);
  a library limited to one folder may fall short of guideline 2.5.15
  ([App Review Guidelines][ap-guidelines]; inference).
- **Gains:** files never vanish or need downloading; simpler paths for the core and nothing to coordinate
  ([`R2-11`][r211-files]; inference).
- **Used by:** RetroArch, PPSSPP, Provenance, and Delta
  ([RetroArch on iOS][lr-ios]; [PPSSPP for iOS][pp-iosdoc]; [`R1-66`][r66-ios]).

### Native Game Controller, with Apple's virtual controller for touch

- **What:** pads and keyboards through Game Controller's live input; touch through `GCVirtualController`
  (iOS 15) or Touch Controller (iOS 26), so touch arrives as one more controller.
- **Costs:** elements chosen from Apple's set
  ([virtual controller][ap-vc]);
  Touch Controller needs iOS 26 and the game's Metal encoder
  ([Touch Controller][ap-tc]),
  which wgpu would have to hand over (inference); console labels run against Apple's artwork advice.
- **Gains:** one input path; Apple's own on-screen controls with custom images ([virtual controller][ap-vc]).
- **Used by:** none found: [`R2-13`][r213-touch] records the studied emulators drawing their own skins
  and nothing on Apple's controllers (inference; searched R2-13, R1-65, and R1-66 for "virtual controller").

### Rustalgia's own touch overlay

- **What:** [`R2-13`][r213-rec]'s option 5, a declarative layout drawn by Rustalgia, with UIKit touches, coalesced,
  fed into the same frontend input layer as Game Controller pads.
- **Costs:** layout per device and orientation, where Delta's rotation faults recur ([`R2-13`][r213-touch]);
  touches handed off the main thread ([virtual controls][ap-vc-guide]).
- **Gains:** any supported iOS version; console labels and skins; one format shared with Android;
  sub-frame touch positions ([coalesced touches][ap-coalesced]).
- **Used by:** Delta, Provenance, RetroArch, and PPSSPP ([`R2-13`][r213-touch]).

### Recommendation

The owner decides each of these; the pull request lists them.

- **Graphics:** wgpu on its Metal back end, as [`R2-05`][r205-rec] recommends, not MoltenVK,
  which Khronos has deprecated and which hides the features PPSSPP moved for.
  The Swift shell owns the Metal layer, a display link with a range around the console's rate,
  and the 120 Hz and Game Mode keys; the renderer targets the Apple6 floor,
  and a direct Metal path waits until [`R4-05`][n405] or a spike shows a system that needs framebuffer fetch.
- **Audio:** a RemoteIO unit rendering from Rust, through cpal or a thin layer of Rustalgia's own,
  since there is nothing to mix and the engine stops itself.
  The shell owns the session: playback by default with Delta-style choices on the switch and other audio,
  activation at game start, the iOS 27 notifications with the legacy path for 26, and the rate read on route changes.
- **Files:** a picked folder with bookmarks for the game library, opened in place;
  import only for a single file the user hands over; saves, states, and settings always in the container,
  outside `tmp` and `Library/Caches`; the Documents folder shared with the user; types imported, not exported.
- **Controllers:** Game Controller live input with a queue deeper than 1 for pads and keyboards,
  and Rustalgia's own overlay for touch; Touch Controller is reconsidered once iOS 26 is the floor.
- **Floor:** iOS 17, where live input, `CAMetalDisplayLink`, and the CloudKit sync engine arrive,
  and which Delta and VirtualFriend already require (inference from the pages and the lookup table).
- **What the core must allow:** a stop at any return of the run call,
  held indefinitely with no thread of its own running; a full snapshot as bytes,
  taken off the main thread within the background budget
  (five seconds for the app delegate; for scenes, see Open questions);
  a run with no renderer and output suppressed; every file as bytes or a frontend-supplied file that can fail late,
  and saves as bytes; an output rate that changes mid-game; and a report of its memory needs,
  so the frontend can size caches against `os_proc_available_memory` (inference from the findings).

## Implications for Rustalgia

- **The ADR on the core boundary** ([`R2-10`][r210-impl]) adds what the core must allow,
  as the [Recommendation](#recommendation) lists it.
- **Rust with Swift ([`R4-02`][n402])** starts from one static library under a Swift shell that owns scenes,
  the audio session, controllers, and files, and picks the packaging tool, given cargo-swift's lag
  ([Devices, the Rust toolchain, and packaging](#devices-the-rust-toolchain-and-packaging)).
- **Graphics libraries ([`R4-05`][n405])** take wgpu's iOS position as found: Metal first class,
  synchronised presentation only, pacing outside it, no framebuffer fetch, the Apple6 floor, and MoltenVK excluded.
- **Audio, windowing, and input libraries ([`R4-06`][n406])**,
  with the shell split that [`R3-09`][r309-crates] proposes,
  meet an iOS where Rust libraries render frames and samples only: cpal sets no session, gilrs has no iOS back end,
  and winit's iOS support is tier 2, so lifecycle, session, input, and files are native.
- **User interface ([`R3-10`][r310-rec])** takes the scene life cycle from the first build, a launch screen,
  resizable windows on iPad, one live game per process at first
  (one memory limit), and the external-display change of the iOS 27 SDK.
- **The first spike ([`R5-01`][ph5])** measures, on the oldest supported device,
  snapshot time against the background budget, suspend and resume, an audio interruption under cpal,
  pacing from the shell's display link, and Rust symbols in Instruments from the static library's dSYM.

## Open questions

- How long does a full snapshot of the largest planned core take on an A13 device, against the background budget?
  Only a run can tell; [`R5-01`][ph5].
- Does a scene's move to the background get the same five seconds as the app delegate's?
  [`R5-01`][ph5] can observe it.
- How accurate are cpal's iOS timestamps, and does its legacy interruption path resume on iOS 27?
  [`R5-01`][ph5].
- Do Instruments and Xcode show Rust symbols from a static library's dSYM?
  [`R5-01`][ph5] or [`R4-09`][n409].
- What memory do devices grant in practice, with and without the entitlement?
  Device testing in [`R4-11`][n411].

## Sources

Every outside source was read on 2026-12-04; a commit in an address fixes its version,
and an Apple page's version is the platform availability it shows, with iOS 27 current.
The approved notes were read on `main` at `2925a48`.

- Notes of this repository: [`R1-92`][r192-host], [`R2-05`][r205-api], [`R2-06`][r206-out], [`R2-07`][r207-hosts],
  [`R2-08`][r208-rec], [`R2-10`][r210-cross], [`R2-11`][r211-files], [`R2-13`][r213-host], [`R3-01`][r301-rust],
  [`R3-09`][r309-crates], [`R3-10`][r310-rec], and the studies of [Delta][r65-host], [Provenance][r66-ios],
  [PPSSPP][r44-video], [Panda3DS][r37-video], and [the Rust emulators][r67-cmp].
- Apple, devices, graphics, and presentation: [iPhone models][ap-models]
  (iPhone User Guide, iOS 27.2);
  [release-notes index][ap-relnotes]; [iOS 27 release notes][ap-27]; [OpenGL ES][ap-gles];
  [Metal 4 core API][ap-metal4]; [Metal 4 command queue][ap-mtl4q]; [GPU families][ap-fam];
  [Metal feature set tables][ap-fst] (2026-10-23); [detecting GPU features][ap-detect]; [ProMotion][ap-promotion];
  [`CADisableMinimumFrameDurationOnPhone`][ap-cadisable]; [`preferredFrameRateRange`][ap-range];
  [`CAMetalDisplayLink`][ap-mdl] and [`preferredFrameLatency`][ap-mdl-lat]; [`maximumDrawableCount`][ap-drawables];
  [`LSSupportsGameMode`][ap-gamemode]; [`GCSupportsGameMode`][ap-gcgamemode]; [Metal in the background][ap-metal-bg];
  [`os_proc_available_memory`][ap-avail-mem]; [increased memory limit][ap-mem-ent]; [jetsam reports][ap-jetsam];
  [thermal state][ap-thermal] and its [notification][ap-thermal-note].
- Apple, audio and input: [`AVAudioSession`][ap-session]; the [ambient][ap-ambient], [solo ambient][ap-solo],
  and [playback][ap-playback] categories; [mix with others][ap-mix]; [media playback][ap-media];
  [interruptions][ap-interrupt]; [sample rate][ap-rate]; [input latency][ap-inlat]; [AVAudioEngine][ap-engine];
  [source node][ap-source]; [configuration change][ap-engine-cfg]; [Game Controller][ap-gc];
  [input events][ap-gc-input]; [live input][ap-live]; [extended gamepad][ap-ext]; [Home button settings][ap-home];
  [virtual controller][ap-vc]; [virtual controls][ap-vc-guide]; [Touch Controller][ap-tc]; [control image][ap-tc-img];
  [game controls][ap-hig-game] (change log 2025-06-09); [coalesced touches][ap-coalesced]; [Core Haptics][ap-haptics];
  [preparing haptics][ap-haptics-prep]; [controller haptics][ap-gc-haptics].
- Apple, lifecycle and files: [life cycle][ap-lifecycle]; [TN3187][ap-tn3187]; [background UI][ap-bg-ui];
  [background time][ap-bg-time]; [`applicationWillTerminate`][ap-willterm]; [background modes][ap-bg-modes];
  [energy guide][ap-energy] (2016-09-13); [watchdog][ap-watchdog]; [multitasking][ap-hig-multi]
  (change log 2025-06-09);
  [`UIRequiresFullScreen`][ap-fullscreen]; [file sharing][ap-filesharing]; [open in place][ap-inplace-key];
  [document picker][ap-picker]; [directories][ap-dirs]; [security scope][ap-scoped]; [document browser][ap-browser];
  [file types][ap-types]; [capacity][ap-capacity]; [backup][ap-backup]; [iCloud services][ap-icloud];
  [`CKContainer`][ap-ckcontainer]; [`CKSyncEngine`][ap-cksync]; [App Review Guidelines][ap-guidelines]
  (last updated 2026-10-16).
- Apple, build and store: [debugging information][ap-dsym]; [build file sizes][ap-sizes];
  the [lookup service][ap-lookup] for ids 6479948317, 6496972903, 1048524688, 6499539433, and 1596862805.
- Rust 1.100.1: [codegen options][rust-cg]; [winit 0.30.13 iOS][winit-ios]; [winit 0.31.0-beta.4][winit-031];
  [gilrs][gilrs] 0.11.2; crates.io records of [cargo-xcode][cargo-xcode], [cargo-swift][cargo-swift],
  [cargo-mobile2][cargo-mobile2], [objc2-metal][objc2-metal], [UniFFI][cr-uniffi], and [cpal][cr-cpal].
- Code of other-tier libraries, pinned: wgpu [README][wgpu-readme], [surface.rs][wgpu-surface],
  [adapter.rs][wgpu-adapter], and [mod.rs][wgpu-mod] at `b5241ea`, a trunk commit after release 31.0.1;
  MoltenVK [README][mvk-readme] at `5189f8d`, a `main` commit after release v1.4.2; cpal [ios.rs][cpal-ios],
  [session_event_manager.rs][cpal-sess], and [README][cpal-readme] at `bcd2577`, `main` after release 0.18.2.
- Open-tier code and prose, pinned: PPSSPP [metal-backend.md][pp-metal], [ViewController.mm][pp-vc],
  [SceneDelegate.mm][pp-scene], and [Info.plist][pp-plist]; RetroArch [CHANGES.md][ra-changes], [Info.plist][ra-plist],
  and [entitlements][ra-ent]; the [CMakeLists.txt][play-cmake] of Play!'s iOS build;
  DolphiniOS [releases][dios-rel] to v5.0.0b6 (2026-06-20); [PPSSPP for iOS][pp-iosdoc]; [RetroArch on iOS][lr-ios].
- Prose of walled projects: Provenance [changelog][pv-log]
  (through the prose filter),
  [controllers][pv-ctrl], and [Quick Continue][pv-qc]; Delta [release notes][delta-rn] (latest 2.0.2).
- Prose of sources proposed for the register: the READMEs of [VirtualFriend][vf]
  (blob `74adef9`)
  and [ruffle-ios][ruffle-ios] (blob `594e618`),
  linked on their default branches because the guard refuses their commit lists until they are registered
  (research log); GitHub's [repository search][gh-search] (49 results).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r192-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r205-api]: ../techniques/R2-05-video-3d.md#host-apis-and-what-they-can-express
[r205-rust]: ../techniques/R2-05-video-3d.md#rust-graphics-crates
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r206-out]: ../techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core
[r206-open]: ../techniques/R2-06-audio.md#open-questions
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r208-rec]: ../techniques/R2-08-save-states.md#recommendation
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-bind]: ../techniques/R2-10-core-and-frontend.md#binding-tools-and-their-licences
[r210-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r211-files]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r211-save]: ../techniques/R2-11-media-formats.md#save-data
[r211-impl]: ../techniques/R2-11-media-formats.md#implications-for-rustalgia
[r213-host]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r213-touch]: ../techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r301-rust]: R3-01-ios-execution.md#rust-on-ios-targets-and-packaging
[r309-crates]: R3-09-cross-platform-layers.md#the-rust-crates-service-by-service
[r310-rec]: R3-10-user-interface.md#recommendation
[r37-video]: ../../emulators/nintendo/R1-37-panda3ds.md#video
[r44-video]: ../../emulators/sony/R1-44-ppsspp.md#video
[r65-host]: ../../emulators/multi-system/R1-65-delta.md#host-integration
[r65-audio]: ../../emulators/multi-system/R1-65-delta.md#audio
[r65-video]: ../../emulators/multi-system/R1-65-delta.md#video
[r66-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[r66-sync]: ../../emulators/multi-system/R1-66-provenance.md#saves-states-and-sync
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[ap-models]: https://support.apple.com/guide/iphone/iphone-models-compatible-with-ios-27-iphe3fa5df43/ios
[ap-relnotes]: https://developer.apple.com/documentation/ios-ipados-release-notes
[ap-27]: https://developer.apple.com/documentation/ios-ipados-release-notes/ios-ipados-27-release-notes
[ap-gles]: https://developer.apple.com/documentation/opengles
[ap-metal4]: https://developer.apple.com/documentation/metal/understanding-the-metal-4-core-api
[ap-mtl4q]: https://developer.apple.com/documentation/metal/mtl4commandqueue
[ap-fam]: https://developer.apple.com/documentation/metal/mtlgpufamily
[ap-fst]: https://developer.apple.com/metal/Metal-Feature-Set-Tables.pdf
[ap-detect]: https://developer.apple.com/documentation/metal/detecting-gpu-features-and-metal-software-versions
[ap-promotion]: https://developer.apple.com/documentation/quartzcore/optimizing-iphone-and-ipad-apps-to-support-promotion-displays
[ap-cadisable]: https://developer.apple.com/documentation/bundleresources/information-property-list/cadisableminimumframedurationonphone
[ap-range]: https://developer.apple.com/documentation/quartzcore/cadisplaylink/preferredframeraterange
[ap-mdl]: https://developer.apple.com/documentation/quartzcore/cametaldisplaylink
[ap-mdl-lat]: https://developer.apple.com/documentation/quartzcore/cametaldisplaylink/preferredframelatency
[ap-drawables]: https://developer.apple.com/documentation/quartzcore/cametallayer/maximumdrawablecount
[ap-gamemode]: https://developer.apple.com/documentation/bundleresources/information-property-list/lssupportsgamemode
[ap-gcgamemode]: https://developer.apple.com/documentation/bundleresources/information-property-list/gcsupportsgamemode
[ap-metal-bg]: https://developer.apple.com/documentation/metal/preparing-your-metal-app-to-run-in-the-background
[ap-avail-mem]: https://developer.apple.com/documentation/os/os_proc_available_memory
[ap-mem-ent]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.kernel.increased-memory-limit
[ap-jetsam]: https://developer.apple.com/documentation/xcode/identifying-high-memory-use-with-jetsam-event-reports
[ap-thermal]: https://developer.apple.com/documentation/foundation/processinfo/thermalstate-swift.enum
[ap-thermal-note]: https://developer.apple.com/documentation/foundation/processinfo/thermalstatedidchangenotification
[ap-session]: https://developer.apple.com/documentation/avfaudio/avaudiosession
[ap-ambient]: https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/ambient
[ap-solo]: https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/soloambient
[ap-playback]: https://developer.apple.com/documentation/avfaudio/avaudiosession/category-swift.struct/playback
[ap-mix]: https://developer.apple.com/documentation/avfaudio/avaudiosession/categoryoptions-swift.struct/mixwithothers
[ap-media]: https://developer.apple.com/documentation/avfoundation/configuring-your-app-for-media-playback
[ap-interrupt]: https://developer.apple.com/documentation/avfaudio/handling-audio-interruptions
[ap-rate]: https://developer.apple.com/documentation/avfaudio/avaudiosession/setpreferredsamplerate(_:)
[ap-inlat]: https://developer.apple.com/documentation/avfaudio/avaudiosession/inputlatency
[ap-engine]: https://developer.apple.com/documentation/avfaudio/avaudioengine
[ap-source]: https://developer.apple.com/documentation/avfaudio/avaudiosourcenode
[ap-engine-cfg]: https://developer.apple.com/documentation/avfaudio/avaudioengineconfigurationchangenotification
[ap-gc]: https://developer.apple.com/documentation/gamecontroller
[ap-gc-input]: https://developer.apple.com/documentation/gamecontroller/handling-input-events
[ap-live]: https://developer.apple.com/documentation/gamecontroller/gccontrollerliveinput
[ap-ext]: https://developer.apple.com/documentation/gamecontroller/gcextendedgamepad
[ap-home]: https://developer.apple.com/documentation/gamecontroller/gccontrollerhomebuttonsettingsmanager-10hl4
[ap-vc]: https://developer.apple.com/documentation/gamecontroller/gcvirtualcontroller
[ap-vc-guide]: https://developer.apple.com/documentation/gamecontroller/adding-virtual-controls-to-games-that-support-game-controllers-in-ios
[ap-tc]: https://developer.apple.com/documentation/touchcontroller
[ap-tc-img]: https://developer.apple.com/documentation/touchcontroller/tccontrolimage
[ap-hig-game]: https://developer.apple.com/design/human-interface-guidelines/game-controls
[ap-coalesced]: https://developer.apple.com/documentation/uikit/getting-high-fidelity-input-with-coalesced-touches
[ap-haptics]: https://developer.apple.com/documentation/corehaptics
[ap-haptics-prep]: https://developer.apple.com/documentation/corehaptics/preparing-your-app-to-play-haptics
[ap-gc-haptics]: https://developer.apple.com/documentation/gamecontroller/gcdevicehaptics
[ap-lifecycle]: https://developer.apple.com/documentation/uikit/managing-your-app-s-life-cycle
[ap-tn3187]: https://developer.apple.com/documentation/technotes/tn3187-migrating-to-the-uikit-scene-based-life-cycle
[ap-bg-ui]: https://developer.apple.com/documentation/uikit/preparing-your-ui-to-run-in-the-background
[ap-bg-time]: https://developer.apple.com/documentation/uikit/extending-your-app-s-background-execution-time
[ap-willterm]: https://developer.apple.com/documentation/uikit/uiapplicationdelegate/applicationwillterminate(_:)
[ap-bg-modes]: https://developer.apple.com/documentation/xcode/configuring-background-execution-modes
[ap-energy]: https://developer.apple.com/library/archive/documentation/Performance/Conceptual/EnergyGuide-iOS/WorkLessInTheBackground.html
[ap-watchdog]: https://developer.apple.com/documentation/xcode/addressing-watchdog-terminations
[ap-hig-multi]: https://developer.apple.com/design/human-interface-guidelines/multitasking
[ap-fullscreen]: https://developer.apple.com/documentation/bundleresources/information-property-list/uirequiresfullscreen
[ap-filesharing]: https://developer.apple.com/documentation/bundleresources/information-property-list/uifilesharingenabled
[ap-inplace-key]: https://developer.apple.com/documentation/bundleresources/information-property-list/lssupportsopeningdocumentsinplace
[ap-picker]: https://developer.apple.com/documentation/uikit/uidocumentpickerviewcontroller
[ap-dirs]: https://developer.apple.com/documentation/uikit/providing-access-to-directories
[ap-scoped]: https://developer.apple.com/documentation/foundation/nsurl/startaccessingsecurityscopedresource()
[ap-browser]: https://developer.apple.com/documentation/uikit/uidocumentbrowserviewcontroller
[ap-types]: https://developer.apple.com/documentation/uniformtypeidentifiers/defining-file-and-data-types-for-your-app
[ap-capacity]: https://developer.apple.com/documentation/foundation/checking-volume-storage-capacity
[ap-backup]: https://developer.apple.com/documentation/foundation/optimizing-your-app-s-data-for-icloud-backup
[ap-icloud]: https://developer.apple.com/documentation/xcode/configuring-icloud-services
[ap-ckcontainer]: https://developer.apple.com/documentation/cloudkit/ckcontainer
[ap-cksync]: https://developer.apple.com/documentation/cloudkit/cksyncengine-5sie5
[ap-guidelines]: https://developer.apple.com/app-store/review/guidelines/
[ap-dsym]: https://developer.apple.com/documentation/xcode/building-your-app-to-include-debugging-information
[ap-sizes]: https://developer.apple.com/help/app-store-connect/reference/app-uploads/maximum-build-file-sizes
[ap-lookup]: https://itunes.apple.com/lookup?id=1048524688&country=us
[rust-cg]: https://doc.rust-lang.org/rustc/codegen-options/index.html
[winit-ios]: https://docs.rs/winit/0.30.13/winit/platform/ios/index.html
[winit-031]: https://docs.rs/winit/0.31.0-beta.4/winit/
[gilrs]: https://docs.rs/gilrs/0.11.2/gilrs/
[cargo-xcode]: https://crates.io/crates/cargo-xcode/1.11.2
[cargo-swift]: https://crates.io/crates/cargo-swift/0.11.1
[cargo-mobile2]: https://crates.io/crates/cargo-mobile2/0.23.0
[objc2-metal]: https://crates.io/crates/objc2-metal/0.3.2
[cr-uniffi]: https://crates.io/crates/uniffi
[cr-cpal]: https://crates.io/crates/cpal
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/README.md
[wgpu-surface]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu-hal/src/metal/surface.rs
[wgpu-adapter]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu-hal/src/metal/adapter.rs
[wgpu-mod]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu-hal/src/metal/mod.rs
[mvk-readme]: https://github.com/KhronosGroup/MoltenVK/blob/5189f8de86ec365860f63bf1da736815cfaea5cd/README.md
[cpal-ios]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/coreaudio/ios.rs
[cpal-sess]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/coreaudio/ios/session_event_manager.rs
[cpal-readme]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[pp-metal]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/metal-backend.md
[pp-vc]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/ios/ViewController.mm
[pp-scene]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/ios/SceneDelegate.mm
[pp-plist]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/ios/PPSSPP-Info.plist
[pp-iosdoc]: https://www.ppsspp.org/docs/reference/ios-support/
[ra-changes]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[ra-plist]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/apple/iOS/Info.plist
[ra-ent]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/apple/iOS/RetroArchiOS.entitlements
[lr-ios]: https://docs.libretro.com/guides/install-ios/
[play-cmake]: https://github.com/jpd002/Play-/blob/1f27232772e484bfb79364b751b84f41f4c87481/Source/ui_ios/CMakeLists.txt
[dios-rel]: https://github.com/OatmealDome/dolphin-ios/releases
[pv-log]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/CHANGELOG.md
[pv-ctrl]: https://wiki.provenance-emu.com/using-provenance/controllers-and-controls/controllers
[pv-qc]: https://wiki.provenance-emu.com/using-provenance/quick-continue
[delta-rn]: https://faq.deltaemulator.com/release-notes
[gh-search]: https://github.com/search?q=emulator+ios+language%3ARust&type=repositories
[vf]: https://github.com/agg23/virtualfriend/blob/master/README.md
[ruffle-ios]: https://github.com/madsmtm/ruffle-ios/blob/main/README.md
[r402-fix]: ../rust-stack/R4-02-rust-with-swift.md#corrections-to-approved-notes
[n402]: ../rust-stack/R4-02-rust-with-swift.md
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[n409]: ../rust-stack/R4-09-performance.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[p405-needs]: ../rust-stack/R4-05-graphics-libraries.md#wgpu-31-against-those-needs
[p406-gilrs]: ../rust-stack/R4-06-audio-windowing-input.md#input-gilrs-sdl-3-and-the-mapping-file
