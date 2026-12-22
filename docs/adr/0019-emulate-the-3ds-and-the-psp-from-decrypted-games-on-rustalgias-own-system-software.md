---
title: Emulate the 3DS and the PSP from decrypted games on Rustalgia's own system software
status: draft
date: 2026-12-21
---

# Emulate the 3DS and the PSP from decrypted games on Rustalgia's own system software

## Contents

<!-- toc -->

## Context

The 3DS and the PSP are the first protected systems after the DS that the target order would emulate:
the 3DS alone in wave 4, and the PSP in wave 6 ([`R6-01`][r601-rec]).
A protected system is one whose retail games are encrypted or signed ([ADR 0014][adr14]).
To take a system up, in ADR 0014's and R6-01's words, is to decide to build Rustalgia's emulator of it;
this ADR says "emulate".
[ADR 0014][adr14] requires a decision for each protected system before it is built,
recording what the system protects and what counts as decrypted input for it,
and [ADR 0015][adr15] leaves the default firmware path of an encrypted system to the same decision.
The 3DS stays provisional in the plan until this decision is approved
([ADR 0014][adr14]), and the requirements roadmap's item for consoles, RQ1-01, waits on it as RQ0-02.

What each console protects, by the research:

- **3DS games:** every retail title, on a card or downloaded, is encrypted; an NCCH's extended header, ExeFS,
  and RomFS are encrypted "unless the NoCrypto flag is set" ([`R1-03`][r103-disc]; [`R1-13`][r113-sum]).
- **3DS system software and storage:** four encryption schemes and more than fifty keys,
  and encrypted internal and SD storage ([`R1-13`][r113-hard]).
- **PSP games:** a disc's `EBOOT.BIN` is encrypted ([`R1-03`][r103-disc]),
  and an emulator that runs dumps decrypts encrypted `EBOOT.BIN` and PGD data files ([`R1-20`][r120-other]).
- **PSP system software:** encrypted, with signature checks by the KIRK block (a lead, in [`R1-20`][r120-legal]).
  No note covers the PSP's storage.

Constraints:

- Every filing, judgment, and notice found against a console emulator targets decryption at run time with keys the user
  supplies; none was found against decrypted input ([`R0-02`][r002-rec]).
- An embedded key was cited in a maker's letter to Valve over Dolphin ([`R0-02`][r002-keys]).
- Citra ended with the yuzu settlement, the one 3DS notice found in GitHub's archive pleads decryption of eShop files,
  and Nintendo of Europe's 3DS terms,
  which bind users who accepted them, bar emulating the console ([`R1-13`][r113-legal]).
- No action by Sony against a PSP emulator was found; the enforcement on record is Apple's and Google's,
  against PPSSPP's store apps.
  Sony's PSP licence grants use "solely on your PSP™ system" ([`R1-20`][r120-legal]).
- R6-01 grades the 3DS's test oracles Weak and the PSP's Good ([`R6-02`][r602-acc]).
  No published suite tests the 3DS's ARM11 or PICA200 against hardware, and the open 3DS suites,
  crossbar9 and Teakra's testers, run only on a console ([`R1-13`][r113-tests]).

Already decided, and not reopened here: Rustalgia holds no decryption code and no key,
accepts only decrypted input for a protected system it takes up,
refuses an encrypted image with a message that names no tool,
and neither links to nor explains a dumping or decryption tool
([ADR 0014][adr14]);
Rustalgia's own firmware services are written by a six-step process,
and no maker's firmware and no other project's replacement is shipped
([ADR 0015][adr15]); and Rustalgia connects to no maker's online service ([ADR 0014][adr14]).

The owner's decisions, given in an interview on 2026-12-21:

- Rustalgia emulates both consoles: the 3DS, a must-have for the owner, in wave 4, and the PSP in wave 6.
- Both accept decrypted input only, with no keys, no signature checks, and no downloads.
  The owner accepts that most PSP dumps players hold today will be refused.
- Both run Rustalgia's own high-level system software, built only from open sources and published tests,
  with the player's own plain system files as an option, never required.
- The project has no console to test on and will buy none.
- One ADR covers both consoles.
- The high-level systems share one runtime, which [ADR 0020][adr20] records.
- A game's system fonts come from the player's own font file if supplied, else from Rustalgia's own look-alike,
  else from a plain font of Rustalgia's own.

Left to design: how a core tells a plain title from an encrypted one, each console's services, and its fonts.

## Options considered

Two questions are weighed: how encrypted games are handled, from [`R0-02`][r002-opt]'s options 1 to 3,
and what runs in place of the maker's system software, from [`R2-12`][r212-rec]'s routes;
[`R1-13`][r113-enc] and [`R1-20`][r120-enc] weigh both for each console.

