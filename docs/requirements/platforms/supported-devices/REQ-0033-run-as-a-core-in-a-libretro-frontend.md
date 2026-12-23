---
id: REQ-0033
title: Run as a core in a libretro frontend
category: platforms
subcategory: supported-devices
level: high
priority: should
status: approved
date: 2026-12-23
---

# Run as a core in a libretro frontend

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

Rustalgia should be usable as a core by a frontend that follows the libretro interface,
and offer there every console that the frontend's own host allows.
A libretro frontend is another project's program that loads emulators through one shared interface.

## Rationale

- A libretro frontend reaches devices Rustalgia has no program for.
  The Linux systems of small handhelds take an emulator as a libretro core or as a program they build themselves
  (inference, in [`R3-07`][r307-arm]).
- The research recommends an interface of Rustalgia's own,
  with libretro as an adapter at its edge ([`R2-10`][r210-rec]), kept in the project and tested ([`R2-10`][r210-imp]).
- The libretro interface carries less than Rustalgia's own, so some features are lost there ([`R2-10`][r210-opt2]);
  a player should be able to see which.
- Source: [`R2-10`][r210-rec]; [`R2-10`][r210-imp]; [`R2-10`][r210-opt2]; [`R3-07`][r307-arm];
  the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a libretro frontend on a computer and Rustalgia's core,
  when the player opens a game of each emulated console in turn, then each plays.
- Given a game playing in the frontend, when the player saves a state with the frontend and loads it,
  then the game continues from the saved moment.
- Given the options the core gives the frontend,
  when they are compared with Rustalgia's settings that can change an emulated result,
  then each such setting is among the options, with the same choices.
- Given the list of features published with a release, when it is read,
  then it names each feature that is not available through a libretro frontend.
- Given a frontend that asks the core for something the core has not said it can do, when the request is made,
  then the core refuses it and the game keeps playing.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0039`][req39]: which consoles a host may leave out.
- Needs [`REQ-0041`][req41]: the published list of features.

## Notes

- Not proposed as `provisional`: the checks need only a computer and a libretro frontend.
- ADR 0018 also holds that a libretro frontend is another project's host, with its own store of options,
  and ADR 0021 lists the adapter.
- What a libretro frontend shows, and where it keeps saves, is that frontend's business and not Rustalgia's.
- [`REQ-0037`][req37] holds the rule on settings that can change an emulated result.

## Change log

- 2026-12-23: first version.

[r210-imp]: ../../../research/topics/techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r210-opt2]: ../../../research/topics/techniques/R2-10-core-and-frontend.md#2-a-rust-trait-contract-of-rustalgias-own-with-a-libretro-adapter
[r210-rec]: ../../../research/topics/techniques/R2-10-core-and-frontend.md#recommendation
[r307-arm]: ../../../research/topics/hosts/R3-07-linux-platform.md#arm-linux-handhelds-and-their-distributions
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req41]: REQ-0041-publish-what-each-host-supports.md
[req37]: ../same-on-every-host/REQ-0037-give-every-emulation-setting-the-same-meaning.md
