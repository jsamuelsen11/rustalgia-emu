---
title: Boot every system through one firmware interface and ship no maker's firmware
status: approved
date: 2026-12-16
---

# Boot every system through one firmware interface and ship no maker's firmware

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Require the user's dump](#require-the-users-dump)
  - [Direct boot from a documented state](#direct-boot-from-a-documented-state)
  - [A replacement image of Rustalgia's own](#a-replacement-image-of-rustalgias-own)
  - [High-level emulation of system software](#high-level-emulation-of-system-software)
  - [The maker's own files](#the-makers-own-files)
- [Decision](#decision)
  - [One interface, three paths](#one-interface-three-paths)
  - [The classes](#the-classes)
  - [The process for Rustalgia's own services](#the-process-for-rustalgias-own-services)
  - [What Rustalgia never ships or does](#what-rustalgia-never-ships-or-does)
  - [The points ADR 0014 handed here](#the-points-adr-0014-handed-here)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

Firmware is the maker's own program inside a console: a BIOS, a boot ROM, or a whole operating system.
Some consoles only check a game and hand over; on others, games call the firmware while they run.
This ADR decides how a system boots, what Rustalgia may write in the firmware's place and from what,
and what it never ships.
The first core boots without firmware, but its interface decides how every later system boots ([`R6-03`][r603-c8]).

Constraints:

- Firmware is the maker's copyright, and no decision says a user's own copy of it is lawful ([`R2-12`][r212-law]).
- R0-02's search of GitHub's notice archive, for some thirty emulators, found no takedown, letter,
  or suit against one for shipping a replacement BIOS or a high-level operating system.
  Enforcement that concerns firmware targets keys, custom firmware, and copies of firmware ([`R2-12`][r212-law]).
- Every existing replacement BIOS and boot ROM is in the closed tier, where code may not be read
  ([ADR 0006][adr6]), so hardware tests are the project's only clean record of what firmware does ([`R2-12`][r212-rec]).
- Starting a system from a set state differs from the real boot: mGBA records about twenty fixes to its own
  ([`R2-12`][r212-direct]; that each is such a difference is an inference there).
- Dreamcast executables are scrambled on the disc
  (tertiary, in R1-23),
  the statute counts descrambling as circumvention, and a high-level BIOS that boots a disc image descrambles it itself
  (inference, in R1-23; [`R6-03`][r603-fw]).
- [`R6-04`][r604-imp] gives seeds P-05 to P-17 to this ADR and [ADR 0014][adr14] together ([`R6-04`][r604-priv]);
  P-09 to P-13 and P-16 are this ADR's, and F-12 rests on its classes ([`R6-04`][r604-feat]).

Already decided, and not reopened here: firmware crosses to a core as bytes, on request, never as a path
([ADR 0009][adr9]);
firmware services sit in Systems ([ADR 0008][adr8]); a state records which firmware path ran,
and a state from another path is refused
([ADR 0011][adr11]);
Rustalgia holds no decryption code and no key, and publishes no dumping guide or link ([ADR 0014][adr14]).

The owner's decisions on the Dreamcast:

- On 2026-12-13, that its target is Rustalgia's own BIOS, so that users need no file,
  chosen over R1-23's default of the user's BIOS, with the descrambling question
  as a recorded legal risk ([`R6-01`][r601-rec]).
- On 2026-12-14, that this BIOS is a high-level one, not a replacement image ([`R6-03`][r603-rec]).

The owner also decided that no console is bought for measurement ([`R6-01`][r601-change]).

Handed here by [ADR 0014][adr14]: firmware images and their encryption, lock-out and region checks,
the values a lock-out chip holds, scrambled executables, and booting a protected system through the user's firmware.

Left to design: each system's boot state, each service, and the firmware interface's calls.
Left to a later decision: home computers,
which [`R2-12`][r212-rec] would boot from ROMs shipped by the maker's permission;
that route is closed by this ADR until a new one opens it.

## Options considered

[`R2-12`][r212-opt] weighed five routes; they combine, and each system takes its own mix.

### Require the user's dump

- **What:** ship no firmware; the user copies it from a console the user owns.
- **For:** the most accurate path, and the project distributes no maker code.
- **Against:** no decision says the user's copy is lawful, and the user must supply a file before anything runs.
- **Evidence:** PCSX2 and DuckStation, among others ([`R2-12`][r212-opt]).

### Direct boot from a documented state

- **What:** start the machine in the state the firmware would have left it in.
- **For:** nothing is needed from the user or the maker.
- **Against:** the state can differ from the real boot,
  and it does not remove later calls into the firmware or a lock-out chip's answers.
- **Evidence:** mGBA's skipped BIOS, since 2015 ([`R2-12`][r212-direct]).

### A replacement image of Rustalgia's own

- **What:** an independently written BIOS that runs on the emulated processor.
- **For:** nothing of the maker's is needed, and it exercises the same paths as the original.
- **Against:** it must honour every entry point games call, written from the permitted sources alone.
- **Evidence:** every such replacement found belongs to another project and is closed ([`R2-12`][r212-opt]).

### High-level emulation of system software

- **What:** answer a game's calls into the firmware in Rustalgia's own code, outside the emulated processor.
- **For:** nothing of the maker's is needed, and it scales from a small BIOS to an operating system.
- **Against:** lower accuracy than the real firmware, and each service needs a description to be written from.
- **Evidence:** PPSSPP, and mGBA's built-in BIOS calls ([`R2-12`][r212-opt]).

### The maker's own files

- **What:** load selected modules of the maker's, from its published update or from the user's console.
- **For:** fonts, system menus, and libraries that a high-level layer cannot match.
- **Against:** every licence read ties a published file to the console, and an encrypted file brings keys back in.
- **Evidence:** [`R2-12`][r212-law] finds the route clean only where the file is not encrypted (inference there).

## Decision

We will boot every system through one firmware interface, with a class for each system that sets its default path,
and write a firmware service of our own only by a fixed process that starts from hardware tests.
Rustalgia ships no maker's firmware, no image of unstated origin, and no other project's replacement,
and its own code holds and draws no maker's logo.
This is [`R2-12`][r212-rec]'s recommendation, as [`R6-03`][r603-c8] carries it.

### One interface, three paths

```mermaid
flowchart TB
  core[A core boots through the firmware interface]
  core --> dump[The user's dump, run in emulation]
  core --> direct[Direct boot: start from the documented state]
  core --> own[Rustalgia's own high-level services]
  host[The host] -->|the image, as bytes, when the core asks for it by kind| dump
  core -->|which path ran, and any firmware writes| host
```

- **A core asks its host for a firmware image by kind, reports firmware writes, and records which path ran**
  ([`R2-12`][r212-imp]).
  The image crosses as [ADR 0009][adr9] decided; the report of writes is a crossing for the interface specification.
- **The paths sit behind the same interface and combine:** a system may boot directly into its own services,
  and use the user's dump when one is supplied (inference, in [`R2-12`][r212-rec]).
  What [ADR 0011][adr11] calls a replacement path is, here, Rustalgia's own services.
- **A firmware image is never copied into a save state.**
  Memory the firmware wrote is machine state like any other.
  The state, every recording, and every published test result carry the path
  and the firmware's identity ([`R2-12`][r212-imp]).
- **A user's dump is always named and recorded** ([`R2-12`][r212-imp]), and is run as supplied, never altered.
- **A system whose required firmware is missing does not start,** and the message names the file (P-12).

### The classes

[`R2-12`][r212-rec] sorts every system into a class; this table gives examples, and that note lists them all.

| Class | Examples | Default path | The user's dump |
|---|---|---|---|
| No firmware | NES | Power-up state | None |
| Check and hand over | Game Boy family, Genesis, Nintendo 64, GameCube | Direct boot | Optional |
| BIOS games call | Game Boy Advance, DS, PS1, Dreamcast | Own high-level services | Optional |
| No clean description | Sega CD, Saturn, export Master System | The user's dump | Required |
| Large unencrypted system | PS2 | The user's BIOS; an own kernel later | Required until then |
| Encrypted | 3DS, PSP, Wii, and later | By that system's ADR ([ADR 0014][adr14]) | Decrypted only |

- **A system in the first three classes starts a game with no file from the user** (F-12).
- **Direct boot admits a value only with a named hardware test;** the rest is marked
  as a chosen default ([`R2-12`][r212-rec]).
- **A system leaves "no clean description" only when hardware tests describe what it needs** ([`R2-12`][r212-rec]).
- **No system's default is a replacement image run on the emulated processor.**

### The process for Rustalgia's own services

No replacement or high-level service is written outside these six steps, which are in force with this ADR
([`R2-12`][r212-imp]; [`R6-03`][r603-c8]; P-11):

1. **Sources** are makers' published documents, open-tier references whose facts do not come from firmware analysis,
   and hardware tests, each named for each behaviour.
2. **A behaviour taken from firmware analysis, or of unstated origin,** is written only
   after a hardware test confirms it, cited beside it; with no test, it waits.
3. **Each service ships with the test that fixes it,** run in CI without firmware.
4. **No closed replacement is read or compared against,** by a person or a machine.
   Independence is shown by sources and tests,
   with private transcripts kept and the human contribution recorded for each change.
5. **The declaration of exposure covers a system's firmware and its replacements,**
   and an exposed contributor writes only test descriptions for that system (inference, in R2-12).
6. **System data, such as fonts, is a separate legal item,** and no service draws a maker's logo (P-10).

### What Rustalgia never ships or does

- **No maker's firmware image, no image of unstated origin, and no other project's replacement** (P-09).
- **No maker's logo held or drawn by Rustalgia's own code** (P-10).
  A path that makes no comparison and draws no message holds no copy
  (inference, in [`R2-12`][r212-law]); what a user's dump or a game draws in emulation is theirs.
- **No fetching, unpacking, or decrypting of firmware** ([`R2-12`][r212-rec]).
- **No automatic patch of a region check,** in a game or in a dump (P-16).

### The points ADR 0014 handed here

All of this section is this ADR's line, except where it restates the owner's decision.

- **Lock-out and region checks.**
  Rustalgia never alters a game or a dump on its own initiative to get past a check.
  A patch or a cheat the user supplies is the user's.
  A direct boot or an own service performs no logo check
  (inference, in [`R2-12`][r212-direct]); whether it applies a region is that system's design.
- **Lock-out chip values** are keys under [ADR 0014][adr14]'s definition, and Rustalgia holds none.
  R1-16 and [`R6-01`][r601-legal] already treat them as key material.
  [`R2-12`][r212-open] leaves to the owner whether values measured from hardware may go into code;
  this ADR's answer is no, so the Nintendo 64's CIC-NUS-6105 games are not supported,
  and the Nintendo 64's design has to show, before wave 3, that its other games boot without such values.
- **Scrambled executables.**
  Undoing the Dreamcast's scrambling is not treated as decryption code under [ADR 0014][adr14],
  and a scrambled disc image is not an encrypted image.
  This is what the owner's decision of 2026-12-13 requires: a BIOS that needs no file has to undo it.
  The legal question stays a recorded risk, below.
- **Firmware of a protected system,** and a mode that boots one through the user's firmware,
  belong to that system's ADR.
  For the DS, an image that [ADR 0014][adr14] refuses is refused on every path;
  a mode that runs the user's DS firmware is the DS's design, never required ([`R6-01`][r601-rec]).

### Why

- The project obtains no firmware and may read no replacement's code,
  so tests are the only clean source ([`R2-12`][r212-rec]).
- One interface with the dump optional lets the accurate path
  and the file-free path check each other ([`R2-12`][r212-imp]).
- The process is fixed before any service is written so that independence can be shown
  for every one ([`R2-12`][r212-imp]).

Revisit this if a notice is found against an emulator for a replacement or a high-level firmware service,
or if hardware tests cannot describe a service that a first-tier system needs.

## Consequences

- Easier: users of the first three classes supply nothing ([`R6-03`][r603-c8]).
- Easier: a published test result or a recording always says which firmware path produced it.
- Harder: systems with no clean description, such as the Sega CD and Saturn, need the user's dump.
- Harder: every service waits for a test that runs without firmware, and with no console bought for measurement,
  some wait on tests that others publish.
- Given up: shipping any BIOS, even a freely licensed one from another project; automatic region patching;
  and the Nintendo 64 games that need a lock-out chip's answer.
- Work created: the requirement files for P-09 to P-13, P-16, and F-12;
  the firmware interface in an interface specification; and the declaration of exposure for firmware.
- Risk, recorded as a finding: a high-level Dreamcast BIOS that boots a disc image undoes scrambling,
  which the statute counts as circumvention
  (inference, in R1-23), and the fact of scrambling rests on a tertiary source ([`R6-03`][r603-c8]).
  Sign: a notice or ruling that treats scrambling as an access control.
- Risk, recorded as a finding: whether a boot that performs no lock-out check passes an access control is undecided
  ([ADR 0014][adr14]).
  Sign: a ruling or a notice that treats one so.
- Risk: a direct boot's state differs from the real boot.
  Sign: a test that passes with the user's dump and fails without it.

[adr6]: 0006-read-sources-by-tier-under-a-compatibility-test.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr14]: 0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md
[r212-direct]: ../research/topics/techniques/R2-12-firmware.md#what-direct-boot-does-not-remove
[r212-law]: ../research/topics/techniques/R2-12-firmware.md#law-and-policy-for-each-route
[r212-opt]: ../research/topics/techniques/R2-12-firmware.md#options-and-trade-offs
[r212-rec]: ../research/topics/techniques/R2-12-firmware.md#recommendation
[r212-imp]: ../research/topics/techniques/R2-12-firmware.md#implications-for-rustalgia
[r212-open]: ../research/topics/techniques/R2-12-firmware.md#open-questions
[r601-legal]: ../research/topics/synthesis/R6-01-system-scope.md#legal-risk
[r601-change]: ../research/topics/synthesis/R6-01-system-scope.md#what-would-change-the-order
[r601-rec]: ../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r603-fw]: ../research/topics/synthesis/R6-03-early-decisions.md#firmware
[r603-c8]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-8-firmware
[r603-rec]: ../research/topics/synthesis/R6-03-early-decisions.md#recommendation
[r604-feat]: ../research/topics/synthesis/R6-04-seed-requirements.md#features
[r604-priv]: ../research/topics/synthesis/R6-04-seed-requirements.md#privacy-and-legal-limits
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
