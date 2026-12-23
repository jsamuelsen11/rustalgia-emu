---
id: REQ-0024
title: Emulate the PS2
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the PS2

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

Rustalgia must emulate the PS2, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the PS2 (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Almost every emulator of it asks the player for the console's BIOS, a large system of its own
  ([`R1-19`][r119-legal]; [`R6-01`][r601-needs]).
  A game must play with no such file, by the owner's decision.
- Source: [`R1-19`][r119-rec]; [`R1-19`][r119-hard]; [`R1-19`][r119-legal]; [`R1-19`][r119-ps1]; [`R1-19`][r119-keyed];
  [`R2-12`][r212-rec]; [`R6-01`][r601-rec]; [`R6-01`][r601-needs]; [`R6-01`][r601-nest]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a PS2 game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the PS2.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no PS2 program to start, when the player opens it,
  then no game starts and the message says the file is not a usable PS2 game.
- Given the test requirements that apply to the PS2, when a release is checked, then the PS2 meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- [`R1-19`][r119-rec] recommends the player's BIOS,
  and [`R2-12`][r212-rec] requires it where Rustalgia has no system software of its own.
  The owner decided on 2026-12-22 that no BIOS file may be needed,
  so Rustalgia needs system software of its own for the PS2.
  ADR 0015 holds the earlier rule.
  Which of the BIOS's services are answered is for RQ2-16.
- The note names many models and recommends none ([`R1-19`][r119-hard]); which is emulated is design.
- A PS1 game is played on its own console, not through this one ([`R1-19`][r119-ps1]).
- The note leaves out the features that need a key, such as films on DVD ([`R1-19`][r119-keyed]);
  they are a legal limit, for RQ1-03.
- The PSX, a video recorder with a PS2 inside (from memory), is left out ([`R6-01`][r601-rec]).
- The arcade boards built on the PS2 (from memory; [`R6-01`][r601-nest] lists the arcade boards) are not part of this
  requirement (W-01).
- How a console keeps the timing of a game's region is for RQ2-20.
  The note is silent on regions.
  That consoles of different regions exist is from memory.

## Change log

- 2026-12-22: first version.

[r119-hard]: ../../../research/topics/systems/sony/R1-19-playstation-2-family.md#how-hard-the-family-is-to-emulate
[r119-keyed]: ../../../research/topics/systems/sony/R1-19-playstation-2-family.md#keyed-features-magicgate-dvd-video-kelf-and-arcade-security
[r119-legal]: ../../../research/topics/systems/sony/R1-19-playstation-2-family.md#legal-exposure
[r119-ps1]: ../../../research/topics/systems/sony/R1-19-playstation-2-family.md#playstation-1-mode-and-the-psx
[r119-rec]: ../../../research/topics/systems/sony/R1-19-playstation-2-family.md#recommendation
[r212-rec]: ../../../research/topics/techniques/R2-12-firmware.md#recommendation
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-nest]: ../../../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
