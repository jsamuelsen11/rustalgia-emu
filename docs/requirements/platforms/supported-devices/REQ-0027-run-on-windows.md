---
id: REQ-0027
title: Run on Windows
category: platforms
subcategory: supported-devices
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run on Windows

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

Rustalgia must run on every computer that runs Windows 11, on a 64-bit x86 or a 64-bit Arm processor.

## Rationale

- The research gives Windows and Linux one shared program ([`R3-09`][r309-imp]); the owner requires both hosts
  (decision of 2026-12-23).
- Windows 11 is the floor because every Windows 11 computer has the graphics interface the research favours,
  Arm computers included (inference, in [`R3-08`][r308-armdrv]; [`R3-08`][r308-rec]).
  The note rests its facts on Windows 10 and 11 and names no floor ([`R3-08`][r308-scope]); the owner chose Windows 11.
- Arm computers are a real share of players: about 7.6 % of one emulator release's Windows downloads were for Arm
  (calculated, in [`R3-08`][r308-armdrv]).
- Source: [`R3-08`][r308-rec]; [`R3-08`][r308-armdrv]; [`R3-09`][r309-imp]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a 64-bit x86 computer that runs Windows 11, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given a 64-bit Arm computer that runs Windows 11, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given the list of supported devices published with a release, when it is read,
  then it names Windows 11 as the oldest version supported, and the two processor families.
- Given a computer that runs Windows 10, when the player starts Rustalgia,
  then it either runs or stops with a message that says Windows 11 is needed, and it never fails without one.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: the first run of these checks on a Windows 11 computer of each processor family confirms
  it.
  No note records that the project has either computer, so the Arm check may mean buying or borrowing one.
  The research records hosted Windows 11 Arm machines
  that could stand in, with no graphics hardware stated ([`R3-08`][r308-armdrv]).
- Whether the program for an Arm computer is made for Arm, or is an x86 program the system translates, is design.
  The research favours one made for Arm: no page of the system's maker
  that was read gives the cost of translation (searched), and an emulator that makes code of its own is the worst case
  (inference, in [`R3-08`][r308-prism]).
  The speed floors of this category bind either way.
- Windows 10 is left out by the owner's decision.
  The note is silent on when its maker stopped supporting it; that this was in October 2025 is from memory.
- The graphics a computer must have is for RQ2-17, and how Rustalgia is installed and signed for RQ2-10 and RQ2-14.
- A handheld gaming device that runs Windows has a requirement of its own in this folder.

## Change log

- 2026-12-23: first version.

[r308-armdrv]: ../../../research/topics/hosts/R3-08-windows-platform.md#arm64-drivers-generated-code-test-hardware-and-audience
[r308-prism]: ../../../research/topics/hosts/R3-08-windows-platform.md#arm64-prism-arm64ec-and-the-rust-target
[r308-rec]: ../../../research/topics/hosts/R3-08-windows-platform.md#recommendation
[r308-scope]: ../../../research/topics/hosts/R3-08-windows-platform.md#scope
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: REQ-0041-publish-what-each-host-supports.md
