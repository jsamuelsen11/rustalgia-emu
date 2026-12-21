---
title: "Android: graphics drivers and their differences"
roadmap_item: R3-05
status: approved
date: 2026-12-04
---

# Android: graphics drivers and their differences

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already establish](#what-the-approved-notes-already-establish)
  - [Vulkan versions: what the platform promises and what the driver reports](#vulkan-versions-what-the-platform-promises-and-what-the-driver-reports)
  - [Profiles and device share](#profiles-and-device-share)
  - [OpenGL ES and ANGLE](#opengl-es-and-angle)
  - [Telling drivers apart](#telling-drivers-apart)
  - [The bugs emulators work around](#the-bugs-emulators-work-around)
  - [Custom drivers: Turnip and libadrenotools](#custom-drivers-turnip-and-libadrenotools)
  - [wgpu and other Rust stacks on Android](#wgpu-and-other-rust-stacks-on-android)
  - [The surface, rotation, colour, and caches](#the-surface-rotation-colour-and-caches)
  - [What conformance and testing tools cover](#what-conformance-and-testing-tools-cover)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Vulkan only, with a minimum profile](#1-vulkan-only-with-a-minimum-profile)
  - [2. Vulkan with an OpenGL ES fallback, on native layers](#2-vulkan-with-an-opengl-es-fallback-on-native-layers)
  - [3. wgpu across both](#3-wgpu-across-both)
  - [4. User-supplied custom drivers as an option](#4-user-supplied-custom-drivers-as-an-option)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how much Android GPU drivers differ,
and how Rustalgia should choose and harden its graphics stack on Android.

They differ a great deal, and the platform's rules hide less of it than they seem to.
Android's version does not fix the Vulkan version, which the driver reports;
the compatibility rules require only Vulkan 1.1 and the 2021 profile of handhelds that have Vulkan;
and the conformance tests skip what a device does not claim.
Every emulator read keeps its own list of driver bugs, and the lists disagree.
The evidence favours wgpu, on Vulkan 1.1 with the Android Vulkan Profile 2022 checked at run time,
OpenGL ES 3.1 through wgpu as the fallback, the software renderer of [`R2-05`][r205-rec] as the last resort,
one data table of workarounds keyed by driver, and user-chosen Adreno drivers only as a later opt-in.
The owner decides.

Three points matter most to Rustalgia.
About 80 % of active handhelds meet the 2022 profile and about 7 % have no Vulkan at all,
while 99.5 % report OpenGL ES 3.0 or later
(estimated from Google's dashboard: November 2025 version shares and October 2025 profile shares),
so a fallback is needed and reaches nearly every device. wgpu tests no Android GPU in its CI, does not pre-rotate,
and its OpenGL ES path has no pipeline cache, so Rustalgia has to test on phones itself and may carry fixes upstream.
And loading a user's Adreno driver is common among emulators,
but a widely used collection of these drivers redistributes Qualcomm's binaries, extracted from devices,
and has no licence file, a risk of distribution without a licence (inference):
Rustalgia would load only a file the user picks, and never bundle or download one.

## Scope

- Question: how much do Android GPU drivers differ, and how should Rustalgia choose and harden its graphics stack there?
- Covered: Vulkan and OpenGL ES versions and the rules behind them, the Android Vulkan Profiles, ANGLE,
  how emulators identify drivers and which bugs they work around, custom drivers, wgpu and other Rust stacks on Android,
  the surface lifecycle, rotation, colour, pipeline caches, and testing across GPUs.
  Left to other items: Play policy on loading driver code ([`R3-06`][ph3]), audio and thermals ([`R3-04`][ph3]),
  the choice of graphics library on every host ([`R4-05`][n405]), the device and CI matrix ([`R4-11`][n411]),
  and every measurement, binary size among them ([`R5-08`][ph5]).
- Builds on the approved notes by link and does not repeat them: [`R2-05`][r205-host] for Dolphin's bug table,
  the cross-API abilities, and the recommendation of wgpu; [`R2-07`][r207-hosts] for Android pacing;
  [`R2-10`][r210-cross] for JNI and the Android surfaces of PPSSPP and Dolphin;
  [`R2-15`][r215-harn] for harnesses and per-host references; [`R1-92`][r92-host] for mobile features;
  the studies of [Azahar][r36-video], [PPSSPP][r44], [Dolphin][r53], and [the Rust emulators][r67];
  and the surveys [`R1-14`][r14-sky] and [`R1-19`][r19-android].
  Each study's Scope gives its sources, tiers, and closed parts.
- Outside sources, read on 2026-12-04 under [ADR 0006][adr6] and the [register][reg].
  Maker documentation: Google's Android developer pages ("other"), Khronos's Vulkan Guide and registry (open),
  Mesa's documentation ("other"), and, not yet in the register,
  Google's AOSP pages and the Android 16 and 17 Compatibility Definition Documents (CDDs),
  two Android Developers Blog posts, Firebase Test Lab, AWS Device Farm, and the Khronos conformance page.
  Open-tier code, pinned and described at the level of parts: Dolphin, PPSSPP, Azahar, and Eden.
  Code of the "other" tier, pinned: wgpu, and the READMEs of ash and vulkano; crate pages on docs.rs and crates.io.
  Prose only, from sources not yet in the register, for which the pull request proposes lines:
  the READMEs of Khronos's Vulkan-Profiles, ANGLE, and libadrenotools, and Vulkan-Profiles' licence file and changelog,
  and the README of a driver collection proposed as closed; Bevy's release notes; RenderDoc's documentation;
  and the PCI ID database.
  Commit and publication times are UTC.
  Prose from walled and closed sources went through the project's prose filter.
  No reader session was used: no walled source bears on this area.
- Platform facts rest on Android 16 and 17 as their CDDs describe them,
  on each Google page's "last updated" date given at its first use,
  and on Google's device data for the 28 days to 2025-11-24; all were read on 2026-12-04.
- Not examined: the paths the register closes in the repositories read, among them Dolphin's `Source/Core/Core/IOS`,
  `Source/Core/Core/HLE`, `docs/dsp`, `data/sys/gc`, and `data/sys/wii`, PPSSPP's `Core/HLE`, `Core/Dialog`,
  `Core/Font`, and `ext/libkirk`, and Azahar's `src/core/hle`, `src/core/hw/aes`,
  and the key files under `src/core/file_sys`; only the graphics, loader,
  and Android driver files named below were opened.
  The profile files of Vulkan-Profiles, the data pages of the Vulkan Hardware Database, Firebase's device catalogue,
  and the Play Console's device data were not read (hosts unregistered, or behind a sign-in).
  No line range was skipped under the hazard rule; no key, firmware, or system-software material was met.
  Dolphin's Android driver file is headed as based on Skyline under MPL-2.0; Skyline is closed in the register,
  so only the derived file in Dolphin's open repository was read.
- How claims were checked: four evidence gatherers read the notes and the sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one, a count on a pinned file, or a calculation.

## Findings

### What the approved notes already establish

[`R2-05`][r205-host] records the Android Vulkan versions by release, Google's advice to keep an OpenGL ES fallback,
the profile shares, and that the profiles' highlights name neither dual-source blending nor logic operations.
It also counts Dolphin's 57 known driver bugs, 20 of them for the three mobile vendors ([`R2-05`][r205-render]),
and records that wgpu's OpenGL ES 3.0 path has no compute shaders ([`R2-05`][r205-host]; both secondary).
It recommends wgpu as the API layer and hands this note the job of testing the required host abilities against Android
drivers ([`R2-05`, "Implications"][r205-impl]).
[`R1-36`][r36-video] records that Azahar's Vulkan renderer is the default on Android and
that OpenGL's listed weakness is driver quality; [`R1-19`][r19-android]
("Other PCSX2 lineages")
records that ARMSX2, a PCSX2 fork with an Android build, claims its own Adreno and Mali drivers (secondary).
No approved note covers custom drivers, Turnip, Xclipse, or per-vendor bug lists
(searched `docs/research` for Adreno, Mali, PowerVR, Xclipse, Turnip, ANGLE, and "custom driver"; research log).

### Vulkan versions: what the platform promises and what the driver reports

Google's engine page ([Vulkan engine support][and-native], last updated 2026-12-03) gives Vulkan 1.0.3 from Android 7.0
(API 24), 1.1 from Android 10 (API 29), and 1.3 from Android 13 (API 33), with no row for 1.4 (observed).
It separates the platform from the driver:
"Android platform support for a Vulkan API version does not guarantee the API version is supported by the device's
Vulkan driver."
An app asks for no more than the lowest of the platform's maximum, the loader's version, and the device's version.
AOSP's driver page ([Implement Vulkan][aosp-impl], last updated 2026-12-01) gives Android 16 with 1.4
and Android 9 with 1.1 (observed); its Android 9 row conflicts with the engine page
and with Google's [Android Q beta post][blog-q] of 2019-03-13, which agree on Android 10.
The same AOSP page says Vulkan 1.0 to 1.3 share one set of hardware requirements and 1.4 raises them,
so a 1.3 driver is an update on old silicon and 1.4 can need new silicon (inference).
Since Android 15 the loader can load the driver from an APEX module (observed);
whether that delivers driver updates to users was not established,
and no current Google page on the Android 10 "Game Driver" was found
(searched developer.android.com and source.android.com addresses, the AOSP graphics pages, and the blog; research log).

Two rule sets apply, and they differ.
The AOSP page requires devices launching with Android 16 to support Vulkan 1.4, with Android 13 to support 1.3, and,
from Android 14, every Vulkan-capable device to have a 1.1 driver;
the launch rules for 1.4 and 1.3 exempt devices without a 64-bit ABI and low-memory devices.
The [Android 16 CDD][cdd16] (page last updated 2026-12-01; the document is dated 2025-12-02), section 7.1.4.2,
only strongly recommends Vulkan 1.3; it requires a Vulkan device to implement 1.1 in full, support the surface,
swapchain, and incremental-present extensions,
report a dEQP level of at least the 2019-03-01 list and pass every list up to it,
and not report extensions it does not support correctly; it strongly recommends the 2022 profile.
Section 2.2.1 requires a handheld with Vulkan to meet the 2021 profile, and, new in Android 16,
a handheld with a 64-bit ABI that does not report itself as a low-memory device to support Vulkan 1.1 (observed).
The [Android 17 CDD][cdd17] (page last updated 2026-12-04) keeps those rules,
grows the required extension list from four to eight, and lets OEM and platform layers load beside the app's own
(observed, the two sections compared).
Neither CDD requires 1.3 or 1.4 (searched both for "Vulkan 1."),
so the launch rules on the AOSP page sit outside the CDD text read (inference).
Khronos's [Vulkan Guide][vk-plat] states the 64-bit Android 10 rule for 1.1 and
that some devices have no Vulkan driver at all.

### Profiles and device share

Google renamed the Android Baseline Profiles to Android Vulkan Profiles (AVP) and has released AVP 2025
([Android Vulkan Profiles][and-avp], last updated 2026-03-06).
Each profile is the set of features, formats, and limits found on most active devices of its year.
The 2021 profile brings ASTC and ETC textures and sample-rate shading; 2022 brings full Vulkan 1.1,
16-bit shader integers, hardware-buffer interop, and the driver-properties query; 2025 adds the Vulkan memory model,
float controls, host query reset, and more packed formats (observed).
Google's recommended minimum for a Vulkan game is Android 10, Vulkan 1.1, and the 2022 profile,
and it notes that some 1.1 devices miss that profile ([Vulkan engine support][and-native]; observed).
Khronos dates the Android profile files from February 2022 (2021) to December 2026 (Android 18 requirements)
([Vulkan-Profiles changelog][vkp-cl], default branch, latest entry Tools 1.4.370; observed),
and its [guide][vk-prof] says Google maintains them.
The repository's licence file puts scripts under Apache-2.0 and Markdown under CC-BY-4.0,
so the pull request proposes it as "other"; until that line is in the register the source guard treats it as walled,
so the profile files were not read, and what each profile says of dual-source blending, logic operations,
geometry shaders, or fragment stores is not known (research log).
[`R4-05`][p405-android] has since read them: all three profiles meet wgpu's Vulkan requirements,
and none lists dual-source blending, logic operations, or geometry shaders.

| Measure, handhelds | Share | Source |
|---|---|---|
| No Vulkan | 7.37 % | [dashboard][and-dash] |
| Vulkan 1.0.3 at most | 3.86 % | dashboard |
| Vulkan 1.1 or later | 88.77 % | calculated from the rows |
| Vulkan 1.3 or later | 26.68 % | calculated; 1.4 alone is 0.67 % |
| AVP 2021, 2022, 2025 | about 88 %, 80 %, 74 % | calculated: 92.63 % with Vulkan times 95.5, 86.5, 80.1 % |
| OpenGL ES 3.0 or later | 99.49 % | calculated; ES 3.2 alone is 98.24 % |
| OpenGL ES 3.1 or later | 98.63 % | calculated |

The [dashboard][and-dash] (last updated 2026-10-06) counts devices on API 23 or later over 28 days to 2025-11-24;
the profile shares come from October 2025 data, so the profile row is an estimate.
The dashboard's Vulkan rows sum to 100.00 % and its OpenGL ES rows to 99.98 % (calculated).
Google's Vulkan overview still says 85 % of active devices support Vulkan
([overview][and-vkov], last updated 2026-10-08; observed), which the dashboard has overtaken (inference).

### OpenGL ES and ANGLE

Both CDDs, section 7.1.4.1, require a device with a screen to support OpenGL ES 1.1, 2.0, 3.0, and 3.1,
and recommend 3.2, which brings the Android Extension Pack ([Android 16 CDD][cdd16]; observed).
Google's [Vulkan overview][and-vkov] says "OpenGL ES is still supported on Android,
but is no longer under active feature development."

ANGLE, Google's translator from OpenGL ES to Vulkan and other APIs, is becoming the system's OpenGL ES driver.
The 2019 [Android Q post][blog-q] announced work towards an updatable OpenGL driver built on Vulkan,
with experimental ANGLE support in Android Q. Android 15 ships ANGLE as an optional layer
and says new devices will increasingly use it as the GL driver, while OpenGL ES stays supported on all devices
([Android 15 features][and-15], last updated 2026-12-04; observed).
Google's [GDC 2025 post][blog-gdc] makes Vulkan "the official graphics API on Android"
and says OpenGL games on more devices will run through ANGLE.
From Android 17 an app can ask for ANGLE in its manifest, without a guarantee ([Vulkan overview][and-vkov]; observed).
Google's [API detection page][and-detect]
(last updated 2026-12-03)
names as ANGLE devices those whose GPU vendor is SLSI (Samsung), which the page says uses AMD Xclipse GPUs,
and the Pixel 11 (observed).
No complete list was found on the Google pages cited here (research log).
ANGLE's [README][angle] reports Khronos conformance on its Vulkan back end for ES 2.0 to 3.2,
the last in September 2023 (observed).
So on such devices an OpenGL ES fallback runs on the same Vulkan driver as the main path,
with ANGLE's bugs in place of the vendor's GL driver's (inference).

The same detection page warns that engines often fall back to OpenGL ES without an error
when Vulkan fails on a device-specific driver issue (observed).
On devices whose drivers pass the 2024 or a later conformance list,
Google Play Games' Level Up programme asks Unity 2023 or later and Unreal 4.25 or later games to make Vulkan primary,
and games on other engines to use Vulkan or opt in to ANGLE;
exemptions cover games drawn through Android's own UI renderer, WebGPU games,
blocking Vulkan issues accepted by an engine, GPU vendor, or Google, and alternatives with a similar CPU saving
([Level Up guidelines][and-levelup], last updated 2026-11-24; observed).
Participation is voluntary, so it gives no reason to drop OpenGL ES (inference); store rules belong to [`R3-06`][ph3].

### Telling drivers apart

Khronos assigns driver identifiers, among them Imagination (7), Qualcomm (8), Arm (9), Mesa Turnip (18),
Mesa PanVK (20), and Samsung (21) ([driver identifiers][vk-driverid]; observed).
They need Vulkan 1.2 or the driver-properties extension, which the 2022 profile includes.
The specification leaves the encoding of the driver version to each implementation,
and says the vendor of an SoC GPU should be "the supplier of the silicon IP" ([device properties][vk-props]).
So an Xclipse GPU could report AMD as vendor while running Samsung's driver,
and only the driver identifier would separate it from a desktop AMD driver
(inference; Xclipse's reported values were not checked).

The studied emulators key their workarounds in three ways.
Dolphin keeps one static table whose rows name API, system, vendor, driver, GPU family, bug,
and a first and last driver version, matched once at start and rebuilt when the API changes
([`DriverDetails.cpp`][dol-dd] lines 12 to 25 and 174 to 234; observed).
Of its 20 rows for Qualcomm (10), Arm (7), and Imagination (3), 17 have no version bound, one has an end,
and two have only a start; two more rows cover every vendor on Android (counted from lines 57 to 170).
An override at run time sends a report to Dolphin's analytics with the GPU, API, driver, and version
(lines 327 to 345; observed).
Its Vulkan detection tries the driver identifier for Mesa drivers, then PCI vendor numbers or device-name substrings,
and asks the user to report an unknown vendor ([`VulkanContext.cpp`][dol-vkc] lines 932 to 1057; observed).
PPSSPP keeps a 32-bit set of 20 named bugs
([`thin3d.h`][pp-thin] lines 321 to 362)
and sets 13 of them, in 15 places, by vendor in its Vulkan back end: five for Qualcomm, five for Arm,
three for Imagination, and two for desktop vendors
([`thin3d_vulkan.cpp`][pp-tvk] lines 1044 to 1170; counted),
gated by driver version, GPU model, device name, or nothing; many of its comments name the phone, GPU, driver,
or game behind the bug.
It also parses Adreno model numbers from the OpenGL renderer string ([`GLFeatures.cpp`][pp-glf] lines 193 to 197).
Azahar refuses whole extensions by driver identifier, each with a logged reason and no version gate
([`vk_instance.cpp`][az-inst] lines 444 to 468; observed);
Eden applies five workarounds on Qualcomm's driver at start, three of them removing extensions
([`vulkan_device.cpp`][eden-dev] lines 515 to 537; observed).

The tables drift.
Dolphin's Mali branch compares vendor number `0x13B6`, which the PCI ID database gives to [Dlog GmbH][pci-13b6],
while Arm's is [`0x13B5`][pci-13b5] ([`VulkanContext.cpp`][dol-vkc] line 1026; observed),
so Mali is matched only by its name (inference); PPSSPP uses `0x13B5` ([`VulkanContext.h`][pp-vkctx] lines 39 to 46).
Only Eden names Samsung's Vulkan driver, turning off two dynamic blend-state features on it,
blend enable and blend equation ([`vulkan_device.cpp`][eden-dev] lines 1266 to 1280);
PPSSPP turns off clip distances on one Samsung ANGLE build, matched by its version string
([`GLFeatures.cpp`][pp-glf] lines 607 to 612; observed); Dolphin has no Samsung entry.
No published Xclipse bug list was found
(searched the files above for "Samsung", "Xclipse", `0x144D`, and the driver identifier; research log).
Vendor and driver are separate keys: when the driver's version query fails or disagrees with its version string,
PPSSPP drops Arm's own Mali driver to OpenGL ES 2 but lets Mesa's Panfrost use ES 3; otherwise Mali is not banned
([`GLFeatures.cpp`][pp-glf] lines 270 to 316; observed).

### The bugs emulators work around

The bugs recorded, by driver family, with the projects that work around them:

- **Qualcomm Adreno:** shader miscompiles,
  of boolean negation on OpenGL and of a zero colour input in specialised shaders (Dolphin);
  32-bit float depth clears with no effect, so Dolphin falls back to 24-bit depth;
  reversed depth range and primitive restart broken; no points wider than one pixel; slow read-back from cached memory
  (Dolphin); timeline semaphores, extended dynamic state, custom border colours, colour-write enable, 64-bit shader
  atomics, and descriptor aliasing refused (Azahar, Eden); stencil discard and colour masks under a depth test wrong on
  older drivers, and early depth with discard wrong on Adreno 6xx (PPSSPP).
- **Arm Mali:** vertical sync forced on under OpenGL after screens froze; integer AND between vectors miscompiled;
  unsynchronised mapping that stalls; primitive restart broken (Dolphin); depth corrupted when w equals z,
  a crash with a "never" depth test, and a constant-load bug from driver 31 or 32 reported fixed in 40 (PPSSPP);
  extended dynamic state refused (Azahar); timeline semaphores that leak memory (wgpu).
- **Imagination PowerVR:** OpenGL shaders that fail to compile,
  and framebuffers rejected with load and store operations the specification calls compatible (Dolphin);
  16-bit textures banned, a skipped uniform buffer that page-faults, clip and cull distances together,
  and an "equal" depth test failing on redraws (PPSSPP).
- **Samsung:** on its Vulkan driver, two dynamic blend-state features, blend enable
  and blend equation, turned off (Eden); on OpenGL ES, clip distances turned off on one Samsung ANGLE build,
  which the code ties to no GPU (PPSSPP).
  Google lists SLSI (Samsung) devices as ANGLE devices; whether that build runs on Xclipse was not checked.
- **Every vendor on Android:** Dolphin turns off multi-threaded shader pre-compilation, which sometimes crashes.

Sources for the list: Dolphin [`DriverDetails.h`][dol-ddh] lines 107 to 353,
[`DriverDetails.cpp`][dol-dd] lines 110 to 167, and [`VulkanContext.cpp`][dol-vkc] lines 508 to 512;
PPSSPP [`thin3d_vulkan.cpp`][pp-tvk] lines 1069 to 1170; Azahar [`vk_instance.cpp`][az-inst] lines 444 to 468;
PPSSPP [`GLFeatures.cpp`][pp-glf] lines 607 to 612;
Eden [`vulkan_device.cpp`][eden-dev] lines 515 to 537 and 1266 to 1280; wgpu's [changelog][wgpu-cl] line 484
(all observed).
Several rows were seen on one named phone, such as a PowerVR BXM-8-256 in a Moto G54 and a GE8320 in a Redmi 9A,
and one PPSSPP row is called a workaround attempt rather than a diagnosed issue
(its own comment, [`thin3d.h`][pp-thin]).
Some cost accuracy: Dolphin's 24-bit depth on Adreno, and PPSSPP's PowerVR feature bans.

The lists disagree for the same vendor, because each project records what its own shaders and features meet,
and there is no shared list (inference from the files above).
Features also go missing without a bug: the profiles' highlights name ASTC and ETC, not the desktop BC formats
([Android Vulkan Profiles][and-avp]; observed),
and whether Mali's Vulkan driver offers geometry shaders was not checked
(from memory: it does not);
Dolphin switches geometry shaders off wherever they are missing
([`VulkanContext.cpp`][dol-vkc] lines 482 to 497; observed).
PPSSPP's release history shows the workarounds recur release after release, for Adreno 5xx in 1.8.0, Mali in 1.13,
older Adreno hangs in 1.14, and PowerVR, Mali, and Adreno MSAA in 1.17.1 ([`history.md`][pp-hist]; observed).

### Custom drivers: Turnip and libadrenotools

Mesa's documentation calls Turnip "a Vulkan 1.3 driver for Adreno 6xx GPUs",
adds "There are no plans to port to a5xx or earlier GPUs", and has sections on Adreno 7xx hardware
([Freedreno][mesa-fd], "latest documentation").
Replacing the system driver needs an unlocked phone and a writable vendor partition
([Mesa on Android][mesa-and]).
[libadrenotools][adrenotools] (BSD-2-Clause) is "A library
for applying rootless Adreno GPU driver modifications/replacements.": it loads drivers such as Turnip inside the app,
can patch BC texture support into Qualcomm's driver, and redirects driver files, on arm64 Android 9 and later
(README; observed).

Four emulators read for this note use it.
Dolphin offers custom drivers on arm64 at API 28 or later when an Adreno or Mali kernel device exists,
falls back to the system driver if loading fails, and uses the same library to raise Adreno clocks
([`VulkanLoader.cpp`][dol-vkl] lines 57 to 89 and 249 to 267; [`GpuDriver.cpp`][dol-gpud] lines 25 to 117; observed).
PPSSPP added custom drivers in 1.17; a driver that fails to load is forgotten and its name kept to tell the user
([`VulkanLoader.cpp`][pp-vkl] lines 375 to 470; [`history.md`][pp-hist] line 82; observed),
and one comment notes a replacement Adreno driver missing an entry point ([`thin3d_vulkan.cpp`][pp-tvk] line 1178).
Azahar loads a custom or system driver through the library
([`native.cpp`][az-native] lines 439 to 466),
and Eden asks it whether BC formats are native or patchable, patching only on Android 9 and later
([`vulkan_device.cpp`][eden-dev] lines 539 to 580; observed).

Each project treats Turnip differently: Dolphin classes it as a Mesa driver with no rows,
PPSSPP exempts it from most Adreno rows by finding "turnip" in the device name,
and Azahar and Eden refuse timeline semaphores on it (files above; observed).
So a user-loaded driver is a separate class with its own bugs (inference).
A collection whose README lists Dolphin, PPSSPP, Eden, Vita3K, ARMSX2, and others as its targets,
`github.com/K11MCH1/AdrenoToolsDrivers`, has no licence file
(GitHub's licence field is empty)
and says its "Qualcomm drivers are extracted from qualcomm-soc-using devices, like Smartphones or the Oculus Quest";
its Turnip builds are compiled from Mesa (README, through the prose filter).
It is not linked because the pull request proposes it as closed: it redistributes proprietary binaries.

### wgpu and other Rust stacks on Android

wgpu's [README][wgpu-readme] at commit `b5241ea0`
(2026-12-05 UTC)
gives Android first-class Vulkan and best-effort OpenGL ES 3.0 or later; both back ends are default features
([`Cargo.toml`][wgpu-cargo] lines 36 to 59),
and since v25.0.0 either can be turned off on Android
([changelog][wgpu-cl] line 2278; observed).
wgpu 31.0.0 and 31.0.1 were published on 2026-12-04 and 2026-12-05 (UTC), after the 30.0.2 that R2-05 cites
([crates.io][crates-wgpu]; observed).
Its Vulkan back end refuses a device without fragment stores and atomics, independent blending, a 32-bit maximum index,
or the storage-buffer storage-class extension
([Vulkan requirements][wgpu-vkreq] lines 1 to 11; observed);
whether every AVP 2022 device meets them was not checked, since the profile files were not read
([Profiles and device share](#profiles-and-device-share)).

Android is built in wgpu's CI for three ABIs but never run on a GPU there
([`ci.yml`][wgpu-ci] lines 151 to 170 and 636 to 651);
tests are pushed to a phone by hand ([Android test guide][wgpu-andtest]).
Its driver fixes come from many outside contributors, credited by handle:
v31.0.0 alone holds seven entries that name Android, Android WebView, Mali, Imagination, or the Android Emulator,
one of them for Imagination's driver on TI's AM62P rather than a phone ([changelog][wgpu-cl] lines 467 to 518; counted).
One of them: Arm's driver keeps memory for every timeline-semaphore value,
so a device was lost after about 4.2 million submissions, and wgpu now uses fences on older Arm and Rockchip drivers
(line 484).
At one submission a frame at 60 Hz that is about 19.4 hours of play (calculated),
a span an emulator session can reach. wgpu also disables debug labels on Mali's GLES driver after a crash
(line 1203),
gives every semaphore a timeline value on Imagination's driver (line 482), keeps two Qualcomm adjustments
([`adapter.rs`][wgpu-vkad] lines 2550 to 2553 and 3105 to 3108),
caps buffers below 2 GiB on Android (lines 1709 to 1717), and waits without a timeout before Android 11,
whose acquire ignores it ([`native.rs`][wgpu-sw] lines 473 to 484; all observed).

Bevy, a Rust engine on wgpu, shows the cost.
It added daily runs on real Android devices in 0.11
([Bevy 0.11][bevy-11]; ended in January 2025, [`R4-05`][p405-tested]),
turned off GPU preprocessing on Adreno 6xx in 0.14 and widened it to Adreno 730 and earlier in 0.15
([0.14][bevy-14]; [0.15][bevy-15]),
and in 0.16 marks Android Vulkan as partial for GPU-driven rendering,
with drivers "known to exhibit bugs in Bevy's workloads are denylisted" ([Bevy 0.16][bevy-16]).
Of the other stacks, ash's README claims Vulkan 1.1 to 1.4 on its main branch but its last release, 0.38.0,
dates from 2024-04-01 ([ash][ash]; [crates.io][crates-ash]); vulkano documents no Android set-up ([vulkano][vulkano]);
miniquad offers OpenGL ES 2 and 3 on Android, with no Vulkan ([miniquad][miniquad]; observed).
No studied Rust emulator is recorded drawing through wgpu on Android ([`R1-67`][r67]; secondary).

Size has no published figure for Android.
One user reports wgpu 29.0.3 adding about 4.5 MiB to a Linux release binary
([issue 9713][wgpu-9713]; lead);
a contributor reports that naga stays linked even with passthrough shaders,
and a maintainer says making it optional is still planned (same issue; lead).

### The surface, rotation, colour, and caches

wgpu's [Android page][wgpu-andpage] says to create the surface on resume and drop it on suspend,
and [winit 0.30.13][winit] requires all render surfaces to be dropped
before the suspend callback returns. [android-activity 0.6.1][android-activity] offers NativeActivity and GameActivity,
and by default rotation destroys and re-creates the activity (observed). wgpu takes any native window handle,
so a Kotlin app can own the window and hand it to Rust ([mobile integration][wgpu-mobile]; observed).
Android's [SurfaceView][and-sv] holds a surface only between its created and destroyed callbacks,
and views drawn over it cost an alpha-blended composite each time the surface changes;
[TextureView][and-tv] copies its content and gives HDR only in limited form, so Google recommends SurfaceView
(both last updated 2026-12-04; observed).
An overlay of touch controls drawn inside the game surface avoids that composite (inference; [`R2-13`][r213-touch]).

Vulkan leaves rotation to the app ([Vulkan engine support][and-native]).
Google's [pre-rotation guide][and-prerot]
(last updated 2026-12-03)
saw the compositor regularly pre-empt the app, costing 1 to 3 ms of frame time, on a Pixel 4 XL,
and "Handling orientation properly stops GPU preemption by SurfaceFlinger almost entirely,
while the GPU frequency drops 40% as the boosted frequency used by the Android Compositor is no longer needed." wgpu
always asks for the identity transform and treats Android's resulting "suboptimal" result as success
([`native.rs`][wgpu-sw] lines 238 and 526 to 530; observed), a change made in v0.16.0 ([changelog][wgpu-cl]).
So a landscape wgpu app on a phone whose natural orientation is portrait pays the compositor's rotation (inference).
Google's [design notes][and-design] (last updated 2026-03-06) add
that apps should fall back to OpenGL ES rather than use a software Vulkan such as SwiftShader,
and that Vulkan drivers leave pipeline reuse to the app.

wgpu's [pipeline cache][wgpu-pc] says "on some platforms, especially Android,
drivers leave this to the application to implement", and advises a key derived from the adapter and an atomic write;
the cache works on Vulkan only, so the GLES path has none (same page; observed). naga writes GLSL ES 300 and 310 only
([naga GLSL][naga-glsl]).
wgpu 30 added surface colour spaces: GLES offers sRGB only, and Vulkan offers Display P3, scRGB, HDR10,
and HLG as the driver allows ([changelog][wgpu-cl] lines 686 to 716); its HDR display query has no Android source
([`native.rs`][wgpu-sw] lines 22 to 48; observed).
Swapchain blocking differs across devices, drivers, and present modes,
so Google says to synchronise with fences and semaphores
([Vulkan engine support][and-native]); this bears on [`R2-07`][r207-hosts]'s pacing (inference).

### What conformance and testing tools cover

Conformance checks the API contract once, at certification.
From Android 11 the dEQP runner skips tests above the device's claimed level,
and "Such tests are reported as trivially passing." ([Implement Vulkan][aosp-impl]); a device may claim the 2019 list
([Android 16 CDD][cdd16]).
Nothing in the CTS or the [Khronos conformance process][khr-conf] covers performance, unclaimed features,
or later driver regressions (inference from the three sources), which are the parts emulators trip.
Google lets developers propose a CTS test for a Vulkan bug they meet ([Vulkan engine support][and-native]; observed).

The [Android Emulator][and-emu] (last updated 2026-11-13) renders through the host GPU or SwiftShader, Mesa,
or ANGLE in software, never through a phone vendor's driver, so it tests glue and API use, not vendor bugs (inference).
PPSSPP builds five Android variants in CI but runs no test on Android ([`build.yml`][pp-ci] lines 254 to 282; observed).
The Khronos [validation layer][and-val]
(last updated 2026-12-03)
is packaged in the APK, or loaded from outside it for a debuggable app or one that sets a manifest flag;
it finds the app's errors, not the driver's (inference).
[AGI][and-agi] profiles Adreno, Mali, and PowerVR GPUs but lists supported phones only up to the Pixel 7 and Galaxy S21,
and not the emulator ([AGI devices][and-agi-dev], last updated 2026-02-26; observed).
[RenderDoc][rd-android] captures on debuggable apps, but "portability of captures between hardware is not guaranteed."
([RenderDoc FAQ][rd-faq]);
a guest-level replay such as a Dolphin FIFO log is portable ([`R2-15`][r215-harn]; inference).

Device farms do not list GPUs.
[Firebase Test Lab][fb-loop] runs "game loop" tests in which the app runs its own scenario and writes a log,
and advises against virtual devices for them;
neither its [device page][fb-dev] nor the AWS [device][aws-dev] or [API][aws-api] pages names a GPU
(searched for Adreno, Mali, PowerVR, Xclipse, and GPU).
Test Lab shuts down on 2027-09-30; its successor is in preview and needs billing ([`R4-11`][r411-farms]).
Ten physical devices for five minutes a day costs about 1.67 US dollars on Firebase's Blaze plan
after its 30 free minutes, and 8.50 on AWS at 0.17 a minute after a one-time 1,000 free minutes
([Firebase pricing][fb-price]; [AWS pricing][aws-price]; calculated).

### Legal risks

These are findings for the project's records, not legal advice.
Qualcomm's driver binaries are proprietary,
and a collection that redistributes them extracted from devices carries the risk of distribution without a licence
(inference from the collection's README).
An emulator that bundled or downloaded such a binary would take that risk on;
one that loads only a file the user picks does not distribute it (inference).
Turnip builds come from Mesa, whose code is mostly MIT-licensed, with per-file exceptions
([Mesa licence][mesa-lic]; observed).
AOSP says Android does not allow loading external code into a non-debuggable process on production devices,
in the context of layers ([Implement Vulkan][aosp-impl]; observed);
whether Play's policy permits in-app driver loading is [`R3-06`][ph3]'s question. libadrenotools is BSD-2-Clause,
and wgpu, naga, ash, winit, android-activity, and miniquad are MIT or Apache-2.0
(their [crates.io][crates] records; observed), which a GPL-3.0 work can take in ([`R0-03`][r03-deps]; secondary).
Dolphin's Android driver file ([`GpuDriver.cpp`][dol-gpud]) is headed as based on Skyline under MPL-2.0,
while its loader, [`VulkanLoader.cpp`][dol-vkl], carries only Dolphin's GPL-2.0-or-later header (observed);
code derived from the driver file would carry MPL terms (inference).
Rustalgia writes its own.

## Options and trade-offs

The options differ in which APIs Rustalgia drives and through what layer; option 4 adds to any of the others.

### 1. Vulkan only, with a minimum profile

- **What:** one Vulkan renderer that requires Vulkan 1.1 and AVP 2022, read from the driver at run time;
  other devices get the software renderer.
- **Costs:** about 20 % of handhelds lose the GPU path, 7 % because they have no Vulkan
  ([Profiles and device share](#profiles-and-device-share); calculated);
  software Vulkan and failing drivers have nowhere to go; Google advises an OpenGL ES fallback for older devices
  ([Vulkan engine support][and-native]).
- **Gains:** one back end to test and one bug table; the API Google now calls official, on which ANGLE also runs;
  a pipeline cache; lower driver overhead ([Vulkan overview][and-vkov]; observed).
- **Used by:** Google's recommended minimum for Vulkan games
  ([Vulkan engine support][and-native]);
  the evidence does not establish which studied emulator ships Vulkan alone on Android.

### 2. Vulkan with an OpenGL ES fallback, on native layers

- **What:** Rustalgia's own Vulkan back end through ash and its own OpenGL ES 3.x back end.
- **Costs:** two back ends and two bug tables, as Dolphin's GL and Vulkan rows show ([`DriverDetails.cpp`][dol-dd]);
  unsafe, unvalidated code; ash has no release since 2024 and vulkano documents no Android set-up;
  no Rust emulator studied writes its own layer ([`R2-05`][r205-thin]; secondary).
- **Gains:** about 99.5 % of handhelds reached; full control of pre-rotation, semaphores, extensions,
  and driver loading; Vulkan features wgpu does not expose, such as logic operations, where the driver has them.
- **Used by:** Dolphin, PPSSPP, and Azahar, each in C++, which carry OpenGL and Vulkan
  ([`R2-05`][r205-render]; secondary).

### 3. wgpu across both

- **What:** wgpu's Vulkan back end first and its OpenGL ES back end as fallback,
  behind Rustalgia's own record of required abilities, as [`R2-05`][r205-rec] recommends for every host.
- **Costs:** no Android GPU in wgpu's CI; no pre-rotation; on GLES no pipeline cache, sRGB only,
  shaders at ES 3.0 or 3.1, and no compute on 3.0; Vulkan requirements not checked against the profiles;
  naga always linked ([wgpu and other Rust stacks](#wgpu-and-other-rust-stacks-on-android));
  a breaking release every three months ([wgpu README][wgpu-readme] line 114).
- **Gains:** one code path on both APIs and every host; driver fixes made once for every wgpu user,
  such as the Mali semaphore leak; documented lifecycle and cache guidance; MIT or Apache-2.0.
- **Used by:** Bevy, with device CI and a driver deny list
  ([Bevy 0.11][bevy-11]; [Bevy 0.16][bevy-16]); four Rust emulators on the desktop ([`R2-05`][r205-crates]; secondary).

### 4. User-supplied custom drivers as an option

- **What:** an opt-in setting on arm64 Adreno phones that loads a driver file the user picks, such as Turnip,
  through libadrenotools, and falls back to the system driver if loading fails.
- **Costs:** Adreno only, 6xx and later for Turnip; a separate driver class in the bug table; support load;
  the Play question in [`R3-06`][ph3]; legal risk if Rustalgia ever ships or fetches Qualcomm binaries;
  whether wgpu can drive a driver loaded this way was not established.
- **Gains:** newer Vulkan and fixes on phones whose vendor drivers are stale (inference); BC textures on Adreno;
  users of Adreno 6xx and later phones with stale vendor drivers may keep the fast path (inference).
- **Used by:** Dolphin, PPSSPP since 1.17, Azahar, and Eden for the BC patch
  ([Custom drivers](#custom-drivers-turnip-and-libadrenotools)).

### Recommendation

For the owner to decide, as the pull request lists:

- **API floor:** Vulkan 1.1 with AVP 2022, checked against the driver's reported version and profile at run time,
  never inferred from the Android version; Vulkan 1.3 features only behind a check,
  since about 27 % of handhelds have it.
- **Stack and fallback:** option 3, wgpu, with OpenGL ES 3.1 through wgpu as the fallback for devices without the floor,
  with software Vulkan, or on the deny list, and the software renderer of [`R2-05`][r205-rec] as last resort.
  ES 3.1 rather than 3.0 because wgpu has no compute on 3.0
  ([`R2-05`][r205-host]; secondary), and 98.6 % of handhelds have 3.1 (calculated).
  The app logs which API and driver served each session, since silent fallback is common.
- **Workaround policy:** one data table keyed by driver identifier, then vendor number, then name,
  with version bounds decoded per vendor; each row names its evidence and a test that shows the bug;
  a feature is off on a matching driver until that test passes, with a user override that is reported, as Dolphin does,
  and a report that is opt-in; fixes that belong to wgpu go upstream rather than into a fork.
- **Custom drivers:** option 4 later, as an opt-in for files the user picks, never bundled or downloaded,
  once [`R3-06`][ph3] clears it and [`R4-05`][n405] shows wgpu can use the loaded driver.

The reasons: the floor is Google's own minimum and reaches about 80 % of handhelds,
and the fallback reaches nearly all the rest
(98.6 % have OpenGL ES 3.1; calculated),
at the cost of a second, best-effort path in wgpu (inference); the bug lists show that no floor removes driver bugs,
so the table matters more than the floor; and wgpu keeps one code path, consistent with R2-05,
while its gaps on Android are ones Rustalgia can test and fix.

## Implications for Rustalgia

- **[`R4-05`][n405], graphics libraries:** check wgpu's Vulkan requirements
  and Rustalgia's required abilities against the AVP 2022 file once Vulkan-Profiles is in the register;
  establish whether wgpu can take an instance from a driver loaded by libadrenotools;
  weigh the pre-rotation gap and the GLES gaps (no cache, sRGB only) against option 2
  ([wgpu and other Rust stacks](#wgpu-and-other-rust-stacks-on-android); options 2 and 3).
- **[`R5-08`][ph5], binary size:** measure wgpu with and without its GLES back end, with naga linked,
  against an ash-based layer, per ABI, since no Android figure is published.
- **[`R4-11`][n411], device testing:** the matrix covers Adreno on Qualcomm's driver, Adreno on Turnip, Mali, PowerVR,
  and Xclipse with ANGLE, mapped to farm models by hand since farms list no GPU;
  the Android Emulator runs validation and glue tests on every change, physical devices the vendor bugs;
  the headless runner of [`R2-15`][r215-harn] is built as a game-loop entry point so the same tests run on a farm
  ([What conformance and testing tools cover](#what-conformance-and-testing-tools-cover)).
- **[`R2-05`][r205-impl]'s hand-off on host abilities:** on Android, expect no BC textures
  (ASTC and ETC only),
  points one pixel wide on Adreno, geometry shaders possibly missing
  (Dolphin checks for them; which drivers lack them was not checked),
  timeline semaphores and extended dynamic state refused on some drivers, and a pipeline cache the app must keep;
  each ability needs a slower path chosen per driver,
  and the profiles' coverage of dual-source blending and logic operations is in [`R4-05`][p405-android].
- **The ADR on the graphics stack** records the floor, the fallback, and the workaround table of the Recommendation;
  the diagnostics that [`R2-15`][r215-compat]'s reports carry gain the API, driver identifier, and version.
- **[`R3-06`][ph3] and [`R3-04`][ph3]:** R3-06 judges in-app driver loading under Play policy;
  the Android shell owns a SurfaceView and passes it to Rust, dropping it on suspend,
  with touch controls drawn in the game surface
  ([The surface, rotation, colour, and caches](#the-surface-rotation-colour-and-caches)).

## Open questions

- How much does the compositor's rotation cost a landscape wgpu renderer on current phones,
  and does ANGLE's OpenGL ES run Rustalgia's shaders as fast as a vendor driver?
  Only a run answers; a [phase 5][ph5] spike on named phones.
- Which bugs do Xclipse drivers show under an emulator's workload?
  No published list was found (searched the emulator files named in Findings);
  devices chosen under [`R4-11`][n411] and run in phase 5 answer it.

## Sources

Every outside source was read on 2026-12-04; a commit in an address fixes its version,
and a Google page's "last updated" date is given at its first use above.
The approved notes were read at commit `03086b3` of `main`.

- Notes of this repository: [`R2-05`][r205-host], [`R2-07`][r207-hosts], [`R2-10`][r210-cross], [`R2-13`][r213-touch],
  [`R2-15`][r215-harn], [`R1-92`][r92-host], [`R1-14`][r14-sky], [`R1-19`][r19-android], [`R0-03`][r03-deps],
  and the studies of [Azahar][r36-video], [PPSSPP][r44], [Dolphin][r53], and [the Rust emulators][r67].
- Google, Android developer pages: [Vulkan engine support][and-native], [Android Vulkan Profiles][and-avp],
  [Vulkan overview][and-vkov], [API detection][and-detect], [distribution dashboard][and-dash],
  [Android 15 features][and-15], [Level Up guidelines][and-levelup], [pre-rotation][and-prerot],
  [design notes][and-design], [SurfaceView][and-sv], [TextureView][and-tv], [validation layer][and-val], [AGI][and-agi],
  [AGI devices][and-agi-dev], and [emulator acceleration][and-emu].
- Google, AOSP and blog (proposed for the register): [Implement Vulkan][aosp-impl], [Android 16 CDD][cdd16]
  (page last updated 2026-12-01, document dated 2025-12-02),
  [Android 17 CDD][cdd17] (page last updated 2026-12-04), [Android Q beta][blog-q] (2019-03-13),
  and [GDC 2025 post][blog-gdc] (2025-03-13).
- Khronos: [Vulkan Guide, platforms][vk-plat] and [profiles][vk-prof];
  [driver identifiers][vk-driverid] and [device properties][vk-props]
  (latest specification);
  [conformance][khr-conf]; Vulkan-Profiles [README][vkp] (blob `f02cd82d`), [licence file][vkp-lic]
  (blob `9a425d62`),
  and [changelog][vkp-cl] (latest entry Tools 1.4.370), on the default branch:
  the source guard refused the commit list of this unregistered repository (research log).
- Open-tier code, pinned: Dolphin [`DriverDetails.cpp`][dol-dd], [`DriverDetails.h`][dol-ddh],
  [`VulkanContext.cpp`][dol-vkc], [`VulkanLoader.cpp`][dol-vkl], and [`GpuDriver.cpp`][dol-gpud];
  PPSSPP [`thin3d.h`][pp-thin], [`thin3d_vulkan.cpp`][pp-tvk], [`VulkanContext.h`][pp-vkctx],
  [`VulkanLoader.cpp`][pp-vkl], [`GLFeatures.cpp`][pp-glf], [`history.md`][pp-hist], and [`build.yml`][pp-ci];
  Azahar [`vk_instance.cpp`][az-inst] and [`native.cpp`][az-native]; Eden [`vulkan_device.cpp`][eden-dev].
- wgpu at commit `b5241ea0`: [README][wgpu-readme], [changelog][wgpu-cl], [`Cargo.toml`][wgpu-cargo],
  [`ci.yml`][wgpu-ci], [Vulkan requirements][wgpu-vkreq], [Android page][wgpu-andpage],
  [mobile integration][wgpu-mobile], [Android test guide][wgpu-andtest], [`adapter.rs`][wgpu-vkad],
  and [`native.rs`][wgpu-sw]; [pipeline cache][wgpu-pc] and [naga GLSL][naga-glsl] 31.0.1; [issue 9713][wgpu-9713]
  (comments to 2026-07-01).
- Other Rust crates: [winit][winit] 0.30.13, [android-activity][android-activity] 0.6.1, [miniquad][miniquad] 0.4.11,
  [ash][ash] at `80e58569`, [vulkano][vulkano] at `697ed6d8`; Bevy release notes [0.11][bevy-11], [0.14][bevy-14],
  [0.15][bevy-15], and [0.16][bevy-16].
- crates.io records for [wgpu][crates-wgpu], [ash][crates-ash], winit, android-activity, naga,
  and miniquad ([crates.io][crates]).
- Drivers and tools: [ANGLE][angle] (blob `625b5cc3`) and [libadrenotools][adrenotools]
  (blob `b265f4c8`)
  READMEs, default branch, unpinned until both repositories are registered; Mesa's [Freedreno][mesa-fd],
  [Android][mesa-and], and [licence][mesa-lic] pages; the PCI ID database,
  [`0x13B5`][pci-13b5] and [`0x13B6`][pci-13b6]; [RenderDoc Android][rd-android] and [FAQ][rd-faq];
  Firebase [game loop][fb-loop], [pricing][fb-price], and [devices][fb-dev]
  (last updated 2026-12-03); AWS [devices][aws-dev], [device API][aws-api], and [pricing][aws-price].
  The driver collection `github.com/K11MCH1/AdrenoToolsDrivers`
  (README, default branch) is not linked: it redistributes proprietary driver binaries.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r205-host]: ../techniques/R2-05-video-3d.md#host-apis-and-what-they-can-express
[r205-render]: ../techniques/R2-05-video-3d.md#how-the-studied-renderers-are-built
[r205-crates]: ../techniques/R2-05-video-3d.md#rust-graphics-crates
[r205-thin]: ../techniques/R2-05-video-3d.md#a-thin-layer-over-the-native-apis
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r205-impl]: ../techniques/R2-05-video-3d.md#implications-for-rustalgia
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r213-touch]: ../techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins
[r215-harn]: ../techniques/R2-15-verifying-accuracy.md#harnesses-in-the-studied-projects-and-which-ones-gate-a-merge
[r215-compat]: ../techniques/R2-15-verifying-accuracy.md#compatibility-lists
[r92-host]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r14-sky]: ../systems/nintendo/R1-14-nintendo-switch-family.md#the-two-originals-and-skyline
[r19-android]: ../systems/sony/R1-19-playstation-2-family.md#other-pcsx2-lineages
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r36-video]: ../../emulators/nintendo/R1-36-azahar.md#video
[r44]: ../../emulators/sony/R1-44-ppsspp.md
[r53]: ../../emulators/nintendo/R1-53-dolphin.md
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[and-native]: https://developer.android.com/games/develop/vulkan/native-engine-support
[and-avp]: https://developer.android.com/ndk/guides/graphics/android-vulkan-profile
[and-vkov]: https://developer.android.com/games/develop/vulkan/overview
[and-detect]: https://developer.android.com/games/develop/vulkan/detect-rendering-api
[and-dash]: https://developer.android.com/about/dashboards
[and-15]: https://developer.android.com/about/versions/15/features
[and-levelup]: https://developer.android.com/games/guidelines
[and-prerot]: https://developer.android.com/games/optimize/vulkan-prerotation
[and-design]: https://developer.android.com/ndk/guides/graphics/design-notes
[and-sv]: https://developer.android.com/reference/android/view/SurfaceView
[and-tv]: https://developer.android.com/reference/android/view/TextureView
[and-val]: https://developer.android.com/ndk/guides/graphics/validation-layer
[and-agi]: https://developer.android.com/agi
[and-agi-dev]: https://developer.android.com/agi/supported-devices
[and-emu]: https://developer.android.com/studio/run/emulator-acceleration
[aosp-impl]: https://source.android.com/docs/core/graphics/implement-vulkan
[cdd16]: https://source.android.com/docs/compatibility/16/android-16-cdd
[cdd17]: https://source.android.com/docs/compatibility/17/android-17-cdd
[blog-q]: https://android-developers.googleblog.com/2019/03/introducing-android-q-beta.html
[blog-gdc]: https://android-developers.googleblog.com/2025/03/building-excellent-games-with-better-graphics-and-performance.html
[vk-plat]: https://docs.vulkan.org/guide/latest/platforms.html
[vk-prof]: https://docs.vulkan.org/guide/latest/vulkan_profiles.html
[vk-driverid]: https://registry.khronos.org/vulkan/specs/latest/man/html/VkDriverId.html
[vk-props]: https://registry.khronos.org/vulkan/specs/latest/man/html/VkPhysicalDeviceProperties.html
[khr-conf]: https://www.khronos.org/conformance/
[vkp]: https://github.com/KhronosGroup/Vulkan-Profiles/blob/main/README.md
[vkp-lic]: https://github.com/KhronosGroup/Vulkan-Profiles/blob/main/LICENSE.md
[vkp-cl]: https://github.com/KhronosGroup/Vulkan-Profiles/blob/main/CHANGELOG.md
[angle]: https://github.com/google/angle/blob/main/README.md
[adrenotools]: https://github.com/bylaws/libadrenotools/blob/master/README.md
[mesa-fd]: https://docs.mesa3d.org/drivers/freedreno.html
[mesa-and]: https://docs.mesa3d.org/android.html
[mesa-lic]: https://docs.mesa3d.org/license.html
[pci-13b5]: https://pci-ids.ucw.cz/read/PC/13b5
[pci-13b6]: https://pci-ids.ucw.cz/read/PC/13b6
[dol-dd]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/DriverDetails.cpp
[dol-ddh]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/DriverDetails.h
[dol-vkc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends/Vulkan/VulkanContext.cpp
[dol-vkl]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoBackends/Vulkan/VulkanLoader.cpp
[dol-gpud]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/jni/GpuDriver.cpp
[pp-thin]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/thin3d.h
[pp-tvk]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/Vulkan/thin3d_vulkan.cpp
[pp-vkctx]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/Vulkan/VulkanContext.h
[pp-vkl]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/Vulkan/VulkanLoader.cpp
[pp-glf]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/GPU/OpenGL/GLFeatures.cpp
[pp-hist]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/history.md
[pp-ci]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/.github/workflows/build.yml
[az-inst]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/video_core/renderer_vulkan/vk_instance.cpp
[az-native]: https://github.com/azahar-emu/azahar/blob/c5177f309d4f4efac669623dddeb08e2e5262da1/src/android/app/src/main/jni/native.cpp
[eden-dev]: https://git.eden-emu.dev/eden-emu/eden/src/commit/8caacfe80d70fb09f155f8d547b421666f564520/src/video_core/vulkan_common/vulkan_device.cpp
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/README.md
[wgpu-cl]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/CHANGELOG.md
[wgpu-cargo]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu/Cargo.toml
[wgpu-ci]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/.github/workflows/ci.yml
[wgpu-vkreq]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu/src/documentation/platforms/vulkan_requirements.rs
[wgpu-andpage]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu/src/documentation/platforms/android.rs
[wgpu-mobile]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu/src/documentation/platforms/mobile_app_integration.rs
[wgpu-andtest]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/docs/running-tests-on-android-and-ios.md
[wgpu-vkad]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu-hal/src/vulkan/adapter.rs
[wgpu-sw]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu-hal/src/vulkan/swapchain/native.rs
[wgpu-pc]: https://docs.rs/wgpu/31.0.1/wgpu/struct.PipelineCache.html
[naga-glsl]: https://docs.rs/naga/31.0.1/naga/back/glsl/index.html
[wgpu-9713]: https://github.com/gfx-rs/wgpu/issues/9713
[winit]: https://docs.rs/winit/0.30.13/winit/application/trait.ApplicationHandler.html
[android-activity]: https://docs.rs/android-activity/0.6.1/android_activity/
[miniquad]: https://docs.rs/miniquad/0.4.11/miniquad/
[ash]: https://github.com/ash-rs/ash/blob/80e5856982af6651d56337f9a10e46308145c2d2/README.md
[vulkano]: https://github.com/vulkano-rs/vulkano/blob/697ed6d8059bb8d6e246eadd5a346636d58bf478/README.md
[bevy-11]: https://bevy.org/news/bevy-0-11/
[bevy-14]: https://bevy.org/news/bevy-0-14/
[bevy-15]: https://bevy.org/news/bevy-0-15/
[bevy-16]: https://bevy.org/news/bevy-0-16/
[rd-android]: https://renderdoc.org/docs/how/how_android_capture.html
[rd-faq]: https://renderdoc.org/docs/getting_started/faq.html
[fb-loop]: https://firebase.google.com/docs/test-lab/android/game-loop
[fb-price]: https://firebase.google.com/docs/test-lab/usage-quotas-pricing
[fb-dev]: https://firebase.google.com/docs/test-lab/android/available-testing-devices
[aws-dev]: https://docs.aws.amazon.com/devicefarm/latest/developerguide/devices.html
[aws-api]: https://docs.aws.amazon.com/devicefarm/latest/APIReference/API_Device.html
[aws-price]: https://aws.amazon.com/device-farm/pricing/
[crates]: https://crates.io/
[crates-wgpu]: https://crates.io/crates/wgpu
[crates-ash]: https://crates.io/crates/ash
[r411-farms]: ../rust-stack/R4-11-devices-and-ci.md#device-farms-and-their-churn
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[p405-android]: ../rust-stack/R4-05-graphics-libraries.md#android-the-profiles-against-wgpu-and-the-guests
[p405-tested]: ../rust-stack/R4-05-graphics-libraries.md#how-wgpu-is-tested
