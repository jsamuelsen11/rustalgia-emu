---
id: REQ-0011
title: Emulate the Game Gear
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Game Gear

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

Rustalgia must emulate the Game Gear, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Game Gear (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The first Game Gear has no built-in start-up program, and later ones check a game for a mark ([`R1-22`][r122-legal]);
  a game must play with no such file.
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-legal]; [`R1-05`][r105-hand]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Game Gear game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Game Gear.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given an empty file with a Game Gear game's name, when the player opens it,
  then no game starts and the message says the file is not a usable Game Gear game.
- Given the test requirements that apply to the Game Gear, when a release is checked,
  then the Game Gear meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the first Game Gear, which has no start-up program to stand in for.
  Which model is emulated is design.
- The Game Gear has a mode for Master System games ([`R1-05`][r105-hand]).
  Such a game is played on its own console, not through this one.
- The note is silent on regions; that no regional model exists is from memory.

## Change log

- 2026-12-22: first version.

[r105-hand]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#handhelds
[r122-legal]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#legal-exposure
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
