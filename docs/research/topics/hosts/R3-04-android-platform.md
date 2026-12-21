---
title: "Android: native code, storage, audio, and thermals"
roadmap_item: R3-04
status: approved
date: 2026-12-04
---

# Android: native code, storage, audio, and thermals

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Native code: the NDK, ABIs, and 16 KiB pages](#native-code-the-ndk-abis-and-16-kib-pages)
  - [Executable memory and Play's rule on code](#executable-memory-and-plays-rule-on-code)
  - [Activities, JNI threads, and the Rust glue](#activities-jni-threads-and-the-rust-glue)
  - [Storage by Android version, and the document trees](#storage-by-android-version-and-the-document-trees)
  - [All files access, app storage, backup, and sync](#all-files-access-app-storage-backup-and-sync)
  - [How the studied Android ports reach files](#how-the-studied-android-ports-reach-files)
  - [The audio stack, its paths, and device latency](#the-audio-stack-its-paths-and-device-latency)
  - [Rust audio crates and two emulators' audio and input](#rust-audio-crates-and-two-emulators-audio-and-input)
  - [Input and controllers](#input-and-controllers)
  - [Thermals and performance hints](#thermals-and-performance-hints)
  - [Memory, the low-memory killer, and device spread](#memory-the-low-memory-killer-and-device-spread)
- [Options and trade-offs](#options-and-trade-offs)
  - [Activity A: GameActivity with a thin Kotlin shell](#activity-a-gameactivity-with-a-thin-kotlin-shell)
  - [Activity B: A full Kotlin interface over a native view](#activity-b-a-full-kotlin-interface-over-a-native-view)
  - [Storage A: Document trees, read in place](#storage-a-document-trees-read-in-place)
  - [Storage B: Importing into app storage](#storage-b-importing-into-app-storage)
  - [Audio A: AAudio directly](#audio-a-aaudio-directly)
  - [Audio B: Oboe](#audio-b-oboe)
  - [Audio C: cpal](#audio-c-cpal)
  - [Performance A: ADPF hints and thermal monitoring](#performance-a-adpf-hints-and-thermal-monitoring)
  - [Performance B: No ADPF](#performance-b-no-adpf)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what Android offers and demands for native code, storage, audio, input, and sustained performance,
and how Rustalgia's Android frontend should use it.

Android runs a Rust core as one native library per ABI, loaded by an activity; Play requires 64-bit builds
(Play's 64-bit page, read in its upper part only, as "Native code" says),
and from 1 February 2027 updates that do not support 16 KiB pages are refused ([page sizes][page-sizes]).
Files reach the app through document trees that the user grants, as descriptors, not paths; audio goes through AAudio,
directly or through a library; and performance is steered by hints,
because phones throttle under sustained load and Google advises against pinning threads.
The evidence favours a Kotlin interface over a native view, document trees with a fallback copy,
cpal on AAudio with an API 27 floor, and performance hints with thermal monitoring; the owner decides.

Three points matter most to Rustalgia.
The core must read the page size at run time and never assume 4 KiB,
or fast memory and any code cache break on 16 KiB devices
([Google's page-size guide][page-sizes]; inference for the emulator layers).
The core must take files as descriptors or byte streams from the frontend,
because a read-only descriptor from a document provider is not promised to seek ([ContentResolver reference][resolver]).
And the core must stop cleanly at any return and run on threads the frontend can name to the system,
so that the frontend can pause on thermal or memory pressure and give the system a hint session.

## Scope

- Question: what does Android offer and demand for native code, storage, audio, input, and sustained performance,
  and how should Rustalgia's Android frontend use it?
- Covered: the NDK, ABIs, page size, executable memory, activities and JNI threads, building Rust, storage and backup,
  audio paths and latency, input and controllers, thermals, performance hints, memory limits, and device spread.
  Left to other items on the [roadmap][ph3]: graphics drivers (`R3-05`), Play policy and distribution (`R3-06`),
  the cross-platform layer ([`R3-09`][r309]), the user interface ([`R3-10`][r310]),
  and in [phase 4][ph4] the Kotlin binding (`R4-03`) and audio and input libraries (`R4-06`).
- Builds on the approved notes by link and does not repeat them: [`R1-92`][r92-mobile], [`R2-10`][r210-cross],
  [`R2-01`][r201-host], [`R2-02`][r202-page], [`R2-06`][r206-open], [`R2-07`][r207-hosts], [`R2-11`][r211-files],
  [`R2-13`][r213-host], and the studies of [DuckStation][r40], [PPSSPP][r44-states], [Dolphin][r53], [Azahar][r36-poor],
  and [the Rust emulators][r67-rba].
  A claim cited to a note rests on that note and carries its markers.
- Platform versions: Android 16 and 17 Compatibility Definitions, NDK r30
  (the current LTS), Play's target of API 36 from 2026-08-31, and the 16 KiB rule dated 2027-02-01.
  Every page was read on 2026-12-04; each Google page's own "Last updated" date is given in Sources.
- Outside sources, by tier under [ADR 0006][adr6] and the [register][reg]:
  - Open tier, code read one file at a time at a pinned commit and described at the level of parts: PPSSPP, Dolphin,
    RetroArch, melonDS Android, Lemuroid, and rustboyadvance-ng; one PPSSPP issue.
  - Not consoles ("other"): Google's Android developer pages and Play Console Help, the Rust documentation,
    rust-lang/rust, cpal, and the android-activity README at pinned commits, and crates.io records.
  - Press, secondary: three Android Authority articles.
    Open prose: a web-archive capture of the AetherSX2 FAQ.
  - Read as prose only, proposed for the register in this change:
    AOSP documentation and the Compatibility Definitions on source.android.com, Oboe's README and documentation,
    the READMEs of oboe-rs, cargo-ndk, and rust-android-gradle,
    and Google Maven records for three Jetpack games libraries.
  - Every source read is open, "other", or prose, so no reader session was needed.
- Not examined: every path the register closes in the open repositories read, among them PPSSPP's `core/hle`,
  `core/dialog`, `ext/libkirk`, and `assets/flash0`; Dolphin's `source/core/core/ios`, `source/core/core/hle`,
  and `data/sys`; RetroArch's `core_signing_keys` and `deps/rcheevos/src/rhash/hash_encrypted`;
  and rustboyadvance-ng's `core/src/bios` and `core/benches/roms/normatt`, in the register's lower case;
  a folder stands for its files.
  Also not read: the system-image download list with checksums on Play's 64-bit page
  (see "Native code" under Findings),
  AOSP's SELinux policy on an unregistered host, and Play Console pages behind a sign-in.
  No line range inside an open file was skipped under the hazard rule: none of the files read held system software,
  keys, or firmware data.
- How claims were checked: four evidence gatherers read the sources; this writer worked from their reports alone,
  with no further fetch; three independent verifiers who saw only this note checked it against its sources,
  and a fix pass fetched each disputed source again and applied their findings (research log).
  The markers are those of the [research guide][conv].
  Nothing was built or run.

## Findings

### What the approved notes already settle

[`R2-10`][r210-cross] records JNI's per-thread environment, Android's ranked JNI advice, direct byte buffers,
unwind rules, and the JNI surfaces of PPSSPP and Dolphin.
[`R2-01`][r201-host] records that Android forbids running files from the writable app directory,
and [`R2-02`][r202-page] how Dolphin and PCSX2 fit guest pages onto larger host pages.
[`R2-07`][r207-hosts] records Android buffer sizes, burst tuning, PPSSPP's Oboe stream and hint session,
and Dolphin's OpenSL ES output.
[`R2-11`][r211-files] records document-tree grants, Play's All files access policy, Azahar's refused request,
the three path-based ports' bridges, and the 25 MB Auto Backup limit.
[`R2-13`][r213-host] records Android's key and motion events and that gilrs has no Android backend,
and [`R1-92`][r92-mobile] that Azahar's low-level audio is too slow on Android.
The findings below add what those notes leave open.

### Native code: the NDK, ABIs, and 16 KiB pages

The current NDK is r30, labelled the latest LTS, with r31 beta 1 as pre-release
([NDK downloads][ndk-dl]).
r24 removed GNU as and GDB and non-Neon devices, and r26 dropped API levels 19 and 20
([NDK history][ndk-hist]), so the NDK's floor is API 21 (inference).
The Rust project supports the most recent LTS NDK and, by default, all API levels it supports
([rustc Android page][rustc-android]).
Rust's Android targets for 32-bit and 64-bit Arm and x86 are Tier 2 without host tools,
"guaranteed to build" with official standard libraries but without guaranteed test runs; riscv64-linux-android is Tier 3
([platform support][rustc-platform]).

The NDK's arm64-v8a baseline is "Armv8.0 only", and x86_64 is x86-64-v2;
the page asks for run-time probing and a fallback for later x86 features
([NDK ABIs][ndk-abis]), and the same follows for later Arm features from the Armv8.0 baseline (inference).
On arm64-v8a the `x18` register is reserved for the shadow call stack, so a recompiler must not allocate it
(inference from the same page).
Rust's aarch64 Android target turns on out-of-line atomics
([target file][rust-aarch64], line 26; observed); that they choose the instruction form at run time is from memory.
Gradle builds every non-deprecated ABI unless filtered, and a missing ABI installs but crashes at run time
([NDK ABIs][ndk-abis]).

Play requires 64-bit support: each 32-bit ABI shipped needs its 64-bit partner, judged per release
(Play's 64-bit page, `developer.android.com/google/play/requirements/64-bit`, last updated 2026-12-03;
read by a gatherer in its upper part only, and not opened by the verifiers
(research log); not linked because its lower part lists system-image downloads with checksums, which were not read).
The Android 16 Compatibility Definition still allows a handheld with only a 32-bit ABI, with memory floors from 416 MB,
and adds that a non-low-RAM handheld with a 64-bit ABI must support Vulkan 1.1
([CDD 16][cdd16], 3.3.1, 7.1.4.2, and 7.6.1).
A 32-bit build would need a second recompiler back end and a 4 GiB address space too small for a fast-memory mirror
([`R2-02`][r202-page]; inference), so arm64-v8a and x86_64 suffice (inference).

Since Android 15, devices may run with 16 KiB pages, and apps with NDK libraries must be rebuilt for them.
Play's rule: "all apps targeting Android 15
(API level 35) and higher must support 16 KB memory page sizes on 64-bit devices on Google Play.
Starting February 1, 2027, if your app updates don't support 16 KB memory page sizes,
you won't be able to release these updates." ([page sizes][page-sizes]).
Libraries need 16 KiB ELF segment alignment,
which NDK r28 and later give by default and r27 gives only with a linker flag;
code must read the page size at run time and review every page-aligned mapping;
a backward-compatibility mode runs 4 KiB-aligned apps with a warning,
but Google says apps "should still be 16 KB aligned" (same page).
In Google's initial testing, which it says actual devices will likely not match,
16 KiB devices launched apps 3.16 % faster on average under memory pressure
and drew 4.56 % less power at launch on average (same page).
Neither Rust's aarch64 target file nor its shared Android base file sets a page-size option
([target file][rust-aarch64]; [base file][rust-android-base], lines 1 to 13; observed),
so a Rust library's alignment comes from the NDK linker (inference). rustboyadvance-ng pins NDK 27.1 with no page-size
option ([build.gradle][rbng-gradle], lines 1 to 11 and 43 to 50; observed), so its library is most likely 4 KiB aligned
(inference; not built; confirmed by its plugin version in [`R4-03`][p403-build]).
For an emulator, protection changes on a code cache and fast-memory mirrors work in whole pages,
so the unit that can flip is 16 KiB on such devices (inference).

### Executable memory and Play's rule on code

Android 10 made running a file from the app's home directory a W^X violation,
and for apps targeting it bars running such files and patching a loaded library's code to disk
([Android 10 changes][a10]);
Android 14 requires apps targeting it to mark dynamically loaded DEX, JAR, and APK files read-only
([Android 14 changes][a14]).
Play's policy says an app "may not download executable code
(such as dex, JAR, .so files)
from a source other than Google Play",
with an exception for code in "a virtual machine or an interpreter
where either provides indirect access to Android APIs" ([Device and Network Abuse][play-code]; no version shown).
No maker page found states the rule for anonymous executable memory
(searched the Android 10 and 14 pages, the page-size and ABI guides, and the CDD for "JIT", "W^X", and "executable");
the precedent is DuckStation's recompiler on Play ([`R1-40`][r40])
and Dolphin's Android fault handler ([`R2-02`][r202-page]) (inference from those notes).
A recompiler runs guest code with no access to Android APIs, which fits the exception better than the ban (inference);
the policy names no emulator, so a reviewer reading it as downloaded code is a store risk, recorded as a finding.

### Activities, JNI threads, and the Rust glue

A native activity lets an app have no Java code, but its callbacks run on the main thread and must not block
([NDK concepts][ndk-concepts]).
GameActivity is a Jetpack library descended from it: it renders into a SurfaceView, has its own touch, key,
and text input path, derives from the compatibility activity so other Jetpack parts work,
and ships every two weeks or so instead of yearly; Google:
"We strongly recommend using GameActivity for new games and other C/C++ intensive applications." ([GameActivity][ga]).
Its glue buffers input since the last poll and by default passes motion only from the touch screen,
so a game must widen the filter for controllers ([GameActivity get started][ga-start]).
The stable release is 4.4.2 (6 May 2026), and 4.3.0-alpha01 made 16 KiB pages the default
([games releases][jetpack-games]); its Maven record names Apache-2.0 ([games-activity 4.4.2 record][ga-pom]).

android-activity 0.6.1 (MIT or Apache-2.0) loads a Rust library through either activity,
runs the app's entry on its own thread, and marshals lifecycle and input events
([android-activity README][aa-readme]; [crates.io][cr-aa]).
Its README says a native activity is "technically the only way to build a native Android application purely in Rust"
but has no on-screen keyboard, that "It's not possible to subclass an Activity from Rust / JNI code alone",
and that a patch release may raise the GameActivity version it needs, outside its semver promise.
The ndk crate's last release, 0.9.0, dates from 2024-04-26 ([crates.io][cr-ndk]), a maintenance risk (inference).

A thread made in native code has no JNI environment until attached, and class look-ups from it use the system loader,
which does not know the app's classes;
Google advises caching classes and registering native methods in the library-load callback
([JNI tips][jni-tips], "Threads" and "FindClass").
An emulation thread made in Rust that calls back into Kotlin therefore needs classes cached at load,
or hands calls to a queue drained once a frame, as PPSSPP does ([`R2-10`][r210-cross]; inference).

Rust reaches Gradle through cargo-ndk, which finds the NDK and writes libraries where Android expects them
([cargo-ndk README][cargo-ndk]),
or Mozilla's Gradle plugin, whose current release needs Android Gradle Plugin 9.0
([rust-android-gradle README][rag]);
rustboyadvance-ng's CI uses the plugin
([build.yml][rbng-ci], lines 62 to 118); its v0.11.0 needs Android Gradle plugin 9 ([`R4-12`][r412-android]).
The AGDK also offers Frame Pacing, Game Controller, and Memory Advice libraries in C or C++ ([AGDK][agdk]).

### Storage by Android version, and the document trees

Apps targeting Android 10 get scoped storage;
from Android 11 targets the broad write permission has no effect and the legacy opt-out flag is ignored
([storage overview][storage]; [Android 11 storage][a11-storage]).
Play requires new apps and updates to target API 36 from 2026-08-31
([Play target API][play-target]), so no opt-out survives in a Play build (inference).
From Android 11 an app cannot read other apps' data folders,
and a document-tree grant cannot cover the root of internal storage, an SD card's root, or Downloads
([Android 11 storage][a11-storage]; [access documents][saf]),
so a user keeps games in a sub-folder and grants that (inference).
Direct paths work for media files only, and random access through them "can be up to twice as slow"
([media files][media]); game images are not media (inference).

A tree grant covers every file below the folder,
but Google warns that iterating many files through it may reduce performance, with no figure ([access documents][saf]).
Creating a document never overwrites: a same-named file gets a numbered suffix
(same page), so a save is rewritten by opening it with truncation (inference).
A virtual document, from Android 7.0, has no binary form and must be converted to another type before it is read
(same page).
The decisive fact for an emulator: a descriptor opened read-only or write-only "could be a pipe
or socket pair to enable streaming of data",
while "Opening with the "rw" mode implies a file on disk that supports seeking." ([ContentResolver][resolver]).
A descriptor can be detached so native code owns and closes it ([ParcelFileDescriptor][pfd]).

### All files access, app storage, backup, and sync

All files access gives paths to all shared storage and SD and USB roots, and adds nothing through the document framework
([manage all files][manage-all]).
Play permits it for file managers, backup, and similar uses, requires a declaration,
allows a temporary exception where the document framework "has a substantially detrimental impact on the critical
features", and warns that undeclared or deceptive use may lead to suspension of the app or termination of the developer
account ([All files access policy][play-afa]).
That is a store and account risk for any emulator that declares it, recorded as a finding.
RetroArch's main manifest declares it, and its Play flavour removes it, the two older storage permissions,
and the legacy flag ([manifest][ra-manifest], lines 12, 17 to 18, and 30; [Play manifest][ra-play], lines 3 to 6);
its changelog shows the permission in 1.9.14,
and app-specific storage for Play builds and the document framework in 1.22.1
([CHANGES.md][ra-changes], lines 216 to 217 and 1814 to 1815).
Azahar splits the same way ([`R2-11`][r211-files]).

App-specific directories need no permission and are removed on uninstall; the cache "might be removed sooner",
and Android "may delete these cache files" when storage is low ([app-specific files][app-specific]).
Auto Backup stops above 25 MB without uploading, runs at most daily on Wi-Fi, and keeps only the latest copy;
its rules have separate sections for cloud backup and for device-to-device transfer,
so a folder can be left out of one and kept in the other
([Auto Backup][autobackup]);
the backup overview says the system "shuts down the app during backup" ([backup overview][backup]).
Two Google pages disagree on whether it counts toward the user's storage quota
([Auto Backup][autobackup]; [Large Backups][large-backups]; observed); the design does not depend on it.
Dolphin's rules send its whole user folder to cloud backup except its cache, dump, load, and resource-pack folders,
and to device transfer except its cache
([backup rules][dol-backup], lines 3 to 16), so a few states exceed 25 MB and cloud backup stops (inference).
A rule that includes the whole data folder also uploads firmware or keys a user put there,
a legal risk recorded as a finding.
Dolphin extracts its own bundled system data into internal storage, outside those rules
([DirectoryInitialization.kt][dol-dirinit], line 135; observed);
the files read do not show where user-supplied firmware sits (inference).

Play Games Saved Games caps each save at 3 MB ([Saved Games][savedgames]), about one thirteenth of a 38 MB PPSSPP state
([`R1-44`][r44-states]; calculated), so it suits battery saves only.
Lemuroid syncs to the user's Drive app-data space and lets the newer modification time win with no prompt
([sync manager][lem-sync], lines 59 to 99, 150 to 170, and 271 to 290; observed),
which can overwrite a newer save from a device whose clock is behind (inference).
RetroArch's released builds sync over WebDAV on Android and iCloud on Apple systems;
its unreleased changes add Google Drive and NFS drivers and conflict-resolution options
([CHANGES.md][ra-changes], lines 52 to 57 and 235 to 238).

### How the studied Android ports reach files

| Port | How games are opened | Saves and outside access | Source |
|---|---|---|---|
| melonDS Android | descriptor as a C stream | no storage permission | [cpp][mds-cpp]; [kt][mds-kt]; [man][mds-man] |
| PPSSPP | content-address layer: open, create, move, list | legacy flags | [h][pp-storage]; [manifest][pp-manifest] |
| Dolphin | app-specific or legacy user folder | own documents provider | [init][dol-dirinit]; [man][dol-manifest] |
| RetroArch | document framework from 1.22.1 | own documents provider | [changes][ra-changes]; [manifest][ra-manifest] |
| Lemuroid | tree scanned by child queries; three routes | Drive sync, Play flavour | [saf][lem-saf]; [sync][lem-sync] |

Line ranges: melonDS Android's manifest lines 6 to 15 list no storage permission;
Dolphin's folder choice is at lines 94 to 111 of its initialisation file and its provider at manifest lines 172 to 182;
RetroArch's provider is at manifest lines 60 to 70 (all observed).

melonDS Android maps the core's read mode to the read-only provider mode
([UriFileHandler.cpp][mds-cpp], lines 57 to 76; observed), which relies on providers giving real files (inference).
Lemuroid extracts zips to the cache, gives read-only descriptors to cores that accept them,
and otherwise copies the document into the cache
([provider][lem-saf], lines 128 to 143 and 155 to 207; observed),
which doubles space for a large disc in a folder the system may purge (inference).
PPSSPP's issue on scoped storage states the stake: its developers count the file system as part of the experience,
matching a real PSP reached over USB ([issue 11997][pp-issue]; paraphrased).
AetherSX2's FAQ says saves sit in its app-data folder "Due to scoped storage on Android 11+"
([AetherSX2 FAQ capture][aether-faq]),
where uninstall deletes them (inference from [app-specific files][app-specific]);
the FAQ says only a file manager given extra permissions reaches them on Android 11 and later,
and a tree grant cannot cover `Android/data` there ([access documents][saf]).

### The audio stack, its paths, and device latency

AAudio is a native C API from Android 8.0 (API 26) ([AAudio guide][aaudio]).
OpenSL ES is deprecated and "not recommended for new designs"
([OpenSL ES][opensl]; [NDK audio][ndk-audio]),
so Dolphin's Android output sits on a deprecated API (inference from [`R2-07`][r207-hosts]).
Oboe, Google's C++ audio library, uses OpenSL ES up to 8.0 because of an AAudio crash after stream close there,
and AAudio from 8.1 (API 27) ([Oboe README][oboe-readme]; [Oboe audio history][oboe-hist]);
the history also lists disconnect bugs on 9.0, 10, and 11.
Before API 37 any change of routed device disconnects an AAudio stream;
from API 37 it keeps the stream when the configuration is unchanged ([Oboe guide][oboe-guide], routing section).
After a disconnect the only action is to close and reopen, from a thread other than the error callback
([AAudio guide][aaudio]).

The lowest latency needs the low-latency performance mode with a high-priority data callback ([AAudio guide][aaudio]).
Exclusive sharing bypasses the mixer but may be refused or disconnected more often.
MMAP, from 8.1, lets an exclusive stream write into the driver's buffer,
while a shared one goes through a mixer in the audio server; the device maker decides whether MMAP is enabled
([AOSP AAudio and MMAP][aosp-aaudio]).
Low latency fails without a data callback, at a rate other than the device's own, on Bluetooth,
or when too many low-latency streams are open
([Oboe FAQ][oboe-faq]), so an emulator opens one stream and mixes every emulated channel itself (inference).
The data callback does no allocation, I/O, locking, or sleeping ([Oboe guide][oboe-guide]).

No API reports output latency, and the developer guide's flags promise 45 ms output for low latency and 20 ms round trip
for pro audio ([audio latency][audio-latency]).
The Android 17 CDD, which binds makers, sets other figures ([CDD 17][cdd17], 5.6), so the guide is stale (inference):

| Handheld declares | Round trip (ms) | Tap to tone (ms) |
|---|---|---|
| Nothing | 200 | 250 |
| Media Performance Class 37 or higher | 65 | 65 |
| Low-latency feature | 50 | not set |
| Pro audio feature | 25 (20 analogue) | 80 |

By Google's rough rule that output is half the round trip,
that is about 25 ms output on a low-latency device and up to about 100 ms on a plain handheld,
against 16.7 ms per 60 Hz frame (calculated).
AAudio timestamps pair a frame position with its play time
([AAudio reference][aaudio-ref]), so an app can estimate its own output delay (inference).
AOSP measures round trips with OboeTester or CTS Verifier on a loopback ([AOSP measure latency][aosp-measure]).
From Android 12 the system fades out a game-usage player when another app takes focus,
and from Android 15 targets an app can request focus only in the foreground ([audio focus][focus]).

### Rust audio crates and two emulators' audio and input

cpal at `bcd2577` (its main branch, versioned 0.19.0 and unreleased; the latest release is 0.18.2 of 2026-08-16,
by [crates.io][cr-cpal]) uses AAudio as its only Android backend, from API 26,
and panics unless the host sets the Java VM and activity context first, outside cargo-apk
([cpal README][cpal-readme], lines 17 to 24, 45, and 77 to 85).
Its backend asks for the low-latency mode only with its optional real-time feature, sets no sharing mode,
and grows the buffer by bursts on underrun
([aaudio.rs][cpal-aaudio], lines 276 to 297 and 450 to 519; observed);
an open issue reports that with ndk 0.9.0 it never grows and can shrink ([`R4-06`][p406-cpal]).
It projects each callback's device time from AAudio's timestamp and falls back to the current time
([convert.rs][cpal-convert], lines 16 to 38; observed),
which answers how, though not how accurately, for [`R2-06`][r206-open]'s open question;
a disconnect becomes an error and reopening is the app's job (inference).
Whether cpal avoids the 8.0 crash was not found in its README or the two backend files.
The oboe crate binds Oboe with prebuilt static libraries
([oboe-rs README][oboe-rs]); its last release, 0.6.1, is of 2024-03-03 ([crates.io][cr-oboe]).

RetroArch added an AAudio driver on 2026-10-19 beside OpenSL ES:
it loads AAudio at run time so one binary runs before 8.0, opens shared low-latency streams with game usage,
and reopens on the main thread after a disconnect
([aaudio.c][ra-aaudio], lines 16 to 19, 350 to 352, 410 to 422, and 442; observed).
Dolphin's Android input backend builds devices from Android's sources and ranges, adds controller and phone sensors,
drives rumble through the vibrator service,
and tells Kotlin to consume an event only if the emulator read that input in the last second
([Android.cpp][dol-input], lines 541 to 616, 683 to 810, and 1054 to 1170; observed).

### Input and controllers

Input flows from kernel events through Android's reader, which maps codes through key-layout files on the device,
to the dispatcher ([AOSP input][aosp-input]); mapping is outside the app's control (inference).
Move events batch several samples, oldest first ([MotionEvent][motion]),
and unbuffered dispatch "will not improve your input latency" on most streams ([View][view]).
Many controllers report the D-pad as a hat axis and some as keys, and triggers as axes, buttons, or both;
Google tells games to treat both forms alike
([controller input][controller]);
the CDD fixes the D-pad as a hat reported through motion events ([CDD 17][cdd17], 7.2.6.1).
The AGDK Game Controller library adds device layout, battery, lights, motion, and vibration,
polled once a frame with a JNI environment on the calling thread
([Game Controller][gc-lib]; [its use][gc-use]); its licence is Apache-2.0 ([`R4-06`][p406-phones]).

### Thermals and performance hints

Phones "can only maintain a high level of performance for a limited amount of time before being thermally throttled"
([Thermal API][thermal]).
The Thermal API dates from Android 11, its NDK form from 12; headroom runs from 0.0 (none) to 1.0 (severe),
with a forecast up to some seconds ahead (same page).
The headroom tracks slow skin sensors, so polling more than about once a second gains nothing ([PowerManager][power]);
on older devices Google says once in 10 seconds, from one thread, and to treat a first NaN as unsupported;
the page's heuristics example also skips a first 0 ([Thermal API][thermal], device limitations).
Google advises shedding work in small steps tied to the app's own settings, with a user switch,
and testing sessions of 15 minutes or more on low, mid, and high devices ([ADPF best practices][adpf-bp]).

A hint session groups threads, takes a target duration, and is told each cycle's actual duration;
the system then "will attempt to adjust the core placement of the threads within the thread group and/or the frequency
of the core on which they are run" ([hint session][hint-session]).
The NDK form adds CPU and GPU time, load-up and reset hints, and a power-efficiency mode
([NDK hints][hint-ndk]), which gives no API levels.
The Java session's markup dates its core methods to API 31 and the power-efficiency mode to API 35, Android 15
([hint session][hint-session]; observed),
and PPSSPP's hint file treats the NDK functions as API 33, Android 13
([PerformanceHint.cpp][pp-hint], line 33; observed).
On pinning, Google: "it's generally best to avoid manually setting CPU affinities." ([thread scheduling][threads]).
PPSSPP loads its hint functions at run time to keep a low minimum SDK and creates one session for the calling thread
([PerformanceHint.cpp][pp-hint], lines 33 to 56 and 82 to 93; observed).
RetroArch turns on the sustained performance mode by default on every resume, after checking support, from the UI thread
([RetroActivityCommon.java][ra-common], lines 106 and 1294 to 1332; observed),
and PPSSPP applies it as a user setting ([PpssppActivity.java][pp-activity], lines 435 to 440 and 578 to 590; observed).
Dolphin's emulation activity mentions none of these
([EmulationActivity.kt][dol-emuact]; searched),
and none of the three emulators' files searched calls the Thermal API (research log).
How many devices support sustained mode was not found (searched the PowerManager, Window, and ADPF pages).

Game Mode lets device makers resize the back buffer, cap the frame rate, or swap in ANGLE for games,
and "OEMs might choose to implement Game Mode interventions without developer feedback"
([Game Mode interventions][gm-interv]); a game can opt out ([Game Mode][gamemode]).
The fixed performance mode pins clocks for benchmarks through a debug command ([fixed mode][fixed-mode]).
A 2025 test found a Snapdragon 8 Elite phone throttling in the last minutes of a 30-minute PS2 emulation run,
while a Dimensity 9400 phone held close to 60 fps; in five-minute Dolphin runs both held close to 60 fps
([Android Authority, 2025][aa-2025]; secondary, two phones);
Dolphin's team named aggressive governors as an obstacle in 2018 ([Android Authority, 2018][aa-2018]; secondary).
An emulator cannot thin a guest's workload, so its levers are host-side: internal resolution, enhancements, run-ahead,
rewind, and the execution engine, never emulated timing ([`R2-07`][r207-core]; inference).

### Memory, the low-memory killer, and device spread

Android has no swap on storage, only compressed RAM; under pressure it asks apps to trim and then kills by priority,
and killing the foreground app "looks like an application crash" ([memory management][mem-mgmt]).
A stopped activity's process can be killed at any time, so "apps should cease all work while in the cached state"
([process lifecycle][lifecycle]).
Android 17 adds per-app limits on anonymous memory plus swap, larger when visible;
past the soft limit the kernel reclaims and slows the app, and past the hard limit it is killed silently
([games memory][games-mem]).
AOSP's defaults give a 4 GB device 2 GiB visible and 1 GiB in the background, and a 16 GB device 10 GiB and 5 GiB
([AOSP Memory Limiter][aosp-memlim]);
Android 17 QPR2 lets an app declare a soft budget per state ([memory budgets][mem-budgets]).

On active devices in October 2026, Android 14 or later ran on 56.4 %
([Android Authority, distribution][aa-dist]; secondary, through heise.de from Android Studio data),
and Android 10 or earlier on about 11.7 % (calculated from the article's shares for 11, 12, 13, and 14 or later).
From those shares, the Thermal API reaches 88.3 %, NDK hint sessions 68.2 %, power-efficiency hints 41.1 %,
and the Memory Limiter 1 % (calculated, on the Android 13 and 15 floors observed above).
Google's dashboard gives Vulkan 1.1 or later on 88.8 % of handhelds in the 28 days to 2025-11-24
([dashboards][dashboards]; calculated), a matter for [`R3-05`][ph3].
Android Performance Tuner reports frame times only for apps published on Play ([Performance Tuner][apt]).

## Options and trade-offs

Four choices remain, each with two or three options.

### Activity A: GameActivity with a thin Kotlin shell

- **What:** a small Kotlin subclass of GameActivity hosts the game;
  android-activity or Google's glue runs Rust on its own thread and delivers buffered input;
  menus are drawn by the native side or in separate activities.
- **Costs:** the Rust side depends on android-activity,
  which may raise its GameActivity version in a patch release and conflicts with Google's own glue
  ([android-activity README][aa-readme]);
  controller motion needs widened filters
  ([GameActivity get started][ga-start]); a rich library and settings screen still needs Kotlin or a Rust toolkit.
- **Gains:** Google's recommended path, buffered input and text input, 16 KiB pages by default, and little JNI code
  ([GameActivity][ga]; [games releases][jetpack-games]).
- **Used by:** no studied emulator found:
  the Android files read here and in [`R2-10`][r210-cross] show plain Kotlin or Java activities
  that call native code in Dolphin, PPSSPP, melonDS Android, and Lemuroid (inference from those files).

### Activity B: A full Kotlin interface over a native view

- **What:** a Kotlin app with its library and settings screens in Android's toolkit,
  hosting a surface view for the game, with the Rust core on its own thread behind a narrow JNI layer;
  the in-game menu and touch controls are drawn by the renderer, as [`R3-10`][r310-rec] recommends.
- **Costs:** hand-written glue on both sides and a binding to choose ([`R4-03`][n403]);
  class caching and a queue for calls back into Kotlin ([JNI tips][jni-tips]); input forwarded by Kotlin.
- **Gains:** the whole Android toolkit for the parts users see most; no dependency on android-activity's release rules;
  the Compose screens of [`R3-10`][r310-rec], the thin native shell of [`R3-09`][r309-rec],
  and the Compose shell that [`R5-01`][ph5] plans.
- **Used by:** Dolphin (53 native functions) and PPSSPP ([`R2-10`][r210-cross]), melonDS Android, and Lemuroid.

### Storage A: Document trees, read in place

- **What:** the user grants a folder; the frontend turns each content address into an owned descriptor for the core,
  opened read-write where the provider allows it, with a check that it seeks.
- **Costs:** slow tree scans by Google's own caution; no SD-card root or Downloads;
  non-seekable or virtual documents need a fallback ([access documents][saf]; [ContentResolver][resolver]).
- **Gains:** no copy of large discs; no permission and no store risk; the core keeps one file interface.
- **Used by:** melonDS Android, PPSSPP, RetroArch from 1.22.1, and Lemuroid's scan
  ([How the ports reach files](#how-the-studied-android-ports-reach-files)).

### Storage B: Importing into app storage

- **What:** each game is copied once into the app-specific folder and opened by path.
- **Costs:** double the space for multi-gigabyte discs; files vanish on uninstall; caches may be purged;
  internal storage tends to be small ([app-specific files][app-specific]).
- **Gains:** plain paths, seekable files, and fast scans; no grant to lose when a folder moves.
- **Used by:** Lemuroid's fallback route, AetherSX2's app-data folder, and Provenance on iOS ([`R2-11`][r211-files]).

### Audio A: AAudio directly

- **What:** Rustalgia's own bindings to the NDK's AAudio, as RetroArch's new driver uses it.
- **Costs:** bindings to write and keep; the 8.0 crash and the disconnect bugs to handle without Oboe's workarounds
  ([Oboe audio history][oboe-hist]); no fallback before API 26.
- **Gains:** full control of mode, sharing, buffer, timestamps, and the API 37 routing callback; no C++ toolchain.
- **Used by:** RetroArch since 2026-10-19 ([aaudio.c][ra-aaudio]); cpal internally.

### Audio B: Oboe

- **What:** Google's C++ library, reached through the oboe crate or a binding of Rustalgia's own.
- **Costs:** a C++ toolchain or prebuilt library in the Rust build
  ([oboe-rs README][oboe-rs]);
  the crate's last release is from 2024-03-03 ([crates.io][cr-oboe]); no use on other hosts.
- **Gains:** Google's workarounds for version bugs, automatic latency tuning, and OpenSL ES before 8.1
  ([Oboe README][oboe-readme]).
- **Used by:** PPSSPP ([`R2-07`][r207-hosts]).

### Audio C: cpal

- **What:** the cross-platform Rust crate, whose Android backend is AAudio.
- **Costs:** low latency only with its real-time feature; reopening after a disconnect is the app's job;
  a panic unless the VM and context are set; the 8.0 behaviour unchecked
  ([cpal README][cpal-readme]; [aaudio.rs][cpal-aaudio]);
  the AAudio disconnect bugs on 9 to 11 to handle without Oboe's workarounds ([Oboe audio history][oboe-hist]).
- **Gains:** one audio interface on every host, which [`R3-09`][r309] leaves to [`R4-06`][n406] to weigh;
  timestamps already projected to device time ([convert.rs][cpal-convert]); a Rust-only build.
- **Used by:** TetaNES and one other Rust emulator on the desktop ([`R1-67`][r67-cmp]); no Android use is recorded
  (searched the notes for "cpal").

### Performance A: ADPF hints and thermal monitoring

- **What:** one hint session for the emulation thread and any render thread, loaded at run time;
  headroom polled every few seconds; host-side quality stepped down with a user switch; sustained mode as a setting;
  a Game Mode opt-out.
- **Costs:** NDK hints need Android 13 and power efficiency 15, 68.2 % and 41.1 % of active devices
  (calculated from secondary shares, on floors observed in PPSSPP's file and the Session page's markup);
  unreliable thermal data on older devices ([Thermal API][thermal]); thread identities the frontend must know.
- **Gains:** core placement and clocks chosen by the system from measured work, without affinity's costs
  ([hint session][hint-session]; [thread scheduling][threads]); seconds of warning before throttling.
- **Used by:** PPSSPP's hint session; RetroArch and PPSSPP
  for sustained mode ([Thermals](#thermals-and-performance-hints)).

### Performance B: No ADPF

- **What:** the frontend leaves placement and clocks to the system and offers only manual quality settings.
- **Costs:** throttling arrives unannounced; makers may apply Game Mode interventions behind the emulator
  ([Game Mode interventions][gm-interv]); no data for telemetry.
- **Gains:** nothing to keep across Android versions.
- **Used by:** Dolphin's emulation activity ([EmulationActivity.kt][dol-emuact]; searched).

### Recommendation

The evidence favours **Activity B**, a Kotlin interface over a native view:
the user-facing parts gain the whole Android toolkit, the Rust side avoids android-activity's version coupling,
the studied ports show it works, and it matches the thin Kotlin shell of [`R3-09`][r309-rec]
and the Compose screens of [`R3-10`][r310-rec]; GameActivity stays the fallback for a thin, game-only shell.
It favours **Storage A**, document trees read in place through owned descriptors,
with Storage B as the per-file fallback for non-seekable or virtual documents and a frontend-supplied file interface
as [`R2-11`][r211-rec] recommends.
For audio it favours **Audio C**, cpal with its real-time feature and a floor of API 27,
which sidesteps the 8.0 crash and keeps one interface across hosts, with Rustalgia's own reopen-on-disconnect;
Audio A is the fallback if [`R5-01`][ph5] finds cpal's control or timestamps short.
At that floor Oboe keeps only its workarounds and latency tuning
([Oboe README][oboe-readme]),
which Rustalgia's reopen-on-disconnect and buffer sizing must cover, against the bugs its history lists on 9 to 11.
It favours **Performance A**, because the system can place work better than pinning, throttling begins within a session,
and its costs are a run-time look-up, partial device coverage, and threads the frontend must track.
The owner decides.

What the core must allow, under every option:

- **Thread hints:** the core runs on a thread the frontend creates,
  and any worker it needs is created through a frontend service, so the frontend knows every thread to put in a session;
  a run call returns often enough to time each frame's work.
- **Pause on pressure:** the core stops cleanly at any return, writes a resume state on demand,
  and exposes host-side quality levers as settings that never change emulated results.
- **Files from the frontend:** media and saves arrive as owned descriptors or byte streams that state whether they seek,
  never paths, and the core reads the page size at run time.

## Implications for Rustalgia

- **The Kotlin binding ([`R4-03`][n403])** binds a surface, a frame-driven core thread, input forwarding,
  descriptor hand-off, and a queue for calls into Kotlin with classes cached at load,
  per [Activity B](#activity-b-a-full-kotlin-interface-over-a-native-view) and the JNI findings.
- **Audio and input libraries ([`R4-06`][n406]), inside [`R3-09`][r309-rec]'s split:** the Kotlin shell keeps the
  document framework, backup rules, focus, ADPF, and Game Mode, since no Rust crate read covers them (inference); R4-06
  tests cpal's real-time mode and timestamps against AAudio, and the frontend gains reopen-on-disconnect, hat-and-key
  D-pad merging, and historical samples ([The audio stack](#the-audio-stack-its-paths-and-device-latency);
  [Input](#input-and-controllers)).
- **Graphics drivers ([`R3-05`][ph3])** take the Vulkan spread, the CDD's Vulkan 1.1 rule, and Game Mode's back-buffer,
  frame-cap, and ANGLE interventions, which the frontend opts out of ([Thermals](#thermals-and-performance-hints)).
- **The Compose spike ([`R5-01`][ph5])** builds with NDK r28 or later,
  checks 16 KiB alignment on a 16 KiB emulator image, and measures output latency from timestamps,
  descriptor seeking on two providers, and a 15-minute session with and without a hint session.
- **Recompilers ([`R4-08`][r408-cl]) and the core boundary** keep `x18` free,
  size protection changes to the run-time page, keep write and execute apart,
  and keep the interpreter complete as the floor if Play's code rule is read against a recompiler
  ([Executable memory](#executable-memory-and-plays-rule-on-code)); [`R3-06`][ph3] owns that policy risk.
- **Storage and backup in the frontend** keep saves, states,
  and settings in app-specific storage behind a documents provider with explicit export,
  send battery saves and settings to cloud backup and states only to device transfer,
  and exclude firmware and keys from every rule ([backup findings](#all-files-access-app-storage-backup-and-sync)).

## Open questions

- Does Android's SELinux policy allow every app to map anonymous memory writable
  and then executable on all supported versions?
  The policy is a set of configuration files in AOSP's repository on `android.googlesource.com`,
  which is not in the register; [ADR 0006][adr6] keeps an unregistered repository walled, prose only, and its README,
  read through the prose filter, states no licence to evaluate it by.
  Reading the policy once the line proposed with this note is inserted answers it, for [`R4-08`][n408].
- How accurate are cpal's AAudio timestamps,
  and does a hint session or sustained mode hold an emulator's frame rate over 30 minutes on low, mid, and high devices?
  Only runs can say; [`R5-01`][ph5] and phase 5 device tests.

## Sources

Every outside source was read on 2026-12-04; a commit in an address fixes a file's version,
and a Google page's "Last updated" date is given in brackets.
The approved notes were read on the branch of this change.

- Notes of this repository: [`R1-92`][r92-mobile], [`R2-01`][r201-host], [`R2-02`][r202-page], [`R2-06`][r206-open],
  [`R2-07`][r207-hosts], [`R2-10`][r210-cross], [`R2-11`][r211-files], [`R2-13`][r213-host],
  the studies of [DuckStation][r40], [Azahar][r36-poor], [PPSSPP][r44-states], [Dolphin][r53],
  and [the Rust emulators][r67-rba], and the phase 3 studies [`R3-09`][r309] and [`R3-10`][r310].
- Android developer pages: [NDK downloads][ndk-dl] (2026-12-01), [NDK history][ndk-hist] (2026-03-06),
  [NDK ABIs][ndk-abis] (2026-10-23), [NDK concepts][ndk-concepts] (2026-03-06), [page sizes][page-sizes] (2026-11-30),
  [Android 10 changes][a10] and [Android 14 changes][a14] (2026-12-04), [GameActivity][ga]
  and [get started][ga-start] (2026-12-04), [games releases][jetpack-games] (2026-06-03), [AGDK][agdk] (2026-12-03),
  [JNI tips][jni-tips] (2026-10-23), [storage overview][storage] (2026-12-03), [Android 11 storage][a11-storage]
  (2026-12-04), [media files][media], [access documents][saf], [app-specific files][app-specific], and
  [manage all files][manage-all] (2026-12-03), [ContentResolver][resolver] and [ParcelFileDescriptor][pfd] (2026-12-04),
  [Auto Backup][autobackup] (2026-11-18), [backup overview][backup] (2026-08-26), [Large Backups][large-backups]
  (2026-03-18), [Saved Games][savedgames] (2026-11-26), [AAudio guide][aaudio] (2026-11-26),
  [AAudio reference][aaudio-ref] (2026-12-01), [audio latency][audio-latency] (2026-10-23), [OpenSL ES][opensl]
  (2024-09-12), [NDK audio][ndk-audio] (2026-11-23), [audio focus][focus] (2026-12-03), [MotionEvent][motion]
  (2026-12-04), [View][view], [controller input][controller], [Game Controller][gc-lib], and [its use][gc-use]
  (2026-12-04), [Thermal API][thermal] (2026-11-25), [ADPF best practices][adpf-bp] (2026-12-01),
  [fixed mode][fixed-mode] (2026-05-27), [Game Mode][gamemode] (2026-02-26), [Game Mode interventions][gm-interv]
  (2026-12-03), [NDK hints][hint-ndk] (2026-08-27), [hint session][hint-session] and [PowerManager][power] (2026-12-04),
  [thread scheduling][threads] (2026-05-19), [Performance Tuner][apt] (2026-12-04), [memory management][mem-mgmt]
  (2026-09-21), [games memory][games-mem] (2026-10-16), [memory budgets][mem-budgets] (2026-12-03),
  [process lifecycle][lifecycle] (2026-11-19), and [dashboards][dashboards] (2026-10-06).
  Play's 64-bit page, `developer.android.com/google/play/requirements/64-bit` (2026-12-03), upper part only.
- Play Console Help, no version shown: [Device and Network Abuse][play-code], [target API level][play-target],
  and [All files access][play-afa].
- AOSP, proposed for the register: [CDD 16][cdd16] (2025-12-02), [CDD 17][cdd17] (2026-12-04),
  [AAudio and MMAP][aosp-aaudio] (2026-10-09), [measure latency][aosp-measure] (2026-12-01), [input][aosp-input]
  (2026-10-09), and [Memory Limiter][aosp-memlim] (2026-12-02).
- Rust: [rustc Android page][rustc-android] and [platform support][rustc-platform] (stable);
  [aarch64 target file][rust-aarch64] and [Android base file][rust-android-base] at `9141d6f`;
  crates.io records of [android-activity 0.6.1][cr-aa], [ndk 0.9.0][cr-ndk], [oboe 0.6.1][cr-oboe], and [cpal][cr-cpal].
- The [android-activity README][aa-readme] at `b4ddf05`.
- READMEs and documentation on default branches, prose only, read on 2026-12-04 and not pinned,
  because the guard blocks their commit lists until their register lines are inserted
  (research log):
  [cargo-ndk][cargo-ndk], [rust-android-gradle][rag], [Oboe README][oboe-readme], [Oboe guide][oboe-guide],
  [Oboe FAQ][oboe-faq], [Oboe audio history][oboe-hist], and [oboe-rs][oboe-rs];
  the [games-activity 4.4.2 record][ga-pom].
- cpal at `bcd2577`: [README][cpal-readme], [aaudio.rs][cpal-aaudio], and [convert.rs][cpal-convert].
- Open-tier code, pinned: rustboyadvance-ng [build.gradle][rbng-gradle] and [build.yml][rbng-ci];
  RetroArch [manifest][ra-manifest], [Play manifest][ra-play], [CHANGES.md][ra-changes],
  [RetroActivityCommon.java][ra-common], and [aaudio.c][ra-aaudio]; PPSSPP [manifest][pp-manifest],
  [AndroidStorage.h][pp-storage], [PerformanceHint.cpp][pp-hint], [PpssppActivity.java][pp-activity],
  and [issue 11997][pp-issue]; Dolphin [manifest][dol-manifest], [backup rules][dol-backup],
  [DirectoryInitialization.kt][dol-dirinit], [Android.cpp][dol-input], and [EmulationActivity.kt][dol-emuact];
  melonDS Android [UriFileHandler.cpp][mds-cpp], [UriFileHandler.kt][mds-kt], and [manifest][mds-man];
  Lemuroid [provider][lem-saf] and [sync manager][lem-sync].
- Press, secondary: [Android Authority, 2018][aa-2018], [2025][aa-2025], and [distribution][aa-dist].
  Open prose: [AetherSX2 FAQ capture][aether-faq] of 2023-01-04 19:14:10.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[conv]: ../../README.md#claim-status
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r92-mobile]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r201-host]: ../techniques/R2-01-cpu-execution.md#host-rules-for-generated-code
[r202-page]: ../techniques/R2-02-memory.md#host-support-page-size-and-the-address-space-budget
[r206-open]: ../techniques/R2-06-audio.md#open-questions
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-core]: ../techniques/R2-07-sync-and-latency.md#what-pacing-asks-of-the-core
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r211-files]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r211-rec]: ../techniques/R2-11-media-formats.md#recommendation
[r213-host]: ../techniques/R2-13-input-and-peripherals.md#host-input-apis
[r36-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[r40]: ../../emulators/sony/R1-40-duckstation.md
[r44-states]: ../../emulators/sony/R1-44-ppsspp.md#save-states-and-rewind
[r53]: ../../emulators/nintendo/R1-53-dolphin.md
[r67-rba]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r309]: R3-09-cross-platform-layers.md
[r309-rec]: R3-09-cross-platform-layers.md#recommendation
[r310]: R3-10-user-interface.md
[r310-rec]: R3-10-user-interface.md#recommendation
[ndk-dl]: https://developer.android.com/ndk/downloads
[ndk-hist]: https://developer.android.com/ndk/downloads/revision_history
[ndk-abis]: https://developer.android.com/ndk/guides/abis
[ndk-concepts]: https://developer.android.com/ndk/guides/concepts
[page-sizes]: https://developer.android.com/guide/practices/page-sizes
[a10]: https://developer.android.com/about/versions/10/behavior-changes-10
[a14]: https://developer.android.com/about/versions/14/behavior-changes-14
[ga]: https://developer.android.com/games/agdk/game-activity
[ga-start]: https://developer.android.com/games/agdk/game-activity/get-started
[jetpack-games]: https://developer.android.com/jetpack/androidx/releases/games
[agdk]: https://developer.android.com/games/agdk/overview
[jni-tips]: https://developer.android.com/training/articles/perf-jni
[storage]: https://developer.android.com/training/data-storage
[a11-storage]: https://developer.android.com/about/versions/11/privacy/storage
[media]: https://developer.android.com/training/data-storage/shared/media
[saf]: https://developer.android.com/training/data-storage/shared/documents-files
[app-specific]: https://developer.android.com/training/data-storage/app-specific
[manage-all]: https://developer.android.com/training/data-storage/manage-all-files
[resolver]: https://developer.android.com/reference/android/content/ContentResolver
[pfd]: https://developer.android.com/reference/android/os/ParcelFileDescriptor
[autobackup]: https://developer.android.com/identity/data/autobackup
[backup]: https://developer.android.com/identity/data/backup
[large-backups]: https://developer.android.com/identity/data/large-backups
[savedgames]: https://developer.android.com/games/pgs/savedgames
[aaudio]: https://developer.android.com/ndk/guides/audio/aaudio/aaudio
[aaudio-ref]: https://developer.android.com/ndk/reference/group/audio
[audio-latency]: https://developer.android.com/ndk/guides/audio/audio-latency
[opensl]: https://developer.android.com/ndk/guides/audio/opensl
[ndk-audio]: https://developer.android.com/ndk/guides/audio
[focus]: https://developer.android.com/media/optimize/audio-focus
[motion]: https://developer.android.com/reference/android/view/MotionEvent
[view]: https://developer.android.com/reference/android/view/View
[controller]: https://developer.android.com/develop/ui/views/touch-and-input/game-controllers/controller-input
[gc-lib]: https://developer.android.com/games/sdk/game-controller
[gc-use]: https://developer.android.com/games/sdk/game-controller/controller
[thermal]: https://developer.android.com/games/optimize/adpf/thermal
[adpf-bp]: https://developer.android.com/games/optimize/adpf/best-practices-adpf
[fixed-mode]: https://developer.android.com/games/optimize/adpf/fixed-performance-mode
[gamemode]: https://developer.android.com/games/optimize/adpf/gamemode/about-API-and-interventions
[gm-interv]: https://developer.android.com/games/optimize/adpf/gamemode/gamemode-interventions
[hint-ndk]: https://developer.android.com/ndk/reference/group/a-performance-hint
[hint-session]: https://developer.android.com/reference/android/os/PerformanceHintManager.Session
[power]: https://developer.android.com/reference/android/os/PowerManager
[threads]: https://developer.android.com/agi/sys-trace/threads-scheduling
[apt]: https://developer.android.com/games/sdk/performance-tuner
[mem-mgmt]: https://developer.android.com/topic/performance/memory-management
[games-mem]: https://developer.android.com/games/optimize/memory-overview
[mem-budgets]: https://developer.android.com/topic/performance/memory/app-memory-budgets
[lifecycle]: https://developer.android.com/guide/components/activities/process-lifecycle
[dashboards]: https://developer.android.com/about/dashboards
[play-code]: https://support.google.com/googleplay/android-developer/answer/9888379
[play-target]: https://support.google.com/googleplay/android-developer/answer/11926878
[play-afa]: https://support.google.com/googleplay/android-developer/answer/10467955
[cdd16]: https://source.android.com/docs/compatibility/16/android-16-cdd
[cdd17]: https://source.android.com/docs/compatibility/17/android-17-cdd
[aosp-aaudio]: https://source.android.com/docs/core/audio/aaudio
[aosp-measure]: https://source.android.com/docs/core/audio/latency/measure
[aosp-input]: https://source.android.com/docs/core/interaction/input
[aosp-memlim]: https://source.android.com/docs/core/perf/memory-limiter
[rustc-android]: https://doc.rust-lang.org/rustc/platform-support/android.html
[rustc-platform]: https://doc.rust-lang.org/rustc/platform-support.html
[rust-aarch64]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/targets/aarch64_linux_android.rs
[rust-android-base]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/compiler/rustc_target/src/spec/base/android.rs
[cr-aa]: https://crates.io/crates/android-activity/0.6.1
[cr-ndk]: https://crates.io/crates/ndk/0.9.0
[cr-oboe]: https://crates.io/crates/oboe/0.6.1
[cr-cpal]: https://crates.io/crates/cpal/0.18.2
[aa-readme]: https://github.com/rust-mobile/android-activity/blob/b4ddf059b77be12cdb955d394e65a92e7568d936/README.md
[cargo-ndk]: https://github.com/bbqsrc/cargo-ndk/blob/main/README.md
[rag]: https://github.com/mozilla/rust-android-gradle/blob/master/README.md
[ga-pom]: https://dl.google.com/android/maven2/androidx/games/games-activity/4.4.2/games-activity-4.4.2.pom
[oboe-readme]: https://github.com/google/oboe/blob/main/README.md
[oboe-guide]: https://github.com/google/oboe/blob/main/docs/FullGuide.md
[oboe-faq]: https://github.com/google/oboe/blob/main/docs/FAQ.md
[oboe-hist]: https://github.com/google/oboe/blob/main/docs/AndroidAudioHistory.md
[oboe-rs]: https://github.com/katyo/oboe-rs/blob/master/README.md
[cpal-readme]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[cpal-aaudio]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/aaudio.rs
[cpal-convert]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/aaudio/convert.rs
[rbng-gradle]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/platform/android/app/build.gradle
[rbng-ci]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/.github/workflows/build.yml
[ra-manifest]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/android/phoenix/AndroidManifest.xml
[ra-play]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/android/phoenix/src/playStoreNormal/AndroidManifest.xml
[ra-changes]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[ra-common]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/pkg/android/phoenix-common/src/com/retroarch/browser/retroactivity/RetroActivityCommon.java
[ra-aaudio]: https://github.com/libretro/RetroArch/blob/c6ec78e58c421f73d9eaa352d2328948a04dfe50/audio/drivers/aaudio.c
[pp-manifest]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/AndroidManifest.xml
[pp-storage]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Common/File/AndroidStorage.h
[pp-hint]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/jni/PerformanceHint.cpp
[pp-activity]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/src/org/ppsspp/ppsspp/PpssppActivity.java
[pp-issue]: https://github.com/hrydgard/ppsspp/issues/11997
[dol-manifest]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/AndroidManifest.xml
[dol-backup]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/res/xml/backup_rules_api_31.xml
[dol-dirinit]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/utils/DirectoryInitialization.kt
[dol-input]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/InputCommon/ControllerInterface/Android/Android.cpp
[dol-emuact]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/activities/EmulationActivity.kt
[mds-cpp]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/app/src/main/cpp/UriFileHandler.cpp
[mds-kt]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/app/src/main/java/me/magnum/melonds/common/UriFileHandler.kt
[mds-man]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/app/src/main/AndroidManifest.xml
[lem-saf]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/retrograde-app-shared/src/main/java/com/swordfish/lemuroid/lib/storage/local/StorageAccessFrameworkProvider.kt
[lem-sync]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/lemuroid-app-ext-play/src/main/java/com/swordfish/lemuroid/ext/feature/savesync/SaveSyncManagerImpl.kt
[aa-2018]: https://www.androidauthority.com/dolphin-emulator-android-challenges-895206/
[aa-2025]: https://www.androidauthority.com/samsung-galaxy-s25-ultra-emulator-test-3537850/
[aa-dist]: https://www.androidauthority.com/android-distribution-numbers-october-2026-3729798/
[aether-faq]: https://web.archive.org/web/20230104191410/https://www.aethersx2.com/faq.html
[r408-cl]: ../rust-stack/R4-08-recompilation-in-rust.md#cranelift-what-it-gives-an-emulator
[r412-android]: ../rust-stack/R4-12-workspace-and-releases.md#android-builds-gradle-the-ndk-and-symbols
[n403]: ../rust-stack/R4-03-rust-with-kotlin.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[n408]: ../rust-stack/R4-08-recompilation-in-rust.md
[p403-build]: ../rust-stack/R4-03-rust-with-kotlin.md#building-the-rust-library-cargo-ndk-and-mozillas-plugin
[p406-cpal]: ../rust-stack/R4-06-audio-windowing-input.md#audio-cpal-018
[p406-phones]: ../rust-stack/R4-06-audio-windowing-input.md#input-on-the-phones-windows-linux-and-steam
