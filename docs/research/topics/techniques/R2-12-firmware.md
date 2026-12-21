---
title: "Firmware: boot ROMs, replacements, and emulating a console's operating system"
roadmap_item: R2-12
status: approved
date: 2026-12-02
---

# Firmware: boot ROMs, replacements, and emulating a console's operating system

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [Terms and routes](#terms-and-routes)
  - [What each system boots with](#what-each-system-boots-with)
  - [Direct boot: where the post-boot state is documented](#direct-boot-where-the-post-boot-state-is-documented)
  - [What direct boot does not remove](#what-direct-boot-does-not-remove)
  - [Small BIOSes and whole operating systems](#small-bioses-and-whole-operating-systems)
  - [Hybrids, and firmware the emulator fetches](#hybrids-and-firmware-the-emulator-fetches)
  - [Shipped images and other projects' replacements](#shipped-images-and-other-projects-replacements)
  - [Law and policy for each route](#law-and-policy-for-each-route)
  - [What a replacement may be written from](#what-a-replacement-may-be-written-from)
  - [Corrections to earlier notes](#corrections-to-earlier-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Require the user's dump](#1-require-the-users-dump)
  - [2. Direct boot from a documented post-boot state](#2-direct-boot-from-a-documented-post-boot-state)
  - [3. Rustalgia's own replacement image, written clean-room](#3-rustalgias-own-replacement-image-written-clean-room)
  - [4. High-level emulation of system software](#4-high-level-emulation-of-system-software)
  - [5. The maker's own files, published or from the user's console](#5-the-makers-own-files-published-or-from-the-users-console)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should handle firmware, system by system, within the project's rules and the law:
whether to require the user's dump, start games from a documented post-boot state, write its own replacement,
or emulate the system software at a high level.
It is not legal advice.

The answer follows what the hardware asks of the game.
Systems with no firmware start from their power-up state;
systems whose boot ROM only checks the game and hands over start from a post-boot state that hardware tests confirm;
systems whose games call a BIOS need high-level services that Rustalgia writes itself, with the user's dump optional;
and systems with an operating system need a high-level layer whose ceiling the surveys measure,
the PS2 starting from the user's BIOS and the encrypted ones left to [`R6-01`][ph6].
Where no clean description of the services exists, the user's dump stays required until a hardware test supplies one.

Three points matter most to Rustalgia.
Every existing replacement and high-level layer is closed under [ADR 0006][adr6],
and the project may not obtain firmware, so its own must be written from makers' documents, open references,
and hardware tests, and any fact a source took from firmware analysis needs a hardware test first.
Direct boot is no single table: the state depends on model, revision, and the cartridge header,
and mGBA has fixed its own about twenty times in ten years.
On the law, no decision makes a user's dump lawful, a replacement matches the facts of Connectix,
and no takedown aimed at a replacement or a high-level layer was found in the notes' records.

The note recommends a firmware class for each system, one firmware interface in the core for every class,
and a written process, with hardware tests as its record, before any replacement is built; the owner decides.

## Scope

- Question: how should Rustalgia handle firmware for each system, within ADR 0006, the project's rules, and the law?
- Covered: boot ROMs, BIOSes, coprocessor program ROMs, and system software; the user's dump, direct boot, fast boot,
  replacement images, high-level emulation, and hybrids; the legal exposure of each;
  and the process a replacement would need.
  Left to other items: the interface between core and frontend ([`R2-10`][ph2]), save states
  and recordings ([`R2-08`][ph2]), media formats ([`R2-11`][ph2]), test suites ([`R2-15`][ph2]),
  which systems are taken up ([`R6-01`][ph6]), and every measurement on a console (phase 5).
- Builds on the approved notes by link and does not repeat them: [`R0-01`][r01-re], [`R0-02`][r02-o5],
  and [`R0-06`][r06-mem]; the primers [`R1-01`][p01-fw] to [`R1-04`][p04-os];
  the family surveys [`R1-10`][f10] to [`R1-27`][f27]; the emulator studies cited below;
  and the syntheses [`R1-90`][r90-fw] and [`R1-92`][r92-fw]; the surveys and studies record tiers and hazards.
- Outside sources, read on 2026-12-02 by tier under ADR 0006 and the [register][reg], are listed under Sources:
  open-tier documentation, pinned where it lives in a repository, the header comments of one open test file,
  and four court opinions.
  No open-tier emulator code was opened: the code that matters here is direct-boot set-up,
  which stands in for firmware and is closed in every tier, so no reader session was used.
- Closed paths not examined (a folder stands for its files): PPSSPP `Core/HLE`; Play `Source/iop`;
  Dolphin `Source/Core/Core/HW/DSPHLE`; Azahar `src/core/hle` and `src/audio_core/hle`; melonDS `src/dsp_hle`;
  the repositories `issotm/gb-bootroms`, `cult-of-gba/bios`, `azahar-emu/articsetuptool`,
  and `christopherpow/nes-test-roms`; and the `bios-math` file of mGBA's test suite.
  The direct-boot ranges that earlier studies skipped are listed under
  [Direct boot](#direct-boot-where-the-post-boot-state-is-documented) and were not opened here.
- Skipped inside open files under the hazard rule: Pan Docs `src/Power_Up_Sequence.md` at `f5cfcbc`, lines 107 to 150
  (the CGB compatibility palette tables, data derived from the boot ROM);
  GBATEK `gba.md` at `64b5087`, lines 16468 to 17460 except 17366 to 17410
  (the BIOS function chapters, firmware behaviour of unstated origin; lines 16517 to 16523 may concern BIOS dumps);
  GBATEK `ds.md` at `64b5087`, everything outside lines 1100 to 1125, 9979 to 10010
  (with key, secure-area, CRC, and logo lines filtered out),
  and 15899 to 15915, because the file holds DSi key and encryption sections that the register closes;
  Mooneye Test Suite `acceptance/boot_regs-dmgABC.s` at `31510e1`, lines 26 to 66
  (the test body with the expected boot ROM output; only the header comments were read);
  and [`R1-10`][f10] lines 397 to 398, an inference from a boot ROM hash match, whose hash was not carried over.
- Refused or blocked (research log): the guard blocked DuckStation's README (closed)
  and a commit look-up in Flycast (walled); Sega Retro's TMSS article returned a bot challenge,
  and a guessed Plutiedev address returned 404.
  One gatherer stopped reading the FOSDEM 2024 Panda3DS slides at a slide showing a high-level 3DS service's code,
  and another stopped at the melonDS FAQ's BIOS section, a dumping guide; nothing was recorded from either.
  A search of GitHub's notice archive for replacement-BIOS projects was not made,
  because a search across a repository is outside the gatherers' rules.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass fetched each disputed source again and corrected the note.
  A claim that restates one note carries no marker, and a marker that note carries is kept.
  Nothing was built or run; every figure is a published one.

## Findings

### Terms and routes

- The [glossary][gloss] fixes boot ROM, BIOS, firmware, system software, and high-level emulation (HLE).
  This note adds three terms of its own.
  **Direct boot** sets the state the firmware would leave and starts the game with no firmware present
  (mGBA's "skip BIOS", melonDS's "direct boot").
  **Fast boot** runs the user's real firmware and skips its intro or shell, so it still needs a dump.
  A **replacement image** is an independently written firmware image that runs on the emulated processor,
  as distinct from HLE, which answers the firmware's services in host code.
- Five routes appear across the studies: the user's dump, required; the user's dump optional,
  with a built-in replacement or HLE as fallback; direct boot with no firmware;
  a high-level operating system that replaces kernel and services; and maker images, or images of unstated origin,
  shipped in the tree (inference from the notes below).
  [`R1-90`][r90-fw] records the surveys' default moving from the user's dump toward HLE as the generation rises.
- [`R1-92`][r92-fw] sorts what users meet into nothing to supply, an optional dump for accuracy, a required dump,
  and keys or the user's firmware.
  It records confusion where the route is unclear, as in bsnes's README and Mesen's GBA start.
  Removing the step sells: Delta's DS core stopped needing BIOS files in 1.6 ([`R1-65`][s65]),
  and Play's README says an external BIOS file "is not necessary or possible" ([`R1-43`][s43-hle]).

### What each system boots with

[`R1-01`][p01-fw] sorts the 8-bit and 16-bit systems into three groups: no firmware,
a boot ROM that checks the game and hands over, and firmware that games call or that loads them.
From the fifth generation a fourth kind appears, an operating system that games call through libraries or system calls,
often behind encryption ([`R1-03`][p03-o1]; [`R1-04`][p04-os]).
The table applies these classes to each system; it is built for this note from the notes in its last column.
"No-file start" says whether the evidence supports starting games with no user firmware;
"own HLE" means only through services Rustalgia writes itself.

| System | Boots games with | Routes recorded | No-file start | Source |
|---|---|---|---|---|
| NES, 2600, SG-1000, Mark III, HuCard, Virtual Boy | nothing | none needed | yes | [`R1-01`][p01-fw] |
| Famicom Disk System | 8 KiB BIOS with a disk API | user's dump everywhere | own HLE, untested | [`R1-15`][f15] |
| SNES | 64-byte sound boot ROM | bsnes ships a copy; others ask for none | own upload handshake | [`R1-15`][f15] |
| SNES coprocessors | DSP and ST program ROMs | user files; HLE for five chips | some chips | [`R1-50`][s50] |
| Game Boy, Color | checking boot ROM | direct boot in most; dump optional | direct boot | [`R1-10`][f10] |
| Game Boy Advance | 16 KiB BIOS games call | built-in HLE; replacement; dump | own HLE | [`R1-11`][f11] |
| DS | two BIOSes and firmware | direct boot with HLE BIOS by default | own HLE | [`R1-12`][f12] |
| DSi mode | NAND and keys | user's dumps | no | [`R1-12`][f12] |
| Nintendo 64 | PIF boot, CIC lock-out chip | high-level boot in most | yes, bar CIC answers | [`R1-16`][f16] |
| 64DD | the drive's IPL | user's dump wherever a need is stated | no | [`R1-16`][f16] |
| GameCube | IPL; games carry their own OS | IPL skipped by default | direct boot | [`R1-17`][f17] |
| Wii, Wii U | IOS; Cafe OS | HLE in Dolphin, Cemu, decaf-emu | own HLE; keys | [`R1-17`][f17] |
| 3DS, Switch | kernel and services | HLE kernel; user's keys and modules | own HLE; keys | [`R1-13`][f13] |
| PlayStation | 512 KiB BIOS | dump; closed OpenBIOS; ReARMed HLE | own HLE | [`R1-18`][f18]; [`R1-02`][p02-fw] |
| PlayStation 2 | 4 MiB BIOS | dump in PCSX2; HLE in Play! | own HLE, large | [`R1-19`][f19] |
| PSP, Vita | OS modules; encrypted | HLE in PPSSPP; maker download in Vita3K | own HLE; keys | [`R1-20`][f20] |
| PS3 to PS5 | OS libraries; encrypted | maker modules or HLE per library | own HLE; keys | [`R1-21`][f21] |
| Master System, Game Gear, Genesis | export BIOS; TMSS | optional | yes or direct boot | [`R1-22`][f22] |
| Sega CD | BIOS | required by every emulator stating a rule | no | [`R1-22`][f22] |
| 32X | boot ROMs for both processors | none asked; jgenesis bundles files | own HLE, untested | [`R1-22`][f22] |
| Saturn | BIOS; CD block program | required; HLE in Yabause lags | weak | [`R1-23`][f23] |
| Dreamcast | BIOS and flash | HLE default in Redream | own HLE | [`R1-23`][f23] |
| Xbox | boot ROM, flash, disk | dumps in xemu; HLE kernel in Cxbx | own HLE kernel | [`R1-24`][f24] |
| Arcade BIOS boards, Neo Geo | system ROM games call | user's BIOS set | no | [`R1-25`][f25] |
| 3DO, CD-i, PC-FX, Lynx, others | BIOS or exec | user's dump the norm | no, for most | [`R1-26`][f26] |
| Home computers | ROM is OS and BASIC | user ROMs; shipped by permission | by permission | [`R1-27`][f27] |

- The 2600, HuCard, and Virtual Boy placements rest on [`R1-26`][f26] as well;
  [`R1-01`][p01-fw] marks the 2600 and HuCard placements as from memory.
- The SNES coprocessor row rests on [`R1-50`][s50] and [`R1-15`][f15]: bsnes has HLE for the DSP-1, DSP-2, DSP-4,
  and ST010, and for the Cx4, which without the user's file runs at low level with built-in data;
  it has none for the DSP-3, ST011, and ST018.
  Near wrote that only the DSP-1 and DSP-2 HLE gave exact results, and that the program ROMs were read by decapping
  ([`R1-15`][f15]; lead there), so an owner cannot dump them with cartridge tools (inference in R1-15).
- For the Saturn, no open source read lists the services a high-level BIOS must provide, and for the 3DO, CD-i,
  and N-Gage the services are described only by closed code or firmware analysis ([`R1-23`][f23]; [`R1-26`][f26]).
- GameCube games carry their own operating system, so there is no system-call boundary to emulate there;
  the libretro core still warns that titles relying on the IPL's fonts can fail without it
  ([`R1-17`][f17]; [`R1-03`][p03-rec]).

### Direct boot: where the post-boot state is documented

- **Game Boy.**
  [Pan Docs, "Power-Up Sequence"][pd-pus] gives post-boot processor registers for nine model and mode columns
  and the hardware registers at hand-off, and states their origin:
  the processor tables "were obtained from analysis of" the boot ROM disassemblies
  and confirmed with seven Mooneye tests "plus some extra testing"
  (line 265); the hardware table rests on four `boot_hwio` tests (line 345).
  Only the test-confirmed part is admissible under [`R1-01`][p01-rec]'s rule.
  The state depends on the cartridge as well as the model: on the DMG and MGB two flags follow the header checksum,
  and on the CGB and AGB in DMG mode a register follows a sum over the title when the licensee is Nintendo
  (footnotes, lines 236 and 251 to 262; observed),
  so a direct boot computes part of its state from the header (inference).
  Some values are unknown, `DIV`, `STAT`, and `LY` on the SGB and CGB among them.
  For the SGB the page says "Since this boot ROM's duration depends on the header's contents,
  a general answer can't be given." (line 331);
  for the CGB and AGB the duration depends on the header and also on the player's inputs in compatibility mode
  (line 334).
  Pan Docs warns that some of the page "may contain errors" (lines 203 to 206).
- On the CGB, the boot ROM switches a monochrome game into compatibility mode and writes its palettes
  ([Pan Docs][pd-pus], lines 74 to 94; observed);
  a direct boot must make the mode switch itself and choose a palette without the boot ROM's table,
  which [`R1-10`][f10] replaces with a default palette set (inference).
- The [Mooneye Test Suite][mts-readme] checks boot state per model:
  the header of `boot_regs-dmgABC` lists the models it passes and the seven it fails on hardware
  ([boot_regs-dmgABC][mts-dmg], lines 21 to 25),
  and the suite's `misc` class holds "extra tests for CGB / AGB hardware that are not part of the main suite"
  ([README][mts-readme], line 18).
  So the Color and Advance values rest on that extra class alone ([`R1-01`][p01-fw]).
- **NES.**
  With no firmware, the post-boot state is the power-up state.
  The [NESdev CPU page][nes-cpu] measured one NTSC front-loader and gives separate columns for power-on and reset;
  the [PPU page][nes-ppu] records Blargg's 2008 measurements:
  several PPU registers ignore writes for about 29,658 cycles of the CPU clock after power or reset,
  front-loaders reset the CPU and PPU together and top-loaders only the CPU,
  and the vertical-blank flag is random at power (observed).
  An emulator needs power-on and reset as separate paths, with the revision as a parameter (inference).
- AccuracyCoin removed its power-on register test
  because "many consoles were found to have noise in these registers at power on",
  and its ungraded draw test says there is no canonical power-on state for them
  ([AccuracyCoin README][accoin], lines 536 to 541 and 866 to 873).
  The NESdev table of fixed power-on values from one console is therefore a default, not a fact (inference).
  NESdev recommends that emulators offer a random power-up state
  ([CPU page][nes-cpu]; observed),
  and Pan Docs records emulators filling uninitialised RAM with a constant, random values, or hardware-like patterns
  ([Pan Docs][pd-pus], lines 209 to 215).
- **WonderSwan.**
  [WSdev, "Boot ROM"][wsdev] gives the state at console power-on and at the start of cartridge execution, tested,
  by the page, on the SPHINX2 chip with the default splash screen only (observed).
  After boot, memory is cleared except a short stub that locks out the boot ROM;
  its bytes are boot ROM residue and are not recorded (observed).
- **Game Boy Advance.**
  [GBATEK][gbatek-gba] has no table of the state after boot.
  The nearest descriptions are the reset service's account of what it clears and sets
  (lines 17378 to 17405; observed),
  a BIOS service of unstated origin that needs a hardware test before use ([`R1-11`][f11]);
  the default use of the top 256 bytes of work RAM
  (lines 540 to 546);
  and `POSTFLG`, which the BIOS sets after the first boot
  (lines 4880 to 4895; observed), so a direct boot sets it too (inference).
  The BIOS region reads back the most recently fetched BIOS opcode when the program counter is outside it
  (lines 9126 to 9134);
  that value is a word of firmware, so a direct boot cannot reproduce it from a clean source (inference).
  No GBA test of post-boot state was found
  (searched the `jsmolka/gba-tests` and `mgba-emu/suite` listings and the suites [`R1-11`][f11] names).
- **DS.**
  GBATEK's DS file at the same commit
  (`ds.md`, not linked because it also holds DSi key sections that the register closes)
  says the header gives, for each processor, a ROM offset, an entry address, a load address, and a size
  (lines 9979 to 10010; observed),
  so a direct boot copies both binaries and starts each processor at its entry (inference).
  User settings live in RAM and in the firmware flash
  (lines 15899 to 15903),
  so a direct boot places them in RAM, and an ARM7 BIOS protection register that the boot code sets must be set too
  (lines 1100 to 1120; inference).
  The [melonDS README][mel-readme] says "Firmware boot
  (not direct boot) requires a BIOS/firmware dump from an original DS or DS Lite." (line 22).
- **PlayStation, N64, Genesis.**
  [`R1-02`][p02-fw] records that the PS1 boot sequence is known only from firmware. [ps1-tests][ps1t] loads tests
  as executables and warns that "these .exes has SP set to 0"
  (line 92), so direct executable loading must supply what the BIOS loader would (inference).
  The N64 boot is described only on N64brew pages the register closes, and the Genesis TMSS only by a Plutiedev lead
  ([`R1-02`][p02-fw]; [`R1-01`][p01-fw]).
  No published boot-state test was found for the GBA, DS, PS1, N64, or Sega systems
  (searched the notes' test sections and the listings above).
- Every open emulator's direct-boot code met so far was skipped under the stop rule, because it stands in for firmware:
  melonDS and DualSOUP ([`R1-34`][s34-scope]), dust
  and rustboyadvance-ng ([`R1-67`][s67-dust]), mGBA ([`R1-32`][s32-scope]), jgenesis ([`R1-62`][s62-scope]),
  ares's N64 power-on values ([`R1-60`][s60-scope]), DuckStation's fast boot and executable loading ([`R1-40`][s40]),
  PCSX2's boot hooks ([`R1-42`][s42-scope]), and Lazuli's IPL paths ([`R1-53`][s53-laz]);
  each note gives the range or names the files.
  So Rustalgia has no clean description of any emulator's direct-boot code,
  and its state must come from documents and hardware tests (inference).

### What direct boot does not remove

- **Drift.** mGBA has offered to skip the BIOS since 0.2.0 in 2015,
  and its CHANGES record about twenty fixes to the skipped-BIOS state since: Game Boy video and register values,
  the initial `DIV`, CGB RAM patterns, GBA video timing
  ("Start timing mid-scanline when skipping BIOS", 0.7.0),
  and one as late as 0.10.5 in 2025 ([mGBA CHANGES][mgba-changes]; counted from the file).
  Each is a case where the set state differed from the boot's (inference).
  Gambatte's boot-ROM-less start also moved: a BizHawk 2.5 change to it broke older recordings,
  and timing parity holds only with real boot ROMs ([`R1-31`][s31]).
- **Services after boot.**
  GBA, DS, PS1, and FDS games call the BIOS after starting, so direct boot without a dump still needs HLE
  ([`R1-01`][p01-fw]; [`R1-02`][p02-fw]; [`R1-11`][f11]).
  The N64 lock-out chip still has to answer CIC-NUS-6105 games, and the code
  that answers it in emulators is closed ([`R1-16`][f16]).
  DS direct boot runs only a dump whose secure area is already decrypted, and dust refuses other cards
  ([`R1-12`][f12]; [`R1-67`][s67-dust]).
- **Boot features.**
  A direct boot loses the CGB's per-game colourisation and the boot timing of the SGB and CGB ([`R1-10`][f10]).
- **Homebrew.** mGBA skips the BIOS for a ROM with an invalid logo, so homebrew without Nintendo's logo runs (0.10.0),
  and for multiboot images (0.8.1) ([mGBA CHANGES][mgba-changes]).
  A direct boot performs no logo check at all (inference).

### Small BIOSes and whole operating systems

- **Small BIOS, high level.**
  Mednafen uses "Built-in high-level BIOS emulation" by default and a real BIOS through a setting
  ([Mednafen GBA][mdf-gba], "BIOS").
  mGBA's README lists "A built-in BIOS implementation, and ability to load external BIOS files"
  ([mGBA README][mgba-readme], line 24),
  and its FAQ says there are no GBA games that fail to boot, without saying which BIOS that assumes
  ([mGBA FAQ][mgba-faq]; observed).
  Redream uses its own BIOS by default, without the boot animation and the audio CD player,
  and its list counts 921 games, 96.14 %, playable to the end, without stating which BIOS the list used;
  Redream claims its replacement runs whatever runs with the retail BIOS ([`R1-23`][f23-rd]).
- **The cost.**
  SkyEmu states its full GBA timing pass only with the official BIOS
  and publishes no result with its replacement ([`R1-33`][s33]);
  the one mGBA list with both conditions shows 20 more timing passes and 134 more count-up passes with the official BIOS
  ([`R1-32`][s32]; lead). bsnes labels its coprocessor HLE "less accurate" in its own settings ([`R1-50`][s50]).
  DeSmuME says its built-ins serve only to load and run games and lack features of the console ([`R1-35`][s35]).
- **Whole operating system.**
  PPSSPP "simulates the BIOS and the entire internal operating system, so PSP games run without any firmware files"
  ([PPSSPP FAQ][pp-faq]),
  and its known-differences page says "We don't run the actual OS code."
  ([PPSSPP, "Known differences"][pp-kd], "The OS is simulated, not emulated").
  Its project calls full compatibility "difficult bordering on the impossible", lists 107 failing tests,
  and keeps 1,482 per-game exceptions ([`R1-44`][s44]); of 4,442 rated titles, 84 % are perfect or playable
  ([`R1-44`][s44-tests], calculated there).
  Play!
  carries a high-level BIOS and kernel, with no option to use a real one ([`R1-43`][s43-hle]);
  1,309 of 2,652 issues with a state, 49.4 %, are marked playable ([`R1-43`][s43-res]).
  Cxbx-Reloaded rates 166 of 1,032 titles, 16.09 %, playable to the end ([`R1-24`][f24-hle]),
  against 913 of 1,024 perfect or playable in xemu, which runs the user's dumps (calculated from [`R1-24`][f24-tests]).
  Xenia had 1,041 of 1,404 titles, 74 %, playable or in game in April 2021
  (calculated from [`R1-24`][f24-xenia]; "in game" titles counted).
  So a high-level layer can reach most of a library after years of work, and the projects differ in age and effort,
  so the gaps do not measure HLE alone (inference).
- **Why the surface matters.**
  A BIOS that offers boot and a set of calls is a far smaller surface than a multitasking operating system
  (inference from the counts above).
  PPSSPP's high-level folder holds 204 of the 588 files under `Core` ([`R1-44`][s44-arch]); Dolphin's high-level IOS,
  OS hooks, and DSP programs are 169 of its 698 core files ([`R1-53`][s53-arch]).
- **Timing is chosen, not measured.**
  Under a high-level kernel a call takes as long as its replacement chooses
  (inference in [`R1-43`][s43-idle]);
  Play detects idle loops with three heuristics ([`R1-43`][s43-idle]),
  and its author wrote that without idle-loop skipping about 75 % of the games he tested slowed ([`R1-43`][s43-poor]).
  PPSSPP keeps 276 per-game timing and pacing entries ([`R1-44`][s44]).
- **It locks other choices.**
  Azahar's recompiler emulates only user mode, which ties the design to a high-level kernel
  ([`R1-36`][s36]; inference in R1-36);
  PPSSPP's save states carry the replacement kernel's objects, so the format follows its internals
  ([`R1-44`][s44]; inference in R1-44); Play!
  has only its high-level path, so nothing checks it (inference in [`R1-43`][s43-poor]).
- **Firmware and CI.**
  Mesen skips every GBA test for want of a BIOS ([`R1-61`][s61]),
  PCSX2's PS2 test runner never reached CI because it needs the BIOS ([`R1-42`][s42-tests]),
  and Gambatte's hardware tests need the user's boot ROMs ([`R1-31`][s31]).
  A high-level path removes that gap: Play's runner boots each test on its own kernel ([`R1-43`][s43-tests]).

### Hybrids, and firmware the emulator fetches

- PPSSPP from 1.21 makes real firmware optional: "It's not needed for PSP games,
  but it gets you the original system fonts, and it's needed to run the XMB ... and to run PS1 games."
  ([PPSSPP FAQ][pp-faq]).
  With firmware installed, some font and video libraries, the PS1 emulator, and the system menu run as real code,
  and "The kernel underneath is still simulated." ([PPSSPP, "Known differences"][pp-kd]).
- Vita3K's high-level libc failed, by its 2021 report, so libc and other modules run from firmware code:
  the user supplies Sony's download, and Vita3K decrypts its modules
  ([`R1-20`][f20-vita]; the decryption is inference in R1-20, a key hazard).
  RPCS3 loads each PS3 library from Sony's update or replaces it ([`R1-21`][f21]).
  Azahar release 2120 added an option that runs every module needed for online play at low level,
  and says system files now need "a real 3DS and the new Artic Setup Tool"
  ([Azahar 2120][az-2120]); the tool is closed in the register.
- Emulators that acquire firmware for the user: PPSSPP installs the update carried on a game disc
  ([PPSSPP FAQ][pp-faq]),
  which [`R1-44`][s44] calls unpacking the maker's firmware on the emulator's own initiative
  (inference in R1-44); ReVita, a Vita3K port, downloads firmware from Sony's update server ([`R1-20`][f20-vita]).
  Azahar's own post, as [`R1-36`][s36-keys] records,
  holds that decryption with keys is the emulator's own circumvention even when the user supplies the keys,
  and Dolphin's embedded keys and decryption preceded its loss of Steam ([`R1-53`][s53]).
  This is recorded as a legal risk for any emulator that acquires or decrypts firmware itself.
- High-level layers still meet maker data, and mostly replace it.
  PPSSPP uses built-in PSP fonts, close in metrics, that "work well for most games"
  ([PPSSPP, "Known differences"][pp-kd]);
  Citra and Azahar ship open system archives and fonts, and Tanuki3DS open shared font and Mii data by default
  ([`R1-13`][f13-legal]; [`R1-13`][f13-other]); Vita3K leaves a font package to the user ([`R0-02`][r02-o6]).
  Each such data file is a legal item of its own,
  and other projects' replacement data are closed like their code (inference).

### Shipped images and other projects' replacements

- Several open emulators ship firmware images: bsnes builds in the 64-byte sound boot ROM,
  which its maintainer judged too small to be copyrighted, with the SGB boot ROMs and Cx4 data ([`R1-50`][s50]);
  ares ships 55 images of unstated origin ([`R1-60`][s60]);
  jgenesis ships three 32X boot ROM files and never asks the user ([`R1-62`][s62]);
  MartyPC holds 13 replacement BIOS images under an MIT label ([`R1-67`][s67-marty]);
  Lazuli ships copies of Dolphin's DSP ROMs ([`R1-53`][s53-laz]).
- NooDS runs "most things without any setup", needing the user's DS BIOS and firmware only "to boot the system menu"
  ([NooDS README][noods], lines 14 to 17);
  its credits name another emulator's BIOS and the Cult of GBA replacement as references for its own high-level BIOS
  (lines 55 to 57),
  so replacements are written with other replacements
  as references, a provenance pattern Rustalgia cannot follow (inference).
- Open-source replacements exist for the MSX (C-BIOS), Atari ST (EmuTOS), Amiga (AROS), Atari 8-bit (AltirraOS),
  PlayStation (OpenBIOS), PS2 (OpenPS2BIOS), Game Boy (SameBoy's boot ROMs), GBA (Cult of GBA and others), DS
  (DraStic's free BIOS),
  GameCube (Dolphin's DSP ROM), FDS (FreeDiskSysROM), and N64 (libdragon's boot code); every one is closed
  ([`R1-09`][c09]; [`R1-18`][f18]; [`R1-19`][f19]; [`R1-10`][f10]; [`R1-11`][f11]; [`R1-12`][f12]; [`R1-17`][f17];
  [register][reg]).
  OpenBIOS's own page says it was written from disassembly of a retail BIOS the author dumped ([`R1-18`][f18]),
  so reading a replacement imports firmware-derived detail at second hand (inference).
- What replacements say of themselves: C-BIOS lacks cassette, disk, and BASIC support ([`R1-09`][c09]);
  SkyEmu's lack features such as Game Boy colourising and are less accurate ([`R0-02`][r02-how]);
  Dolphin's DSP ROM has errors a console's does not ([`R1-17`][f17]).

### Law and policy for each route

This finding records legal risks; it is not legal advice.

- **Firmware is copyright.**
  Apple v Franklin (Third Circuit, 1983, preliminary injunction) held operating-system programs in ROM copyrightable
  and rejected treating them as a process or method of operation
  ([Franklin][franklin], "Copyrightability of Computer Operating System Programs").
  Franklin's engineer said rewriting the boot ROM was not feasible
  because of "too many entry points in relationship to the number of instructions in the program";
  the court answered that seeking total compatibility is "a commercial and competitive objective
  which does not enter into" the question of merger ([Franklin][franklin]).
  So a replacement must honour the entry points games call,
  and that need does not license copying the code behind them (inference).
- **Replacing the interface.**
  Sega v Accolade (Ninth Circuit, 1992, appeal from a preliminary injunction),
  in its reasoning on the first fair-use factor,
  accepted that Accolade copied only to discover the "functional requirements
  for compatibility with the Genesis console",
  which it called "aspects of Sega's programs that are not protected by copyright" ([Accolade][accolade]).
  Sony v Connectix (Ninth Circuit, 2000, appeal from a preliminary injunction) held the intermediate copies made
  while reverse engineering the BIOS a fair use,
  "necessary to permit Connectix to make its non-infringing Virtual Game Station function with PlayStation games"
  ([Connectix][connectix]).
  Its necessity finding rested in part on Sony's admission
  that "little technical information about the functionality of the Sony BIOS is publicly available",
  beside the BIOS's unprotected functional elements and its having no screen display
  (second factor, paragraph 29); the case settled after remand ([`R0-02`][r02-conn]; secondary, as R0-02 records).
  So the one appellate ruling on a replacement BIOS concerns intermediate copying, not the finished replacement
  (inference from the opinion's posture), and Rustalgia does not rely on that shelter, because it obtains no firmware.
- **High-level operating systems.**
  Google v Oracle (Supreme Court, 2021) assumed, "purely for argument's sake", that the API was copyrightable,
  and held Google's copying of it a fair use as a matter of law,
  where Google wrote its own implementing code ([Oracle][oracle]).
  An HLE layer likewise reproduces the interface games call with its own implementation,
  so Oracle is the nearest authority, but it assumed copyrightability and decided fair use on its record (inference);
  [`R0-01`][r01-copy] records the copyrightability of interfaces as unresolved.
  No case applying it to emulator HLE was found
  (searched [`R0-01`][r01-re], [`R0-02`][r02-q], and the notes' takedown records).
  In the EU, functionality and data formats are not protected,
  and observing a running program is allowed ([`R0-01`][r01-out]).
- **The user's dump.**
  No decision says the user's copy is lawful;
  the one decision construing the archival exception for a cartridge read it as limited to media
  that can fail ([`R0-02`][r02-backup]).
  Sony's and Microsoft's licences limit system software to the console and forbid reverse engineering,
  Nintendo's Switch 2 agreement bars copying, and a US contract can remove what copyright allows ([`R0-02`][r02-terms]).
  For the Switch a firmware dump needs keys
  (inference in [`R1-14`][f14-opts], partly from memory),
  which Nintendo's notices assert infringe its firmware ([`R1-14`][f14-legal]).
- **The maker's download.**
  Every licence read ties a published update to the console, and where the file is encrypted the emulator decrypts it,
  which reintroduces keys (RPCS3, [`R1-21`][f21]); the 3DS has no unencrypted equivalent
  ([`R1-13`][f13-legal]; inference in R1-13).
  So the route is clean only where the published file is not encrypted (inference).
- **Enforcement.**
  No takedown, letter, or suit against an emulator for shipping a replacement BIOS or an HLE operating system was found;
  R0-02's search of GitHub's notice archive for some thirty emulators found none against bsnes, PCSX2, PPSSPP, melonDS,
  or SameBoy, among others ([`R0-02`][r02-reached]).
  Enforcement that concerns firmware targets keys, custom firmware, and copies of firmware ([`R0-02`][r02-keys]),
  and yuzu's agreed findings treat software that works only with keys integrated without authorisation
  as trafficking ([`R0-02`][r02-yuzu]); a consent judgment is not precedent.
  Dumping guides and links were pleaded against yuzu, and R0-02 recommends publishing none ([`R0-02`][r02-o7]).
- **Logos.**
  On the Game Boy, GBA, and DS the cartridge supplies the logo that the boot code compares,
  and on the Genesis the boot code checks a string and draws its own message,
  so a replacement or direct boot that makes no comparison and draws no message holds no copy
  ([`R0-02`][r02-logos]; [`R1-12`][f12-legal]; inference in both,
  and R1-12's placement of the DS logo in the card header is from memory).
  A Canadian court, in an effectively uncontested case, declared copyright infringed in three registered works,
  one named for the GBA boot code with the logo data ([`R0-02`][r02-logos]; [`R1-11`][f11-legal]).
- Questions no court was found to have decided include whether a user may copy a BIOS from a console the user owns,
  and whether a replacement that draws a maker's logo infringes ([`R0-02`][r02-q]).

### What a replacement may be written from

- ADR 0006 closes a reimplementation of a console's BIOS, boot ROM, or system software wherever it is hosted,
  and "Replacement boot code for a cartridge, or for a coprocessor's ROM, counts as system software"
  ([ADR 0006, "Closed tier"][adr6-closed]).
  In every tier, a fact that a source took from boot ROM or firmware analysis is recorded only with a hardware test
  that confirms it ([ADR 0006, "In every tier"][adr6-every]).
- That rule binds Pan Docs' post-boot processor tables, which say they come from boot ROM disassemblies
  ([Pan Docs][pd-pus], line 265).
  An unstated origin does not close a reference, but R1-11 applies the same test, as a precaution of its own,
  to GBATEK's BIOS chapter, which states no origin ([`R1-11`][f11-src]);
  R1-13 and R1-17 plan to build on 3dbrew and WiiBrew facts with hardware tests
  ([`R1-13`][f13]; [`R1-17`][f17]);
  and the notes cite the NESdev FDS page with no origin recorded ([`R1-01`][p01-fw]; [`R1-15`][f15]).
  Firmware is never obtained, so the Connectix method of running the real BIOS beside the emulator is not available
  (inference from the project's rules).
- No statute or opinion that R0-01 read requires a clean room; separation is evidence on copying ([`R0-01`][r01-re]).
  Phoenix had one group write specifications without code and an isolated programmer write the BIOS;
  Asahi ranks hardware probing above tracing the vendor's system above disassembly,
  and lets a contributor who disassembles write only documentation; Wine learns behaviour by writing tests
  ([`R0-01`][r01-proj]).
- Agents may be the unexposed side of no wall:
  a 2026 study found 0.3 to 3.4 % of filtered functions reproduced with equivalent behaviour in restructured code
  ([`R0-06`][r06-mem]; abstract only there).
  Well-known replacements are public on GitHub,
  so an agent-written replacement for those systems carries that risk most directly (inference).
  Rustalgia may not compare its own against a closed replacement,
  so independence is shown by tests and per-claim sources, not by an absence of matches
  ([`R0-06`][r06-rec]; [`R0-01`][r01-o6]).

### Corrections to earlier notes

- [`R1-17`][f17-glance] says Dolphin's high-level DSP emulation keeps the repository's tier;
  the [register][reg] now closes Dolphin's `Source/Core/Core/HW/DSPHLE` and its forks' copies
  (lines dated 2026-11-28 and 2026-11-30), following [`R1-53`][s53-arch].
- [`R1-13`][f13]'s reasoning that 3DS audio HLE keeps its tier stands,
  but the register closes Azahar's and melonDS's audio HLE paths as a precaution (lines dated 2026-11-27).
- [`R0-02`][r02-o5] cites ADR 0001's closed tier;
  ADR 0006 superseded it with the same rule plus coprocessor ROMs and cartridge boot code.
  PCSX2's statement there that no open PS2 BIOS exists is completed by [`R1-19`][f19]: PS5SX2 ships an experimental one,
  and Play!
  has a high-level BIOS, both closed.

## Options and trade-offs

The options combine: a system can direct-boot into Rustalgia's own HLE services and accept the user's dump as well.

### 1. Require the user's dump

- **What:** ship nothing of the maker's; the user supplies the image, and the emulator refuses to start without it.
- **Costs:** no settled lawful route for the user, licences that forbid it, and a modified console
  for some systems ([`R0-02`][r02-o4]); CI cannot run firmware-dependent tests
  ([`R1-61`][s61]; [`R1-42`][s42-tests]); Rustalgia cannot test against a dump it may not obtain ([`R1-11`][f11]).
- **Gains:** the console's behaviour, boot features included; the only route found for the Sega CD, 64DD, DSi,
  arcade BIOS boards, and most minor CD systems, and the only reliable one for the Saturn, whose high-level BIOSes lag
  ([`R1-22`][f22]; [`R1-16`][f16]; [`R1-12`][f12]; [`R1-25`][f25]; [`R1-26`][f26]; [`R1-23`][f23]).
- **Used by:** DuckStation, PCSX2, Mednafen and Ymir for the Saturn, xemu, Mooneye GB, CEN64, MAME for BIOS sets
  ([`R1-18`][f18]; [`R1-19`][f19]; [`R1-23`][f23]; [`R1-24`][f24]; [`R1-10`][f10]; [`R1-16`][f16]; [`R1-25`][f25]).

### 2. Direct boot from a documented post-boot state

- **What:** set the state the boot code leaves, per model, revision, and header, and start the game; no firmware.
- **Costs:** values come largely from boot ROM analysis, so only test-confirmed ones are usable;
  some values depend on boot length and are unknown; the state drifts for years
  ([Pan Docs][pd-pus]; [mGBA CHANGES][mgba-changes]);
  it does not remove later BIOS calls, BIOS-region reads, or lock-out answers.
- **Gains:** nothing obtained, stored, or shipped, and no logo held; a fast start with no setup;
  a state checkable in CI where a hardware test fixes each value ([Mooneye Test Suite][mts-readme]).
- **Used by:** most Game Boy and N64 emulators, mGBA without a BIOS file, melonDS and dust for the DS,
  Dolphin for the GameCube, Genesis Plus GX
  ([`R1-10`][f10]; [`R1-16`][f16]; [`R1-12`][f12]; [`R1-67`][s67-dust]; [`R1-17`][f17]; [`R1-22`][f22]).

### 3. Rustalgia's own replacement image, written clean-room

- **What:** a firmware image Rustalgia writes, built from source and run on the emulated processor,
  so the boot path is exercised as on the console.
- **Costs:** guest code and a build toolchain per system; every behaviour needs a clean source and a hardware test;
  the memory risk of agent writing is highest here
  (inference from [`R0-06`][r06-mem]); any logo or message it draws is the project's own act ([`R0-02`][r02-o5]).
- **Gains:** one boot path for the user's dump and the replacement,
  so the core always starts from a boot image ([`R1-30`][s30-imp]); the facts of Connectix.
- **Used by:** SameBoy for every model it emulates, PCSX-Redux's OpenBIOS, C-BIOS, and EmuTOS, all closed
  ([`R1-10`][f10-tech]; [`R1-41`][s41]; [`R1-09`][c09]).

### 4. High-level emulation of system software

- **What:** answer the firmware's services or the operating system's calls in host code,
  behind the same interface a low-level path would use.
- **Costs:** a ceiling that grows with the surface
  (Play! about half playable, Cxbx-Reloaded 16 %);
  timing that is chosen rather than measured; choices it locks in,
  such as a user-mode-only recompiler and save states shaped by its internals
  ([`R1-43`][s43-res]; [`R1-24`][f24-hle]; [`R1-36`][s36]; [`R1-44`][s44]).
- **Gains:** no user setup; firmware-free CI and test runners ([`R1-43`][s43-tests]);
  Redream's list rates 96.14 % playable, with the BIOS not stated,
  and Redream claims parity with the retail BIOS ([`R1-23`][f23-rd]).
- **Used by:** mGBA, Mednafen for the GBA, Redream, PPSSPP, Play!, Dolphin, Azahar, and Cxbx-Reloaded
  ([mGBA README][mgba-readme]; [Mednafen GBA][mdf-gba]; [`R1-23`][f23-rd]; [`R1-90`][r90-fw]; [`R1-17`][f17];
  [`R1-36`][s36]; [`R1-24`][f24-hle]).

### 5. The maker's own files, published or from the user's console

- **What:** load selected maker modules where the high-level layer falls short,
  from the maker's published update or from the user's own console.
- **Costs:** licences tie the files to the console; encrypted files reintroduce keys;
  acquiring or decrypting them is the emulator's own act ([`R0-02`][r02-o6]; [`R1-21`][f21]).
- **Gains:** fonts, system menus, and libraries the high-level layer cannot match
  ([PPSSPP FAQ][pp-faq]; [`R1-20`][f20-vita]).
- **Used by:** PPSSPP from 1.21, Vita3K, RPCS3, Azahar for online modules, and Dolphin's optional IPL
  ([Azahar 2120][az-2120]; [`R1-17`][f17]).

### Recommendation

Give each system the class and default below, behind one firmware interface in the core,
with direct boot and Rustalgia's own high-level services replacing the dump only
where hardware tests describe what the boot leaves or what games call,
and write no replacement until the process under [Implications](#implications-for-rustalgia) is an ADR.
The reason: every existing replacement is closed and the project obtains no firmware,
so tests are its only clean record; the owner decides.

The classes, built from the findings table:

| Class | Systems | Default | User's dump |
|---|---|---|---|
| No firmware | NES, 2600, SG-1000, Mark III, HuCard, Virtual Boy | power-up state, power-on and reset apart | none |
| Check and hand over | Game Boy family, WonderSwan, 7800, Genesis, N64, GameCube | direct boot (option 2) | optional |
| BIOS games call | GBA, DS, PS1, FDS, SNES sound and some chips, Dreamcast, 32X | own HLE (option 4) | optional |
| No clean description | Sega CD, Saturn, 3DO, CD-i, PC-FX, Lynx, other minor systems | dump (option 1) | required |
| No clean description | 64DD, arcade BIOS boards, Neo Geo, export Master System | dump (option 1) | required |
| Large unencrypted OS | PS2 | user's BIOS (option 1); own HLE kernel later | required until then |
| Encrypted | DSi mode, Xbox family, PSP, Vita, Wii, Wii U, 3DS, later | in [`R6-01`][ph6] | decrypted only |
| Home computers | Spectrum, CPC, C64, and others | maker permission or user ROMs | required otherwise |

- Direct boot admits a value only with a named hardware test, marks the rest as a chosen default,
  declares a policy for uninitialised RAM, and versions the state per model and revision
  ([Pan Docs][pd-pus]; [AccuracyCoin][accoin]; [`R1-31`][s31]).
- [`R0-02`][r02-rec] prefers a replacement, while [`R1-02`][p02-rec], [`R1-11`][f11-rec],
  and [`R1-18`][f18-rec] make the dump the accurate path; both hold once the dump is optional and used
  when supplied (inference).
- For the PS2, the user's BIOS comes first and a high-level kernel later, as [`R1-19`][f19-rec] recommends,
  because the kernel is large and its only clean oracle is ps2autotests' results.
- A system leaves the no-clean-description class only when hardware tests describe what it needs;
  export Master Systems and the N64's CIC-NUS-6105 games wait on measurement ([`R1-22`][f22-rec]; [`R1-16`][f16-rec]).
- Encrypted systems go to R6-01, as R0-02 proposes; for them the evidence favours an own high-level kernel,
  with option 5 only for files the user supplies decrypted; Rustalgia never fetches, unpacks, or decrypts firmware.
- Never ship a maker image, an image of unstated origin, or another project's replacement; never draw a maker's logo;
  publish no dumping guide or link.

## Implications for Rustalgia

- **The firmware interface** comes from the [Recommendation](#recommendation):
  the core asks the host for an image by kind, as SameBoy's core does ([`R1-30`][s30-bound]), reports firmware writes,
  as melonDS's core does ([`R1-34`][s34]), keeps firmware out of save states, as SkyEmu does ([`R1-33`][s33-parts]),
  and records which path ran, as both studies recommend ([`R1-30`][s30-imp]; [`R1-33`][s33-imp]).
  Direct boot and high-level services sit behind the same interface as the low-level path, so each can check the other
  ([`R1-36`][s36-imp]; [`R1-42`][s42-imp]).
  This feeds the core boundary of [`R2-10`][ph2] and an ADR on firmware handling.
- **The firmware class per system** in the Recommendation's table,
  with the dump-only systems and those waiting on measurement, feeds the system scope and order of [`R6-01`][ph6].
- **The user's first run** sets [`R1-92`][r92-fw]'s baseline: nothing to supply for the first three classes,
  an optional dump that is always named and recorded,
  and a refusal with a clear message where a required file is missing, unlike Mesen,
  which shows an error and then starts with zeros in place of the BIOS ([`R1-61`][s61]).
- **Recordings and results carry the firmware path:** the start state and any firmware's identity go into save states,
  input recordings, and every published test result,
  because Gambatte's moved start broke recordings and SkyEmu publishes results only with the official BIOS
  ([`R1-31`][s31]; [`R1-64`][s64]; [`R1-33`][s33]).
  This feeds [`R2-08`][ph2] and [`R2-15`][ph2].
- **The replacement process** becomes an ADR before any replacement or high-level service is written,
  extending [ADR 0006][adr6] and the controls of [`R0-06`][r06-rec]:
  1. Sources are makers' published documents, open-tier references whose facts do not come from firmware analysis,
     and hardware tests, each named per behaviour ([ADR 0006][adr6-every]; [`R0-01`][r01-o5]).
  2. A behaviour that a source took from firmware analysis, or whose origin is unstated,
     is written only after a hardware test confirms it, cited beside it; with no test,
     it waits for a phase 5 measurement.
  3. Each service ships with the test that fixes it, run in CI without firmware ([`R0-01`][r01-o6]).
  4. No reading of, or machine comparison against, any closed replacement;
     independence is evidenced by sources and tests,
     with private transcripts kept and the human contribution recorded per change ([`R0-06`][r06-rec]).
  5. R0-01's declaration of exposure ([`R0-01`][r01-rec]) is extended to that system's firmware and replacements,
     and an exposed contributor writes only test descriptions, as Asahi limits those who disassemble
     ([`R0-01`][r01-proj]; both inference).
  6. System data files, such as fonts, are separate legal items,
     and the replacement draws no maker logo ([`R0-02`][r02-logos]).
- **Measurement on consoles**, listed under Open questions, needs spikes beyond [`R5-12`][ph5], the only one,
  for the PS1; adding them is the owner's call.

## Open questions

- What does the N64 lock-out chip answer to CIC-NUS-6105 games?
  A console measurement like [`R5-12`][ph5] for the N64 would answer it,
  and the owner decides whether measured values may go into code ([`R1-16`][f16-rec]).
- What state does an export Master System or later Game Gear leave after its BIOS?
  A hardware test in phase 5.
- Which GBA BIOS services behave as GBATEK says?
  Hardware tests written for each, in a phase 5 spike.
- What services must a Saturn, 3DO, or CD-i BIOS provide?
  No open source read lists them ([`R1-23`][f23]; [`R1-26`][f26]),
  and maker documents kept only by third parties are closed; probing on a console in phase 5 could supply them.

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version.
The approved notes were read at commit `77258ce` of `main`.

- Notes of this repository: [`R0-01`][r01-re], [`R0-02`][r02-o5], [`R0-06`][r06-mem], [`R1-01`][p01-fw],
  [`R1-02`][p02-fw], [`R1-03`][p03-o1], [`R1-04`][p04-os], [`R1-09`][c09],
  the family surveys [`R1-10`][f10] to [`R1-27`][f27], [`R1-90`][r90-fw], [`R1-92`][r92-fw],
  and the studies of [SameBoy][s30], [Gambatte][s31], [mGBA][s32], [SkyEmu][s33], [melonDS][s34], [DeSmuME][s35],
  [Azahar][s36], [DuckStation][s40], [PCSX-Redux][s41], [PCSX2][s42-tests], [Play][s43-hle], [PPSSPP][s44],
  [bsnes][s50], [Dolphin][s53], [ares][s60], [Mesen][s61], [jgenesis][s62], [BizHawk][s64], [Delta][s65],
  and [the Rust emulators][s67-dust].
- Other documents of this repository: [ADR 0006][adr6]
  ("Closed tier" and "In every tier"), the [glossary][gloss], and the source [register][reg].
- Open-tier documentation, pinned: Pan Docs [Power-Up Sequence][pd-pus]
  (`f5cfcbc`, 2026-12-01);
  GBATEK, mGBA's copy, [`gba.md`][gbatek-gba] and `ds.md`
  (`64b5087`; `ds.md` not linked, as above);
  Mooneye Test Suite [README][mts-readme] and [boot_regs-dmgABC][mts-dmg], comments only (`31510e1`);
  [AccuracyCoin README][accoin] (`fa5e134`, 2026-11-23); [ps1-tests README][ps1t] (`f727802`);
  mGBA [README][mgba-readme] and [CHANGES][mgba-changes] (`134f589`, 2026-11-30); [melonDS README][mel-readme]
  (`ff97252`, 2026-11-22); [NooDS README][noods] (`4cb1439`, 2026-08-09).
- Open-tier wikis and sites: NESdev [CPU power up state][nes-cpu]
  (revision 22091, 2024-09-30)
  and [PPU power up state][nes-ppu] (revision 20192, 2023-01-07); WSdev [Boot ROM][wsdev]
  (revision 721, 2026-03-29);
  [mGBA FAQ][mgba-faq]; [PPSSPP FAQ][pp-faq] and [Known differences][pp-kd]
  (undated live pages);
  [Mednafen GBA documentation][mdf-gba]
  (last updated 2024-03-19, valid as of 1.32.1); [Azahar release 2120][az-2120] (2025-03-21).
- Court opinions: [Sony v Connectix][connectix], 203 F.3d 596
  (9th Cir. 2000);
  [Sega v Accolade][accolade], 977 F.2d 1510 (9th Cir. 1992); [Apple v Franklin][franklin], 714 F.2d 1240
  (3d Cir. 1983); [Google v Oracle][oracle], 593 U.S. (2021), No. 18-956, the opinion and not the syllabus.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr6-closed]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[adr6-every]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#in-every-tier
[reg]: ../../../../.claude/hooks/source-register.txt
[gloss]: ../../../glossary/terms.md
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r01-re]: ../policy/R0-01-clean-room-policy.md#reverse-engineering-and-the-legal-status-of-a-clean-room
[r01-out]: ../policy/R0-01-clean-room-policy.md#outside-the-united-states
[r01-proj]: ../policy/R0-01-clean-room-policy.md#policies-of-reimplementation-projects
[r01-o5]: ../policy/R0-01-clean-room-policy.md#5-functional-notes-with-a-source-for-every-claim
[r01-o6]: ../policy/R0-01-clean-room-policy.md#6-tests-as-the-record
[r01-rec]: ../policy/R0-01-clean-room-policy.md#recommendation
[r02-conn]: ../policy/R0-02-legal-baseline.md#connectix-and-bleem
[r02-yuzu]: ../policy/R0-02-legal-baseline.md#game-sites-and-the-yuzu-case
[r02-backup]: ../policy/R0-02-legal-baseline.md#firmware-and-back-up-copies
[r02-terms]: ../policy/R0-02-legal-baseline.md#makers-system-software-and-licence-terms
[r02-keys]: ../policy/R0-02-legal-baseline.md#keys
[r02-logos]: ../policy/R0-02-legal-baseline.md#boot-logos
[r02-reached]: ../policy/R0-02-legal-baseline.md#who-has-been-reached
[r02-q]: ../policy/R0-02-legal-baseline.md#questions-no-court-was-found-to-have-decided
[r02-o4]: ../policy/R0-02-legal-baseline.md#4-require-firmware-that-the-user-dumps
[r02-o5]: ../policy/R0-02-legal-baseline.md#5-replace-the-firmware
[r02-o6]: ../policy/R0-02-legal-baseline.md#6-point-users-to-firmware-the-maker-publishes
[r02-o7]: ../policy/R0-02-legal-baseline.md#7-publish-or-decline-to-publish-dumping-guides-and-links
[r02-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[r06-mem]: ../policy/R0-06-provenance-controls.md#the-memory-problem
[r06-rec]: ../policy/R0-06-provenance-controls.md#recommendation
[p01-fw]: ../systems/overview/R1-01-primer-8-and-16-bit.md#boot-roms-and-firmware
[p01-rec]: ../systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[p02-fw]: ../systems/overview/R1-02-primer-32-and-64-bit.md#kinds-of-firmware
[p02-rec]: ../systems/overview/R1-02-primer-32-and-64-bit.md#recommendation
[p03-o1]: ../systems/overview/R1-03-primer-sixth-generation.md#1-high-level-emulation-of-system-software
[p03-rec]: ../systems/overview/R1-03-primer-sixth-generation.md#recommendation
[p04-os]: ../systems/overview/R1-04-primer-modern.md#emulate-the-operating-system-at-high-level-or-run-the-makers-system-software
[c09]: ../systems/overview/R1-09-catalogue-home-computers.md
[f10]: ../systems/nintendo/R1-10-game-boy-family.md#recommendation
[f11]: ../systems/nintendo/R1-11-game-boy-advance-family.md#how-to-handle-the-bios
[f11-rec]: ../systems/nintendo/R1-11-game-boy-advance-family.md#recommendation
[f11-legal]: ../systems/nintendo/R1-11-game-boy-advance-family.md#legal-exposure
[f12]: ../systems/nintendo/R1-12-nintendo-ds-family.md#how-to-boot-ds-software
[f13]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#how-to-handle-system-software
[f15]: ../systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[f16]: ../systems/nintendo/R1-16-nintendo-64-family.md#a-high-level-boot-with-no-firmware
[f16-rec]: ../systems/nintendo/R1-16-nintendo-64-family.md#recommendation
[f17]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#how-to-handle-system-software-and-firmware
[f17-glance]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#the-emulators-at-a-glance
[f18]: ../systems/sony/R1-18-playstation-1-family.md#how-firmware-is-handled
[f18-rec]: ../systems/sony/R1-18-playstation-1-family.md#recommendation
[f19]: ../systems/sony/R1-19-playstation-2-family.md#how-firmware-is-handled
[f19-rec]: ../systems/sony/R1-19-playstation-2-family.md#recommendation
[f20]: ../systems/sony/R1-20-psp-and-vita-family.md#how-encrypted-content-and-firmware-are-handled
[f21]: ../systems/sony/R1-21-playstation-3-4-5-family.md#how-firmware-and-encrypted-input-are-handled
[f22]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#how-firmware-and-boot-notices-are-handled
[f22-rec]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#recommendation
[f23]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#how-firmware-is-handled
[f24]: ../systems/microsoft/R1-24-xbox-family.md#how-firmware-keys-and-encrypted-input-are-handled
[f24-hle]: ../systems/microsoft/R1-24-xbox-family.md#original-xbox-high-level-emulators
[f25]: ../systems/other/R1-25-arcade-family.md#how-bios-sets-are-handled
[f26]: ../systems/other/R1-26-other-consoles-family.md#how-firmware-is-handled
[f27]: ../systems/other/R1-27-home-computers-family.md#how-firmware-is-handled
[r90-fw]: ../synthesis/R1-90-functional-area-map.md#verification-firmware-per-game-data-and-tools
[r92-fw]: ../synthesis/R1-92-feature-baseline.md#firmware-as-the-user-meets-it
[s30]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[s30-imp]: ../../emulators/nintendo/R1-30-sameboy.md#implications-for-rustalgia
[s31]: ../../emulators/nintendo/R1-31-gambatte.md#what-works-poorly
[s32]: ../../emulators/nintendo/R1-32-mgba.md#published-results
[s32-scope]: ../../emulators/nintendo/R1-32-mgba.md#scope
[s33]: ../../emulators/nintendo/R1-33-skyemu.md#tests-and-published-results
[s34]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[s34-scope]: ../../emulators/nintendo/R1-34-melonds.md#scope
[s35]: ../../emulators/nintendo/R1-35-desmume.md#system-software-and-devices
[s36]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[s36-imp]: ../../emulators/nintendo/R1-36-azahar.md#implications-for-rustalgia
[s36-keys]: ../../emulators/nintendo/R1-36-azahar.md#content-keys-and-project
[s40]: ../../emulators/sony/R1-40-duckstation.md#scope
[s41]: ../../emulators/sony/R1-41-pcsx-redux.md#discs-memory-cards-and-system-software
[s42-scope]: ../../emulators/sony/R1-42-pcsx2.md#scope
[s42-tests]: ../../emulators/sony/R1-42-pcsx2.md#tests-and-published-results
[s42-imp]: ../../emulators/sony/R1-42-pcsx2.md#implications-for-rustalgia
[s43-hle]: ../../emulators/sony/R1-43-play.md#the-high-level-layer-from-prose-and-names
[s43-res]: ../../emulators/sony/R1-43-play.md#published-results
[s43-tests]: ../../emulators/sony/R1-43-play.md#tests-and-continuous-integration
[s43-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[s44]: ../../emulators/sony/R1-44-ppsspp.md#what-works-poorly
[s44-arch]: ../../emulators/sony/R1-44-ppsspp.md#architecture
[s50]: ../../emulators/nintendo/R1-50-bsnes.md#coprocessors-hle-and-built-in-firmware
[s53]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[s53-arch]: ../../emulators/nintendo/R1-53-dolphin.md#architecture
[s53-laz]: ../../emulators/nintendo/R1-53-dolphin.md#comparison-lazuli
[s60]: ../../emulators/multi-system/R1-60-ares.md#games-firmware-and-storage
[s60-scope]: ../../emulators/multi-system/R1-60-ares.md#scope
[s61]: ../../emulators/multi-system/R1-61-mesen.md#coprocessors-and-firmware
[s62]: ../../emulators/multi-system/R1-62-jgenesis.md#corrections-to-the-family-survey-and-provenance-findings
[s62-scope]: ../../emulators/multi-system/R1-62-jgenesis.md#scope
[s64]: ../../emulators/multi-system/R1-64-bizhawk.md#input-movies-and-determinism
[s65]: ../../emulators/multi-system/R1-65-delta.md#cores-and-their-versions
[s67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[s67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[pd-pus]: https://github.com/gbdev/pandocs/blob/f5cfcbcab91c4b16b0e7c0988b9dcdfc461c46f2/src/Power_Up_Sequence.md
[mts-readme]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/README.markdown
[mts-dmg]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/acceptance/boot_regs-dmgABC.s
[nes-cpu]: https://www.nesdev.org/w/index.php?title=CPU_power_up_state&oldid=22091
[nes-ppu]: https://www.nesdev.org/w/index.php?title=PPU_power_up_state&oldid=20192
[accoin]: https://github.com/100thCoin/AccuracyCoin/blob/fa5e13463e497626cc3c460662f9d56a08d75603/README.md
[wsdev]: https://ws.nesdev.org/w/index.php?title=Boot_ROM&oldid=721
[gbatek-gba]: https://github.com/mgba-emu/gbatek/blob/64b5087aa45cd0187b8b239d77e54ee5eb2917d1/gba.md
[mel-readme]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/README.md
[ps1t]: https://github.com/JaCzekanski/ps1-tests/blob/f727802fead11f1daa7549285548392ef87749cb/README.md
[mgba-changes]: https://github.com/mgba-emu/mgba/blob/134f58970928c8459f628e931f8ce00e70c4912f/CHANGES
[mgba-readme]: https://github.com/mgba-emu/mgba/blob/134f58970928c8459f628e931f8ce00e70c4912f/README.md
[mgba-faq]: https://mgba.io/faq.html
[mdf-gba]: https://mednafen.github.io/documentation/gba.html
[noods]: https://github.com/hydr8gon/NooDS/blob/4cb1439c330248b26cdf5f8dbcfa4e5ac53dcda0/README.md
[pp-faq]: https://www.ppsspp.org/docs/faq/
[pp-kd]: https://www.ppsspp.org/docs/development/known-differences/
[az-2120]: https://github.com/azahar-emu/azahar/releases/tag/2120
[connectix]: https://law.resource.org/pub/us/case/reporter/F3/203/203.F3d.596.99-15852.html
[accolade]: https://law.resource.org/pub/us/case/reporter/F2/977/977.F2d.1510.92-15655.html
[franklin]: https://law.resource.org/pub/us/case/reporter/F2/714/714.F2d.1240.82-1582.html
[oracle]: https://www.law.cornell.edu/supremecourt/text/18-956
[r01-copy]: ../policy/R0-01-clean-room-policy.md#copyright-what-is-protected-and-how-copying-is-proved
[r02-how]: ../policy/R0-02-legal-baseline.md#how-projects-handle-firmware-and-games
[f10-tech]: ../systems/nintendo/R1-10-game-boy-family.md#techniques-across-the-family
[f11-src]: ../systems/nintendo/R1-11-game-boy-advance-family.md#what-makes-the-family-hard
[f12-legal]: ../systems/nintendo/R1-12-nintendo-ds-family.md#legal-exposure
[f13-legal]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#legal-exposure
[f13-other]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#other-high-level-emulators
[f14-legal]: ../systems/nintendo/R1-14-nintendo-switch-family.md#legal-exposure
[f14-opts]: ../systems/nintendo/R1-14-nintendo-switch-family.md#which-r0-02-options-apply
[f20-vita]: ../systems/sony/R1-20-psp-and-vita-family.md#vita3k-and-its-forks
[f23-rd]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-redream
[f24-xenia]: ../systems/microsoft/R1-24-xbox-family.md#xbox-360-xenia-and-its-forks
[f24-tests]: ../systems/microsoft/R1-24-xbox-family.md#tests-and-published-results
[s30-bound]: ../../emulators/nintendo/R1-30-sameboy.md#the-boundary-between-core-and-host
[s33-parts]: ../../emulators/nintendo/R1-33-skyemu.md#parts-and-ownership
[s33-imp]: ../../emulators/nintendo/R1-33-skyemu.md#implications-for-rustalgia
[s43-idle]: ../../emulators/sony/R1-43-play.md#idle-detection
[s44-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
