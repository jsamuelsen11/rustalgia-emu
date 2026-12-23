---
id: REQ-0009
title: Emulate the SG-1000
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the SG-1000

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

Rustalgia must emulate the SG-1000, as one model, and play a game made for it.

## Rationale

- The owner requires the SG-1000 (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-legal]; [`R1-09`][r109-built]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given an SG-1000 game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the SG-1000.
- Given an empty file with an SG-1000 game's name, when the player opens it,
  then no game starts and the message says the file is not a usable SG-1000 game.
- Given the test requirements that apply to the SG-1000, when a release is checked, then the SG-1000 meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The console has no built-in start-up program ([`R1-22`][r122-legal]), so a game needs no file.
- The SC-3000 is the computer form of the SG-1000 ([`R1-09`][r109-built]).
  It is not emulated as a model of its own; a home computer is not part of this requirement (W-01).
- Which model is emulated is design; the note recommends none.
- The note is silent on regions.

## Change log

- 2026-12-22: first version.

[r109-built]: ../../../research/topics/systems/overview/R1-09-catalogue-home-computers.md#consoles-built-from-home-computers
[r122-legal]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#legal-exposure
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
