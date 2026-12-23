---
id: REQ-0043
title: Run the early 32- and 64-bit consoles in half a frame
category: platforms
subcategory: speed-floors
seeds: [Q-05]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run the early 32- and 64-bit consoles in half a frame

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must emulate the Game Boy Advance, the DS, the Nintendo 64, the PS1, the 32X,
and the Saturn in at most 8.3 ms of [core time][g-core] a frame on average,
for the slowest program of each console's [benchmark set][g-bench],
sustained over 15 minutes on the [reference board][g-board].

## Rationale

- These consoles cost more to emulate, so the research gives them half a 60 Hz frame where the older ones get a quarter
  (inference, in [`R4-09`][r409-rec]); the owner adopted the figure on 2026-12-14 ([`R6-02`][r602-rec]).
- Half a frame still leaves the other half for drawing, sound, and the host.
- Source: [`R6-02`][r602-rec]; [`R4-09`][r409-rec]; [`R6-01`][r601-rec].

## Acceptance criteria

- Given the reference board and the slowest program of the benchmark set of each of these consoles,
  when the benchmark runs for 15 minutes, then the mean core time of a frame is at most 8.3 ms.
- Given the same run, when the mean of its last minute is read, then it is also at most 8.3 ms.
- Given a run that gives a mean of 8.4 ms for any of these consoles, when the release is checked, then the check fails.

## Notes

- Proposed as `provisional`: the project does not have the reference board yet ([`R6-02`][r602-rec]).
  The first run of the benchmark on the board confirms it.
- The seed said "each 32- and 64-bit system".
  The research narrows the class to these six
  (inference, in [`R6-02`][r602-rec], with the list in [`R6-01`][r601-rec]):
  it gives the Dreamcast, the 3DS, and the PSP a floor on a phone, in [`REQ-0044`][req44],
  and the GameCube and the PS2 one of their own, in [`REQ-0045`][req45].
- The aim is 4.2 ms (inference, in [`R6-02`][r602-rec]).
- What is in a benchmark set is for RQ2-15, and how a measurement is run and when it counts for RQ2-08.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-board]: ../../../glossary/terms.md#reference-board
[g-core]: ../../../glossary/terms.md#core-time
[r409-rec]: ../../../research/topics/rust-stack/R4-09-performance.md#recommendation
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[req44]: REQ-0044-run-the-3ds-psp-and-dreamcast-at-full-speed-on-a-phone.md
[req45]: REQ-0045-run-the-gamecube-and-ps2-with-a-fifth-of-a-frame-spare.md