### Do not emulate them now

- **What:** leave both consoles in the list of encrypted consoles that wait for a decision.
- **For:** no circumvention filing, judgment, or notice describes an emulator of unencrypted systems only.
- **Against:** the 3DS is in the owner's first tier and the owner's chosen challenge for wave 4 ([`R6-01`][r601-rec]).
- **Evidence:** [`R0-02`][r002-opt], option 1.

### Decrypted input only

- **What:** read only titles that are plain when opened, and refuse the rest.
- **For:** the project holds no key and performs no decryption, as [ADR 0014][adr14] already requires.
- **Against:** a player must make each title plain with tools Rustalgia may not name.
- **Evidence:** Tanuki3DS takes decrypted input only ([`R1-37`][r137-tan]), and Azahar does
  for dumps ([`R1-13`][r113-legal]).

### Decrypted dumps, plus an embedded key

- **What:** as above, with a published key built in for content the player downloads, or for every title.
- **For:** downloads and existing encrypted dumps work unaided.
- **Against:** an embedded key drew a maker's letter; Azahar's downloads resemble the conduct the freeShop notice pleads
  (inference, in [`R1-13`][r113-rec]); and [ADR 0014][adr14] would have to be superseded.
- **Evidence:** Azahar for the 3DS ([`R1-36`][r136-keys]); PPSSPP for the PSP (inference, in [`R1-20`][r120-legal]).

### Keys the player supplies, decrypted at run time

- **What:** ship no key, and decrypt each title as it loads with the player's keys.
- **For:** every encrypted dump the player has works.
- **Against:** it is the conduct the yuzu complaint and every later notice describe as trafficking.
- **Evidence:** Citra, Panda3DS, and Mikage for the 3DS ([`R1-13`][r113-legal]).

### Rustalgia's own system software, with the player's plain files optional

- **What:** Rustalgia's own high-level kernel and services by default;
  a module the player supplies already plain may run in its place.
- **For:** nothing of the maker's is needed, and the player's files can fill a service Rustalgia cannot yet write.
- **Against:** the high-level system must be written without reading any emulator's version, so it grows slowly.
- **Evidence:** every high-level 3DS emulator combines the two ([`R1-13`][r113-sys]);
  PPSSPP runs a few firmware libraries as real code when the user has firmware ([`R2-12`][r212-hyb]).

### Low-level emulation from the player's boot ROMs and storage

- **What:** run the maker's own boot chain and system from the player's dumps.
- **For:** the most accurate path.
- **Against:** the boot ROMs hold the keys and the storage is encrypted, so it needs keys ([`R1-13`][r113-sys]).
- **Evidence:** Corgi3DS and 3Beans for the 3DS ([`R1-13`][r113-sys]); KanaStation for the PSP ([`R1-20`][r120-enc]).

## Decision

We will emulate the 3DS and the PSP, accept only decrypted input for each,
and run each on Rustalgia's own high-level system software, with the player's own plain system files as an option.
This is [`R0-02`][r002-rec]'s recommendation for an encrypted system,
and the content and system-software recommendations of [`R1-13`][r113-rec] and [`R1-20`][r120-rec],
as the owner decided them on 2026-12-21.

### What counts as decrypted input

```mermaid
flowchart LR
  file[The player opens a 3DS or PSP title] --> plain{Is every part it runs plain?}
  plain -->|yes| run[It runs on Rustalgia's own system]
  plain -->|no| refuse[Refused: the message says it is encrypted and names no tool]
  sys[The player's own plain system files] -.->|optional, by module| run
```

- **3DS, accepted:** a card image, an installable title, an update,
  or downloadable content whose NCCH parts are all plain; and homebrew.
  Any title with an encrypted part is refused.
- **PSP, accepted:** a disc image or a downloaded title whose `EBOOT.BIN`, every module it loads,
  and every data file it reads are plain; and homebrew.
  Any title with an encrypted `EBOOT.BIN`, module, or data file is refused.
- **The test is what is plain, not where it came from.**
  How a title became plain is no part of Rustalgia ([ADR 0014][adr14]).
- **An encrypted title is refused whole.**
  Nothing of it runs, as [ADR 0014][adr14] requires, even where some of its files are plain.
- **Compression is not encryption,** as [ADR 0014][adr14] defines its terms,
  so a compressed container of a plain title is plain input.
