---
id: REQ-0004
title: Show every screen of a console that has more than one
category: emulation
subcategory: consoles-and-models
level: high
priority: must
status: approved
date: 2026-12-22
---

# Show every screen of a console that has more than one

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

Rustalgia must show every screen of an emulated console at the same time, for a console that has more than one.

## Rationale

- The DS and the 3DS each have two screens ([`R3-12`][r312-dual]), and their games use both at once (from memory).
  A game with one screen hidden cannot be played.
- R6-01 lists two screens as a design that consoles share,
  so what every console shares must not assume one picture for one machine ([`R6-01`][r601-design]).
- Source: [`R6-01`][r601-design]; [`R3-12`][r312-dual].

## Acceptance criteria

- Given a test program that draws a different picture on each screen, when it runs, then each picture is visible,
  and each is the one drawn for that screen.
- Given a test program that changes both screens in the same frame, when it runs,
  then the two pictures shown together come from the same frame.
- Given a running test program with two screens, when the player takes a screenshot, then it holds both screens.
- Given a test program that switches one screen off, when it runs,
  then that screen shows nothing and the other is unchanged.
- Given a test program that draws to one screen only, when it runs,
  then the other screen shows what the console shows for a screen nothing has drawn to, and no error is raised.

## Dependencies

- Needs [`REQ-0001`][req1]: "show its picture" there means every screen.

## Notes

- How two screens are laid out on a host, and the use of a second display, are for RQ2-17.
- One console's own layouts are for RQ2-20, and touch on a screen is an accessory, for RQ2-02.

## Change log

- 2026-12-22: first version.

[r312-dual]: ../../../research/topics/hosts/R3-12-other-hosts.md#dual-screens-and-layout
[r601-design]: ../../../research/topics/synthesis/R6-01-system-scope.md#what-must-be-designed-before-the-first-system-and-which-system-tests-it
[req1]: REQ-0001-play-a-game-with-no-set-up.md
