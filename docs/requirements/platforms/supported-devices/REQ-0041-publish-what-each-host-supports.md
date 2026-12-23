---
id: REQ-0041
title: Publish what each host supports
category: platforms
subcategory: supported-devices
level: high
priority: must
status: approved
date: 2026-12-23
---

# Publish what each host supports

## Contents

<!-- toc -->
- [Statement](#statement)
- [Rationale](#rationale)
- [Acceptance criteria](#acceptance-criteria)
- [Notes](#notes)
- [Change log](#change-log)
<!-- tocstop -->

## Statement

Rustalgia must publish with each release, for each host, the devices and system versions it supports,
and each console and feature that host lacks, with the reason.

## Rationale

- A player should learn before installing whether their device is supported, and what it will not do.
- Hosts differ by need: some forbid what a console requires, and some lack hardware a feature uses
  ([`REQ-0039`][req39]; [`REQ-0040`][req40]).
  An unlisted gap looks like a fault.
- The other requirements of this category are checked against this list, so it has to exist.
- Source: no research note; the project's judgement.

## Acceptance criteria

- Given a release, when its published list is read, then each host Rustalgia runs on is in it,
  with the oldest system version and the processor families supported.
- Given the same list, when a host's entry is read, then it names each console and each feature the host lacks,
  and the reason for each.
- Given a build for a host, when its consoles and features are compared with the list,
  then nothing is missing from the build that the list does not name.
- Given a person who has not installed Rustalgia, when they look for the list,
  then they can read it without installing anything.
- Given a release whose list leaves out a gap a host has, when the release is checked, then the check fails.

## Notes

- Not proposed as `provisional`: the check compares a list with a build, and needs no device.
- Where the list is published, and in what form, is design.
- No seed and no owner's decision asks for this; it is listed for the owner in the pull request that adds it.

## Change log

- 2026-12-23: first version.

[req39]: ../same-on-every-host/REQ-0039-offer-every-console-on-every-host.md
[req40]: ../same-on-every-host/REQ-0040-offer-every-feature-on-every-host.md
