---
id: REQ-0036
title: Load a state on every host that offers its console
category: platforms
subcategory: same-on-every-host
seeds: [A-23]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Load a state on every host that offers its console

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must load a [save state][g-state] made on any [host][g-host] on every other host
that offers the state's console and runs the same version of Rustalgia,
and continue the game there from the saved moment.

## Rationale

- A player with a phone and a computer expects to stop on one and go on with the other.
- The research puts emulation and states in one shared part below every host, so that a feature is made once
  ([`R6-03`][r603-c6]; [`R3-09`][r309-imp]).
- It recommends one lasting format for states, with its own version ([`R2-08`][r208-rec]),
  so nothing in a state need belong to the host that made it.
- Source: [`R6-03`][r603-c6]; [`R3-09`][r309-imp]; [`R2-08`][r208-rec]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a state saved on each host in turn, when it is loaded on every other host that offers its console,
  then the game continues from the saved moment.
- Given a state saved on a phone with a touch layout in use, when it is loaded on a computer, then the game continues,
  and the computer's own controls play it.
- Given a state saved on a host with one kind of processor, when it is loaded on a host with the other kind,
  then the game continues from the saved moment.
- Given a state whose console the loading host does not offer, when the player opens it, then it is not loaded,
  and [`REQ-0038`][req38] says what the player sees.

## Notes

- Proposed as `provisional`: the checks across computers can run now, and those with a phone need the phones and a Mac,
  which come with the first phone build ([`R6-05`][r605-rec]).
  The first run that saves and loads states across an iPhone, an Android phone, and a computer confirms it.
- This is half of seed A-23; [`REQ-0037`][req37] is the other half.
  The seed said "on every other" host.
  The owner chose on 2026-12-23 to ask it only of a host that offers the state's console.
  ADR 0018 also holds that rule.
- That the same input gives the same result on every host is for RQ2-01.
  A state made by an older version of Rustalgia, and a damaged state, are for RQ2-03.
  How a state moves between devices is for RQ1-05.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[g-state]: ../../../glossary/terms.md#save-state
[r208-rec]: ../../../research/topics/techniques/R2-08-save-states.md#recommendation
[r309-imp]: ../../../research/topics/hosts/R3-09-cross-platform-layers.md#implications-for-rustalgia
[r603-c6]: ../../../research/topics/synthesis/R6-03-early-decisions.md#candidate-6-host-layering
[r605-rec]: ../../../research/topics/synthesis/R6-05-exit-review.md#recommendation
[req37]: REQ-0037-give-every-emulation-setting-the-same-meaning.md
[req38]: REQ-0038-say-why-a-state-cannot-be-opened.md
