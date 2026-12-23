---
id: REQ-0012
title: Emulate the DS
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the DS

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

Rustalgia must emulate the DS, as one model, and play a game made for it in any region,
from a copy of the game that is not encrypted.

## Rationale

- The owner requires the DS (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- One area of a DS game is encrypted on its cartridge.
  Rustalgia holds no key and decrypts nothing, so it plays only a copy whose protected area is plain
  ([`R1-12`][r112-rec]; [`R6-01`][r601-rec]).
- Its games call built-in programs while they run ([`R6-01`][r601-needs]),
  so Rustalgia must answer those calls itself for a game to play with no file.
- Source: [`R1-12`][r112-rec]; [`R1-12`][r112-scope]; [`R6-01`][r601-rec]; [`R6-01`][r601-needs]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a DS game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the DS.
- Given a DS test program and no BIOS or firmware file from the player, when the player opens it, then it starts,
  and both screens are shown, as [`REQ-0004`][req4] defines.
- Given a DS game file marked as having its protected area still encrypted, when the player opens it,
  then nothing of it runs and the message says the file is encrypted.
- Given a test program that also declares features of the DSi, when the player opens it, then it starts as a DS program.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given the test requirements that apply to the DS, when a release is checked, then the DS meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0004`][req4]: the DS has two screens.

## Notes

- The DSi is not a model of the DS for this requirement.
  Every existing route to it uses keys from the player's own console ([`R6-01`][r601-rec]),
  so it is left to the owner (W-02).
- Which model is emulated is design; the note ([`R1-12`][r112-scope]) records no difference between them.
- A Game Boy Advance game in the DS's second slot is covered by [`REQ-0002`][req2].
- What the refusal message may say is for RQ1-03 and RQ2-16; ADR 0014 also holds the rule.
  Which of the BIOS's services are answered is for RQ2-16.
- Touch, the microphone, and wireless play are for RQ2-02 and RQ2-05.
- The note is silent on regions; that no regional model of the DS exists is from memory.

## Change log

- 2026-12-22: first version.

[r112-rec]: ../../../research/topics/systems/nintendo/R1-12-nintendo-ds-family.md#recommendation
[r112-scope]: ../../../research/topics/systems/nintendo/R1-12-nintendo-ds-family.md#scope
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-rec]: ../../../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req2]: REQ-0002-join-a-console-to-another.md
[req4]: REQ-0004-show-every-screen-of-a-console.md
