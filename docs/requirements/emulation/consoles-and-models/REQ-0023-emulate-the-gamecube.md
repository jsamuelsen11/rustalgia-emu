---
id: REQ-0023
title: Emulate the GameCube
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the GameCube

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

Rustalgia must emulate the GameCube, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the GameCube (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Most games start without the console's built-in program,
  but games that use the fonts it holds can be unplayable without them ([`R1-17`][r117-forks]).
  Rustalgia must supply fonts of its own, so that those games play with no file.
- Source: [`R1-17`][r117-rec]; [`R1-17`][r117-forks]; [`R1-17`][r117-hard]; [`R1-17`][r117-legal]; [`R6-01`][r601-nest];
  [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a GameCube game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that draws text with the console's built-in fonts, and no BIOS or firmware file, when it runs,
  then every character asked for is drawn, and none is blank.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no GameCube program to start, when the player opens it,
  then no game starts and the message says the file is not a usable GameCube game.
- Given the test requirements that apply to the GameCube, when a release is checked, then the GameCube meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- [`R1-17`][r117-rec] recommends Rustalgia's own start-up,
  with the player's copy of the console's program as an option for the fonts.
  By the owner's decision fonts of Rustalgia's own are needed too.
- The note names one other model, sold by another maker, and finds no emulator that models it ([`R1-17`][r117-hard]).
  It records no difference a game can see, so no check of the model is given; which is emulated is design.
- Whether GameCube discs count as encrypted is disputed ([`R1-17`][r117-legal]); it is a legal limit, for RQ1-03.
- The arcade board built on the GameCube
  (from memory; [`R6-01`][r601-nest] lists the arcade boards), and the Wii, are not part of this requirement (W-01).
- How a console keeps the timing of a game's region is for RQ2-20.
  That consoles of different regions exist is from memory.

## Change log

- 2026-12-22: first version.

[r117-forks]: ../../../research/topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[r117-hard]: ../../../research/topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[r117-legal]: ../../../research/topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#legal-exposure
[r117-rec]: ../../../research/topics/systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#recommendation
[r601-nest]: ../../../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
