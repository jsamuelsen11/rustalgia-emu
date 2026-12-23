---
id: REQ-0028
title: Run on Linux
category: platforms
subcategory: supported-devices
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Run on Linux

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

Rustalgia must run on every computer with a 64-bit x86
or a 64-bit Arm processor whose Linux distribution provides Flatpak 1.16 or a later version in its own packages,
in a Wayland session and in an X11 session.
Wayland and X11 are the two systems a Linux desktop uses to put windows on the screen,
and Flatpak is a way of installing programs that most distributions carry.

## Rationale

- The research gives Windows and Linux one shared program ([`R3-09`][r309-imp]); the owner requires both hosts
  (decision of 2026-12-23).
- The two largest desktops now default to Wayland-only sessions ([`R3-07`][r307-wayland]).
  The research recommends X11 as a fallback for older programs' windows and for smaller desktops,
  without having checked which of those still start X11 ([`R3-07`][r307-rec]; [`R3-07`][r307-wayland]).
- All six emulators the note studied publish builds for both processor families (observed, in [`R3-07`][r307-flathub]).
- No note names the oldest distribution to support.
  Flatpak 1.16 is the version the main Linux store's checker asks a program to declare when it uses Flatpak's permission
  for game controllers ([`R3-07`][r307-rules]), so it marks how old a distribution may be.
- Source: [`R3-07`][r307-rec]; [`R3-07`][r307-wayland]; [`R3-07`][r307-flathub]; [`R3-07`][r307-rules];
  [`R3-09`][r309-imp]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a 64-bit x86 computer in a Wayland session, on a distribution whose own packages provide Flatpak 1.16,
  when the player installs Rustalgia and opens a game, then the game plays.
- Given the same computer in an X11 session, when the player opens a game, then the game plays.
- Given a 64-bit Arm computer on such a distribution, when the player installs Rustalgia and opens a game,
  then the game plays.
- Given the list of supported devices published with a release, when it is read,
  then it names Flatpak 1.16 as the measure of the oldest distribution supported, and the two processor families.
- Given a session that offers neither Wayland nor X11, when the player starts Rustalgia,
  then it stops with a message that says which is needed.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: the Flatpak version is a first figure, and no note tests it.
  The first Linux build, run on a distribution at that version, confirms it or replaces it.
- The Flatpak version measures a distribution's age.
  It does not say how Rustalgia is packaged; that is for RQ2-14.
- The graphics a computer must have is for RQ2-17.
- A handheld gaming device that runs Linux has a requirement of its own in this folder.
  Linux systems made for small Arm handhelds are not part of this requirement;
  W-05 of the [requirements roadmap][roadmap-wait] holds them.

## Change log

- 2026-12-23: first version.

[r307-flathub]: ../../../research/topics/hosts/R3-07-linux-platform.md#flathub-as-the-studied-emulators-use-it
[r307-rec]: ../../../research/topics/hosts/R3-07-linux-platform.md#recommendation
[r307-rules]: ../../../research/topics/hosts/R3-07-linux-platform.md#flathubs-rules-and-the-flatpak-sandbox
[r307-wayland]: ../../../research/topics/hosts/R3-07-linux-platform.md#wayland-is-now-the-default-session
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req41]: REQ-0041-publish-what-each-host-supports.md
[roadmap-wait]: ../../../roadmap/requirements.md#requirements-that-wait-for-a-decision
