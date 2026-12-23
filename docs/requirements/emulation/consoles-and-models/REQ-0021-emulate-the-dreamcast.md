---
id: REQ-0021
title: Emulate the Dreamcast
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Dreamcast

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

Rustalgia must emulate the Dreamcast, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Dreamcast (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Its games call the console's BIOS ([`R6-01`][r601-needs]).
  The owner chose on 2026-12-13 that Rustalgia writes its own, so that a player needs no file ([`R6-01`][r601-rec]).
- Source: [`R1-23`][r123-rec]; [`R1-23`][r123-legal]; [`R6-01`][r601-rec]; [`R6-01`][r601-needs]; [`R6-01`][r601-nest];
  [`R6-01`][r601-value]; the owner's decisions of 2026-12-13 and 2026-12-22.

## Acceptance criteria

- Given a Dreamcast game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no Dreamcast program to start, when the player opens it,
  then no game starts and the message says the file is not a usable Dreamcast game.
- Given the test requirements that apply to the Dreamcast, when a release is checked,
  then the Dreamcast meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- The main program on a Dreamcast disc is scrambled, and software that starts a disc must undo
  that ([`R1-23`][r123-legal]).
  Whether undoing it is lawful is a recorded risk; it is a legal limit, for RQ1-03, which ADR 0015 also holds.
- [`R1-23`][r123-rec] recommends the player's BIOS by default; the owner chose otherwise.
  Which of the BIOS's services are answered is for RQ2-16.
- [`R1-23`][r123-rec] also recommends no automatic patch of a region check;
  how a game of any region is let through is design, within the legal limits of RQ1-03.
- The note records no difference between models of the console, so no check of the model is given;
  which is emulated is design.
- Its accessories, such as the memory card with a screen of its own (from memory), are for RQ2-02 and RQ2-20.
- The arcade boards built on the Dreamcast
  (from memory; [`R6-01`][r601-nest] lists the arcade boards) are not part of this requirement (W-01).
- How a console keeps the timing of a game's region is for RQ2-20.
  That consoles of different regions exist is from memory.

## Change log

- 2026-12-22: first version.

[r123-legal]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#legal-exposure
[r123-rec]: ../../../research/topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-nest]: ../../../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
