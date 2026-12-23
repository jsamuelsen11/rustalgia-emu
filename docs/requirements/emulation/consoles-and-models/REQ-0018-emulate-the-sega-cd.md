---
id: REQ-0018
title: Emulate the Sega CD
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Sega CD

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

Rustalgia must emulate the Sega CD, as one model, joined to the Genesis, and play a game made for it,
or for the Mega CD, in any region.

## Rationale

- The owner requires the Sega CD (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
  The Mega CD is its other name ([`R1-22`][r122-sum]).
- One model is emulated, because what matters is that games play (the owner's decision).
- It is an add-on with a processor and a disc drive of its own,
  and its games need the Genesis beneath it ([`R6-01`][r601-needs]).
- Each region's console has its own BIOS, which that region's games need ([`R1-22`][r122-gpgx]).
  A game of any region must play with no such file, by the owner's decision.
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-gpgx]; [`R1-22`][r122-hard]; [`R1-22`][r122-sum]; [`R2-12`][r212-rec];
  [`R6-01`][r601-needs]; [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Sega CD game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a test program on a cartridge that looks for the disc drive, and settings left at their defaults,
  when the player opens it, then the program finds the drive, and the player joins nothing by hand.
- Given a complete disc image that holds no Sega CD program to start, when the player opens it,
  then no game starts and the message says the file is not a usable Sega CD game.
- Given the test requirements that apply to the Sega CD, when a release is checked, then the Sega CD meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0002`][req2]: it runs joined to the Genesis.
- Needs [`REQ-0014`][req14]: the Genesis it is joined to.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- [`R1-22`][r122-rec] recommends that the player's BIOS be required, and [`R2-12`][r212-rec] requires it too,
  because no clean description of it exists.
  The owner decided on 2026-12-22 that no BIOS file may be needed,
  so Rustalgia needs start-up software of its own for the Sega CD.
  ADR 0015 holds the earlier rule.
- A game may start from a cartridge or from a disc ([`R1-22`][r122-hard]).
- Which model of the add-on is emulated is design.
  The note records no difference between models that a game can see, so no check of the model is given.
- Games that use the 32X as well are covered by the 32X's requirement.

## Change log

- 2026-12-22: first version.

[r122-gpgx]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#genesis-plus-gx-and-picodrive
[r122-hard]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r122-sum]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#summary
[r212-rec]: ../../../research/topics/techniques/R2-12-firmware.md#recommendation
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req14]: REQ-0014-emulate-the-genesis.md
[req2]: REQ-0002-join-a-console-to-another.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
