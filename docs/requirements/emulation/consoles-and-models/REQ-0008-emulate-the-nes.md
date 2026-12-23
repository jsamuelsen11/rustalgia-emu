---
id: REQ-0008
title: Emulate the NES
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the NES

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

Rustalgia must emulate the NES, as one model, and play a game made for it, for the Famicom,
or for the Famicom Disk System, in any region.

## Rationale

- The owner requires the NES (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The Famicom is the same console as sold in Japan ([`R1-05`][r105-3rd]),
  and the Famicom Disk System is its disk drive ([`R1-05`][r105-addon]), with games of its own ([`R1-15`][r115-fw]).
  The owner took the disk system in on the condition that it needs no set-up.
- Consoles of different regions run from different clocks ([`R1-01`][r101-time]),
  so a game must find the console of the region it was made for.
- Source: [`R1-15`][r115-rec]; [`R1-15`][r115-fw]; [`R1-01`][r101-rec]; [`R1-01`][r101-time]; [`R1-01`][r101-video];
  [`R1-05`][r105-3rd]; [`R1-05`][r105-addon]; [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given an NES game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the NES.
- Given test programs that report the region of the console they run on, each made for a different region,
  when each is opened, then each reports the region it was made for.
- Given a Famicom Disk System disk file that holds a test program, and no BIOS file from the player,
  when the player opens it, then the program starts.
- Given a program on a two-sided disk that asks for the other side, when it asks,
  then the other side is read and the program goes on, with no action by the player.
- Given an empty file with an NES game's name, when the player opens it,
  then no game starts and the message says the file is not a usable NES game.
- Given the test requirements that apply to the NES, when a release is checked, then the NES meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the one the hardware test suite was measured on,
  with the processor RP2A03G and the picture chip RP2C02G ([`R1-01`][r101-rec]).
  Which model is emulated is design.
  A console's regional version is not a separate model here.
- [`R1-01`][r101-rec] recommends a set of models to choose from.
  This requirement asks for one, by the owner's decision.
- The disk that changes sides with no action by the player is part of the owner's condition of no set-up;
  the rest of how disks behave is for RQ2-20.
- [`R1-15`][r115-rec] recommends Rustalgia's own start-up path for the disk system, with the player's BIOS as an option;
  every disk game needs that BIOS ([`R1-15`][r115-fw]).
- Clones of the console, such as the Dendy ([`R1-01`][r101-video]), are not emulated as models of their own.
- How a console keeps the timing of a game's region is for RQ2-20.
- The chips inside cartridges, extra sound, and accessories are for RQ2-02, RQ2-16, and RQ2-20.

## Change log

- 2026-12-22: first version.

[r101-rec]: ../../../research/topics/systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[r101-time]: ../../../research/topics/systems/overview/R1-01-primer-8-and-16-bit.md#timing-synchronisation-and-input
[r101-video]: ../../../research/topics/systems/overview/R1-01-primer-8-and-16-bit.md#video
[r105-3rd]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#third-generation-home-consoles
[r105-addon]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#add-ons-that-act-as-systems
[r115-fw]: ../../../research/topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[r115-rec]: ../../../research/topics/systems/nintendo/R1-15-nes-and-snes-family.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
