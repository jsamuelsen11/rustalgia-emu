---
id: REQ-0034
title: Run on every processor of a supported device
category: platforms
subcategory: supported-devices
level: high
priority: must
status: approved
date: 2026-12-23
---

# Run on every processor of a supported device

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

Rustalgia must run on every processor a supported device may have,
and must need no instruction beyond those of the oldest processor its host's system runs on.

## Rationale

- A store sends one build to every device of a processor family, old and new,
  so a build that needs a newer instruction fails on an older device (inference, in [`R4-09`][r409-cpu]).
- Android's baseline for 64-bit Arm is the first version of that family, Armv8.0,
  and for 64-bit x86 the level called x86-64-v2.
  Its guide asks a program to look for newer x86 instructions as it runs, and to do without them where they are missing;
  the same follows for Arm (inference, in [`R3-04`][r304-native]).
- The research recommends the default processor on every host, with faster paths chosen
  as the program runs ([`R4-09`][r409-rec]).
- Source: [`R4-09`][r409-rec]; [`R4-09`][r409-cpu]; [`R3-04`][r304-native].

## Acceptance criteria

- Given a processor, real or emulated, that has only the instructions of its host's baseline,
  when the player opens a game on each required host, then the game plays.
- Given the same processor, when Rustalgia's whole test suite runs,
  then no test ends on an instruction the processor lacks.
- Given a processor with newer instructions, when the player opens the same game, then the game plays.
- Given a processor that lacks an instruction one of Rustalgia's faster paths uses, when that path would be taken,
  then Rustalgia takes a path the processor can run, and it does not stop.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- Not proposed as `provisional`: an emulated processor limited to the baseline can run these checks on a computer.
- The baseline of a host is its system's own, not a figure of Rustalgia's.
  The research names it for Android ([`R3-04`][r304-native]).
  For the other hosts no note names it, and this file takes it to be the first version of the processor family,
  which is what a build targets when nothing else is asked ([`R4-09`][r409-cpu]).
  The list that [`REQ-0041`][req41] publishes names the baseline of each host.
- That a faster path gives the same result as a slower one is for RQ2-01.

## Change log

- 2026-12-23: first version.

[r304-native]: ../../../research/topics/hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r409-cpu]: ../../../research/topics/rust-stack/R4-09-performance.md#target-cpus-profile-guided-optimisation-allocators-and-size
[r409-rec]: ../../../research/topics/rust-stack/R4-09-performance.md#recommendation
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: REQ-0041-publish-what-each-host-supports.md
