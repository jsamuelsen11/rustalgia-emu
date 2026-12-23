---
id: REQ-0002
title: Join an emulated console to another console's game or add-on
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: draft
date: 2026-12-22
---

# Join an emulated console to another console's game or add-on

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

Rustalgia must let a console it emulates use another emulated console's game, or an add-on,
wherever the original hardware joined the two.

## Rationale

- Some games do more when two machines are joined.
  A Game Boy game gains borders and colours on the Super Game Boy ([`R1-10`][r110-sgb]),
  Nintendo 64 games read a Game Boy cartridge through the Transfer Pak ([`R1-16`][r116-imp]),
  and the DS has a slot for Game Boy Advance cartridges ([`R1-12`][r112-scope]).
- Some consoles are add-ons: the Sega CD and the 32X attach to the Genesis ([`R6-01`][r601-nest]), and to each other
  (from memory).
  Their games cannot run without the console beneath them.
- One general ability is asked for, not one for each pair (the owner's decision).
  The research finds that what every console shares must allow it ([`R6-01`][r601-nest]).
- Source: [`R6-01`][r601-nest]; [`R1-10`][r110-sgb]; [`R1-16`][r116-imp]; [`R1-12`][r112-scope];
  the owner's decision in [issue 276][i276].

## Acceptance criteria

- Given a Game Boy test program that sends Super Game Boy commands, when it runs as a Super Game Boy game,
  then the commands take effect in the picture and the sound.
- Given a Nintendo 64 test program that reads a Transfer Pak, and a Game Boy game file the player has chosen,
  when the program runs, then it reads that game's data and its save.
- Given a DS test program that reads the Game Boy Advance slot, and a Game Boy Advance game file the player has chosen,
  when the program runs, then it reads that game's data.
- Given a test program for an add-on, when the player opens it, then it runs on the add-on joined to its console,
  and the player joins nothing by hand.
- Given a test program that looks for a second game, and no second game chosen, when it runs,
  then it reports that nothing is attached.
- Given a second game file that is for the wrong console, when the player chooses it,
  then it is refused with a message that says why, and the first game keeps running.

## Dependencies

- Needs [`REQ-0001`][req1]: each console that is joined must itself play a game.

## Notes

- A game is otherwise played on its own console.
  A Game Boy game runs as a Game Boy game and a PS1 game as a PS1 game,
  so a later console's mode for older games is not emulated as a mode of its own.
  The owner was told this on 2026-12-22, with the decision above, and did not object.
- The pairs named above are examples; each console's own requirement says what it joins to.
- A link between two machines that each run their own game, such as a link cable, is a feature, for RQ2-05.
- That a console held inside another gives the results it gives alone is seed A-13, for RQ2-01.

## Change log

- 2026-12-22: first version.

[i276]: https://github.com/jsamuelsen11/rustalgia-emu/issues/276
[r110-sgb]: ../research/topics/systems/nintendo/R1-10-game-boy-family.md#super-game-boy
[r112-scope]: ../research/topics/systems/nintendo/R1-12-nintendo-ds-family.md#scope
[r116-imp]: ../research/topics/systems/nintendo/R1-16-nintendo-64-family.md#implications-for-rustalgia
[r601-nest]: ../research/topics/synthesis/R6-01-system-scope.md#systems-inside-systems
[req1]: REQ-0001-play-a-game-with-no-set-up.md
