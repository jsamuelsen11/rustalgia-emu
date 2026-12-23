---
id: REQ-0053
title: Offer every console that fits a 1 GB television
category: platforms
subcategory: television-build-consoles
level: low
priority: must
status: provisional
date: 2026-12-23
---

# Offer every console that fits a 1 GB television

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

On an Android television with 1 GB of memory, Rustalgia must offer every emulated console,
other than the 3DS and the PSP, whose measured memory is within both limits of [`REQ-0047`][req47],
unless another requirement or a named limit of the television leaves it out,
and must not offer a console whose measured memory is not.

## Rationale

- The memory floor says what Rustalgia may use, not what it must offer;
  without this rule a television could lose consoles that fit.
- By the research's estimate the core's share of every console but the 3DS and the PSP fits,
  the largest at about 102 MiB (calculated, on the note's own assumption, in [`R6-02`][r602-waves]).
  The estimate leaves out the program around the core, which no note measures, and the game's own file
  (inference, in the same place), so the rule rests on a measurement of each console.
- Source: [`R6-02`][r602-waves]; [`R6-02`][r602-rec]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given an Android television with 1 GB,
  when a program of a console's [benchmark set][g-bench] plays for 15 minutes
  and memory stays within both limits of [`REQ-0047`][req47], then that console is offered there,
  or the list [`REQ-0041`][req41] publishes names another reason it is not.
- Given a console whose program passes either limit in that measurement, when the consoles there are listed,
  then it is not among them.
- Given the list [`REQ-0041`][req41] publishes, when the television's entry is read,
  then it names each console left out for memory, with the measured figure.
- Given a console left out for memory with no measurement behind it, when the release is checked, then the check fails.

## Dependencies

- Serves [`REQ-0047`][req47]: which consoles Rustalgia offers while keeping that floor.
- Needs [`REQ-0052`][req52]: the two consoles with a rule of their own.
- Needs [`REQ-0041`][req41]: where a console left out is published, which is how the player is told.
- Needs [`REQ-0039`][req39]: the other reasons a console may be left out.

## Notes

- Proposed as `provisional`: a measurement of each console confirms it, one console at a time.
- The owner's decision of 2026-12-23 named the 280 MB floor; this file reads it as both limits of [`REQ-0047`][req47],
  the whole and the core's share.
- The GameCube and the PS2 fit by memory, but no note measures code made at run time on a television's processor
  (inference, in [`R6-02`][r602-rec]), and no speed floor is written for a television.
  One would be needed before either console could be left out there for speed.
- No seed states this; the roadmap gives it to this item.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-waves]: ../../../research/topics/synthesis/R6-02-quality-targets.md#what-each-wave-asks-of-memory
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req41]: ../supported-devices/REQ-0041-publish-what-each-host-supports.md
[req47]: ../memory-size-and-idle-floors/REQ-0047-keep-to-280-mb-on-a-1-gb-television.md
[req52]: REQ-0052-leave-the-3ds-off-a-1-gb-television.md