- **Telling plain from encrypted uses no key.**
  A flag or a structure the title carries decides it ([`R1-03`][r103-disc] names the 3DS's flag); the rest is design.

### What Rustalgia never does for these consoles

The first two lines are the owner's decisions; the rest follow from [ADR 0014][adr14] and [ADR 0015][adr15],
as this ADR reads them for these consoles.

- **No check of a maker's signature or a logo's HMAC.**
  Either would need a value that authenticates, which [ADR 0014][adr14] counts as a key;
  [`R2-11`][r211-keys] finds the 3DS logo ends in an HMAC.
  What a title draws in emulation, its own logo included, is the title's ([ADR 0015][adr15]).
- **No download** from an eShop, a store, or an update server.
- **No installing of a firmware update carried on a game disc,** as PPSSPP does ([`R2-12`][r212-hyb]).
- **No import or export of a real console's encrypted saves or storage.**
  A save Rustalgia writes for these consoles is plain and its own.
- **No low-level boot** from boot ROMs, internal storage, or a console's keys ([`R1-13`][r113-sys]).

### System software

- **Rustalgia's own high-level system is the default path for both consoles,** in the "Encrypted" class of
  [ADR 0015][adr15], written by its six-step process on the shared runtime of [ADR 0020][adr20].
- **The player's own plain system files are an optional path, never required.**
  A module or a font the player supplies already plain runs in place of Rustalgia's own, one module at a time,
  behind [ADR 0015][adr15]'s firmware interface, and the path that ran is recorded.
  An encrypted system file is refused like an encrypted title.
- **Fonts come in three steps** (the owner's decision):
  1. the player's own plain system font, when one is supplied;
  2. otherwise a look-alike font of Rustalgia's own,
     matching the console's font in size first and in shape as far as public material allows,
     drawn independently and never taken from a maker's font file;
  3. otherwise a plain font of Rustalgia's own, where a font cannot yet be matched.

  PPSSPP's own fonts, "close in metrics", work for most PSP games ([`R2-12`][r212-hyb]).
- **Other system data is Rustalgia's own too,** a separate legal item under [ADR 0015][adr15];
  no maker's data and no other project's replacement data or fonts are shipped
  (other projects' data is closed, inference in [`R2-12`][r212-hyb]).
- **What the system is written from**, with no console of the project's:
  - 3DS: 3dbrew where a fact does not come from firmware analysis ([`R1-13`][r113-rec]),
    and libctru and citro3d for how a program calls each service ([`R0-05`][r005-ds]); libctru states no origin
    ([`R0-05`][r005-ds]), so a behaviour taken from it waits for a hardware test, as from any source of unstated origin.
    crossbar9's and Teakra's suites help only where others publish results from a console ([`R1-13`][r113-tests]).
  - PSP: PPSSPP's published hardware measurements, vfpu-docs, YAPSPD,
    the prose documents of PPSSPP's that the source register leaves open, and the PSPSDK headers ([`R1-20`][r120-rec]).
  - A behaviour taken from firmware analysis or of unstated origin waits until a hardware test confirms it,
    as step 2 of [ADR 0015][adr15]'s process requires.
- **This drops half of R1-13's oracle advice.**
  [`R1-13`][r113-rec] recommends the project's own 3DS console tests, which need a console the project will not have.

### Where this differs from ADR 0014

[ADR 0014][adr14] says each protected system is decided by an ADR of its own.
This ADR decides two, by the owner's choice of 2026-12-21,
and keeps each console's lines apart in its tables so that either can be read alone.
A change to one console's part supersedes this ADR, and the new ADR restates the other console's part unchanged.
The difference is to be noted on [issue 249][i249] for P2-01.

### Why

- Every action found concerns run-time decryption or an embedded key,
  and a project that performs neither and holds no key is furthest from those facts ([ADR 0014][adr14]).
- For the 3DS, decrypted dumps are already what its leading emulators ask of players
  (inference, from [`R1-13`][r113-legal] and [`R1-37`][r137-tan]).
- For the PSP, the hardware measurements others publish make it the better-documented of the two
  (inference, in [`R6-01`][r601-rec]).
- The optional path to the player's own files is the only way to fill a service that waits
  for a hardware test the project cannot run (inference, this ADR's).

Revisit this if a notice or ruling is found against an emulator that accepts only decrypted input
([ADR 0014][adr14]), or if Nintendo or Sony acts against a high-level system of the kind decided here.

## Consequences

- Easier: the 3DS is no longer provisional in the target order, and RQ1-01 can write both consoles' requirements.
- Harder: most PSP dumps players hold keep an encrypted `EBOOT.BIN`, because PPSSPP decrypts it, so they are refused,
  and the refusal cannot point anywhere (inference, from [`R1-20`][r120-legal]).
- Harder: the 3DS's own system grows only as fast as open sources allow, with almost no hardware results to check it.
- Given up: downloads from the makers' servers, their online services, real consoles' saves, and whatever needs a key,
  such as multiplayer, amiibo, and eShop access in Azahar, by Azahar's own account ([`R1-36`][r136-keys]).
  Also given up, from memory and unverified: any game that asks the system to decrypt or sign its own data at run time,
  where that data is not already plain.
- Work created: RQ1-01's requirement files for both consoles; the shared runtime of [ADR 0020][adr20];
  each console's check for plain input, in design; and the note on [issue 249][i249].
- Risk, recorded as a finding: decrypted input is untested in any court,
  and the United Kingdom has no interoperability exception ([`R0-02`][r002-rec]).
  Running a title without its console's signature checks may count as passing an access control;
  R0-02 records the question as undecided for lock-out checks ([`R0-02`][r002-open]),
  and applying it to these checks is this ADR's reading.
  Sign: a notice or ruling against decrypted-input emulation, or one that treats a skipped check as circumvention.
- Risk, recorded as a finding: no decision says a player's own copy of system software is lawful ([`R2-12`][r212-law]);
  Sony's PSP licence ties its software to the console ([`R1-20`][r120-legal]),
  and Nintendo of Europe's terms bar users who accepted them from emulating the 3DS ([`R1-13`][r113-legal]).
  Rustalgia keeps the player's files optional and ships none.
  Sign: a notice that names an emulator's optional firmware path, or action under those terms.
- Risk, recorded as a finding: a look-alike font may copy a protected typeface design.
  The United States does not protect a typeface's design,
  but the United Kingdom protects one for 25 years after it is first marketed,
  and the European Union allows it as a registered design ([`R0-04`][r004-const]).
  By that rule the PSP's fonts would be free in the United Kingdom about 2029 and the 3DS's about 2036 (inference);
  no note says whether a console font was registered.
  Sign: a notice that names a font; the look-alike is then replaced by the plain font where it applies.
- Risk: a store refuses the app because it "can open video games files without the appropriate authorisation",
  as Apple once refused PPSSPP's paid app ([`R1-20`][r120-legal]).
  Sign: a refusal on those grounds; the store builds' item, RQ2-14, weighs it.

[adr14]: 0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md
[adr15]: 0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md
[adr20]: 0020-share-one-high-level-system-runtime-among-the-consoles-that-need-one.md
[i249]: https://github.com/jsamuelsen11/rustalgia-emu/issues/249
[r002-keys]: ../research/topics/policy/R0-02-legal-baseline.md#keys
[r002-open]: ../research/topics/policy/R0-02-legal-baseline.md#questions-no-court-was-found-to-have-decided
[r002-opt]: ../research/topics/policy/R0-02-legal-baseline.md#options-and-trade-offs
[r002-rec]: ../research/topics/policy/R0-02-legal-baseline.md#recommendation
[r004-const]: ../research/topics/policy/R0-04-glossary-and-conventions.md#constants-single-values-and-short-sequences
[r005-ds]: ../research/topics/policy/R0-05-source-map.md#nintendo-ds-dsi-and-3ds
[r103-disc]: ../research/topics/systems/overview/R1-03-primer-sixth-generation.md#discs-and-what-arrives-as-a-plain-image
[r113-enc]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#how-to-handle-encrypted-content
[r113-hard]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#what-makes-the-family-hard
[r113-legal]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#legal-exposure
[r113-rec]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[r113-sum]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#summary
[r113-sys]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#how-to-handle-system-software
[r113-tests]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#tests-oracles-and-published-results
[r120-enc]: ../research/topics/systems/sony/R1-20-psp-and-vita-family.md#how-encrypted-content-and-firmware-are-handled
[r120-legal]: ../research/topics/systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[r120-other]: ../research/topics/systems/sony/R1-20-psp-and-vita-family.md#other-psp-emulators
[r120-rec]: ../research/topics/systems/sony/R1-20-psp-and-vita-family.md#recommendation
[r136-keys]: ../research/emulators/nintendo/R1-36-azahar.md#content-keys-and-project
[r137-tan]: ../research/emulators/nintendo/R1-37-panda3ds.md#comparison-with-tanuki3ds
[r211-keys]: ../research/topics/techniques/R2-11-media-formats.md#keys-checks-and-provenance-by-format
[r212-hyb]: ../research/topics/techniques/R2-12-firmware.md#hybrids-and-firmware-the-emulator-fetches
[r212-law]: ../research/topics/techniques/R2-12-firmware.md#law-and-policy-for-each-route
[r212-rec]: ../research/topics/techniques/R2-12-firmware.md#recommendation
[r601-rec]: ../research/topics/synthesis/R6-01-system-scope.md#recommendation
[r602-acc]: ../research/topics/synthesis/R6-02-quality-targets.md#accuracy
