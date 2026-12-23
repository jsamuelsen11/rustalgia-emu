---
id: REQ-0044
title: Run the 3DS, PSP, and Dreamcast at full speed on a phone
category: platforms
subcategory: speed-floors
seeds: [Q-06]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run the 3DS, PSP, and Dreamcast at full speed on a phone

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

Rustalgia must run the 3DS, the PSP, and the Dreamcast at [full speed][g-full], sustained over 15 minutes,
on a [flagship phone][g-flag] that offers them.

## Rationale

- These three sit at the edge of what a phone runs without making code at run time.
  One processor core of a recent iPhone has about 21 of its own cycles for each cycle of the Dreamcast,
  16 for one of the 3DS's two processors, and 12.8 for the PSP
  (calculated, in [`R3-01`][r301-budget]),
  and an efficient interpreter would reach full speed for them there (inference, in [`R3-01`][r301-budget]).
- So the research asks full speed of them on a phone
  (inference, in [`R6-02`][r602-rec]); the owner adopted it on 2026-12-14.
- Source: [`R6-02`][r602-rec]; [`R3-01`][r301-budget]; the owner's decision of 2026-12-23 on what a flagship phone is.

## Acceptance criteria

- Given each flagship phone that offers these consoles,
  when the slowest program of each console's [benchmark set][g-bench] plays for 15 minutes,
  then the record of frame times shows full speed throughout.
- Given a phone that slows itself from heat during the 15 minutes, when the record is read,
  then any late frame fails the check, whatever its cause.
- Given a record with one frame late, when the release is checked, then the check fails.

## Dependencies

- Needs [`REQ-0039`][req39]: where a console may be left out of a host.

## Notes

- Proposed as `provisional`: the project has no test phones yet ([`R6-02`][r602-rec]).
  The first 15-minute record on a flagship iPhone and a flagship Android phone confirms it.
- Which consoles a build for Apple's store carries is for RQ2-14.
  If the phone runs show one of these three cannot reach full speed on an iPhone without code made at run time,
  it is an exception there under [`REQ-0039`][req39], and this floor binds the phones that offer it.
- The research gives no separate aim for these three.
- The research also gives them the half-frame budget "on a desktop"; [`REQ-0046`][req46] holds that.
- What Rustalgia does as a phone heats is for RQ2-13.
- What is in a benchmark set is for RQ2-15, and how a measurement is run and when it counts for RQ2-08.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-flag]: ../../../glossary/terms.md#flagship-phone
[g-full]: ../../../glossary/terms.md#full-speed
[r301-budget]: ../../../research/topics/hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req46]: REQ-0046-run-every-console-at-full-speed-on-a-computer.md
