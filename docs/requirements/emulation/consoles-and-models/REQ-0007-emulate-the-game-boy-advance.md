---
id: REQ-0007
title: Emulate the Game Boy Advance
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Game Boy Advance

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

Rustalgia must emulate the Game Boy Advance, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Game Boy Advance (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Its games call a built-in program, the BIOS, while they run ([`R6-01`][r601-needs]),
  so Rustalgia must answer those calls itself for a game to play with no file.
- Source: [`R1-11`][r111-rec]; [`R1-11`][r111-hard]; [`R6-01`][r601-needs]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Game Boy Advance game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Game Boy Advance.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given an empty file with a Game Boy Advance game's name, when the player opens it,
  then no game starts and the message says the file is not a usable Game Boy Advance game.
- Given the test requirements that apply to the Game Boy Advance, when a release is checked,
  then the Game Boy Advance meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the first Game Boy Advance.
  The note recommends none; it records that one setting locks up a Game Boy Micro,
  and that some values a game can read differ between models ([`R1-11`][r111-hard]).
  Which model is emulated is design.
- [`R1-11`][r111-rec] makes the player's own BIOS file the accurate path,
  and limits Rustalgia's own services to behaviour a hardware test confirms.
  By the owner's decision the file may be an option and is never needed.
  Which of the BIOS's services are answered is for RQ2-16.
- A Game Boy or Game Boy Color game is played on its own console, not through this one.
- The note names no regional model; that none exists is from memory.
- What its cartridges carry, such as a clock or a tilt sensor, and its e-Reader, are for RQ2-02 and RQ2-20.

## Change log

- 2026-12-22: first version.

[r111-hard]: ../../../research/topics/systems/nintendo/R1-11-game-boy-advance-family.md#what-makes-the-family-hard
[r111-rec]: ../../../research/topics/systems/nintendo/R1-11-game-boy-advance-family.md#recommendation
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
