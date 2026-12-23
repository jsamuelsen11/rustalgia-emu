---
id: REQ-0031
title: Run on televisions
category: platforms
subcategory: supported-devices
level: high
priority: could
status: provisional
date: 2026-12-23
---

# Run on televisions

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

Rustalgia could run on a television or a television box that runs Android TV on Android 8.1 or later,
or tvOS 17 or later, and be worked there with the television's remote control or a game controller alone.

## Rationale

- A television is where many consoles were played, and it reuses the two phone programs ([`R3-12`][r312-opt3]).
- The research ranks televisions third among the hosts beyond the required four, after the Mac
  and the handhelds ([`R3-12`][r312-rec]).
- Google requires that a television program can always be worked with a remote's direction pad,
  and its television store hides a program with no television entry ([`R3-12`][r312-tv]).
- Source: [`R3-12`][r312-rec]; [`R3-12`][r312-tv]; [`R3-12`][r312-opt3]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a device that runs Android TV, when the player looks at its list of television programs,
  then Rustalgia is in it, and it starts from there.
- Given a device that runs Android TV or tvOS and a game controller, when the player opens a game, then the game plays.
- Given such a device and only its remote control, when the player chooses a game, changes a setting, and quits,
  then each step succeeds.
- Given such a device, only its remote control, and a game that needs more controls than the remote has,
  when the player opens the game, then Rustalgia says a game controller is needed.
- Given the list of supported devices published with a release, when it is read,
  then it names the oldest version of Android TV and of tvOS supported.

## Dependencies

- Needs [`REQ-0026`][req26]: a device that runs Android TV keeps that requirement's floor.
- Needs [`REQ-0001`][req1]: what it means to play a game.
- Needs [`REQ-0041`][req41]: the published list these criteria read.

## Notes

- Proposed as `provisional`: the first television build confirms it,
  first on Android's television emulator and then on a device ([`R6-05`][r605-rec]).
  The tvOS half needs an Apple TV and a Mac; no note records that the project has an Apple TV,
  so that half may mean obtaining one.
- No note names the oldest tvOS to support. tvOS 17 is a first figure, chosen to match [`REQ-0025`][req25];
  the first television build confirms it or replaces it.
- A risk: one line of Google's television rules says a program "must support both 32- and 64-bit architectures",
  which the research reads as a drafting slip (inference, in [`R3-12`][r312-tv]).
  If Google means it, the 64-bit floor of [`REQ-0026`][req26] cannot hold for a television build.
- The research found no way for a tvOS program to make code at run time
  (searched, in [`R3-01`][r301-mem]), so a console that needs it is left out there, as [`REQ-0039`][req39] allows.
- An Apple television may clear what a program stores ([`R3-12`][r312-tv]);
  what Rustalgia must do about that is for the requirements on what one such host needs alone.
- The memory a television build may use, and the consoles a build for a small television carries,
  are for the floors of this category.
- Televisions that run another system, among them Fire TV and those of Samsung and LG, are not part of this requirement;
  W-05 of the [requirements roadmap][roadmap-wait] holds them.
- The general rule that every control is reached with a controller is for RQ2-07.

## Change log

- 2026-12-23: first version.

[r301-mem]: ../../../research/topics/hosts/R3-01-ios-execution.md#who-may-hold-executable-memory-on-apple-systems
[r312-opt3]: ../../../research/topics/hosts/R3-12-other-hosts.md#3-android-tv-and-tvos-through-the-phone-shells
[r312-rec]: ../../../research/topics/hosts/R3-12-other-hosts.md#recommendation
[r312-tv]: ../../../research/topics/hosts/R3-12-other-hosts.md#televisions-apple-tv-android-tv-and-fire-tv
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req25]: REQ-0025-run-on-iphone-and-ipad.md
[req26]: REQ-0026-run-on-android-phones-and-tablets.md
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req41]: REQ-0041-publish-what-each-host-supports.md
[roadmap-wait]: ../../../roadmap/requirements.md#requirements-that-wait-for-a-decision
