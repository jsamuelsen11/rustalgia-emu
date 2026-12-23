---
id: REQ-0039
title: Offer every console on every host
category: platforms
subcategory: same-on-every-host
level: high
priority: must
status: approved
date: 2026-12-23
---

# Offer every console on every host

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

Rustalgia must offer every console it emulates on every [host][g-host] it runs on,
except a console that a requirement leaves out of a host or that a named rule or limit of the host prevents.

## Rationale

- A player who reads that Rustalgia emulates a console expects it on their device.
  Without this rule a host could carry a few consoles and still count as supported.
- Some exceptions are forced.
  The research found no way for an emulator on an iPhone, an iPad, or an Apple television to make code at run time
  (inference for the first two, searched for the third, in [`R3-01`][r301-mem]),
  and two of Rustalgia's consoles, the GameCube and the PS2, fall below what can run there without it
  (inference, from a calculated table, in [`R3-01`][r301-budget]).
  A 1 GB television has too little memory for the 3DS, and perhaps for the PSP (estimated, in [`R6-02`][r602-waves]).
- The research has each console say whether it needs code made at run time, and leaves it out of a build
  that has none ([`R6-03`][r603-c5]).
- Source: [`R6-03`][r603-c5]; [`R3-01`][r301-mem]; [`R3-01`][r301-budget]; [`R6-02`][r602-waves];
  the project's judgement.

## Acceptance criteria

- Given a build for each host, when its list of consoles is compared with the consoles Rustalgia emulates,
  then every console is in the list or among that host's exceptions in the list [`REQ-0041`][req41] publishes.
- Given an exception, when its reason is checked, then the reason is a requirement that leaves the console out,
  or a rule or limit of the host that is named.
- Given a host with no exception for a console, when the player opens a game of that console, then the game plays.
- Given a game of a console that the host does not offer, when the player opens it,
  then Rustalgia names the console and says this device does not offer it.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: where each exception is published.

## Notes

- Not proposed as `provisional`: the comparison of lists needs no device.
  That each listed console plays on a host is checked under that host's own requirement.
- No seed and no owner's decision asks for this; it is listed for the owner in the pull request that adds it.
- ADR 0013 also holds that a console which needs a recompiler is not offered where the host has none.
- The requirements that leave a console out are written by other parts of the work:
  the consoles of a small television build in this category, and the consoles of an iPhone store build in RQ2-14.
- A limit of a host includes its memory and the speed its rules allow;
  a console that cannot meet this category's speed floor on a host for such a reason is an exception there.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[r301-budget]: ../../../research/topics/hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r301-mem]: ../../../research/topics/hosts/R3-01-ios-execution.md#who-may-hold-executable-memory-on-apple-systems
[r602-waves]: ../../../research/topics/synthesis/R6-02-quality-targets.md#what-each-wave-asks-of-memory
[r603-c5]: ../../../research/topics/synthesis/R6-03-early-decisions.md#candidate-5-the-execution-engines-seam
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: ../supported-devices/REQ-0041-publish-what-each-host-supports.md
