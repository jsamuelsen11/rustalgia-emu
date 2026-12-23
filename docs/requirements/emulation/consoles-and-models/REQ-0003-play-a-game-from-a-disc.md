---
id: REQ-0003
title: Play a game from an image of its disc
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Play a game from an image of its disc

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

Rustalgia must play a game that was sold on a disc from the player's image of that disc,
for every console it emulates that took discs.

## Rationale

- Seven of the consoles Rustalgia emulates took their games on discs.
  The PS1, the Sega CD, and the Saturn read a CD ([`R6-01`][r601-needs]); the Dreamcast, the PSP, the GameCube,
  and the PS2 each have a disc of their own kind ([`R1-03`][r103-disc]; [`R6-01`][r601-sum]).
- A player holds such a game as an image file, or several.
- A disc is read while the game plays, some discs hold music tracks beside the game's data,
  and some games span more than one disc (from memory).
  R6-01 lists disc media as one design that consoles share ([`R6-01`][r601-design]).
- Source: [`R6-01`][r601-design]; [`R6-01`][r601-needs]; [`R6-01`][r601-sum]; [`R1-03`][r103-disc].

## Acceptance criteria

- Given an image of a disc that holds a test program, when the player opens it, then the program starts.
- Given an image whose disc holds music tracks beside its data, when the program plays a track,
  then Rustalgia plays that track's sound.
- Given a program on two discs that asks for the second, when the player chooses the second disc's image,
  then the program goes on without a restart.
- Given a save state made after a change of disc, when the state is restored,
  then the program reads from the disc that was in use.
- Given an image that is cut short, when the player opens it,
  then no game starts and the message says the file is incomplete.

## Dependencies

- Needs [`REQ-0001`][req1]: a game from a disc must meet what every console's games meet.

## Notes

- Which image formats Rustalgia reads, and how the discs of one game are kept together, are for RQ2-16.
- What one console alone asks of its discs is for RQ2-20.
- What happens to an encrypted disc is for RQ1-03.

## Change log

- 2026-12-22: first version.

[r103-disc]: ../../../research/topics/systems/overview/R1-03-primer-sixth-generation.md#discs-and-what-arrives-as-a-plain-image
[r601-design]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-must-be-designed-before-the-first-system-and-which-system-tests-it
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-sum]: ../../../research/topics/synthesis/R6-01-system-scope.md#summary
[req1]: REQ-0001-play-a-game-with-no-set-up.md
