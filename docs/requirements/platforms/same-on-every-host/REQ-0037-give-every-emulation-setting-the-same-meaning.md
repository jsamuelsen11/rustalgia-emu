---
id: REQ-0037
title: Give every emulation setting the same meaning on every host
category: platforms
subcategory: same-on-every-host
seeds: [A-23]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Give every emulation setting the same meaning on every host

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must offer every setting that changes emulation on every [host][g-host]
that offers the console the setting belongs to, with the same choices, the same default, and the same effect.

## Rationale

- A game set up on one host should behave the same on another,
  and a state or a recording made with a setting must mean the same wherever it is opened.
- The research splits settings into those that affect emulation and those that do not ([`R2-10`][r210-imp]),
  after one studied emulator that stores the first kind with a recording
  because they change its result ([`R2-10`][r210-set]).
- It puts settings in the shared part below every host ([`R6-03`][r603-c6]; [`R3-09`][r309-imp]).
- A setting that does not change emulation, such as which touch layout is in use, may belong to one host.
- Source: [`R6-03`][r603-c6]; [`R3-09`][r309-imp]; [`R2-10`][r210-imp]; [`R2-10`][r210-set];
  the owner's decision of 2026-12-23.

## Acceptance criteria

- Given the list of settings that change emulation, when it is read on every host,
  then each host shows every one that belongs to a console it offers, with the same choices and the same default.
- Given a state saved on one host with such a setting at a choice other than its default,
  when the state is loaded on another host, then that choice is in force there.
- Given a setting that exists on one host only, when it is changed during a game,
  then the game's emulation does not change.
- Given a choice that a host cannot carry out, when the player picks it,
  then the host says so and keeps the earlier choice, and it never applies a different one without saying.

## Notes

- Proposed as `provisional`: the comparison between the two phone hosts needs both phones and a Mac,
  which come with the first phone build ([`R6-05`][r605-rec]).
  The first run that compares the settings of the iPhone and Android programs confirms it.
- This is half of seed A-23; [`REQ-0036`][req36] is the other half.
  The seed said "the same emulation, states, and settings", and that both phone programs show the same settings list.
  The owner chose on 2026-12-23 to ask it of settings that change emulation, and to let other settings differ by host.
  ADR 0018 also holds that rule.
- Which settings change emulation is drawn by the requirement RQ2-01 writes from seed A-05, which also gives the test:
  changing a setting of the other kind during a game leaves the game's result unchanged.
- How a setting is stored, and how settings move between devices, is for RQ1-05.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[r210-imp]: ../../../research/topics/techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r210-set]: ../../../research/topics/techniques/R2-10-core-and-frontend.md#files-firmware-and-settings
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r603-c6]: ../../../research/topics/synthesis/R6-03-early-decisions.md#candidate-6-host-layering
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req36]: REQ-0036-load-a-state-on-every-host.md
