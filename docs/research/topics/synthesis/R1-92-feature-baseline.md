---
title: Feature baseline
roadmap_item: R1-92
status: approved
date: 2026-12-02
---

# Feature baseline

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the notes can show](#what-the-notes-can-show)
  - [The popular emulators of each family](#the-popular-emulators-of-each-family)
  - [Feature matrix](#feature-matrix)
  - [The baseline: what nearly every popular emulator has](#the-baseline-what-nearly-every-popular-emulator-has)
  - [Features common in one class](#features-common-in-one-class)
  - [Rare features, and who has them](#rare-features-and-who-has-them)
  - [Host platforms, mobile, and store builds](#host-platforms-mobile-and-store-builds)
  - [Firmware as the user meets it](#firmware-as-the-user-meets-it)
  - [Features that constrain core design](#features-that-constrain-core-design)
  - [Disagreements between notes](#disagreements-between-notes)
- [Options and trade-offs](#options-and-trade-offs)
  - [Parity with the most popular emulator of each family](#parity-with-the-most-popular-emulator-of-each-family)
  - [A cross-family common core](#a-cross-family-common-core)
  - [A mobile-first baseline](#a-mobile-first-baseline)
  - [A staged baseline by release](#a-staged-baseline-by-release)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what users of the popular emulators expect, and how a feature baseline for Rustalgia could be drawn.

Save states are in all twelve popular emulators studied, one only in part, and cheats in eleven, while touch controls,
skins, cloud sync, and a game library appear together only in the two mobile apps.
Ten studies record save states that stop loading after an update,
and the projects that avoid it use keyed or versioned formats.

The expected features rest on a few core properties, an exact and cheap snapshot apart from a versioned file format,
determinism, several instances in one process, and memory exposed by region,
and mobile and store builds lose recompilers, cores, and sometimes the store itself.
The note recommends a staged baseline for the owner to decide: these core properties with states, cheats,
and the display and control features first, and network, developer, and rare features later.

## Scope

- Question: what do users of the popular emulators expect, and how could a baseline for Rustalgia be drawn?
- Method: a synthesis of the repository's approved notes; no external source was opened, no repository was read,
  and nothing was built or run.
  Addresses that appear in the notes were not opened.
- Notes drawn on, 45 in all: the family surveys [`R1-10`][gb] to [`R1-27`][hc] (18), the primer [`R1-04`][p04] (1),
  and the emulator studies [`R1-30`][sb] to [`R1-37`][pa], [`R1-40`][ds] to [`R1-44`][pp],
  [`R1-50`][bs] to [`R1-54`][ma], and [`R1-60`][ar] to [`R1-67`][ru] (26 notes covering 30 emulators).
  [`R1-67`][ru] was read from its open pull request and is linked by the path it will have on `main`;
  the others were read on `main` at commit `0149d3e`.
  The catalogues `R1-05` to `R1-09` and the primers `R1-01` to `R1-03` were not needed:
  no question here asked for a count of systems, and no claim rests on those primers.
- How claims were checked: six evidence gatherers read the notes on 2026-12-01 and checked every heading anchor;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note checked it against the notes,
  and a fix pass applied their corrections.
  The notes are the original texts here, so a claim that restates one note has no marker,
  and a marker a note gives its claim is carried through;
  a claim that combines notes is marked (inference) and names them, and a count across notes says how it was counted.
- Closed material: this note names no closed path and opened none.
  Firmware, keys, cheat tables, and per-game data appear only as existence, by link to the note that records them.
  No section of any note was skipped under the hazard rule; the gatherers skipped sections on processors, memory,
  and timing internals as not bearing on features.
- Left to other items: how to build each feature ([phase 2][ph2]), each host
  ([phase 3][ph3]),
  the quality targets and seed requirements ([`R6-02`][ph6] and [`R6-04`][ph6]), and the law ([`R0-02`][r0-02]).

## Findings

### What the notes can show

The surveys are not feature inventories.
Their questions are status, licence, tier, technique, hosts, legal exposure, and difficulty,
and their emulator tables have no column for user features, so a feature appears only where a project's prose names it
(for example [`R1-10`][gb], "Summary", and [`R1-22`][sg], "The emulators compared").
The studies are design studies, and several read code rather than a manual.
In both, "not stated" means that a note is silent, not that the emulator lacks the feature (inference, from all 45).

Three surveys point at this note: [`R1-10`][gb-rec] for Gearboy's breadth of mappers and ports,
[`R1-11`][gba-imp] for the cartridge sensors and the e-Reader as a peripheral scope,
and [`R1-15`][nes-imp] for revision options on the NES and HD Mode 7, run-ahead, and overclocking on the SNES.

### The popular emulators of each family

The surveys judge popularity by store installs, Flathub installs, stars, and the frontends that ship a core.

| Family | Popular choice | Signal recorded | Survey |
|---|---|---|---|
| Game Boy and Color | mGBA; the Gambatte core in RetroArch and Delta | frontends that ship it | [`R1-10`][gb-front] |
| Game Boy Advance | mGBA, default of most frontends; My Boy! Lite | 50,000,000+ Lite installs | [`R1-11`][gba-glance] |
| DS and DSi | melonDS; DraStic on Android to 2025 | ports, frontends | [`R1-12`][nds-sum], [ports][nds-ports] |
| 3DS | Azahar | 1,000,000+ Play installs | [`R1-13`][3ds-glance] |
| Switch | Eden and Ryubing | Flathub installs, not stars | [`R1-14`][nx-yuzu], [Ryubing][nx-ryu] |
| NES and SNES | Snes9x, "the most widely shipped" | 487,746 Flathub installs | [`R1-15`][nes-sum] |
| Nintendo 64 | Project64 and Mupen64Plus lines (survey's inference) | M64Plus FZ 10M+ installs | [`R1-16`][n64-sum] |
| GameCube, Wii, Wii U | Dolphin; Cemu for the Wii U | 10M+ Play installs for Dolphin | [`R1-17`][gc-glance] |
| PlayStation 1 | DuckStation | 11,044 stars; 1M+ Android installs | [`R1-18`][ps1-play] |
| PlayStation 2 | PCSX2; AetherSX2 and DamonPS2 on Android | 100 million downloads, claimed | [`R1-19`][ps2-pcsx2] |
| PSP and Vita | PPSSPP; Vita3K | 100M+ Play installs for PPSSPP | [`R1-20`][psp-sum] |
| PlayStation 3 to 5 | RPCS3; shadPS4 | 2,927,648 Flathub installs; 34,394 stars | [`R1-21`][ps3-ps3], [PS4][ps3-ps4] |
| Sega 8-bit and 16-bit | Genesis Plus GX, PicoDrive | in main frontends (survey's inference) | [`R1-22`][sg-sum] |
| Saturn and Dreamcast | Redream; Flycast | Redream 1M+ Play, ten times Flycast's | [`R1-23`][sd-sum] |
| Arcade | MAME, the reference for almost every board | reference status | [`R1-25`][ar-sum] |

For the Xbox, the other consoles, and the home computers the surveys name leading and reference emulators,
with few popularity figures: xemu and Xenia Canary ([`R1-24`][xb]), Geargrafx, Gopher2600, Mednafen,
and Stella ([`R1-26`][oc]), and VICE, Fuse, and WinUAE ([`R1-27`][hc]).

Two patterns run across the twelve Nintendo and Sony surveys (inference, from [`R1-10`][gb] to [`R1-21`][ps3]).
The popular emulator is rarely the most accurate; it is the one on the most hosts and inside the most frontends,
such as mGBA, the Gambatte core, Snes9x, and Mupen64Plus, while melonDS, Dolphin,
and PPSSPP are both popular and the family's reference.
In the older families, closed or advertising-funded Android apps hold some of the largest install counts: My Boy!,
M64Plus FZ, and DamonPS2, while My OldBoy!
Lite's 5M+ equals RetroArch's and Lemuroid's, and NostalgiaNes's 5M+ trails Snes9x EX+, walled and open source, at 10M+
([`R1-11`][gba-front], [`R1-16`][n64-front], [`R1-19`][ps2-android], [`R1-10`][gb-front], [`R1-15`][nes-front]).
Four of the eight handheld studies give being embedded by other frontends as the popularity signal: mGBA, melonDS,
DeSmuME, and Gambatte ([`R1-32`][mg], [`R1-34`][me], [`R1-35`][de], [`R1-31`][ga]; counted from each Summary).

### Feature matrix

The matrix covers the 30 emulators of the 26 studies, grouped by system class.
Each row links the study it rests on, and each cell is this note's reading of that study
(inference where a cell needed judgement; the paragraphs below the table name those cases).
Rows marked with an asterisk are the twelve popular rows: the ten studied emulators that the previous table names,
and RetroArch and Delta, the frontends in
which the Game Boy survey places the Gambatte core's popularity ([`R1-10`][gb-front]);
RetroArch also has 5M+ Play downloads ([`R1-15`][nes-front]).

Cells: Y yes; S yes, stated by the family survey where the study is silent; P partial, meaning limited to some builds,
hosts, or modes; N no; a dash, not stated.
Columns: **St** save states; **Rw** rewind; **RA** run-ahead; **FF** fast-forward or speed control; **Mv** input movies;
**Ch** cheats; **Ac** achievements; **On** online play; **Lk** link or local multiplayer; **Up** upscaling,
texture packs, or replacement art; **Fi** filters, shaders, or colour models; **Db** debugger or developer tools;
**Sc** scripting or remote control; **PG** per-game settings or a per-game database; **Ct** controller remapping,
touch controls, or skins; **Cl** cloud sync.

| Emulator | St | Rw | RA | FF | Mv | Ch | Ac | On | Lk | Up | Fi | Db | Sc | PG | Ct | Cl |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Handheld** | | | | | | | | | | | | | | | | |
| [SameBoy][sb] | Y | Y | N | P | - | Y | - | - | P | - | Y | Y | - | - | - | - |
| [Gambatte][ga] * | Y | P | - | - | P | P | - | P | P | - | Y | P | - | - | - | - |
| [mGBA][mg] * | Y | Y | - | - | N | Y | - | N | Y | Y | - | Y | Y | Y | - | - |
| [SkyEmu][sk] | Y | Y | - | Y | - | Y | Y | N | N | N | Y | S | Y | - | - | Y |
| [melonDS][me] * | Y | N | N | - | - | Y | - | Y | Y | P | - | P | - | - | - | - |
| [DeSmuME][de] | Y | P | - | Y | Y | - | - | N | N | Y | Y | P | P | P | - | - |
| [Azahar][az] * | P | N | N | Y | Y | Y | - | Y | - | Y | - | P | Y | S | - | - |
| [Panda3DS][pa] | N | N | - | - | - | Y | - | - | - | N | - | - | Y | - | - | - |
| [dust][ru] | P | N | - | - | - | - | - | N | - | Y | - | Y | - | - | N | - |
| [rustboyadvance-ng][ru] | P | N | - | - | - | - | - | - | - | - | - | Y | - | - | - | - |
| **Disc-based** | | | | | | | | | | | | | | | | |
| [DuckStation][ds] * | Y | Y | Y | - | - | Y | - | - | - | Y | - | S | - | Y | - | - |
| [PCSX-Redux][rx] | Y | Y | - | - | P | - | - | - | P | N | Y | Y | Y | - | - | - |
| [PCSX2][p2] * | Y | N | N | - | Y | - | S | - | - | Y | - | Y | - | Y | - | - |
| [Play!][pl] | Y | - | - | - | - | - | - | - | - | P | - | Y | - | Y | - | - |
| [PPSSPP][pp] * | Y | Y | - | - | - | Y | S | S | - | Y | - | Y | - | Y | - | - |
| [Flycast][fc] * | Y | - | - | Y | - | Y | - | Y | Y | P | - | - | - | P | - | - |
| [Dolphin][do] * | Y | - | - | - | Y | Y | S | Y | - | - | - | Y | - | Y | - | - |
| **Cartridge home, arcade, computer** | | | | | | | | | | | | | | | | |
| [bsnes][bs] | Y | Y | Y | P | Y | Y | - | - | - | S | - | - | - | Y | - | - |
| [Snes9x][s9] * | Y | Y | N | Y | Y | Y | - | Y | - | - | Y | - | - | - | - | - |
| [MAME][ma] | P | P | - | - | P | - | - | - | - | - | Y | Y | Y | - | - | - |
| [gopher64][ru] | Y | Y | - | - | - | Y | Y | Y | - | Y | - | - | - | P | Y | - |
| [TetaNES][ru] | Y | Y | Y | - | Y | Y | - | P | - | - | Y | Y | - | Y | - | - |
| [MartyPC][ru] | N | N | - | - | - | - | - | - | - | - | P | Y | - | - | - | - |
| **Multi-system** | | | | | | | | | | | | | | | | |
| [ares][ar] | Y | Y | Y | - | - | Y | - | - | - | Y | Y | Y | - | - | - | - |
| [Mesen][mn] | Y | Y | Y | P | Y | Y | - | Y | Y | Y | Y | Y | Y | - | - | - |
| [jgenesis][jg] | Y | Y | N | Y | - | Y | N | N | - | Y | Y | Y | - | - | N | - |
| [RetroArch][ra] * | Y | Y | Y | Y | Y | Y | Y | Y | Y | - | Y | N | P | Y | Y | Y |
| [BizHawk][bh] | Y | Y | P | Y | Y | Y | - | - | - | - | Y | Y | Y | P | N | - |
| **Mobile apps** | | | | | | | | | | | | | | | | |
| [Delta][dl] * | Y | N | - | Y | - | Y | Y | P | Y | P | Y | - | - | Y | Y | Y |
| [Provenance][pv] | Y | N | - | Y | - | Y | P | P | Y | - | Y | - | - | Y | Y | Y |

Cells that needed judgement, with their sources:

- Partial states: Azahar's slots are locked to one release and impossible with some options ([`R1-36`][az-state]);
  dust has states on desktop only and rustboyadvance-ng one snapshot file
  ([`R1-67`][ru-state], [`R1-67`][ru-rba]); MAME's are opt-in per driver ([`R1-54`][ma-state]).
  DeSmuME's states exist, but its wiki tells users not to use them ([`R1-35`][de-state]).
- Gambatte's rewind, cheats, online link, movies, and tools come from the frontends that embed it, libretro, BizHawk,
  and GSE ([`R1-31`][ga-host]).
- SameBoy's fast-forward rests on a frame kind skipped during turbo ([`R1-30`][sb-video]);
  bsnes's and Mesen's on a speed setting ([`R1-50`][bs-audio], [`R1-61`][mn-audio]).
- Cheats marked Y in DuckStation, PPSSPP, Dolphin, jgenesis, BizHawk,
  and TetaNES rest on parts the studies record only as existing,
  such as cheat tables in closed folders or a report site that refuses runs with cheats
  ([`R1-40`][ds-scope], [`R1-44`][pp-tests], [`R1-53`][do-time], [`R1-62`][jg-scope], [`R1-64`][bh-scope],
  [`R1-67`][ru-scope]).
  PPSSPP's has since been read: codes run on a scheduler event,
  and the recompiler's cache is cleared over every range a cheat writes ([`R2-14`][r214-cheat]).
- Survey-only cells: SkyEmu's debugger ([`R1-11`][gba-open]), Azahar's per-game settings on Android
  ([`R1-13`][3ds-citra]), DuckStation's GDB server ([`R1-18`][ps1-play]), PCSX2's achievements ([`R1-19`][ps2-pcsx2]),
  PPSSPP's achievements and ad hoc play ([`R1-20`][psp-ppsspp]), Dolphin's achievements ([`R1-17`][gc-dolphin]), and
  bsnes's HD Mode 7 ([`R1-15`][nes-snes]).
- Per-game data counts as PG even when the project, not the user, sets it: mGBA's compiled override table,
  bsnes's per-game rules, TetaNES's bundled per-game database for choosing a mapper
  (recorded only as existing),
  and Play!'s entries despite its rule against them
  ([`R1-32`][mg-poor], [`R1-50`][bs-games], [`R1-67`][ru-teta-bus], [`R1-43`][pl-poor]).

### The baseline: what nearly every popular emulator has

Counted over the twelve starred rows (inference, from the matrix):

| Feature | Popular rows with it | All 30 rows with it |
|---|---|---|
| Save states | 12 (one partial) | 28 (four partial) |
| Cheats | 11 (one partial) | 22 (one partial) |
| Online or link play | 10 (one partial) | 16 (four partial, counting either column) |
| Per-game settings or database | 9 (one partial) | 16 (four partial) |
| Debugger or developer tools | 8 (three partial) | 22 (four partial) |
| Upscaling or replacement art | 8 (three partial) | 16 (four partial) |

Save states are the one universal feature: only Panda3DS and MartyPC lack them
([`R1-37`][pa-state], [`R1-67`][ru-marty]).
Fast-forward is stated for only 13 of 30, but the notes rarely describe speed controls,
so the count measures the notes' silence more than the emulators' (inference).
Achievements are stated for eight of 30 (counted from the Ac column), all RetroAchievements where the client is named
([`R1-63`][ra-ach], [`R1-65`][dl-states], [`R1-66`][pv-play], [`R1-67`][ru-gopher-proj], [`R1-33`][sk-goals]).

What users expect of states goes beyond having them (inference, from the notes cited).
They expect states to survive an update, and ten of the 30 record that they do not: DeSmuME, Dolphin, PCSX2, Flycast,
Azahar, bsnes, ares, jgenesis, Delta, and Provenance each record states lost or refused across versions
([`R1-35`][de-poor], [`R1-53`][do-states], [`R1-42`][p2-states], [`R1-52`][fc-states], [`R1-36`][az-state],
[`R1-50`][bs-states], [`R1-60`][ar-states], [`R1-62`][jg-states], [`R1-65`][dl-states], [`R1-66`][pv-states]).
Delta keeps a separate legacy app so that DS states from before its 1.6 core update still load ([`R1-12`][nds-ports]),
and Provenance's page advises "Do not rely on save states as long-term backups." ([`R1-66`][pv-states]).
The projects that keep old states loading use keyed or versioned sections: SameBoy's BESS format, PPSSPP's sections,
Mesen's keyed format, and TetaNES's versioned format with a written promise
([`R1-30`][sb-state], [`R1-44`][pp-states], [`R1-61`][mn-states], [`R1-67`][ru-teta]).
A picture stored with the state recurs, for example in mGBA, PCSX2, Mesen, and Provenance
([`R1-32`][mg-state], [`R1-42`][p2-states], [`R1-61`][mn-states], [`R1-66`][pv-states]);
so does an undo of the last load, in RetroArch, melonDS, ares, and Snes9x's GTK port
([`R1-63`][ra-states], [`R1-34`][me-states], [`R1-60`][ar-states], [`R1-51`][s9-state]).

### Features common in one class

**Handhelds.**
Colour correction, frame blending for the LCD's ghosting, and palettes belong to this class:
SameBoy has seven colour modes, the Gambatte core two methods and interframe blending,
and SkyEmu ghosting inside its cores
([`R1-30`][sb-video], [`R1-31`][ga-video], [`R1-33`][sk-video]);
the Game Boy survey calls these common to the leaders ([`R1-10`][gb-tech]).
Local link play is the expected multiplayer form,
and nine of the twelve Nintendo and Sony surveys record a link or network feature,
the handhelds as local link and the home consoles as internet play (inference, by [`R1-10`][gb] to [`R1-21`][ps3]).
Cartridge sensors and peripherals are a handheld concern: rotation, rumble, light, camera, printer, microphone,
and the DS lid ([`R1-32`][mg-bound], [`R1-34`][me-parts], [`R1-11`][gba-open], [`R1-30`][sb-bound]).
Upscaling appears in the GBA, DS, and 3DS rows and in none of the Game Boy-only ones.

**Disc-based systems.**
All seven studies have save states, and five of seven publish a compatibility list or game run
([`R1-43`][pl-results], [`R1-44`][pp-tests], [`R1-53`][do-tests], [`R1-42`][p2-db], [`R1-52`][fc-tests]).
Per-game data is marked in six of the seven, all but PCSX-Redux, whose study is silent
(counted from the PG column):
most of DuckStation's overrides sit in a per-game database, 4,849 of PCSX2's 12,916 database entries carry a fix,
PPSSPP keeps its per-game exceptions in one file, 27 of Flycast's commit titles mention settings for single games,
and Play!
applies entries despite its rule ([`R1-40`][ds-well], [`R1-42`][p2-db], [`R1-44`][pp-practice], [`R1-52`][fc-hist],
[`R1-43`][pl-poor]).
Dolphin states the cause for itself: its defaults favour speed, paid for with per-game exceptions
([`R1-53`][do-parts], [`R1-53`][do-poor]).
Upscaling is recorded in seven of the nine surveys of 3D-capable families
(inference, from the surveys [`R1-12`][nds] to [`R1-21`][ps3]),
and the makers' own re-releases set the same expectation with up-rendering and filters
([`R1-18`][ps1-sony], [`R1-19`][ps2-sony]).
Disc speed-ups and memory-card management are disc concerns ([`R1-40`][ds-time], [`R1-42`][p2-states]).
Shader-compilation stutter is the visible complaint where a GPU renders
([`R1-44`][pp-video], [`R1-53`][do-video], [`R1-36`][az-poor]).

**Multi-system projects and frontends.**
All five have save states, rewind, and filters or shaders; four have run-ahead in full or in part, and four a debugger.
Rewind, run-ahead, movies, and netplay sit in the frontend over the core's state.
The bsnes and RetroArch notes recommend keeping them in the frontend,
and the Snes9x and Mesen notes ask the core for the determinism and the fast snapshot they rest on
([`R1-50`][bs-imp], [`R1-63`][ra-imp], [`R1-51`][s9-imp], [`R1-61`][mn-imp]).
ares and MesenCE load shader presets through librashader, Snes9x reads libretro's slang format natively,
and the Snes9x study recommends one shader format with a living library after five formats
([`R1-60`][ar-video], [`R1-61`][mn-video], [`R1-51`][s9-video], [`R1-51`][s9-imp]).
Audio rate steered by how full the output buffer is appears in five of the nine studies [`R1-50`][bs] to [`R1-63`][ra]:
bsnes, Snes9x, Mesen, jgenesis, and RetroArch; ares stores the flag but does not use it, and the Flycast, Dolphin,
and MAME studies state none (counted from each audio section;
jgenesis's rate adjustment from its queue length is counted as rate control, inference)
([`R1-50`][bs-audio], [`R1-51`][s9-audio], [`R1-61`][mn-audio], [`R1-62`][jg-audio], [`R1-63`][ra-audio],
[`R1-60`][ar-audio]).
Their caps differ: 0.25 % in Mesen, which adds a slow term, and 0.5 % in RetroArch, bsnes,
and jgenesis ([`R2-06`][r206-out]).

**Mobile apps.**
Touch controls with skins as data, controller mapping, a game library with artwork, cloud sync,
and per-game settings appear together only in Delta and Provenance ([`R1-65`][dl-skins], [`R1-66`][pv-skins]).
Neither has rewind, neither study states a debugger, and both delegate accuracy to their cores, publishing no results
([`R1-65`][dl-cores], [`R1-66`][pv-tests]).
Host integration is a mobile expectation: AirPlay, iPad multi-window, Handoff, and a television shelf row
([`R1-65`][dl-video], [`R1-65`][dl-host], [`R1-66`][pv-ios]).
Outside them, only RetroArch's remap layer and gopher64's Android touch controller are recorded
([`R1-63`][ra], [`R1-67`][ru]),
though [`R2-13`][r213-touch] has since read touch overlays in RetroArch, PPSSPP, Dolphin, Azahar, melonDS Android,
and Lemuroid, and no note records accessibility
or a choice of interface language beyond RetroArch's language request in its API
(the gatherers searched for "touch", "skin", "remap", "accessib",
and "language" in the twelve Nintendo and Sony surveys and in the studies).

### Rare features, and who has them

- Cloud sync: SkyEmu (states only), RetroArch (a driver family), Delta, and Provenance
  ([`R1-33`][sk-state], [`R1-63`][ra-drivers], [`R1-65`][dl-sync], [`R1-66`][pv-states]).
  Syncing games and firmware carries legal exposure ([`R1-65`][dl-sync], [`R1-66`][pv-states]).
- Run-ahead: seven of 30, the six Y cells of the RA column and BizHawk's partial one
  (counted from the matrix),
  mostly frontends and SNES or NES emulators;
  none of the eight handheld studies [`R1-30`][sb] to [`R1-37`][pa] records it as present, and three record its absence
  ([`R1-30`][sb-state], [`R1-34`][me-states], [`R1-36`][az-state]).
- Input movies and re-recording: a TAS audience, served by BizHawk, DeSmuME, Mesen, bsnes, and Snes9x
  (inference, from [`R1-64`][bh-tas], [`R1-35`][de-poor], [`R1-61`][mn-states], [`R1-50`][bs-states],
  [`R1-51`][s9-tests]).
  TASVideos prefers BizHawk in 46 of 72 rows of its table, counted by [`R1-64`][bh-tas];
  it keeps eleven DeSmuME versions because a movie replays only on its own,
  but has not recommended DeSmuME since BizHawk 2.7 ([`R1-35`][de-poor]),
  and has allowed no Snes9x version for submission since 2022-01-29 ([`R1-51`][s9-tests]).
- Scripting and remote control: ten of 30, the rows marked Y or P in the Sc column: mGBA, SkyEmu, DeSmuME, Azahar,
  Panda3DS, PCSX-Redux, MAME, Mesen, RetroArch, and BizHawk
  (counted from the matrix);
  SkyEmu's and PCSX-Redux's servers listen on every interface with no authentication described
  ([`R1-33`][sk-auto], [`R1-41`][rx-debug]).
- Online services: Flycast's DCNet and its own matching servers ([`R1-52`][fc-discs]); Azahar's rooms
  ([`R1-36`][az-rooms]); Delta's DS play through community-hosted servers ([`R1-65`][dl-multi]).
- Paid tiers sell convenience: save slots and high-definition rendering in Redream, recording in Provenance,
  and early builds for patrons ([`R1-23`][sd-redream], [`R1-66`][pv-hist], [`R1-25`][ar-fpga]).

### Host platforms, mobile, and store builds

Desktop builds are universal among the studies, the Apple apps reaching only the Mac
(inference, from the studies' host sections):
Delta reaches Apple silicon Macs, and Provenance is also a macOS 13 app
([`R1-65`][dl-host], [`R1-66`][pv-parts]).
ares ships official binaries for Windows and macOS only, leaving Linux to packagers ([`R1-60`][ar-practice]).
Official mobile builds are not universal (inference, combined from the notes cited).
SkyEmu, Azahar, Panda3DS, DuckStation, Play!, PPSSPP, Flycast, Dolphin, gopher64, rustboyadvance-ng,
and RetroArch have Android builds ([`R1-11`][gba-glance], [`R1-13`][3ds-front], [`R1-37`][pa-front],
[`R1-18`][ps1-play], [`R1-43`][pl-parts], [`R1-20`][psp-sum], [`R1-52`][fc-parts], [`R1-17`][gc-glance],
[`R1-67`][ru-gopher-proj], [`R1-67`][ru-rba], [`R1-15`][nes-front]), and mGBA, PCSX2, Mesen, jgenesis,
and BizHawk ship none ([`R1-11`][gba-open], [`R1-19`][ps2-pcsx2], [`R1-61`][mn-practice], [`R1-62`][jg-hist],
[`R1-64`][bh-hosts]).
No iOS frontend appears among the six Rust emulators' frontends (inference, from the table of [`R1-67`][ru-comp]).
Each of the eight handheld studies [`R1-30`][sb] to [`R1-37`][pa] records a libretro build,
and four record that build lacking features, drifting behind, or adding latency
(inference, counted across those eight; [`R1-30`][sb-poor], [`R1-32`][mg-embed], [`R1-35`][de-parts],
[`R1-36`][az-poor]).

What is lost on mobile:

- Recompilers on iOS.
  Eight of the twelve Nintendo and Sony surveys record that App Store apps get no JIT
  (inference, found by searching the twelve for "JIT": [`R1-12`][nds-hosts], [`R1-13`][3ds-front], [`R1-14`][nx-stores],
  [`R1-16`][n64-front], [`R1-17`][gc-forks], [`R1-18`][ps1-stores], [`R1-19`][ps2-hosts], [`R1-20`][psp-stores]),
  with evidence ranging from a lead in the N64 survey to Apple's guideline text in the Switch and PS2 surveys.
  PPSSPP runs nearly all games at full speed without one on an IR interpreter
  ([`R1-20`][psp-stores]; [`R2-01`][r201-sys]),
  Azahar's fast interpreter exists because iOS and tvOS forbid recompilation ([`R1-36`][az-proc]), Play!
  crashes without one ([`R1-43`][pl-poor]),
  and Dolphin on iOS without a debugger attached is unplayably slow ([`R1-17`][gc-hard]).
- Recompilers on Arm: DeSmuME's recompiler, PCSX2's upstream processor recompilers
  (EE, IOP, and VU),
  and Dolphin's DSP recompiler are x86 only ([`R1-35`][de-poor], [`R1-42`][p2-arm], [`R1-53`][do-audio]).
- Features by host: Azahar's low-level audio is too slow on Android ([`R1-36`][az-poor]); DeSmuME's tools, Lua,
  and recording are on Windows and not on macOS, with Linux not stated ([`R1-35`][de-parts]); SameBoy's viewers,
  cheat search, and link are in the Cocoa frontend,
  though its libretro adapter also links two instances ([`R1-30`][sb-poor]);
  melonDS's Android port lacks local multiplayer ([`R1-12`][nds-ports]).
- Graphics drivers: Metal is the only back end on iOS for PPSSPP, and Panda3DS's OpenGL default does not apply on iOS
  ([`R1-44`][pp-video], [`R1-37`][pa-video]).
  Mobile GPU faults needed fixes in Flycast, and Play!
  draws through a separate path on Android ([`R1-52`][fc-video]; [`R1-43`][pl-video], an inference in that study).

What is lost in store builds:

- RetroArch's App Store build carries only cores whose upstream allowed it and cannot add cores;
  its Steam build has no core updater and no PS2 or Dolphin core
  ([`R1-13`][3ds-front], [`R1-63`][ra-hist], [`R1-19`][ps2-hosts], [`R1-17`][gc-forks]).
- Azahar offers a build outside Google Play because faster file access needs a permission Play forbids, All files access
  ([`R1-13`][3ds-front]; [`R2-11`][r211-files]).
- Provenance's store build ships the PS2 core though it is "only playable with JIT",
  and leaves out three systems ([`R1-66`][pv-jit]); Delta ships through the App Store and, inside the EU,
  AltStore PAL too, its listing having reached EU storefronts by 2026-12-04 ([`R3-03`][r303-fix]),
  and sideloaded builds need refreshing every seven days ([`R1-65`][dl-dist]).
- The Microsoft Store bars emulators on every device family ([`R1-24`][xb-legal]);
  Dolphin abandoned its Steam release in 2023 ([`R1-53`][do-practice]).
- Eight of the twelve Nintendo and Sony surveys record an emulator leaving or refused by a store
  (inference, members listed by the gatherer: [`R1-11`][gba-legal], [`R1-12`][nds-ports], [`R1-13`][3ds-front],
  [`R1-14`][nx-stores], [`R1-15`][nes-legal], [`R1-18`][ps1-legal], [`R1-19`][ps2-android], [`R1-20`][psp-legal]).

Web builds cluster in the 8-bit and home-computer rows and the Rust emulators: jgenesis, dust, rustboyadvance-ng,
TetaNES, MartyPC, SkyEmu, and Play!
(inference, from [`R1-67`][ru-comp], [`R1-62`][jg-threads], [`R1-33`][sk], [`R1-27`][hc]).
A browser that disables WebAssembly JIT falls back to a far slower interpreter ([`R1-16`][n64-front]).

### Firmware as the user meets it

Users meet one of three experiences: nothing to supply, an optional dump for accuracy, or a required dump
(inference, from the twelve Nintendo and Sony surveys and [`R1-22`][sg] to [`R1-27`][hc]).

- **Nothing to supply:** the Game Boy, the GBA in mGBA and SkyEmu, DS mode, the N64, the PSP, the PS2 in Play!,
  and the Dreamcast in Flycast and Redream
  ([`R1-10`][gb-tech], [`R1-11`][gba-glance], [`R1-12`][nds-sum], [`R1-16`][n64-tech], [`R1-20`][psp-ppsspp],
  [`R1-43`][pl], [`R1-23`][sd-sum]).
  For the N64 this holds only once the lock-out chip's answers to CIC-NUS-6105 games are found,
  since the code that gives them in emulators is closed ([`R2-12`][r212-direct]).
- **Optional, for accuracy:** the GBA where a replacement is built in, the PS1 in some emulators,
  the 8-bit Sega systems, Dolphin's low-level audio, and the GameCube's IPL for titles that use its fonts
  ([`R1-11`][gba-open], [`R1-18`][ps1-acc], [`R1-22`][sg], [`R1-53`][do-audio], [`R2-12`][r212-boot]).
- **Required:** the PS2 in all but Play!
  and one fork, the PS1 in DuckStation, DSi mode, the Sega CD, the Saturn, arcade sets, and the home computers
  ([`R1-19`][ps2-sum], [`R1-40`][ds-state], [`R1-12`][nds-sum], [`R1-22`][sg-sum], [`R1-23`][sd-sum],
  [`R1-25`][ar-mame], [`R1-27`][hc-imp]).
- **Keys, decrypted input, or the user's firmware:** the leading emulators of the 3DS, Switch, Wii U, Vita, and PS3
  ([`R1-13`][3ds-sum], [`R1-14`][nx-glance], the note under its table; [`R1-17`][gc-glance], [`R1-20`][psp-vita],
  [`R1-21`][ps3-table]).
  PS4 and PS5 emulators split between the user's dumps and high-level replacements ([`R1-21`][ps3-table]).
  Azahar now has the user copy system files from a real 3DS with its Artic Setup Tool ([`R2-12`][r212-hybrid]).

Where a built-in replacement exists, projects still say the user's dump is more accurate.
SkyEmu publishes GBA results only with the official BIOS ([`R1-33`][sk-tests]),
and the one mGBA list that gives both shows it scoring higher with it ([`R1-32`][mg-results]; lead).
The notes record how firmware handling confuses users: bsnes's README does not say which files a game needs,
Mesen starts a GBA game with zeros in place of a missing BIOS, and Snes9x's libretro page contradicts itself
([`R1-50`][bs-poor], [`R1-61`][mn-coproc], [`R1-51`][s9-coproc]).
Removing the need is a selling point: Delta's DS core stopped needing BIOS files in 1.6 ([`R1-65`][dl-cores]),
and PPSSPP installs the maker's update from the user's own disc ([`R1-20`][psp-ppsspp]).
Firmware is also sold or synced as a convenience: Provenance's paid tier syncs BIOS files ([`R1-66`][pv-states]),
and licensed distributions sell maker ROMs ([`R1-26`][oc-multi], [`R1-27`][hc-licensed]).

### Features that constrain core design

The notes tie the expected features to a few properties of the core (inference where marked):

- **One exact, cheap snapshot, kept apart from the file format.**
  Rewind rests on it in BizHawk, TetaNES, Mesen, and DuckStation, run-ahead in the last three, TAS history in BizHawk,
  and joining a netplay game in Mesen
  ([`R1-64`][bh-well], [`R1-67`][ru-teta], [`R1-61`][mn-well]; [`R1-40`][ds-well], an inference in that study),
  and SameBoy, SkyEmu, Azahar, Mesen, and RetroArch recommend separate fast and durable kinds
  ([`R1-30`][sb-imp], [`R1-33`][sk-imp], [`R1-36`][az-imp], [`R1-61`][mn-imp], [`R1-63`][ra-imp]).
  bsnes and ares keep progress on coroutine stacks,
  so their disk states move emulated time and rewind or run-ahead degrade on some threading back ends
  ([`R1-50`][bs-states], [`R1-60`][ar-states]).
- **A versioned format with a promise.**
  The breaks in bsnes, Dolphin, and jgenesis follow from formats that mirror internals with an exact version match
  (inference; [`R1-50`][bs-poor], [`R1-53`][do-poor], and [`R1-62`][jg-poor], which itself marks its cause an
  inference).
- **Determinism as structure, not a mode.**
  Dolphin turns determinism on only during movies and netplay, Flycast retrofitted it for rollback
  (an inference in its study)
  and turns features off online, and RetroArch's declared levels go unchecked:
  "Determinism and complete states cannot be checked by the frontend in advance"
  ([`R1-53`][do-threads], [`R1-52`][fc-states], [`R1-63`][ra-poor]).
  The 3DS survey recommends one deterministic host thread because it supports replays
  and save states ([`R1-13`][3ds-imp]).
- **Several instances in one process**, for link play, netplay, run-ahead, and tests:
  melonDS runs up to 16 and mGBA four in lockstep, while global state blocks it in Azahar, Panda3DS,
  and SkyEmu's frontend ([`R1-34`][me-well], [`R1-32`][mg-other], [`R1-36`][az-poor], [`R1-37`][pa-poor],
  [`R1-33`][sk-drive]).
- **Memory exposed by region**, for cheats, achievements, debuggers, and scripts: RetroArch's memory maps,
  BizHawk's memory domains, and Mesen's typed regions
  ([`R1-63`][ra-api], [`R1-64`][bh-tools], [`R1-61`][mn-contract]);
  achievements also store progress in states ([`R1-63`][ra-ach], [`R1-33`][sk-state]).
- **A frame that runs without output**, so run-ahead can skip drawing and sound
  ([`R1-50`][bs-well], [`R1-63`][ra-serial]).
- **An interpreter as a shipping tier** for hosts without a JIT
  ([`R1-36`][az-proc], [`R1-44`][pp-proc], [`R1-43`][pl-imp]).
- **Features in the core interface, with declared and tested capabilities.**
  Per-frontend features produce per-host gaps in SameBoy and DeSmuME
  ([`R1-30`][sb-imp], [`R1-35`][de-imp]);
  Panda3DS's libretro listing advertises states the code lacks ([`R1-37`][pa-poor]);
  and BizHawk's tools vary by core with no list of exceptions ([`R1-64`][bh-poor], [`R1-64`][bh-imp]).
- **Session modes** that switch features off together: achievements' hardcore mode disables states, cheats, rewind,
  or fast-forward, and online play disables pausing or states
  ([`R1-65`][dl-imp], [`R1-66`][pv-play], [`R1-63`][ra-ach], [`R1-52`][fc-states]).
  RetroAchievements' own rules allow fast-forward, and also bar slow motion, frame advance, debuggers,
  and recorded input playback ([`R2-14`][r214-hc]).
- **Pacing kept out of emulation**: PPSSPP's lag sync changes latency without changing results ([`R1-44`][pp-pace]).

### Disagreements between notes

- [`R1-15`][nes-imp] says SNES emulators offer run-ahead,
  but its body gives a source only for HD Mode 7 and overclocking
  ([`R1-15`][nes-snes]; searched for "run-ahead", "runahead", and "run ahead").
  The SNES run-ahead in this note's matrix rests on the bsnes study instead ([`R1-50`][bs-states]).
- Hosts differ between surveys for MAME ([`R1-25`][ar-mame] and [`R1-27`][hc-table]), ares
  ([`R1-22`][sg-acc] and [`R1-26`][oc-multi]), and Flycast ([`R1-23`][sd-flycast] and [`R1-25`][ar-table]).
  The studies narrow the first two: MAME's CI builds on three desktops ([`R1-54`][ma-tests]),
  and ares ships official binaries for Windows and macOS only ([`R1-60`][ar-practice]).
- [`R1-36`][az-proc] records that Azahar's old interpreter is still a fallback,
  where the 3DS survey says it was replaced.
- No other contradiction was found on features, hosts, or firmware
  (compared by the six gatherers across the notes that name the same emulators).

## Options and trade-offs

### Parity with the most popular emulator of each family

- **What:** for each system Rustalgia takes up, match the feature list of that family's popular choice.
- **Costs:** the lists differ widely, from melonDS with no rewind to RetroArch with nearly every column;
  popular choices win on reach, not features; and the closed Android apps that lead the older families are not studied.
- **Gains:** users switching from that emulator miss nothing they relied on (inference).
- **Used by:** forks and ports that track a leader, such as the melonDS and PCSX2 lines on Android
  ([`R1-12`][nds-ports], [`R1-19`][ps2-android]).

### A cross-family common core

- **What:** one feature set for every system, delivered by the frontend over the core's state and memory.
- **Costs:** features a system class needs, such as LCD models, disc speed-ups, or upscaling, still need per-class work
  (inference, from the class findings above);
  and where a core falls short of its declared determinism, the fault is found only after it fails
  ([`R1-63`][ra-poor], an inference in that study).
- **Gains:** every system gets states, rewind, run-ahead, and movies at once (inference),
  since one snapshot primitive serves them in BizHawk and Mesen ([`R1-64`][bh-well], [`R1-61`][mn-well]).
- **Used by:** RetroArch, BizHawk, and Mesen ([`R1-63`][ra-well], [`R1-64`][bh-parts], [`R1-61`][mn-well]).

### A mobile-first baseline

- **What:** start from what the iOS and Android apps offer: touch skins, controllers, a library, sync,
  per-game settings, and host integration.
- **Costs:** the apps publish no accuracy results
  ([`R1-65`][dl-cores], [`R1-66`][pv-tests]),
  lack rewind, and neither study states a debugger; skins, sync, and artwork are product work outside the core;
  and store policy sets what can ship ([`R1-66`][pv-jit]).
- **Gains:** matches the two mobile hosts the [roadmap][scope] requires,
  and the hosts of some of the largest install counts in the older families (inference, from the popularity findings).
- **Used by:** Delta and Provenance.

### A staged baseline by release

- **What:** a first release with the features nearly every popular emulator has
  and the core properties the later features need; then the class features and network features;
  and a list of what is not planned.
- **Costs:** early users miss later features such as netplay and achievements;
  the core properties must be built before the features that show them.
- **Gains:** the hard-to-reverse choices, the snapshot, the state format, determinism, and memory exposure,
  are made once; and each later feature is a frontend addition rather than a core rewrite
  (inference, from the core-design findings).
- **Used by:** Delta's achievements, staged to three systems first
  ([`R1-65`][dl-well], observed there)
  by an experimental path ([`R1-65`][dl-tests]), and gopher64's netplay, with input delay first
  and rollback later ([`R1-67`][ru-gopher]).

### Recommendation

A staged baseline, for the owner to decide, with the stages the table under "Implications for Rustalgia" lists:
first the core properties and the features most popular rows share or one class expects, then network, developer,
and rare features, and four features not planned.
States come first because all twelve popular rows have them and ten studies record them breaking,
and the core properties come first because the later features in the core-design findings rest on them
(inference, from the findings above).
[`R1-04`][p04-online] and [`R1-23`][sd-rec] recommend against makers' online services and region-check patching,
and [`R1-61`][mn-legal], [`R1-65`][dl-sync],
and [`R1-66`][pv-states] record the legal risk of bundled cheat databases and of syncing games and firmware.

## Implications for Rustalgia

The staged baseline, with the finding each stage rests on and the roadmap item that studies how to build it
(stages are this note's recommendation; counts are from the baseline table):

| Feature | Stage | Basis | Studied by |
|---|---|---|---|
| Snapshot, determinism, instances, memory regions | First | core-design findings | [`R2-08`][ph2], [`R2-10`][ph2] |
| States: versioned keyed format, picture, undo of last load | First | 12 of 12 popular; ten break | [`R2-08`][ph2] |
| Cheats entered by the user | First | 11 of 12 popular | [`R2-14`][ph2] |
| Per-game settings | First | 9 of 12 popular | [`R2-15`][ph2] |
| Rewind | First | all five multi-system projects; tests the snapshot (inference) | [`R2-08`][ph2] |
| Fast-forward | First | 13 of 30 stated; the notes are mostly silent (inference) | [`R2-07`][ph2] |
| Colour, LCD, and output filters | First | handheld class | [`R2-04`][ph2] |
| Controller mapping; touch on phones | First | mobile class | [`R2-13`][ph2], [`R3-02`][ph3] |
| A start with no user firmware where possible | First | a selling point | [`R2-12`][ph2] |
| Online and link play | Later | 10 of 12 popular; large work on determinism (inference) | [`R2-09`][ph2] |
| Debugger | Later | 8 of 12 popular; for developers, not players (inference) | [`R2-14`][ph2] |
| Run-ahead, input movies, achievements, scripting | Later | rare or class-bound | [`R2-08`][ph2], [`R2-14`][ph2] |
| Upscaling and texture replacement | With the first 3D system | 3D and disc class | [`R2-05`][ph2] |
| Cloud sync of saves | Later | four of 30 | [phase 3][ph3] |
| Makers' services, region patches, cheat databases, game and firmware sync | Not planned | legal | [`R0-02`][r0-02] |

- The core properties are decisions the first release needs, and hard to add later: [`R2-08`][ph2] for states, rewind,
  and run-ahead, [`R2-10`][ph2] for the boundary that keeps these features in the frontend,
  and [`R4-01`][n401] for the Rust patterns.
- The three firmware experiences feed [`R2-12`][ph2] and its choice of which systems start with nothing.
- What is lost on mobile and in store builds feeds the mobile items of phase 3: [`R3-01`][ph3] for the interpreter tier,
  [`R3-02`][ph3] for files, controllers, and touch, [`R3-04`][ph3] for storage, [`R3-05`][ph3] for GPU driver faults,
  [`R3-03`][ph3] and [`R3-06`][ph3] for store variants, and [`R3-10`][ph3] for skins and a library.
  The absence of accessibility and language choices from the notes feeds [`R3-11`][ph3].
- The staged baseline is the input to the seed requirements, [`R6-04`][ph6], with the quality targets of [`R6-02`][ph6].

## Open questions

- Which features users of the closed Android apps rely on, which no note records: [`R3-04`][ph3] can read listings.
- How many studied emulators offer slow motion and frame advance, on which the notes are silent: [`R2-07`][ph2].

## Sources

Every source is a note of this repository, read on 2026-12-01 at commit `0149d3e` of `main`, except [`R1-67`][ru],
read from its open pull request the same day.

- Primer: [Modern consoles and handhelds, including systems on sale today: primer][p04] (`R1-04`).
- Family surveys: [Game Boy and Game Boy Color][gb] (`R1-10`), [Game Boy Advance][gba] (`R1-11`),
  [Nintendo DS and DSi][nds] (`R1-12`), [Nintendo 3DS][3ds] (`R1-13`), [Nintendo Switch and Switch 2][nx] (`R1-14`),
  [NES and SNES][nes] (`R1-15`), [Nintendo 64][n64] (`R1-16`), [GameCube, Wii, and Wii U][gc] (`R1-17`),
  [PlayStation 1][ps1] (`R1-18`), [PlayStation 2][ps2] (`R1-19`), [PSP and PlayStation Vita][psp] (`R1-20`),
  [PlayStation 3, 4, and 5][ps3] (`R1-21`), [Sega Master System, Game Gear, and Genesis][sg] (`R1-22`),
  [Sega Saturn and Dreamcast][sd] (`R1-23`), [Xbox, Xbox 360, and later][xb] (`R1-24`),
  [Arcade hardware][arc] (`R1-25`), [Other consoles and handhelds][oc] (`R1-26`), [Home computers][hc] (`R1-27`);
  each titled "family survey".
- Emulator studies: [SameBoy][sb] (`R1-30`), [Gambatte][ga] (`R1-31`), [mGBA][mg] (`R1-32`), [SkyEmu][sk] (`R1-33`),
  [melonDS][me] (`R1-34`), [DeSmuME][de] (`R1-35`), [Azahar][az] (`R1-36`), [Panda3DS][pa] (`R1-37`),
  [DuckStation][ds] (`R1-40`), [PCSX-Redux][rx] (`R1-41`), [PCSX2][p2] (`R1-42`), [Play!][pl] (`R1-43`), [PPSSPP][pp]
  (`R1-44`), [bsnes][bs] (`R1-50`), [Snes9x][s9] (`R1-51`), [Flycast][fc] (`R1-52`), [Dolphin][do] (`R1-53`), [MAME][ma]
  (`R1-54`), [ares][ar] (`R1-60`), [Mesen][mn] (`R1-61`), [jgenesis][jg] (`R1-62`), [RetroArch and the libretro API][ra]
  (`R1-63`), [BizHawk][bh] (`R1-64`), [Delta][dl] (`R1-65`), [Provenance][pv] (`R1-66`),
  [Single-system emulators written in Rust][ru] (`R1-67`).
- Phase 2 studies, read on 2026-12-04 for the corrections of that day: [`R2-01`][r201-sys], [`R2-06`][r206-out],
  [`R2-11`][r211-files], [`R2-12`][r212-boot], [`R2-13`][r213-touch], [`R2-14`][r214-hc].

[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r0-02]: ../policy/R0-02-legal-baseline.md
[p04]: ../systems/overview/R1-04-primer-modern.md
[p04-online]: ../systems/overview/R1-04-primer-modern.md#online-services-1
[gb]: ../systems/nintendo/R1-10-game-boy-family.md
[gb-front]: ../systems/nintendo/R1-10-game-boy-family.md#frontends-and-mobile-apps
[gb-rec]: ../systems/nintendo/R1-10-game-boy-family.md#recommendation
[gb-tech]: ../systems/nintendo/R1-10-game-boy-family.md#techniques-across-the-family
[gba]: ../systems/nintendo/R1-11-game-boy-advance-family.md
[gba-glance]: ../systems/nintendo/R1-11-game-boy-advance-family.md#the-emulators-at-a-glance
[gba-front]: ../systems/nintendo/R1-11-game-boy-advance-family.md#frontends-libretro-cores-and-phone-apps
[gba-open]: ../systems/nintendo/R1-11-game-boy-advance-family.md#dedicated-emulators-open-tier
[gba-imp]: ../systems/nintendo/R1-11-game-boy-advance-family.md#implications-for-rustalgia
[gba-legal]: ../systems/nintendo/R1-11-game-boy-advance-family.md#legal-exposure
[nds]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[nds-sum]: ../systems/nintendo/R1-12-nintendo-ds-family.md#summary
[nds-ports]: ../systems/nintendo/R1-12-nintendo-ds-family.md#ports-cores-and-frontends
[3ds]: ../systems/nintendo/R1-13-nintendo-3ds-family.md
[3ds-glance]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#the-emulators-at-a-glance
[3ds-citra]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#citra-and-the-projects-that-continue-it
[3ds-front]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#frontends-libretro-cores-and-phone-apps
[3ds-imp]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#implications-for-rustalgia
[nx]: ../systems/nintendo/R1-14-nintendo-switch-family.md
[nx-yuzu]: ../systems/nintendo/R1-14-nintendo-switch-family.md#yuzus-successors
[nx-stores]: ../systems/nintendo/R1-14-nintendo-switch-family.md#stores-and-distribution
[nes]: ../systems/nintendo/R1-15-nes-and-snes-family.md
[nes-sum]: ../systems/nintendo/R1-15-nes-and-snes-family.md#summary
[nes-snes]: ../systems/nintendo/R1-15-nes-and-snes-family.md#snes-and-super-famicom-emulators
[nes-front]: ../systems/nintendo/R1-15-nes-and-snes-family.md#frontends-mobile-and-web
[nes-legal]: ../systems/nintendo/R1-15-nes-and-snes-family.md#legal-exposure
[nes-imp]: ../systems/nintendo/R1-15-nes-and-snes-family.md#implications-for-rustalgia
[n64]: ../systems/nintendo/R1-16-nintendo-64-family.md
[n64-sum]: ../systems/nintendo/R1-16-nintendo-64-family.md#summary
[n64-tech]: ../systems/nintendo/R1-16-nintendo-64-family.md#techniques-across-the-family
[n64-front]: ../systems/nintendo/R1-16-nintendo-64-family.md#frontends-libretro-cores-and-apps
[gc]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md
[gc-glance]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#the-emulators-at-a-glance
[gc-dolphin]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin
[gc-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[ps1]: ../systems/sony/R1-18-playstation-1-family.md
[ps1-play]: ../systems/sony/R1-18-playstation-1-family.md#emulators-that-put-playability-first
[ps1-acc]: ../systems/sony/R1-18-playstation-1-family.md#emulators-that-put-accuracy-first
[ps1-sony]: ../systems/sony/R1-18-playstation-1-family.md#sonys-own-emulators
[ps1-legal]: ../systems/sony/R1-18-playstation-1-family.md#legal-exposure
[ps2]: ../systems/sony/R1-19-playstation-2-family.md
[ps2-sum]: ../systems/sony/R1-19-playstation-2-family.md#summary
[ps2-pcsx2]: ../systems/sony/R1-19-playstation-2-family.md#pcsx2
[ps2-android]: ../systems/sony/R1-19-playstation-2-family.md#closed-apps-on-android
[ps2-hosts]: ../systems/sony/R1-19-playstation-2-family.md#frontends-stores-and-hosts
[ps2-sony]: ../systems/sony/R1-19-playstation-2-family.md#sonys-own-emulators
[psp]: ../systems/sony/R1-20-psp-and-vita-family.md
[psp-sum]: ../systems/sony/R1-20-psp-and-vita-family.md#summary
[psp-ppsspp]: ../systems/sony/R1-20-psp-and-vita-family.md#ppsspp
[psp-stores]: ../systems/sony/R1-20-psp-and-vita-family.md#frontends-and-stores
[psp-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md
[ps3-ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md#playstation-3-emulators
[sg]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md
[sg-sum]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#summary
[sg-acc]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#accuracy-focused-genesis-emulators
[sd]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[sd-sum]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#summary
[sd-redream]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-redream
[sd-flycast]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-flycast-and-its-forks
[sd-rec]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[xb]: ../systems/microsoft/R1-24-xbox-family.md
[xb-legal]: ../systems/microsoft/R1-24-xbox-family.md#legal-exposure
[arc]: ../systems/other/R1-25-arcade-family.md
[ar-sum]: ../systems/other/R1-25-arcade-family.md#summary
[ar-mame]: ../systems/other/R1-25-arcade-family.md#mame
[ar-table]: ../systems/other/R1-25-arcade-family.md#the-emulators-compared
[ar-fpga]: ../systems/other/R1-25-arcade-family.md#fpga-cores
[oc]: ../systems/other/R1-26-other-consoles-family.md
[oc-multi]: ../systems/other/R1-26-other-consoles-family.md#multi-system-emulators
[hc]: ../systems/other/R1-27-home-computers-family.md
[hc-table]: ../systems/other/R1-27-home-computers-family.md#the-emulators-compared
[hc-imp]: ../systems/other/R1-27-home-computers-family.md#implications-for-rustalgia
[hc-licensed]: ../systems/other/R1-27-home-computers-family.md#licensed-and-official-distributions
[sb]: ../../emulators/nintendo/R1-30-sameboy.md
[sb-video]: ../../emulators/nintendo/R1-30-sameboy.md#video
[sb-state]: ../../emulators/nintendo/R1-30-sameboy.md#state-rewind-and-debugging
[sb-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[sb-imp]: ../../emulators/nintendo/R1-30-sameboy.md#implications-for-rustalgia
[ga]: ../../emulators/nintendo/R1-31-gambatte.md
[ga-host]: ../../emulators/nintendo/R1-31-gambatte.md#what-the-core-offers-a-host
[ga-video]: ../../emulators/nintendo/R1-31-gambatte.md#video-and-audio
[mg]: ../../emulators/nintendo/R1-32-mgba.md
[mg-state]: ../../emulators/nintendo/R1-32-mgba.md#saved-state
[mg-bound]: ../../emulators/nintendo/R1-32-mgba.md#the-boundary-between-core-and-frontend
[mg-embed]: ../../emulators/nintendo/R1-32-mgba.md#project-and-embedding
[mg-results]: ../../emulators/nintendo/R1-32-mgba.md#published-results
[mg-poor]: ../../emulators/nintendo/R1-32-mgba.md#what-works-poorly
[sk]: ../../emulators/nintendo/R1-33-skyemu.md
[sk-goals]: ../../emulators/nintendo/R1-33-skyemu.md#project-and-goals
[sk-video]: ../../emulators/nintendo/R1-33-skyemu.md#video
[sk-state]: ../../emulators/nintendo/R1-33-skyemu.md#state-rewind-and-saves
[sk-auto]: ../../emulators/nintendo/R1-33-skyemu.md#automation
[sk-tests]: ../../emulators/nintendo/R1-33-skyemu.md#tests-and-published-results
[sk-imp]: ../../emulators/nintendo/R1-33-skyemu.md#implications-for-rustalgia
[me]: ../../emulators/nintendo/R1-34-melonds.md
[me-parts]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[me-states]: ../../emulators/nintendo/R1-34-melonds.md#save-states-and-saves
[me-well]: ../../emulators/nintendo/R1-34-melonds.md#what-works-well
[de]: ../../emulators/nintendo/R1-35-desmume.md
[de-parts]: ../../emulators/nintendo/R1-35-desmume.md#parts-and-frontends
[de-state]: ../../emulators/nintendo/R1-35-desmume.md#how-state-is-saved
[de-poor]: ../../emulators/nintendo/R1-35-desmume.md#what-works-poorly
[de-imp]: ../../emulators/nintendo/R1-35-desmume.md#implications-for-rustalgia
[az]: ../../emulators/nintendo/R1-36-azahar.md
[az-proc]: ../../emulators/nintendo/R1-36-azahar.md#processor
[az-state]: ../../emulators/nintendo/R1-36-azahar.md#state
[az-rooms]: ../../emulators/nintendo/R1-36-azahar.md#rooms
[az-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[az-imp]: ../../emulators/nintendo/R1-36-azahar.md#implications-for-rustalgia
[pa]: ../../emulators/nintendo/R1-37-panda3ds.md
[pa-video]: ../../emulators/nintendo/R1-37-panda3ds.md#video
[pa-state]: ../../emulators/nintendo/R1-37-panda3ds.md#state-saves-and-tools
[pa-poor]: ../../emulators/nintendo/R1-37-panda3ds.md#what-works-poorly
[ds]: ../../emulators/sony/R1-40-duckstation.md
[ds-scope]: ../../emulators/sony/R1-40-duckstation.md#scope
[ds-state]: ../../emulators/sony/R1-40-duckstation.md#how-state-is-saved
[ds-time]: ../../emulators/sony/R1-40-duckstation.md#how-time-advances
[ds-well]: ../../emulators/sony/R1-40-duckstation.md#what-works-well
[rx]: ../../emulators/sony/R1-41-pcsx-redux.md
[rx-debug]: ../../emulators/sony/R1-41-pcsx-redux.md#debugger-scripting-and-remote-control
[p2]: ../../emulators/sony/R1-42-pcsx2.md
[p2-states]: ../../emulators/sony/R1-42-pcsx2.md#save-states-memory-cards-and-input-recording
[p2-db]: ../../emulators/sony/R1-42-pcsx2.md#the-game-database
[p2-arm]: ../../emulators/sony/R1-42-pcsx2.md#comparison-the-arm64-recompilers-of-armsx2-and-lrps2
[pl]: ../../emulators/sony/R1-43-play.md
[pl-video]: ../../emulators/sony/R1-43-play.md#video
[pl-results]: ../../emulators/sony/R1-43-play.md#published-results
[pl-poor]: ../../emulators/sony/R1-43-play.md#what-works-poorly
[pl-imp]: ../../emulators/sony/R1-43-play.md#implications-for-rustalgia
[pp]: ../../emulators/sony/R1-44-ppsspp.md
[pp-proc]: ../../emulators/sony/R1-44-ppsspp.md#processor-and-memory
[pp-video]: ../../emulators/sony/R1-44-ppsspp.md#video
[pp-pace]: ../../emulators/sony/R1-44-ppsspp.md#display-pacing-and-latency
[pp-states]: ../../emulators/sony/R1-44-ppsspp.md#save-states-and-rewind
[pp-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[pp-practice]: ../../emulators/sony/R1-44-ppsspp.md#project-history-and-practice
[bs]: ../../emulators/nintendo/R1-50-bsnes.md
[bs-games]: ../../emulators/nintendo/R1-50-bsnes.md#games-options-and-per-game-rules
[bs-states]: ../../emulators/nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[bs-audio]: ../../emulators/nintendo/R1-50-bsnes.md#audio-and-frame-pacing
[bs-well]: ../../emulators/nintendo/R1-50-bsnes.md#what-works-well
[bs-poor]: ../../emulators/nintendo/R1-50-bsnes.md#what-works-poorly
[bs-imp]: ../../emulators/nintendo/R1-50-bsnes.md#implications-for-rustalgia
[s9]: ../../emulators/nintendo/R1-51-snes9x.md
[s9-state]: ../../emulators/nintendo/R1-51-snes9x.md#how-state-is-saved
[s9-video]: ../../emulators/nintendo/R1-51-snes9x.md#how-video-is-produced
[s9-coproc]: ../../emulators/nintendo/R1-51-snes9x.md#coprocessors-and-firmware
[s9-imp]: ../../emulators/nintendo/R1-51-snes9x.md#implications-for-rustalgia
[fc]: ../../emulators/sega/R1-52-flycast.md
[fc-video]: ../../emulators/sega/R1-52-flycast.md#how-video-is-produced
[fc-states]: ../../emulators/sega/R1-52-flycast.md#how-state-is-saved-and-rollback-netplay
[fc-discs]: ../../emulators/sega/R1-52-flycast.md#discs-persistence-peripherals-and-networking
[fc-tests]: ../../emulators/sega/R1-52-flycast.md#tests-and-published-results
[fc-hist]: ../../emulators/sega/R1-52-flycast.md#history-and-maintenance
[do]: ../../emulators/nintendo/R1-53-dolphin.md
[do-parts]: ../../emulators/nintendo/R1-53-dolphin.md#parts-and-ownership
[do-time]: ../../emulators/nintendo/R1-53-dolphin.md#time
[do-threads]: ../../emulators/nintendo/R1-53-dolphin.md#threads-and-determinism
[do-video]: ../../emulators/nintendo/R1-53-dolphin.md#video
[do-audio]: ../../emulators/nintendo/R1-53-dolphin.md#audio-and-pacing
[do-states]: ../../emulators/nintendo/R1-53-dolphin.md#save-states-movies-netplay-and-storage
[do-tests]: ../../emulators/nintendo/R1-53-dolphin.md#tests-and-published-results
[do-practice]: ../../emulators/nintendo/R1-53-dolphin.md#project-history-and-practice
[do-poor]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[ma]: ../../emulators/multi-system/R1-54-mame.md
[ma-state]: ../../emulators/multi-system/R1-54-mame.md#how-state-is-saved-rewound-and-replayed
[ma-tests]: ../../emulators/multi-system/R1-54-mame.md#tests-and-published-results
[ar]: ../../emulators/multi-system/R1-60-ares.md
[ar-states]: ../../emulators/multi-system/R1-60-ares.md#save-states-rewind-and-run-ahead
[ar-video]: ../../emulators/multi-system/R1-60-ares.md#video
[ar-practice]: ../../emulators/multi-system/R1-60-ares.md#project-history-and-practice
[mn]: ../../emulators/multi-system/R1-61-mesen.md
[mn-contract]: ../../emulators/multi-system/R1-61-mesen.md#parts-and-the-console-contract
[mn-video]: ../../emulators/multi-system/R1-61-mesen.md#video
[mn-audio]: ../../emulators/multi-system/R1-61-mesen.md#audio
[mn-states]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[mn-practice]: ../../emulators/multi-system/R1-61-mesen.md#project-history-and-practice
[mn-legal]: ../../emulators/multi-system/R1-61-mesen.md#legal-findings
[mn-well]: ../../emulators/multi-system/R1-61-mesen.md#what-works-well
[mn-imp]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[jg]: ../../emulators/multi-system/R1-62-jgenesis.md
[jg-scope]: ../../emulators/multi-system/R1-62-jgenesis.md#scope
[jg-hist]: ../../emulators/multi-system/R1-62-jgenesis.md#project-and-history
[jg-threads]: ../../emulators/multi-system/R1-62-jgenesis.md#frontends-and-threads
[jg-states]: ../../emulators/multi-system/R1-62-jgenesis.md#state-rewind-and-saves
[jg-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[ra]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[ra-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-content-timing-video-audio-and-input
[ra-serial]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-serialisation-and-what-a-state-is-for
[ra-states]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-save-states-rewind-run-ahead-and-replay
[ra-audio]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-audio-and-dynamic-rate-control
[ra-ach]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-content-achievements-and-security
[ra-drivers]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-drivers-hosts-and-builds
[ra-well]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-well
[ra-poor]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly
[ra-imp]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#implications-for-rustalgia
[bh]: ../../emulators/multi-system/R1-64-bizhawk.md
[bh-scope]: ../../emulators/multi-system/R1-64-bizhawk.md#scope
[bh-parts]: ../../emulators/multi-system/R1-64-bizhawk.md#parts-one-frontend-many-cores
[bh-tools]: ../../emulators/multi-system/R1-64-bizhawk.md#tools-and-scripting
[bh-tas]: ../../emulators/multi-system/R1-64-bizhawk.md#the-standard-acceptable-on-tasvideos
[bh-hosts]: ../../emulators/multi-system/R1-64-bizhawk.md#history-hosts-and-maintenance
[bh-well]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-well
[bh-poor]: ../../emulators/multi-system/R1-64-bizhawk.md#what-works-poorly
[dl]: ../../emulators/multi-system/R1-65-delta.md
[dl-cores]: ../../emulators/multi-system/R1-65-delta.md#cores-and-their-versions
[dl-states]: ../../emulators/multi-system/R1-65-delta.md#save-states
[dl-skins]: ../../emulators/multi-system/R1-65-delta.md#controller-skins-and-input
[dl-multi]: ../../emulators/multi-system/R1-65-delta.md#multiplayer
[dl-sync]: ../../emulators/multi-system/R1-65-delta.md#sync
[dl-host]: ../../emulators/multi-system/R1-65-delta.md#host-integration
[dl-dist]: ../../emulators/multi-system/R1-65-delta.md#distribution-and-build-variants
[dl-tests]: ../../emulators/multi-system/R1-65-delta.md#tests-and-the-quality-process
[dl-imp]: ../../emulators/multi-system/R1-65-delta.md#implications-for-rustalgia
[pv]: ../../emulators/multi-system/R1-66-provenance.md
[pv-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[pv-states]: ../../emulators/multi-system/R1-66-provenance.md#saves-states-and-sync
[pv-skins]: ../../emulators/multi-system/R1-66-provenance.md#skins-controllers-and-play-with-others
[pv-play]: ../../emulators/multi-system/R1-66-provenance.md#skins-controllers-and-play-with-others
[pv-jit]: ../../emulators/multi-system/R1-66-provenance.md#jit-and-the-store-build
[pv-tests]: ../../emulators/multi-system/R1-66-provenance.md#tests-and-published-results
[pv-hist]: ../../emulators/multi-system/R1-66-provenance.md#history-and-maintenance
[ru]: ../../emulators/multi-system/R1-67-rust-emulators.md
[ru-scope]: ../../emulators/multi-system/R1-67-rust-emulators.md#scope
[ru-state]: ../../emulators/multi-system/R1-67-rust-emulators.md#state
[ru-gopher]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-1
[ru-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-3
[ru-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-4
[ru-comp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[scope]: ../../../roadmap/research.md#scope
[3ds-sum]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#summary
[nx-glance]: ../systems/nintendo/R1-14-nintendo-switch-family.md#the-emulators-at-a-glance
[nx-ryu]: ../systems/nintendo/R1-14-nintendo-switch-family.md#ryujinxs-successors
[nds-hosts]: ../systems/nintendo/R1-12-nintendo-ds-family.md#host-platforms
[gc-forks]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphins-forks-and-ports
[ps1-stores]: ../systems/sony/R1-18-playstation-1-family.md#frontends-and-stores
[psp-vita]: ../systems/sony/R1-20-psp-and-vita-family.md#vita3k-and-its-forks
[ps3-table]: ../systems/sony/R1-21-playstation-3-4-5-family.md#the-emulators-compared
[ps3-ps4]: ../systems/sony/R1-21-playstation-3-4-5-family.md#playstation-4-emulators
[sb-bound]: ../../emulators/nintendo/R1-30-sameboy.md#the-boundary-between-core-and-host
[mg-other]: ../../emulators/nintendo/R1-32-mgba.md#other-features
[sk-drive]: ../../emulators/nintendo/R1-33-skyemu.md#how-a-frontend-drives-a-core
[pa-front]: ../../emulators/nintendo/R1-37-panda3ds.md#core-and-frontends
[pl-parts]: ../../emulators/sony/R1-43-play.md#parts-and-ownership
[s9-audio]: ../../emulators/nintendo/R1-51-snes9x.md#how-audio-is-produced
[s9-tests]: ../../emulators/nintendo/R1-51-snes9x.md#tests-and-published-results
[fc-parts]: ../../emulators/sega/R1-52-flycast.md#parts-lineage-and-hosts
[ar-audio]: ../../emulators/multi-system/R1-60-ares.md#audio-and-pacing
[mn-coproc]: ../../emulators/multi-system/R1-61-mesen.md#coprocessors-and-firmware
[jg-audio]: ../../emulators/multi-system/R1-62-jgenesis.md#audio
[ra-hist]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#project-history-and-practice
[bh-imp]: ../../emulators/multi-system/R1-64-bizhawk.md#implications-for-rustalgia
[dl-video]: ../../emulators/multi-system/R1-65-delta.md#video
[dl-well]: ../../emulators/multi-system/R1-65-delta.md#what-works-well
[pv-parts]: ../../emulators/multi-system/R1-66-provenance.md#parts-and-shared-packages
[ru-gopher-proj]: ../../emulators/multi-system/R1-67-rust-emulators.md#project-and-licence-1
[ru-rba]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-2
[ru-teta-bus]: ../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-3
[r201-sys]: ../techniques/R2-01-cpu-execution.md#which-systems-need-which-strategy
[r206-out]: ../techniques/R2-06-audio.md#what-the-output-stage-asks-of-the-core
[r211-files]: ../techniques/R2-11-media-formats.md#how-files-reach-the-core-on-each-host
[r212-boot]: ../techniques/R2-12-firmware.md#what-each-system-boots-with
[r212-direct]: ../techniques/R2-12-firmware.md#what-direct-boot-does-not-remove
[r212-hybrid]: ../techniques/R2-12-firmware.md#hybrids-and-firmware-the-emulator-fetches
[r213-touch]: ../techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins
[r214-cheat]: ../techniques/R2-14-debugging-and-tools.md#cheats-states-determinism-and-recompilers
[r214-hc]: ../techniques/R2-14-debugging-and-tools.md#hardcore-mode-and-its-enforcement
[r303-fix]: ../hosts/R3-03-ios-distribution.md#corrections-to-approved-notes
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
