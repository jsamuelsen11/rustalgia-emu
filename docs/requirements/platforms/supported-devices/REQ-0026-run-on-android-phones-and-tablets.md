---
id: REQ-0026
title: Run on Android phones and tablets
category: platforms
subcategory: supported-devices
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run on Android phones and tablets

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

Rustalgia must run on every Android phone and tablet that runs Android 8.1 or a later version on a 64-bit Arm
or a 64-bit x86 processor.

## Rationale

- Rustalgia targets phones ([`R6-01`][r601-crit]),
  and the research gives Android a program of its own ([`R3-09`][r309-imp]).
  The owner requires this host (decision of 2026-12-23).
- Android 8.1 is the floor the research recommends: the sound interface it favours exists from Android 8.0,
  and crashes there ([`R3-04`][r304-rec]; [`R3-04`][r304-audio]).
- Android 10 or earlier ran on about 11.7 % of active devices in October 2026
  (calculated from secondary figures, in [`R3-04`][r304-mem]).
  That a floor near the bottom of that range keeps most of those players is the project's reasoning;
  the note gives no share for each version.
- Google's store requires 64-bit support (read in part and not verified, in [`R3-04`][r304-native]).
  A 32-bit build would need a second recompiler and has too little address space, so the two 64-bit families suffice
  (inference, in [`R3-04`][r304-native]).
- Source: [`R3-04`][r304-rec]; [`R3-04`][r304-native]; [`R3-04`][r304-mem]; [`R3-09`][r309-imp]; [`R6-01`][r601-crit];
  the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a 64-bit Arm device that runs Android 8.1, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given a 64-bit x86 device or emulator that runs Android 8.1, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given a phone and a tablet that run the newest version released on the day a release is checked,
  when the player opens a game on each, then the game plays.
- Given the list of supported devices published with a release, when it is read,
  then it names Android 8.1 as the oldest version supported, and the two processor families.
- Given a device with only a 32-bit processor, or one that runs Android 8.0, when the player tries to install Rustalgia,
  then the install is refused or Rustalgia says the device is not supported, and it never stops without a message.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: the checks on Android's emulator can run now,
  and those on a phone need one the project lacks ([`R6-05`][r605-floors]).
  The first run of these checks on an Android phone confirms it.
- Nothing has been tried at the floor.
  One spike asks whether Android 8 to 15 behave as Android 16 did ([`R5-07`][s507-open]);
  that the other Android spikes also used only the Android 16 emulator is this file's reading of their reports.
- A program that lacks a device's processor family installs and then crashes
  (in [`R3-04`][r304-native]), which is why the last criterion allows a message in place of a refused install.
- The graphics a device must have is for RQ2-17.
  The research recommends a floor read from the graphics driver, never from the Android version ([`R3-05`][r305-rec]).
- A device may use memory pages of more than one size; [`REQ-0035`][req35] covers that.
- Television boxes and handheld gaming devices that run Android have requirements of their own in this folder.

## Change log

- 2026-12-23: first version.

[r304-audio]: ../../../research/topics/hosts/R3-04-android-platform.md#the-audio-stack-its-paths-and-device-latency
[r304-mem]: ../../../research/topics/hosts/R3-04-android-platform.md#memory-the-low-memory-killer-and-device-spread
[r304-native]: ../../../research/topics/hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-rec]: ../../../research/topics/hosts/R3-04-android-platform.md#recommendation
[r305-rec]: ../../../research/topics/hosts/R3-05-android-graphics.md#recommendation
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r601-crit]: ../../../research/topics/synthesis/R6-01-system-scope.md#the-criteria-and-how-each-is-rated
[r605-floors]: ../../../research/topics/synthesis/R6-05-exit-review.md#r6-02s-floors-that-no-run-has-checked
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req35]: REQ-0035-run-with-any-memory-page-size.md
[req41]: REQ-0041-publish-what-each-host-supports.md
[s507-open]: ../../../research/spikes/R5-07-toy-recompiler.md#open-questions
