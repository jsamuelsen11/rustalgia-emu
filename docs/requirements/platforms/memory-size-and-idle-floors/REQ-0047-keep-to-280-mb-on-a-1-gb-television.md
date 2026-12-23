---
id: REQ-0047
title: Keep to 280 MB on a 1 GB television
category: platforms
subcategory: memory-size-and-idle-floors
seeds: [Q-12]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Keep to 280 MB on a 1 GB television

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Dependencies](#dependencies)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must use at most 280 MB of memory in all on an Android television with 1 GB of memory,
with the core's share of it within 160 MB.
The core's share is the memory of the emulated console with its snapshots and its store for rewind,
without the program around it.

## Rationale

- Google's rules say a television program "must not exceed" 280 MB in all on a 1 GB device,
  and suggest under 160 MB of it as the program's own memory and swap ([`R6-02`][r602-mem]).
  Its quality rules for televisions make the limits a test.
- The research uses the 160 MB as a ceiling on the core's share:
  the program around the core is not measured by any note and comes on top (inference, in [`R6-02`][r602-waves]).
- The owner adopted the floor on 2026-12-14 ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-mem]; [`R6-02`][r602-waves].

## Acceptance criteria

- Given Android's television emulator set to 1 GB,
  when a program of the [benchmark set][g-bench] of each console offered there plays for 15 minutes,
  then Android TV's memory tools report at most 280 MB in all.
- Given the same sessions, when Rustalgia's own count of the core's share is read, then it is at most 160 MB.
- Given a real television or box with 1 GB, when the same sessions run, then the same two limits hold.
- Given a session with rewind on, a state saved, and the largest program of the console's benchmark set,
  when memory is read, then the limits still hold.
- Given a session that reports 281 MB, when the release is checked, then the check fails.

## Dependencies

- Needs [`REQ-0031`][req31]: the television host this floor binds.

## Notes

- Proposed as `provisional`: the check runs first on Android's television emulator at 1 GB,
  then on a real 1 GB device before a television release, as the owner decided on 2026-12-15 ([`R6-05`][r605-rec]).
  The run on the real device confirms it.
- The aim is 200 MB for the program's memory, swap, and graphics together ([`R6-02`][r602-rec]).
- The floor binds a television release that is made; whether one is made follows [`REQ-0031`][req31].
- Google's page is written for programs that play video, but states its limits for each device
  (research log, in [`R6-02`][r602-mem]).
- A television with more memory, an Apple television, a phone, and a computer have no memory floor;
  the research adopted none.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[r602-mem]: ../../../research/topics/synthesis/R6-02-quality-targets.md#memory
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-waves]: ../../../research/topics/synthesis/R6-02-quality-targets.md#what-each-wave-asks-of-memory
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req31]: ../supported-devices/REQ-0031-run-on-televisions.md
