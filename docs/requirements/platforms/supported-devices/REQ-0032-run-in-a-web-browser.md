---
id: REQ-0032
title: Run in a web browser
category: platforms
subcategory: supported-devices
level: high
priority: could
status: provisional
date: 2026-12-23
---

# Run in a web browser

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

Rustalgia could run in a web browser with nothing installed: in the current release of Chrome, Firefox,
and Safari on a computer, of Safari on an iPhone, and of Chrome on an Android phone.

## Rationale

- A page reaches players with no store review, and reaches an iPhone through its browser ([`R3-12`][r312-opt2]).
- The research ranks a web build fourth among the hosts beyond the required four, and
  for the lighter consoles ([`R3-12`][r312-rec]).
- The browsers differ in what they offer, so a build made for one alone would leave players out.
  No release note of Firefox that was read shows its newer graphics interface, WebGPU, on Linux or Android
  (searched, in [`R3-12`][r312-gfx]), and Safari has no memory beyond 4 GiB ([`R3-12`][r312-threads]).
- Source: [`R3-12`][r312-rec]; [`R3-12`][r312-opt2]; [`R3-12`][r312-gfx]; [`R3-12`][r312-threads];
  the owner's decision of 2026-12-23.

## Acceptance criteria

- Given the current release of each of the three browsers on a computer,
  when the player opens Rustalgia's page and chooses a game file from the computer, then the game plays.
- Given the current release of Safari on an iPhone and of Chrome on an Android phone,
  when the player opens the page and chooses a game file, then the game plays.
- Given a browser that offers no WebGPU, when a game plays, then its picture is shown.
- Given a browser set to make no machine code from a page's program, when the player opens a game, then the game starts,
  or Rustalgia says why it cannot.
- Given a browser older than the ones named, when the player opens the page, then Rustalgia runs,
  or the page says which browsers are supported.

## Dependencies

- Needs [`REQ-0001`][req1]: what it means to play a game.

## Notes

- Proposed as `provisional`: "the current release" is a first figure, since no note names browser versions.
  The first web build confirms it or replaces it with versions.
- A browser limits how code can be made at run time ([`R3-12`][r312-gfx]).
  A console that such a limit keeps from full speed may be left out of a web build, as [`REQ-0039`][req39] allows.
- That a browser may refuse to make machine code is recorded of one browser's security mode ([`R3-12`][r312-gfx]).
- The memory a web build may use is for the floors of this category,
  and where a web build keeps saves is for the requirements on what one such host needs alone.
- A web build hosts no game and no firmware ([`R3-12`][r312-imp]); RQ1-03 holds that limit.
- Televisions reached only through their browser are not part of this requirement;
  W-05 of the [requirements roadmap][roadmap-wait] holds them.

## Change log

- 2026-12-23: first version.

[r312-gfx]: ../../../research/topics/hosts/R3-12-other-hosts.md#the-web-graphics-audio-files-and-generated-code
[r312-imp]: ../../../research/topics/hosts/R3-12-other-hosts.md#implications-for-rustalgia
[r312-opt2]: ../../../research/topics/hosts/R3-12-other-hosts.md#2-a-web-build
[r312-rec]: ../../../research/topics/hosts/R3-12-other-hosts.md#recommendation
[r312-threads]: ../../../research/topics/hosts/R3-12-other-hosts.md#the-web-threads-isolation-and-webassembly-features
[req1]: ../../emulation/consoles-and-models/REQ-0001-play-a-game-with-no-set-up.md
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[roadmap-wait]: ../../../roadmap/requirements.md#requirements-that-wait-for-a-decision
