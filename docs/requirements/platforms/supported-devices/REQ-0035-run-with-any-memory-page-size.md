---
id: REQ-0035
title: Run with any memory page size
category: platforms
subcategory: supported-devices
level: low
priority: must
status: approved
date: 2026-12-23
---

# Run with any memory page size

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

Rustalgia must run on a host whatever size of memory page the host uses, with 4 KiB and 16 KiB among them.
A memory page is the unit in which a system hands memory to a program.

## Rationale

- Since Android 15 a device may use 16 KiB pages,
  and from 2027-02-01 Google's store refuses an update of a program for Android 15 or later
  that does not support them ([`R3-04`][r304-native]).
- An emulator is exposed more than most programs: the fast ways to map a console's memory, and to make code at run time,
  work in whole pages (inference, in [`R3-04`][r304-native]).
- Source: [`R3-04`][r304-native].

## Acceptance criteria

- Given an Android device or emulator that uses 16 KiB pages, when the player opens a game, then the game plays.
- Given an Android device or emulator that uses 4 KiB pages, when the player opens the same game, then the game plays.
- Given Rustalgia's Android package, when the system's own tool checks how its code is laid out for 16 KiB pages,
  then the tool reports no fault.
- Given a host that uses a page size other than these two, when Rustalgia starts, then a game plays,
  or Rustalgia stops with a message that names the page size.

## Dependencies

- Serves [`REQ-0026`][req26]: an Android device may use either page size.
- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- Not proposed as `provisional`: the checks need only Android's emulator,
  which the research plans to run with 16 KiB pages ([`R3-04`][r304-imp]).
  A spike has run the layout check on a built package
  (tested locally, in [`R5-01`][s501-res]); no run on a 16 KiB system is recorded yet.

## Change log

- 2026-12-23: first version.

[r304-imp]: ../../../research/topics/hosts/R3-04-android-platform.md#implications-for-rustalgia
[r304-native]: ../../../research/topics/hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req26]: REQ-0026-run-on-android-phones-and-tablets.md
[s501-res]: ../../../research/spikes/R5-01-mobile-shells.md#results
