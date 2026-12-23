---
id: REQ-0051
title: Keep play within a share of the battery
category: platforms
subcategory: memory-size-and-idle-floors
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Keep play within a share of the battery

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

Rustalgia must use at most 4 % of a full battery in 15 minutes of play of a console of [`REQ-0042`][req42] on a
[mid phone][g-mid], and at most 8 % in 15 minutes of play of any other console a [flagship phone][g-flag] offers, on
that phone.

## Rationale

- A handheld game is played for hours; 4 % in 15 minutes is about six hours of play, and 8 % about three (calculated).
- No figure for the energy of any emulator exists in the research
  (searched, in [`R6-02`][r602-heat]),
  and on 2026-12-14 the owner left a figure to wait for a phone measurement ([`R6-02`][r602-rec]).
  On 2026-12-23 the owner chose these first figures, so that the need is written down before that measurement.
- 15 minutes or more is the session Google advises for a test,
  since phones slow themselves under long load ([`R6-02`][r602-heat]).
- Source: the owner's decision of 2026-12-23; no research note gives the figures; [`R6-02`][r602-heat];
  [`R6-02`][r602-rec].

## Acceptance criteria

- Given a mid phone at full charge, off its charger, with the screen at half brightness,
  when a program of the [benchmark set][g-bench] of each console of [`REQ-0042`][req42] plays for 15 minutes,
  then Android's estimate of the energy Rustalgia and the screen used is at most 4 % of the battery's rated capacity.
- Given a flagship Android phone in the same state, when a program of each other console it offers plays for 15 minutes,
  then the estimate is at most 8 %.
- Given a flagship iPhone in the same state, when a program of each such console it offers plays for 15 minutes,
  then the power reading of Apple's developer tools gives at most 8 %.
- Given a session whose estimate is 4.1 % on the mid phone or 8.1 % on a flagship phone, when the release is checked,
  then the check fails.

## Dependencies

- Needs [`REQ-0042`][req42]: the consoles the lower figure covers.

## Notes

- Proposed as `provisional`: both figures are first figures with no measurement behind them,
  as are the half brightness and the counting of the screen, and the project has no test phones yet.
  The phone runs, with the first phone build, replace them with measured ones.
- The method is the research's: Android's own estimate over a timed run, which is a model and not a meter
  (from memory, in R5-07, as [`R6-02`][r602-heat] records); it has not been run.
- The research says the PSP and the 3DS need code made at run time "for battery only" ([`R6-02`][r602-heat]).
  On a phone that forbids it they may pass 8 %.
  If the phone runs show that, the owner chooses between a higher figure there
  and an exception under [`REQ-0039`][req39].
- No seed states this; the roadmap gives it to this item.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[g-flag]: ../../../glossary/terms.md#flagship-phone
[g-mid]: ../../../glossary/terms.md#mid-phone
[r602-heat]: ../../../research/topics/synthesis/R6-02-quality-targets.md#battery-and-heat
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req42]: ../speed-floors/REQ-0042-run-the-8-and-16-bit-consoles-in-a-quarter-of-a-frame.md
