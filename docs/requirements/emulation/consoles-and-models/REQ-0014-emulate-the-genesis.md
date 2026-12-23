---
id: REQ-0014
title: Emulate the Genesis
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the Genesis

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

Rustalgia must emulate the Genesis, as one model, and play a game made for it, or for the Mega Drive, in any region.

## Rationale

- The owner requires the Genesis (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- The Mega Drive is the same console under its other name ([`R1-05`][r105-4th]).
- Consoles of different regions run from different clocks ([`R1-22`][r122-acc]),
  so a game must find the console of the region it was made for.
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-hard]; [`R1-22`][r122-acc]; [`R1-05`][r105-4th]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a Genesis game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program that reports which model it runs on, when it runs with any game's settings,
  then it reports the same one model of the Genesis.
- Given test programs that report the region of the console they run on, each made for a different region,
  when each is opened, then each reports the region it was made for.
- Given an empty file with a Genesis game's name, when the player opens it,
  then no game starts and the message says the file is not a usable Genesis game.
- Given the test requirements that apply to the Genesis, when a release is checked, then the Genesis meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- The model recommended is the first, Model 1.
  One processor instruction behaves differently on Model 3,
  and a game depends on the earlier behaviour ([`R1-22`][r122-hard]).
  Which model is emulated is design.
  A console's regional version is not a separate model here.
- [`R1-22`][r122-rec] finds that the console needs no start-up file.
- The Sega CD and the 32X are consoles of their own, covered by [`REQ-0002`][req2].
- How a console keeps the timing of a game's region is for RQ2-20.
- The chip inside one cartridge ([`R1-22`][r122-hard]), and accessories, are for RQ2-02 and RQ2-20.

## Change log

- 2026-12-22: first version.

[r105-4th]: ../../../research/topics/systems/overview/R1-05-catalogue-8-and-16-bit.md#fourth-generation-home-consoles
[r122-acc]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#accuracy-focused-genesis-emulators
[r122-hard]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req2]: REQ-0002-join-a-console-to-another.md
