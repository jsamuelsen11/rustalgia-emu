---
id: REQ-0020
title: Emulate the Saturn
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Saturn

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

Rustalgia must emulate the Saturn, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Saturn (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The respected emulators of it need the console's BIOS from the player ([`R1-23`][r123-sum]).
  A game must play with no such file, by the owner's decision.
- Source: [`R1-23`][r123-rec]; [`R1-23`][r123-sum]; [`R1-23`][r123-scope]; [`R1-23`][r123-med]; [`R2-12`][r212-rec];
  [`R6-01`][r601-nest]; [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Saturn game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no Saturn program to start, when the player opens it,
  then no game starts and the message says the file is not a usable Saturn game.
- Given the test requirements that apply to the Saturn, when a release is checked, then the Saturn meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- [`R1-23`][r123-rec] recommends the player's BIOS by default, and [`R2-12`][r212-rec] requires it.
  The owner decided on 2026-12-22 that no BIOS file may be needed,
  so Rustalgia needs start-up software of its own for the Saturn.
  ADR 0015 holds the earlier rule.
- [`R1-23`][r123-rec] also recommends no automatic patch of a region check;
  how a game of any region is let through is design, within the legal limits of RQ1-03.
- The note names three Saturns sold under other makers' names ([`R1-23`][r123-scope]);
  it records no difference between them that a game can see, so no check of the model is given.
  Which model is emulated is design.
- An emulator picks the cartridge a game needs from a list of games ([`R1-23`][r123-med]);
  such cartridges are for RQ2-02 and RQ2-20, and data about games for RQ2-12.
- The arcade board built on the Saturn
  (from memory; [`R6-01`][r601-nest] lists the arcade boards) is not part of this requirement (W-01).
- How a console keeps the timing of a game's region is for RQ2-20.

## Change log

- 2026-12-22: first version.

[r123-med]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-mednafen-and-its-descendants
[r123-rec]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[r123-scope]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#scope
[r123-sum]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#summary
[r212-rec]: ../../../research/topics/techniques/R2-12-firmware.md#recommendation
[r601-nest]: ../../../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
