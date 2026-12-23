---
id: REQ-0030
title: Run on handheld gaming devices
category: platforms
subcategory: supported-devices
level: high
priority: should
status: provisional
date: 2026-12-23
---

# Run on handheld gaming devices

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

Rustalgia should let a player do everything it offers with a handheld gaming device's own controls and screen alone,
on a device that runs a SteamOS-class system, Windows 11, or Android.
A SteamOS-class system is a Linux system that starts in Steam's game mode, such as SteamOS or Bazzite.

## Rationale

- SteamOS and Bazzite gave 47 to 71 % of one month's installs from the main Linux store
  for five of six studied emulators (calculated), so handhelds are a main audience of that store for emulators
  (inference, in [`R3-07`][r307-flathub]).
- A handheld has no keyboard or mouse, and in game mode one program fills the screen.
  One studied emulator's settings cannot be reached there, because game mode does not show its pop-up windows
  (observed, in [`R3-07`][r307-deck]).
- The maker of Windows asks that a handheld's default set-up give full play with the controller alone,
  with no setting changed, and that nothing essential sit on the controller's system button
  (observed, in [`R3-12`][r312-hh]).
- The same work serves televisions, so the research ranks it second among the hosts beyond the required four
  ([`R3-12`][r312-rec]).
- Source: [`R3-07`][r307-rec]; [`R3-07`][r307-deck]; [`R3-07`][r307-flathub]; [`R3-12`][r312-rec]; [`R3-12`][r312-hh];
  the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a game mode session of a SteamOS-class system,
  when the player uses only the device's controls to start Rustalgia, choose a game, play, save a state,
  change a setting, and quit, then each step succeeds.
- Given the same session, when Rustalgia shows a menu, a message, or a file chooser, then it is visible,
  and the device's controls work it.
- Given the same session, with the system presenting the device's controls as a second, virtual controller,
  when the player presses a control once, then Rustalgia registers it once.
- Given a handheld that runs Windows 11, with every setting at its default, when the player starts Rustalgia,
  then it fills the screen, and the device's controls work it and play a game.
- Given a handheld that runs Android, when the player starts a game, then the device's controls play it,
  and no touch control is drawn over the picture.
- Given any of the three, when the player goes through every action Rustalgia offers,
  then none needs the controller's system button, a keyboard, a mouse, or a touch.
- Given a session in which Rustalgia may not change the screen's size or rate, when a game starts,
  then it plays at the session's size and rate, and no error is shown.

## Dependencies

- Needs [`REQ-0027`][req27], [`REQ-0028`][req28], and [`REQ-0026`][req26]: a handheld is first a device of its system,
  within that system's floor.

## Notes

- Proposed as `provisional`: every check on a device needs a handheld, the project has none,
  and the owner does not plan to buy one (the owner's decision of 2026-12-23).
  It stays `provisional` until these checks run on a handheld of each of the three kinds, owned or borrowed.
- Until then a Linux computer can stand in for part of it:
  the research asks for runs inside the program that draws game mode, with the system's controller layer on
  and off ([`R3-07`][r307-imp]).
  No such run has been made.
- The general rule that every control is reached with a controller is for RQ2-07;
  this requirement holds what a handheld adds to it.
- Entering text with a controller is for RQ2-04, and the use of a handheld's second screen for RQ2-17.
- Small Arm handhelds whose Linux system builds its own programs are not part of this requirement;
  W-05 of the [requirements roadmap][roadmap-wait] holds them.

## Change log

- 2026-12-23: first version.

[r307-deck]: ../../../research/topics/hosts/R3-07-linux-platform.md#steam-deck-steamos-and-gamescope
[r307-flathub]: ../../../research/topics/hosts/R3-07-linux-platform.md#flathub-as-the-studied-emulators-use-it
[r307-imp]: ../../../research/topics/hosts/R3-07-linux-platform.md#implications-for-rustalgia
[r307-rec]: ../../../research/topics/hosts/R3-07-linux-platform.md#recommendation
[r312-hh]: ../../../research/topics/hosts/R3-12-other-hosts.md#handheld-pcs-and-android-handhelds
[r312-rec]: ../../../research/topics/hosts/R3-12-other-hosts.md#recommendation
[req26]: REQ-0026-run-on-android-phones-and-tablets.md
[req27]: REQ-0027-run-on-windows.md
[req28]: REQ-0028-run-on-linux.md
[roadmap-wait]: ../../../roadmap/requirements.md#requirements-that-wait-for-a-decision
