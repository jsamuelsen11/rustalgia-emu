---
id: REQ-0056
title: Say when a television has deleted a file
category: platforms
subcategory: optional-hosts
level: low
priority: must
status: provisional
date: 2026-12-23
---

# Say when a television has deleted a file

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

On a television whose system may delete what a program stores,
Rustalgia must tell the player when a file the player added is no longer on the device, and how to add it again.

## Rationale

- All but 500 KB of what a program stores there is open to deletion ([`R3-12`][r312-tv]).
  That this takes in the game files a player added, which are far larger, is this file's inference.
- The research's television option speaks of "re-fetchable games and firmware" ([`R3-12`][r312-opt3]),
  and does not say from where.
- A game that vanishes from a list with no word looks like a fault in Rustalgia.
- Source: [`R3-12`][r312-tv]; [`R3-12`][r312-opt3].

## Acceptance criteria

- Given an Apple television from which a game file has been removed as the system would remove it,
  when the player chooses that game, then Rustalgia says the file is no longer on the device,
  that the television may have removed it, and how to add it again.
- Given the same game, when the player adds its file again and opens it, then the game plays,
  and Rustalgia has discarded none of its saves and settings that were still on the device.
- Given the same television with no file removed, when the player opens a game,
  then no message about removed files is shown.
- Given a file that is gone, when the list of games is shown, then the game is still listed,
  and it is not dropped without a message.

## Dependencies

- Serves [`REQ-0055`][req55]: the other things a television that deletes stored data takes.
- Needs [`REQ-0031`][req31]: the television [host][g-host] this binds.

## Notes

- Proposed as `provisional`: the first television build confirms it, on an Apple television,
  which means obtaining one and a Mac.
- The statement binds a television release that is made; whether one is made follows [`REQ-0031`][req31].
- This file reads "re-fetchable" as the player adding their own file again.
  Rustalgia fetches no game and no firmware for the player.
- A file the player added may be a game or a firmware file the player chose to supply; RQ2-16 holds those.
- What Rustalgia does about a missing or damaged file on any host is for RQ1-05 and RQ2-16;
  this file holds only the cause a television adds.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[r312-opt3]: ../../../research/topics/hosts/R3-12-other-hosts.md#3-android-tv-and-tvos-through-the-phone-shells
[r312-tv]: ../../../research/topics/hosts/R3-12-other-hosts.md#televisions-apple-tv-android-tv-and-fire-tv
[req31]: ../supported-devices/REQ-0031-run-on-televisions.md
[req55]: REQ-0055-warn-before-a-television-can-delete-a-save.md
