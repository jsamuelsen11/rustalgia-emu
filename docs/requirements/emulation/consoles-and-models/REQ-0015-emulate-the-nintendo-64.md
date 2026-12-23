---
id: REQ-0015
title: Emulate the Nintendo 64
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Nintendo 64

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

Rustalgia must emulate the Nintendo 64, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Nintendo 64 (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- Some games need the console's memory add-on, the Expansion Pak ([`R1-16`][r116-apps]).
  A player should not have to know which, so the memory is there when a game looks for it.
- Source: [`R1-16`][r116-rec]; [`R1-16`][r116-hard]; [`R1-16`][r116-apps]; [`R1-16`][r116-sum]; [`R1-16`][r116-reg];
  [`R6-01`][r601-value]; the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Nintendo 64 game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Nintendo 64.
- Given a test program that needs the larger memory of the Expansion Pak, and settings left at their defaults,
  when the player opens it, then it finds that memory.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given an empty file with a Nintendo 64 game's name, when the player opens it,
  then no game starts and the message says the file is not a usable Nintendo 64 game.
- Given the test requirements that apply to the Nintendo 64, when a release is checked,
  then the Nintendo 64 meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is a later version of the console's main board;
  the first three versions have a fault in multiplication ([`R1-16`][r116-hard]).
  Which model is emulated is design.
- Each cartridge holds a chip that the console checks ([`R1-16`][r116-sum]).
  Games with one kind of that chip, CIC-NUS-6105, expect answers that the note treats
  as a secret key ([`R1-16`][r116-reg]).
  It recommends leaving those games unsupported unless the owner rules otherwise ([`R1-16`][r116-rec]).
  Whether they play is for RQ1-03 and RQ2-16; this requirement does not settle it.
- A Game Boy game read through the Transfer Pak is covered by [`REQ-0002`][req2].
- The 64DD disk drive is not part of this requirement (W-01).
- The Expansion Pak as an accessory a player can remove is for RQ2-20.
- The note is silent on regions; that consoles of different regions exist is from memory.

## Change log

- 2026-12-22: first version.

[r116-apps]: ../../../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#frontends-libretro-cores-and-apps
[r116-hard]: ../../../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#how-hard-the-family-is-to-emulate
[r116-rec]: ../../../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#recommendation
[r116-reg]: ../../../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#register-re-check-and-tier-calls
[r116-sum]: ../../../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#summary
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req2]: REQ-0002-join-a-console-to-another.md
