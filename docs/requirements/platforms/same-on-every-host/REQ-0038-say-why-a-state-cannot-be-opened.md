---
id: REQ-0038
title: Say why a state cannot be opened where its console is missing
category: platforms
subcategory: same-on-every-host
level: low
priority: must
status: approved
date: 2026-12-23
---

# Say why a state cannot be opened where its console is missing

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

Rustalgia must tell the player which console a [save state][g-state] needs when the [host][g-host] does not offer
that console, and must leave the state unchanged.

## Rationale

- Not every host offers every console ([`REQ-0039`][req39]), so a state can reach a host that cannot play it.
- A state that fails with no reason looks broken, and the player may delete a good file.
- Source: no research note; the project's judgement, from the owner's decision of 2026-12-23 on seed A-23.

## Acceptance criteria

- Given a state of a console the host does not offer, when the player opens it,
  then a message names the console and says this device does not offer it.
- Given the same state, when the message has been shown, then the state file is byte for byte as it was.
- Given a state file that is damaged, when the player opens it on a host that does not offer its console,
  then the message does not say a console is missing unless the file still names one.

## Dependencies

- Serves [`REQ-0036`][req36]: a state loads wherever its console is offered, and here is what happens elsewhere.
- Needs [`REQ-0039`][req39]: why a host may lack a console.

## Notes

- Not proposed as `provisional`: a computer build that leaves a console out can run these checks.
- The wording of messages is for RQ2-11, and what a damaged state does for RQ2-03.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[g-state]: ../../../glossary/terms.md#save-state
[req36]: REQ-0036-load-a-state-on-every-host.md
[req39]: REQ-0039-offer-every-console-on-every-host.md
