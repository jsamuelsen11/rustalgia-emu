---
id: REQ-0042
title: Run the 8- and 16-bit consoles in a quarter of a frame
category: platforms
subcategory: speed-floors
seeds: [Q-04]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run the 8- and 16-bit consoles in a quarter of a frame

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must emulate the Game Boy, the Game Boy Color, the NES, the SG-1000, the Master System, the Game Gear,
the SNES, the Genesis, and the Sega CD in at most 4.2 ms of [core time][g-core] a frame on average,
for the slowest program of each console's [benchmark set][g-bench],
sustained over 15 minutes on the [reference board][g-board].

## Rationale

- A phone weaker than the reference board must still have time left in each frame for drawing, sound,
  and features that run the console more than once a frame.
- The research proposes the budget: a quarter of a 60 Hz frame for 8- and 16-bit consoles, measured on an Arm board,
  over 15 minutes (inference, in [`R4-09`][r409-rec]), and the owner adopted it on 2026-12-14 ([`R6-02`][r602-rec]).
- It is a real limit: one studied emulator meets it on its geometric mean, at 3.275 ms,
  and misses it for its slowest game, at 5.20 ms ([`R6-02`][r602-speed]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-speed]; [`R4-09`][r409-rec]; [`R6-01`][r601-rec].

## Acceptance criteria

- Given the reference board and the slowest program of the benchmark set of each of these consoles,
  when the benchmark runs for 15 minutes, then the mean core time of a frame is at most 4.2 ms.
- Given the same run, when the mean of its last minute is read, then it is also at most 4.2 ms.
- Given a run that gives a mean of 4.3 ms for any of these consoles, when the release is checked, then the check fails.

## Notes

- Proposed as `provisional`: the project does not have the reference board yet ([`R6-02`][r602-rec]).
  The first run of the benchmark on the board confirms it.
- The research names the class, not the consoles; the first eight are its 8- and 16-bit consoles
  (inference, in [`R6-02`][r602-rec], with the list in [`R6-01`][r601-rec]).
  It does not place the Sega CD.
  This file puts it here because the seed says "each 8- and 16-bit system" and the Sega CD is one;
  the choice is listed for the owner in the pull request that adds this file.
- The aim is 2.1 ms, half the floor, to leave room for running ahead (inference, in [`R6-02`][r602-rec]).
- The seed said "slowest corpus game".
  The project holds no games, so a benchmark set is made of programs it may keep.
- What is in a benchmark set is for RQ2-15, and how a measurement is run and when it counts for RQ2-08.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-board]: ../../../glossary/terms.md#reference-board
[g-core]: ../../../glossary/terms.md#core-time
[r409-rec]: ../../../research/topics/rust-stack/R4-09-performance.md#recommendation
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-speed]: ../../../research/topics/synthesis/R6-02-quality-targets.md#speed
