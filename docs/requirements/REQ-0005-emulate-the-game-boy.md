---
id: REQ-0005
title: Emulate the Game Boy
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: draft
date: 2026-12-22
---

# Emulate the Game Boy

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

Rustalgia must emulate the Game Boy, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Game Boy ([`R6-01`][r601-value]).
- One model is emulated, because what matters is that games play, not which model runs them (the owner's decision).
- Source: [`R1-10`][r110-rec]; [`R1-10`][r110-tests]; [`R6-01`][r601-value]; the owner's decision in [issue 276][i276].

## Acceptance criteria

- Given a Game Boy game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Game Boy.
- Given two copies of a homebrew game marked for different regions, when each is opened, then each plays the same.
- Given a file with a Game Boy game's name that is too short to hold a Game Boy header, when the player opens it,
  then no game starts and the message says the file is not a usable Game Boy game.
- Given the test requirements that apply to the Game Boy, when a release is checked, then the Game Boy meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the first, the DMG.
  It is one of the models the family's main hardware test suite is aimed at,
  and one common test fails on the later Game Boy Pocket ([`R1-10`][r110-tests]).
  Which model, and which of its board revisions, is design.
- [`R1-10`][r110-rec] recommends that every documented revision be selectable.
  This requirement asks for one model, by the owner's decision.
- [`R1-10`][r110-rec] finds that a Game Boy game can start with no firmware file.
- The Game Boy Pocket and Light are not emulated as models of their own.
  The Super Game Boy is the Game Boy joined to the SNES, under [`REQ-0002`][req2].
- The note names no regional model of the Game Boy and no region lock; that none exists is from memory.
- What the Game Boy's cartridges and accessories need is for RQ2-02 and RQ2-16.

## Change log

- 2026-12-22: first version.

[i276]: https://github.com/jsamuelsen11/rustalgia-emu/issues/276
[r110-rec]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#recommendation
[r110-tests]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r601-value]: ../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req2]: REQ-0002-join-a-console-to-another.md
