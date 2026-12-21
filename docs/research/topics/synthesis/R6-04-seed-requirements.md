---
title: Seed requirements
roadmap_item: R6-04
status: provisional
date: 2026-12-15
---

# Seed requirements

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What a seed requirement is](#what-a-seed-requirement-is)
  - [The waves, and the milestones inside them](#the-waves-and-the-milestones-inside-them)
  - [What each source hands on](#what-each-source-hands-on)
  - [What the sources leave without a number](#what-the-sources-leave-without-a-number)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Flat, in the order of the sources](#1-flat-in-the-order-of-the-sources)
  - [2. By wave](#2-by-wave)
  - [3. By area, high above low](#3-by-area-high-above-low)
  - [The seeds](#the-seeds)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which requirements the research already supports, stated so that each can be traced, tested,
and tied to the wave of [`R6-01`][r601-rec]'s tentative order that first needs it.
It draws them from [`R1-92`][r192-imp]'s staged feature baseline, [`R6-02`][r602-rec]'s floors and goals,
the rules of [`R6-03`][r603-rec]'s nine candidate ADRs, and the interface, accessibility,
and privacy targets of [`R3-11`][r311-rec] and [`R4-07`][r407-imp].

The answer is 106 seed requirements in five areas: features, quality, architecture rules, interface and accessibility,
and privacy and legal limits.
Each high-level requirement, what a user or the project needs, is listed with the low-level ones that serve it.
Each names its source, a pass-or-fail check, its priority, its wave, and the milestone that first checks it.
The owner set the rules for priority, later features, prohibitions, and waves on 2026-12-15.

Three points matter most.
Wave 1, the Game Boy pilot, needs 85 of the 106, because the architecture rules, the interface targets,
and the legal limits bind from the first core or the first playable build, whatever the system.
The 11 prohibitions are requirements with checks, not remarks, so a contributor meets them as tests.
And 19 seeds, with the phone half of five more, have a check that needs a machine the project lacks:
the reference board, a phone, a Mac for the iPhone build, a 1 GB television, a second host, or a latency rig.
[`R6-05`][r605] carries them.

The owner approved the note as provisional on 2026-12-15:
it is confirmed once [`R6-01`][r601-rec]'s waves are confirmed by the module map and core boundary,
and once the reference board, the phones, the latency rig, and a 1 GB television device have run the seeds' checks.

## Scope

- Question: which requirements do the merged notes already support, each traced to its source, testable,
  and tied to the first wave that needs it?
- Covered: R1-92's staged baseline, R6-02's targets, R6-03's candidate rules, R3-11's and R4-07's interface,
  accessibility, translation, and privacy targets, and the notes these cite where a check needs their detail:
  [`R2-07`][r207-imp], [`R2-08`][r208-rec], [`R2-10`][r210-imp], [`R2-12`][r212-rec], [`R2-13`][r213-imp],
  [`R2-15`][r215-imp], [`R4-13`][r413-imp], and [`R0-02`][r002-rec].
- Left to other items: the `REQ-NNNN` files themselves, which follow
  once the owner accepts this list; the ADR files ([`R6-03`][r603-rec]); and what stays unknown ([`R6-05`][r605]).
- Method: a synthesis of the repository's notes on `main` at commit `408565e`, read by the writer on 2026-12-15.
  No outside source was opened, no repository was read, and nothing was built or run.
  The notes are the original texts here, so a claim that restates one has no marker,
  and a marker a note gives its claim is carried through.
  One independent verifier checked every seed's source against the cited note before the pull request.
- Each seed's level, priority, wave, and milestone is this note's application of the owner's rules of 2026-12-15,
  listed under [Recommendation](#recommendation), so these assignments carry no marker one by one;
  where a rule left a call open, the seed says so.
  The waves stay tentative: R6-01 is provisional, so every wave here is a target too.

## Findings

### What a seed requirement is

- A requirement in this repository states one thing Rustalgia must, should, or could do, in one sentence,
  with a number wherever one applies; it has a level,
  `high` for what a user or the project needs and `low` for a technical detail serving a high one,
  and a priority of `must`, `should`, or `could` ([requirement template][req-tpl]).
- Its acceptance criteria are checks with a pass or fail result,
  and a statement joined by "and" is probably two requirements ([requirement template][req-tpl]).
- The roadmap's phase 6 produces candidates only, and writing requirements is out of the research's scope
  ([roadmap, "Out of scope"][roadmap-out]); a seed here is therefore a candidate for a `REQ-NNNN` file, not one.
- The requirement template has no field for a wave or a milestone
  (observed in [the contract][req-contract]),
  so a seed's wave and milestone would go in the file's Dependencies or Notes.

### The waves, and the milestones inside them

- R6-01 proposes seven waves, tentative: 1, the Game Boy and Game Boy Color; 2, the Game Boy Advance, NES,
  and Sega 8-bit systems; 3, the DS, SNES with the Super Game Boy, Genesis, and Nintendo 64; 4, the 3DS alone; 5,
  the PS1, Sega CD, and 32X; 6, the Saturn, Dreamcast, and PSP; 7, the GameCube and PS2 ([`R6-01`][r601-rec]).
- R6-01 records that the Game Boy reaches every host ([`R6-01`][r601-rec]),
  so a requirement on a host or on the interface falls in wave 1.
- Five milestones come before or with a public build; the notes name three, and this note names Core and Host:
  - **Core:** the pilot core under its firmware-free test gate, headless, as [`R5-05`][s505]'s runner ran it.
  - **Playable:** the first playable build, at the end of wave 1, by which R6-03 puts the graphics stack,
    interface toolkit, audio, window, and input libraries, and binding tools ([`R6-03`][r603-imp]).
  - **Phone:** the first phone build, with which the low, mid, and high phones
    and the latency rig arrive ([`R6-02`][r602-rec]).
  - **Host:** the first build for a 1 GB television or the web, which R6-02's memory floors gate ([`R6-02`][r602-rec]).
  - **Release:** the first public release, by which R6-03 puts distribution, packaging, and version numbering,
    and at which the wall-clock floors are checked on dedicated hardware ([`R6-03`][r603-imp]; [`R6-02`][r602-imp]).
- One seed, I-11, waits on an event instead: the first right-to-left translation Rustalgia ships,
  the trigger [`R4-07`][r407-rec] sets for the overlay's text library.
- No note fixes the order of the phone, host, and playable milestones
  (searched: R6-01, R6-02, and R6-03 for "first phone build", "first playable build", and "television build"),
  though R6-02 expects the first playable build to be measured against the television limit ([`R6-02`][r602-open]).

### What each source hands on

- **R1-92** stages features as First, Later, and Not planned: states with a versioned keyed format, a picture,
  and an undo of the last load; cheats entered by the user; per-game settings; rewind; fast-forward; colour, LCD,
  and output filters; controller mapping and touch on phones; and a start with no user firmware come first,
  on counts over twelve popular emulators (states 12 of 12, cheats 11, per-game settings 9)
  ([`R1-92`][r192-imp]; [`R1-92`][r192-base]).
  Online and link play, the debugger, run-ahead, input movies, achievements, scripting, and cloud sync come later,
  and upscaling and texture replacement with the first 3D system ([`R1-92`][r192-imp]).
  Makers' services, region patches, cheat databases, and game and firmware sync are not planned,
  for legal risk ([`R1-92`][r192-imp]).
- **R1-92's core properties** sit under the features: one exact, cheap snapshot apart from the file format,
  a versioned format with a promise, determinism as structure, several instances in one process,
  memory exposed by region, a frame that runs without output, an interpreter as a shipping tier,
  declared and tested capabilities, session modes, and pacing kept out of emulation ([`R1-92`][r192-core]).
- **R6-02** gives fourteen targets, each a floor that blocks and a goal that guides,
  which the owner adopted on 2026-12-14; it hands its floors to this item as requirements and its goals as their aims,
  with the interface and accessibility targets of R3-11 and R4-07 ([`R6-02`][r602-rec]; [`R6-02`][r602-imp]).
- **R6-03** asks this item to take each candidate's rule as a requirement, "such as no process-wide state,
  no host service inside a core, and a state promise" ([`R6-03`][r603-imp]).
  The owner settled six points in review on 2026-12-14: the module map, panics, the Dreamcast's high-level BIOS,
  hosting, native-rate audio, and core crates without the standard library ([`R6-03`][r603-rec]).
- **R3-11** sets a first-release baseline: a screen-reader tree on every surface,
  text to 200 percent from the system's scale, 4.5:1 contrast, 44 pt and 48 dp targets, reduced motion;
  a touch overlay marked for direct interaction under VoiceOver; remapping, turbo and hold toggles,
  chords with a hold delay, and speed from slow motion up; Fluent catalogues with per-string English fallback,
  right-to-left layout, and pseudolocales in CI; and no project server,
  network features off until asked and over HTTPS only,
  and crash data in a local file the user may send ([`R3-11`][r311-rec]).
  It hands R6-02 "zero clipped strings in pseudolocales,
  and zero network requests in a default session" ([`R3-11`][r311-imp]).
- **R4-07** hands on the overlay and debugger within one to two milliseconds a frame, egui's own expectation;
  every control reachable by D-pad; a non-empty accessibility tree on every host; zero clipped strings;
  and toolkit upgrades no more than one egui release behind ([`R4-07`][r407-imp]).
- **R2-12 and R0-02** set the limits on firmware and protected content that R6-03's candidates 7 and 8 carry:
  no maker image, no image of unstated origin, no other project's replacement, no maker logo, no dumping guide or link,
  no replacement before its process is an ADR, and decrypted input only, with no decryption code or keys
  ([`R2-12`][r212-rec]; [`R0-02`][r002-rec]; [`R6-03`][r603-c7]; [`R6-03`][r603-c8]).

### What the sources leave without a number

- No note gives how long rewind should reach back, or how long a snapshot may take
  (searched: R1-92, R2-07, R2-08, and R6-02 for "seconds of rewind", "snapshot time", and "rewind length");
  R2-07 asks only that a snapshot be cheap enough for several a frame ([`R2-07`][r207-imp]).
- R4-07's overlay cost names no machine (observed in [`R4-07`][r407-imp]).
- R4-07's upgrade target, one egui release behind, presumes a toolkit that R6-03 leaves to design ([`R6-03`][r603-imp]).
- No note gives a fast-forward rate as a target (searched: R1-92, R2-07, and R6-02 for "fast-forward").

## Options and trade-offs

The options differ in how the seeds are cut and recorded; each holds the same seeds.

### 1. Flat, in the order of the sources

- **What:** one list in the order of R1-92, R6-02, R6-03, R3-11, and R4-07.
- **Costs:** related seeds from different notes sit far apart, such as states (R1-92) and the state format (R6-03).
- **Gains:** easiest to check against the sources.
- **Used by:** R6-02's target table, which follows its sources' qualities.

### 2. By wave

- **What:** one table per wave, listing what that wave first needs.
- **Costs:** one need splits across tables, wave 1 holds most of them, and the waves are tentative,
  so the structure moves when R6-01's order does (inference from the counts below).
- **Gains:** work can be planned straight from it.
- **Used by:** R6-01's own target order.

### 3. By area, high above low

- **What:** a list per area, each high-level seed followed by the low-level seeds that serve it,
  with wave and milestone on every seed.
- **Costs:** a low-level rule that serves several needs is listed once, under the first, and names the others.
- **Gains:** every rule traces to a need, and the area lists map onto the `REQ-NNNN` files and the ADR candidates.
- **Used by:** the requirement template's own `level` field, which assumes the link.

### The seeds

Each seed reads: identifier, level, priority, wave, and milestone; the statement; the check; and the source.
A `low` seed sits under the `high` seed it serves.
Milestones are named as under [Findings](#the-waves-and-the-milestones-inside-them).
For a quality floor, the statement holds the floor and the aim holds R6-02's goal.

#### Features

- **F-01** (high, must; wave 1, core).
  Rustalgia must save the complete state of a running game and restore it so that play continues identically.
  Check: save, restore, and replay 600 frames of recorded input;
  every frame and the final state match an uninterrupted run, R2-08's save, load, and compare test.
  Source: [`R1-92`][r192-base], 12 of 12 popular emulators, one in part; [`R2-08`][r208-test].
  - **F-02** (low, should; wave 1, playable).
    Rustalgia should store a picture of the screen with each state.
    Check: a state's picture equals the frame shown when it was saved.
    Source: [`R1-92`][r192-base], a recurring feature.
  - **F-03** (low, should; wave 1, playable).
    Rustalgia should undo the last load of a state.
    Check: after a load and an undo, the machine state equals the state before the load.
    Source: [`R1-92`][r192-base].
- **F-04** (high, must; wave 1, core).
  Rustalgia must load every state saved by any earlier release.
  Check: CI loads a fixture of every earlier state version and replays its recorded input to the expected checksum.
  Source: [`R1-92`][r192-base], ten studies record states lost across versions; [`R6-03`][r603-c4].
- **F-05** (high, must; wave 1, playable).
  Rustalgia must let the user enter cheat codes that change a running game's memory.
  Check: given a test program and a code that holds a value at an address, that address reads the value every frame.
  Source: [`R1-92`][r192-base], 11 of 12, one in part.
  The rule sets `must` for a feature in all or nearly all popular emulators; 11 of 12 is read as nearly all.
- **F-06** (high, should; wave 1, playable).
  Rustalgia should keep settings per game that override the global ones.
  Check: a setting saved for game A applies when A loads and not when game B loads.
  Source: [`R1-92`][r192-base], 9 of 12.
- **F-07** (high, should; wave 1, playable).
  Rustalgia should rewind play within the memory floors of Q-12 and Q-14.
  Check: rewind k frames and replay the same input; every frame matches the original run.
  Source: [`R1-92`][r192-imp]; the length is unset, as [Findings](#what-the-sources-leave-without-a-number) records.
- **F-08** (high, should; wave 1, playable).
  Rustalgia should fast-forward play without changing emulated results.
  Check: a run with fast-forward on gives the same frame checksums as a run at normal speed.
  Source: [`R1-92`][r192-imp]; [`R2-07`][r207-imp], pacing never changes results.
- **F-09** (high, should; wave 1, playable).
  Rustalgia should offer the colour correction and LCD filters of the handheld class.
  Check: a filter changes only the output picture; states and replays made with it on and off are identical.
  Source: [`R1-92`][r192-imp], handheld class.
- **F-10** (high, must; wave 1, playable).
  Rustalgia must let the user map every emulated control to any button of a connected controller.
  Check: each emulated control, mapped in turn to a different host button, registers in a test program.
  Source: [`R1-92`][r192-imp]; [`R2-13`][r213-imp].
  `must` is this note's call: controllers are a First feature and the means of play on every host.
- **F-11** (high, must; wave 1, phone).
  Rustalgia must show touch controls for every emulated button of the running system on phones.
  Check: each control registers in a test program,
  and a D-pad direction and a face button pressed together both register.
  Source: [`R1-92`][r192-imp]; [`R2-13`][r213-imp]; [`R4-07`][r407-overlay], simultaneous presses.
- **F-12** (high, must; wave 1, core).
  Rustalgia must start a game of a system in the no-firmware, check-and-hand-over,
  or BIOS-games-call class with no firmware file from the user.
  Check: the test gate runs each such system's suites with no firmware present.
  Source: [`R1-92`][r192-imp], a selling point rather than a count; [`R2-12`][r212-rec]'s classes.
  `must` is this note's call: R2-12 makes these classes' default need no file, and the project obtains no firmware.
- **F-13** (high, could; no wave yet).
  Rustalgia could play online between two hosts.
  Check: two instances on two hosts report the same checksum for every frame of a session.
  Source: [`R1-92`][r192-imp], 10 of 12, Later.
- **F-14** (high, could; no wave yet).
  Rustalgia could link two emulated machines, as a link cable does.
  Check: two instances in one process run a link test program to its passing result.
  Source: [`R1-92`][r192-imp], Later.
- **F-15** (high, could; no wave yet).
  Rustalgia could stop a game at a breakpoint and show its registers and memory.
  Check: given a breakpoint address, the run stops there and the registers match a trace.
  Source: [`R1-92`][r192-imp], Later.
- **F-16** (high, could; no wave yet).
  Rustalgia could run ahead of the shown frame to cut input latency.
  Check: with run-ahead on, the emulated results equal a run with it off.
  Source: [`R1-92`][r192-imp], Later; [`R2-08`][r208-rec].
- **F-17** (high, could; no wave yet).
  Rustalgia could record input and play it back.
  Check: playback of a recording reproduces every frame checksum.
  Source: [`R1-92`][r192-imp], Later.
- **F-18** (high, could; no wave yet).
  Rustalgia could award achievements from conditions on a game's memory.
  Check: a condition that a test program meets awards the achievement; with hardcore mode on, states, cheats, rewind,
  slow motion, frame advance, the debugger, and recorded-input playback are refused.
  Source: [`R1-92`][r192-core], session modes.
- **F-19** (high, could; no wave yet).
  Rustalgia could run user scripts that read a game's memory each frame.
  Check: a script reading a known address reports the value a test program writes there.
  Source: [`R1-92`][r192-imp], Later.
- **F-20** (high, could; wave 3, playable).
  Rustalgia could render 3D systems at a multiple of their native resolution.
  Check: the output's size is the chosen multiple, and the emulated results are unchanged.
  Source: [`R1-92`][r192-imp], with the first 3D system, which wave 3's DS and Nintendo 64 bring.
- **F-21** (high, could; wave 3, playable).
  Rustalgia could replace a game's textures with files the user supplies.
  Check: a supplied texture replaces the matching one in output, and the emulated results are unchanged.
  Source: [`R1-92`][r192-imp].
- **F-22** (high, could; no wave yet).
  Rustalgia could sync battery saves between the user's devices.
  Check: a battery save written on one device loads on a second after a sync.
  Source: [`R1-92`][r192-imp], four of 30; game and firmware sync stay out (P-15).

#### Quality

The floors and goals are [`R6-02`][r602-rec]'s, adopted by the owner on 2026-12-14.

- **Q-01** (high, must; wave 1, core).
  Rustalgia must never pass fewer tests of any suite than its pinned expected result.
  Aim: full passes of the hardware suites for systems whose oracles R6-01 grades Strong or Good.
  Check: the manifest gate on every pull request.
  Source: [`R6-02`][r602-rec]; [`R6-01`][r601-oracle].
  Systems graded Weak are pinned against regressions with no pass aim,
  and the PS2's Graphics Synthesizer has none until a measurement exists ([`R6-02`][r602-rec]).
  - **Q-02** (low, must; wave 1, core).
    The test manifest must record, for each suite, its source, commit, licence, oracle kind, console model,
    verdict signal, firmware need, expected result, expected failures with a reason, hash, and time budget per ROM.
    Check: CI validates the manifest against its schema.
    Source: [`R2-15`][r215-imp]; [`R6-03`][r603-c9], the owner's time budget.
  - **Q-03** (low, must; wave 1, core).
    A pull request must not raise any benchmark's instruction count by more than 2 percent.
    Check: an instruction-count job on hosted runners.
    Source: [`R6-02`][r602-rec].
- **Q-04** (high, must; wave 1, release).
  Rustalgia must run each 8- and 16-bit system's slowest corpus game in at most 4.2 ms of core time a frame,
  sustained over 15 minutes on a Cortex-A76-class board at 2.4 GHz.
  Aim: 2.1 ms. Check: the benchmark on the reference board.
  Source: [`R6-02`][r602-rec]; the board is to be obtained for wave 1.
- **Q-05** (high, must; wave 2, release).
  Rustalgia must run each 32- and 64-bit system's slowest corpus game in at most 8.3 ms of core time a frame,
  on the same board and method.
  Aim: 4.2 ms. Check: the benchmark on the reference board.
  Source: [`R6-02`][r602-rec]; the Game Boy Advance brings the class in wave 2.
  R6-02 gives the Dreamcast, 3DS, and PSP this budget on a desktop too.
- **Q-06** (high, must; wave 4, release).
  Rustalgia must run the 3DS, PSP, and Dreamcast at full speed on a current flagship phone.
  Check: a 15-minute frame-time record on the phone.
  Source: [`R6-02`][r602-rec], per wave; R6-02 gives no separate aim for these three.
- **Q-07** (high, must; wave 7, release).
  Rustalgia must run the wave-7 systems at full speed with a fifth of each frame spare on a current flagship phone
  and on a desktop.
  Aim: the same on a mid phone.
  Check: a 15-minute frame-time record on each machine.
  Source: [`R6-02`][r602-rec], speed for wave 7; R6-02 gives both machines one floor.
- **Q-08** (high, must; wave 1, phone).
  Rustalgia must add at most two frames of latency over the game's own, from button to screen.
  Aim: one frame.
  Check: a camera or photodiode rig with raw data.
  Source: [`R6-02`][r602-rec]; [`R2-07`][r207-imp].
- **Q-09** (high, must; wave 1, playable).
  Rustalgia must play 15 minutes with no dropped frame and no audio underrun.
  Aim: the same with the display 0.5 percent off the console's rate.
  Check: the pacing record of clock, measured rate, and dropped and repeated frames.
  Source: [`R6-02`][r602-rec].
  - **Q-10** (low, must; wave 1, playable).
    Rustalgia must keep its desktop audio output buffer to at most 21.3 ms. Aim: 10 ms. Check:
    the host's reported output latency.
    Source: [`R6-02`][r602-rec].
  - **Q-11** (low, must; wave 1, core).
    The core must report, each frame, its core time, the frame's actual length, dropped and repeated frames,
    and audio underruns.
    Check: a test reads each value from a run with a known dropped frame and a forced underrun.
    Source: [`R6-02`][r602-imp]; [`R6-03`][r603-imp].
- **Q-12** (high, must; wave 1, host).
  Rustalgia must keep to 280 MB of total memory on a 1 GB television, with the core's share within 160 MB.
  Aim: 200 MB of anonymous and graphics memory.
  Check: Android TV's memory tools during a session, first on Android's television emulator set to 1 GB,
  then on a real 1 GB device before a television build ships, as the owner decided on 2026-12-15.
  Source: [`R6-02`][r602-rec]; [`R6-02`][r602-mem].
  - **Q-13** (low, must; wave 4, host).
    A 1 GB television build must not carry the 3DS, and must carry the PSP only if the measured frontend fits.
    Check: the television build's system list, against the frontend's measured memory.
    Source: [`R6-02`][r602-rec].
- **Q-14** (high, must; wave 1, host).
  Rustalgia must run every wave's systems in under 4 GiB of memory in a web build.
  Aim: under 1 GiB.
  Check: the browser's memory report during a session.
  Source: [`R6-02`][r602-rec].
- **Q-15** (high, must; wave 1, phone).
  Rustalgia must download at most 50 MB on any one phone.
  Aim: 25 MB.
  Check: the thinned IPA and split APK sizes.
  Source: [`R6-02`][r602-rec].
- **Q-16** (high, must; wave 1, phone).
  Rustalgia must do no work while idle in the background: no partial wake lock and no network request.
  Aim: 15 minutes of play without thermal throttling.
  Check: Android vitals and `batterystats`.
  Source: [`R6-02`][r602-rec], no idle wake lock or network.
- **Q-17** (high, must; wave 1, phone).
  Rustalgia must show its first frame within 5 s of a cold start, 2 s of a warm start, and 1.5 s of a hot start.
  Aim: the first frame within 400 ms. Check: time to first frame, as Android vitals measures it.
  Source: [`R6-02`][r602-rec].
- **Q-18** (high, must; wave 3, playable).
  Rustalgia must not stall a frame for 100 ms or more after the first minute of play.
  Aim: no stall once shaders are cached.
  Check: a frame-time record.
  Source: [`R6-02`][r602-rec]; the first 3D system arrives in wave 3.
- **Q-19** (high, must; wave 1, release).
  A Rustalgia APK installed from outside Google Play must install on a Play-certified phone without a Play Protect
  block.
  Check: before each Android release, the signed release APK is installed by direct download on a Play-certified phone,
  and Play Protect neither blocks nor removes it.
  Source: [`R3-06`][r306-rec], which ships direct downloads and F-Droid at the first release, and [`R3-06`][r306-open];
  the owner's call of 2026-12-15, on [`R6-05`][r605]'s finding.
  `must`, because a blocked install ends a route R3-06 ships first (inference).

#### Architecture rules

These are the rules of [`R6-03`][r603-rec]'s candidates and the core properties under R1-92's features.
They are low-level by nature; each is listed under the high-level need it serves.

- **A-01** (high, must; wave 1, core).
  Rustalgia must give the same frames, sound, and state for the same game, settings, power-on seed, and input,
  on every run and every host.
  Check: two processes on one host report the same checksum every frame, R2-08's test;
  the same across hosts waits on [`R5-06`][ph5]'s deferred replay.
  Source: [`R1-92`][r192-core], determinism as structure; [`R2-08`][r208-rec]; [`R6-03`][r603-c4].
  - **A-02** (low, must; wave 1, core).
    A core must take host time, host randomness, and thread timing only as recorded inputs.
    Check: two runs with host clocks a day apart give the same checksums.
    Source: [`R2-08`][r208-rec], rule 1; [`R6-03`][r603-c3].
  - **A-03** (low, must; wave 1, core).
    A core must fill power-on memory from a seed stored with the run, zero by default.
    Check: two runs with the same stored seed match; a run with no seed matches a zero-filled one.
    Source: [`R2-08`][r208-rec], rule 2.
  - **A-04** (low, must; wave 1, core).
    One thread must write a machine's emulated state, with other threads only reading its output.
    Check: runs with helper threads on and off give the same checksums.
    Source: [`R2-08`][r208-rec], rule 3; [`R6-03`][r603-c3].
  - **A-05** (low, must; wave 1, core).
    Settings must be split into those that change emulation and those that do not,
    and the first must travel with every state, replay, and netplay session.
    Check: changing a setting of the second kind mid-run leaves the checksums unchanged.
    Source: [`R2-08`][r208-rec], rule 6.
  - **A-06** (low, must; wave 1, core).
    CI must run R2-08's four determinism tests on every core: rollback every frame,
    two processes with a checksum a frame, with and without a host mode, and save, load, and compare.
    Check: the four jobs are required checks.
    Source: [`R2-08`][r208-test]; [`R6-03`][r603-c4].
  - **A-07** (low, must; wave 1, core).
    Emulated time must be counted in whole ticks,
    at exact integer ratios to the master clock for clocks on the same crystal,
    and with the remainder carried for a part on its own oscillator.
    Check: after 24 emulated hours, every clock's count equals the exact calculation, with no remainder lost.
    Source: [`R6-03`][r603-c3].
  - **A-08** (low, must; wave 1, core).
    A core must emit sound at its native rate, stated as an exact ratio of its master clock,
    with resampling outside the core.
    Check: a core's sample count over a run equals the ratio's prediction, whatever the host's output rate.
    Source: [`R6-03`][r603-rec], the owner's decision of 2026-12-14.
- **A-09** (high, must; wave 1, core).
  Rustalgia must run several emulated machines in one process, each independent of the others.
  Check: two instances in one process, running different games, report the checksums each gives alone.
  Source: [`R1-92`][r192-core]; [`R6-03`][r603-c2], no process-wide state.
  - **A-10** (low, must; wave 1, core).
    The contract, processor, component, and system crates must build without the standard library.
    Check: CI builds them for a target that has no standard library.
    Source: [`R6-03`][r603-rec], the owner's decision of 2026-12-14.
  - **A-11** (low, must; wave 1, core).
    A core must reach files, clocks, picture, sound, and input only through the contract's host services.
    Check: a dependency ban list fails CI when a core crate depends on a host crate.
    Source: [`R6-03`][r603-c2]; [`R2-10`][r210-imp].
  - **A-12** (low, must; wave 1, core).
    Crates must depend on one another only in the directions of the module map.
    Check: a CI job compares each crate's dependencies with the map.
    Source: [`R6-03`][r603-c1]; [`R6-03`][r603-rec], the owner's decision of 2026-12-14.
  - **A-13** (low, must; wave 3, core).
    A core that contains another system must run it as a value it owns, through the same contract.
    Check: the SNES with the Super Game Boy passes the Game Boy suites at the Game Boy core's own counts.
    Source: [`R6-03`][r603-c2]; [`R6-03`][r603-rec], the owner's decision of 2026-12-14.
- **A-14** (high, must; wave 1, core).
  Rustalgia must keep durable states in a keyed format with its own version and a conversion from every older version.
  Check: CI fixtures of every version convert and load (F-04).
  Source: [`R6-03`][r603-c4]; [`R2-08`][r208-rec].
  It serves F-04; it is listed here because it is a rule of the format, not a feature.
  - **A-15** (low, must; wave 1, core).
    Each state must record the game, the console model, the core version, the emulation settings,
    and the firmware path that ran.
    Check: loading a state under a different value of any field is refused with a message naming the field.
    Source: [`R6-03`][r603-c4]; [`R2-12`][r212-imp], the firmware path.
  - **A-16** (low, must; wave 1, core).
    Battery saves must carry a version of their own, apart from states.
    Check: a battery save loads after a state-format version change.
    Source: [`R6-03`][r603-c4].
  - **A-17** (low, must; wave 1, core).
    A core must capture and restore an exact snapshot in memory at any frame boundary, apart from the durable format.
    Check: the rollback-every-frame test of A-06.
    Source: [`R1-92`][r192-core]; [`R6-03`][r603-c4].
  - **A-18** (low, must; wave 1, core).
    A core must expose its memory by region, with reads that have no side effect.
    Check: reading every region twice between frames leaves the next frame's checksum unchanged.
    Source: [`R1-92`][r192-core]; [`R2-10`][r210-imp]; it serves F-05, F-15, F-18, and F-19.
  - **A-19** (low, must; wave 1, core).
    A core must run a frame marked kept, speculative, or replayed, and must run a frame with no output.
    Check: a speculative frame with output off, then a restore, leaves the next kept frame unchanged.
    Source: [`R1-92`][r192-core]; [`R2-08`][r208-rec], rule 8; it serves F-13 and F-16.
- **A-20** (high, must; wave 1, release).
  Rustalgia's iPhone store builds must contain no recompiler.
  Check: the store build's feature list and binary contain no recompiler or executable-memory crate.
  Source: [`R6-03`][r603-c5]; [`R3-01`][r301-rec].
  - **A-21** (low, must; wave 1, core).
    Every emulated processor must have an interpreter, which is the reference for any other engine.
    Check: a differential test runs each other engine against the interpreter on the same vectors.
    Source: [`R6-03`][r603-c5].
  - **A-22** (low, must; wave 1, core).
    Each core must declare whether it needs, can use, or does not need a recompiler.
    Check: a build without recompilers leaves out every core declaring "needs".
    Source: [`R6-03`][r603-c5].
- **A-23** (high, must; wave 1, phone).
  Rustalgia must give the same emulation, states, and settings on every host.
  Check: a state saved on each host loads on every other, and both phone shells render the same settings list.
  Source: [`R6-03`][r603-c6], provisional; [`R3-09`][r309-imp].
  - **A-24** (low, must; wave 1, phone).
    Emulation, states, settings, pacing decisions, input mapping, rendering,
    and mixing must live in the shared Rust library, with the phone shells owning only the life cycle, frame timing,
    surfaces, storage grants, haptics, and native input.
    Check: a review of each shell against the service table of R3-09.
    Source: [`R6-03`][r603-c6], provisional until the SwiftUI shell runs on an iPhone.
- **A-25** (high, must; wave 1, core).
  Rustalgia's own code must contain no unsafe code outside named exception crates.
  Check: the workspace forbids the unsafe-code lint, and each exception crate is listed.
  Source: [`R6-03`][r603-c9]; [`R4-13`][r413-imp].
  - **A-26** (low, must; wave 1, core).
    Every crate with raw pointers must run under Miri, with sanitisers where Miri cannot reach.
    Check: the Miri and sanitiser jobs are required checks for those crates.
    Source: [`R6-03`][r603-c9], the owner's point.
- **A-27** (high, must; wave 1, core).
  Every dependency must come from crates.io, or from a git source pinned to a commit, as a committed lock file records.
  Check: cargo-deny's source check on every pull request.
  Source: [`R6-03`][r603-c9]; [`R4-13`][r413-imp].
  - **A-28** (low, must; wave 1, core). cargo-deny must run on every pull request from the first `Cargo.toml`.
    Check: the cargo-deny job is a required check.
    Source: [`R6-03`][r603-c9], the owner's point.
  - **A-29** (low, must; wave 1, core).
    The workspace must pin an exact stable toolchain and declare one minimum Rust version.
    Check: a job builds at the declared minimum.
    Source: [`R6-03`][r603-c9]; [`R4-13`][r413-imp].
  - **A-30** (low, must; wave 1, core).
    The test gate must be a required check that needs no firmware.
    Check: the gate's image holds no firmware file, and the gate blocks a merge when it fails.
    Source: [`R6-03`][r603-c9]; [`R2-15`][r215-imp].
- **A-31** (high, must; wave 1, playable).
  A shipped build must stop at a panic, never continuing with a core whose state cannot be trusted.
  Check: a forced panic in a shipped build ends the process; test, fuzzing, and libretro builds unwind.
  Source: [`R6-03`][r603-c9], the owner's decision.
  - **A-32** (low, must; wave 1, playable).
    Before it stops, a shipped build must flush the battery save and keep the last frame-boundary snapshot,
    both marked as from a failed session.
    Check: after a forced panic, the next launch offers the marked snapshot, and no state from after the panic exists.
    Source: [`R6-03`][r603-c9], the owner's decision; a failed allocation is not caught,
    so the last periodic snapshot is the only recovery then.

#### Interface and accessibility

From [`R3-11`][r311-rec]'s first-release baseline and the targets [`R3-11`][r311-imp] and [`R4-07`][r407-imp] hand on,
with each check taken from [R3-11's tests][r311-test] or [R4-07's checks][r407-rec].

- **I-01** (high, must; wave 1, playable).
  Every interface surface of Rustalgia must give a screen reader a non-empty accessibility tree on every host.
  Check: each platform's audit tool, and an inspection of the drawn layer's tree in CI.
  Source: [`R3-11`][r311-rec]; [`R4-07`][r407-imp].
  - **I-02** (low, must; wave 1, phone).
    The touch overlay must be marked for direct interaction under VoiceOver and its Android equivalent.
    Check: the controls respond to touch with VoiceOver and TalkBack on.
    Source: [`R3-11`][r311-rec], with the Android route still to be found.
- **I-03** (high, must; wave 1, playable).
  Rustalgia's interface text must scale to 200 percent from the system's setting with no clipped string.
  Check: each platform's audit at 200 percent reports no clipped text;
  how CI finds clipped text in the drawn layer is [R3-11's open question][r311-open].
  Source: [`R3-11`][r311-rec]; [`R3-11`][r311-imp].
- **I-04** (high, must; wave 1, playable).
  Rustalgia's interface text must have a contrast ratio of at least 4.5:1.
  Check: each platform's contrast audit.
  Source: [`R3-11`][r311-rec].
- **I-05** (high, must; wave 1, phone).
  Every touch target must be at least 44 pt on iOS and 48 dp on Android.
  Check: each platform's hit-region audit.
  Source: [`R3-11`][r311-rec].
- **I-06** (high, must; wave 1, playable).
  Rustalgia must honour the system's reduced-motion setting.
  Check: with the setting on, no interface animation runs.
  Source: [`R3-11`][r311-rec].
- **I-07** (high, must; wave 1, playable).
  Every control must be reachable by D-pad from an initial focus, with a visible focus indicator.
  Check: a walk of the focus graph from the initial focus reaches every control.
  Source: [`R4-07`][r407-imp]; [`R4-07`][r407-overlay].
- **I-08** (low, must; wave 1, playable).
  The overlay must cost at most 2 ms of a frame.
  Aim: 1 ms. Check: the frame-time record with the overlay shown and hidden.
  Source: [`R4-07`][r407-imp], one to two milliseconds; the split into a floor and an aim is this note's,
  and so is the machine, R6-02's reference board, since R4-07 names none (inference).
- **I-09** (high, must; wave 1, playable).
  Rustalgia must make every interface string translatable, with English as the fallback for each untranslated string.
  Check: a lengthened pseudolocale shows no clipped and no missing string, with the drawn layer's method open,
  as for I-03.
  Source: [`R3-11`][r311-rec]; [`R4-07`][r407-imp].
- **I-10** (high, must; wave 1, phone).
  Rustalgia's native phone shells must lay their interface out right to left for right-to-left languages.
  Check: a right-to-left pseudolocale in CI shows each phone shell's layout mirrored, with no clipped string.
  Source: [`R3-11`][r311-rec]; the owner's split of 2026-12-15, on [`R6-05`][r605]'s finding.
- **I-11** (high, must; wave 1, first right-to-left translation).
  Rustalgia's drawn layer, the desktop shell and the in-game overlay,
  must lay its interface out right to left from the first right-to-left translation it ships.
  Check: the same pseudolocale shows the drawn layer mirrored, with no clipped string, before that translation ships.
  Source: [`R3-11`][r311-rec]; [`R4-07`][r407-rec], whose trigger for moving the overlay to Parley this follows.
- **I-12** (high, should; wave 1, playable).
  Rustalgia should offer turbo on any emulated button.
  Check: with turbo on, a held host button gives presses at the set rate in emulated frames.
  Source: [`R3-11`][r311-rec]; [`R2-13`][r213-imp].
- **I-13** (high, should; wave 1, playable).
  Rustalgia should let a press toggle a hold of an emulated button.
  Check: one press holds the button in a test program until the next press.
  Source: [`R3-11`][r311-rec].
- **I-14** (high, should; wave 1, playable).
  Rustalgia should run games below full speed.
  Check: at half speed, the emulated results equal a run at full speed.
  Source: [`R3-11`][r311-rec], speed from slow motion up.
- **I-15** (high, should; wave 1, playable).
  Rustalgia should let a chord of buttons act as one input after a set hold delay.
  Check: a chord held past the delay gives the mapped input once; released earlier, it gives none.
  Source: [`R3-11`][r311-rec].
- **I-16** (high, could; no wave yet).
  Rustalgia could filter its output for colour vision.
  Check: the filter changes only the output picture.
  Source: [`R3-11`][r311-rec], later, on request.

Turbo, toggles, slow motion, and chords are game features that neither of the owner's priority rules names;
they are `should` because R3-11 puts them in its first-release baseline but none blocks play (inference).

#### Privacy and legal limits

The prohibitions are `must` requirements stated as "must not", as the owner decided on 2026-12-15.

- **P-01** (high, must; wave 1, playable).
  Rustalgia must make no network request in a default session.
  Check: a CI session under a network capture records no request.
  Source: [`R3-11`][r311-imp]; [`R3-11`][r311-rec].
  - **P-02** (low, must; wave 1, playable).
    Every network request Rustalgia makes must use HTTPS.
    Check: the endpoint inventory, checked in CI, lists only HTTPS addresses.
    Source: [`R3-11`][r311-rec]; [`R3-11`][r311-imp].
  - **P-03** (low, must; wave 1, playable).
    Rustalgia must not collect data about its users.
    Check: the endpoint inventory lists no project server, and the store labels say "Data Not Collected".
    Source: [`R3-11`][r311-rec]; [`R3-11`][r311-imp].
  - **P-04** (low, should; wave 1, playable).
    Rustalgia should write crash data to a local file that the user may choose to send.
    Check: a forced panic leaves a crash file, and no request is made.
    Source: [`R3-11`][r311-rec].
- **P-05** (high, must; wave 1, core).
  Rustalgia must not contain decryption code for any game or firmware.
  Check: a release audit of the dependency tree and the code for cipher routines.
  Source: [`R6-03`][r603-c7]; [`R0-02`][r002-rec].
  - **P-06** (low, must; wave 1, core).
    Rustalgia must not contain any key.
    Check: the secret scan and a key-pattern scan of the tree and each release.
    Source: [`R6-03`][r603-c7].
  - **P-07** (low, must; wave 3, core).
    Rustalgia must accept only decrypted images for a system whose games are encrypted.
    Check: an encrypted image is refused with a message saying why.
    Source: [`R6-03`][r603-c7]; the DS's secure area brings the case in wave 3, as R6-01 reads it.
  - **P-08** (low, must; wave 1, release).
    Rustalgia's documents and interface must not link to dumping or decryption tools, or give dumping guides.
    Check: a review of each release's documents and strings.
    Source: [`R6-03`][r603-c7]; [`R2-12`][r212-rec].
- **P-09** (high, must; wave 1, release).
  Rustalgia must not ship a maker's firmware image, an image of unstated origin, or another project's replacement.
  Check: every bundled file in a release is listed with its origin, and none is firmware.
  Source: [`R6-03`][r603-c8]; [`R2-12`][r212-rec].
  - **P-10** (low, must; wave 1, playable).
    Rustalgia must not draw a maker's logo.
    Check: a review of every boot path's output against the maker logos the system documents.
    Source: [`R6-03`][r603-c8]; [`R2-12`][r212-rec].
  - **P-11** (low, must; wave 2, core).
    Rustalgia must not contain a firmware replacement or high-level service written
    before the replacement process is an ADR, or one without a named hardware test.
    Check: each service has a test in the manifest that runs without firmware.
    Source: [`R6-03`][r603-c8]; [`R2-12`][r212-imp]; the Game Boy Advance brings the first in wave 2.
  - **P-12** (low, must; wave 2, playable).
    Rustalgia must refuse to start a system whose required firmware is missing, with a message naming the file.
    Check: starting an export Master System with no BIOS gives the message and runs nothing.
    Source: [`R2-12`][r212-imp]; [`R2-12`][r212-rec] and [`R6-01`][r601-rec] put the export Master System, in wave 2,
    under a required dump, though R2-12's own findings table calls its BIOS optional;
    this note follows the two Recommendations.
  - **P-13** (low, should; wave 6, core).
    Rustalgia should boot Dreamcast games through its own high-level BIOS, with no file from the user.
    Check: the Dreamcast's suites run with no firmware present.
    Source: [`R6-03`][r603-c8], the owner's target.
    `should`, because it is a target the owner chose, not a rule (inference).
- **P-14** (high, must; wave 1, release).
  Rustalgia must not connect to a maker's online service.
  Check: the endpoint inventory names no maker service.
  Source: [`R1-92`][r192-imp], Not planned; R6-03's candidate 7 keeps the services out "at first".
  - **P-15** (low, must; wave 1, release).
    Rustalgia must not sync games or firmware between devices.
    Check: the sync code's file kinds exclude game images and firmware.
    Source: [`R1-92`][r192-imp], Not planned.
  - **P-16** (low, must; wave 1, release).
    Rustalgia must not patch a game's region check automatically.
    Check: no setting or code path patches a region check, by review.
    Source: [`R1-92`][r192-imp], Not planned; [`R6-03`][r603-c8].
  - **P-17** (low, must; wave 1, release).
    Rustalgia must not bundle a cheat database.
    Check: a release's bundled files hold no cheat list.
    Source: [`R1-92`][r192-imp], Not planned.

### Recommendation

Option 3, by area with high above low, because every rule then traces to a need,
and the area lists map onto the `REQ-NNNN` files and R6-03's candidates.
The owner reviewed the shape on 2026-12-15, one decision at a time, and decided:

- **Grouping:** by area, high above low, with wave and milestone on each seed (option 3).
- **Priority:** quality floors and R6-03's rules are `must`;
  R1-92's First features are `must` where all or nearly all popular emulators have them, and `should` otherwise;
  R6-02's goals sit inside their floor's seed as its aim, not as seeds of their own.
- **Later features:** R1-92's Later features are `could` seeds, each with a check and the wave that first needs it,
  or no wave yet.
- **Not planned:** R1-92's Not planned list and R6-03's prohibitions are `must` seeds stated as "must not",
  each with a check.
- **Waves:** every seed has a wave; host and product seeds are wave 1, and a milestone names what first checks each.

On [`R6-05`][r605]'s findings, the owner also decided on 2026-12-15:

- **Right-to-left layout:** split by surface: the phone shells from the first phone build (I-10),
  and the drawn layer from the first right-to-left translation, R4-07's trigger (I-11).
- **Play Protect:** a seed of its own, checked before each Android release (Q-19).
- **Television memory:** Q-12 and Q-13 are measured first on Android's television emulator at 1 GB,
  then on a real device before a television build ships.

The calls this note made within those rules, for the owner to confirm in the pull request:

- Cheats (F-05, 11 of 12) are read as "nearly all", so `must`; per-game settings (F-06, 9 of 12) are `should`.
- Controller mapping (F-10) and touch on phones (F-11) are `must`, as the means of play,
  and a start with no firmware (F-12) is `must` because the project obtains no firmware.
- Determinism across hosts (A-01) is checked on one host until R5-06's replay runs.
- P-12 follows R2-12's and R6-01's Recommendations over R2-12's findings table on the export Master System.
- Turbo, toggles, slow motion, and chords (I-12 to I-15) are `should`, and the Dreamcast BIOS (P-13) is `should`.
- The interface and accessibility targets are `must`, as targets R6-02 hands on beside its floors.
- The overlay's cost (I-08) is placed on the reference board, which R4-07 does not name.
- Q-19 is `must`, as a route R3-06 ships first.
- R4-07's upgrade target is left out, because it presumes a toolkit that design chooses.

The count by area and priority:

| Area | must | should | could | All | Wave 1 |
|---|---|---|---|---|---|
| Features | 6 | 6 | 10 | 22 | 12 |
| Quality | 19 | 0 | 0 | 19 | 14 |
| Architecture rules | 32 | 0 | 0 | 32 | 31 |
| Interface and accessibility | 11 | 4 | 1 | 16 | 15 |
| Privacy and legal limits | 15 | 2 | 0 | 17 | 13 |
| All | 83 | 12 | 11 | 106 | 85 |

## Implications for Rustalgia

- **The `REQ-NNNN` files** follow once the owner accepts this list: one file per seed, numbered in this note's order,
  with the check as the first acceptance criterion and the wave and milestone in Dependencies or Notes,
  since the template has no field for them ([requirement template][req-tpl]).
- **The ADRs** take the architecture rules as their consequences: A-01 to A-07 the time base and determinism,
  A-08 to A-13 the module map and core boundary, A-14 to A-19 the state format, A-20 to A-22 the engine's seam,
  A-23 and A-24 host layering, A-25 to A-32 the engineering rules, and P-05 to P-17 protected content
  and firmware ([`R6-03`][r603-rec]).
- **Wave 1 carries most seeds**, so the pilot tests the rules and limits as much as the Game Boy;
  R6-01's order is confirmed or changed once the module map shows what a second system adds ([`R6-01`][r601-rec]).
- **Unchecked seeds:** the wall-clock, television, and phone floors
  (Q-04 to Q-08, Q-12, Q-13, Q-15 to Q-17),
  touch (F-11), determinism across hosts (A-01), the iPhone store build (A-20), host layering
  (A-23, A-24),
  and the phone and overlay seeds of the interface
  (I-02, I-05, I-08)
  need a machine the project lacks, as do the phone halves of I-01, I-03, I-04, I-06, and P-03;
  [`R6-05`][r605] lists them with the work that checks each.

## Open questions

- How long should rewind reach back, and how long may a snapshot take on each system?
  A measurement of the first core's snapshot answers the second, and with it the first;
  the pilot's playable build is the first chance.
- Does the overlay meet its cost on a phone?
  The deferred device runs of [`R5-09`][ph5] answer it; [`R6-05`][r605] carries it.

## Sources

Every source is a note, ADR, template, or contract of this repository, read on 2026-12-15 at commit `408565e` of `main`.

- Roadmap: [Research roadmap][roadmap], phases 5 and 6, and "Out of scope".
- Templates and contracts: [Requirement template][req-tpl], [requirement contract][req-contract].
- Policy: [Legal baseline][r002] (`R0-02`).
- Synthesis: [Feature baseline][r192] (`R1-92`), [System scope][r601] (`R6-01`), [Quality targets][r602] (`R6-02`),
  [Early decisions][r603] (`R6-03`).
- Techniques: [Sync and latency][r207] (`R2-07`), [Save states][r208] (`R2-08`), [Core and frontend][r210] (`R2-10`),
  [Firmware][r212] (`R2-12`), [Input and peripherals][r213] (`R2-13`), [Verifying accuracy][r215] (`R2-15`).
- Hosts: [iOS execution][r301] (`R3-01`), [Android distribution][r306] (`R3-06`), [Cross-platform layers][r309]
  (`R3-09`), [Accessibility, localisation, and privacy][r311] (`R3-11`).
- Rust stack: [User interface toolkits][r407] (`R4-07`), [Supply chain, MSRV, and unsafe code][r413] (`R4-13`).
- Spikes: [Headless test ROM runner][s505] (`R5-05`).

[roadmap]: ../../../roadmap/research.md
[roadmap-out]: ../../../roadmap/research.md#out-of-scope
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r605]: R6-05-exit-review.md
[r306]: ../hosts/R3-06-android-distribution.md
[r306-rec]: ../hosts/R3-06-android-distribution.md#recommendation
[r306-open]: ../hosts/R3-06-android-distribution.md#open-questions
[req-tpl]: ../../../requirements/_template.md
[req-contract]: ../../../../.config/mdschema/requirement.yml
[r002]: ../policy/R0-02-legal-baseline.md
[r002-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[r192]: R1-92-feature-baseline.md
[r192-base]: R1-92-feature-baseline.md#the-baseline-what-nearly-every-popular-emulator-has
[r192-core]: R1-92-feature-baseline.md#features-that-constrain-core-design
[r192-imp]: R1-92-feature-baseline.md#implications-for-rustalgia
[r601]: R6-01-system-scope.md
[r601-rec]: R6-01-system-scope.md#recommendation
[r601-oracle]: R6-01-system-scope.md#test-oracles
[r602]: R6-02-quality-targets.md
[r602-rec]: R6-02-quality-targets.md#recommendation
[r602-mem]: R6-02-quality-targets.md#what-each-wave-asks-of-memory
[r602-open]: R6-02-quality-targets.md#open-questions
[r602-imp]: R6-02-quality-targets.md#implications-for-rustalgia
[r603]: R6-03-early-decisions.md
[r603-rec]: R6-03-early-decisions.md#recommendation
[r603-imp]: R6-03-early-decisions.md#implications-for-rustalgia
[r603-c1]: R6-03-early-decisions.md#candidate-1-the-module-map
[r603-c2]: R6-03-early-decisions.md#candidate-2-the-core-boundary
[r603-c3]: R6-03-early-decisions.md#candidate-3-the-time-base
[r603-c4]: R6-03-early-decisions.md#candidate-4-the-state-format
[r603-c5]: R6-03-early-decisions.md#candidate-5-the-execution-engines-seam
[r603-c6]: R6-03-early-decisions.md#candidate-6-host-layering
[r603-c7]: R6-03-early-decisions.md#candidate-7-protected-content
[r603-c8]: R6-03-early-decisions.md#candidate-8-firmware
[r603-c9]: R6-03-early-decisions.md#candidate-9-engineering-rules
[r207]: ../techniques/R2-07-sync-and-latency.md
[r207-imp]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r208]: ../techniques/R2-08-save-states.md
[r208-rec]: ../techniques/R2-08-save-states.md#recommendation
[r208-test]: ../techniques/R2-08-save-states.md#how-determinism-is-tested
[r210]: ../techniques/R2-10-core-and-frontend.md
[r210-imp]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r212]: ../techniques/R2-12-firmware.md
[r212-rec]: ../techniques/R2-12-firmware.md#recommendation
[r212-imp]: ../techniques/R2-12-firmware.md#implications-for-rustalgia
[r213]: ../techniques/R2-13-input-and-peripherals.md
[r213-imp]: ../techniques/R2-13-input-and-peripherals.md#implications-for-rustalgia
[r215]: ../techniques/R2-15-verifying-accuracy.md
[r215-imp]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[r301]: ../hosts/R3-01-ios-execution.md
[r301-rec]: ../hosts/R3-01-ios-execution.md#recommendation
[r309]: ../hosts/R3-09-cross-platform-layers.md
[r309-imp]: ../hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r311]: ../hosts/R3-11-accessibility-localisation-privacy.md
[r311-rec]: ../hosts/R3-11-accessibility-localisation-privacy.md#recommendation
[r311-imp]: ../hosts/R3-11-accessibility-localisation-privacy.md#implications-for-rustalgia
[r311-open]: ../hosts/R3-11-accessibility-localisation-privacy.md#open-questions
[r311-test]: ../hosts/R3-11-accessibility-localisation-privacy.md#testing-accessibility-and-translations
[r407]: ../rust-stack/R4-07-ui-toolkits.md
[r407-rec]: ../rust-stack/R4-07-ui-toolkits.md#recommendation
[r407-imp]: ../rust-stack/R4-07-ui-toolkits.md#implications-for-rustalgia
[r407-overlay]: ../rust-stack/R4-07-ui-toolkits.md#the-overlay-and-fullscreen-mode
[r413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
[r413-imp]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md#implications-for-rustalgia
[s505]: ../../spikes/R5-05-headless-test-rom-runner.md
