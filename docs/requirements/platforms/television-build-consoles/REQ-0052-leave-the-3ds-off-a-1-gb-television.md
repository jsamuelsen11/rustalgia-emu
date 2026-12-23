---
id: REQ-0052
title: Leave the 3DS off a 1 GB television
category: platforms
subcategory: television-build-consoles
seeds: [Q-13]
level: low
priority: must
status: provisional
date: 2026-12-23
---

# Leave the 3DS off a 1 GB television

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

On an Android television with 1 GB of memory, Rustalgia must not offer the 3DS,
and must offer the PSP only if its measured memory with a PSP program playing is within both limits of
[`REQ-0047`][req47].

## Rationale

- By the research's estimate the core's share for the 3DS is over 530 MiB, and for the PSP about 144 MiB,
  which leaves 8 MB or so of the 160 MB
  (calculated, on the note's own assumption, in [`R6-02`][r602-waves]; [`R6-02`][r602-rec]).
  The PSP's figure rests on a memory size taken from a wiki page ([`R6-02`][r602-mem]).
- The owner decided both on 2026-12-14 ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-waves]; [`R6-02`][r602-mem].

## Acceptance criteria

- Given an Android television with 1 GB, when Rustalgia's consoles there are listed, then the 3DS is not among them.
- Given the PSP offered there, when a PSP program of the [benchmark set][g-bench] plays for 15 minutes,
  then memory stays within both limits of [`REQ-0047`][req47].
- Given a measurement in which a PSP program passes either limit, when the consoles there are listed,
  then the PSP is not among them.
- Given the list [`REQ-0041`][req41] publishes, when the television's entry is read, then it names the 3DS,
  and the PSP if it is left out, with memory as the reason.

## Dependencies

- Serves [`REQ-0047`][req47]: the consoles that cannot fit its floor.
- Needs [`REQ-0039`][req39]: the rule this is an exception to.
- Needs [`REQ-0041`][req41]: where a console left out is published.

## Notes

- Proposed as `provisional`: the PSP half waits for a measurement,
  on Android's television emulator at 1 GB and then on a device.
  That measurement confirms it.
- The seed said the PSP is carried "only if the measured frontend fits".
  The program around the core fits when the whole stays within 280 MB and the core's share within 160 MB,
  so this file tests those two limits, which can be measured.
- The seed spoke of a television build; this file says what Rustalgia offers on the television,
  so that it does not choose between one build and several.
- A television with more than 1 GB is not bound by this.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[r602-mem]: ../../../research/topics/synthesis/R6-02-quality-targets.md#memory
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-waves]: ../../../research/topics/synthesis/R6-02-quality-targets.md#what-each-wave-asks-of-memory
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req41]: ../supported-devices/REQ-0041-publish-what-each-host-supports.md
[req47]: ../memory-size-and-idle-floors/REQ-0047-keep-to-280-mb-on-a-1-gb-television.md
