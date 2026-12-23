---
id: REQ-0054
title: Let a player copy saves out of a web build
category: platforms
subcategory: optional-hosts
level: high
priority: must
status: provisional
date: 2026-12-23
---

# Let a player copy saves out of a web build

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

A web build of Rustalgia must not lose a save or a [save state][g-state] without the player having been told
that the browser may delete it, and having been able to copy it out of the browser and bring it back.

## Rationale

- What a page stores is lost when the site's data is cleared,
  and one browser deletes it by itself after seven days of use in some settings
  ([`R2-11`][r211-hosts], as [`R3-12`][r312-gfx] records).
- The file picker that keeps access to the player's own files is in one family of browsers only
  (observed, in [`R3-12`][r312-gfx]), so a web build cannot count on keeping saves outside the browser by itself.
- The research's web option keeps saves in the browser's storage "with export" ([`R3-12`][r312-opt2]).
- Source: [`R3-12`][r312-gfx]; [`R3-12`][r312-opt2]; [`R2-11`][r211-hosts].

## Acceptance criteria

- Given a web build with a game saved, when the player asks to copy the save out,
  then a file that holds it arrives on the device.
- Given a web build with a save state made, when the player asks to copy it out,
  then a file that holds it arrives on the device.
- Given those files and a browser whose data for the page has been cleared,
  when the player brings them back in and opens the game, then the game continues from the save, and the state loads.
- Given a player's first save in a web build, when it is made,
  then Rustalgia has told the player that the browser may delete it, and how to copy it out.
- Given a file brought in that is not a save or a state of Rustalgia's, when it is read,
  then Rustalgia refuses it with a message, and nothing already stored is changed.

## Dependencies

- Needs [`REQ-0032`][req32]: the web [host][g-host] this binds.

## Notes

- Proposed as `provisional`: the first web build confirms it.
- The statement binds a web build that is made; whether one is made follows [`REQ-0032`][req32].
- Where saves are kept on the other hosts, and how they move between devices, is for RQ1-05.
  That a state opens on another host is [`REQ-0036`][req36]'s.
- What a web build may send over the network is for RQ1-04.
- The research also records that a browser plays no sound until the player has acted on the page ([`R3-12`][r312-gfx]);
  how sound starts is for RQ2-17.

## Change log

- 2026-12-23: first version.

[g-host]: ../../../glossary/terms.md#host
[g-state]: ../../../glossary/terms.md#save-state
[r211-hosts]: ../../../research/topics/techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r312-gfx]: ../../../research/topics/hosts/R3-12-other-hosts.md#the-web-graphics-audio-files-and-generated-code
[r312-opt2]: ../../../research/topics/hosts/R3-12-other-hosts.md#2-a-web-build
[req32]: ../supported-devices/REQ-0032-run-in-a-web-browser.md
[req36]: ../same-on-every-host/REQ-0036-load-a-state-on-every-host.md
