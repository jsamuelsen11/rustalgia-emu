---
id: REQ-0022
title: Emulate the PSP
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the PSP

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

Rustalgia must emulate the PSP, as one model, and play a game made for it in any region,
from a copy of the game that is not encrypted.

## Rationale

- The owner requires the PSP (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The main program of a PSP game on disc is sold encrypted ([`R1-20`][r120-legal]).
  Rustalgia holds no key and decrypts nothing, so it plays only a copy that is plain when opened ([`R1-20`][r120-rec]).
- A PSP game runs on top of the console's own system software.
  Rustalgia must supply its own, so that a game plays with no file from the console ([`R1-20`][r120-rec]).
- Source: [`R1-20`][r120-rec]; [`R1-20`][r120-legal]; [`R1-20`][r120-scope]; [`R1-20`][r120-ppsspp];
  [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a PSP game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given an image of a PSP disc that holds a test program that is not encrypted, and no system file,
  when the player opens it, then the program starts.
- Given a file marked as an encrypted PSP program, when the player opens it,
  then nothing of it runs and the message says the file is encrypted.
- Given test programs on disc images made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given a complete disc image that holds no PSP program to start, when the player opens it,
  then no game starts and the message says the file is not a usable PSP game.
- Given the test requirements that apply to the PSP, when a release is checked, then the PSP meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0003`][req3]: its games come on discs.

## Notes

- The note names five models and records no difference between them that a game sees ([`R1-20`][r120-scope]),
  so no check of the model is given.
  Which model is emulated is design.
- ADR 0019 also holds the rule on decrypted games and on Rustalgia's own system software,
  and says which kinds of game file count, a downloaded game among them.
  The owner accepted there that most copies players hold today will be refused.
  What the refusal message may say is for RQ1-03 and RQ2-16.
- A PS1 game is played on its own console, not through this one; the note records that one emulator plays such games,
  and films on disc, only with the maker's system software ([`R1-20`][r120-ppsspp]).
  Films are not games and are not part of this requirement.
- Play between consoles is for RQ2-05.
- The note is silent on regions; that the PSP does not check a game's region is from memory.

## Change log

- 2026-12-22: first version.

[r120-legal]: ../../../research/topics/systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r120-ppsspp]: ../../../research/topics/systems/sony/R1-20-psp-and-vita-family.md#ppsspp
[r120-rec]: ../../../research/topics/systems/sony/R1-20-psp-and-vita-family.md#recommendation
[r120-scope]: ../../../research/topics/systems/sony/R1-20-psp-and-vita-family.md#scope
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
