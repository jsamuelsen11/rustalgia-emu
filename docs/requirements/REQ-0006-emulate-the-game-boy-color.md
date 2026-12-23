---
id: REQ-0006
title: Emulate the Game Boy Color
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: draft
date: 2026-12-22
---

# Emulate the Game Boy Color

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

Rustalgia must emulate the Game Boy Color, as one model, and play a game made for it in any region.

## Rationale

- The owner requires the Game Boy Color ([`R6-01`][r601-value]).
  Games made only for it do not run on a Game Boy (from memory), so the Game Boy's requirement does not cover them.
- One model is emulated, because what matters is that games play (the owner's decision).
- Source: [`R1-10`][r110-rec]; [`R1-10`][r110-tests]; [`R1-10`][r110-hard]; [`R6-01`][r601-value];
  the owner's decision in [issue 276][i276].

## Acceptance criteria

- Given a Game Boy Color game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Game Boy Color.
- Given a test program that runs on both the Game Boy and the Game Boy Color, when the player opens it,
  then it runs in colour, as a Game Boy Color program.
- Given a test program made for the Game Boy alone, when the player opens it, then it runs as a Game Boy program.
- Given a Game Boy Color game file that is shorter than the size its header states, when the player opens it,
  then no game starts and the message says the file is incomplete.
- Given the test requirements that apply to the Game Boy Color, when a release is checked,
  then the Game Boy Color meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the last revision, CPU CGB E. It passes every one of a hardware suite's sound tests,
  where the revision before it fails one ([`R1-10`][r110-tests]),
  and a sound quirk of an early revision breaks a game ([`R1-10`][r110-hard]).
  Which revision is emulated is design.
- [`R1-10`][r110-rec] recommends that revisions 0 to E be selectable.
  This requirement asks for one, by the owner's decision.
- A real Game Boy Color colours a Game Boy game from tables in its start-up program ([`R1-10`][r110-colour]).
  Rustalgia plays such a game as a Game Boy game; whether a player may colour it is for RQ2-20.
- The note names no regional model of the Game Boy Color; that none exists is from memory.

## Change log

- 2026-12-22: first version.

[i276]: https://github.com/jsamuelsen11/rustalgia-emu/issues/276
[r110-colour]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#colouring-monochrome-games-on-the-color
[r110-hard]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#how-hard-the-family-is-to-emulate
[r110-rec]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#recommendation
[r110-tests]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[r601-value]: ../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
