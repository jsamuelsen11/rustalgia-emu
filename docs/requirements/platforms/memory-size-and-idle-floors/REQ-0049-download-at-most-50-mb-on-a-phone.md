---
id: REQ-0049
title: Download at most 50 MB on a phone
category: platforms
subcategory: memory-size-and-idle-floors
seeds: [Q-15]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Download at most 50 MB on a phone

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must take a download of at most 50 MB to install on any one phone.

## Rationale

- A small download installs on a slow or metered connection, and on a phone with little room.
- 50 MB sits above every shipped emulator the research recorded except RetroArch and Provenance,
  which bundle many emulators, and Delta, whose size the note does not explain;
  the aim sits within the range of four open emulators' packages (inference, in [`R6-02`][r602-rec]).
  The note's own figures run from 14.8 MB to 45.7 MB, and 239 MB for Delta ([`R6-02`][r602-size]).
- The owner set the floor on 2026-12-14 ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-size].

## Acceptance criteria

- Given the package Apple's store sends to an iPhone, for each size it reports by model, when it is read,
  then it is at most 50 MB.
- Given the package an Android phone of each processor family is sent, when its size is read, then it is at most 50 MB.
- Given a release with every console Rustalgia offers on that phone, when the sizes are read,
  then the limit still holds.
- Given a package of 50.1 MB for any one phone, when the release is checked, then the check fails.

## Notes

- Proposed as `provisional`: the size sent to one phone is known only from a build for the stores.
  The first phone build confirms it.
- The aim is 25 MB ([`R6-02`][r602-rec]).
- The size is the one a store sends to one device, not the size of everything uploaded.
- The seed says "phone".
  This file takes a tablet to have the phone's floor, since it is sent the same kind of package; a computer,
  a television, and a web build have none.

## Change log

- 2026-12-23: first version.

[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-size]: ../../../research/topics/synthesis/R6-02-quality-targets.md#binary-size
