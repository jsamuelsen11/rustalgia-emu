---
id: REQ-0040
title: Offer every feature on every host
category: platforms
subcategory: same-on-every-host
seeds: [A-24]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Offer every feature on every host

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

Rustalgia must offer every feature it has on every [host][g-host],
except a feature that a named rule or limit of the host prevents.

## Rationale

- A player who learns Rustalgia on one device should find the same abilities on another.
- An emulator that keeps features in a separate program for each system sees those programs drift apart
  (a lead, in [`R3-09`][r309-desk]).
- The research answers by making a feature once, in the part every host shares ([`R6-03`][r603-c6]),
  and leaves to each host only what its system demands ([`R3-09`][r309-imp]).
- Some features cannot exist everywhere: an iPad has no haptic hardware ([`R3-02`][r302-touch]),
  and one studied emulator cannot save screenshots or recordings in a browser ([`R3-12`][r312-gfx]).
- Source: [`R6-03`][r603-c6]; [`R3-09`][r309-imp]; [`R3-09`][r309-desk]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given the list of features published with a release, when each host is checked against it,
  then every feature works on that host or is among that host's exceptions in the list [`REQ-0041`][req41] publishes.
- Given an exception, when its reason is checked,
  then it names the hardware the host lacks or the rule of the host that prevents the feature.
- Given a feature that exists on one host only, when the exceptions are read,
  then every other host has an exception for it.
- Given a feature a host cannot provide, when the player looks for it there,
  then it is absent or marked as not available on this device, and choosing it never fails without a message.

## Dependencies

- Needs [`REQ-0041`][req41]: where the features and each exception are published.

## Notes

- Proposed as `provisional`: the check on the phone hosts needs both phones and a Mac,
  which come with the first phone build ([`R6-05`][r605-rec]).
  The first run of the feature list on an iPhone, an Android phone, and a computer confirms it.
- This rewrites seed A-24, and raises it from `low` to `high`.
  The seed named which part of the program holds emulation, states, settings, pacing, input mapping, rendering,
  and mixing, and what a phone's own program may hold.
  That is a choice of design, which ADR 0018 holds; the need behind it is that no host falls behind.
  The owner chose on 2026-12-23 to write the need.
- A feature is something a player can do or turn on, as the published list of features names it.
- A rule of a host includes the interface of a libretro frontend,
  which carries less than Rustalgia's own ([`REQ-0033`][req33]).
- [`REQ-0037`][req37] holds the rule for settings, and [`REQ-0039`][req39] the rule for consoles.
- How a feature looks may differ by host; which interface each host has is design.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[r302-touch]: ../../../research/topics/hosts/R3-02-ios-platform.md#controllers-touch-and-haptics
[r309-desk]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#what-one-desktop-layer-saved-and-what-it-cost
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r312-gfx]: ../../../research/topics/hosts/R3-12-other-hosts.md#the-web-graphics-audio-files-and-generated-code
[r603-c6]: ../../../research/topics/synthesis/R6-03-early-decisions.md#candidate-6-host-layering
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req33]: ../supported-devices/REQ-0033-run-as-a-core-in-a-libretro-frontend.md
[req37]: REQ-0037-give-every-emulation-setting-the-same-meaning.md
[req39]: REQ-0039-offer-every-console-on-every-host.md
[req41]: ../supported-devices/REQ-0041-publish-what-each-host-supports.md
