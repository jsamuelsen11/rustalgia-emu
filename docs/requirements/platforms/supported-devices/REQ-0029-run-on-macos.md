---
id: REQ-0029
title: Run on macOS
category: platforms
subcategory: supported-devices
level: high
priority: should
status: provisional
date: 2026-12-23
---

# Run on macOS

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

Rustalgia should run on every Mac with an Apple processor that runs macOS 12 or a later version.

## Rationale

- Of the hosts beyond the four required ones, the Mac costs least for what it gives:
  it uses the same program as Windows and Linux, and it may make code at run time ([`R3-12`][r312-rec]).
- Macs with Intel processors are left out. macOS 27 runs on Apple processors only,
  and macOS 26 is the last version for Intel Macs (inference, in [`R3-12`][r312-mac]).
- No note names the oldest macOS to support. macOS 12 is the oldest version the current build tools can build for
  (observed, in [`R3-12`][r312-mac]).
- Source: [`R3-12`][r312-rec]; [`R3-12`][r312-mac]; [`R3-09`][r309-imp]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a Mac with an Apple processor that runs macOS 12, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given such a Mac that runs the newest macOS released on the day a release is checked, when the player opens a game,
  then the game plays.
- Given the list of supported devices published with a release, when it is read,
  then it names macOS 12 as the oldest version supported, and Apple processors only.
- Given a Mac with an Intel processor, when the player tries to start Rustalgia, then it does not start,
  and the system or Rustalgia says the Mac is not supported.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: macOS 12 is a first figure,
  and the research put off every run that needs a Mac to the first phone build ([`R6-05`][r605-rec]).
  The first run of these checks on a Mac confirms it or replaces it.
- An iPad build of Rustalgia that a Mac can also run is not what this requirement asks for;
  the research keeps it as an alternative ([`R3-12`][r312-opt1]).
- How a Mac build is signed and checked by Apple is for RQ2-10.

## Change log

- 2026-12-23: first version.

[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r312-mac]: ../../../research/topics/hosts/R3-12-other-hosts.md#macos-apple-silicon-rosetta-and-the-toolchain
[r312-opt1]: ../../../research/topics/hosts/R3-12-other-hosts.md#1-macos-through-the-desktop-frontend
[r312-rec]: ../../../research/topics/hosts/R3-12-other-hosts.md#recommendation
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: REQ-0041-publish-what-each-host-supports.md
