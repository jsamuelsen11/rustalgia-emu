---
id: REQ-0001
title: Play a game of every emulated console with no set-up
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: draft
date: 2026-12-22
---

# Play a game of every emulated console with no set-up

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must play a game of every console it emulates from the game's file alone, with no set-up by the player.
To play a game is to start it, show its picture, play its sound, take its controls, and keep its saves.

## Rationale

- A player wants to open a game and play it.
  Few players know which model, region, or settings a game needs, so a game that needs them chosen is, to most players,
  a game that does not work.
- A BIOS or firmware file is the hardest thing to ask of a player: finding one takes an expert.
  So no console may need one, though the research would have some consoles require it ([`R2-12`][r212-rec]).
- Source: no research note; the owner's decision in [issue 276][i276].
  [`R2-12`][r212-rec] says which consoles can start with no file today.

## Acceptance criteria

- Given a game file of an emulated console and settings left at their defaults, when the player opens the file,
  then the game starts, and the player is not asked for a console, a model, or a region.
- Given a game file of any emulated console, and no BIOS or firmware file from the player,
  when the player opens the file, then the game starts.
- Given a test program that draws a known picture and plays a known sound, when it runs,
  then Rustalgia produces that picture and that sound.
- Given a test program that reads the console's standard controller, when each control is used in turn,
  then the program registers each one.
- Given a game that saves to its cartridge or memory card, when the player saves, closes Rustalgia,
  and opens the game again, then the save is present.
- Given a file that is not a game of any emulated console, when the player opens it,
  then nothing starts and the message says the file is not a game Rustalgia plays.

## Notes

- Each console's own requirement adds that the console meets the test requirements that apply to it.
  RQ4-02 of the [requirements roadmap][roadmap] writes those.
- The checks use test programs and free homebrew, because the project holds no commercial games.
- A player may still change a model, a region, or a setting, and may supply a BIOS file of their own;
  how is for RQ2-11 and RQ2-16.
  This requirement is only that nothing has to be changed or supplied for a game to play.
- [`R2-12`][r212-rec] would require the player's file for the Sega CD, the Saturn, the PS2,
  and the Master System sold outside Japan.
  The owner decided otherwise on 2026-12-22, so Rustalgia needs start-up software of its own for each.
- Which game files Rustalgia reads is for RQ2-16, and the accuracy and speed a console keeps are for RQ2-08 and RQ1-02.

## Change log

- 2026-12-22: first version.

[i276]: https://github.com/jsamuelsen11/rustalgia-emu/issues/276
[r212-rec]: ../research/topics/techniques/R2-12-firmware.md#recommendation
[roadmap]: ../roadmap/requirements.md
