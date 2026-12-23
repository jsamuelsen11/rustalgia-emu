---
id: REQ-0016
title: Emulate the 3DS
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the 3DS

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

Rustalgia must emulate the 3DS, as one model, and play a game made for it, or for the New 3DS, in any region,
from a copy of the game that is not encrypted.

## Rationale

- The owner requires the 3DS (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Every 3DS game is sold encrypted ([`R1-13`][r113-sum]).
  Rustalgia holds no key and decrypts nothing, so it plays only a copy that is plain when opened
  ([`R1-13`][r113-rec]; [`R6-01`][r601-rec]).
- A 3DS game runs on top of the console's own system software.
  Rustalgia must supply its own, so that a game plays with no file from the console ([`R1-13`][r113-rec]).
- Source: [`R1-13`][r113-rec]; [`R1-13`][r113-sum]; [`R1-13`][r113-hard]; [`R6-01`][r601-rec]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a 3DS game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the 3DS.
- Given a 3DS test program that is not encrypted, and no system file from the player, when the player opens it,
  then it starts, and both screens are shown, as [`REQ-0004`][req4] defines.
- Given a test program that needs the faster processor or the extra controls of the New 3DS,
  when the player opens it with settings left at their defaults, then it finds them.
- Given a 3DS game file marked as having any part still encrypted, when the player opens it,
  then nothing of it runs and the message says the file is encrypted.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given the test requirements that apply to the 3DS, when a release is checked, then the 3DS meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0004`][req4]: the 3DS has two screens.

## Notes

- The statement fixes the model in effect: only the New 3DS plays both kinds of game.
  It has more processor cores and more controls than the first model ([`R1-13`][r113-hard]).
  The note records that emulators choose the model for each game; this requirement asks for one,
  by the owner's decision.
- ADR 0019 also holds the rule on decrypted games and on Rustalgia's own system software.
  What the refusal message may say is for RQ1-03 and RQ2-16.
- A DS game is played on its own console, not through this one.
- The picture in depth, the cameras, and the motion sensors (from memory) are for RQ2-02 and RQ2-20.
- No download from the maker's shop and no online service is part of this; both are for RQ1-03.
- The note is silent on regions; that the console checks a game's region is from memory.

## Change log

- 2026-12-22: first version.

[r113-hard]: ../../../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#what-makes-the-family-hard
[r113-rec]: ../../../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[r113-sum]: ../../../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#summary
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req4]: REQ-0004-show-every-screen-of-a-console.md
