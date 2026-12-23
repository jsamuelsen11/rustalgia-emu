---
id: REQ-0055
title: Warn before a television can delete a save
category: platforms
subcategory: optional-hosts
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Warn before a television can delete a save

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
Rustalgia must not lose a save or a [save state][g-state] without the player having been told the risk
and offered a way to keep them off the device, which sends nothing until the player turns it on.

## Rationale

- Apple's archived guide for its television, of 2017,
  says a program "can only access 500 KB of persistent storage that is local to the device",
  with all other local data open to deletion; no current page restating the figure was found
  (searched, in [`R3-12`][r312-tv]).
  One studied emulator's documents say the system can clear a program's storage at any time ([`R3-12`][r312-tv]).
- The research says a program for that television needs sync by default ([`R3-12`][r312-imp]; [`R3-12`][r312-opt3]).
  The owner chose on 2026-12-23 to warn and offer instead, so that seed P-01,
  "Rustalgia must make no network request in a default session", holds on this host too.
- Source: [`R3-12`][r312-tv]; [`R3-12`][r312-imp]; [`R3-12`][r312-opt3]; the owner's decision of 2026-12-23.

## Acceptance criteria

- Given an Apple television and a player about to make a first save, when the save is made,
  then Rustalgia has said that the television may delete saves, and has offered a way to keep them elsewhere.
- Given a player who has not turned that way on, when a session of play ends,
  then a capture of the television's network traffic shows no request by Rustalgia.
- Given a player who has turned it on,
  when Rustalgia's stored data is removed as the system would remove it and a game is opened,
  then the game continues from the last save that had left the device.
- Given a player who has not turned it on, when the stored data is removed in the same way and a game is opened,
  then Rustalgia says the save is gone and why, and the game starts from its beginning.
- Given a television whose system does not delete stored data, when a first save is made, then no warning is shown.

## Dependencies

- Needs [`REQ-0031`][req31]: the television [host][g-host] this binds.

## Notes

- Proposed as `provisional`: the first television build confirms it, on an Apple television,
  which means obtaining one and a Mac.
- The statement binds a television release that is made; whether one is made follows [`REQ-0031`][req31].
- This differs from the research, by the owner's decision.
  RQ1-04 writes the requirement of seed P-01 and takes this decision as given.
- Which service holds the saves, and how they are sent, is design; RQ1-05 holds what sync must do,
  and how soon a save leaves the device.
- Apple's archived guide also says every program there "must be able to store data in iCloud
  and retrieve it" ([`R3-12`][r312-tv]).
  That a way the player may turn on meets it is this file's inference;
  whether Apple's review accepts it off by default is not known, and is a risk for a television release.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[g-state]: ../../../glossary/terms.md#save-state
[r312-imp]: ../../../research/topics/hosts/R3-12-other-hosts.md#implications-for-rustalgia
[r312-opt3]: ../../../research/topics/hosts/R3-12-other-hosts.md#3-android-tv-and-tvos-through-the-phone-shells
[r312-tv]: ../../../research/topics/hosts/R3-12-other-hosts.md#televisions-apple-tv-android-tv-and-fire-tv
[req31]: ../supported-devices/REQ-0031-run-on-televisions.md
