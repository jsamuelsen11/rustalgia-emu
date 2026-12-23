---
id: REQ-0013
title: Emulate the SNES
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the SNES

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

Rustalgia must emulate the SNES, as one model, and play a game made for it, or for the Super Famicom, in any region.

## Rationale

- The owner requires the SNES (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The Super Famicom is the same console as sold in Japan ([`R1-05`][r105-4th]).
- Its sound chip starts from a small built-in program that every game needs ([`R1-15`][r115-fw]),
  and Rustalgia must stand in for it for a game to play with no file.
- Source: [`R1-15`][r115-rec]; [`R1-15`][r115-fw]; [`R1-15`][r115-tests]; [`R1-01`][r101-rec]; [`R1-01`][r101-video];
  [`R1-05`][r105-4th]; [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a SNES game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the SNES.
- Given a SNES test program that plays a sound, and no file but the program, when the player opens it,
  then the sound plays.
- Given test programs that report the region of the console they run on, each made for a different region,
  when each is opened, then each reports the region it was made for.
- Given an empty file with a SNES game's name, when the player opens it,
  then no game starts and the message says the file is not a usable SNES game.
- Given the test requirements that apply to the SNES, when a release is checked, then the SNES meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the first, not the one-chip console, whose sharper picture brings glitches in some games
  ([`R1-01`][r101-video]).
  No known program can tell the two apart ([`R1-15`][r115-tests]).
  Which model is emulated is design.
  A console's regional version is not a separate model here.
- [`R1-01`][r101-rec] recommends a set of models to choose from.
  This requirement asks for one, by the owner's decision.
- Some cartridges carry a helper chip with a program of its own.
  [`R1-15`][r115-rec] recommends Rustalgia's own version of each, with the player's chip files as an option,
  and leaves two chips, perhaps three, to the player's files for want of a measurement.
  By the owner's decision no file may be needed; the chips themselves are for RQ2-20.
- A Game Boy game played through the Super Game Boy is covered by [`REQ-0002`][req2].
- The Satellaview and the SuFami Turbo are not part of this requirement (W-01).
- A chip in each cartridge separates consoles by region ([`R1-05`][r105-4th]).
  How a console keeps the timing of a game's region is for RQ2-20.

## Change log

- 2026-12-22: first version.

[r101-rec]: ../../../research/topics/systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[r101-video]: ../../../research/topics/systems/overview/R1-01-primer-8-and-16-bit.md#video
[r105-4th]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#fourth-generation-home-consoles
[r115-fw]: ../../../research/topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[r115-rec]: ../../../research/topics/systems/nintendo/R1-15-nes-and-snes-family.md#recommendation
[r115-tests]: ../../../research/topics/systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req2]: REQ-0002-join-a-console-to-another.md
