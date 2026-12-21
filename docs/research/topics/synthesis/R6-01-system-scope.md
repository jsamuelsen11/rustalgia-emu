---
title: System scope
roadmap_item: R6-01
status: approved
date: 2026-12-16
---

# System scope

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [The criteria and how each is rated](#the-criteria-and-how-each-is-rated)
  - [Value: the owner's tiers and what users run](#value-the-owners-tiers-and-what-users-run)
  - [What each system needs](#what-each-system-needs)
  - [Systems inside systems](#systems-inside-systems)
  - [Shared components](#shared-components)
  - [What must be designed before the first system, and which system tests it](#what-must-be-designed-before-the-first-system-and-which-system-tests-it)
  - [Legal risk](#legal-risk)
  - [Test oracles](#test-oracles)
  - [Host reach](#host-reach)
  - [Systems the notes hand to this note](#systems-the-notes-hand-to-this-note)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Value first](#1-value-first)
  - [2. A ladder of shared components](#2-a-ladder-of-shared-components)
  - [3. Gated waves](#3-gated-waves)
  - [How the order changes with the weighting](#how-the-order-changes-with-the-weighting)
  - [What would change the order](#what-would-change-the-order)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what each candidate system needs, what risks it carries,
and in what order Rustalgia could take the systems up.
It draws only on the repository's approved notes, and weighs each system by value, difficulty, legal risk, test oracles,
shared components, and reach across the hosts.

Three facts shape the order more than any rating.
Later systems contain earlier ones (the Game Boy Advance plays Game Boy games, the PS2 carries the PS1's processor,
the Wii plays GameCube discs), so a core built first is reused inside a later one.
Encryption splits the field: in the required tier only the 3DS encrypts its games,
and the DS only its cards' secure area
(a lead, in R1-12);
the Wii, PSP, 3DS, Vita, Xbox 360, and later consoles encrypt retail content, while GameCube, Dreamcast,
and PS2 games reach an emulator as plain images.
And iPhone store builds carry interpreters only, which leaves the GameCube, Wii, PS2, and later out of them.

The note proposes a target order in seven waves, which the owner shaped on 2026-12-13 and treats as tentative:
the note was provisional until the seed requirements ([`R6-04`][ph6])
and the first architecture decisions ([`R6-03`][ph6]) showed what adding a system takes.
The owner confirmed the order on 2026-12-16:
[ADR 0008][adr8] and [ADR 0009][adr9] show that a new system adds one group of crates that implements the core trait,
with whatever processors and components it lacks, and neither gives a reason to change the waves.
The order stays a target, and the 3DS's place in it stays provisional.
The Game Boy is the pilot, because three spikes already built and tested its processor, bus, and test runner,
it shares the strongest oracles with the NES, and it needs no firmware.
The Game Boy Advance, NES, and Sega 8-bit systems follow, then the DS, SNES, Genesis, and Nintendo 64;
the 3DS stands alone in wave 4 as a deliberate challenge, provisional until its encryption is decided;
then the PS1 and Sega's add-ons, then the Saturn, Dreamcast, and PSP, and last the GameCube and PS2,
the first that need a recompiler.
Unencrypted systems come first, and each encrypted system is decided on its own later.

Under every weighting tried, the Game Boy comes first,
and the links between systems keep the Game Boy Advance before the DS before the 3DS, and the PS1 before the PS2.
Where the 3DS, PSP, GameCube, and PS2 sit depends on the weighting; the 3DS is the most sensitive call,
and the owner placed it.

## Scope

- Question: what does each system need, what are its risks, and in what order should Rustalgia take them up?
- Method: a synthesis of the repository's approved notes, read on `main` at commit `234baa1` on 2026-12-13.
  No external source was opened, no repository was read, and nothing was built or run.
  No new research was needed: every gap that bears on the order is either answered by a note
  or depends on the deferred device runs, which [`R6-05`][ph6] will list.
- Notes drawn on: the primers and catalogues [`R1-01`][p01] to [`R1-09`][c09],
  the family surveys [`R1-10`][gb] to [`R1-27`][hc], the emulator studies,
  the phase 2 to 4 studies named at each point of use, and the spike reports [`R5-03`][s03], [`R5-04`][s04],
  [`R5-05`][s05], and [`R5-07`][s07].
- How claims were checked: six evidence gatherers read the notes on 2026-12-13 and reported each fact with its heading;
  the writer worked from their reports and from direct reads of the recommendations of [`R0-02`][r02-rec],
  [`R2-12`][r212-rec], [`R3-01`][r301-budget], and [`R4-08`][r408-order];
  two verifiers who saw only this note checked it against the notes, one for Scope and Findings and one for the rest,
  and a fix pass applied their corrections.
  The notes are the original texts here, so a claim that restates one note has no marker,
  and a marker a note gives its claim is carried through with the note named, as in "(inference, in R1-92)".
  A claim that combines notes is marked (inference) and names them.
- The owner's inputs, given in the session that drafted this note and in the review of its first draft,
  both on 2026-12-13: the tiers in [Value](#value-the-owners-tiers-and-what-users-run);
  the choice to keep [`R0-02`][r02-rec]'s United States baseline;
  and the decisions listed under [Recommendation](#recommendation).
- Process call: [`R1-08`][c08-rec] asks for its dated list of systems on sale to be re-checked
  when this note is drafted.
  It was not re-checked, because no wave depends on whether a system is on sale:
  [`R0-02`][r02-rec] sorts risk by encryption, as [`R1-08`][c08-imp] notes.
- Left to other items: the quality target of each system ([`R6-02`][ph6]), the decisions written
  as ADRs ([`R6-03`][ph6]), requirements ([`R6-04`][ph6]), and what the deferred spikes leave unknown ([`R6-05`][ph6]).
  Nothing here is legal advice.

## Findings

### The criteria and how each is rated

Each system is rated on six criteria.
The ratings are words, not numbers: no note gives a basis for weighting one criterion against another,
so a score would rest on invented weights.

| Criterion | What is rated | Source of the rating |
|---|---|---|
| Value | The owner's tier, then what users run | Owner, 2026-12-13; [`R1-92`][r92-pop] |
| Difficulty | New processors and chips, timing grain, need for a recompiler or a high-level OS | Family surveys |
| Legal risk | Encryption of games or firmware, and the firmware class | [`R0-02`][r02-rec]; [`R2-12`][r212-rec] |
| Test oracles | Hardware-referenced suites and processor vectors that may be used | [`R4-10`][r410-content]; surveys |
| Shared components | Processors and chips a system shares with others, and systems it contains | Catalogues; surveys |
| Host reach | Whether an interpreter runs it in iPhone store builds, tvOS, and the web | [`R3-01`][r301-budget] |

Host reach is the sixth criterion, added because Rustalgia targets phones,
and [`R3-03`][r303-imp] asks this note to weigh each system by channel.
Effort is not estimated: no note measures it, and the count of new parts in each profile stands in for size.

### Value: the owner's tiers and what users run

The owner set three tiers on 2026-12-13, building on the roadmap's [scope][scope]:

| Tier | Systems |
|---|---|
| 1, required | Game Boy and Game Boy Color, Game Boy Advance, DS, 3DS |
| 2 | PS1, PS2, PSP, NES, SNES, GameCube |
| 2 | The Sega family: SG-1000, Master System, Game Gear, Genesis, Sega CD, 32X, Saturn, Dreamcast |
| 3, bonus | Every other system |

Within a tier, the install counts that [`R1-92`][r92-pop] gathers mark what users run:
PPSSPP has more than 100 million Play installs, a Game Boy Advance app more than 50 million, M64Plus FZ
(Nintendo 64) and Dolphin more than 10 million each, and PCSX2 claims 100 million downloads.
[`R1-92`][r92-pop] also finds that the popular emulator is rarely the most accurate, and is the one on the most hosts
(inference, in R1-92).
The Nintendo 64 is tier 3 but has one of the largest user bases found
(inference from [`R1-92`][r92-pop]'s install counts and [`R1-16`][n64]),
which is why the owner placed it in wave 3 while keeping it in tier 3.

### What each system needs

The table lists the systems of tiers 1 and 2, and the tier 3 systems that share their parts.
The column of new processors and chips holds what a system adds to the cores before it in the recommended order,
and the column of reuse what it takes from them.

| System | Tier | New processors and chips | Reuses | Firmware class |
|---|---|---|---|---|
| Game Boy, Color | 1 | SM83, dot-timed video, sound | none | check and hand over |
| Game Boy Advance | 1 | ARM7TDMI, wait states, prefetch | Game Boy core for its games | BIOS games call |
| DS (DS mode) | 1 | ARM9, 3D engine, two screens | ARM7TDMI | BIOS games call |
| 3DS | 1 | ARM11 cores, PICA200, Teak DSP, OS | DS core for DS games | encrypted |
| NES | 2 | 6502 (2A03), PPU, mappers | none | none |
| SNES | 2 | 65C816, SPC700, coprocessors | Game Boy core (Super Game Boy) | BIOS games call (sound) |
| SG-1000, Master System, Game Gear | 2 | Z80, video chip, SN76489 | none | none; dump on export SMS |
| Genesis | 2 | 68000, video chip with FIFO, YM2612 | Z80 | check and hand over |
| Sega CD | 2 | second 68000, CD drive | Genesis core | no clean description |
| 32X | 2 | two SH-2s with caches | Genesis core | BIOS games call |
| Saturn | 2 | VDP1, VDP2, SCSP, SCU, CD block | SH-2, 68000 | no clean description |
| Dreamcast | 2 | SH-4 with MMU, PowerVR2, AICA | an ARM7 core (inference) | BIOS games call |
| PS1 | 2 | R3000, GTE, MDEC, SPU, CD controller | none | BIOS games call |
| PSP | 2 | Allegrex with VFPU, GE, Media Engine, OS | MIPS core (inference) | encrypted |
| GameCube | 2 | Gekko (PowerPC), GPU, DSP, recompiler | none | check and hand over |
| PS2 | 2 | Emotion Engine, two VUs, GS, recompilers | PS1 processor as I/O processor | large unencrypted OS |
| Nintendo 64 | 3 | VR4300, RSP, RDP | MIPS core (inference) | check and hand over |
| Wii | 3 | Broadway, Starlet, IOS | GameCube core | encrypted |

Sources, by row: [`R1-10`][gb-hard], [`R1-11`][gba-hard], [`R1-12`][nds-hard], [`R1-13`][3ds-hard],
[`R1-01`][p01] and [`R1-15`][nes-tests] for the NES and SNES, [`R1-22`][sg-hard], [`R1-23`][sd-hard],
[`R1-18`][ps1-hard], [`R1-20`][psp-hard], [`R1-17`][gc-first] and [`R1-03`][p03], [`R1-19`][ps2-hard],
[`R1-02`][p02-imp] and [`R1-16`][n64], and the firmware classes from [`R2-12`][r212-rec],
which places the SG-1000 and Mark III under no firmware and the export Master System under a required dump;
later Game Gears check the header ([`R1-22`][sg-legal]).
The processor names SM83 and R3000 come from the spikes [`R5-03`][s03] and [`R5-07`][s07].
The PSP and Nintendo 64 reuse a MIPS core only in part:
[`R1-02`][p02-cache] records that the Nintendo 64 and PS1 processors share the MIPS segments,
and how much of a core carries across MIPS generations is an inference.

What each system's family survey singles out as hardest:

- **Game Boy:** the drawing period varies with what is drawn, so interrupt timing depends on the picture;
  the family is small and well documented (inference, in [`R1-10`][gb-hard]).
- **Game Boy Advance:** wait states, and prefetch,
  which mGBA's author called "extremely poorly documented" ([`R1-11`][gba-hard]);
  its Summary names the BIOS the hardest gap for Rustalgia ([`R1-11`][gba-sum]).
- **DS:** two processors in one clock domain, caches that decide speed, and 3D exact to the pixel ([`R1-12`][nds-hard]);
  emulators pair an interpreter with a recompiler ([`R1-12`][nds-tech]), and on iOS they run interpreted
  (inference, in [`R1-12`][nds-host]).
- **3DS:** a complex scheduler, and shader edge cases whose only source of truth is the console ([`R1-13`][3ds-hard]);
  the high-level kernel and services it needs are closed in every repository ([`R1-13`][3ds-sum]).
- **NES:** precise processor and picture timing for named games,
  and 526 of 768 mapper numbers documented ([`R1-15`][nes-tests]).
- **SNES:** a sound processor stepped by cycle for some games, and coprocessors that set the performance bar on phones
  (inference, in [`R1-15`][nes-tests]).
- **Genesis and add-ons:** timing finer than a line for the video chip's FIFO and DMA
  (inference, in R1-22); the two 68000s of the Sega CD and the SH-2 caches of the 32X ([`R1-22`][sg-hard]).
- **Saturn and Dreamcast:** every respected Saturn emulator needs per-game help and full cache emulation is costly;
  Dreamcast games under Windows CE need the full MMU, and translucency must be sorted per pixel ([`R1-23`][sd-hard]).
- **PS1:** running most games is solved, running them exactly is not,
  and no clean source describes the disc controller ([`R1-18`][ps1-hard]).
- **PSP:** well measured; the hard parts are the operating system and the Media Engine ([`R1-20`][psp-hard]).
- **GameCube:** cache behaviour is a large performance problem,
  and an interpreter is unplayably slow on iOS ([`R1-17`][gc-hard]).
- **PS2:** the family needs recompilers ([`R1-19`][ps2-hard]), for the main processor, the vector units,
  and the I/O processor (inference, in [`R4-08`][r408-order]); the Graphics Synthesizer is the costliest part
  ([`R1-19`][ps2-hard]).

### Systems inside systems

Backward compatibility and add-ons tie cores together, and they fix part of the order before any rating does.

| Host system | Contains or runs | Consequence for the order | Source |
|---|---|---|---|
| Game Boy Advance | Game Boy and Color games | Game Boy core first | [`R1-10`][gb-scope] |
| SNES | Super Game Boy | Game Boy core first; one core hosts another | [`R1-10`][gb-sgb] |
| Nintendo 64 | Game Boy through the Transfer Pak | Game Boy core first | [`R1-16`][n64-imp] |
| DS | Game Boy Advance slot | Game Boy Advance core first | [`R1-12`][nds-scope] |
| 3DS | DS games, through a DS core (inference, in R1-13) | DS core first | [`R1-13`][3ds-nest] |
| Genesis | Sega CD and 32X attached | Genesis core first | [`R1-22`][sg-hard] |
| PS2 | PS1 games, on the PS1's processor | PS1 core first | [`R1-02`][p02-imp]; [`R1-19`][ps2-ps1] |
| Wii | GameCube games | GameCube core first | [`R1-17`][gc-first] |
| Arcade boards | NAOMI, Triforce, System 246, Chihiro, ST-V | Each after its console | [`R1-25`][arc-imp] |

[`R1-90`][r90-imp] records that the Super Game Boy and the Transfer Pak need one core to host another,
so the core boundary must allow it even if those systems come late.
The PS2 and the Wii reuse an earlier system's processor or core inside a new machine, which is reuse,
not one core hosting another (inference).

### Shared components

[`R1-05`][c05-pat] and [`R1-09`][c09-pat] group the systems by processor family.
[`R4-01`][r401-share] finds jgenesis's processor crates shared across its cores,
and [`R1-62`][jg] counts eleven systems in it.

```mermaid
flowchart LR
  SM83 --> GB[Game Boy and Color]
  ARM7[ARM7TDMI] --> GBA[Game Boy Advance]
  ARM7 --> DS
  ARM9 --> DS
  DS --> N3DS[3DS]
  M6502[6502] --> NES
  M6502 --> A2600[Atari 2600]
  M6502 --> C64
  W65816[65C816] --> SNES
  Z80 --> SMS[Master System and Game Gear]
  Z80 --> GEN[Genesis]
  Z80 --> SPEC[ZX Spectrum]
  M68K[68000] --> GEN
  M68K --> NEO[Neo Geo]
  GEN --> SCD[Sega CD]
  GEN --> S32X[32X]
  SH2[SH-2] --> S32X
  SH2 --> SAT[Saturn]
  MIPS --> PS1
  MIPS --> PSP
  MIPS --> N64[Nintendo 64]
  PS1 --> PS2
  PPC[PowerPC] --> GC[GameCube]
  GC --> WII[Wii]
```

- The 6502 serves the NES, the Atari 2600, 5200, and 7800, and the Lynx; the HuC6280 and the 65C816 descend from it
  (from memory, in [`R1-05`][c05-pat]).
- The Z80 serves the SG-1000, Master System, Game Gear, and ColecoVision, and is the sound processor of the Genesis,
  the Neo Geo, and the Neo Geo Pocket ([`R1-05`][c05-pat]).
- The 68000 serves the Genesis, the Sega CD, the Neo Geo, and the Amiga and Atari ST
  ([`R1-05`][c05-pat]; [`R1-09`][c09-pat]).
- The TMS9918, AY-3-8910, SN76489, Z80, 6502, and 68000 link the home computers to the console families,
  so a component written for one can serve both (inference, in [`R1-09`][c09-imp]).
- A processor's hardest system sets its timing grain: jgenesis's 68000 lacks sub-instruction timing,
  and tests still fail for it ([`R1-62`][jg]).
  [`R1-62`][jg] recommends choosing the finest step for the hardest system of each processor class.
- jgenesis's first release ran the Master System, Game Gear, and Genesis together; the Sega CD, SNES, NES, Game Boy,
  32X, Game Boy Advance, and PC Engine followed ([`R1-62`][jg-hist]).
- The moa project's author built the TRS-80 mostly to test the Z80 before the Genesis used it ([`R4-01`][r401-share]);
  no other project in the notes states a reason for its build order (inference).

### What must be designed before the first system, and which system tests it

[`R1-90`][r90-imp] lists what is designed once, before the first system: the core contract and its call unit,
the time base, the state format and its version policy, instance ownership with no process-wide state,
and the place of rewind, run-ahead, and netplay above the core.
[`R1-91`][r91-regret] finds that timing grain, state layout, ownership, and licence make up 11 of 25 recorded regrets,
each set early and by default (inference, in R1-91).

| Shared design | First system that tests it in the recommended order |
|---|---|
| Core contract, time base, state format, instances | Game Boy |
| A second processor family behind the same contract | Game Boy Advance |
| A firmware path written at a high level | Game Boy Advance |
| Two processors on one bus | DS; then the Genesis (68000 and Z80) |
| One core hosting another | SNES with the Super Game Boy |
| Two screens, and 3D | DS |
| A MIPS processor | Nintendo 64, then PS1 |
| Disc media | PS1 and Sega CD |
| An operating system written at a high level, and wholly encrypted games | 3DS (provisional), then PSP |
| A recompiler beside its interpreter | GameCube |

The pairing of each design with a system is an inference from the profiles above.

### Legal risk

[`R0-02`][r02-rec] recommends taking up unencrypted systems first
(its option 1) and deciding encrypted systems one by one here.
Where one is taken up, it prefers option 3's first variant: decrypted input only, with no decryption code, no keys,
and no links to tools.
Every filing, judgment, and notice it found targets decryption at run time with keys the user supplies.
[`R0-02`][r02-rec] plans around United States law first,
with the United Kingdom and the European Union as a second check where they are stricter;
the owner kept that baseline on 2026-12-13. [`R1-03`][p03-sum] finds that GameCube, Dreamcast,
and PS2 games reach an emulator as plain images (inference, partly from silence, in R1-03).

| Exposure | Systems | Basis |
|---|---|---|
| Low | Game Boy, Color, Game Boy Advance, NES, SNES, Sega 8-bit, Genesis, 32X | Unencrypted; firmware optional |
| Moderate | DS, PS1, Sega CD, Saturn, Dreamcast, PS2, GameCube, Nintendo 64 | Firmware, lock-out, or dispute |
| High | 3DS, PSP, Wii, and every later console | Encrypted games or firmware |

The export Master System is the exception in the first row: its BIOS is a required dump ([`R2-12`][r212-rec]).
The grades are the note's own, from the findings below (inference).

- **DS:** the lock-out weighs more than on the Game Boy Advance
  (inference, in [`R1-12`][nds-sum]);
  courts in seven jurisdictions ruled against sellers of copiers, none against an emulator;
  card data is encrypted only on the bus and in the secure area (a lead, in [`R1-12`][nds-legal]).
- **PS1:** games are not encrypted; the live risks are the BIOS
  and the subchannel data some PAL discs check ([`R1-18`][ps1-legal]).
- **Sega CD and Saturn:** the main Sega CD emulators require the user's BIOS ([`R1-22`][sg-legal]);
  the respected Saturn emulators need it too, though the Yabause line and erings carry high-level BIOSes,
  which are closed ([`R1-23`][sd-legal]).
- **Dreamcast:** executables are scrambled, a high-level BIOS that boots a disc image descrambles it itself
  (inference, in R1-23),
  and Redream patches the region check at run time, which [`R1-23`][sd-rec] recommends against;
  [`R1-23`][sd-rec] makes the user's BIOS the default until the descrambling question is weighed,
  and [`R2-12`][r212-rec] classes the Dreamcast under its own high-level BIOS without weighing it (observed).
- **PS2:** the user's BIOS is required
  until Rustalgia has its own kernel; keyed features are left out ([`R1-19`][ps2-legal]).
- **GameCube:** whether its discs are encrypted is disputed between Dolphin and Nintendo's letter;
  [`R1-17`][gc-rec] recommends plain images, and notes that the GameCube needs no keys.
- **Nintendo 64:** cartridges are unencrypted
  (inference, in R1-16),
  but per-CIC values are treated as key material, and CIC-NUS-6105 games wait on measurement
  ([`R1-16`][n64-legal]; [`R2-12`][r212-rec]).
- **3DS:** every title is encrypted, Citra ended with the yuzu settlement, Nintendo's EU terms bar emulating,
  and Azahar ships built-in keys ([`R1-13`][3ds-legal]).
- **PSP:** encryption is the family's core exposure, and PPSSPP decrypts in its own code, by an embedded key
  (inference, in [`R1-20`][psp-legal]).
- **Switch and Switch 2:** every anti-circumvention complaint, judgment,
  and notice against a console emulator that R0-02 found concerns the Switch ([`R1-14`][nx-sum]).
- **Static recompilation** needs per-game data most easily taken from a disassembly or decompilation,
  which ADR 0006 closes, so it stays out of every core and is a recorded risk (inference, in [`R4-08`][r408-legal]).

### Test oracles

[`R4-10`][r410-content] finds that only the Game Boy, NES,
and SNES have both a hardware-referenced ROM suite and a full processor vector set that may be kept in the repository,
and that the Game Boy Advance's vectors are experimental (inference, in R4-10).
It also says the PSP has no open suite, but [`R1-20`][psp-tests] records vfpu-docs and PPSSPP's hardware pages as open.

| Oracle | Systems | Evidence |
|---|---|---|
| Strong | Game Boy, NES | Mooneye, gbmicrotest, acid tests; AccuracyCoin, 147 tests on hardware |
| Good | Color, SNES, Game Boy Advance, Nintendo 64, PSP | Hardware suites or measurements, thinner or partial |
| Partial | DS, Sega 8-bit, Genesis, PS1, PS2 | One suite or a test per area; few published results |
| Weak | 3DS, Sega CD, 32X, Saturn, Dreamcast, GameCube | No published hardware-referenced results |

Sources: [`R1-10`][gb-tests], [`R1-15`][nes-tests], [`R1-11`][gba-tests], [`R1-16`][n64-tests], [`R1-20`][psp-tests],
[`R1-12`][nds-tests], [`R1-22`][sg-tests], [`R1-18`][ps1-tests], [`R1-19`][ps2-tests], [`R1-13`][3ds-tests],
[`R1-23`][sd-hard], [`R1-17`][gc-rec].
The grade for each row is the note's own judgement from those findings (inference).

- **PS1:** ps1-tests is open but publishes no results ([`R1-18`][ps1-tests]);
  with the console measurements of [`R5-12`][ph5] deferred, disc seek, DMA, decoder, and cache timing stay unmeasured
  (inference, from [`R1-18`][ps1-hard] and the roadmap).
- **PS2:** ps2autotests names the console as its oracle,
  and tests of the Graphics Synthesizer are unknown to paraLLEl-GS's author ([`R1-19`][ps2-tests]).
- **PSP:** the GE frame-dump comparison is the family's one published hardware comparison,
  pspautotests is closed though its results may be used,
  and vfpu-docs is open, with a test per statement ([`R1-20`][psp-tests]);
  a measurement on a console needs custom firmware, which the PSP's licence bars (inference, in [`R1-20`][psp-oracle]).
- **3DS:** no published result of any 3DS emulator on any suite was found ([`R1-13`][3ds-tests]).
- **GameCube:** no suite under a usable licence gives expected values from hardware ([`R1-17`][gc-rec]).
- **Game Boy, in this project:** the spikes matched all 500,000 SingleStepTests sm83 states ([`R5-03`][s03]),
  measured three bus designs ([`R5-04`][s04]), and ran 103 Mooneye ROMs headless as a local gate from a clean container,
  with no boot ROM and no hosted runner tried ([`R5-05`][s05]).
  It is the only system with a built and tested harness (inference from the three reports).
- **Consoles:** the project has no console, and none will be bought for it
  (the owner, 2026-12-12, in the roadmap's [`R5-12`][ph5] entry).

### Host reach

[`R3-01`][r301-budget] divides an iPhone performance core's clock by each guest's summed main clock,
and finds that every system up to the Dreamcast has at least the PSP's budget, while the GameCube, Wii,
and PS2 fall below it (inference, in R3-01).
Its recommendation keeps store builds to interpreters, for the systems up to the Dreamcast, PSP,
and 3DS ([`R3-01`][r301-rec]).

| Reach | Systems | Source |
|---|---|---|
| Every iPhone build, no measurement needed | 8-bit and 16-bit systems, Game Boy Advance, DS | [`R4-08`][r408-order] |
| Every iPhone build; speed claimed by projects | PSP, 3DS | [`R4-08`][r408-order] |
| iPhone builds if [`R5-07`][s07]'s runs confirm | PS1, Nintendo 64, Saturn, Dreamcast | [`R3-01`][r301-budget] |
| Sideloading, Android, desktop only | GameCube, Wii, PS2 | [`R3-01`][r301-budget]; [`R3-03`][r303-imp] |
| No interpreter reaches speed | Xbox, Xbox 360, PS3, Wii U, Switch | [`R3-01`][r301-budget] |

- On Android, every core ships inside the app, and no route excludes a system on grounds of JIT
  (inference from [`R3-06`][r306-rec]).
- A system whose name must appear in store metadata carries the guideline 4.1 risk
  that PPSSPP met ([`R3-03`][r303-imp]).
- tvOS has no JIT, and [`R3-12`][r312-imp] recommends a web build of the interpreter-class systems only;
  it asks this note to record each system's memory against 1 GB televisions and the 4 GiB wasm32 cap,
  and its screen count.
  The DS and 3DS have two screens ([`R3-12`][r312-dual]).
- Guest memory, from [`R1-03`][p03]'s sections on each console:
  the Dreamcast has 16 MiB of system RAM and 8 MiB of video RAM, the GameCube 24 MiB with 16 MiB of audio RAM,
  the Wii 24 MiB and 64 MiB of GDDR3 with no audio RAM,
  and the PS2 has 32 MiB of main memory with smaller pools beside it.
  Every one is far below 1 GB, and below [`R3-12`][r312-imp]'s 280 MB target for a 1 GB television,
  so the guest's memory alone excludes none of them
  (calculated from the figures),
  although [`R3-12`][r312-imp] infers that such devices exclude the larger systems;
  the whole emulator's footprint is not measured in any note.
- [`R5-07`][s07] measured a cached interpreter and a JIT for a PS1-class processor on a laptop;
  the phone runs that would place [`R3-01`][r301-budget]'s line were deferred on 2026-12-13.

### Systems the notes hand to this note

- **Encrypted systems:** [`R0-02`][r02-rec] and [`R2-12`][r212-rec] send DSi mode, the 3DS, PSP, Vita, Wii, Wii U,
  and the Xbox family here, one by one; [`R1-14`][nx-rec] adds the Switch and Switch 2,
  [`R1-21`][ps3-rec] the PS4 and PS5, and [`R1-25`][arc-rec] the encrypted arcade boards.
- **DS mode:** [`R1-12`][nds-rec] treats a dump whose secure area is decrypted as decrypted input,
  option 3's first variant, and asks this note to confirm DS mode on that basis.
- **DSi mode:** every DSi emulator needs the user's BIOS, firmware, and NAND, whose keys are console-unique
  (from memory, in R1-12),
  which is the pattern pleaded against yuzu
  (inference, in R1-12);
  a route for already-decrypted content exists on paper,
  but no emulator accepts such content and the DSi Shop closed on 2017-03-31 ([`R1-12`][nds-dsi]).
- **A bus-accurate DS mode:** [`R1-34`][mel-imp] asks whether such a mode may depend on the user's BIOS
  and firmware dumps, as DualSOUP does.
- **Vita:** encrypted, undocumented by any test suite,
  and dependent on firmware in its one emulator of weight ([`R1-20`][psp-imp]).
- **Wii U:** [`R1-17`][gc-rec] orders the family GameCube, then Wii, then Wii U; content is encrypted,
  no Wii U hardware test suite was found, and its high-level references are closed
  ([`R1-17`][gc-tests]; [`R1-17`][gc-imp]).
- **Xbox family:** [`R1-24`][xb-rec] recommends the original Xbox first, with a high-level kernel from open prose,
  then the 360 from XEX files the user has decrypted, and the Xbox One and Series not taken up,
  because no route into them exists without the console's system files and a circumvention by the user.
  Original Xbox games are signed, not shown to be encrypted ([`R1-24`][xb-sum]).
- **PlayStation 3 to 5:** [`R1-21`][ps3-rec] recommends the PS3 first, because only the PS3 has a test suite,
  maker documents, and a published firmware file, and the PS4 and PS5 only after decrypted input is weighed.
- **Signature systems:** the 3DO, Jaguar, and Pippin need only that a signature check is skipped, or a patched firmware,
  which is closed (inference, in [`R1-26`][oc-legal]); the N-Gage and GP32 media fit options 2
  and 3 ([`R1-26`][oc-legal]).
- **Modified consoles:** [`R1-14`][nx-rec] leaves to the owner whether a modified console is acceptable as an oracle.
- **Systems weighed apart:** the PocketStation,
  which needs its own BIOS from the user and whose one close model is walled ([`R1-18`][ps1-imp]);
  the PSX video recorder, which only Iris models ([`R1-19`][ps2-imp]); the Neo Geo MVS with the AES,
  and the console-based arcade boards with their consoles ([`R1-25`][arc-imp]).
- **Catalogue rows:** [`R1-05`][c05-rec], [`R1-06`][c06-rec], [`R1-07`][c07-rec],
  and [`R1-26`][oc-rec] keep the systems without a survey at catalogue depth,
  to be studied in full only if this note selects one; [`R1-26`][oc-imp] names the Atari 2600, PC Engine,
  and Virtual Boy as early targets beside the NES and Genesis,
  and [`R1-27`][hc-rec] puts the Commodore 64 and 48K Spectrum first among home computers, the Amstrad CPC, BBC Micro,
  and Atari 8-bit next, and the Amiga after this note weighs it.
- **Keys and online services** (area 22 of [`R1-90`][r90-imp]):
  every encrypted-family survey recommends decrypted input with no keys,
  and [`R1-04`][p04-online] recommends leaving online features out at first.

## Options and trade-offs

The options differ in what leads the order: the tiers, the shared components, or both under a set of gates.
In each, a system comes after the cores it contains, since that reuse is physical, not a weighting.

### 1. Value first

- **What:** take tier 1 in order (Game Boy, Game Boy Advance, DS, 3DS), then tier 2 by user base, then tier 3.
- **Costs:** the 3DS comes fourth, so the project's first operating system written at a high level,
  its first wholly encrypted games, and its highest legal exposure arrive on a system with no published oracle,
  before any simpler system has tested those designs (inference).
- **Gains:** the required systems are done soonest, and the order is easy to explain.
- **Used by:** no studied project as a stated rule
  (searched: the summaries of the emulator studies R1-30 to R1-67);
  SkyEmu grew within one maker's handhelds, from the Game Boy to the DS ([`R1-33`][sky]).

### 2. A ladder of shared components

- **What:** order by processor family and difficulty alone: every 8-bit system first, then 16-bit, then 32-bit,
  with tiers ignored.
- **Costs:** the Game Boy Advance and DS, both required, wait behind many 8-bit and 16-bit systems of tier 2 and 3.
- **Gains:** each processor is built once and reused at once, and difficulty rises in small steps.
- **Used by:** moa, whose author tested its Z80 on the TRS-80 before the Genesis ([`R4-01`][r401-share]).

### 3. Gated waves

- **What:** apply two gates, then order by tier and reuse.
  The legal gate puts encrypted systems after the unencrypted systems that fit an interpreter
  (inference from [`R0-02`][r02-rec] and [`R3-01`][r301-budget]);
  for the gate, a DS dump with its secure area decrypted counts as unencrypted,
  as [`R1-12`][nds-legal]'s option 1 reading allows.
  The host gate puts systems that need a recompiler last
  (inference from [`R3-01`][r301-rec], which leaves them out of store builds, and [`R4-08`][r408-order]).
  Within the gates, a system comes after the cores it contains and is placed by tier,
  then by difficulty and oracle strength,
  and a tier 1 system goes in the earliest wave that the gates and its contained cores allow.
- **Costs:** the 3DS, which is required, waits until after every unencrypted system that fits an interpreter;
  the order has more rules to explain.
- **Gains:** each wave reuses the last one's cores, and every shared design is tested on a simpler system first;
  legal risk rises with the waves, except that the host gate puts the GameCube and PS2
  after the encrypted systems (inference).
- **Used by:** no studied project as a stated rule (inference);
  jgenesis grew by reuse within one maker's line before adding others ([`R1-62`][jg-hist]),
  and the gates are [`R0-02`][r02-rec]'s and [`R3-01`][r301-budget]'s.

### How the order changes with the weighting

The order was rebuilt with each criterion leading in turn,
keeping only the rule that a system follows the cores it contains (inference from the tables above).

| Criterion leading | Order of the first systems | What moves |
|---|---|---|
| Value | Game Boy, Game Boy Advance, DS, 3DS, then PSP | 3DS before tier 2; PSP and PS2 early in tier 2 |
| Difficulty | Game Boy, NES, Sega 8-bit, Game Boy Advance | Game Boy Advance after the 8-bit systems |
| Legal risk | Game Boy, Game Boy Advance, NES, SNES, Sega 8-bit | DS after the low-risk systems; 3DS, PSP last or out |
| Test oracles | Game Boy, NES, Color, SNES, Game Boy Advance | PSP and Nintendo 64 earlier; PS1, PS2, DS later |
| Shared components | Game Boy, NES, Sega 8-bit, SNES, Genesis | Game Boy Advance and DS after 8-bit and 16-bit |
| Host reach | Interpreter-class systems, then GameCube, PS2 | GameCube and PS2 last |

- **Firm under every weighting:** the Game Boy first, which leads or ties in every row and alone has a built harness;
  the Game Boy Advance before the DS before the 3DS; the PS1 before the PS2; the Genesis before its add-ons;
  the GameCube before the Wii.
- **Sensitive:** where the 3DS sits, which moves from fourth to last or out of the plan; where the PSP sits,
  last or out under legal weighting; where the GameCube and PS2 sit, last only under the host gate; and whether the NES,
  Sega 8-bit systems, SNES, and Genesis come before the Game Boy Advance and DS.

### What would change the order

- **[`R5-07`][s07]'s phone runs** (deferred): if a PS1, Nintendo 64, Saturn,
  or Dreamcast interpreter falls short on phones, that system leaves iPhone store builds and, under the host gate,
  joins wave 7 (inference).
- **A notice against decrypted-input emulation:** [`R0-02`][r02-rec] found none so far;
  one would move the PSP and 3DS out of the plan (inference).
- **A console for measurement:** the owner decided on 2026-12-12 that none will be bought ([`R5-12`][ph5]);
  a change would strengthen the oracles of the systems graded Weak, not move them (inference).

### Recommendation

Use gated waves (option 3) as a tentative target order,
because it is the only option in which every shared design meets a simpler system first.
The owner reviewed the first draft on 2026-12-13 and decided the following.

- **The order is a target, not a commitment.**
  It is confirmed or changed once requirements and an architecture show what adding a system involves;
  the note is approved as the record of the evidence.
  The owner confirmed it unchanged on 2026-12-16, once [ADR 0008][adr8] and [ADR 0009][adr9] existed.
- **Unencrypted systems first.**
  Each encrypted system is decided on its own, later;
  the table of encrypted systems below is evidence for those decisions, not a recommendation to approve now.
- **The 3DS stands alone in wave 4,** after the DS, as a deliberate challenge,
  and stays provisional until its encryption is decided.
  This departs from the legal gate, which would put it after every unencrypted system.
- **The Nintendo 64 joins wave 3** as the first MIPS system, while staying tier 3 in priority.
- **The Dreamcast's target is Rustalgia's own replacement BIOS,** so that users need no file.
  The early designs make room for it, the work waits until the easier systems run,
  and the descrambling question stays a recorded legal risk.
- **No hardware oracle and no modified console.**

The target order that results:

| Wave | Systems, in order | What the wave adds |
|---|---|---|
| 1, pilot | Game Boy, then Game Boy Color | Core contract, time base, state format, test gate |
| 2 | Game Boy Advance; NES; SG-1000, Master System, Game Gear | A second processor family; high-level BIOS services |
| 3 | DS (DS mode); SNES with the Super Game Boy; Genesis; Nintendo 64 | Two processors on a bus; 3D; nesting; MIPS |
| 4 | 3DS, alone and provisional | A high-level operating system; encrypted games |
| 5 | PS1; Sega CD; 32X | Disc media; SH-2 |
| 6 | Saturn; Dreamcast; PSP | User BIOS; own replacement BIOS; a second high-level OS |
| 7 | GameCube; PS2 | Recompilers, outside iPhone store builds |

- **Why the Game Boy is the pilot:** it is tier 1, the spikes already built its processor, bus, and runner,
  it shares the strongest oracles with the NES, it needs no firmware, its legal exposure is low,
  and it reaches every host.
- **Why the Saturn and Dreamcast come in wave 6:** the Saturn reuses the 32X's SH-2 and needs the user's BIOS,
  and both have weak oracles; they lead the wave because they are unencrypted (inference).
- **Dreamcast firmware:** the owner chose Rustalgia's own replacement BIOS as the target,
  as [`R2-12`][r212-rec]'s class has it, over [`R1-23`][sd-rec]'s default of the user's BIOS; the ADR on firmware
  ([`R6-03`][ph6]) records the descrambling question as a risk.
- **Why the 3DS stands alone:** it is the hardest and riskiest tier 1 system, with closed high-level references,
  no published oracle, and the highest legal exposure,
  so it is the first system to test a high-level operating system and wholly encrypted games;
  the evidence favoured the PSP first, as the better documented system (inference),
  and the owner chose the 3DS as the challenge that follows the systems it builds on.
- **Oracles:** systems graded Weak rely on published results and agreement between emulators (inference).
- **Firmware for a bus-accurate DS mode:** the user's BIOS and firmware dumps may serve it when supplied,
  never as a requirement of the default mode, as [`R2-12`][r212-rec]'s optional-dump class allows (inference).
- **Online services:** leave the makers' online services out at first, as [`R1-04`][p04-online] recommends.
- **Tier 3:** take up a tier 3 system only when the cores it reuses exist (placements are inference).
  The Nintendo 64 is placed in wave 3 above; the Atari 2600, PC Engine, and Commodore 64 after the NES;
  the Virtual Boy at any point after wave 1, as one of [`R1-26`][oc-first]'s first group;
  ColecoVision and the 48K Spectrum after the Sega 8-bit systems; the Neo Geo after the Genesis;
  the PocketStation after the PS1; the Wii after the GameCube; the Amstrad CPC, BBC Micro,
  and Atari 8-bit after the 6502 and Z80 cores exist, and the Amiga last among home computers with the Atari ST,
  as [`R1-27`][hc-first] orders them.
  Arcade work starts with the unencrypted games of the Neo Geo MVS and other 2D boards,
  reaches console-based boards through their console cores, and leaves PC-based boards out,
  as [`R1-25`][arc-rec] recommends.
  Leave the PSX video recorder out: only one emulator, Iris, models it ([`R1-19`][ps2-ps1]),
  and it adds a device to the PS2 core rather than games (inference).
  No catalogue row needs a full study now; each gets one when its wave is set.

For the systems with encrypted or signed content, the evidence points as follows; the owner decides each one later,
before it is built.
Each route restates its family survey, and for a system not taken up now the last column gives the reason;
the middle column is this note's reading of the evidence (inference),
with the reason given where it departs from a survey's order.

| System | Where the evidence points | Route, or reason for not now |
|---|---|---|
| DS (DS mode) | Take up, wave 3 | Decrypted secure area (option 3); own boot path; dumps optional |
| 3DS | Take up, wave 4 | Decrypted input only; own high-level kernel; no keys |
| PSP | Take up, wave 6 | Decrypted input only; own high-level OS; no keys |
| DSi mode | Do not take up now | Every existing route uses the user's console keys |
| Wii | Tier 3, after the GameCube | Decrypted input only; own high-level IOS |
| Original Xbox | Tier 3, not planned | Signed plain images; own high-level kernel |
| Xbox 360, PS3 | Tier 3, not planned | Decrypted input; recompiler; no store build |
| Wii U, Vita | Do not take up now | No hardware suite; closed high-level references |
| Switch, Switch 2 | Do not take up now | Every anti-circumvention action found targets it |
| PS4, PS5 | Do not take up now | No console-oracle suite found; circumvention first |
| Xbox One, Series | Do not take up now | No route without the console's system files |
| 3DO, Jaguar, Pippin | Tier 3, last | Skip the signature check; no patched firmware |
| N-Gage, GP32 | Tier 3, last | Decrypted input only |
| Encrypted arcade boards | Tier 3, after their unencrypted boards | Decrypted input only; no keys or key tables |

- **Departures from the surveys:** [`R1-17`][gc-rec] would follow the Wii with the Wii U,
  and this note does not take it up now, because it adds three processor cores, a GPU with no matching maker document,
  and an operating system whose high-level implementations are all closed
  ([`R1-17`][gc-first]; [`R1-17`][gc-imp]);
  the original Xbox and the 360 stay in tier 3 because no owner tier names them.
- **DSi mode:** a route for already-decrypted DSi content has no emulator precedent and no source of content
  since the DSi Shop closed ([`R1-12`][nds-dsi]).
- **PS4 and PS5:** decrypted input was weighed: no commercial game runs without the user first circumventing
  (inference, in [`R1-21`][ps3-sum]), and no suite with a console oracle was found ([`R1-21`][ps3-tests]).
- The routes follow [`R0-02`][r02-rec]'s option 3 first variant and [`R2-12`][r212-rec]'s high-level kernel
  ([`R1-12`][nds-rec], [`R1-13`][3ds-rec], [`R1-20`][psp-rec], [`R1-17`][gc-rec], [`R1-24`][xb-rec], [`R1-21`][ps3-rec],
  [`R1-14`][nx-rec], [`R1-26`][oc-legal]).

## Implications for Rustalgia

- **The shared designs** of [`R1-90`][r90-imp] are fixed before the Game Boy core grows,
  and each is checked against the system in the table above that first tests it.
  This feeds the ADRs on the core boundary, the time base, and the state format ([`R6-03`][ph6]).
- **The core boundary** has to let one core host another from the start,
  because the Super Game Boy and the Transfer Pak need it ([`R1-90`][r90-imp]).
  This feeds the ADR on the core boundary ([`R6-03`][ph6]).
- **The encrypted-system decisions** above, once the owner rules,
  become an ADR on protected content ([`R6-03`][ph6]) and requirements on what the project accepts
  and ships ([`R6-04`][ph6]).
- **Each wave's systems** need a quality target,
  including the emulator's whole memory against the television and web limits of [`R3-12`][r312-imp] ([`R6-02`][ph6]).
- **Each core declares** whether it needs a recompiler, so
  that store builds leave out the wave 7 systems ([`R3-01`][r301-rec]).
- **The target order** is confirmed or changed after the requirements ([`R6-04`][ph6])
  and the first architecture decisions, as the owner directed; until then it guides, and binds nothing.
- **The tiers** set by the owner on 2026-12-13 extend the roadmap's [scope][scope];
  a roadmap for building the systems would take the waves as its milestones.

## Open questions

- Where does [`R3-01`][r301-budget]'s interpreter line fall for the PS1, Nintendo 64, Saturn,
  and Dreamcast on an iPhone?
  Only [`R5-07`][s07]'s deferred phone runs answer it; [`R6-05`][ph6] carries it.
- How much memory does each core need in all, against the 280 MB target of a 1 GB television and the 4 GiB wasm32 cap?
  The guest's memory is known; the whole footprint needs a build of each core,
  measured against [`R6-02`][ph6]'s targets.

## Sources

Every source is a note of this repository, read on 2026-12-13 at commit `234baa1` of `main`.

- Roadmap: [Research roadmap][roadmap], "Scope" and phases 5 and 6.
- Policy: [Legal baseline][r02] (`R0-02`).
- Primers and catalogues: [8-bit and 16-bit primer][p01] (`R1-01`), [32-bit and 64-bit primer][p02] (`R1-02`),
  [Sixth generation primer][p03] (`R1-03`), [Modern primer][p04] (`R1-04`), [8-bit and 16-bit catalogue][c05] (`R1-05`),
  [32-bit and 64-bit catalogue][c06] (`R1-06`), [Sixth generation catalogue][c07] (`R1-07`), [Modern catalogue][c08]
  (`R1-08`), [Home computers catalogue][c09] (`R1-09`).
- Family surveys: [Game Boy and Game Boy Color][gb] (`R1-10`), [Game Boy Advance][gba] (`R1-11`),
  [Nintendo DS and DSi][nds] (`R1-12`), [Nintendo 3DS][3ds] (`R1-13`), [Nintendo Switch and Switch 2][nx] (`R1-14`),
  [NES and SNES][nes] (`R1-15`), [Nintendo 64][n64] (`R1-16`), [GameCube, Wii, and Wii U][gc] (`R1-17`),
  [PlayStation 1][ps1] (`R1-18`), [PlayStation 2][ps2] (`R1-19`), [PSP and PlayStation Vita][psp] (`R1-20`),
  [PlayStation 3, 4, and 5][ps3] (`R1-21`), [Sega 8-bit and 16-bit][sg] (`R1-22`), [Sega Saturn and Dreamcast][sd]
  (`R1-23`), [Xbox, Xbox 360, and later][xb] (`R1-24`), [Arcade hardware][arc] (`R1-25`),
  [Other consoles and handhelds][oc] (`R1-26`), [Home computers][hc] (`R1-27`).
- Emulator studies: [SkyEmu][sky] (`R1-33`), [melonDS][mel] (`R1-34`), [jgenesis][jg] (`R1-62`).
- Synthesis: [Functional-area map][r90] (`R1-90`), [Development patterns][r91] (`R1-91`), [Feature baseline][r92]
  (`R1-92`).
- Techniques, hosts, and stack: [Firmware][r212] (`R2-12`), [iOS execution][r301] (`R3-01`), [iOS distribution][r303]
  (`R3-03`), [Android distribution][r306] (`R3-06`), [Other hosts][r312] (`R3-12`), [Rust core architecture][r401]
  (`R4-01`), [Recompilation in Rust][r408] (`R4-08`), [Testing][r410] (`R4-10`).
- Spikes: [SM83 instruction vectors][s03] (`R5-03`), [Bus designs][s04] (`R5-04`), [Headless test ROM runner][s05]
  (`R5-05`), [Toy recompiler][s07] (`R5-07`).

[p02-cache]: ../systems/overview/R1-02-primer-32-and-64-bit.md#caches-and-segments
[p03-sum]: ../systems/overview/R1-03-primer-sixth-generation.md#summary
[c08-imp]: ../systems/overview/R1-08-catalogue-modern.md#implications-for-rustalgia
[gba-sum]: ../systems/nintendo/R1-11-game-boy-advance-family.md#summary
[nds-sum]: ../systems/nintendo/R1-12-nintendo-ds-family.md#summary
[nds-scope]: ../systems/nintendo/R1-12-nintendo-ds-family.md#scope
[nds-tech]: ../systems/nintendo/R1-12-nintendo-ds-family.md#techniques-across-the-family
[nds-host]: ../systems/nintendo/R1-12-nintendo-ds-family.md#host-platforms
[nds-rec]: ../systems/nintendo/R1-12-nintendo-ds-family.md#recommendation
[3ds-sum]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#summary
[ps1-imp]: ../systems/sony/R1-18-playstation-1-family.md#implications-for-rustalgia
[ps2-imp]: ../systems/sony/R1-19-playstation-2-family.md#implications-for-rustalgia
[psp-oracle]: ../systems/sony/R1-20-psp-and-vita-family.md#which-oracles-a-psp-core-is-tested-against
[ps3-sum]: ../systems/sony/R1-21-playstation-3-4-5-family.md#summary
[ps3-tests]: ../systems/sony/R1-21-playstation-3-4-5-family.md#tests-and-published-results
[xb-sum]: ../systems/microsoft/R1-24-xbox-family.md#summary
[oc-legal]: ../systems/other/R1-26-other-consoles-family.md#legal-exposure
[oc-first]: ../systems/other/R1-26-other-consoles-family.md#which-systems-come-first
[hc-first]: ../systems/other/R1-27-home-computers-family.md#which-families-come-first
[mel]: ../../emulators/nintendo/R1-34-melonds.md
[mel-imp]: ../../emulators/nintendo/R1-34-melonds.md#implications-for-rustalgia
[r301-rec]: ../hosts/R3-01-ios-execution.md#recommendation
[roadmap]: ../../../roadmap/research.md
[scope]: ../../../roadmap/research.md#scope
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../../roadmap/research.md#phase-6-synthesis
[r02]: ../policy/R0-02-legal-baseline.md
[r02-rec]: ../policy/R0-02-legal-baseline.md#recommendation
[p01]: ../systems/overview/R1-01-primer-8-and-16-bit.md
[p02]: ../systems/overview/R1-02-primer-32-and-64-bit.md
[p02-imp]: ../systems/overview/R1-02-primer-32-and-64-bit.md#implications-for-rustalgia
[p03]: ../systems/overview/R1-03-primer-sixth-generation.md
[p04]: ../systems/overview/R1-04-primer-modern.md
[c05]: ../systems/overview/R1-05-catalogue-8-and-16-bit.md
[c05-pat]: ../systems/overview/R1-05-catalogue-8-and-16-bit.md#patterns-across-the-catalogue
[c05-rec]: ../systems/overview/R1-05-catalogue-8-and-16-bit.md#recommendation
[c06]: ../systems/overview/R1-06-catalogue-32-and-64-bit.md
[c06-rec]: ../systems/overview/R1-06-catalogue-32-and-64-bit.md#recommendation
[c07]: ../systems/overview/R1-07-catalogue-sixth-generation.md
[c07-rec]: ../systems/overview/R1-07-catalogue-sixth-generation.md#recommendation
[c08]: ../systems/overview/R1-08-catalogue-modern.md
[c08-rec]: ../systems/overview/R1-08-catalogue-modern.md#recommendation
[c09]: ../systems/overview/R1-09-catalogue-home-computers.md
[c09-pat]: ../systems/overview/R1-09-catalogue-home-computers.md#patterns-across-the-catalogue
[c09-imp]: ../systems/overview/R1-09-catalogue-home-computers.md#implications-for-rustalgia
[gb]: ../systems/nintendo/R1-10-game-boy-family.md
[gb-scope]: ../systems/nintendo/R1-10-game-boy-family.md#scope
[gb-sgb]: ../systems/nintendo/R1-10-game-boy-family.md#super-game-boy
[gb-hard]: ../systems/nintendo/R1-10-game-boy-family.md#how-hard-the-family-is-to-emulate
[gb-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[gba]: ../systems/nintendo/R1-11-game-boy-advance-family.md
[gba-hard]: ../systems/nintendo/R1-11-game-boy-advance-family.md#what-makes-the-family-hard
[gba-tests]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[nds]: ../systems/nintendo/R1-12-nintendo-ds-family.md
[nds-hard]: ../systems/nintendo/R1-12-nintendo-ds-family.md#how-hard-the-family-is-to-emulate
[nds-legal]: ../systems/nintendo/R1-12-nintendo-ds-family.md#legal-exposure
[nds-tests]: ../systems/nintendo/R1-12-nintendo-ds-family.md#tests-and-published-results
[nds-dsi]: ../systems/nintendo/R1-12-nintendo-ds-family.md#whether-to-emulate-the-dsi
[3ds]: ../systems/nintendo/R1-13-nintendo-3ds-family.md
[3ds-hard]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#what-makes-the-family-hard
[3ds-legal]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#legal-exposure
[3ds-tests]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#tests-oracles-and-published-results
[3ds-nest]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#ds-and-game-boy-advance-modes-in-3ds-emulators
[3ds-rec]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[nx]: ../systems/nintendo/R1-14-nintendo-switch-family.md
[nx-rec]: ../systems/nintendo/R1-14-nintendo-switch-family.md#recommendation
[nes]: ../systems/nintendo/R1-15-nes-and-snes-family.md
[nes-tests]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[n64]: ../systems/nintendo/R1-16-nintendo-64-family.md
[n64-legal]: ../systems/nintendo/R1-16-nintendo-64-family.md#legal-exposure
[n64-tests]: ../systems/nintendo/R1-16-nintendo-64-family.md#tests-and-published-results
[n64-imp]: ../systems/nintendo/R1-16-nintendo-64-family.md#implications-for-rustalgia
[gc]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md
[gc-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[gc-first]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#which-systems-first
[gc-tests]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#tests-oracles-and-published-results
[gc-rec]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#recommendation
[gc-imp]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#implications-for-rustalgia
[ps1]: ../systems/sony/R1-18-playstation-1-family.md
[ps1-hard]: ../systems/sony/R1-18-playstation-1-family.md#how-hard-the-family-is-to-emulate
[ps1-legal]: ../systems/sony/R1-18-playstation-1-family.md#legal-exposure
[ps1-tests]: ../systems/sony/R1-18-playstation-1-family.md#tests-and-published-results
[ps2]: ../systems/sony/R1-19-playstation-2-family.md
[ps2-hard]: ../systems/sony/R1-19-playstation-2-family.md#how-hard-the-family-is-to-emulate
[ps2-legal]: ../systems/sony/R1-19-playstation-2-family.md#legal-exposure
[ps2-tests]: ../systems/sony/R1-19-playstation-2-family.md#tests-and-published-results
[ps2-ps1]: ../systems/sony/R1-19-playstation-2-family.md#playstation-1-mode-and-the-psx
[psp]: ../systems/sony/R1-20-psp-and-vita-family.md
[psp-hard]: ../systems/sony/R1-20-psp-and-vita-family.md#how-hard-the-family-is-to-emulate
[psp-legal]: ../systems/sony/R1-20-psp-and-vita-family.md#legal-exposure
[psp-tests]: ../systems/sony/R1-20-psp-and-vita-family.md#tests-and-published-results
[psp-rec]: ../systems/sony/R1-20-psp-and-vita-family.md#recommendation
[psp-imp]: ../systems/sony/R1-20-psp-and-vita-family.md#implications-for-rustalgia
[ps3]: ../systems/sony/R1-21-playstation-3-4-5-family.md
[ps3-rec]: ../systems/sony/R1-21-playstation-3-4-5-family.md#recommendation
[sg]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md
[sg-hard]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[sg-legal]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#legal-exposure
[sg-tests]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#tests-and-published-results
[sd]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md
[sd-hard]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#how-hard-the-family-is-to-emulate
[sd-legal]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#legal-exposure
[sd-rec]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[xb]: ../systems/microsoft/R1-24-xbox-family.md
[xb-rec]: ../systems/microsoft/R1-24-xbox-family.md#recommendation
[arc]: ../systems/other/R1-25-arcade-family.md
[arc-rec]: ../systems/other/R1-25-arcade-family.md#recommendation
[arc-imp]: ../systems/other/R1-25-arcade-family.md#implications-for-rustalgia
[oc]: ../systems/other/R1-26-other-consoles-family.md
[oc-rec]: ../systems/other/R1-26-other-consoles-family.md#recommendation
[oc-imp]: ../systems/other/R1-26-other-consoles-family.md#implications-for-rustalgia
[hc]: ../systems/other/R1-27-home-computers-family.md
[hc-rec]: ../systems/other/R1-27-home-computers-family.md#recommendation
[sky]: ../../emulators/nintendo/R1-33-skyemu.md
[jg]: ../../emulators/multi-system/R1-62-jgenesis.md
[jg-hist]: ../../emulators/multi-system/R1-62-jgenesis.md#project-and-history
[r90]: R1-90-functional-area-map.md
[r90-imp]: R1-90-functional-area-map.md#implications-for-rustalgia
[r91]: R1-91-development-patterns.md
[r91-regret]: R1-91-development-patterns.md#regrets-and-their-lessons
[r92]: R1-92-feature-baseline.md
[r92-pop]: R1-92-feature-baseline.md#the-popular-emulators-of-each-family
[r212]: ../techniques/R2-12-firmware.md
[r212-rec]: ../techniques/R2-12-firmware.md#recommendation
[r301]: ../hosts/R3-01-ios-execution.md
[r301-budget]: ../hosts/R3-01-ios-execution.md#which-systems-fit-an-interpreters-budget
[r303]: ../hosts/R3-03-ios-distribution.md
[r303-imp]: ../hosts/R3-03-ios-distribution.md#implications-for-rustalgia
[r306]: ../hosts/R3-06-android-distribution.md
[r306-rec]: ../hosts/R3-06-android-distribution.md#recommendation
[r312]: ../hosts/R3-12-other-hosts.md
[r312-imp]: ../hosts/R3-12-other-hosts.md#implications-for-rustalgia
[r312-dual]: ../hosts/R3-12-other-hosts.md#dual-screens-and-layout
[r401]: ../rust-stack/R4-01-rust-core-architecture.md
[r401-share]: ../rust-stack/R4-01-rust-core-architecture.md#sharing-processors-and-chips-across-systems
[r408]: ../rust-stack/R4-08-recompilation-in-rust.md
[r408-order]: ../rust-stack/R4-08-recompilation-in-rust.md#which-systems-need-a-recompiler-and-in-what-order
[r408-legal]: ../rust-stack/R4-08-recompilation-in-rust.md#legal-and-store-risks
[r410]: ../rust-stack/R4-10-testing.md
[r410-content]: ../rust-stack/R4-10-testing.md#test-content-licences-formats-and-what-may-be-vendored
[s03]: ../../spikes/R5-03-sm83-instruction-vectors.md
[s04]: ../../spikes/R5-04-bus-designs.md
[s05]: ../../spikes/R5-05-headless-test-rom-runner.md
[s07]: ../../spikes/R5-07-toy-recompiler.md
[nx-sum]: ../systems/nintendo/R1-14-nintendo-switch-family.md#summary
[p04-online]: ../systems/overview/R1-04-primer-modern.md#recommendation-8
[adr8]: ../../../adr/0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: ../../../adr/0009-put-every-core-behind-one-trait-contract-with-host-services.md
