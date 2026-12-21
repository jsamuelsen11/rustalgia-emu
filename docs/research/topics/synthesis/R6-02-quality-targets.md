---
title: Quality targets
roadmap_item: R6-02
status: provisional
date: 2026-12-15
---

# Quality targets

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What a target needs](#what-a-target-needs)
  - [Accuracy](#accuracy)
  - [Speed](#speed)
  - [Latency and pacing](#latency-and-pacing)
  - [Memory](#memory)
  - [Binary size](#binary-size)
  - [Battery and heat](#battery-and-heat)
  - [Startup time](#startup-time)
  - [What each wave asks of memory](#what-each-wave-asks-of-memory)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Absolute numbers per host class](#1-absolute-numbers-per-host-class)
  - [2. Parity with a named reference emulator](#2-parity-with-a-named-reference-emulator)
  - [3. A release floor and a goal, both absolute](#3-a-release-floor-and-a-goal-both-absolute)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what measurable targets Rustalgia should meet for accuracy, speed, latency, memory, binary size, battery,
and startup time, set for each wave of [`R6-01`][r601-rec]'s tentative order.
It draws on the phase 2 to 5 notes, a local measurement of the Game Boy spike core,
and the platform makers' published thresholds for startup, battery, and television memory.

The answer is a release floor and a goal for each target, both as absolute numbers.
Accuracy is a count of passes against the suite manifest, never below the pinned results;
speed is core time per frame on a named Arm board, from [`R4-09`][r409-rec];
memory is checked against Google's 280 MB limit for 1 GB televisions and the 4 GiB `wasm32` cap; size, startup,
and battery follow the stores' own thresholds where they publish one.

Three points matter most.
The evidence fixes methods better than numbers: no note measures latency, battery, or startup on a device,
and the deferred device runs leave every phone figure open, so several targets are set now and checked later.
Memory splits the waves: the guest's memory excludes no system from the web, but the 3DS cannot fit a 1 GB television,
and the PSP leaves little room there for the frontend (calculated).
And the Game Boy pilot already meets its speed and memory floors on a laptop by a wide margin,
so wave 1 tests the method, not the limits.

The owner approved the note as provisional on 2026-12-15:
its wall-clock floors are confirmed once the Arm reference board, the low, mid, and high phones,
and the latency rig have measured them ([`R6-05`][ph6] carries what stays unmeasured).

## Scope

- Question: what targets, stated as numbers that a test or measurement can check, should each quality meet,
  for each wave of the tentative order?
- Covered: accuracy, speed, latency and pacing, memory, binary size, battery and heat, and startup time.
  Interface and accessibility targets, which [`R3-11`][r311-imp] and [`R4-07`][r407-imp] hand to this item,
  go straight to the seed requirements ([`R6-04`][ph6]),
  a process call the owner confirmed when the scope was set on 2026-12-14; this is a process call.
- Left to other items: the decisions that become ADRs ([`R6-03`][ph6]), requirements ([`R6-04`][ph6]),
  and what the deferred device runs leave unknown ([`R6-05`][ph6]).
- Method: a synthesis of the repository's notes on `main` at commit `3f808e5`,
  read on 2026-12-14 by three evidence gatherers, each reporting facts with their headings; one local measurement;
  and one pass over the makers' developer pages,
  all of them registered as tier "other" in the [source register][register].
  The notes are the original texts here, so a claim that restates one has no marker,
  and a marker a note gives its claim is carried through, as in "(inference, in R4-09)".
- The local measurement (tested locally): the [`R5-05`][s505] runner,
  rebuilt with rustc and cargo 1.97.1 in release with no debug information,
  run under GNU `time` on the laptop of [`R5-03`][s503] on 2026-12-14.
  It has no picture and no sound, so it gives a floor for a core, not a footprint for the emulator.
- The waves stay tentative: [`R6-01`][r601-rec] is provisional, so every per-wave target here is a target too.

## Findings

### What a target needs

Every target in this note has four parts: the quantity, the method that measures it, the machine it is measured on,
and the gate it sits behind, either a pull request or a release.
[`R4-09`][r409-imp] adds that every published number names the machine, the commit, and the date,
and is never used as a baseline; [`R2-07`][r207-imp] adds that a latency number needs a method first.
No note sets a pass threshold per suite or says how a target grows from release to release
(searched: the Recommendation and Implications sections of R2-15, R4-09, R4-10, and the family surveys named below).

### Accuracy

- Accuracy is stated as pass counts of the suites and vector sets against the manifest's expected results;
  line coverage and mutation results are signals, not targets ([`R4-10`][r410-imp]).
- The manifest records, for each suite, its source, commit, licence, oracle kind, console model, verdict signal,
  firmware need, expected result, expected failures with a reason, and a hash ([`R2-15`][r215-imp]).
  A pass on a console oracle is a pass on one named model (inference, in [`R2-15`][r215-oracle]).
- Vectors that an emulator generated measure agreement with that emulator, not with hardware;
  hardware-referenced program tests are the acceptance oracle ([`R1-01`][p01-rec]; [`R2-15`][r215-oracle]).
- [`R6-01`][r601-oracle] grades the oracles: Strong for the Game Boy and NES; Good for the Color, SNES,
  Game Boy Advance, Nintendo 64, and PSP; Partial for the DS, Sega 8-bit, Genesis, PS1, and PS2; Weak for the 3DS,
  Sega CD, 32X, Saturn, Dreamcast, and GameCube (inference, in R6-01).
  Systems graded Weak rely on published results and agreement between emulators
  (inference, in R6-01), and the owner decided on no hardware oracle and no modified console ([`R6-01`][r601-rec]).
- Published counts set what a full pass means.
  SameBoy passes blargg 51 of 51, Mooneye 97 of 97, and acid 3 of 3 ([`R1-10`][gb-tests]); AccuracyCoin has 147 tests,
  and real consoles score 123 to 132 on TASVideos' 156-test table,
  so a full score means agreement with the tests' expectations
  (inference, in [`R1-15`][nes-tests]);
  melonDS passes 70 of polyrastertest's 77 subtests, recorded on a New 3DS XL (a lead, in [`R1-12`][nds-tests]).
- The PS2's Graphics Synthesizer has no public hardware test,
  so no accuracy target for it can be set before a measurement ([`R1-19`][ps2-imp]).
- In this project, the SM83 core matched all 500,000 SingleStepTests final states and 498,000 bus traces,
  the 2,000 HALT and STOP cases differing ([`R5-03`][s503-res]); the headless gate passed 42 of 103 Mooneye ROMs,
  failed 35, and timed out 26 at a 10 s budget, running in 0.62 to 0.72 s ([`R5-05`][s505-res]).
- High scores on games can hide failing tests:
  ares rates 1,572 of 1,603 Game Boy games completable while passing 1 of 97 Mooneye tests
  (secondary, in [`R2-15`][r215-compat]).

### Speed

- [`R4-09`][r409-rec] proposes a budget per system class, core only, on a Cortex-A76-class board at 2.4 GHz,
  sustained over 15 minutes (inference, in R4-09): 8- and 16-bit systems at most a quarter of a 60 Hz frame,
  about 4.2 ms, for the slowest game of the corpus; 32- and 64-bit systems at most half a frame, about 8.3 ms;
  sixth-generation systems full speed with a fifth of the frame spare on a current flagship phone,
  once an interpreter is measured there.
- TetaNES meets the first budget on its geometric mean, 3.275 ms, but not
  for its slowest game, 5.20 ms ([`R4-09`][r409-rec]).
- The reference machine must be Arm ([`R4-09`][r409-arm]), and wall-clock verdicts come from dedicated hardware,
  never hosted runners ([`R4-09`][r409-rec]); under about 1 % variation a run is clean,
  and code layout alone moves results by about 3 % ([`R4-09`][r409-tn]).
- [`R3-01`][r301-budget] gives an iPhone's cycles per guest cycle: PS1 about 126, Saturn 62, DS 43, Nintendo 64 27,
  Dreamcast 21, one 3DS core 16, PSP 12.8, GameCube 8.8, and PS2 under 14.4 (calculated, in R3-01).
- No system up to the DS needs a recompiler; the PSP and 3DS need one for battery only; the GameCube, Wii,
  and PS2 need one ([`R4-08`][r408-order]).
- Measured on an x86-64 laptop (tested locally, in the spikes):
  the Game Boy bus ran 188 to 272 million machine cycles a second, 180 to 260 times the console
  (calculated, with the clock from memory, in [`R5-04`][s504-res]);
  the headless DMG about 100 times (calculated, in [`R5-05`][s505-res]);
  and a PS1-class processor ran 455 to 472 million guest instructions a second in cached interpreters
  and 1,805 to 2,496 in a JIT ([`R5-07`][s507-res]).
  No measurement exists on Arm, on a phone,
  or on the reference board; those runs were deferred on 2026-12-13 ([roadmap][ph5]).

### Latency and pacing

- No studied emulator publishes a repeatable latency measurement with raw data; the only figures are one forum tester's,
  taken with a 240 fps camera and an LED wired to a button (a lead, in [`R2-07`][r207-where]).
  His PAL SNES on a CRT averaged 3.6 frames over 25 presses, and his RetroArch machine one frame more (a lead).
- The chain, as that tester split it: a USB poll of about 4 ms at 125 Hz,
  an average wait of 8.33 ms for the next frame at 60 Hz, the game's own frames, the host's render and present queue,
  and about 8.33 ms of scan-out to mid-screen (a lead; calculated, in [`R2-07`][r207-where]).
- The present queue is the largest lever: wgpu's FIFO default queues about three frames, 50 ms at 60 Hz
  (calculated, in [`R2-07`][r207-hosts]); Windows' flip model reaches one frame ([`R2-07`][r207-cut]).
- Audio: SDL 3 buffers 1,024 frames, 21.3 ms at 48 kHz, and Windows renders in 10 ms periods ([`R4-06`][r406-imp]);
  Android's compatibility rules allow 50 ms of round trip on a low-latency device and 200 ms on one
  that declares nothing, about 25 ms to 100 ms of output (calculated, in [`R3-04`][r304-audio]).
  The Android emulator in [`R5-01`][s501-res] showed about 120 ms, which is the emulator's, not a phone's.
- Pacing: a 60 Hz display runs 0.456 % fast for the Game Boy and 0.164 % slow for the NES,
  and rate control within about 0.5 % keeps every frame; the Neo Geo MVS at 59.19 Hz falls outside it
  ([`R2-07`][r207-rates]; [`R2-07`][r207-rec]).
- [`R2-07`][r207-imp] asks for a latency method before a number: a camera or photodiode rig with raw data,
  plus a pacing record of clock, measured rate, and dropped and repeated frames, as a measured target.
- Run-ahead is staged "Later" in [`R1-92`][r192-imp],
  and its cost depends on save and load times that no source gives for any core ([`R2-08`][r208-ra]).

### Memory

- **Televisions.**
  Google's TV memory page says an app "must not exceed" 280 MB of total memory
  (anonymous and swap, graphics, and file)
  on 1 GB low-RAM devices, strongly recommends 200 MB for anonymous, swap, and graphics,
  and suggests below 160 MB anonymous and swap, 30 to 40 MB graphics, and 60 to 80 MB file
  ([Android TV, "Optimize memory usage"][tv-mem]).
  Its TV quality guideline TV-ME makes those limits a criterion ([TV app quality][tv-quality]).
  The page is written for content apps, but its limits are stated per device (research log).
- **The web.**
  A `wasm32` memory caps at 4 GiB, and Safari has no 64-bit memory ([`R3-12`][r312-web]);
  and a web build has no fast memory through mapping ([`R3-12`][r312-webopt]).
  [`R3-12`][r312-rec] asks for a stated memory need per system, for 4 GiB and 1 GB hosts.
- **Phones.**
  Apple publishes no memory limit; an app can only ask how much it may still allocate,
  and GPU memory counts against the same footprint (from memory, in [`R3-02`][r302-mem]).
  Android 17 adds per-app limits on anonymous memory and swap, which reach about 1 % of active devices
  (calculated from secondary shares, in [`R3-04`][r304-mem]).
  Play's memory vitals apply only from the 4 GB tier upward, where a game may hold 2.25 GB in the foreground
  ([Android vitals][vitals]).
- **The core, measured.**
  The [`R5-05`][s505] runner peaked at 2,232 KiB resident with a 32 KiB ROM, 2,976 KiB with a 1 MiB ROM,
  and 10,108 KiB with an 8 MiB ROM, so a ROM held in memory adds about its own size
  (tested locally, 2026-12-14; five repeated runs of the first ROM gave 2,216 to 2,236 KiB).
- **Guest memory**, every pool of each wave's largest system: PS1 2 MiB of main RAM, 1 MiB of video RAM,
  and 512 KiB of sound RAM; DS 4 MiB of main RAM; Nintendo 64 4 MiB, 8 MiB with the Expansion Pak ([`R1-02`][p02-pool]);
  Dreamcast 16 MiB and 8 MiB of video RAM; GameCube 24 MiB and 16 MiB of audio RAM;
  PS2 32 MiB of main memory with 2 MiB, 4 MiB,
  and 2 MiB beside it; 3DS 128 MiB of FCRAM, 256 MiB on the New 3DS ([`R1-03`][p03]).
  The PSP's main memory appears only as the 64 MB that a Vita wiki page maps for its PSP mode
  (from a wiki page that [`R1-03`][p03-psp] cites).
  No note gives the guest memory of the Game Boy, Game Boy Advance, Sega 8-bit systems, Genesis, or Sega CD
  (searched: the primers, catalogues, and family surveys);
  all are cartridge-era systems far smaller than the PS1 (from memory).
- **States and rewind.**
  RetroArch's rewind defaults to 20 MiB; jgenesis needs 5 to 10 MB a raw 32X snapshot; a PS1 state is about 4.45 MB
  (both calculated, in [`R2-08`][r208-rew]).
  A fast-memory reservation is address space, not resident memory: Dolphin reserves 14 GiB
  (calculated, in [`R2-02`][r202-fast]).

### Binary size

- Measured on Android arm64 (tested locally, in the spikes):
  a Game Boy core with a minimal renderer is 292 to 344 KiB stripped;
  wgpu with Vulkan and GLES adds 2,478 KiB in a size-tuned `phone` profile and 4,865 KiB in `release`,
  while ash and glow add 159 KiB ([`R5-08`][s508-res]);
  a settings screen in egui with wgpu is 7,379 KiB in `phone` and in Slint 13,258 KiB ([`R5-09`][s509-res]);
  the R5-01 shell's library, with the core, wgpu, cpal, and UniFFI, is 4,958,472 bytes ([`R5-01`][s501-res]).
  Cranelift adds 1.3 MiB to an arm64 `phone` library ([`R5-07`][s507-res]).
- Shipped emulators: VirtualFriend, with a Rust core, downloads 14.8 MB on iOS, PPSSPP 45.7 MB,
  and Delta 239 MB ([`R3-02`][r302-ios]); four F-Droid emulator APKs run 11 to 39 MiB ([`R3-06`][r306-fd]);
  rustboyadvance-ng's 4.1 MB APK is the only published Rust figure ([`R4-03`][r403-imp]).
- Store limits are far above these: 4 GB uncompressed on iOS with at most 500 MB of code ([`R4-12`][r412-ios]),
  and 4 GB compressed per install on Play ([`R4-12`][r412-android]).
- SDL's Windows x64 runtime archive is about 1.1 MiB, which [`R4-06`][r406-imp] offers as a starting point.

### Battery and heat

- Phones throttle under sustained load; Google advises test sessions of 15 minutes or more on low, mid,
  and high devices ([`R3-04`][r304-heat]).
  RetroArch turns sustained performance mode on by default, PPSSPP reports frame time to a performance hint,
  and none of the three emulators' files searched calls the thermal API (research log, in [`R3-04`][r304-heat]).
- iOS has four thermal states, and at the serious state Apple asks apps to cut work;
  no studied iOS emulator mentions heat ([`R3-02`][r302-mem]).
- Play's battery vital that applies to games is excessive partial wake locks: two hours or more in a 24-hour period,
  counted only in the background or a foreground service, in more than 5 % of sessions over 28 days
  ([Excessive partial wake locks][wakelock]; [Android vitals][vitals]).
  Background Wi-Fi scanning counts as excessive above four scans an hour ([Excessive Wi-Fi scanning][wifi]).
- Apple's current battery guidance gives no numbers ([Reducing your app's battery use][apple-battery]).
- [`R5-07`][s507]'s deferred method measures energy per engine with `batterystats` soak runs of 600 s,
  an estimate from Android's power model, not a meter
  (from memory, in R5-07);
  no battery figure exists for any emulator, interpreter, or recompiler
  (searched: the emulator studies and spike reports).
- A recompiler saves battery on the PSP and 3DS,
  where an interpreter already reaches speed by the projects' claims ([`R4-08`][r408-order]).

### Startup time

- Android vitals counts a cold start as excessive at 5 s or more, a warm start at 2 s, and a hot start at 1.5 s,
  measured to the first frame ([App startup time][launch]).
- Apple's launch article sets no number
  ([Reducing your app's launch time][apple-launch]);
  a WWDC 2019 session sets a goal of the first frame within 400 ms, about 100 ms of it the system's
  ([Optimizing App Launch][wwdc-launch]).
  No current Apple page states the watchdog's limit on launch (searched: the launch and watchdog articles).
- The Game Boy runner reached a verdict on its shortest ROM in under 0.01 s from process start
  (tested locally, 2026-12-14), so the core's own start is negligible beside the app's.
- First-run shader stutter is the startup cost that users meet in 3D systems:
  one Metal compile costs 5 to 7 frames if the render thread waits
  (calculated, in [`R2-05`][r205-why]), and PPSSPP replays 62 cached pipelines at boot in 140 ms ([`R2-05`][r205-ans]).
  [`R1-04`][p04-imp] asks for a target on it.
- After process death on the Android emulator, R5-01 saved its state in 14.5 ms
  and restored it on relaunch ([`R5-01`][s501-res]).

### What each wave asks of memory

The core's share of memory was estimated for each wave as twice the guest's memory, all pools summed
(the live machine and one full snapshot),
plus RetroArch's 20 MiB rewind default, plus the 2.2 MiB measured floor
(calculated from the figures above; the factor of two is the note's assumption).
A game image is not counted: a cartridge held whole adds its size, as measured,
and a disc is read through the file layer, which Google's limit counts as file memory (inference).

| Wave | Largest system | Guest memory | Core share, estimated | Fits 160 MB anon? | Fits 4 GiB? |
|---|---|---|---|---|---|
| 1 | Game Boy Color | under 1 MiB (from memory) | about 24 MiB | yes | yes |
| 2 | Game Boy Advance | under 1 MiB (from memory) | about 24 MiB | yes | yes |
| 3 | Nintendo 64 | 8 MiB | about 38 MiB | yes | yes |
| 4 | New 3DS | 256 MiB and more | over 530 MiB | no | yes |
| 5 | PS1 | 3.5 MiB | about 29 MiB | yes | yes |
| 6 | PSP | 64 MB (wiki) | about 144 MiB | barely | yes |
| 7 | PS2 | 40 MiB in all | about 102 MiB | yes | yes |

The frontend's own memory, its renderer, and its interface are not measured by any note and come on top,
so the 160 MB column is a ceiling on the core's share, not a verdict (inference).
The 3DS row agrees with [`R3-12`][r312-tv]'s inference that 1 GB devices exclude the larger systems.

## Options and trade-offs

The options differ in how a target is stated; each uses the methods above.

### 1. Absolute numbers per host class

- **What:** one number for each quality and host class, such as 4.2 ms on the reference board or 280 MB on a television.
- **Costs:** a number with no measurement behind it can be wrong in either direction, and several here have none.
- **Gains:** a test can check it with no other emulator present, and it does not move when another project changes.
- **Used by:** the stores' own thresholds ([App startup time][launch]; [Android TV, "Optimize memory usage"][tv-mem]).

### 2. Parity with a named reference emulator

- **What:** match a named emulator on the same machine, such as mGBA's speed or SameBoy's pass counts.
- **Costs:** the reference changes with each release, must be built and run beside every measurement,
  and is rarely both the most accurate and the most used (inference, in [`R1-92`][r192-imp]).
- **Gains:** a target exists where no absolute number does.
- **Used by:** the shootout tables that [`R1-10`][gb-tests] cites, for accuracy.

### 3. A release floor and a goal, both absolute

- **What:** each target has a floor that blocks a release or a merge, and a goal the work aims at;
  a reference emulator appears only as a comparison column.
- **Costs:** two numbers to keep for each target, and a goal can drift into a wish if nothing measures it.
- **Gains:** a target can be set now from the evidence and tightened once the device runs return,
  without changing what blocks a release.
- **Used by:** Android vitals, whose thresholds are a floor below which an app's visibility suffers,
  beside its own advice ([Android vitals][vitals]).

### Recommendation

Use option 3, with absolute numbers,
because it is the only one that can be set from today's evidence
and still be checked on the machines the project will have.
The owner reviewed the draft on 2026-12-14, one decision at a time, and adopted option 3 and every target below.

| Quality | Floor (blocks) | Goal | Method and machine |
|---|---|---|---|
| Accuracy | Never below pinned results | Full hardware-suite passes | Manifest gate, pull requests |
| Speed, 8/16-bit | 4.2 ms core time a frame | 2.1 ms | A76 board, 15 minutes |
| Speed, 32/64-bit | 8.3 ms | 4.2 ms | Same |
| Speed, wave 7 | Full speed, fifth of frame spare | Same on a mid phone | Flagship phone, desktop |
| Regressions | Instruction count up 2 % at most | None | Hosted CI runners |
| Latency added | Two frames over the game's own | One frame | Camera or photodiode rig |
| Pacing | No dropped frame or underrun | Same at 0.5 % offset | 15-minute pacing record |
| Audio output | 21.3 ms desktop buffer | 10 ms | Host-reported latency |
| Memory, TV | 280 MB; core share in 160 MB | 200 MB, anon and graphics | Android TV memory tools |
| Memory, web | Under 4 GiB, every wave | Under 1 GiB | Browser memory report |
| Size, phone | 50 MB download per device | 25 MB | Thinned IPA, split APK |
| Battery | No idle wake lock or network | 15 minutes, no throttling | Vitals, `batterystats` |
| Startup, app | Vitals' 5, 2, and 1.5 s | First frame in 400 ms | Time to first frame |
| Shader stutter | No 100 ms stall after a minute | None once cached | Frame-time record |

- **The owner's decisions, 2026-12-14.**
  Each target has a floor that blocks and a goal that guides, both absolute.
  A Cortex-A76-class board, such as a Raspberry Pi 5, is the speed reference and is to be obtained for wave 1; low, mid,
  and high phones and a latency rig follow with the first phone build.
  Added latency has a floor of two frames and a goal of one.
  A 1 GB television build keeps to 280 MB and never carries the 3DS,
  and carries the PSP only if the measured frontend leaves room.
  The download floor is 50 MB a device and the goal 25 MB.
  The battery and startup targets stand as in the table, and a battery figure in energy waits for a phone measurement.
- **Why these numbers.**
  The speed floors are [`R4-09`][r409-rec]'s, and the goals halve them to leave room for run-ahead (inference).
  The 2 % regression gate is [ADR 0007][adr7]'s threshold for a bus, applied to every core (inference).
  The latency floor is the tester's RetroArch result, one frame over the console,
  plus one frame of margin for phones whose queues cannot be shortened
  (inference from the leads in [`R2-07`][r207-where]); the goal is what [`R2-07`][r207-cut]'s queue of one frame allows.
  The memory floor is Google's own limit.
  The size floor sits above every shipped emulator except RetroArch and Provenance, which bundle many cores, and Delta,
  whose size the note does not explain; the goal sits within the F-Droid range
  (inference from [`R3-02`][r302-ios] and [`R3-06`][r306-fd]).
  The startup floor is Android vitals', and the goal is Apple's talk's.
  The stutter floor is about six frames at 60 Hz, the cost of one Metal compile (inference from [`R2-05`][r205-why]).
- **Per wave.**
  Accuracy follows the oracle grade: Strong and Good systems aim at full passes of their suites;
  Partial systems aim at the suites they have;
  Weak systems are pinned against regressions and compared with published results, with no pass target
  (inference from [`R6-01`][r601-oracle]).
  The PS2's Graphics Synthesizer gets no accuracy target until a measurement exists ([`R1-19`][ps2-imp]).
  Speed follows R4-09's classes: the 8- and 16-bit systems of waves 1 to 3 take the first budget; the Game Boy Advance,
  the DS, the Nintendo 64, and the 32-bit systems of waves 5 and 6 take the second; the Dreamcast, the 3DS,
  and the PSP take the second on a desktop and full speed on a phone, and wave 7 takes the third
  (inference from [`R4-09`][r409-rec]'s classes).
  Memory follows the table in Findings: a 1 GB television carries waves 1 to 3, 5, and 6, not the 3DS,
  and the PSP only if the frontend fits in the 8 MB or so left beside it
  (calculated: 144 MiB is about 151 MB of the 160 MB).
  Wave 7 fits by memory, but no note measures a recompiler on a television's processor (inference).
- **What stays unmeasured.**
  Every wall-clock floor needs the reference board and phones, and the latency floor needs a rig; none exists yet,
  so until they do, the instruction-count gate and the Game Boy core's laptop figures are the only targets checked
  ([`R6-05`][ph6] carries the rest).
- **Wave 1 meets its floors with room** on the laptop: the DMG core needs about a hundredth of its frame
  (calculated from [`R5-05`][s505-res]) and 2.2 MiB of memory (tested locally); the Arm board is still to be checked.

## Implications for Rustalgia

- **The seed requirements ([`R6-04`][ph6])** take the floors as requirements and the goals as their stated aims,
  with the interface and accessibility targets that [`R3-11`][r311-imp] and [`R4-07`][r407-imp] set.
- **The test gate** in [`R6-03`][ph6]'s engineering rules carries the accuracy floor
  and the 2 % instruction-count gate on every pull request;
  the wall-clock floors are release checks on dedicated hardware ([`R4-09`][r409-imp]).
- **The core boundary** in [`R6-03`][ph6] has to report what these targets measure: core time a frame,
  the frame's actual length, dropped and repeated frames, and audio underruns ([`R2-07`][r207-imp]).
- **The memory table** decides which waves a television or web build carries,
  and it needs a build of each core to replace the estimate; the first is the Game Boy, measured here.
- **Hardware the project needs:** a Cortex-A76-class board for wave 1, as the owner decided, then low, mid,
  and high phones and a camera or photodiode rig with the first phone build; until each arrives,
  the floors it checks stay targets that no run has checked.

## Open questions

- Do the speed, pacing, battery, and startup floors hold on phones and the reference board?
  Only the deferred device runs of [`R5-01`][ph5], [`R5-02`][ph5], and [`R5-07`][ph5] answer it;
  [`R6-05`][ph6] carries it.
- How much latency does each host add, end to end?
  A camera or photodiode rig answers it once one exists; [`R6-05`][ph6] carries it.
- How much memory does the frontend take beside a core?
  The first playable build, measured against the television limit, answers it.

## Sources

The repository's notes were read on 2026-12-14 at commit `3f808e5` of `main`; the outside pages were read on 2026-12-14,
and each entry gives the date of its last update where the page shows one.

- Roadmap: [Research roadmap][roadmap], phases 5 and 6.
- Synthesis: [Feature baseline][r192] (`R1-92`), [System scope][r601] (`R6-01`).
- Primers and family surveys: [8-bit and 16-bit primer][p01] (`R1-01`), [32-bit and 64-bit primer][p02] (`R1-02`),
  [Sixth generation primer][p03] (`R1-03`), [Modern primer][p04] (`R1-04`), [Game Boy and Game Boy Color][gb] (`R1-10`),
  [Nintendo DS and DSi][nds] (`R1-12`), [NES and SNES][nes] (`R1-15`), [PlayStation 2][ps2] (`R1-19`).
- Techniques: [Memory][r202] (`R2-02`), [Video: 3D][r205] (`R2-05`), [Sync and latency][r207] (`R2-07`),
  [Save states][r208] (`R2-08`), [Verifying accuracy][r215] (`R2-15`).
- Hosts: [iOS execution][r301] (`R3-01`), [iOS platform][r302] (`R3-02`), [Android platform][r304] (`R3-04`),
  [Android distribution][r306] (`R3-06`), [Accessibility, localisation, and privacy][r311] (`R3-11`),
  [Other hosts][r312] (`R3-12`).
- Rust stack: [Rust with Kotlin][r403] (`R4-03`), [Audio, windowing, and input][r406] (`R4-06`),
  [User interface toolkits][r407] (`R4-07`), [Recompilation in Rust][r408] (`R4-08`), [Performance][r409] (`R4-09`),
  [Testing][r410] (`R4-10`), [Workspace and releases][r412] (`R4-12`).
- Spikes: [Mobile shells][s501] (`R5-01`), [SM83 instruction vectors][s503] (`R5-03`), [Bus designs][s504] (`R5-04`),
  [Headless test ROM runner][s505] (`R5-05`), [Toy recompiler][s507] (`R5-07`), [Graphics stack size][s508] (`R5-08`),
  [Settings screen toolkits][s509] (`R5-09`).
- ADR: [0007, Decode fixed memory maps with a matched decoder][adr7].
- Android Developers, [App startup time, Android vitals][launch], last updated 2026-11-13.
- Android Developers, [Android vitals][vitals], last updated 2026-10-19.
- Android Developers, [Excessive partial wake locks][wakelock], last updated 2026-12-01.
- Android Developers, [Excessive Wi-Fi scanning in the background][wifi], last updated 2026-11-13.
- Android Developers, [Optimize memory usage, Android TV][tv-mem], last updated 2026-09-15.
- Android Developers, [TV app quality][tv-quality], last updated 2026-12-02.
- Apple Developer, [Reducing your app's launch time][apple-launch], no date shown.
- Apple Developer, [Reducing your app's battery use][apple-battery], no date shown.
- Apple Developer, [Optimizing App Launch, WWDC 2019 session 423][wwdc-launch], transcript, 2019.
- Local measurement: the [`R5-05`][s505] runner on 2026-12-14, as Scope describes.

[roadmap]: ../../../roadmap/research.md
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[register]: ../../../../.claude/hooks/source-register.txt
[adr7]: ../../../adr/0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[r192]: R1-92-feature-baseline.md
[r192-imp]: R1-92-feature-baseline.md#implications-for-rustalgia
[r601]: R6-01-system-scope.md
[r601-rec]: R6-01-system-scope.md#recommendation
[r601-oracle]: R6-01-system-scope.md#test-oracles
[p01]: ../systems/overview/R1-01-primer-8-and-16-bit.md
[p01-rec]: ../systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[p02]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[p02-pool]: ../systems/overview/R1-02-primer-32-and-64-bit.md#one-pool-or-several
[p03]: ../systems/overview/R1-03-primer-sixth-generation.md
[p03-psp]: ../systems/overview/R1-03-primer-sixth-generation.md#psp-and-vita
[p04]: ../systems/overview/R1-04-primer-modern.md
[p04-imp]: ../systems/overview/R1-04-primer-modern.md#implications-for-rustalgia
[gb]: ../systems/nintendo/R1-10-game-boy-family.md
[gb-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[nds]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[nds-tests]: ../systems/nintendo/R1-12-nintendo-ds-family.md#tests-and-published-results
[nes]: ../systems/nintendo/R1-15-nes-and-snes-family.md
[nes-tests]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[ps2]: ../systems/sony/R1-19-playstation-2-family.md
[ps2-imp]: ../systems/sony/R1-19-playstation-2-family.md#implications-for-rustalgia
[r202]: ../techniques/R2-02-memory.md
[r202-fast]: ../techniques/R2-02-memory.md#fast-memory-through-host-virtual-memory
[r205]: ../techniques/R2-05-video-3d.md
[r205-why]: ../techniques/R2-05-video-3d.md#why-shader-compilation-stutters
[r205-ans]: ../techniques/R2-05-video-3d.md#answers-to-stutter
[r207]: ../techniques/R2-07-sync-and-latency.md
[r207-where]: ../techniques/R2-07-sync-and-latency.md#where-latency-comes-from
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r207-cut]: ../techniques/R2-07-sync-and-latency.md#what-cuts-latency-link-by-link
[r207-rates]: ../techniques/R2-07-sync-and-latency.md#rates-never-match-and-the-clocks-drift
[r207-rec]: ../techniques/R2-07-sync-and-latency.md#recommendation
[r207-imp]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r208]: ../techniques/R2-08-save-states.md
[r208-rew]: ../techniques/R2-08-save-states.md#rewind
[r208-ra]: ../techniques/R2-08-save-states.md#run-ahead
[r215]: ../techniques/R2-15-verifying-accuracy.md
[r215-imp]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[r215-oracle]: ../techniques/R2-15-verifying-accuracy.md#oracles-what-a-pass-is-measured-against
[r215-compat]: ../techniques/R2-15-verifying-accuracy.md#compatibility-lists
[r301]: ../hosts/R3-01-ios-execution.md
[r301-budget]: ../hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r302]: ../hosts/R3-02-ios-platform.md
[r302-mem]: ../hosts/R3-02-ios-platform.md#presentation-memory-and-heat
[r302-ios]: ../hosts/R3-02-ios-platform.md#what-the-ios-emulators-do
[r304]: ../hosts/R3-04-android-platform.md
[r304-audio]: ../hosts/R3-04-android-platform.md#the-audio-stack-its-paths-and-device-latency
[r304-heat]: ../hosts/R3-04-android-platform.md#thermals-and-performance-hints
[r304-mem]: ../hosts/R3-04-android-platform.md#memory-the-low-memory-killer-and-device-spread
[r306]: ../hosts/R3-06-android-distribution.md
[r306-fd]: ../hosts/R3-06-android-distribution.md#f-droid-izzyondroid-and-obtainium
[r311]: ../hosts/R3-11-accessibility-localisation-privacy.md
[r311-imp]: ../hosts/R3-11-accessibility-localisation-privacy.md#implications-for-rustalgia
[r312]: ../hosts/R3-12-other-hosts.md
[r312-web]: ../hosts/R3-12-other-hosts.md#the-web-threads-isolation-and-webassembly-features
[r312-webopt]: ../hosts/R3-12-other-hosts.md#2-a-web-build
[r312-tv]: ../hosts/R3-12-other-hosts.md#3-android-tv-and-tvos-through-the-phone-shells
[r312-rec]: ../hosts/R3-12-other-hosts.md#recommendation
[r403]: ../rust-stack/R4-03-rust-with-kotlin.md
[r403-imp]: ../rust-stack/R4-03-rust-with-kotlin.md#implications-for-rustalgia
[r406]: ../rust-stack/R4-06-audio-windowing-input.md
[r406-imp]: ../rust-stack/R4-06-audio-windowing-input.md#implications-for-rustalgia
[r407]: ../rust-stack/R4-07-ui-toolkits.md
[r407-imp]: ../rust-stack/R4-07-ui-toolkits.md#implications-for-rustalgia
[r408]: ../rust-stack/R4-08-recompilation-in-rust.md
[r408-order]: ../rust-stack/R4-08-recompilation-in-rust.md#which-systems-need-a-recompiler-and-in-what-order
[r409]: ../rust-stack/R4-09-performance.md
[r409-rec]: ../rust-stack/R4-09-performance.md#recommendation
[r409-imp]: ../rust-stack/R4-09-performance.md#implications-for-rustalgia
[r409-arm]: ../rust-stack/R4-09-performance.md#arm-cores-and-the-budget-per-guest-cycle
[r409-tn]: ../rust-stack/R4-09-performance.md#a-reproducible-emulator-benchmark-tetaness-method
[r410]: ../rust-stack/R4-10-testing.md
[r410-imp]: ../rust-stack/R4-10-testing.md#implications-for-rustalgia
[r412]: ../rust-stack/R4-12-workspace-and-releases.md
[r412-ios]: ../rust-stack/R4-12-workspace-and-releases.md#ios-builds-xcframework-symbols-and-size
[r412-android]: ../rust-stack/R4-12-workspace-and-releases.md#android-builds-gradle-the-ndk-and-symbols
[s501]: ../../spikes/R5-01-mobile-shells.md
[s501-res]: ../../spikes/R5-01-mobile-shells.md#results
[s503]: ../../spikes/R5-03-sm83-instruction-vectors.md
[s503-res]: ../../spikes/R5-03-sm83-instruction-vectors.md#results
[s504]: ../../spikes/R5-04-bus-designs.md
[s504-res]: ../../spikes/R5-04-bus-designs.md#results
[s505]: ../../spikes/R5-05-headless-test-rom-runner.md
[s505-res]: ../../spikes/R5-05-headless-test-rom-runner.md#results
[s507]: ../../spikes/R5-07-toy-recompiler.md
[s507-res]: ../../spikes/R5-07-toy-recompiler.md#results
[s508]: ../../spikes/R5-08-graphics-stack-size.md
[s508-res]: ../../spikes/R5-08-graphics-stack-size.md#results
[s509]: ../../spikes/R5-09-settings-screen-toolkits.md
[s509-res]: ../../spikes/R5-09-settings-screen-toolkits.md#results
[launch]: https://developer.android.com/google/play/vitals/launch-time
[vitals]: https://developer.android.com/google/play/vitals
[wakelock]: https://developer.android.com/google/play/vitals/excessive-wakelock
[wifi]: https://developer.android.com/google/play/vitals/bg-wifi
[tv-mem]: https://developer.android.com/training/tv/playback/memory
[tv-quality]: https://developer.android.com/docs/quality-guidelines/tv-app-quality
[apple-launch]: https://developer.apple.com/documentation/xcode/reducing-your-app-s-launch-time
[apple-battery]: https://developer.apple.com/documentation/xcode/reducing-your-app-s-battery-use
[wwdc-launch]: https://developer.apple.com/videos/play/wwdc2019/423/
