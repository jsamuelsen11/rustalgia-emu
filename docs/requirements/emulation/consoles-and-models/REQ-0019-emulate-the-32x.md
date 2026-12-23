---
id: REQ-0019
title: Emulate the 32X
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Emulate the 32X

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

Rustalgia must emulate the 32X, as one model, joined to the Genesis, and play a game made for it in any region.

## Rationale

- The owner requires the 32X (the owner's decision of 2026-12-22); [`R6-01`][r601-value] lists it.
- One model is emulated, because what matters is that games play (the owner's decision).
- It is an add-on with two processors of its own, and its games need the Genesis beneath it ([`R6-01`][r601-needs]).
- Some of its games come on a disc, and emulators run them with the Sega CD joined as well ([`R1-22`][r122-acc]);
  that such games need the Sega CD is from memory.
- Source: [`R1-22`][r122-rec]; [`R1-22`][r122-acc]; [`R2-12`][r212-rec]; [`R6-01`][r601-needs]; [`R6-01`][r601-value];
  the owner's decision of 2026-12-22.

## Acceptance criteria

- Given a 32X game file, when the player opens it, then it plays, as [`REQ-0001`][req1] defines.
- Given a test program on a disc image that looks for both the 32X and the Sega CD, when the player opens it,
  then it finds both, and the player joins nothing by hand.
- Given test programs made for consoles of different regions, when each is opened, then each starts,
  and the player is not asked for a region.
- Given an empty file with a 32X game's name, when the player opens it,
  then no game starts and the message says the file is not a usable 32X game.
- Given the test requirements that apply to the 32X, when a release is checked, then the 32X meets every one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0002`][req2]: it runs joined to the Genesis.
- Needs [`REQ-0014`][req14]: the Genesis it is joined to.
- Needs [`REQ-0003`][req3]: some of its games come on discs.
- Needs [`REQ-0018`][req18]: those games use the Sega CD.

## Notes

- [`R2-12`][r212-rec] puts the 32X among the consoles Rustalgia starts with its own services.
- [`R1-22`][r122-rec] names no models of the 32X and is silent on its regions; which model is emulated is design;
  no check of the model is given.
  That consoles of different regions exist is from memory.

## Change log

- 2026-12-22: first version.

[r122-acc]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#accuracy-focused-genesis-emulators
[r122-rec]: ../../../research/topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[r212-rec]: ../../../research/topics/techniques/R2-12-firmware.md#recommendation
[r601-needs]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-each-system-needs
[r601-value]: ../../../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[req1]: REQ-0001-play-a-game-with-no-set-up.md
[req14]: REQ-0014-emulate-the-genesis.md
[req18]: REQ-0018-emulate-the-sega-cd.md
[req2]: REQ-0002-join-a-console-to-another.md
[req3]: REQ-0003-play-a-game-from-a-disc.md
