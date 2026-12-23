---
id: REQ-0046
title: Run every console at full speed on a computer
category: platforms
subcategory: speed-floors
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run every console at full speed on a computer

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must run every console it emulates at [full speed][g-full], sustained over 15 minutes,
on the [reference computer][g-comp].

## Rationale

- The seeds set speed floors on an Arm board and on phones, and none on a computer for most consoles,
  so nothing stopped an old console from running slowly on Windows or Linux.
- The reference computer is the laptop the research's local measurements ran on
  ([`R5-07`][s507-method]; [`R6-02`][r602-scope]), so the check needs nothing bought.
  Its processor is of 2019 (from memory), so it stands for an older computer a player may own.
- Source: the owner's decision of 2026-12-23; [`R5-07`][s507-method]; [`R6-02`][r602-scope]; [`R6-02`][r602-rec].

## Acceptance criteria

- Given the reference computer, running Linux or Windows 11,
  when the slowest program of each console's [benchmark set][g-bench] plays for 15 minutes,
  then the record of frame times shows full speed throughout.
- Given the same run, when its last minute is read, then it shows full speed too.
- Given the reference computer and the Dreamcast, the 3DS, and the PSP, when the same programs run,
  then the mean [core time][g-core] of a frame is at most 8.3 ms.
- Given a record with one frame late for any console, when the release is checked, then the check fails.

## Notes

- Proposed as `provisional`: the owner has the machine, but the figure is a first one,
  with nothing measured for any console beyond a Game Boy core without picture or sound
  (calculated, in [`R6-02`][r602-rec]).
  The first 15-minute record of each console on the reference computer confirms it for that console.
- The third criterion is the half-frame budget the research gives those three consoles "on a desktop"
  (inference, in [`R6-02`][r602-rec]); reading "a desktop" as the reference computer is this file's.
- How another machine is judged to be of equal speed is for RQ2-08.
- The floor binds Rustalgia's own program for a computer.
  A web build and a libretro frontend on the same machine are not bound by it.
- No floor is written for a computer weaker than the reference, an Arm computer, a Mac, a tablet, a handheld,
  a television, or a web build; no note gives one, and the pull request that adds this file lists the gap.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-comp]: ../../../glossary/terms.md#reference-computer
[g-core]: ../../../glossary/terms.md#core-time
[g-full]: ../../../glossary/terms.md#full-speed
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-scope]: ../../../research/topics/synthesis/R6-02-quality-targets.md#scope
[s507-method]: ../../../research/spikes/R5-07-toy-recompiler.md#method
