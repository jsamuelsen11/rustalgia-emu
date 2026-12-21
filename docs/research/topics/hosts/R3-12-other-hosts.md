---
title: "Other hosts as options: macOS, the web, televisions, and handheld gaming devices"
roadmap_item: R3-12
status: approved
date: 2026-12-05
---

# Other hosts as options: macOS, the web, televisions, and handheld gaming devices

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [macOS: Apple silicon, Rosetta, and the toolchain](#macos-apple-silicon-rosetta-and-the-toolchain)
  - [macOS: graphics, executable memory, signing, and stores](#macos-graphics-executable-memory-signing-and-stores)
  - [The web: threads, isolation, and WebAssembly features](#the-web-threads-isolation-and-webassembly-features)
  - [The web: graphics, audio, files, and generated code](#the-web-graphics-audio-files-and-generated-code)
  - [The web: hosting risks](#the-web-hosting-risks)
  - [Televisions: Apple TV, Android TV, and Fire TV](#televisions-apple-tv-android-tv-and-fire-tv)
  - [Televisions: Samsung, LG, and Xbox](#televisions-samsung-lg-and-xbox)
  - [Handheld PCs and Android handhelds](#handheld-pcs-and-android-handhelds)
  - [Dual screens and layout](#dual-screens-and-layout)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. macOS through the desktop frontend](#1-macos-through-the-desktop-frontend)
  - [2. A web build](#2-a-web-build)
  - [3. Android TV and tvOS through the phone shells](#3-android-tv-and-tvos-through-the-phone-shells)
  - [4. Handheld-specific work: controller-first mode and dual screens](#4-handheld-specific-work-controller-first-mode-and-dual-screens)
  - [5. Samsung and LG televisions through the web build](#5-samsung-and-lg-televisions-through-the-web-build)
  - [6. Xbox in Developer Mode](#6-xbox-in-developer-mode)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which hosts beyond iOS, Android, Linux, and Windows are worth supporting, at what cost,
and what the core and frontend must allow now so that they stay possible.

The evidence favours, for the owner to decide, this order by cost against value:
macOS through the planned desktop frontend, then a controller-first handheld mode of the existing builds,
then Android TV and tvOS through the phone shells, then a web build of the interpreter-class systems,
with Samsung and LG televisions reached only through that web build, and no Xbox build;
each stays open if the core builds on stable Rust for `wasm32-unknown-unknown` with one thread, needs no thread, path,
clock, or random source of the host, keeps an interpreter complete beside any recompiler,
counts time in 64-bit integers, and returns each emulated screen as its own surface.

For Rustalgia, macOS 27 runs only on Apple silicon and general Rosetta ends with it, so a Mac build is a signed,
notarised arm64 build with a JIT entitlement; and the web needs nightly Rust and two isolation headers for any thread,
so a core that needs no thread reaches browsers, iOS Safari, and Samsung and LG televisions at once.
Television and handheld hosts share one demand, a controller that reaches the whole interface,
and Apple's archived tvOS guide (2017) keeps only 500 KB of local storage durable, so tvOS saves must sync.

## Scope

- Question: which hosts beyond the four required ones are worth supporting, at what cost,
  and what must the core and frontend allow now so that they stay possible?
- Covered: macOS, the web, Apple TV, Android TV and Fire TV, Samsung and LG televisions, Xbox in Developer Mode,
  Windows handheld PCs, Android handhelds, and dual-screen devices.
  FPGA devices and retro mini consoles are recorded as hosts in [`R1-08`][r08-hosts] and are context only.
  Left to other items: Linux handhelds and SteamOS ([`R3-07`][r307-hh]), Windows on Arm ([`R3-08`][r308-arm]),
  Play and Amazon distribution ([`R3-06`][r306-other]), and every measurement (phase 5, [roadmap][ph5]).
- Sources: builds on the approved notes by link and does not repeat them: [`R1-92`][r92-hosts], [`R2-10`][r210-threads],
  [`R3-01`][r301-mem], [`R3-02`][r302-gfx], [`R3-03`][r303], [`R3-04`][r304-native], [`R3-05`][r305],
  [`R3-09`][r309-impl], [`R3-10`][r310-makers], [`R4-01`][r401-crates], the phase 2 studies they cite,
  and the studies of the emulators named below, whose Scope sections give their sources, tiers, and closed parts.
  Outside sources were read on 2026-12-04 by tier under [ADR 0006][adr6] and the [register][reg]:
  makers' documentation of Apple, Google, Amazon, Samsung, LG, Microsoft, Mozilla, the WebAssembly group, the Chrome,
  Firefox, and WebKit teams, Khronos, Mesa, and the Rust project; open-tier code,
  pinned and described at the level of parts, of Azahar, SDL, Dolphin's entitlements file, and ares's release workflows;
  open-tier prose of jgenesis, TetaNES, PCSX2, RetroArch, OpenEmu's site, melonDS Android, and EmulatorJS;
  Wikipedia articles pinned by revision
  (open, secondary);
  and prose of sources not yet in the register, for which the pull request proposes lines: v86's README, licence,
  and design document, the LineageOS device index, and several makers' hosts.
  Press is secondary; nothing rests on a forum or video.
  Four evidence gatherers read the notes and the outside sources; this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a calculation shown beside it.
- Platform versions the facts rest on: macOS 27.2.1 and 26.7.3, Xcode 27.2, the App Review Guidelines of 2026-10-16,
  Rust 1.100.1, Android 16 with the TV quality page of 2026-12-02, Safari 26, Chrome 144, Firefox 147 to 152,
  Tizen 10.0, webOS TV 26, Fire OS 16, and the Windows handheld pages of 2025-06-02 to 2026-11-13.
  Each page's own date is given at the point of use.
- Not examined: OpenEmu's plug-ins `openemu/dolphin`, `openemu/pcsx2-core`, and `openemu/ppsspp-core` (closed);
  `stenzek/duckstation`, whose README the guard blocked
  (research log),
  so DuckStation's facts rest on `R1-40`; the closed web builds `dust-ds.netlify.app`, `martypc.net`,
  `lukeworks.tech/tetanes-web`, `michelhe.github.io/rustboyadvance-ng`, `web.skyemu.app`,
  and `koute.github.io/pinky-web`; RetroArch's release host `buildbot.libretro.com/stable`;
  v86's demo host `copy.sh/v86`, its `bios` folder, and the `copy/images` repository,
  proposed as closed because they serve system or disk images; LineageOS install and firmware pages;
  MDN's data host `bcd.developer.mozilla.org`; and `developer.android.com/google/play/requirements/64-bit`.
  No line range inside an open file was skipped under the hazard rule; none was met.
  Refused or unreadable (research log): AYN, Retroid, and Anbernic product pages
  (HTTP 403);
  Amazon's Vega pages and Xbox's mode page, which draw their text by script; repository metadata for v86,
  the LineageOS wiki, and the old `rustwasm` organisation, which are not yet registered.

## Findings

### What the approved notes already settle

[`R3-09`][r309-impl] recommends one Rust frontend for Windows, Linux, macOS, and the web,
Swift and Kotlin shells on the phones, tvOS and Android TV "through the same shell", and no Xbox route.
[`R2-10`][r210-threads] recommends a core that is a plain value with no process-wide state, run until an emulated time,
with WebAssembly bindings as one adapter.
[`R4-01`][r401-crates] finds no studied Rust core declaring no-std,
and records that `wasm32-unknown-unknown` compiles the standard library but panics on thread spawn,
leaving no-std to the owner.
[`R3-01`][r301-mem] tabulates executable memory on Apple systems: none on tvOS, the JIT entitlement on macOS,
and Mac Catalyst not listed.
[`R3-10`][r310-makers] holds the television and handheld interface rules of Apple, Google, Valve, and Microsoft,
and concludes that every such target asks that a controller reach the whole interface.
[`R1-92`][r92-hosts] records that web builds cluster among the Rust emulators and
that the Microsoft Store bars emulators.
The findings below add what those notes leave open.

### macOS: Apple silicon, Rosetta, and the toolchain

macOS 27 runs on Apple silicon only: Apple's [compatibility page][apl-27]
(published 2026-11-05)
lists M1 machines of 2020 as the oldest,
and its Mac Pro list holds only the 2023 model. macOS 26 still installs on four Intel models of 2019 and 2020
([macOS 26 list][apl-26]; observed), so it is the last release for Intel Macs (inference from the two lists).
Apple lists 27.2.1, 26.7.3, and 15.8.3 as the latest of each line ([version page][apl-ver]; observed).
How long macOS 26 receives security fixes is not stated on any page read.

Apple's [Rosetta page][rosetta] says general Rosetta "will be available through macOS 27",
and that "Beyond this timeframe, we will keep a subset of Rosetta functionality aimed at supporting older unmaintained
gaming titles, that rely on Intel-based frameworks."
The [macOS 27 release notes][mac27] say "All Intel-based software will no longer be compatible with macOS 28.0,
excluding legacy games."
No page read defines whether an x86-64 emulator counts as a legacy game
(searched the Rosetta page and the macOS 26 and 27 notes; research log).
PCSX2 publishes x86-64 builds that run on M-series Macs through Rosetta 2
([PCSX2 requirements][pcsx2-req]; [`R1-42`][r42-hist]),
and OpenEmu 2.4.1 "is still Intel-only"
([OpenEmu 2.4.1 notes][oe-241]), so both face that change unless Apple treats them as games (inference).

Rust's `aarch64-apple-darwin` is Tier 1 with host tools from macOS 11.0,
and `x86_64-apple-darwin` has been Tier 2 since Rust 1.90.0, which means builds are guaranteed and tests are not
([rustc apple-darwin][rustc-darwin]; [release notes][rust-rel], to 1.100.1 of 2026-11-27; observed).
The Mac Catalyst targets are Tier 2 without host tools ([platform support][rustc-tiers]; observed).
Xcode 27.2 runs on macOS 26.6 or later and deploys back to macOS 12 ([Xcode requirements][xcode]; observed).

### macOS: graphics, executable memory, signing, and stores

OpenGL has been deprecated since macOS 10.14
([Mojave notes][mojave]), and macOS 26 removed AGL while "OpenGL still remains in the SDK" ([macOS 26 notes][mac26]).
Metal 4 needs macOS 26 ([MTL4CommandQueue][mtl4q], introduced at 26.0; observed),
and Apple advises a run-time check with a fallback ([Metal 4 core API][metal4]; observed).
Khronos has deprecated MoltenVK, recommending KosmicKrisp on Apple silicon and keeping MoltenVK for Intel Macs and iOS
([MoltenVK README][mvk] lines 5 to 9, already quoted in [`R3-02`][r302-gfx]);
KosmicKrisp "is implemented on top of Metal 4, which requires macOS 26 and up", and has no iOS support yet
([Mesa: KosmicKrisp][kk]).
ares made Metal its default on macOS and removed its OpenGL driver in v148 of 2026-05-30 ([ares v148][ares-148]).
So a Vulkan path on a Mac now means either a deprecated layer or one that needs macOS 26,
and wgpu's Metal back end avoids both (inference, with [`R2-05`][r205-api]).

The [Hardened Runtime][hardened] forbids JIT compilation unless the executable carries the [JIT entitlement][ent-jit],
which libraries and plug-ins inherit (observed).
Apple silicon enforces write-or-execute for every app, Intel Macs only under the Hardened Runtime
([JIT porting guide][port-jit]; observed),
so the interpreter and the recompiler need testing on Apple silicon (inference).
Dolphin's release entitlements set the JIT entitlement, audio input, Apple events,
and disabled library validation for ad hoc signed libraries, and no sandbox
([Dolphin entitlements][dol-ent] lines 5 to 15; observed).

"Beginning in macOS 10.15, all software built after June 1, 2019, and distributed with Developer ID must be notarized."
([Notarizing macOS software][notary]).
Notarisation needs the Hardened Runtime, a Developer ID certificate, and a secure timestamp,
"usually takes less than an hour", and runs from build scripts through Xcode's command-line tools (same page; observed).
Since macOS 15, users "will no longer be able to Control-click to override Gatekeeper" for unnotarised software
([Sequoia runtime protection][sequoia], 2024-08-06), so unsigned nightlies send users to System Settings (inference).
The Apple Developer Program costs 99 USD a year, with fee waivers only for legal entities such as nonprofits
([fee waiver][fee]; observed).
ares builds and signs a universal app on a GitHub-hosted macOS 15 runner
([build workflow][ares-build] lines 36 to 37 and 55 to 60),
then notarises and staples it on GitHub's latest macOS runner, with the Apple credentials held as repository secrets
([ares release workflow][ares-rel] lines 7 to 8, 15, and 33 to 42; observed, described at the level of steps).

The Mac App Store requires the [App Sandbox][sandbox],
which limits files to the container and to locations the user picks ([sandbox configuration][sandbox-cfg]; observed).
Guideline 2.4.5 adds Xcode-built packages, no downloaded code that adds functionality,
and updates only through the store ([App Review Guidelines][arg], 2026-10-16; observed).
Of 43 results for "emulator" in Apple's search service for Mac software
(its default page holds up to 50),
13 were Mac apps and 30 iOS apps offered on Mac; none was Dolphin, PCSX2, DuckStation, ares, PPSSPP, or OpenEmu,
and RetroArch appeared only as its iOS app ([App Store search][itunes], US storefront; observed).
Every studied emulator reaches the Mac by direct download (inference from the search and the projects' pages).
No page read says whether the store accepts the JIT entitlement
(searched the sandbox pages, the JIT entitlement and porting pages, and guideline 2.4.5; research log).

[Mac Catalyst][catalyst] builds a Mac app from an iPad project,
and [iOS apps on Mac][ios-on-mac] run unmodified iPhone and iPad apps on Apple silicon (observed);
macOS 27's notes change Catalyst window behaviour
([macOS 27 notes][mac27]; observed), so the route is maintained (inference).
Delta supports Apple silicon Macs ([`R1-65`][r65-dist]), which points to one of these routes (inference).
The [JIT entitlement][ent-jit] page lists macOS only (observed), yet [`R3-01`][r301-mem] infers that a Catalyst app,
being a macOS process, falls under the macOS rule; no page read settles it,
so whether a Catalyst build may hold a JIT needs a phase 5 test (inference).

### The web: threads, isolation, and WebAssembly features

Shared memory needs isolation: "To use shared memory your document must be in a secure context
and cross-origin isolated." ([MDN SharedArrayBuffer][mdn-sab], modified 2026-10-28).
Isolation takes a Cross-Origin-Opener-Policy of `same-origin` and a Cross-Origin-Embedder-Policy of `require-corp`
or `credentialless` on the document ([MDN crossOriginIsolated][mdn-coi]; observed);
under `require-corp` a cross-origin resource loads only if it allows embedding
([MDN COEP][mdn-coep]; observed), so a page cannot freely embed third-party scripts or fonts (inference).
The host has to set both headers on every response,
as jgenesis's [web README][jg-web] and EmulatorJS's [FAQ][ejs-faq] both say (observed).

Rust ships no threaded standard library for WebAssembly:
the [wasm-bindgen guide][wb-threads] says a rebuilt standard library "requires a nightly Rust toolchain",
and that "The main thread in a browser cannot block."
On `wasm32-unknown-unknown`, file access errors and spawning a thread panics
([rustc wasm32][rustc-wasm]; observed).
jgenesis's audio shares memory with its audio worklet and so needs nightly ([jgenesis web README][jg-web]; observed).

| Feature | Chrome | Firefox | Safari | Use in an emulator |
|---|---|---|---|---|
| Threads (phase 4) | 74 | 79 | 14.1, iOS 14.5 | a core in a worker beside its audio |
| Fixed-width SIMD | 91 | 89 | 16.4 | pixel conversion, audio filters |
| Tail calls | 112 | 121 | 18.2 | threaded interpreters |
| Relaxed SIMD | 114 | 145 | behind a flag | faster lanes, not on Safari |
| Memory64 | 133 | 134 | Technology Preview only | memory beyond 4 GiB |
| Exception handling (exnref) | 137 | 131 | 18.4 | Rust unwinding, nightly only (see below) |

The table is built for this note from the [WebAssembly feature table][wasm-feat] (observed).
A 32-bit memory of 65,536 pages of 64 KiB caps at 4 GiB ([MDN Memory][mdn-mem]; calculated).
Without memory64 in shipping Safari, a build for Safari and every iOS browser is `wasm32`,
where a pointer-sized count is 32 bits, the trap that overflows rustboyadvance-ng's time after about 256 s
([`R2-03`][r203-rust]; inference).
Rust enables bulk memory and a few other features by default but not SIMD or atomics, so each is opt-in per build
([rustc wasm32][rustc-wasm]; observed).
The exnref row is the final form of exceptions; the legacy form shipped in Chrome 95, Firefox 100, and Safari 15.2
(same table; observed).
Rust unwinding on `wasm32` needs nightly with a rebuilt standard library, and a compiler flag for exnref,
since LLVM still emitted the legacy form by default on 2025-10-03 ([rustc wasm32][rustc-wasm]; observed).

### The web: graphics, audio, files, and generated code

WebGPU shipped in Chrome 113 first on ChromeOS, Windows, and macOS
([Chrome blog][chrome-webgpu]),
in Firefox 141 on Windows only ([Mozilla graphics blog][moz-webgpu]),
with Firefox 147 extending it from macOS Tahoe to every macOS version on Apple silicon Macs
([Firefox 147 notes][ff147]), and in Safari 26 on macOS, iOS, iPadOS, and visionOS ([WebKit, Safari 26.0][webkit26]).
No Linux or Android enablement for Firefox appears in the release notes for Firefox 145, 147, 148, 150, and 152
(searched each for "WebGPU").
WebGL2 is Baseline since 2021 ([MDN WebGL2][mdn-webgl2]; observed) but lacks compute in wgpu ([`R2-05`][r205-api]).
TetaNES therefore defaults to WebGL2 and keeps WebGPU behind a feature flag,
"Currently pending Firefox and Chrome on Linux"
([TetaNES README][teta-readme] lines 530 to 534),
while jgenesis "Requires a browser with WebGPU support" ([jgenesis web README][jg-web]).
OffscreenCanvas, which lets a worker draw, works in all three engines ([MDN OffscreenCanvas][mdn-osc]; observed).

AudioWorklet runs on a separate audio thread in all three engines
([MDN AudioWorklet][mdn-aw]; observed);
its 128-frame quantum is 2.67 ms at 48 kHz (calculated), against 16.7 ms of samples per 60 Hz frame
([`R2-06`][r206-out]), so the worklet needs a ring several quanta deep (inference).
Output latency became readable in all engines only in 2025
([MDN outputLatency][mdn-olat]; observed),
and audio starts only after a user gesture under autoplay rules ([MDN autoplay][mdn-autoplay]; observed).
The Gamepad API is Baseline since March 2017
([MDN Gamepad][mdn-pad]; observed), with the gating that [`R2-13`][r213-in] records.

The file picker that keeps access to user files is in Chromium only
([MDN file picker][mdn-picker]; observed; [`R2-11`][r211-hosts]).
The origin private file system offers synchronous handles in dedicated workers, "much more performant",
in all three engines ([MDN sync access handle][mdn-sync]), but [`R2-11`][r211-hosts] records that browsers may evict it.
TetaNES keeps saves and states in local storage and cannot save screenshots or recordings on the web
([TetaNES README][teta-readme] lines 460 to 488; observed).

v86 translates guest code into WebAssembly modules at run time ([v86 README][v86]).
Its [design document][v86-how] lists the limits: structured control flow only, no mapping of memory,
no patching of generated code, and "you can't generate more than a few thousand" modules for memory reasons;
it compiles a hot guest page together with the pages directly reachable from it into one module
(described at the level of parts).
Browsers can turn their own WebAssembly compiler off:
Edge's enhanced security mode warns that its interpreter "might not yield the expected level of performance"
([Edge security mode][edge-esm], 2024-07-18),
and EmulatorJS reports similar settings in other browsers ([EmulatorJS FAQ][ejs-faq]; secondary).
In Safari 26, WebAssembly "is first evaluated by our new in-place interpreter",
"retaining the same top end throughput after warming up"
([WebKit, Safari 26.0][webkit26]), so faster tiers follow (inference).
That Safari on iOS keeps those compiled tiers, where an App Store app gets no JIT ([`R3-01`][r301-mem]), is from memory;
a web build there may run compiled code (inference; not tested).

The Rust web toolchain moved in 2025:
the Rust project announced that wasm-bindgen would move to a new organisation
and the old `rustwasm` organisation would be archived in September 2025
([Inside Rust][rustwasm-sunset], 2025-07-21; observed); wasm-pack 0.15.1 is the current release (crates.io; observed).
TetaNES builds its web version with trunk ([TetaNES README][teta-readme] lines 510 to 515; observed).

### The web: hosting risks

A web build is the easiest Rustalgia artefact to turn into a distribution site,
since one address can carry a core and a game;
serving games or firmware from the project's host would be the project's own act,
unlike a desktop build that the user feeds (inference, applying [`R0-02`][r002] on distribution).
The register already closes six public web builds of studied emulators,
four for serving or embedding firmware or games and two as precautions
(listed in Scope; [register][reg]), and v86's README lists demos of Windows and MS-DOS ([v86 README][v86]; observed).
A replacement BIOS compiled into the module is served to every visitor, which ADR 0006 would close (inference).
Each deployed build is object code conveyed to each visitor,
so [GPL-3.0 section 6][r003-gpl] binds source access to the exact commit deployed (inference);
SkyEmu deploys a playable build per commit ([`R1-33`][r33]), multiplying them.
These are legal risks, recorded as findings; this note is not legal advice.

### Televisions: Apple TV, Android TV, and Fire TV

Apple's archived [tvOS guide][tvos-guide]
(updated 2017-01-12)
says "your app can only access 500 KB of persistent storage that is local to the device",
with all other local data purgeable, and that every app "must be able to store data in iCloud and retrieve it".
No current page restating 500 KB was found
(searched the guidelines of 2026-10-16, the build-size page, Background Assets, and the tvOS design guide);
Provenance's 2026 documentation says tvOS can clear storage at any time and syncs by default ([`R1-66`][r66-tvos]).
App Store Connect caps a tvOS app at 4 GB uncompressed and 500 MB of executable ([build sizes][asc-sizes]; observed).
Background Assets, from tvOS 18.4, serves the app's own assets
([Background Assets][bg-assets]; observed), not a user's games (inference).
Guideline 4.7 names no platform, so it reads as applying to tvOS ([App Review Guidelines][arg]; inference).
The [Game Controller][gc] framework, available from tvOS 9.0, covers DualShock 4, DualSense, Xbox pads,
and the Siri Remote, and users can remap buttons in Settings (observed).
Rust's `aarch64-apple-tvos` is Tier 2 without host tools
([platform support][rustc-tiers]; observed), and tvOS has no JIT ([`R3-01`][r301-mem]).

An Android TV app needs a TV launcher entry, or "it's not visible to users running Google Play on TV devices",
plus touchscreen declared not required and a 320 x 180 banner ([TV get started][tv-create], 2026-09-28).
"TV apps must always support a D-pad remote control." ([TV hardware][tv-hw]).
A game marked as needing a gamepad gets a badge and a warning, not a block,
and from Android 11 can request the TV's low-latency mode ([TV games][tv-games], 2026-12-03; observed).
Google's [TV memory page][tv-mem] (2026-09-15) gives 1 GB as an example configuration,
with a target of 280 MB in all for a 1 GB low-RAM device; it is written for media apps (observed).
The [TV quality page][tv-quality] (2026-12-02) requires App Bundles and says: "From August 1, 2026,
TV apps must support both 32- and 64-bit architectures and comply with 16 KB page size requirements."
Read alone, that line would demand a 32-bit Arm build,
but the page's own change notes give TV-G6 in January 2026 as "your app must support 64-bit architectures"
and in May 2026 as 16 KB pages "as part of 64-bit requirements" (observed),
so it reads as the phone rule in [`R3-04`][r304-native], which pairs each 32-bit ABI with a 64-bit one,
and the wording "both" as a drafting slip (inference).
Rust's 32-bit Android Arm targets are Tier 2 ([platform support][rustc-tiers]; observed).

Fire OS 16 is built on Android 16 and 15, and developers "follow the standard Android documentation"
([Fire OS overview][fireos], 2026-10-16).
Amazon's [content policy][amz-policy] (2026-03-18) lists "illegal torrents, emulators,
and downloaders" among violations; whether "illegal" governs "emulators" is ambiguous (inference),
and RetroArch lists the Amazon store among its routes ([RetroArch platforms][ra-plat]; observed).
A broad reading by a reviewer is a store risk, recorded here.
Amazon's site also documents a second platform, Vega OS, whose pages draw their text by script
(research log); whether it takes native code is not known from any page read.

### Televisions: Samsung, LG, and Xbox

Samsung's televisions take web apps and .NET apps,
and a WebAssembly module inside a web app may provide all of its functions
([Samsung WebAssembly][sam-wasm]; [Samsung web apps][sam-web]; observed).
LG's web-engine specification describes web apps, and the same page announces Flutter apps for webOS TV
([LG web engine][lg-web]; observed); native modules were not examined.
Both publish the browser engine per model year
([Samsung engines][sam-eng]; [LG web engine][lg-web]; observed), which the WebAssembly table above turns into a floor:

| Model year | Samsung (Chromium) | LG (Chromium) | Threads, from 74 | SIMD, from 91 |
|---|---|---|---|---|
| 2020 | Tizen 5.5 (69) | webOS 5 (68) | no | no |
| 2021 | Tizen 6.0 (76) | webOS 6 (79) | yes | no |
| 2022 | Tizen 6.5 (85) | webOS 22 (87) | yes | no |
| 2023 and later | Tizen 7.0 (94) to 10.0 (130) | webOS 23 (94) to 26 (132) | yes | yes |

The yes and no columns compare each engine with Chrome's first version (calculated);
a television's build of Chromium may disable a feature, and LG warns that platform functions may differ (observed),
so the table is an upper bound.
LG's Developer Mode runs in a time-limited session and uninstalls its apps when the mode lapses
([LG Developer Mode][lg-dev]; observed).
Neither maker's store policy on emulators was read (research log).

Xbox consoles in Developer Mode run UWP apps; a game gets 5 GB and "4 exclusive and 2 shared" cores,
graphics are DirectX only, and every app targets x64 ([UWP resources][xb-res], 2017-02-08; observed).
Rust's UWP targets are Tier 3, with no official builds ([platform support][rustc-tiers]; observed).
Store policy 10.13.10 bars emulators on every device family, and Developer Mode is for testing
([`R1-24`][r24-legal]; [`R1-08`][r08-xbox]).
RetroArch ships Developer Mode builds and states that it has no retail version ([RetroArch platforms][ra-plat]).
Distributing a build for users' Developer Mode is outside the testing purpose of Microsoft's agreement,
a legal risk recorded here (inference from [`R1-08`][r08-xbox]).

### Handheld PCs and Android handhelds

The ROG Ally, ROG Xbox Ally, Legion Go, and MSI Claw A1M are x86-64 Windows 11 devices with 7 to 8.8 inch screens
(Wikipedia articles pinned by revision: [ROG Ally][wp-ally], [ROG Xbox Ally][wp-xally], [Legion Go][wp-lgo],
[MSI Claw][wp-claw]; secondary).
SDL classes the Ally X's built-in pad as an Xbox 360 controller
([SDL controller list][sdl-list] line 234; observed),
so it reaches a Windows build through the ordinary pad path (inference).

Microsoft's handheld pages (archived on Microsoft Learn, view gdk-2610) set checkable bars.
Guideline 1: "Default setup on a handheld device must enable full gameplay access without requiring players to modify
any in-game settings for display, performance, or input to run well on the handheld using only the controller."
Others ask for an automatic on-screen keyboard, text at least 9 px high at 720p or 14 px at 1080p,
and full screen at a supported resolution ([guidelines and tests][ms-hh-tests], 2025-08-20; observed).
Every Windows handheld guarantees ABXY, bumpers, triggers, two sticks, a D-pad, and Menu and View;
no call reports docking; screens are at least 7 inches at 16:9 or 16:10
([considerations][ms-hh-cons], 2025-06-02; observed).
A game should detect a handheld and choose handheld defaults ([guidance][ms-hh-guide], 2026-11-13; observed).
In the full-screen experience the taskbar and tray are gone, and "When FSE is active,
Windows has exclusive access to the Guide button on controllers." ([launchers][ms-hh-launch], 2025-08-15).
Windows' [Release Preview notes][ms-insider] (2026-10-16) describe a Gaming Task View in "XBOX mode";
that it is the full-screen experience under a new name is an inference.

The Android handhelds of AYN and Retroid use Qualcomm parts with Adreno 630, 740, or 830 GPUs,
on screens from 4.5 to 7 inches, at 16:9 or 4:3
([LineageOS devices][los]; observed),
while Anbernic's Android lines use Unisoc, Rockchip, and MediaTek parts with Mali GPUs
([Anbernic][wp-anbernic]; secondary), so the class spans the driver range [`R3-05`][r305] describes (inference).
The AYN Thor adds a 3.92 inch 1240 x 1080 second screen ([LineageOS devices][los]; observed).
Press quoted on Wikipedia calls the sale of handhelds preloaded with games legally questionable
([Anbernic][wp-anbernic]; secondary), a risk for any build such a vendor bundles, recorded here.

### Dual screens and layout

Android's [Presentation][presentation] reference
(last updated 2026-12-04)
shows a dialog on another display; from Android 16 a built-in internal display can carry presentations,
and before it showing one there raised an error (observed).
Azahar's frontend keeps a hidden fallback display, filters displays that accept presentations, re-chooses on hot-plug,
skips displays that refuse, and sends touches on the second screen to the emulated touch screen
([Azahar SecondaryDisplay.kt][az-second] lines 37 to 250; observed, described at the level of parts).
A comment notes that "some devices such as the Odin 2 create a permanent virtual display with the same" name
(same file, lines 110 to 113).
Azahar added second-screen support in release 2123 of 2025-08-15, and melonDS Android in 2.0.0 of 2026-04-18,
with test units from AYANEO and AYN ([Azahar releases][az-rel]; [melonDS Android releases][mds-rel]; observed).

| Host surface | Content (native size) | Largest fit | Share of host area |
|---|---|---|---|
| Thor second screen 1240 x 1080 | DS lower 256 x 192 | 1240 x 930 | 86% |
| Thor main screen 1920 x 1080 | 3DS upper 400 x 240 | 1800 x 1080 | 94% |
| One 1920 x 1080 screen | DS stacked 256 x 384 | 720 x 1080 | 37.5% |
| One 1920 x 1080 screen | DS side by side 512 x 192 | 1920 x 720 | 67% |
| Retroid Nova 1280 x 960 | one DS screen | 1280 x 960, 5x exact | 100% |

Calculated from the screen sizes above and the DS and 3DS screens
([Nintendo DS][wp-ds]; [Nintendo 3DS][wp-3ds]; secondary).
A second panel lifts a stacked DS layout from 37.5% of one 16:9 screen to 86% of the small panel (calculated),
and in Azahar the frontend hands the core its window and the framebuffer layout ([`R1-36`][r36-core]).

## Options and trade-offs

The options are not exclusive; each is costed on top of the four required hosts and [`R3-09`][r309-rec]'s layering.

### 1. macOS through the desktop frontend

- **What:** the Rust desktop frontend built for `aarch64-apple-darwin`, universal while Intel Macs run macOS 26,
  wgpu on Metal, the JIT entitlement under the Hardened Runtime, Developer ID signing and notarisation in CI,
  direct download; the iPad app on Mac (interpreters only) or Catalyst (JIT untested) as an alternative.
- **Costs:** 99 USD a year and a macOS runner; a second write-or-execute test target;
  x86-64 at Tier 2 and an end date Apple has not published; no Mac App Store without the sandbox and store-only updates.
- **Gains:** a Tier 1 Rust target, recompilers allowed, one frontend shared with Windows and Linux,
  and a Metal path that avoids both Vulkan layers.
- **Used by:** Dolphin with the JIT entitlement; ares notarised from CI; RetroArch universal
  ([RetroArch platforms][ra-plat]);
  PCSX2 and OpenEmu still on Rosetta; Delta on Apple silicon Macs, by an iPad route (inference).

### 2. A web build

- **What:** the core in a dedicated worker on `wasm32-unknown-unknown`, wgpu with WebGPU first and WebGL2 as fallback,
  an AudioWorklet fed from a ring, saves in the origin private file system with export, and files only from the user.
- **Costs:** threads need nightly Rust and isolation headers on every response; no memory64 on Safari;
  storage that browsers evict; no fast memory through mapping;
  a guest JIT limited to a few thousand modules that a browser may refuse to compile;
  a hosting and licence duty per deployed build.
- **Gains:** reach with no store review, iOS Safari
  (compiled tiers from memory),
  one codebase through winit and wgpu, and the same artefact for Samsung and LG televisions.
- **Used by:** jgenesis (WebGPU only, nightly for audio), TetaNES (WebGL2 default), MartyPC
  (a web frontend with a worker; [`R1-67`][r67]), v86 (code generated into modules), EmulatorJS.

### 3. Android TV and tvOS through the phone shells

- **What:** the Kotlin shell with TV manifest entries, a banner, and D-pad reach;
  the Swift shell built for tvOS with focus navigation, iCloud sync on by default, and re-fetchable games and firmware.
- **Costs:** Apple's archived tvOS guide (2017) allows only 500 KB of durable local storage, and tvOS has no JIT;
  if Play's TV line did demand a 32-bit Arm build, against its own change notes,
  it would need an interpreter-only 32-bit variant or a second recompiler back end ([`R3-04`][r304-native]);
  1 GB devices with a 280 MB target exclude the larger systems
  (inference; the page is written for media apps); Fire TV adds a store with an ambiguous clause.
- **Gains:** the same Rust library and Tier 2 targets; the interface work is the controller-first work handhelds need.
- **Used by:** Provenance on tvOS, and Dolphin, Lemuroid, and DuckStation on Android TV ([`R3-10`][r310-split]);
  RetroArch on Apple TV and in the Amazon Appstore ([RetroArch platforms][ra-plat]).

### 4. Handheld-specific work: controller-first mode and dual screens

- **What:** a handheld mode of the Windows, Linux, and Android builds: detect the device, default to full screen,
  controller navigation, larger text, and an on-screen keyboard; no essential action on the Guide button or in a tray;
  per-display layouts for one or two screens, with hot-plug and a fallback display.
- **Costs:** vendor differences in second displays before Android 16, and panels from 16:9 to 4:3 to about 1.15:1.
- **Gains:** Microsoft's and Valve's bars become a checklist;
  a second panel lifts a stacked DS layout from 37.5% to 86% of a panel; the same interface serves televisions.
- **Used by:** Azahar and melonDS Android for dual screens; DuckStation
  and PCSX2 with controller modes ([`R3-10`][r310-split]).

### 5. Samsung and LG televisions through the web build

- **What:** option 2's artefact packaged as a Tizen or webOS web app.
- **Costs:** frozen engines per model year, threads only from 2021 and SIMD only from 2023 sets at best,
  television-class processors, store policies not yet read, and packaging and review per maker.
- **Gains:** two makers' televisions at little cost beyond option 2 (inference).
- **Used by:** no studied emulator found (searched the notes and the makers' pages read).

### 6. Xbox in Developer Mode

- **What:** a UWP build for users' consoles in Developer Mode.
- **Costs:** Tier 3 Rust targets, DirectX only, no SDL 3 support for UWP ([`R3-09`][r309-sdl]), no store route,
  and distribution outside the mode's testing purpose.
- **Gains:** console-class graphics and a controller-first shell.
- **Used by:** RetroArch's builds and third-party forks of Dolphin, Xenia, and xemu
  ([`R1-17`][r17-forks]; [`R1-24`][r24-xenia]; [`R1-24`][r24-ports]).

### Recommendation

The evidence favours, for the owner to decide, this ranking by cost against value: macOS
(option 1)
first, because it adds almost no frontend work and keeps recompilers; the handheld mode
(option 4)
next, because its controller-first interface is owed to televisions anyway and its layouts are frontend work;
Android TV and tvOS (option 3) after the phone shells settle, with the tvOS storage rule handled first; a web build
(option 2)
of the interpreter-class systems, single-threaded on stable Rust, with threads as an optional layer; Samsung and LG
(option 5) only as packaging of that build; and no Xbox build (option 6).
The reasons are the cost lines above and the shared gains: options 1, 3,
and 4 reuse frontends [`R3-09`][r309-rec] already plans, and options 2 and 5 reuse one artefact.

What the core must keep possible, whatever the owner ranks:
builds on stable Rust for `wasm32-unknown-unknown` without threads,
and for a target with no standard library if the owner holds cores to no-std ([`R4-01`][r401-rec]); no thread, path,
clock, or random source of the host;
a run call short enough that a browser's main thread or a worker can yield between slices;
an interpreter complete beside every recompiler, for tvOS, iOS, iPad apps on Mac, and browsers that refuse compilation;
64-bit time and sizes, never pointer-sized, for `wasm32`; a stated memory need per system, for 4 GiB and 1 GB hosts;
each emulated screen returned as its own surface; and state as bytes the frontend stores and syncs.

## Implications for Rustalgia

- **The core boundary and core architecture ([`R2-10`][r210-impl], [`R4-01`][r401-rec]):** add a CI build of every core
  crate for `wasm32-unknown-unknown` on stable Rust with one thread, a rule against pointer-sized time, and a declared
  memory need per system; these keep options 2, 3, and 5 open
  ([threads and features](#the-web-threads-isolation-and-webassembly-features)).
- **Cross-platform layers ([`R3-09`][r309-impl]):** the macOS desktop route holds,
  with the iPad app on Mac as an interpreter-only alternative and Catalyst's JIT left to a test;
  the web keeps winit and wgpu with WebGL2 as fallback until Firefox ships WebGPU on Linux and Android;
  the tvOS shell needs sync by default ([macOS](#macos-graphics-executable-memory-signing-and-stores)).
- **User interface ([`R3-10`][r310-rec]):** one controller-first mode serves televisions and handhelds: detection,
  full screen, larger text, an on-screen keyboard, no essential action on Guide or in a tray, and per-display layouts
  ([option 4](#4-handheld-specific-work-controller-first-mode-and-dual-screens)).
- **Device testing and CI ([`R4-11`][n411]):** the matrix gains a macOS arm64 runner with notarisation as ares does,
  a `wasm32` build, the tvOS target, and, if the owner keeps Play TV, the ABIs its TV line turns out to require.
- **System scope ([`R6-01`][ph6]):** each system's entry records whether it fits an interpreter on tvOS and the web,
  its memory against 1 GB televisions and the 4 GiB `wasm32` cap, and its screen count for dual-screen layouts.
- **Distribution ([`R3-06`][r306-other]):** the Fire TV clause and Play's TV rule feed the Android distribution plan,
  and a web build never hosts games or firmware and publishes the source of each deployed commit.

## Open questions

- Will Apple's legacy-games subset of Rosetta after macOS 28 run x86-64 emulators?
  Only Apple's macOS 28 release, due after this research, answers it; it bears on Intel-only builds, not on Rustalgia's.
- Does the Mac App Store accept an app with the JIT entitlement?
  No page read says; only a submission answers it, after phase 5.
- May a Mac Catalyst build hold the JIT entitlement?
  No Apple page read settles it; a phase 5 signed test build ([`R5-10`][ph5]) answers it.
- How fast do the interpreter-class cores run as WebAssembly on a television and on iOS Safari?
  Only a run answers it; a phase 5 build of every target ([`R5-10`][ph5]) could add the measurement.

## Sources

Every outside source was read on 2026-12-04; a commit, a revision, or a date in the entry fixes its version.
The approved notes were read at commit `35bd77d` of `main`.

- Notes of this repository: [`R0-02`][r002], [`R0-03`][r003-gpl], [`R1-08`][r08-hosts], [`R1-17`][r17-forks],
  [`R1-24`][r24-legal], [`R1-92`][r92-hosts], [`R2-03`][r203-rust], [`R2-05`][r205-api], [`R2-06`][r206-out],
  [`R2-10`][r210-threads], [`R2-11`][r211-hosts], [`R2-13`][r213-in], [`R3-01`][r301-mem], [`R3-02`][r302-gfx],
  [`R3-03`][r303], [`R3-04`][r304-native], [`R3-05`][r305], [`R3-09`][r309-impl], [`R3-10`][r310-makers],
  [`R4-01`][r401-crates], and the studies of [SkyEmu][r33], [the Rust emulators][r67], [Azahar][r36-core],
  [PCSX2][r42-hist], [Delta][r65-dist], and [Provenance][r66-tvos].
- Apple: [macOS 27 computers][apl-27] (2026-11-05), [macOS 26 computers][apl-26] (2026-09-14),
  [macOS versions][apl-ver] (2026-11-20), [Xcode requirements][xcode], [Rosetta][rosetta], [macOS 27 notes][mac27],
  [macOS 26 notes][mac26], [Mojave notes][mojave], [Metal 4 core API][metal4], [MTL4CommandQueue][mtl4q],
  [Hardened Runtime][hardened], [JIT entitlement][ent-jit], [JIT porting guide][port-jit], [notarisation][notary],
  [Sequoia runtime protection][sequoia] (2024-08-06), [fee waiver][fee], [App Sandbox][sandbox],
  [sandbox configuration][sandbox-cfg], [App Review Guidelines][arg] (2026-10-16), [Mac Catalyst][catalyst],
  [iOS apps on Mac][ios-on-mac], [tvOS guide][tvos-guide] (2017-01-12), [build sizes][asc-sizes],
  [Background Assets][bg-assets], [Game Controller][gc], and the [App Store search service][itunes].
- Google: [TV get started][tv-create] (2026-09-28), [TV hardware][tv-hw], [TV games][tv-games] (2026-12-03),
  [TV memory][tv-mem] (2026-09-15), [TV quality][tv-quality] (2026-12-02), [Presentation][presentation] (2026-12-04),
  and the [Chrome WebGPU post][chrome-webgpu] (2023-04-06).
- Amazon, Samsung, and LG: [Fire OS overview][fireos] (2026-10-16), [Appstore content policy][amz-policy] (2026-03-18),
  [Samsung web apps][sam-web], [Samsung WebAssembly][sam-wasm], [Samsung engines][sam-eng], [LG web engine][lg-web],
  and [LG Developer Mode][lg-dev].
- Microsoft: [UWP resources on Xbox][xb-res] (2017-02-08), [Edge security mode][edge-esm] (2024-07-18),
  handheld [guidelines and tests][ms-hh-tests] (2025-08-20), [guidance][ms-hh-guide] (2026-11-13),
  [considerations][ms-hh-cons] (2025-06-02), [launchers][ms-hh-launch] (2025-08-15),
  and [Release Preview notes][ms-insider] (2026-10-16).
- Web platform: MDN [SharedArrayBuffer][mdn-sab], [crossOriginIsolated][mdn-coi], [COEP][mdn-coep], [Memory][mdn-mem],
  [WebGL2][mdn-webgl2], [OffscreenCanvas][mdn-osc], [AudioWorklet][mdn-aw], [outputLatency][mdn-olat],
  [autoplay][mdn-autoplay], [Gamepad][mdn-pad], [file picker][mdn-picker], [sync access handle][mdn-sync],
  and [Firefox 147][ff147]; the [WebAssembly feature table][wasm-feat]; the [Mozilla graphics post][moz-webgpu]
  (2025-07-15); [WebKit, Safari 26.0][webkit26] (2025-09-15).
- Rust: [platform support][rustc-tiers], [apple-darwin][rustc-darwin], [wasm32][rustc-wasm], [release notes][rust-rel]
  (to 1.100.1),
  the [wasm-bindgen threads guide][wb-threads], and [Inside Rust on rustwasm][rustwasm-sunset] (2025-07-21).
- Graphics: [MoltenVK README][mvk] at `5189f8d`; [Mesa: KosmicKrisp][kk] (latest documentation).
- Emulators and libraries, open tier, pinned where code: Dolphin [entitlements][dol-ent] at `ab643b9`;
  ares [release workflow][ares-rel] and [build workflow][ares-build] at `99a40a4`, and [v148][ares-148];
  Azahar [SecondaryDisplay.kt][az-second] at `c5177f3` and [releases][az-rel]; [melonDS Android releases][mds-rel];
  SDL [controller list][sdl-list] at `c77564f`; jgenesis [web README][jg-web] at `4f20192`;
  [TetaNES README][teta-readme] at `f90064a`; [PCSX2 requirements][pcsx2-req]; [OpenEmu 2.4.1 notes][oe-241];
  [RetroArch platforms][ra-plat] (stable 1.22.2); [EmulatorJS FAQ][ejs-faq].
- Proposed for the register, prose only: [v86 README][v86] and [design document][v86-how]
  (default branch, unpinned because the guard refused metadata); [LineageOS devices][los] (no revision shown).
- Wikipedia, pinned by revision (secondary): [ROG Ally][wp-ally], [ROG Xbox Ally][wp-xally], [Legion Go][wp-lgo],
  [MSI Claw A1M][wp-claw], [Anbernic][wp-anbernic], [Nintendo DS][wp-ds], [Nintendo 3DS][wp-3ds].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r002]: ../policy/R0-02-legal-baseline.md
[r003-gpl]: ../policy/R0-03-licence-strategy.md#what-gpl-30-asks-of-a-release
[r08-hosts]: ../systems/overview/R1-08-catalogue-modern.md#emulator-hosts
[r08-xbox]: ../systems/overview/R1-08-catalogue-modern.md#xbox-family
[r17-forks]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[r24-legal]: ../systems/microsoft/R1-24-xbox-family.md#legal-exposure
[r24-xenia]: ../systems/microsoft/R1-24-xbox-family.md#xbox-360-xenia-and-its-forks
[r24-ports]: ../systems/microsoft/R1-24-xbox-family.md#ports-forks-and-frontends-for-the-original-xbox
[r92-hosts]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r203-rust]: ../techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model
[r205-api]: ../techniques/R2-05-video-3d.md#host-apis-and-what-they-can-express
[r206-out]: ../techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core
[r210-threads]: ../techniques/R2-10-core-and-frontend.md#errors-threads-and-versioning
[r210-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r213-in]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r211-hosts]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r301-mem]: R3-01-ios-execution.md#who-may-hold-executable-memory-on-apple-systems
[r302-gfx]: R3-02-ios-platform.md#graphics-metal-its-families-and-the-layers-over-it
[r303]: R3-03-ios-distribution.md
[r304-native]: R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r305]: R3-05-android-graphics.md
[r309-impl]: R3-09-cross-platform-layers.md#implications-for-rustalgia
[r309-rec]: R3-09-cross-platform-layers.md#recommendation
[r309-sdl]: R3-09-cross-platform-layers.md#sdl-3-as-the-whole-layer
[r310-makers]: R3-10-user-interface.md#what-the-platform-makers-ask
[r310-split]: R3-10-user-interface.md#how-the-studied-emulators-divide-their-interfaces
[r310-rec]: R3-10-user-interface.md#recommendation
[r401-crates]: ../rust-stack/R4-01-rust-core-architecture.md#crates-features-and-targets
[r401-rec]: ../rust-stack/R4-01-rust-core-architecture.md#recommendation
[r33]: ../../emulators/nintendo/R1-33-skyemu.md
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[r36-core]: ../../emulators/nintendo/R1-36-azahar.md#core-and-frontend
[r42-hist]: ../../emulators/sony/R1-42-pcsx2.md#project-history-and-governance
[r65-dist]: ../../emulators/multi-system/R1-65-delta.md#host-integration
[r66-tvos]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[apl-27]: https://support.apple.com/en-us/127255
[apl-26]: https://support.apple.com/en-us/122867
[apl-ver]: https://support.apple.com/en-us/109033
[xcode]: https://developer.apple.com/support/xcode/
[rosetta]: https://developer.apple.com/documentation/apple-silicon/about-the-rosetta-translation-environment
[mac27]: https://developer.apple.com/documentation/macos-release-notes/macos-27-release-notes
[mac26]: https://developer.apple.com/documentation/macos-release-notes/macos-26-release-notes
[mojave]: https://developer.apple.com/documentation/macos-release-notes/macos-mojave-10_14-release-notes
[metal4]: https://developer.apple.com/documentation/metal/understanding-the-metal-4-core-api
[mtl4q]: https://developer.apple.com/documentation/metal/mtl4commandqueue
[hardened]: https://developer.apple.com/documentation/security/hardened-runtime
[ent-jit]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.security.cs.allow-jit
[port-jit]: https://developer.apple.com/documentation/apple-silicon/porting-just-in-time-compilers-to-apple-silicon
[notary]: https://developer.apple.com/documentation/security/notarizing-macos-software-before-distribution
[sequoia]: https://developer.apple.com/news/?id=saqachfa
[fee]: https://developer.apple.com/support/fee-waiver/
[sandbox]: https://developer.apple.com/documentation/security/app-sandbox
[sandbox-cfg]: https://developer.apple.com/documentation/xcode/configuring-the-macos-app-sandbox
[arg]: https://developer.apple.com/app-store/review/guidelines/
[catalyst]: https://developer.apple.com/documentation/uikit/mac-catalyst
[ios-on-mac]: https://developer.apple.com/documentation/apple-silicon/running-your-ios-apps-in-macos
[itunes]: https://itunes.apple.com/search
[tvos-guide]: https://developer.apple.com/library/archive/documentation/General/Conceptual/AppleTV_PG/index.html
[asc-sizes]: https://developer.apple.com/help/app-store-connect/reference/app-uploads/maximum-build-file-sizes
[bg-assets]: https://developer.apple.com/documentation/backgroundassets
[gc]: https://developer.apple.com/documentation/gamecontroller
[tv-create]: https://developer.android.com/training/tv/get-started/create
[tv-hw]: https://developer.android.com/training/tv/get-started/hardware
[tv-games]: https://developer.android.com/training/tv/games
[tv-mem]: https://developer.android.com/training/tv/playback/memory
[tv-quality]: https://developer.android.com/docs/quality-guidelines/tv-app-quality
[presentation]: https://developer.android.com/reference/android/app/Presentation
[chrome-webgpu]: https://developer.chrome.com/blog/webgpu-release
[fireos]: https://developer.amazon.com/docs/fire-tv/fire-os-overview.html
[amz-policy]: https://developer.amazon.com/docs/policy-center/understanding-content-policy
[sam-web]: https://developer.samsung.com/smarttv/develop/getting-started/creating-tv-applications.html
[sam-wasm]: https://developer.samsung.com/smarttv/develop/extension-libraries/webassembly/webassembly.html
[sam-eng]: https://developer.samsung.com/smarttv/develop/specifications/web-engine-specifications.html
[lg-web]: https://webostv.developer.lge.com/develop/specifications/web-api-and-web-engine
[lg-dev]: https://webostv.developer.lge.com/develop/getting-started/developer-mode-app
[xb-res]: https://learn.microsoft.com/en-us/previous-versions/windows/uwp/xbox-apps/system-resource-allocation
[edge-esm]: https://learn.microsoft.com/en-us/deployedge/microsoft-edge-security-browse-safer
[ms-hh-tests]: https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-guidelines-and-testcases
[ms-hh-guide]: https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-guidance
[ms-hh-cons]: https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-considerations
[ms-hh-launch]: https://learn.microsoft.com/en-us/gaming/gdk/docs/gdk-dev/pc-dev/handheld/handheld-launchers
[ms-insider]: https://learn.microsoft.com/en-us/windows-insider/release-notes/release-preview-24h2-25h2/build-26200-9807-26300-9807
[mdn-sab]: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/SharedArrayBuffer
[mdn-coi]: https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated
[mdn-coep]: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Embedder-Policy
[mdn-mem]: https://developer.mozilla.org/en-US/docs/WebAssembly/Reference/JavaScript_interface/Memory
[mdn-webgl2]: https://developer.mozilla.org/en-US/docs/Web/API/WebGL2RenderingContext
[mdn-osc]: https://developer.mozilla.org/en-US/docs/Web/API/OffscreenCanvas
[mdn-aw]: https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet
[mdn-olat]: https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency
[mdn-autoplay]: https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay
[mdn-pad]: https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API
[mdn-picker]: https://developer.mozilla.org/en-US/docs/Web/API/Window/showOpenFilePicker
[mdn-sync]: https://developer.mozilla.org/en-US/docs/Web/API/FileSystemSyncAccessHandle
[ff147]: https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/147
[wasm-feat]: https://webassembly.org/features/
[moz-webgpu]: https://mozillagfx.wordpress.com/2025/07/15/shipping-webgpu-on-windows-in-firefox-141/
[webkit26]: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
[rustc-tiers]: https://doc.rust-lang.org/rustc/platform-support.html
[rustc-darwin]: https://doc.rust-lang.org/rustc/platform-support/apple-darwin.html
[rustc-wasm]: https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html
[rust-rel]: https://doc.rust-lang.org/stable/releases.html
[wb-threads]: https://wasm-bindgen.github.io/wasm-bindgen/examples/raytrace.html
[rustwasm-sunset]: https://blog.rust-lang.org/inside-rust/2025/07/21/sunsetting-the-rustwasm-github-org/
[mvk]: https://github.com/KhronosGroup/MoltenVK/blob/5189f8de86ec365860f63bf1da736815cfaea5cd/README.md
[kk]: https://docs.mesa3d.org/drivers/kosmickrisp.html
[dol-ent]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/DolphinQt/DolphinEmu.entitlements
[ares-rel]: https://github.com/ares-emulator/ares/blob/99a40a48677075c4b6b120ef69c656fe48fbed98/.github/workflows/release.yml
[ares-build]: https://github.com/ares-emulator/ares/blob/99a40a48677075c4b6b120ef69c656fe48fbed98/.github/workflows/build.yml
[ares-148]: https://github.com/ares-emulator/ares/releases/tag/v148
[az-second]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/android/app/src/main/java/org/citra/citra_emu/display/SecondaryDisplay.kt
[az-rel]: https://github.com/azahar-emu/azahar/releases
[mds-rel]: https://github.com/rafaelvcaetano/melonds-android/releases
[sdl-list]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/src/joystick/controller_list.h
[jg-web]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-web/README.md
[teta-readme]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/README.md
[pcsx2-req]: https://pcsx2.net/docs/setup/requirements
[oe-241]: https://openemu.org/rnotes/2.4.1.html
[ra-plat]: https://www.retroarch.com/?page=platforms
[ejs-faq]: https://emulatorjs.org/docs/faq/
[v86]: https://github.com/copy/v86
[v86-how]: https://github.com/copy/v86/blob/master/docs/how-it-works.md
[los]: https://wiki.lineageos.org/devices/
[wp-ally]: https://en.wikipedia.org/w/index.php?oldid=1385002726
[wp-xally]: https://en.wikipedia.org/w/index.php?oldid=1386825038
[wp-lgo]: https://en.wikipedia.org/w/index.php?oldid=1388827016
[wp-claw]: https://en.wikipedia.org/w/index.php?oldid=1383630618
[wp-anbernic]: https://en.wikipedia.org/w/index.php?oldid=1389480361
[wp-ds]: https://en.wikipedia.org/w/index.php?oldid=1388967664
[wp-3ds]: https://en.wikipedia.org/w/index.php?oldid=1388865047
[r306-other]: R3-06-android-distribution.md#other-stores-devices-and-the-eu
[r307-hh]: R3-07-linux-platform.md#steam-deck-steamos-and-gamescope
[r308-arm]: R3-08-windows-platform.md#arm64-prism-arm64ec-and-the-rust-target
[n411]: ../rust-stack/R4-11-devices-and-ci.md
