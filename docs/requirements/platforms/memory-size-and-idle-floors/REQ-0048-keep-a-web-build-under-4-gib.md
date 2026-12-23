---
id: REQ-0048
title: Keep a web build under 4 GiB
category: platforms
subcategory: memory-size-and-idle-floors
seeds: [Q-14]
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Keep a web build under 4 GiB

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

A web build of Rustalgia must use under 4 GiB of memory with any console it offers.

## Rationale

- The memory a page's program can reach stops at 4 GiB
  (calculated, in [`R3-12`][r312-threads]), and Safari offers no larger kind ([`R6-02`][r602-mem]).
  That a build needing more does not run there is this file's inference.
- The owner adopted the floor on 2026-12-14 ([`R6-02`][r602-rec]).
- Source: [`R6-02`][r602-rec]; [`R6-02`][r602-mem]; [`R3-12`][r312-threads]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given a web build in each supported browser,
  when a program of the [benchmark set][g-bench] of each console the build offers plays for 15 minutes,
  then the browser's memory report stays under 4 GiB.
- Given the console with the largest memory that the build offers, with rewind on and its largest program,
  when memory is read, then it is under 4 GiB.
- Given a console whose memory would reach 4 GiB, when the web build's consoles are listed,
  then that console is not among them.
- Given a session whose report reaches 4 GiB, when the release is checked, then the check fails.

## Dependencies

- Needs [`REQ-0032`][req32]: the web host this floor binds.
- Needs [`REQ-0039`][req39]: a console a host's limit prevents may be left out.

## Notes

- Proposed as `provisional`: the first web build confirms it.
  The check in Chrome and Firefox needs only a computer; the check in Safari needs a Mac and an iPhone.
- The aim is under 1 GiB ([`R6-02`][r602-rec]).
- The seed asked it for every console.
  The owner chose on 2026-12-23 to bind a web build for the consoles it offers, and not to ask that it offer every one.
  ADRs 0013 and 0018 hold the rules that let a console be left out.
- By the research's estimate the largest core's share, the 3DS's, is over 530 MiB
  (calculated, on the note's own assumption, in [`R6-02`][r602-waves]).
  The estimate leaves out the program around the core and the game's own file.
- What Rustalgia does when memory runs short is for RQ2-13.

## Change log

- 2026-12-23: first version.

[g-bench]: ../../../glossary/terms.md#benchmark-set
[r312-threads]: ../../../research/topics/hosts/R3-12-other-hosts.md#the-web-threads-isolation-and-webassembly-features
[r602-mem]: ../../../research/topics/synthesis/R6-02-quality-targets.md#memory
[r602-rec]: ../../../research/topics/synthesis/R6-02-quality-targets.md#recommendation
[r602-waves]: ../../../research/topics/synthesis/R6-02-quality-targets.md#what-each-wave-asks-of-memory
[req32]: ../supported-devices/REQ-0032-run-in-a-web-browser.md
[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
