---
title: "Windows: graphics, audio, input, signing, and ARM64"
roadmap_item: R3-08
status: approved
date: 2026-12-04
---

# Windows: graphics, audio, input, signing, and ARM64

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Graphics APIs and drivers](#graphics-apis-and-drivers)
  - [Presentation, fullscreen, and timers](#presentation-fullscreen-and-timers)
  - [HDR](#hdr)
  - [Audio](#audio)
  - [Controller APIs](#controller-apis)
  - [Controller libraries and Steam](#controller-libraries-and-steam)
  - [SmartScreen and certificates](#smartscreen-and-certificates)
  - [Artifact Signing and SignPath](#artifact-signing-and-signpath)
  - [Store, package managers, and what the emulators ship](#store-package-managers-and-what-the-emulators-ship)
  - [ARM64: Prism, Arm64EC, and the Rust target](#arm64-prism-arm64ec-and-the-rust-target)
  - [ARM64: drivers, generated code, test hardware, and audience](#arm64-drivers-generated-code-test-hardware-and-audience)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [Graphics 1: Direct3D 12 written directly](#graphics-1-direct3d-12-written-directly)
  - [Graphics 2: Vulkan as the Windows API](#graphics-2-vulkan-as-the-windows-api)
  - [Graphics 3: wgpu, with Direct3D 12 as its Windows back end](#graphics-3-wgpu-with-direct3d-12-as-its-windows-back-end)
  - [Audio 1: WASAPI written directly](#audio-1-wasapi-written-directly)
  - [Audio 2: cpal](#audio-2-cpal)
  - [Audio 3: SDL 3's audio](#audio-3-sdl-3s-audio)
  - [Input 1: GameInput](#input-1-gameinput)
  - [Input 2: XInput plus HID, through SDL 3](#input-2-xinput-plus-hid-through-sdl-3)
  - [Signing 1: Artifact Signing](#signing-1-artifact-signing)
  - [Signing 2: SignPath Foundation](#signing-2-signpath-foundation)
  - [Signing 3: a bought certificate in a cloud HSM](#signing-3-a-bought-certificate-in-a-cloud-hsm)
  - [Distribution 1: the Microsoft Store](#distribution-1-the-microsoft-store)
  - [Distribution 2: direct download and package managers](#distribution-2-direct-download-and-package-managers)
  - [ARM64 1: a native build from the first release](#arm64-1-a-native-build-from-the-first-release)
  - [ARM64 2: x64 only, under Prism](#arm64-2-x64-only-under-prism)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what Windows offers an emulator frontend and what it demands of one, on x64 and ARM64,
and how Rustalgia should sign and ship its Windows builds.

Windows offers Direct3D 12 on every Windows 11 PC, ARM64 included, and asks for a flip-model swap chain,
one stable signing identity since SmartScreen builds trust per publisher, signing keys in hardware,
and distribution outside the Microsoft Store, which bars emulators.
The evidence favours wgpu with Direct3D 12 first, SDL 3 for audio and controllers, SignPath Foundation for signing,
direct download with a winget manifest, and native ARM64 from the start; the owner decides.

Three points matter most to Rustalgia.
No signing route gives a new emulator a clean first download: EV lost its SmartScreen bypass in 2024,
and the Store's free signing is closed to emulators.
ARM64 is cheap to add, with a tier 1 Rust target and free hosted Arm runners; the cost sits in recompilers.
And the Agility SDK, the GameInput redistributable,
and the ASIO SDK raise licence questions beside GPL-3.0 that the in-box versions avoid.

## Scope

- Question: as in the Summary.
- Covered: graphics APIs and drivers, presentation and fullscreen, HDR, timers, audio output, controller input,
  code signing and SmartScreen, the Store and package managers, and Windows on ARM64.
  Left to [`R4-05`][n405], [`R4-06`][n406], [`R4-08`][n408], [`R4-11`][n411], [`R4-12`][n412], [`R3-07`, `R3-12`][ph3],
  and phase 5 ([roadmap][ph5]).
  Builds by link on the approved notes listed under [Sources](#sources),
  among them [`R1-92`][r92-hosts] and [`R2-01`][r201-host].
- Outside sources, read on 2026-12-04 under [ADR 0006][adr6] and the [register][reg]: makers' documentation;
  code of PCSX2, Dolphin, RetroArch, Mesen 2, ares, SDL, wgpu, and cpal, pinned and described at the level of parts;
  and prose of emulator sites, crate pages, certificate sellers, and package managers.
  Unregistered sources were read as prose only; the pull request proposes their register lines.
- Platform facts rest on Windows 10 and 11 to 25H2; versions of policies and libraries are given where cited.
  A Microsoft Learn page is dated, at its first citation, by the "Last updated" date it shows.
- Not examined: the paths the register closes in the repositories read; DuckStation's repository (closed);
  Microsoft's locale-free GDK path (closed) and the docs.xbox.com pages behind a confidentiality agreement;
  and RetroArch's UWP signing-certificate download.
  Blocked or refused (research log): commit look-ups for three unregistered repositories,
  so their READMEs are cited on the default branch; DuckStation's README, not read; dolphin-emu.org (403);
  Qualcomm's page (script-built).
  Nothing was built or run; every figure is a published one or a calculation from one.

## Findings

### What the approved notes already settle

Settled elsewhere: the waitable swap chain, tearing through sync interval 0, the shared-mode engine,
and wgpu's mailbox mode on Direct3D 12 ([`R2-07`][r207-hosts]); the APIs Dolphin, PCSX2,
and DuckStation ship ([`R2-05`][r205-apis]) and wgpu as the API layer
([`R2-05`, "Recommendation"][r205-rec]);
XInput's four slots, WGI's need for focus, and SDL 3 on desktops
([`R2-13`][r213-apis]; [`R2-13`, "Recommendation"][r213-rec]);
one Rust frontend on Windows ([`R3-09`][r309-rec]); the Store's emulator ban under clause 10.13.10
([`R1-24`][r124-legal]), so a Windows interface is for direct download only ([`R3-10`][r310-ask]).
Windows ARM64 builds ship from Dolphin ([`R1-17`][r17]), PPSSPP ([`R1-20`][r20]), MAME ([`R1-25`][r25]), DuckStation
([`R1-40`][r40-parts]), ares ([`R1-60`][r60-tests]), melonDS ([`R1-12`][r12]), xemu ([`R1-24`][r24]), and nullDC
([`R1-23`][r23]); not from Azahar ([`R1-13`][r13]) or PCSX2, whose v2.8.2 and nightlies to v2.9.211 list x64 assets only
([releases][p2-rels]; asset names only).
No approved note covers Windows signing or package managers.

### Graphics APIs and drivers

Microsoft presents Direct3D 12 as a lower-level API in which the application manages memory,
with lower CPU overhead and up to about 20 % better GPU efficiency than Direct3D 11,
and says Direct3D 11 "continues to be a viable option" and that 12 demands expertise in threading, synchronisation,
and resource transitions ([What is Direct3D 12][ms-d3d12], 2021-12-30).
Every Direct3D 12 driver offers at least feature level `11_0` ([feature levels][ms-fl], 2021-12-30).
The Agility SDK, from 2021, lets an application ship a newer Direct3D 12 runtime beside itself;
Windows loads the newer of that copy and its own, from Windows 10 version 1909 ([Agility SDK][db-agility]).
PCSX2 loads such a runtime from a folder beside the program, if one is there, when its Direct3D 12 device starts
([`GSDevice12.cpp`][p2-dx12], L208-L296, L311-L312; observed); whether its packages include one was not checked.

Microsoft's own OpenGL implementation is version 1.1 ([OpenGL][ms-gl], 2020-08-19).
Khronos lists Windows drivers conformant to Vulkan 1.4 from AMD (2024-12 to 2026-01), Intel
(2025-01 to 2026-05),
and NVIDIA (2024-11 to 2026-10), and Qualcomm's Adreno X2 at 1.4 (2026-04) and X1 at 1.3 (2024-10)
([Vulkan conformant products][kh-vk], as served 2026-12-04; observed, not an exhaustive count).

The studied emulators have moved towards Direct3D on Windows.
PCSX2's automatic choice picks Direct3D 12 on ARM64 and, on x64, Direct3D 12 or 11 by vendor and feature level,
with OpenGL kept only for NVIDIA cards at level `11_0`; earlier Vulkan defaults remain commented out
([`GSUtil.cpp`][p2-util], L281-L315; [`D3D.cpp`][p2-d3d], L349-L483; observed).
Comments there record broken Vulkan barriers on Intel before Xe and OpenGL far slower than Direct3D 11 on Haswell
and Broadwell ([`D3D.cpp`][p2-d3d], L436-L440; one project's comments, not vendor statements).
Dolphin's default on Windows is Direct3D 11, the first entry of its back-end list, then 12, Vulkan, and OpenGL
([`VideoBackendBase.cpp`][dol-vb], L182-L188, L200-L232; observed).

### Presentation, fullscreen, and timers

Microsoft tells applications to leave the older "blt" present model for the flip model,
and calls a flip-model borderless window "effectively equivalent or better" than exclusive fullscreen
([DXGI flip model][ms-flip], 2021-01-06).
When a flip swap chain covers the screen, or fits within the panel's scaling range, or uses an overlay plane,
the compositor hands the display to it and sleeps
("Independent Flip"), and only then does the page claim "the same efficiency as fullscreen exclusive".
Overlay planes date from Windows 8.1 and come through display-driver functions
([overlay support][ms-mpo], 2025-04-25), so whether a PC has them depends on its driver (inference).
Windows 10's Fullscreen Optimizations run games that ask for exclusive fullscreen as borderless windows,
"as good or better" on average ([Fullscreen Optimizations][db-fso], 2019).

The flip model needs at least two buffers and no multisampled swap chain, allows tearing only where reported,
and stalls the first GPU write to the back buffer until it is free, so that write is best made late
([DXGI flip model][ms-flip]): an emulator draws the console frame off-screen and scales it in last (inference).
Variable refresh needs the tearing flag at creation, resize, and present, with sync interval 0
([variable refresh][ms-vrr], 2021-01-06).
Dolphin uses flip-discard with tearing when vsync is off, and can request DXGI's exclusive fullscreen,
in which it drops the tearing flag ([`SwapChain.cpp`][dol-swap], L82-L145, L263-L305; observed);
PCSX2 keeps an optional exclusive mode, in which its mailbox mode falls back to FIFO because it tears there
([`GSDevice12.cpp`][p2-dx12], L1089-L1093, L1137-L1200, L1470-L1472; observed).
wgpu 31.0.1's Direct3D 12 surface creates a flip-discard swap chain with the tearing flag where reported
and a frame-latency waitable object, and presents its immediate mode with tearing at sync interval 0
([`swapchain.rs`][wgpu-sc], L60-L95; [`mod.rs`][wgpu-d12], L1134-L1161, L1326-L1333; observed).

Timers changed under frame limiters:
from Windows 10 version 2004 a process's timer-resolution request no longer sets the global resolution,
and from Windows 11 a process whose window is occluded, minimised,
or otherwise invisible or inaudible to the user is not guaranteed more than the default
([`timeBeginPeriod`][ms-timer], 2024-02-22).
A high-resolution waitable timer exists from Windows 10 version 1803
([`CreateWaitableTimerExW`][ms-wtimer], 2022-06-16).
A limiter that sleeps on that timer, or waits on the swap chain, does not depend on the global setting (inference).

### HDR

With Advanced Color on, Windows composes in FP16 scRGB; HDR displays work from Windows 10 1709,
with driver support from WDDM 2.7 (Windows 10 2004) on AMD Polaris, NVIDIA Pascal, selected Intel Ice Lake, or newer
([HDR and Advanced Color][ms-hdr], 2022-10-18).
A flip swap chain may present FP16 scRGB, for every display at double the bandwidth, or 10-bit HDR10,
only on an HDR display and without alpha blending.
A Win32 application gets no event when the display changes and checks each frame.
Windows scales SDR content to the user's reference white level only when the OS composes it from a separate surface;
an application that draws SDR content into its own HDR surface applies that level itself
([same page][ms-hdr]),
as an emulator drawing menus into its swap chain would have to (inference). wgpu 31.0.1 offers FP16 scRGB
and 10-bit HDR10 surfaces on Direct3D 12 and leaves to the application whether the display shows HDR
([`swapchain.rs`][wgpu-sc], L144-L184; observed).
Dolphin offers HDR as an option, switching to FP16 scRGB when the swap chain supports HDR10 colour,
and otherwise stays SDR ([`SwapChain.cpp`][dol-swap], L153-L180; observed); PCSX2's Direct3D 12 swap chain is 8-bit only
([`GSDevice12.cpp`][p2-dx12], L1122; observed).

### Audio

Windows 10 and later render with 10 ms buffers unless an application asks for less,
and then every application on that endpoint and mode moves to the smaller size; small buffers need the OEM's driver
(the in-box HD Audio driver allows 128 to 480 samples, 2.66 to 10 ms at 48 kHz)
and cost power, so an application that does not need them should not ask ([low latency audio][ms-lla], 2024-12-13).
[`IAudioClient3`][ms-iac3] (2024-02-22) opens a shared stream at a chosen period within the engine's range.
Microsoft's advice is to "Evaluate shared-mode low-period streams before committing to exclusive mode
unless you have a hard requirement for bit-exact output or custom sample rates"; exclusive streams silence other audio,
can be disabled by the user, and need a shared fallback ([exclusive-mode streams][ms-excl], 2021-06-14).
Before opening a shared stream a client can read the engine's mix format and test whether a format is supported
([`IAudioClient::Initialize`][ms-init], 2021-10-13),
so a console's 32 kHz output meets a resampler, the emulator's or the engine's (inference; [`R2-06`][r206-out]).

cubeb, Mozilla's ISC-licensed library with Rust bindings, names WASAPI its first-tier Windows back end
([cubeb README][cubeb], default branch);
PCSX2 defaults to it ([`R1-42`][r42-audio]), and so does Dolphin, which also has its own WASAPI back end
([`AudioCommon.cpp`][dol-ac], L95-L134; observed)
that opens an exclusive stream and fails without 16-bit 48 kHz support
([`WASAPIStream.cpp`][dol-wasapi], L224-L266; observed).
RetroArch's WASAPI driver defaults to shared mode
([`config.def.h`][ra-cfg], L1548-L1553; observed); DuckStation offers cubeb, SDL, and XAudio2 ([`R1-40`][r40-audio]).

cpal 0.18.2 uses WASAPI by default, with ASIO optional through Steinberg's SDK, which its build script downloads
([cpal README][cpal-readme], L29, L54-L97; observed).
It opens every WASAPI stream in shared mode through the older initialise call,
with event wakeups and the engine converting format and rate; the callback period is always the engine's default,
and an optional feature registers the audio thread with the multimedia scheduler
([`device.rs`][cpal-dev], L61-L63, L650-L712, L905-L945; [`stream.rs`][cpal-str], L686-L823; observed).
Version 0.18.0 added rerouting of default streams and hardware latency in timestamps
(0.18.2 stopped reporting the change on WASAPI: [`R4-06`][p406-cpal]),
and 0.18.2 fixed reported buffer sizes; no entry names exclusive mode or `IAudioClient3`
([cpal changelog][cpal-log], L91, L135, L151, L252-L254; searched both terms).
SDL 3.4.22 also opens shared streams,
but asks `IAudioClient3` for the period nearest its buffer size within the engine's range, falls back to the older call,
and registers its thread with the multimedia scheduler ([`SDL_wasapi.c`][sdl-wasapi], L686-L831, L933-L936; observed).

### Controller APIs

| API | Pads | Trigger motors | Motion | Focus | Ships |
|---|---|---|---|---|---|
| XInput 1.4 | four, fixed by port | no | no | no rule stated | in the box |
| DirectInput | any HID; Xbox triggers merged | no | no | not stated | in the box, legacy |
| Raw Input | any HID, raw | own reports (inference) | own parsing (inference) | background opt-in | in the box |
| WGI | Xbox pads, raw controllers | Xbox One | no | needs focus | in the box, Windows 10 on |
| GameInput | no fixed slots (inference) | yes | yes | focus by default; background opt-in | in the box at API 0 |

Sources by row: [XInput][ms-xi] and [versions][ms-xiv]; [XInput and DirectInput][ms-xidi]
(all three 2025-07-14);
[Raw Input][ms-raw]; WGI [gamepad][ms-wgi-pad] and [raw controller][ms-wgi-raw] pages
(both 2022-10-20), with [gilrs][gilrs] on focus; GameInput [porting guide][gi-port] and [FAQ][gi-faq].
The motion and trigger cells for XInput and WGI are inferences from each page's full list of inputs and outputs.

Through DirectInput an Xbox pad loses vibration and "The left and right trigger buttons will act as a single button,
not independently"; every XInput pad also appears under DirectInput, so an application using both removes the duplicates
([XInput and DirectInput][ms-xidi]),
as Mesen 2 does by device identifier ([`DirectInputManager.cpp`][mes-di], L62-L78; observed).
Raw Input delivers nothing until the application registers a device class,
and interpreting the data may need the device's information from Windows ([Raw Input][ms-raw], 2026-03-18).
Dolphin's WGI back end drives all four motors of Xbox One pads ([`WGInput.cpp`][dol-wgi], L79-L83; observed).

GameInput is Microsoft's current API: its archived overview calls it "a functional superset" of the older ones,
reaching from fixed-format gamepad state to low-level raw device access,
and says "Use the GameInput API for all new code" ([overview][gi-learn], 2026-12-02; the maker's claim).
It needs Windows 10 19H1 or later; API version 0 ships in the Windows SDK and later versions in a package,
and PC games are told to bundle its redistributable, an installer or from 4.0 a DLL beside the program
([with NuGet][gi-nuget]).
Version 4.1.315 (2026-11-23) is current; its notes add native ARM and DualSense motion in 3.3 and Switch Pro pads in 4.0
([package page][gi-pkg]; observed).
Headers and static library are MIT from 3.5,
but the runtime's licence binds distributors to impose terms protecting Microsoft on end users, to indemnify Microsoft,
and to keep the code from any licence requiring source disclosure, and allows usage data to be sent to Microsoft
([licence][gi-lic], sections 2 and 4; [repository][gi-repo]; secondary: an evidence gatherer's reading,
since on re-reading the prose filter kept only the section headings, distributable code, scope, and data).
No Rust crate for it was found (crates.io searched for "gameinput"),
and the windows crate 0.101.0 has no feature named for it
([windows crate][win-crate]; its broader gaming feature was not checked).

### Controller libraries and Steam

SDL 3.4.22 orders its Windows drivers HIDAPI first, then GameInput, Raw Input, XInput with DirectInput, and WGI
([`SDL_joystick.c`][sdl-joy], L51-L72; observed).
On desktop Windows its defaults leave GameInput, Raw Input, and WGI off and XInput and DirectInput on
([GameInput][sdl-h-gi]; [Raw Input][sdl-h-raw]; [WGI][sdl-h-wgi]; [XInput][sdl-h-xi]; [DirectInput][sdl-h-di]),
HIDAPI off for Xbox pads and on for PlayStation 5 and Switch pads
([Xbox][sdl-h-xbox]; [PS5][sdl-h-ps5]; [Switch][sdl-h-sw]), and background joystick events off ([background][sdl-h-bg]).
Its PS5 driver reads the touchpad and the motion sensors at 250 Hz over USB and 1000 Hz over Bluetooth
([`SDL_hidapi_ps5.c`][sdl-ps5], L845-L864; observed);
trigger rumble works only on Xbox One pads ([trigger rumble][sdl-trig]).
Its GameInput driver leaves force-feedback
and non-gamepad devices to DirectInput "to possibly avoid bugs and/or regressions"
([`SDL_gameinputjoystick.cpp`][sdl-gi], L247-L263; observed).
SDL publishes Windows builds for x64, x86, and arm64 (release asset names; nothing downloaded).

gilrs 0.11.2 uses WGI on Windows, or XInput by a feature;
WGI "requires an in focus window to be associated with the process to receive events" ([gilrs][gilrs]),
so a gilrs frontend loses pads in the background (inference). winit 0.30.13 marks gamepad events unsupported everywhere
([`FEATURES.md`][winit-feat], L114-L116).
Steam's overlay hooks XInput, DirectInput, Raw Input, and WGI and injects a virtual Xbox pad,
so a PlayStation pad's touchpad and gyroscope collapse onto Xbox inputs unless the game uses the Steam Input API;
about a quarter of controller sessions on Steam in 2020 used Steam Input ([Steam Input emulation][steam-emu]).
No published measurement of the latency each Windows input API adds was found
(searched the XInput, Raw Input, WGI, and GameInput pages for latency and timing figures).

### SmartScreen and certificates

SmartScreen weighs publisher reputation and file reputation; an unsigned file starts at zero with every version,
and reputation carries across versions only under one signing identity ([SmartScreen reputation][ms-ss], 2026-05-06).
An unsigned or self-signed download shows "Windows protected your PC" and needs "Run anyway";
an OV or EV signature still shows an "unrecognized" warning but names the publisher; a Store app shows none.
"There is no exact threshold, but it can take several weeks and hundreds of clean installs from a wide audience,"
and there is no consumer submission for review ([same page][ms-ss]).
"EV certificates no longer bypass SmartScreen" ([same page][ms-ss]); "That behavior was removed in 2024"
([code signing options][ms-cs], 2026-11-10).
On Windows 11, Smart App Control blocks unsigned files that lack positive reputation, for every executable,
not only downloads ([SmartScreen reputation][ms-ss]).

Since 2023-06-01 every publicly trusted code-signing key, OV as well as EV, is generated and used in a hardware module:
the subscriber's own, a cloud key service, or a signing service;
certificates issued from 2026-03-01 last at most 460 days
([CA/Browser Forum requirements][cabf], 3.11.0, section 6.2.7.4 and the change table).
A certificate goes to a natural person or a legal entity
([same][cabf], definitions),
so a key exported as a file into a CI secret is no longer issued,
and a project with no legal entity cannot hold one in its own name (inference).
Prices listed on 2026-12-04 were these.
SSL.com charges USD 129 for one year of OV or individual
(USD 96.75 a year on a five-year term)
and USD 349 for EV, plus a USD 379 token or a cloud signing subscription
([SSL.com OV][ssl-ov]; [IV][ssl-iv]; [EV][ssl-ev]).
Certum's open-source set, naming a natural person, costs EUR 69 with card and reader, shown
as the gross price ([Certum][certum]).
Microsoft gives USD 150 to 300 a year for OV and USD 400 or more for EV ([code signing options][ms-cs]).

### Artifact Signing and SignPath

Artifact Signing, formerly Trusted Signing, is Microsoft's managed service:
keys stay in FIPS 140-3 level 3 HSMs and only a digest leaves the build machine
([overview][as-ov], 2026-05-12);
certificates "are renewed daily and are valid for only 72 hours", so every signature needs a timestamp
([certificate management][as-cert], 2026-11-24).
"Artifact Signing doesn't issue Extended Validation (EV) certificates", the subject is the validated legal name,
free and trial subscriptions are excluded, and signing stops if identity validation lapses ([FAQ][as-faq], 2026-11-20).
Organisations qualify in the United States, Canada, the EU, the UK, and eight further countries,
but "Individual developers must be located in the United States or Canada"; validation takes 1 to 30 business days,
and the certificate shows the holder's city, state, and country ([quickstart][as-qs], 2026-05-21).
Microsoft's [code signing options][ms-cs] lists only the first four for organisations, a disagreement between its pages.
The price starts at USD 9.99 a month
([SmartScreen reputation][ms-ss]),
USD 119.88 a year (calculated); Azure's [price page][as-price] loads its figures by script and showed none.
Microsoft calls it its recommended service outside the Store ([code signing options][ms-cs]).

SignPath Foundation signs open-source projects at no cost,
and "SignPath Foundation is the publisher of the OSS project": the certificate names SignPath
([terms][sp-terms], marked draft, undated).
A project needs an OSI-approved licence without commercial dual licensing,
no proprietary components beyond system libraries as GPL-3.0 section 1 defines them, active maintenance,
a prior release, and verifiable reputation for downloadable executables; its team uses multi-factor sign-in,
reviews every outside change, and approves each signing, and its site carries a "Code signing policy" section.
It bars software with "features designed to identify or exploit security vulnerabilities
or circumvent security measures of their execution environment",
and may end service without prior notice and revoke the certificate retroactively;
its decision to accept a project has "no independent arbitration mechanism" ([terms][sp-terms]).
Its list of 332 projects includes three console or computer emulators, Gopher64, Amiberry, and Spectral
([projects][sp-proj]; counted).
Microsoft points open-source projects to SignPath ([code signing options][ms-cs]).

### Store, package managers, and what the emulators ship

Store Policies 7.20 bar emulators ([`R1-24`][r124-legal]; [Store Policies][store], 10.13.10, 2026-09-15).
The Store re-signs MSIX packages for free with no SmartScreen warning
([code signing options][ms-cs]), which an emulator cannot use (inference).
RetroArch, under its Xbox entry, says it has no official retail version
and no involvement with derivative builds on the Microsoft Store ([RetroArch platforms][ra-plat]).

A winget submission is a pull request of a manifest, scanned and reviewed by a moderator,
whose installer is an HTTPS address on the publisher's own release location, pinned by SHA-256,
and installable without interaction ([winget submission][wg-repo], 2026-03-24);
signing is not among the stated expectations, and the policies, version 1.0, hold no clause on emulators
([winget policies][wg-pol], 2026-08-30; both searched).
Scoop's Games bucket takes open-source and freeware games and tools ([Scoop Games README][scoop]).
Chocolatey's community packages are moderated for their scripts and download origin, not the software's safety
([Chocolatey moderation][choco-mod]);
third parties maintain the Dolphin, PCSX2, and RetroArch packages
([dolphin][choco-dol]; [pcsx2][choco-p2]; [retroarch][choco-ra]; observed).

PCSX2's Windows workflow has no signing step and its release workflow signs only macOS
([`windows_build_qt.yml`][p2-wb], searched; [`release_cut_new.yml`][p2-rel], L148-L173; observed);
its stable release v2.8.2 ships Windows x64 as an installer and a 7z archive, and its nightlies as the archive only,
with no ARM64 build in either ([releases][p2-rels]; asset names only), so its Windows binaries are unsigned
(inference from the workflows).
ares signs optionally in CI from a certificate file kept in repository secrets
([`build.yml`][ar-build], L89-L99; [`push.yml`][ar-push], L12-L16; observed);
whether its binaries carry a signature was not checked, since that needs a download.
Dolphin's updater checks a manifest signed with the project's own Ed25519 key, then each file's hash
([`UpdaterCommon.cpp`][dol-upd], L150-L176, L246-L301; observed).
DuckStation offers an installer and a portable archive
([DuckStation downloads][ds-dl]); RetroArch offers installers and 7z archives ([RetroArch platforms][ra-plat]).

### ARM64: Prism, Arm64EC, and the Rust target

Windows 11 on Arm runs x86 and x64 applications through Prism, included from 24H2,
which compiles blocks to Arm64 as they run and caches them per module;
kernel drivers are not emulated and must be native
([how emulation works][ms-prism], 2025-11-07; [add Arm support][ms-addarm], 2025-11-07).
From 24H2 Prism supports AVX, AVX2, BMI, FMA, F16C, and related extensions;
per-application settings trade speed for strict self-modifying-code handling, multi-core ordering,
and full x87 precision ([compatibility troubleshooter][ms-compat], 2025-12-05).
No Microsoft page read gives a speed figure for Prism
(five Windows on Arm pages searched);
native builds give "the best performance, responsiveness, and battery life" ([overview][ms-armov], 2026-06-25).
An x64 emulator with its own recompiler is the worst case, since Prism re-translates every block it writes (inference).

Arm64EC runs natively inside an x64 process, on Windows 11 only, follows x64 conventions,
and cannot mix with classic Arm64 code in one process
([Arm64EC][ms-ec], 2026-03-25);
registers `x13`, `x14`, `x23`, `x24`, `x28`, and `v16` to `v31` "have no representation and, thus,
can't be used in Arm64EC" ([Arm64EC ABI][ms-ecabi], 2025-11-07),
5 general and 16 vector registers fewer for a recompiler (calculated).
Rust 1.91 "promotes the aarch64-pc-windows-msvc target to Tier 1 support"
([Rust 1.91.0][rust-191], 2025-10-30),
with host tools ([platform support][rustc-tiers]); arm64ec-pc-windows-msvc is tier 2 without host tools
([Arm64EC target][rustc-ec]).
Wasmtime, Cranelift's home project, rates its own support for aarch64-pc-windows-msvc tier 3,
lacking CI testing and a full-time maintainer, and Cranelift's use outside Wasmtime tier 3 as well
([`stability-tiers.md`][wt-tiers], L108-L117, L133, L142-L148);
rustc_codegen_cranelift does not support the target ([`R2-01`][r201-gen]),
and corosensei's README omits it ([`R2-03`][r203-rust]).

### ARM64: drivers, generated code, test hardware, and audience

Windows 11 requires a DirectX 12 GPU with a WDDM 2.0 driver
([Windows 11 requirements][ms-w11req], 2026-07-14), so every Windows 11 Arm PC has Direct3D 12 (inference).
Qualcomm's own Vulkan drivers are conformant
(Adreno X1 at 1.3, X2 at 1.4);
the OpenGL list has no Adreno entry on Windows ([Vulkan][kh-vk]; [OpenGL][kh-gl]; observed).
Microsoft's compatibility pack maps OpenGL 3.3 and Vulkan 1.2 onto Direct3D 12 where no native driver exists
([Store listing][ms-pack], updated 2026-09-02; [announcement][db-pack]).
Windows 11 25H2 lists only the Snapdragon X family for new Qualcomm devices
([25H2 processors][ms-qc25], 2026-10-02); MAME's Arm64 build needs Armv8.2-A ([MAME release][mame-rel]).

Dolphin uses one ARM64 recompiler on every Arm host
(inference from its host list);
on Windows it allocates its code region writable and executable at once
and flushes the instruction cache through the Windows call
([`MemoryUtil.cpp`][dol-mem], L13-L45, L96-L125; [`Arm64Emitter.cpp`][dol-a64], L136-L170; observed),
as Microsoft tells programs that generate or modify code to do ([`FlushInstructionCache`][ms-flush], 2024-02-22).
GitHub's hosted Windows 11 Arm runners have 4 processors and 16 GB, with no GPU stated
([hosted runners][gh-run]; public repositories only: [`R4-11`][r411-hosted]),
and as standard runners are free in public repositories ([Actions billing][gh-bill]); SDL builds an ARM64 job on one
([`create-test-plan.py`][sdl-ci], L148; observed).

PPSSPP has shipped its ARM64 build as a ZIP only since 1.12.3
([PPSSPP downloads][pp-dl]; observed), and says x86 builds pay a translation penalty there ([PPSSPP FAQ][pp-faq]).
MAME 0.289 counted 22,062 Arm64 and 269,734 x64 Windows downloads on 2026-12-04
([MAME release][mame-rel]; observed),
about 7.6 % Arm64 (calculated); this is one release of one emulator, counting downloads, not users.
PCSX2's requirements name x86-64 CPUs, or Apple M-series under Rosetta 2, and say nothing of Windows on Arm
([PCSX2 requirements][p2-req]; searched).
The Store installs an Arm64 package where one exists, and a download page detects Arm through client hints
([overview][ms-armov]; [add Arm support][ms-addarm]).

### Legal risks

These are findings, not legal advice.

- **Agility SDK:** a Microsoft binary under Microsoft's terms, which PCSX2 loads if placed beside it;
  a copy shipped beside a GPL-3.0 program is not plainly a "System Library" under section 1, while the in-box runtime is
  (inference; the SDK's licence was not read).
- **GameInput redistributable:** its terms ask the distributor to bind end users, indemnify Microsoft,
  and keep the code from copyleft, and permit data collection
  ([licence][gi-lic]; secondary, as above); relying on the in-box API 0 avoids the question (inference).
- **ASIO:** cpal's optional ASIO back end downloads Steinberg's SDK at build time
  ([cpal README][cpal-readme]), whose licence this note did not read; enabling it waits on that reading.
- **SignPath:** SignPath is the legal publisher and may revoke retroactively,
  so a breach of its terms could turn shipped builds untrusted; a feature read as circumventing security,
  such as decrypting console media, risks the "No hacking tools" clause ([terms][sp-terms]; inference on the example).

## Options and trade-offs

Six choices follow, each with its options; the Recommendation answers all six.

### Graphics 1: Direct3D 12 written directly

- **What:** a Windows renderer on Direct3D 12 and DXGI, beside other APIs on other hosts.
- **Costs:** a second renderer to keep, and the expertise Microsoft warns of ([What is Direct3D 12][ms-d3d12]).
- **Gains:** full control of flip model, tearing, waitable latency, and HDR; a driver on every Windows 11 PC.
- **Used by:** PCSX2's default where the feature level allows ([`GSUtil.cpp`][p2-util]);
  Dolphin as its second Direct3D back end.

### Graphics 2: Vulkan as the Windows API

- **What:** one Vulkan renderer on Windows, Linux, and Android.
- **Costs:** quality varies by vendor, and PCSX2 moved its defaults away from Vulkan ([`D3D.cpp`][p2-d3d]);
  HDR and overlay planes go through each driver's own path, not the DXGI rules above (inference).
- **Gains:** one API across hosts; conformant drivers from all four GPU makers, Qualcomm included ([Khronos][kh-vk]).
- **Used by:** Dolphin, PCSX2, and DuckStation as an option ([`R2-05`][r205-apis]).

### Graphics 3: wgpu, with Direct3D 12 as its Windows back end

- **What:** the layer [`R2-05`][r205-rec] recommends, with Direct3D 12 by default and Vulkan as the alternative.
- **Costs:** mailbox only on Direct3D 12 ([`R2-07`][r207-hosts]);
  the display's HDR state and SDR white level are left to Rustalgia ([`swapchain.rs`][wgpu-sc]).
- **Gains:** one renderer for every host, with both Windows APIs behind it; flip-discard, tearing,
  and a frame-latency waitable object already in its Direct3D 12 surface ([`mod.rs`][wgpu-d12]).
- **Used by:** Lazuli, on Direct3D 12 and Vulkan ([`R2-05`][r205-apis]).

### Audio 1: WASAPI written directly

- **What:** Rustalgia's own WASAPI output, with `IAudioClient3` periods and exclusive mode as options.
- **Costs:** Windows-only code; small periods depend on the OEM driver and cost battery
  ([low latency audio][ms-lla]);
  exclusive mode silences other sound and limits formats ([`WASAPIStream.cpp`][dol-wasapi]).
- **Gains:** the lowest latency Windows offers, without exclusive mode ([`IAudioClient3`][ms-iac3]).
- **Used by:** Dolphin and RetroArch, as one back end among several.

### Audio 2: cpal

- **What:** the Rust crate in [`R3-09`'s crate table][r309-crates], over shared-mode WASAPI.
- **Costs:** the engine's default period always, and no exclusive mode ([`device.rs`][cpal-dev]).
- **Gains:** one Rust API on every host; automatic rerouting and hardware-latency timestamps from 0.18.0
  ([cpal changelog][cpal-log], L252-L254).
- **Used by:** TetaNES ([`R3-09`][r309-emus]); PCSX2 and Dolphin use cubeb, a C library of the same kind
  ([`AudioCommon.cpp`][dol-ac]; [`R1-42`][r42-audio]).

### Audio 3: SDL 3's audio

- **What:** SDL 3's audio streams, over shared-mode WASAPI with `IAudioClient3` periods.
- **Costs:** a C dependency, already present if SDL 3 reads the pads.
- **Gains:** periods below the engine default where the driver allows ([`SDL_wasapi.c`][sdl-wasapi]),
  and the fill reading and rate ratio [`R2-06`][r206-out] finds in SDL 3 alone.
- **Used by:** ares, and PCSX2 and DuckStation as one back end ([`R3-09`][r309-emus]).

### Input 1: GameInput

- **What:** Microsoft's current API, through bindings Rustalgia writes.
- **Costs:** no Rust crate; current features need a redistributable under Microsoft's terms ([licence][gi-lic]);
  SDL keeps it off on desktop and passes some devices back to DirectInput ([`SDL_gameinputjoystick.cpp`][sdl-gi]).
- **Gains:** no fixed slots, trigger motors, motion sensors, raw device access ([overview][gi-learn]),
  and device support updated through Windows ([FAQ][gi-faq]).
- **Used by:** SDL on GDK platforms by default ([GameInput hint][sdl-h-gi]); no studied emulator.

### Input 2: XInput plus HID, through SDL 3

- **What:** SDL 3's defaults: XInput for Xbox pads, HIDAPI for PlayStation and Switch pads
  ([PS5][sdl-h-ps5]; [Switch][sdl-h-sw]).
- **Costs:** a C dependency; four slots and no trigger motors for Xbox pads read through XInput ([XInput][ms-xi]);
  Steam's virtual pad hides extras ([Steam Input emulation][steam-emu]).
- **Gains:** motion and touchpad on PlayStation pads ([`SDL_hidapi_ps5.c`][sdl-ps5]); one library on every desktop
  ([`R2-13`][r213-rec]).
- **Used by:** PCSX2 since 2.0 ([`R3-09`][r309-pcsx2]); ares for pads on Windows ([input listing][ares-in]; observed).

### Signing 1: Artifact Signing

- **What:** Microsoft's managed service, signing from CI with no token.
- **Costs:** from USD 119.88 a year at the starting price (calculated); individuals only in the United States or Canada;
  ID checks, renewed validation, and the holder's name and city on every binary ([quickstart][as-qs]).
- **Gains:** no key to guard; one durable identity over daily certificates; Microsoft's recommended route.
- **Used by:** no studied emulator, as far as the files read show.

### Signing 2: SignPath Foundation

- **What:** free open-source signing in SignPath's name, with build-from-source and per-release approval.
- **Costs:** SignPath, not Rustalgia, is the publisher; revocation at its discretion;
  a prior release and reputation first; a published signing policy and team rules ([terms][sp-terms]).
- **Gains:** no cost, no legal entity needed, and rules that match good release practice (inference).
- **Used by:** Gopher64, Amiberry, and Spectral ([projects][sp-proj]).

### Signing 3: a bought certificate in a cloud HSM

- **What:** an OV or individual certificate from a CA, held in a token or a cloud key service.
- **Costs:** USD 129 for one year, USD 96.75 a year over five, plus key storage
  ([SSL.com OV][ssl-ov]),
  or EUR 69 for Certum's card, which a hosted CI runner cannot hold (inference); EV adds cost and no SmartScreen benefit
  ([SmartScreen reputation][ms-ss]).
- **Gains:** the owner's or an entity's own name.
- **Used by:** no studied emulator; ares's optional CI step signs from a certificate file in secrets
  ([`build.yml`][ar-build]), a form no longer issued for new keys (inference).

### Distribution 1: the Microsoft Store

- **What:** an MSIX package re-signed by Microsoft.
- **Costs:** barred by 10.13.10 ([`R1-24`][r124-legal]).
- **Gains:** none available to an emulator.
- **Used by:** derivative RetroArch builds on the Xbox side of the Store, which RetroArch disclaims
  ([RetroArch platforms][ra-plat]).

### Distribution 2: direct download and package managers

- **What:** a signed installer and portable archive per architecture from the project's release page, with winget,
  Scoop, and Chocolatey pointing at them.
- **Costs:** SmartScreen warnings until reputation builds; an updater of Rustalgia's own.
- **Gains:** full control; hash-pinned manifests ([winget submission][wg-repo]).
- **Used by:** the studied Windows emulators; DuckStation, RetroArch, and PCSX2's stable release offer both forms.

### ARM64 1: a native build from the first release

- **What:** aarch64-pc-windows-msvc beside x64, as one more CI job on a hosted Arm runner.
- **Costs:** a second artefact to test; recompilers need a Windows ARM64 host layer, and Wasmtime,
  Cranelift's home project, rates the target tier 3 ([`stability-tiers.md`][wt-tiers]).
- **Gains:** full speed and battery life for about one download in thirteen (MAME's share, calculated).
- **Used by:** Dolphin, PPSSPP, MAME, DuckStation, ares, melonDS, and xemu.

### ARM64 2: x64 only, under Prism

- **What:** ship x64 and let Prism translate it.
- **Costs:** an unmeasured penalty, worst for a recompiler; no x64 kernel drivers ([how emulation works][ms-prism]).
- **Gains:** one Windows build.
- **Used by:** PCSX2 ([PCSX2 requirements][p2-req]).

### Recommendation

The evidence favours these, for the owner to decide, as the pull request lists:

- **Graphics:** Graphics 3, wgpu with Direct3D 12 first and Vulkan second, borderless through flip-discard,
  and no OpenGL.
  Direct3D 12 is on every Windows 11 PC, Arm included;
  PCSX2 moved its defaults to Direct3D for every vendor and level it names but NVIDIA at `11_0`;
  and wgpu already meets the DXGI rules with one renderer for all hosts, as [`R2-05`][r205-rec] recommends.
- **Audio:** Audio 3, SDL 3's audio, since it reaches `IAudioClient3` periods that cpal does not,
  SDL 3 is already in for input, and [`R3-09`][r309-impl] leans the same way for desktop audio;
  Audio 2 if [`R4-06`][n406] picks the Rust crates; exclusive mode only as an option with a shared fallback; ASIO off.
- **Input:** Input 2, SDL 3 at its defaults, as [`R2-13`][r213-rec] chose,
  revisiting GameInput when SDL turns it on for desktop Windows; GameInput offers the most,
  but has no Rust binding and its runtime's terms sit poorly with GPL-3.0.
- **Signing:** Signing 2, SignPath Foundation, once the first releases have some standing,
  since it costs nothing and needs no legal entity; Signing 1 if the owner,
  eligible as an individual or an organisation, wants the project's own name; Signing 3 last.
  Keep one identity from the first signed release.
- **Distribution:** Distribution 2: an installer and a ZIP per architecture, a winget manifest,
  and updates checked against a manifest signed with the project's own key, as Dolphin does.
- **ARM64:** ARM64 1, native from the first release, as classic Arm64;
  Arm64EC suits existing x64 programs moving to Arm step by step, or that load x64 dependencies or plug-ins
  (inference from [Arm64EC][ms-ec]).

## Implications for Rustalgia

- **Graphics libraries ([`R4-05`][n405]):** wgpu's Direct3D 12 surface meets the flip-model rules,
  so the work left is Rustalgia's own:
  reading the display's HDR state and applying the SDR white level to menus drawn into an HDR surface
  ([HDR](#hdr); [Graphics 3](#graphics-3-wgpu-with-direct3d-12-as-its-windows-back-end)).
- **Audio, window, and input libraries ([`R4-06`][n406]):** weigh SDL 3's `IAudioClient3` periods against cpal's engine
  default beside [`R2-06`][r206-out]'s criteria ([Audio](#audio)); prefer SDL 3 to gilrs on Windows, since WGI needs
  focus and gilrs lists no motion sensors ([`R2-13`][r213-rec]); record SDL's hint values in the settings snapshot, so a
  bug report names the path that read the pad ([Controller libraries](#controller-libraries-and-steam)).
- **Cross-platform layer ([`R3-09`][r309-rec]):** the one Rust frontend holds on Windows with no native shell;
  frame limiting waits on the high-resolution timer
  or the swap chain ([Presentation](#presentation-fullscreen-and-timers)).
- **CI matrix and recompilers ([`R4-11`][n411]; [`R4-08`][n408]):** a windows-11-arm job from the start;
  rendering tests on Adreno need a device of the project's own, since hosted runners state no GPU;
  Cranelift and corosensei are tested on that runner before use;
  and recompilers keep a small per-host layer for executable memory and instruction-cache flushes, as Dolphin does
  ([ARM64 drivers](#arm64-drivers-generated-code-test-hardware-and-audience)).
- **Release engineering ([`R4-12`][n412]):** remote signing through a service or cloud key,
  a timestamp on every signature, product name and version on every binary, approval per release,
  a code signing policy and privacy statement, and per-architecture installers and archives at an HTTPS release location
  ([Artifact Signing and SignPath](#artifact-signing-and-signpath)).
- **Dependency licences ([`R0-03`][r03-deps]; [`R4-13`][n413]):** no bundled Agility SDK, GameInput redistributable,
  or ASIO SDK until each licence is read against GPL-3.0; the in-box versions need nothing
  ([Legal risks](#legal-risks)).

## Open questions

- How much latency do XInput, WGI, Raw Input, GameInput, and SDL's HID path each add on one pad?
  No published measurement was found;
  a phase 5 spike ([roadmap][ph5]) can measure it with a camera
  or photodiode rig of the kind [`R2-07`][r207-method] calls for.
- Do Cranelift and corosensei work on aarch64-pc-windows-msvc, and how fast is Cranelift's code there?
  Only a run answers it: a job on the hosted Arm runner, planned under [`R4-11`][n411] and run in phase 5.
- Does turning on SDL's GameInput driver change device coverage or latency on desktop Windows?
  Only a run answers it, in phase 5 ([roadmap][ph5]).

## Sources

Every outside source was read on 2026-12-04; a commit, version, or page date fixes it.
The approved notes were read at commit `2925a48`.

- Notes of this repository: [`R0-03`][r03-deps], [`R1-92`][r92-hosts], [`R2-01`][r201-gen], [`R2-03`][r203-rust],
  [`R2-05`][r205-rec], [`R2-06`][r206-out], [`R2-07`][r207-hosts], [`R2-13`][r213-rec], [`R3-09`][r309-rec],
  [`R3-10`][r310-ask], the surveys [`R1-12`][r12], [`R1-13`][r13], [`R1-17`][r17], [`R1-20`][r20], [`R1-23`][r23],
  [`R1-24`][r124-legal], and [`R1-25`][r25], and the studies of [DuckStation][r40-parts], [PCSX2][r42-audio],
  [Dolphin][r53-hist], [Mesen][r61], and [ares][r60-tests].
- Microsoft, graphics and timers: [What is Direct3D 12][ms-d3d12], [feature levels][ms-fl], [flip model][ms-flip],
  [variable refresh][ms-vrr], [HDR][ms-hdr], [OpenGL][ms-gl], [overlay support][ms-mpo], [`timeBeginPeriod`][ms-timer],
  [`CreateWaitableTimerExW`][ms-wtimer]; DirectX Developer Blog, [Agility SDK][db-agility],
  [Fullscreen Optimizations][db-fso], and [compatibility pack][db-pack].
- Microsoft, audio: [low latency audio][ms-lla], [`IAudioClient3`][ms-iac3], [exclusive-mode streams][ms-excl],
  [`IAudioClient::Initialize`][ms-init].
- Microsoft, input: [XInput][ms-xi], [XInput versions][ms-xiv], [XInput and DirectInput][ms-xidi], [Raw Input][ms-raw],
  WGI [gamepad][ms-wgi-pad] and [raw controller][ms-wgi-raw], GameInput [overview][gi-learn] (archived), [FAQ][gi-faq],
  [NuGet][gi-nuget], and [porting][gi-port] pages, [Microsoft.GameInput][gi-pkg] 4.1.315 and its [licence][gi-lic],
  and the [GameInput repository][gi-repo] (default branch).
- Signing and distribution: [SmartScreen reputation][ms-ss], [code signing options][ms-cs],
  Artifact Signing [overview][as-ov], [quickstart][as-qs], [FAQ][as-faq], [certificate management][as-cert],
  and [prices][as-price]; [Store Policies][store] 7.20; winget [submission][wg-repo] and [policies][wg-pol] 1.0;
  [CA/Browser Forum requirements][cabf] 3.11.0; SignPath [terms][sp-terms] and [projects][sp-proj];
  SSL.com [OV][ssl-ov], [IV][ssl-iv], and [EV][ssl-ev]; [Certum][certum];
  [Chocolatey moderation][choco-mod] and the [dolphin][choco-dol], [pcsx2][choco-p2],
  and [retroarch][choco-ra] packages; [Scoop Games README][scoop].
- Windows on Arm: [how emulation works][ms-prism], [overview][ms-armov], [Arm64EC][ms-ec], [Arm64EC ABI][ms-ecabi],
  [add Arm support][ms-addarm], [compatibility troubleshooter][ms-compat], [Windows 11 requirements][ms-w11req],
  [25H2 processors][ms-qc25], [`FlushInstructionCache`][ms-flush], [compatibility pack listing][ms-pack];
  Rust [platform support][rustc-tiers], [Arm64EC target][rustc-ec], and [Rust 1.91.0][rust-191];
  [GitHub-hosted runners][gh-run] and [Actions billing][gh-bill].
- Khronos conformant products, [Vulkan][kh-vk] and [OpenGL][kh-gl]; Valve, [Steam Input emulation][steam-emu].
- Open-tier code, pinned: PCSX2 [`GSUtil.cpp`][p2-util], [`D3D.cpp`][p2-d3d],
  and [`GSDevice12.cpp`][p2-dx12] at `c8e5f56`,
  [`windows_build_qt.yml`][p2-wb] and [`release_cut_new.yml`][p2-rel] at `ea17ec7`, and [releases][p2-rels];
  Dolphin [`VideoBackendBase.cpp`][dol-vb], [`SwapChain.cpp`][dol-swap], [`AudioCommon.cpp`][dol-ac],
  [`WASAPIStream.cpp`][dol-wasapi], [`WGInput.cpp`][dol-wgi], [`MemoryUtil.cpp`][dol-mem],
  and [`Arm64Emitter.cpp`][dol-a64] at `44a1e00`, and [`UpdaterCommon.cpp`][dol-upd] at `ab643b9`;
  RetroArch [`config.def.h`][ra-cfg] at `321fc95`; Mesen 2 [`DirectInputManager.cpp`][mes-di] at `b9fa69d`;
  ares [input listing][ares-in] at `1875ec6`, and [`build.yml`][ar-build] and [`push.yml`][ar-push] at `99a40a4`;
  SDL [`SDL_joystick.c`][sdl-joy], [`SDL_gameinputjoystick.cpp`][sdl-gi], [`SDL_hidapi_ps5.c`][sdl-ps5],
  and [`SDL_wasapi.c`][sdl-wasapi] at release 3.4.22, and [`create-test-plan.py`][sdl-ci] at `c77564f`.
- Other tier: the SDL wiki ([GameInput][sdl-h-gi], [Raw Input][sdl-h-raw], [WGI][sdl-h-wgi], [XInput][sdl-h-xi],
  [DirectInput][sdl-h-di], [Xbox HIDAPI][sdl-h-xbox], [PS5 HIDAPI][sdl-h-ps5], [Switch HIDAPI][sdl-h-sw],
  [background events][sdl-h-bg], [trigger rumble][sdl-trig]); cpal [README][cpal-readme], [changelog][cpal-log],
  [`device.rs`][cpal-dev], and [`stream.rs`][cpal-str] at `bcd2577`;
  wgpu [`swapchain.rs`][wgpu-sc] and [`mod.rs`][wgpu-d12] at release 31.0.1 (`c1581b3`); [cubeb README][cubeb]
  (default branch);
  [gilrs][gilrs] 0.11.2; winit [`FEATURES.md`][winit-feat] at 0.30.13; [windows crate][win-crate] 0.101.0;
  Wasmtime [`stability-tiers.md`][wt-tiers] at `26f6ca5`.
- Emulator sites: [RetroArch platforms][ra-plat], [DuckStation downloads][ds-dl], [PPSSPP downloads][pp-dl] (1.20.4),
  [PPSSPP FAQ][pp-faq], [MAME release][mame-rel] (0.289), and [PCSX2 requirements][p2-req].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r92-hosts]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r12]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[r13]: ../systems/nintendo/R1-13-nintendo-3ds-family.md
[r17]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md
[r20]: ../systems/sony/R1-20-psp-and-vita-family.md
[r23]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[r124-legal]: ../systems/microsoft/R1-24-xbox-family.md#legal-exposure
[r24]: ../systems/microsoft/R1-24-xbox-family.md
[r25]: ../systems/other/R1-25-arcade-family.md
[r201-gen]: ../techniques/R2-01-cpu-execution.md#rust-code-generators-and-executable-memory
[r201-host]: ../techniques/R2-01-cpu-execution.md#host-rules-for-generated-code
[r203-rust]: ../techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model
[r205-apis]: ../techniques/R2-05-video-3d.md#how-the-studied-renderers-are-built
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r206-out]: ../techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-method]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r213-apis]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r309-rec]: R3-09-cross-platform-layers.md#recommendation
[r309-pcsx2]: R3-09-cross-platform-layers.md#what-one-desktop-layer-saved-and-what-it-cost
[r309-crates]: R3-09-cross-platform-layers.md#the-rust-crates-service-by-service
[r309-emus]: R3-09-cross-platform-layers.md#how-the-studied-emulators-reach-their-hosts
[r309-impl]: R3-09-cross-platform-layers.md#implications-for-rustalgia
[r310-ask]: R3-10-user-interface.md#what-the-platform-makers-ask
[r40-parts]: ../../emulators/sony/R1-40-duckstation.md#parts-and-frontends
[r40-audio]: ../../emulators/sony/R1-40-duckstation.md#how-audio-is-produced
[r42-audio]: ../../emulators/sony/R1-42-pcsx2.md#audio-and-frame-pacing
[r53-hist]: ../../emulators/nintendo/R1-53-dolphin.md#project-history-and-practice
[r60-tests]: ../../emulators/multi-system/R1-60-ares.md#tests-and-published-results
[r61]: ../../emulators/multi-system/R1-61-mesen.md
[ms-d3d12]: https://learn.microsoft.com/en-us/windows/win32/direct3d12/what-is-directx-12-
[ms-fl]: https://learn.microsoft.com/en-us/windows/win32/direct3d12/hardware-feature-levels
[ms-flip]: https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/for-best-performance--use-dxgi-flip-model
[ms-vrr]: https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays
[ms-hdr]: https://learn.microsoft.com/en-us/windows/win32/direct3darticles/high-dynamic-range
[ms-gl]: https://learn.microsoft.com/en-us/windows/win32/opengl/opengl
[ms-mpo]: https://learn.microsoft.com/en-us/windows-hardware/drivers/display/multiplane-overlay-support
[ms-timer]: https://learn.microsoft.com/en-us/windows/win32/api/timeapi/nf-timeapi-timebeginperiod
[ms-wtimer]: https://learn.microsoft.com/en-us/windows/win32/api/synchapi/nf-synchapi-createwaitabletimerexw
[db-agility]: https://devblogs.microsoft.com/directx/gettingstarted-dx12agility/
[db-fso]: https://devblogs.microsoft.com/directx/demystifying-full-screen-optimizations/
[db-pack]: https://devblogs.microsoft.com/directx/announcing-the-opencl-and-opengl-compatibility-pack-for-windows-10-on-arm/
[ms-lla]: https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/low-latency-audio
[ms-iac3]: https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nn-audioclient-iaudioclient3
[ms-excl]: https://learn.microsoft.com/en-us/windows/win32/coreaudio/exclusive-mode-streams
[ms-init]: https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nf-audioclient-iaudioclient-initialize
[ms-xi]: https://learn.microsoft.com/en-us/windows/win32/xinput/getting-started-with-xinput
[ms-xiv]: https://learn.microsoft.com/en-us/windows/win32/xinput/xinput-versions
[ms-xidi]: https://learn.microsoft.com/en-us/windows/win32/xinput/xinput-and-directinput
[ms-raw]: https://learn.microsoft.com/en-us/windows/win32/inputdev/about-raw-input
[ms-wgi-pad]: https://learn.microsoft.com/en-us/windows/uwp/gaming/gamepad-and-vibration
[ms-wgi-raw]: https://learn.microsoft.com/en-us/windows/uwp/gaming/raw-game-controller
[gi-learn]: https://learn.microsoft.com/en-us/gaming/gdk/_content/gc/input/overviews/input-overview
[gi-faq]: https://docs.xbox.com/build/core-features/common/input/overviews/input-faq.md
[gi-nuget]: https://docs.xbox.com/build/core-features/common/input/overviews/input-nuget.md
[gi-port]: https://docs.xbox.com/build/core-features/common/input/porting/input-porting-xinput.md
[gi-pkg]: https://www.nuget.org/packages/Microsoft.GameInput
[gi-lic]: https://www.nuget.org/packages/Microsoft.GameInput/4.1.315/License
[gi-repo]: https://github.com/microsoftconnect/GameInput
[win-crate]: https://crates.io/api/v1/crates/windows/0.101.0
[steam-emu]: https://partner.steamgames.com/doc/features/steam_controller/steam_input_gamepad_emulation_bestpractices
[ms-ss]: https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation
[ms-cs]: https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options
[cabf]: https://cabforum.org/working-groups/code-signing/requirements/
[ssl-ov]: https://www.ssl.com/products/software-integrity/code-signing/ov/
[ssl-iv]: https://www.ssl.com/products/software-integrity/code-signing/iv/
[ssl-ev]: https://www.ssl.com/products/software-integrity/code-signing/ev/
[certum]: https://shop.certum.eu/open-source-code-signing.html
[as-ov]: https://learn.microsoft.com/en-us/azure/artifact-signing/overview
[as-qs]: https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart
[as-faq]: https://learn.microsoft.com/en-us/azure/artifact-signing/faq
[as-cert]: https://learn.microsoft.com/en-us/azure/artifact-signing/concept-certificate-management
[as-price]: https://azure.microsoft.com/en-us/pricing/details/artifact-signing/
[sp-terms]: https://signpath.org/terms
[sp-proj]: https://signpath.org/projects
[store]: https://learn.microsoft.com/en-us/windows/apps/publish/store-policies
[wg-repo]: https://learn.microsoft.com/en-us/windows/package-manager/package/repository
[wg-pol]: https://learn.microsoft.com/en-us/windows/package-manager/package/windows-package-manager-policies
[scoop]: https://github.com/ScoopInstaller/Games
[choco-mod]: https://docs.chocolatey.org/en-us/community-repository/moderation/
[choco-dol]: https://community.chocolatey.org/packages/dolphin
[choco-p2]: https://community.chocolatey.org/packages/pcsx2
[choco-ra]: https://community.chocolatey.org/packages/retroarch
[ra-plat]: https://www.retroarch.com/?page=platforms
[ds-dl]: https://www.duckstation.org/windl.html
[ms-prism]: https://learn.microsoft.com/en-us/windows/arm/apps-on-arm-x86-emulation
[ms-armov]: https://learn.microsoft.com/en-us/windows/arm/overview
[ms-ec]: https://learn.microsoft.com/en-us/windows/arm/arm64ec
[ms-ecabi]: https://learn.microsoft.com/en-us/windows/arm/arm64ec-abi
[ms-addarm]: https://learn.microsoft.com/en-us/windows/arm/add-arm-support
[ms-compat]: https://learn.microsoft.com/en-us/windows/arm/apps-on-arm-program-compat-troubleshooter
[ms-w11req]: https://learn.microsoft.com/en-us/windows/whats-new/windows-11-requirements
[ms-qc25]: https://learn.microsoft.com/en-us/windows-hardware/design/minimum/supported/windows-11-25h2-supported-qualcomm-processors
[ms-flush]: https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-flushinstructioncache
[ms-pack]: https://apps.microsoft.com/detail/9nqpsl29bfff
[rustc-tiers]: https://doc.rust-lang.org/rustc/platform-support.html
[rustc-ec]: https://doc.rust-lang.org/rustc/platform-support/arm64ec-pc-windows-msvc.html
[rust-191]: https://blog.rust-lang.org/2025/10/30/Rust-1.91.0/
[gh-run]: https://docs.github.com/en/actions/reference/runners/github-hosted-runners
[gh-bill]: https://docs.github.com/en/billing/concepts/product-billing/github-actions
[kh-vk]: https://www.khronos.org/conformance/adopters/conformant-products/vulkan
[kh-gl]: https://www.khronos.org/conformance/adopters/conformant-products/opengl
[p2-util]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/GSUtil.cpp
[p2-d3d]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/Renderers/DX11/D3D.cpp
[p2-dx12]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/GS/Renderers/DX12/GSDevice12.cpp
[p2-wb]: https://github.com/pcsx2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/windows_build_qt.yml
[p2-rel]: https://github.com/pcsx2/pcsx2/blob/ea17ec7c262e9102a789b80d27d17973596ff46d/.github/workflows/release_cut_new.yml
[p2-rels]: https://github.com/PCSX2/pcsx2/releases
[p2-req]: https://pcsx2.net/docs/setup/requirements
[dol-vb]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoBackendBase.cpp
[dol-swap]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends/D3DCommon/SwapChain.cpp
[dol-ac]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/AudioCommon/AudioCommon.cpp
[dol-wasapi]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/AudioCommon/WASAPIStream.cpp
[dol-wgi]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/InputCommon/ControllerInterface/WGInput/WGInput.cpp
[dol-mem]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/MemoryUtil.cpp
[dol-a64]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Common/Arm64Emitter.cpp
[dol-upd]: https://github.com/dolphin-emu/dolphin/blob/ab643b93f698f8d5b26b491db6e408d83edf33b1/Source/Core/UpdaterCommon/UpdaterCommon.cpp
[ra-cfg]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/config.def.h
[mes-di]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Windows/DirectInputManager.cpp
[ares-in]: https://github.com/ares-emulator/ares/tree/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ruby/input
[ar-build]: https://github.com/ares-emulator/ares/blob/99a40a48677075c4b6b120ef69c656fe48fbed98/.github/workflows/build.yml
[ar-push]: https://github.com/ares-emulator/ares/blob/99a40a48677075c4b6b120ef69c656fe48fbed98/.github/workflows/push.yml
[sdl-joy]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/SDL_joystick.c
[sdl-gi]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/gdk/SDL_gameinputjoystick.cpp
[sdl-ps5]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/hidapi/SDL_hidapi_ps5.c
[sdl-wasapi]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/wasapi/SDL_wasapi.c
[sdl-ci]: https://github.com/libsdl-org/SDL/blob/c77564fe929f15bfdff9d480abcbb3a48d1bf114/.github/workflows/create-test-plan.py
[sdl-h-gi]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_GAMEINPUT
[sdl-h-raw]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_RAWINPUT
[sdl-h-wgi]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_WGI
[sdl-h-xi]: https://wiki.libsdl.org/SDL3/SDL_HINT_XINPUT_ENABLED
[sdl-h-di]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_DIRECTINPUT
[sdl-h-xbox]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_HIDAPI_XBOX
[sdl-h-ps5]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_HIDAPI_PS5
[sdl-h-sw]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_HIDAPI_SWITCH
[sdl-h-bg]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_ALLOW_BACKGROUND_EVENTS
[sdl-trig]: https://wiki.libsdl.org/SDL3/SDL_RumbleGamepadTriggers
[cpal-readme]: https://github.com/rustaudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[cpal-log]: https://github.com/rustaudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/CHANGELOG.md
[cpal-dev]: https://github.com/rustaudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/wasapi/device.rs
[cpal-str]: https://github.com/rustaudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/wasapi/stream.rs
[wgpu-sc]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-hal/src/auxil/dxgi/swapchain.rs
[wgpu-d12]: https://github.com/gfx-rs/wgpu/blob/c1581b33f57e9fa48a2fa9dcaa2f7d367abd4951/wgpu-hal/src/dx12/mod.rs
[cubeb]: https://github.com/mozilla/cubeb
[gilrs]: https://docs.rs/gilrs/0.11.2/gilrs/
[winit-feat]: https://github.com/rust-windowing/winit/blob/e9809ef54b18499bb4f2cac945719ecc2a61061b/FEATURES.md
[wt-tiers]: https://github.com/bytecodealliance/wasmtime/blob/26f6ca575e955db17e8fe574fad5ac5be5fcb326/docs/stability-tiers.md
[pp-dl]: https://www.ppsspp.org/download/
[pp-faq]: https://www.ppsspp.org/docs/faq/
[mame-rel]: https://www.mamedev.org/release.html
[r411-hosted]: ../rust-stack/R4-11-devices-and-ci.md#hosted-runners-what-exists-and-what-it-costs
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[n412]: ../rust-stack/R4-12-workspace-and-releases.md
[p406-cpal]: ../rust-stack/R4-06-audio-windowing-input.md#audio-cpal-018
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
