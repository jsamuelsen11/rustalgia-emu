---
id: REQ-0010
title: Emulate the Master System
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Master System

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

Rustalgia must emulate the Master System, as one model, and play a game made for it, or for the Mark III, in any region.

## Rationale

- The owner requires the Master System (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The Mark III is the same console as sold in Japan ([`R1-05`][r105-3rd]).
  It has no built-in start-up program; the console sold elsewhere has one that checks a game
  for a mark ([`R1-22`][r122-legal]).
  A game must play without that program as a file, by the owner's decision.
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-legal]; [`R1-05`][r105-3rd]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Master System game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Master System.
- Given a test program with the mark the console sold outside Japan checks for, and no BIOS file from the player,
  when the player opens it, then it starts.
- Given a test program made for the Mark III, with no such mark, when the player opens it, then it starts.
- Given test programs that report the region of the console they run on, each made for a different region,
  when each is opened, then each reports the region it was made for.
- Given an empty file with a Master System game's name, when the player opens it,
  then no game starts and the message says the file is not a usable Master System game.
- Given the test requirements that apply to the Master System, when a release is checked,
  then the Master System meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- [`R1-22`][r122-rec] recommends running the player's BIOS for the console sold outside Japan,
  because no hardware test confirms the state that BIOS leaves behind.
  The owner decided on 2026-12-22 that no BIOS file may be needed.
- Which model is emulated is design; the note recommends none.
  A console's regional version is not a separate model here.
- Consoles of different regions run from different clocks ([`R1-05`][r105-3rd]).
  How a console keeps the timing of a game's region is for RQ2-20.
- Accessories are for RQ2-02 and RQ2-20.

## Change log

- 2026-12-22: first version.

[r105-3rd]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#third-generation-home-consoles
[r122-legal]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#legal-exposure
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
