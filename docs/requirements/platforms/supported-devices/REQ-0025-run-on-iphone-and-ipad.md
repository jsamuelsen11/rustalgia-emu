---
id: REQ-0025
title: Run on iPhone and iPad
category: platforms
subcategory: supported-devices
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run on iPhone and iPad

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

Rustalgia must run on every iPhone and iPad that runs iOS or iPadOS 17 or a later version.

## Rationale

- Rustalgia targets phones ([`R6-01`][r601-crit]),
  and the research gives the iPhone and the iPad a program of their own ([`R3-09`][r309-imp]).
  The owner requires this host (decision of 2026-12-23).
- Version 17 is the floor the research recommends.
  It is the first with the input, display timing, and sync interfaces the note builds on.
  One emulator in Apple's store requires iOS 17.0 and another 17.4
  (inference, in [`R3-02`][r302-rec]; the versions are from the note's table, in [`R3-02`][r302-emus]).
- A stated floor lets a player know before installing whether their device is supported.
- Source: [`R3-02`][r302-rec]; [`R3-09`][r309-imp]; [`R6-01`][r601-crit]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given an iPhone that runs iOS 17, when the player installs Rustalgia and opens a game, then the game plays.
- Given an iPad that runs iPadOS 17, when the player installs Rustalgia and opens a game, then the game plays.
- Given an iPhone and an iPad that run the newest version released on the day a release is checked,
  when the player opens a game on each, then the game plays.
- Given the list of supported devices published with a release, when it is read,
  then it names iOS 17 and iPadOS 17 as the oldest versions supported.
- Given a device that runs iOS 16, when the player tries to install Rustalgia, then the install is refused,
  and nothing of Rustalgia runs.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: the checks need an iPhone, an iPad, and a Mac to build for them.
  The research put off every run that needs an iPhone and a Mac to the first phone build ([`R6-05`][r605-rec]);
  no note records an iPad.
  The first run of these checks on an iPhone and an iPad confirms it.
- The graphics a device must have is for RQ2-17.
  The research sets its renderer's floor at the graphics family of the A13 chip ([`R3-02`][r302-rec]),
  and did not read which devices run iOS 17 ([`R3-02`][r302-dev]); that some have an older chip is from memory.
  If RQ2-17 sets a floor that leaves such a device out, this statement is changed to name that floor.
- Which consoles a build for Apple's store carries is for RQ2-14, and the app's life cycle for RQ2-13.

## Change log

- 2026-12-23: first version.

[r302-emus]: ../../../research/topics/hosts/R3-02-ios-platform.md#what-the-ios-emulators-do
[r302-rec]: ../../../research/topics/hosts/R3-02-ios-platform.md#recommendation
[r302-dev]: ../../../research/topics/hosts/R3-02-ios-platform.md#devices-the-rust-toolchain-and-packaging
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r601-crit]: ../../../research/topics/synthesis/R6-01-system-scope.md#the-criteria-and-how-each-is-rated
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: REQ-0041-publish-what-each-host-supports.md
