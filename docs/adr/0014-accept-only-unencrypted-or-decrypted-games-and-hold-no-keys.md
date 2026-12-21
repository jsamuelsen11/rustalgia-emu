---
title: Accept only unencrypted or decrypted games and hold no keys
status: approved
date: 2026-12-16
---

# Accept only unencrypted or decrypted games and hold no keys

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Emulate only systems whose games are not encrypted](#emulate-only-systems-whose-games-are-not-encrypted)
  - [Decrypt at run time with keys the user supplies](#decrypt-at-run-time-with-keys-the-user-supplies)
  - [Embed a published key](#embed-a-published-key)
  - [Accept only decrypted input](#accept-only-decrypted-input)
- [Decision](#decision)
  - [The terms](#the-terms)
  - [How a system is taken up](#how-a-system-is-taken-up)
  - [What Rustalgia never contains or does](#what-rustalgia-never-contains-or-does)
  - [What happens to an encrypted image](#what-happens-to-an-encrypted-image)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

Some consoles encrypt their games, so a copy cannot be read without a key.
An emulator for such a console has to decide who removes that encryption, and with whose key.
This ADR decides what Rustalgia accepts, what it never contains, and how a protected system is taken up.
It is a project-wide rule that binds the first line of code that reads a game ([`R6-03`][r603-early]),
and it is a legal position more than a design.

Constraints:

- Encryption is the common fact in every filing, judgment,
  and notice against a console emulator that [`R0-02`][r002-imp] found,
  and every one targets decryption at run time with keys the user supplies ([`R0-02`][r002-rec]).
- Linking to decryption tools and publishing dumping guides were pleaded as trafficking,
  and an embedded key was cited in a maker's letter ([`R0-02`][r002-opt]).
- R0-02 found no notice against emulation from decrypted input so far ([`R6-01`][r601-change]).
- Whether a lock-out check on an unencrypted game is an access control is undecided,
  and no ruling exists ([`R0-02`][r002-open]).
- The plan follows United States law first,
  with the United Kingdom and the European Union as a second check where they are stricter;
  the owner kept that baseline on 2026-12-13 ([`R6-01`][r601-legal]).
- [`R6-01`][r601-legal] grades the 3DS, PSP, Wii, and every later console as high exposure,
  for encrypted games or firmware.
  The DS encrypts its card data only on the bus and in one area of the card (a lead, in R1-12, there).
- [`R6-04`][r604-imp] gives seeds P-05 to P-17 to this ADR and the firmware ADR together ([`R6-04`][r604-priv]).

Already decided, and not reopened here: unencrypted systems come first, each encrypted system is decided on its own,
later, and the 3DS stands alone in wave 4, provisional until its encryption is decided,
which departs from the legal gate that would put it after every unencrypted system
(the owner, 2026-12-13, in [`R6-01`][r601-rec]);
copyrighted games, firmware, and keys are never obtained, used, or stored
([ADR 0006][adr6]), and no note holds a key or anything derived from one ([research conventions][conv]).

Left to the firmware ADR: firmware images and their encryption, replacements, maker logos, region and lock-out checks,
the values a cartridge's lock-out chip holds, and the Dreamcast's scrambled executables; seeds P-09 to P-13 and P-16.
Left to each protected system's own decision: whether it is taken up at all.
Left to design: where in the code an image is checked.

## Options considered

[`R0-02`][r002-opt] weighed these as its options 1 to 3, the third in two variants.

### Emulate only systems whose games are not encrypted

- **What:** read unencrypted game images only, and never take up an encrypted system.
- **For:** no circumvention filing, judgment, or notice found describes such an emulator.
- **Against:** it shuts out the 3DS, which is in the owner's first tier ([`R6-01`][r601-value]),
  and every later console.
- **Evidence:** the emulators with no notice in GitHub's archive, as an observation ([`R0-02`][r002-opt]).

### Decrypt at run time with keys the user supplies

- **What:** ship no keys, and decrypt games as they load with keys the user provides.
- **For:** it covers encrypted systems, and the project publishes no key.
- **Against:** it is the design the filings and notices describe as trafficking, and it is untested in a contested case.
- **Evidence:** yuzu and Ryujinx, by the court documents' account; both have ended ([`R0-02`][r002-opt]).

### Embed a published key

- **What:** include a widely published key in the source, so the emulator works unaided.
- **For:** nothing is asked of the user.
- **Against:** an embedded key was cited in a maker's letter, and the variant is untested.
- **Evidence:** Dolphin embeds the Wii common key ([`R0-02`][r002-opt]).

### Accept only decrypted input

- **What:** leave decryption to tools outside the project; the emulator reads only what is already plain.
- **For:** the project's code performs no decryption and holds no key.
- **Against:** users turn to third parties for tools; linking to such tools was pleaded as trafficking;
  and the variant is untested ([`R0-02`][r002-opt]).
- **Evidence:** Azahar, for dumps, since March 2025, with no notice naming it found;
  it still embeds keys for content from the maker's own applications,
  so it is not a key-free precedent ([`R0-02`][r002-rec]).

## Decision

We will take up unencrypted systems first, decide each protected system on its own before it is built,
and accept only decrypted input for any that is taken up.
Rustalgia contains no decryption code and no key, and it neither links to nor explains the tools that decrypt or dump.
This is [`R0-02`][r002-rec]'s recommendation, as [`R6-03`][r603-c7] carries it.

### The terms

These definitions are this ADR's.

- **A protected system** is one whose retail games are encrypted, in whole or in part, or signed.
  [`R6-01`][r601-rec] lists them, the DS in DS mode first.
- **Decrypted input** is a game image that is plain when Rustalgia opens it.
  How it became plain is no part of Rustalgia.
- **Decryption code** is code that turns a maker's encrypted game or firmware into its plain form.
  Compression, a hash that identifies a game, and HTTPS for Rustalgia's own requests are not decryption code.
  Whether undoing a scrambled executable counts is the firmware ADR's question.
- **A key** is any value a maker uses to encrypt or authenticate a game, firmware, or console, published or not,
  and anything derived from one.

### How a system is taken up

```mermaid
flowchart TB
  sys[A system on the roadmap] --> enc{Is it a protected system?}
  enc -->|no| build[This ADR does not hold it back]
  enc -->|the DS in DS mode| ds[Decided here: a dump whose protected area is plain]
  enc -->|any other| own[A decision of its own, before it is built]
  own --> take{Taken up?}
  take -->|no| out[Not built]
  take -->|yes| dec[Built to accept decrypted input only]
```

- **Unencrypted systems come first** ([`R6-01`][r601-rec]).
  A system that is not protected may still wait on the firmware ADR.
- **Each protected system is decided on its own before it is built** ([`R6-01`][r601-rec]).
  The decision is an ADR, since an approved ADR is never rewritten,
  and it records what the system protects and what counts as decrypted input for it
  (the form and contents are this ADR's line).
- **A system's ADR may not bring a cipher into Rustalgia's code** without showing how it stands with P-05;
  this ADR permits none.
- **The 3DS stays provisional in wave 4** until its ADR is approved ([`R6-01`][r601-rec]).
- **The DS is decided here:** a DS dump whose protected area is already plain counts as decrypted input.
  This is [`R6-01`][r601-rec]'s reading of the evidence (inference there), which the owner settles with this ADR.
  It covers booting a game directly; a mode that boots through the user's firmware is the firmware ADR's.

### What Rustalgia never contains or does

- **No decryption code,** in its own code or in any dependency (P-05).
- **No key,** in the code, the tests, the documents, or a release (P-06).
- **No link to a dumping or decryption tool, and no dumping guide,** in the documents or the interface (P-08).
  Naming such a tool counts as linking to it (this ADR's reading).
- **No connection to a maker's online service** (P-14).
  [`R6-03`][r603-c7] keeps the services out "at first", as a recommendation; a change would need a new ADR.
- **No syncing of games or firmware between devices,** and **no bundled cheat database** (P-15, P-17).
  Neither note assigns these two; placing them here is this ADR's.

### What happens to an encrypted image

```mermaid
flowchart LR
  image[The user opens a game image] --> plain{Is it plain?}
  plain -->|yes| run[It loads]
  plain -->|no| refuse[It is refused, with a message that says it is encrypted]
```

- **An encrypted image is refused with a message saying why, and nothing of it runs** (P-07).
  The message names no tool and gives no steps.

### Why

- Every action found concerns decryption at run time.
  A project that performs none and holds no key is furthest from those facts (inference, this ADR's).
- Guides and links were pleaded as trafficking, so the rule covers what the project says as well
  as its code ([`R0-02`][r002-rec]).
- Deciding each protected system on its own keeps one system's risk from binding the rest (this ADR's reason).

Revisit this if a notice or ruling is found against an emulator that accepts only decrypted input,
which would move the PSP and 3DS out of the plan (inference, in [`R6-01`][r601-change]).

## Consequences

- Easier: one audit question for every release, whether it holds a cipher that reads a maker's content, or a key.
- Harder: a user of a protected system has to make games plain elsewhere, and Rustalgia may not say how.
- Harder: support, since the refusal message cannot point anywhere.
- Given up: every game the user cannot make plain, and makers' online services.
- Work created: the requirement files for P-05 to P-08, P-14, P-15, and P-17;
  an audit of the dependency tree for ciphers at each release, which has to tell HTTPS apart; a key-pattern scan;
  and an ADR for each protected system before it is built, the 3DS's first.
- Risk, recorded as a finding: a lock-out check on an unencrypted game may be an access control; no ruling decides it
  ([`R0-02`][r002-open]).
  Rustalgia proceeds with those systems, and the firmware ADR decides how each check is handled.
  Sign: a ruling or a notice that treats one so.
- Risk, recorded as a finding: decrypted input is untested,
  and the United Kingdom has no interoperability exception ([`R0-02`][r002-rec]).
  Sign: a notice against decrypted-input emulation, to any emulator.

[adr6]: 0006-read-sources-by-tier-under-a-compatibility-test.md
[conv]: ../research/README.md#constants-and-tables
[r002-opt]: ../research/topics/policy/R0-02-legal-baseline.md#options-and-trade-offs
[r002-rec]: ../research/topics/policy/R0-02-legal-baseline.md#recommendation
[r002-imp]: ../research/topics/policy/R0-02-legal-baseline.md#implications-for-rustalgia
[r002-open]: ../research/topics/policy/R0-02-legal-baseline.md#open-questions
[r601-value]: ../research/topics/synthesis/R6-01-system-scope.md#value-the-owners-tiers-and-what-users-run
[r601-legal]: ../research/topics/synthesis/R6-01-system-scope.md#legal-risk
[r601-change]: ../research/topics/synthesis/R6-01-system-scope.md#what-would-change-the-order
[r601-rec]: ../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r603-early]: ../research/topics/synthesis/R6-03-early-decisions.md#what-forces-a-decision-early
[r603-c7]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-7-protected-content
[r604-priv]: ../research/topics/synthesis/R6-04-seed-requirements.md#privacy-and-legal-limits
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
