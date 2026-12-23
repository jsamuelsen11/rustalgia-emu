---
id: REQ-0017
title: Emulate the PS1
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the PS1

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

Rustalgia must emulate the PS1, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the PS1 (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Its games call a built-in program, the BIOS, while they run ([`R6-01`][r601-needs]),
  so Rustalgia must answer those calls itself for a game to play with no file.
- Source: [`R1-18`][r118-rec]; [`R1-18`][r118-models]; [`R1-18`][r118-tests]; [`R1-18`][r118-sub];
  [`R6-01`][r601-needs]; [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a PS1 game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the PS1.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no PS1 program to start, when the player opens it,
  then no game starts and the message says the file is not a usable PS1 game.
- Given the test requirements that apply to the PS1, when a release is checked, then the PS1 meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- The note recommends no model; emulators tell models apart by the BIOS version they load ([`R1-18`][r118-models]),
  and it records a lead that later consoles fail one picture test ([`R1-18`][r118-tests]).
  Which model is emulated is design.
- [`R1-18`][r118-rec] makes the player's own BIOS the accurate path.
  By the owner's decision the file may be an option and is never needed.
  Which of the BIOS's services are answered is for RQ2-16.
- Some discs sold in Europe carry a copy check in data that not every image holds ([`R1-18`][r118-sub]);
  what Rustalgia reads of it is for RQ2-16 and RQ2-20, within the legal limits of RQ1-03.
- The PocketStation, a memory card that plays small games of its own
  (from memory), is not part of this requirement (W-01).
- How a console keeps the timing of a game's region is for RQ2-20.
  The note records regions through the BIOS and the drive's check of a disc's region.

## Change log

- 2026-12-22: first version.

[r118-models]: ../../../research/topics/systems/sony/R1-18-playstation-1-family.md#pocketstation-net-yaroze-and-the-ps-one
[r118-rec]: ../../../research/topics/systems/sony/R1-18-playstation-1-family.md#recommendation
[r118-sub]: ../../../research/topics/systems/sony/R1-18-playstation-1-family.md#subchannel-data-on-protected-pal-discs
[r118-tests]: ../../../research/topics/systems/sony/R1-18-playstation-1-family.md#tests-and-published-results
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
