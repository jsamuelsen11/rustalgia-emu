---
id: REQ-0045
title: Run the GameCube and PS2 with a fifth of a frame spare
category: platforms
subcategory: speed-floors
seeds: [Q-07]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run the GameCube and PS2 with a fifth of a frame spare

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

Rustalgia must run the GameCube and the PS2 at [full speed][g-full] with a fifth of each frame's time spare,
sustained over 15 minutes, on a [flagship phone][g-flag] that offers them and on the [reference computer][g-comp].

## Rationale

- These two need code made at run time to reach speed at all ([`R6-02`][r602-speed]),
  so their floor is set on the machines that allow it.
- A fifth of the frame spare is the research's margin for them
  (inference, in [`R4-09`][r409-rec]),
  and the owner adopted it on 2026-12-14, with one floor for the phone and the computer ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-speed]; [`R4-09`][r409-rec];
  the owner's decision of 2026-12-23 on what a flagship phone and the reference computer are.

## Acceptance criteria

- Given each flagship phone that offers these consoles,
  when the slowest program of each console's [benchmark set][g-bench] plays for 15 minutes,
  then every frame is ready within four fifths of the console's frame time.
- Given the reference computer, when the same programs play for 15 minutes,
  then every frame is ready within four fifths of the console's frame time.
- Given a record in which one frame took longer than four fifths of the frame time, when the release is checked,
  then the check fails.

## Dependencies

- Needs [`REQ-0039`][req39]: where a console may be left out of a host.

## Notes

- Proposed as `provisional`: the project has no test phones yet ([`R6-02`][r602-rec]).
  The first 15-minute record on a flagship Android phone and on the reference computer confirms it.
- In practice the phone is an Android one:
  the research found no way for an emulator in Apple's store to make code at run time
  (inference, in [`R3-01`][r301-mem]).
- The aim is the same on a [mid phone][g-mid] ([`R6-02`][r602-rec]).
- The seed named the two consoles by their place in the plan, and said "a desktop";
  the owner chose the reference computer on 2026-12-23.
- What is in a benchmark set is for RQ2-15, and how a measurement is run and when it counts for RQ2-08.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-comp]: ../../../glossary/terms.md#reference-computer
[g-flag]: ../../../glossary/terms.md#flagship-phone
[g-full]: ../../../glossary/terms.md#full-speed
[g-mid]: ../../../glossary/terms.md#mid-phone
[r301-mem]: ../../../research/topics/hosts/R3-01-ios-execution.md#who-may-hold-executable-memory-on-apple-systems
[r409-rec]: ../../../research/topics/rust-stack/R4-09-performance.md#recommendation
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-speed]: ../../../research/topics/synthesis/R6-02-quality-targets.md#speed
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
