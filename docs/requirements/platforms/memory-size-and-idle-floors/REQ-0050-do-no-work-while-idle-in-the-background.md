---
id: REQ-0050
title: Do no work while idle in the background
category: platforms
subcategory: memory-size-and-idle-floors
seeds: [Q-16]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Do no work while idle in the background

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must do no work while idle in the background on a phone or a tablet: it must not keep the device awake,
and must make no network request.

## Rationale

- A program that works unseen drains a battery the player expects it to leave alone.
- Google's store counts a program as keeping a phone awake too much at two hours or more in a day, from the background,
  in more than 5 % of sessions over 28 days ([`R6-02`][r602-heat]).
- The owner adopted the floor on 2026-12-14 ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-heat].

## Acceptance criteria

- Given an Android phone with Rustalgia in the background and no game open, when an hour passes,
  then the system's battery record shows no time in which Rustalgia kept the phone awake.
- Given an iPhone in the same state, when an hour passes,
  then the system's energy record shows no time in which Rustalgia ran.
- Given either phone over the same hour, when the network record is read, then Rustalgia made no request.
- Given a game paused and Rustalgia sent to the background, when an hour passes, then the same results hold.
- Given a record that shows one request or one wake from the background, when the release is checked,
  then the check fails.

## Notes

- Proposed as `provisional`: the record comes from a phone,
  and the project has no test phones yet ([`R6-02`][r602-rec]).
  The first run on an Android phone and an iPhone confirms it.
- Idle means the player has asked for nothing that must go on while Rustalgia is off the screen.
  What Rustalgia does when it leaves the screen, and whether a game may go on there, is for RQ2-13;
  what may use the network is for RQ1-04.
- The aim beside this floor is 15 minutes of play without the phone slowing itself from heat ([`R6-02`][r602-rec]);
  what Rustalgia does as a phone heats is for RQ2-13.
- The seed named Android's "partial wake lock"; the statement says the same of any phone.

## Change log

- 2026-12-23: first version.

[r602-heat]: ../../../research/topics/synthesis/R6-02-quality-targets.md#battery-and-heat
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
