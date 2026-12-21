---
title: Timing and scheduling
roadmap_item: R2-03
status: approved
date: 2026-12-02
---

# Timing and scheduling

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the systems ask of the time base](#what-the-systems-ask-of-the-time-base)
  - [Tests and sources that fix the timing](#tests-and-sources-that-fix-the-timing)
  - [The seven shapes, and the unit each counts](#the-seven-shapes-and-the-unit-each-counts)
  - [Cooperative threads](#cooperative-threads)
  - [Catch-up from a leading processor, and lockstep](#catch-up-from-a-leading-processor-and-lockstep)
  - [Event queues, slot tables, and slices](#event-queues-slot-tables-and-slices)
  - [Two processors on a shared bus](#two-processors-on-a-shared-bus)
  - [Rust mechanisms for each model](#rust-mechanisms-for-each-model)
  - [Determinism, threads, and host time](#determinism-threads-and-host-time)
- [Options and trade-offs](#options-and-trade-offs)
  - [Cooperative threads](#cooperative-threads-1)
  - [Catch-up from a leading processor](#catch-up-from-a-leading-processor)
  - [Lockstep per cycle](#lockstep-per-cycle)
  - [A global event scheduler with per-domain clocks](#a-global-event-scheduler-with-per-domain-clocks)
  - [Per-system choice behind one contract](#per-system-choice-behind-one-contract)
  - [Host threads for guest processors](#host-threads-for-guest-processors)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should advance emulated time across many systems, in what unit,
and what the core's contract has to expose.

The evidence favours a choice per system behind one contract, built from two shared parts:
a 64-bit integer clock in each machine's master-clock ticks, and an event queue whose entries are plain data,
with parts on a shared bus catching up at the access and no cooperative threads on native stacks.

Two points matter most to Rustalgia.
A save point has to cost nothing, because progress kept on a stack, in a host thread,
or in process-wide state cost the studied projects their save states, their determinism,
or several instances in one process.
The contract has to run the machine until a stated time, not only for a frame, and report where it stopped,
because run-ahead, netplay, and link play depend on exact stopping points; the owner decides.

## Scope

- Question: how should Rustalgia advance emulated time, across one machine's parts and across many systems?
- Covered: timing models, the unit of time, two processors on a shared bus, Rust mechanisms for each model,
  and what each model does to determinism, save states, and host threads.
  Left to other items: frame pacing and audio sync ([`R2-07`][ph2]), state formats, rewind,
  and run-ahead ([`R2-08`][ph2]), netplay protocols ([`R2-09`][ph2]), the core and frontend boundary
  as a whole ([`R2-10`][ph2]), Rust architecture ([`R4-01`][n401]), and bus benchmarks ([`R5-04`][ph5]).
- Sources: builds on the approved notes by link and does not repeat them: the functional-area map [`R1-90`][r90-tech],
  the patterns of [`R1-91`][r91-grain] and [`R1-92`][r92], the primers [`R1-01`][r01-sched], [`R1-02`][r02-time],
  [`R1-03`][r03-threads], and [`R1-04`][r04-time], the family surveys cited where used,
  and the emulator studies [`R1-30`][s30] to [`R1-67`][s67-cmp].
  Each survey and study records its emulators' licence, tier, closed parts, and hazards;
  the [register][register] holds each line.
  Outside sources were read on 2026-12-02, by tier under [ADR 0006][adr6]: open-tier code at pinned commits,
  one file at a time, from MartyPC, jgenesis, rustboyadvance-ng, Lazuli, Dolphin, and RetroArch's libretro header;
  open-tier prose from Near's articles (a mirror the register calls a lead), MAME's documentation and wiki
  (MAME is walled; prose only, through the project's prose filter),
  the NESdev, SNESdev, and Pan Docs pages, and libretro's run-ahead guide; tier `other` for the Rust documentation,
  crate pages on docs.rs and crates.io, GGPO, and GGRS.
  The corosensei, generator-rs, and WebAssembly repositories are not yet in the register,
  so only their READMEs were read, and this change proposes lines for them.
  Walled code (MAME, Flycast, gopher64) and dust's walled utility crate were used only through their studies.
  Nothing was copied or ported; each description of an implementation was written after reading it.
- Not examined: every closed path that the register lists in the repositories read, among them Dolphin's `docs/dsp`,
  `data/sys`, and `Source/Core/Core/IOS`; Lazuli's `crates/ipl-hle`, `crates/lazuli/src/system/ipl`,
  and `resources/dsp_`; jgenesis's `backend/s32x-core/src/sh2_` and `backend/snes-core/src/apu/bootro`;
  rustboyadvance-ng's `core/benches/roms/normatt`; MartyPC's `install/media/roms` and `crates/lib/marty_core/assets`;
  and RetroArch's `core_signing_keys` and `os/` folders.
  They are code spans, not links, because a reader bound by ADR 0006 must not open them;
  the studies of each project list the full set.
  No line range inside an open file was skipped under the hazard rule: the files read hold device timing, schedulers,
  and settings only.
  Research log: the Sega Retro page on the YM2612 returned a bot check, so nothing was read from it;
  the index pages of Near's mirror returned 403, and the three articles were fetched by address;
  the guard blocked the commit lookups for corosensei and the WebAssembly proposals, which are not yet registered.
- Checks: four evidence gatherers read the sources; this writer worked from their reports alone;
  three independent verifiers who saw only this note checked it; a fix pass applied their findings.
  Nothing was built or run.

## Findings

### What the systems ask of the time base

- Inside one crystal the dividers are whole numbers.
  The NES CPU is the master clock divided by 12 (NTSC) or 16 (PAL), and a PPU dot is 4 or 5 master clocks,
  so NTSC has exactly 3 dots per CPU cycle and PAL 3.2 ([NESdev, "Cycle reference chart"][nes-cycle]).
  An SNES CPU cycle takes 6, 8, or 12 master clocks by the region accessed,
  and a line is 1364 master clocks with a 40-clock refresh pause ([SNESdev, "Timing"][snes-timing]).
  The Genesis divides its master clock by 7 and 15, the DS runs its ARM9 at twice the bus clock,
  and the Nintendo 64 CPU runs at 1.5 times its master ([`R1-01`][r01-68k]; [`R1-02`][r02-time]).
  A count in master clocks therefore needs no fractional conversion within one crystal (inference).
- Some parts run from their own oscillator.
  The SNES sound unit has its own resonator: "The S-SMP runs on its own clock, independent of the main CPU."
  The page reports it usually about 0.25% above specification and drifting as the console warms,
  so the output rate varies by console from 32,000 Hz to 32,160 Hz;
  that figure rests on a forum measurement the page cites ([SNESdev, "Timing"][snes-timing]; a lead behind it).
  The Nintendo 64 takes video and audio from a separate crystal by region,
  the Saturn's sound block keeps its own clock when the CPUs change speed
  (a lead in [`R1-02`][r02-time]), and SNES cartridges add further crystals ([`R1-01`][r01-sched]).
- One crystal can still carry periodic events that drift apart.
  The NES APU frame counter fires every 29,830 CPU cycles in its 4-step mode, against an NTSC frame of 29,780.5,
  and is not tied to vertical blank unless software resets it ([NESdev, "APU Frame Counter"][nes-frame]).
- Sound feeds back into CPU timing on several systems.
  The Game Boy's audio sequencer steps on a falling bit of the CPU-side divider at 512 Hz in both speeds,
  so a write to the divider shifts audio sequencing
  ([Pan Docs, "Audio Details"][pandocs-audio]);
  NES DMC sample fetches halt the CPU for 1 to 4 cycles a byte,
  and on the NTSC 2A03 a register being read at that moment sees extra reads
  ([NESdev, "APU DMC"][nes-dmc]);
  PCSX2's wiki says no game boots without basic sound emulation (via [`R1-19`][f19-hard]; secondary).
  Audio on the NES and SNES cannot be rendered afterwards from a log of writes
  (inference in [`R1-01`][r01-audio]), and the same holds for the Game Boy case above (inference).
- Mid-line effects need cycle or sub-instruction grain.
  The SNESdev list of bugs met while writing Mesen-S names games that fail on the timing of DMA, HDMA, NMI, IRQ,
  and Mode 7 latching, and four that need the sound processor stepped one cycle at a time
  ([SNESdev, "Tricky-to-emulate games"][snes-tricky]).
  [`R1-22`][f22-grain] found that the Genesis needs finer than a line, overturning [`R1-01`][r01-rec]'s default.
- Bus contention and DMA reach later systems too, at the grain of one access.
  GBA cartridge wait states are set by software, separately for first and sequential accesses,
  and four DMA channels stop the CPU ([`R1-02`][r02-time]; secondary);
  on the DS a full geometry FIFO stalls the writing CPU ([`R1-12`][f12-tech]; secondary).
  The Nintendo 64's RSP memories have no bus arbiter, so simultaneous CPU and RSP access loses one side,
  which an emulator running them in turn never meets (inference), and RDRAM serves the video interface first
  ([`R1-02`][r02-time]; [`R1-16`][f16-hard]; secondary).
  Saturn games crash or freeze when the two SH-2s are not tightly synchronised or VDP1 runs too fast,
  and Ymir names contention and memory timing as its weakest parts ([`R1-23`][f23-hard]; secondary).
  On the C64 the video chip halts the CPU for 40 to 43 cycles on each bad line,
  which a write can start or cancel at any cycle ([`R1-27`][f27-hard]; secondary).
- Some timings vary from run to run on hardware.
  The PlayStation's CD acknowledgement ranged from 24,024 to 137,104 CPU cycles over 100 runs of ps1-tests,
  and NES power-on alignment is random (via [`R1-02`][r02-time] and [`R1-15`][f15-tests]; secondary).
  A deterministic core has to pick one value and say which (inference).
- The modern class keeps time like a host: the Switch's tick counter runs at a fixed 19.2 MHz,
  while operating-system services switch CPU and GPU clocks ([`R1-04`][r04-time]; secondary).
- From these figures, most consoles have one to three clock domains (inference):

| Class | Domains named in the sources | Grain the sources ask for |
|---|---|---|
| NES, Game Boy, Atari 2600 | one crystal | per cycle and per dot |
| SNES | main clock, sound resonator, cartridge crystals | per cycle; sound per cycle |
| Genesis, Master System | one master; Sega CD and 32X add CPUs | finer than a line |
| GBA, DS | one bus clock; DS CPUs at 2:1 | per access, for wait states and DMA |
| Nintendo 64, Saturn | two or more, video, audio, or sound apart | per access for contention |
| PlayStation 2 | EE, bus, and GS family; IOP at its own rate | coarse; PCSX2 says games are less cycle-critical |
| Modern | fixed tick counter; clocks set by the system | threads, waits, and fences |

The rows draw on [`R1-01`][r01-sched], [`R1-02`][r02-time], [`R1-03`][r03-threads], [`R1-04`][r04-time],
[`R1-19`][f19-hard], [`R1-22`][f22-grain], and [`R1-27`][f27-hard]; the grain column is the gatherers' reading of them.

### Tests and sources that fix the timing

- Hardware-referenced suites exist for the older systems, and the family surveys record them with their oracles:

| Suite | System | What it times | Oracle | Survey |
|---|---|---|---|---|
| AccuracyCoin | NES | CPU, PPU, APU, and DMA timing | one console revision | [`R1-15`][f15-tests] |
| Mooneye | Game Boy | timer, interrupts, video timing | consoles of each revision | [`R1-10`][f10-tests] |
| Mealybug Tearoom | Game Boy | mid-line writes | author's emulator, photographs | [`R1-10`][f10-tests] |
| VDPFIFOTesting | Genesis | video FIFO timing | hardware, flaky on it | [`R1-22`][f22-tests] |
| rdp-timing-tests | Nintendo 64 | RDP fill rates, video contention | console over USB | [`R1-16`][f16-hard] |
| ps1-tests | PlayStation | timers, DMA, CD timing | logs read as from a console | [`R1-02`][r02-time] |
| VICE testbench | C64 | CPU, CIA, and video timing | real machines | [`R1-27`][f27-tests] |

- The published scores show where grain bites.
  On Mealybug's 24 tests of mid-line writes, the leaders score 24, SameBoy 15, and mGBA 1 ([`R1-10`][f10-tests]);
  on the GBA timer interrupt tests NanoBoyAdvance and SkyEmu score 90 of 90 and mGBA 70 ([`R1-11`][f11-tests]);
  Exodus scored 121 of 122 on VDPFIFOTesting in 2015,
  when by a statement the survey quotes most other Genesis emulators scored around 20,
  and jgenesis now scores 122 ([`R1-22`][f22-tests]).
  All are (secondary), carried from the surveys.
- No hardware-referenced timing suite with public results was found for the Sega CD, 32X, Saturn, or Dreamcast,
  in the searches recorded by [`R1-22`][f22-tests] and [`R1-23`][f23-hard];
  for the modern systems [`R1-04`][r04-tests] found only RPCS3's PS3 test repository, and none for the others.
- Some clocks are disputed or unsourced: the PS2's vector unit clock
  (ps2tek against the PCSX2 wiki; [`R1-19`][f19-hard]),
  the GameCube DSP clock (81 MHz in YAGCD, 100 MHz in a Nintendo patent's embodiment; [`R1-03`][r03-audio]),
  and the PlayStation's dot clocks and DMA priority ([`R1-02`][r02-time]); all secondary.
  BlastEm's README gives a PAL Genesis clock about 30 Hz below twelve times the colour subcarrier
  (the subcarrier is from memory; [`R1-22`][f22-acc]).
- Where only a figure from an emulator exists, its exactness is a choice, not a fact:
  Panda3DS's ARM11 rate is a figure that Tanuki3DS calls the "exact number from citra",
  and neither project ties it to a measurement ([`R1-37`][s37-time]; secondary).
- Some ports make the grain a user setting:
  Ymir's libretro port offers sound granularity from "0 - Fastest" to "5 - Most Accurate"
  ([`R1-23`][f23-hard]; observed in that note).

### The seven shapes, and the unit each counts

- [`R1-90`][r90-tech] records seven shapes of time across the studies,
  and finds that no multi-system project shares a timing granularity: "Granularity is each core's choice." for ares,
  and Mesen keeps unit and stepping path per system ([`R1-90`][r90-share]). jgenesis uses three shapes in one project
  ([`R1-62`][s62-time]).
- Near divides schedulers into relative and absolute.
  A relative scheduler keeps one signed counter per pair of chips that talk, one side subtracting, and the other adding,
  its clocks times the other's frequency.
  It is fast, but in Near's words such schedulers "only work in a 1:1 relationship between any two given threads",
  which suits the SNES and not the Sega CD, where almost every chip talks to every other.
  With the SNES clocks the CPU can lead by about 17,474 s before the counter overflows
  (calculated: 2^63 divided by 24,576,000 and by 21,477,272).
  An absolute one gives each thread a 64-bit timestamp in a common unit and rebases them all now and then
  ([Near, "Schedulers"][near-sched]; lead).
  bsnes uses the relative form for the SNES, and higan and ares the absolute one, with one second as 2^63-1 units
  ([`R1-50`][s50-time]; [`R1-60`][s60-time]; for higan, [Near, "Schedulers"][near-sched], lead).
  ares's study puts the rounding error for a 21.5 MHz chip below one part in 4 x 10^11.
- Near calls that unit ten times finer than an attosecond; the ratio is 9.22 (calculated from 2^63-1 and 10^18).
  MAME keeps whole seconds plus attoseconds, so its range is not bounded at one second
  ([`R1-54`][s54-time]; the range is inference from the two forms).
- The event-queue emulators count cycles of one processor: Dolphin and Azahar main CPU cycles, PPSSPP 222 MHz ticks,
  Panda3DS ARM11 cycles ([`R1-53`][s53-time]; [`R1-36`][s36-time]; [`R1-44`][s44-time]; [`R1-37`][s37-time]). mGBA
  and SameBoy count Game Boy time in half-cycles,
  so double speed changes the CPU's step and leaves the peripherals' steps alone ([`R1-32`][s32-time]; [`R1-30`][s30]).
- Width matters. mGBA's 32-bit due times wrap every 256 s at 16,777,216 Hz, so it compares signed differences
  ([`R1-32`][s32-time]; 2^32 / 16,777,216 = 256, calculated).
  DuckStation widened its counters to 64 bits in 2023 ([`R1-40`][s40-time]).
  A 64-bit count of a 729 MHz clock lasts about 800 years (calculated).
- Floats enter timing in two studied projects: Mesen keeps two clock ratios as floats,
  so identical replays rest on identical float results
  (inference in [`R1-61`][s61-time]),
  and MartyPC passes microseconds as floats to some devices (observed in [MartyPC's bus][m-io]).

### Cooperative threads

- bsnes, higan, and ares outside the Nintendo 64 run each chip as a cooperative thread on its own native stack,
  switching directly from one to another
  ([`R1-50`][s50-time]; [`R1-60`][s60-time]; for higan, [Near, "Cooperative Threading"][near-coop], lead).
  Near's case for them: a thread's position inside an instruction lives on its stack,
  so no hand-written state machine is needed,
  and with catch-up at shared memory bsnes "only has to synchronize the CPU and APU a few thousand times a second,
  instead of millions of times a second" ([Near, "Cooperative Threading"][near-coop]; lead).
  He rejects host threads for the same work,
  because accurate SNES emulation needs tens of millions of synchronisations a second (same article; lead).
- The limits he states: chips that share their whole address space synchronise at every step, and "In the worst case,
  cooperative threading reverts to the same level of overhead as a state machine would."
  He chose threads for every processor in higan and says he knowingly pays a speed penalty for consistency
  (same article; lead).
- A switch costs about 6 times a function call on amd64 and up to about 300 times through the POSIX context interface,
  by libco's own notes ([`R1-50`][s50-time]).
  A silent chip has to be forced to run now and then, or it starves; bsnes forces all threads each scanline
  ([`R1-50`][s50-time]; [Near, "Cooperative Serialization"][near-serial]; lead).
- Save states are the main cost.
  A thread's progress is on a native stack, which cannot be carried between runs.
  Near names three remedies: align the threads, letting one run out of step by one instruction,
  or by thousands where chips sync only at shared memory, which breaks determinism;
  retry until all threads reach a safe point, which may never end; or copy the raw stacks, valid in one process run only
  ([Near, "Cooperative Serialization"][near-serial]; lead; confirmed in bsnes by [`R1-50`][s50-save]).
  Under per-frame capture for rewind,
  he reports "exactly two games in the entire SNES library" needing the strict remedy
  (same article; lead).
  ares keeps the first and third, and its Nintendo 64 core,
  which has no coroutines, skips the step ([`R1-60`][s60-save]).
- One model did not carry every system: the higan model could not carry the Nintendo 64 and PlayStation,
  so ares holds two timing models ([`R1-90`][r90-share]).

### Catch-up from a leading processor, and lockstep

- In Mesen the main processor drives every core:
  each bus access or idle cycle advances a counter and runs the other parts up to it, with no scheduler object;
  sub-cycle order comes from splitting an access ([`R1-61`][s61-time]).
  It chooses per part: the SNES video renders lazily when touched, and the sound processor,
  a resumable state machine stepping one bus cycle per call, catches up at its four ports
  and at the end of a frame ([`R1-61`][s61-time]).
- TetaNES makes every real and dummy access in order
  and advances video at both halves of each CPU cycle ([`R1-67`][s67-teta]);
  SameBoy pays its owed time before every access, and its author reports that this raised speed
  ([`R1-30`][s30]; [`R1-91`][r91-grain]).
  jgenesis runs one 68000 instruction and then catches the rest up,
  applying the 68000's writes after the others advance; its 68000 has no timing inside an instruction,
  which the project names as a limit ([`R1-62`][s62-time]).
- MartyPC, read for this note, closes a gap [`R1-67`][s67-marty] left.
  The bus converts the cycles of the current instruction to system ticks or microseconds and passes them to the timer,
  the video cards, and the FM card on a port access ([`bus/io.rs`][m-io], lines 46 to 150; observed).
  The timer catches up on a write only, since its call on a read is commented out; it records the time it advanced,
  and its next regular run subtracts that before ticking
  ([`devices/pit.rs`][m-pit], lines 245 to 269 and 936 to 1121; observed).
  The author's own comment calls the exact form technically correct but suspects that it breaks things,
  so the catch-up is approximate by the author's choice (same file, lines 942 to 958).
  On the microsecond path the subtraction is not made, so a span could be counted twice
  (inference from lines 1031 to 1046; not run).
  This corrects R1-67, which says the timer also catches up on reads.
- Lockstep of every part per cycle appears where one processor is stepped by bus cycle: TetaNES, and jgenesis's NES,
  SNES, and PC Engine ([`R1-67`][s67-teta]; [`R1-62`][s62-time]).
  Elsewhere it gave way to cheaper forms:
  jgenesis tried lockstep for the 32X's two SH-2s and found it "terrible for performance"
  (author's blog via [`R1-62`][s62-time]; lead),
  DuckStation replaced "lock-step components" with an event scheduler four months in
  ([`R1-40`][s40-time], from titles),
  and melonDS's author judges lockstep more accurate but far costlier than his slices ([`R1-34`][s34-time]; lead).

### Event queues, slot tables, and slices

- Dolphin, mGBA, Azahar, PPSSPP, and Panda3DS share one mechanism: the CPU counts down to the next event,
  an earlier event shortens the running slice, except in Panda3DS, where it waits for the next slice
  (inference in [`R1-37`][s37-time]),
  and a periodic event fired late reschedules from its due time, so periods do not drift
  ([`R1-53`][s53-time]; [`R1-32`][s32-time]; [`R1-36`][s36-time]; [`R1-44`][s44-time]; [`R1-37`][s37-time]).
- They differ in detail.
  Equal times are ordered by fixed priority in mGBA, by insertion in Dolphin, and by table order in melonDS and PCSX2;
  melonDS fires at the end of its slice rather than the exact cycle
  (inference in [`R1-34`][s34-time] and [`R1-42`][s42-time]).
  Dolphin and Azahar save an event's kind by name and relink it on load ([`R1-53`][s53-time]; [`R1-36`][s36-time]).
  PPSSPP moved its interpreter's checks to block ends so events happen at the same instruction
  as under its recompilers ([`R1-44`][s44-time]).
- Where two processors run by slices, the slice length caps accuracy
  (times calculated from the clock rates in each row's note):

| Emulator | Cap on a slice | Time | Note |
|---|---|---|---|
| melonDS | about 64 system cycles at 33.51 MHz | 1.9 microseconds | [`R1-34`][s34-time] |
| PCSX2 | 3,072 EE cycles | 10.4 microseconds | [`R1-42`][s42-time] |
| Play | 4,800 EE ticks, each one executed instruction | 16.3 microseconds at one cycle each | [`R1-43`][s43-time] |
| Dolphin, CPU and DSP | the DSP slice, 12,600 CPU cycles at 486 MHz | 25.9 microseconds | [`R1-53`][s53-time] |
| Dolphin, scheduler | the slice cap, 20,000 CPU cycles | 41.2 microseconds | [`R1-53`][s53-time] |
| Azahar | clock divided by 234 | 4.27 ms | [`R1-36`][s36-time] |

- Azahar states the trade in a code comment: "For performance bigger slice length are desired,
  though this will lead to cores desync"
  (via [`R1-36`][s36-time]; secondary).
  melonDS's author says the scheme "makes it impossible to model things such as main RAM contention"
  ([`R1-34`][s34-time]; lead),
  and jgenesis says its GBA halt delay "is difficult/impossible to implement without being able to suspend CPU execution
  mid-instruction" ([`R1-62`][s62-time]).
- By its wiki of 2008, MAME ran its processors round-robin in a fixed order, each to the next timer,
  and fired no timer while a processor ran; no current page confirms the order ([`R1-54`][s54-time]).
  Release notes set or remove a quantum for single systems, so the slice is tuned by hand for each system
  (inference in [`R1-54`][s54-time]).
  Three of its processor families can suspend mid-instruction, even mid-access, and reissue the access
  ([MAME, "CPU devices"][mame-cpu], sections 3.1 to 3.3; observed through the prose filter).
  Its memory page warns that an unstable contention time lets "scheduling quantum effects ... delay the timeout,
  possibly to infinity if the quantum is small enough" ([MAME, "Memory"][mame-mem]).
  Whether MAME offers a finer interleave on request was not found in the [Lua core reference][mame-lua]
  or those two pages, searched for "interleave", "quantum", "scheduler", "timeslice", and "boost".

### Two processors on a shared bus

The studies show five patterns (the grouping is inference; each instance is cited where it is named):

1. Catch the other processor up when a shared address is touched: bsnes and Mesen at the SNES sound ports
   ([`R1-50`][s50-time]; [`R1-61`][s61-time]),
   jgenesis at the 32X communication ports ([`R1-62`][s62-time]), and Dolphin,
   which runs part of the DSP's pending slice when a DSP mailbox is read ([`R1-53`][s53-time]).
2. Synchronise at every bus step where the whole bus is shared: Mesen for the SA-1 and Super FX ([`R1-61`][s61-time]),
   and bsnes for the SA-1 only with its default coprocessor fast mode turned off; with it on,
   bsnes switches at scanline starts and on SA-1 register access ([`R1-50`][s50-time]).
3. Run one processor, then the other to the same point, in short batches: melonDS ([`R1-34`][s34-time]), dust
   ([`R1-67`][s67-dust-time]), Play ([`R1-43`][s43-time]), and PCSX2's IOP ([`R1-42`][s42-time]).
   The second sees the first's writes from its own future,
   and the first never sees the second's writes in the same batch (inference in [`R1-34`][s34-time]).
4. Run cores in turn by slice on one host thread, with a rule for the one furthest behind: Azahar ([`R1-36`][s36-time]).
5. Run the other on a host thread with a handshake: Dolphin's DSP thread, at most one slice behind,
   which Dolphin does not use when determinism is wanted ([`R1-53`][s53-time]).

### Rust mechanisms for each model

- None of the five Rust emulators whose timing code was read for [`R1-62`][s62-time] and [`R1-67`][s67-cmp] uses threads
  or coroutines to keep time (gopher64's code is walled, so its model is not shown): they use catch-up at the access,
  an event queue or slot table, or a processor stepped one bus cycle per call.
  Neither study records an author rejecting coroutines
  (both searched for "coroutine"); their absence is observed, not explained.
- Rust's own coroutines are unstable: "Coroutines are an extra-unstable feature in the compiler right now",
  and a further RFC is needed to stabilise them ([Unstable Book, "coroutines"][ub-coro]).
  The compiler builds each one as a state machine, and they do not implement Copy or Clone automatically
  (same page).
  gen blocks are also unstable ([Unstable Book, "gen_blocks"][ub-gen]; [Edition Guide][ed-gen]). async functions are
  stable since Rust 1.39.0 and compile to the same kind of state machine ([Rust Blog][rust-async]; the likeness is
  inference).
  Either way the saved progress is a value whose layout the program does not name,
  so a serialiser cannot reach it (inference).
- Stackful coroutines are a crate: corosensei
  (MIT OR Apache-2.0, version 0.3.4)
  suspends from any depth of the call stack ([docs.rs][coro-docs]; [crates.io][coro-crate]).
  Its README lists x86-64 on Linux, macOS, and Windows, and AArch64 on Linux and Darwin but not Windows,
  and no WebAssembly target ([corosensei README][coro-gh]; observed).
  It measures a resume and the yield back, a round trip,
  at 1.8 to 4.3 ns on desktop processors and 16.3 ns on a Cortex-A72 (same README).
  At ten million round trips a second the A72 figure is about a sixth of a core
  (calculated: 10^7 times 16.3 ns is 0.163 s a second).
  Its stacks are opaque memory, so a suspended coroutine cannot be serialised (inference). generator-rs offers stackful
  generators on stable Rust ([README][gen-rs]); its platform list was not read, because the prose filter drops it.
- The web has no stack switching yet: WebAssembly's stack-switching proposal is at phase 3, "Implementation Phase"
  ([WebAssembly proposals][wasm-props]; [stack-switching][wasm-ss]).
  Five of the six Rust emulators have a web build, and all five keep time without stacks
  ([`R1-67`][s67-cmp]; [`R1-62`][s62-time]; inference).
- Hand-written resumable state is the route the Rust emulators take. jgenesis's 65816 keeps a cycle index
  and the values carried between cycles in a record that encodes like the rest of the core,
  and performs one bus cycle per call ([`core.rs`][jg-65816], lines 119 to 232; observed).
  Its state is plain data, so save states copy it like any field (inference).
- The queues differ in what they cost and what they save:

| Queue | Insert | Pop | Cancel | Allocates | In save state |
|---|---|---|---|---|---|
| Standard heap (rustboyadvance-ng) | expected O(1) | O(log n) | rebuild, O(n log n) | at cancel; past 32 | yes |
| Fixed heap, one slot per kind (jgenesis GBA) | O(log k) plus a scan | O(log k) | O(k) | never | yes |
| Sorted double-ended queue (Lazuli) | O(n) shift | O(1) | O(n) | past its capacity | no |

Sources: [rustboyadvance-ng][rb-sched], [jgenesis][jg-sched], [Lazuli][lz-sched], and the [standard heap][std-heap];
n is pending events and k kinds; costs by inference from the files; rustboyadvance-ng's heap starts with room for 32.
No measured cost was found for any emulator's queue
(the three files and the studies [`R1-62`][s62-time] and [`R1-67`][s67-cmp] searched for "bench").

- Three Rust hazards appear in these files. rustboyadvance-ng keeps time in a pointer-sized integer,
  which on a 32-bit target such as its web build would overflow after about 256 s at the GBA's clock
  ([`sched.rs`][rb-sched]; calculated; reset elsewhere was not traced).
  Overflow panics with debug assertions and otherwise may panic or wrap ([Rust Reference][rust-overflow]).
  Lazuli identifies events by function pointer, which the standard library says "May return true unexpectedly,
  in cases where functions are equivalent" ([`fn_addr_eq`][std-fnaddr]), and its queue derives no serialisation
  ([`scheduler.rs`][lz-sched]; observed).
  jgenesis's GBA heap moves an entry up by a parent rule that does not match the child rule it uses moving down,
  so an entry at an even position can be compared with the wrong parent
  ([`scheduler.rs`][jg-sched], lines 133 and 145 to 146; calculated by hand;
  whether an event ever fires late was not settled, and nothing was run).

### Determinism, threads, and host time

- Most studied emulators keep every emulated chip on one host thread and give helpers only output work
  ([`R1-61`][s61-threads]; [`R1-44`][s44-time]; [`R1-36`][s36-time]; secondary).
  The Citra line credits its single thread with accuracy and determinism,
  and [`R1-13`][f13-sched] recommends one deterministic thread for the 3DS,
  departing from [`R1-03`][r03-threads]'s host threads for symmetric guests.
- Helper threads are safe where the machine cannot observe their work before a join.
  PCSX2 computes the GS status the EE reads on the emulation thread, so the EE does not wait
  for drawing ([`R1-42`][s42-gs]) and drawing on another thread does not leak (inference),
  though in the same study VU1 on its own thread needs a full wait on any EE read of its state
  (inference there)
  and is incompatible with some games; dust hands its render thread fixed data per line ([`R1-67`][s67-dust]),
  and melonDS's optional 3D rasteriser thread starts on a frame signal
  and posts back each finished line ([`R1-34`][s34-video]); MAME's FAQ lists helper threads for 3D, analogue circuits,
  and output beside one main emulation thread ([MAME wiki, "FAQ:Performance"][mame-faq]).
- Dolphin shows the other side.
  Dual core is off by default except on Android, where a code comment says the speed gain is needed there
  ([`MainSettings.cpp`][dol-settings], lines 59 to 65).
  A separate option, off by default, keeps the GPU thread within 200,000 cycles of the CPU
  ([`Fifo.cpp`][dol-fifo]; observed);
  that is under 3% of a 60 Hz frame (calculated), but the GPU still runs freely inside the window,
  so results still depend on host timing (inference).
  The GPU's deterministic mode follows a flag that is set while a movie or netplay runs ([`R1-53`][s53-threads]),
  and a user setting can override it (same files).
  The free GPU thread's glitches are judged: "None of these glitches/crashes can be fixed"
  ([`R1-53`][s53-threads]; secondary).
  Azahar's maintainer says that without a forced deterministic option "host timings leak into the guest application"
  (via [`R1-36`][s36-time]; secondary).
- Where a state may be taken follows the model: at every frame boundary in Mesen, where no chip is suspended
  ([`R1-61`][s61-time], inference in that note);
  after an alignment step in bsnes and ares;
  and with events saved by stable name in Dolphin and Azahar. libretro's header separates a state for run-ahead
  and rewind, which may hold pointers, from a state on disk, which should hold none
  ([`libretro.h`][lr-h], lines 7769 to 7800).
- Run-ahead and rollback assume an exact frame step.
  The run-ahead author writes: "I'd imagine there would be issues
  if calling the 'run a frame' function left you in a state further along than a single frame."
  ([libretro, "Run Ahead"][lr-runahead]).
  GGPO states: "The game simulation must be fully deterministic.
  That is, for any given game state and inputs,
  advancing the game state by exactly 1 frame must result in identical game states for all players."
  ([GGPO, Developer Guide][ggpo]).
  Its sync test reruns each frame and compares the states (same file).
  GGRS, a Rust rollback library under MIT or Apache-2.0 by its README, gives the game a recommendation to skip frames,
  or a frames-ahead value to slow down by, and recommends the second for most games
  ([GGRS, time synchronisation][ggrs-time]).
- libretro's header tells a core whether a frame is kept, replayed, or speculative, so effects are not emitted twice
  ([`libretro.h`][lr-h], lines 2494 to 2504 and 7844 to 7867).
- Link play needs stops finer than a frame.
  SameBoy's libretro adapter steps whichever of two machines is behind in returned ticks
  until both reach a vertical blank, and its author explains that alternating whole frames fails
  because the serial port moves about 17 bytes in a frame
  ([`R1-30`][s30]; secondary).
  mGBA joins up to four cores in one process under a coordinator with a shared clock ([`R1-32`][s32-other]; secondary).
- Link play, netplay, run-ahead, and tests use several instances in one process, which global state blocks in Azahar,
  Panda3DS, and SkyEmu's frontend ([`R1-92`][r92-core]); removing it took melonDS a major overhaul
  (a lead) and is unfinished in Dolphin and Azahar ([`R1-91`][r91-rewrites]); both secondary.
- Host time may enter only as an input. libretro's calendar contract gives the core the time at load
  and has it advance by emulated time, warning:
  "Reading it on every access to an emulated clock register breaks run-ahead"
  ([`libretro.h`][lr-h], lines 3753 to 3786).
  melonDS's option to set its clock chip from host time before each frame makes runs non-deterministic
  (inference in [`R1-34`][s34-saves]);
  PPSSPP's rule is that "Lag sync only decides when the host sleeps,
  so a run with it plays out exactly like one without" ([`R1-44`][s44-time]; secondary).
- Rust adds two host sources of difference: each instance of the standard hash map takes a different random seed
  ([`HashMap`][std-hashmap]), and the f64 page marks the transcendental functions: "The precision of this function is
  non-deterministic." ([`f64`][std-f64]).

## Options and trade-offs

The first five options answer how one machine's parts are kept in step; the sixth is where host threads fit.
They can be mixed inside one project, as jgenesis shows.

### Cooperative threads

- **What:** each chip runs on its own stack and switches directly to the chip it must wait for,
  with catch-up at shared memory and forced switches.
- **Costs:** a save point needs an alignment step that moves time or a stack copy valid for one run;
  in Rust it needs an unstable feature or a stackful crate with no WebAssembly or Windows ARM64 support;
  a resume-and-yield round trip costs about 16 ns on a Cortex-A72; full bus sharing still syncs every step;
  one such model for all systems did not hold in ares, whose Nintendo 64 core left it.
- **Gains:** device code reads in order with no hand-written state; few switches where chips share little.
- **Used by:** bsnes, higan, and ares outside the Nintendo 64.

### Catch-up from a leading processor

- **What:** the main processor leads, and every other part is run up to the present when it is touched, at each access,
  each instruction, or a shared port.
- **Costs:** a second processor that interleaves finely needs batches or per-access sync;
  timing inside an instruction needs the processor stepped by bus cycle; it has no general place for timed events.
- **Gains:** exact bus-grain order with no queue; SameBoy reports it got faster; plain-data state.
- **Used by:** Mesen, SameBoy, TetaNES, MartyPC, and jgenesis's Genesis core.

### Lockstep per cycle

- **What:** every part steps together at the finest clock.
- **Costs:** speed: jgenesis dropped it for the 32X, DuckStation replaced lock-step components,
  and melonDS's author rejects it as far costlier.
- **Gains:** simple to reason about, and exact.
- **Used by:** TetaNES, and jgenesis's NES, SNES, and PC Engine, where one processor is stepped by bus cycle,
  as a stepping order inside catch-up.

### A global event scheduler with per-domain clocks

- **What:** one absolute 64-bit clock per machine and a queue of timed events;
  processors run in slices up to the next event, each clock domain converting into the common unit.
- **Costs:** slice length caps accuracy for two processors; a queue needs a test of its order.
- **Gains:** periodic events stay exact despite overshoot; idle loops jump to the next event;
  scales to chips that all talk to each other.
- **Used by:** Dolphin, mGBA, Azahar, PPSSPP, Panda3DS, DuckStation, melonDS, and ares's Nintendo 64 core.

### Per-system choice behind one contract

- **What:** each core picks its grain and its mix of the options above, behind one contract that runs it to a time;
  shared parts are offered, not imposed.
- **Costs:** the cost [`R1-62`][s62-poor] finds in jgenesis, that each new system starts again,
  unless the shared parts are good enough to reuse; the contract has to be designed before the first core.
- **Gains:** each system's grain follows its evidence; no system pays for another's.
- **Used by:** Mesen and jgenesis, without shared timing parts; mGBA,
  which shares scheduler code with an instance per board.

### Host threads for guest processors

- **What:** run symmetric guest cores, or a GPU or DSP, on their own host threads.
- **Costs:** results depend on host timing; Dolphin's modes show the cost; the guest's memory ordering must be kept.
- **Gains:** uses more host cores for guests too slow on one.
- **Used by:** Dolphin (optional), and R1-03's recommendation for symmetric guests; not used by Citra's line,
  whose authors say it would cost accuracy.

### Recommendation

These are recommendations for the owner, who decides; the pull request lists them.

The model is a per-system choice behind one contract, from two shared parts,
a machine clock and a plain-data event queue, with parts on a shared bus catching up at the access,
no cooperative threads on stacks, and each system's grain set by its own evidence before its core grows.
The unit is one unsigned 64-bit count per machine in that machine's master-clock ticks,
with other oscillators converted at exact integer ratios, never through a float.
The contract runs the machine until a stated time and reports the time reached, each return a save point,
and the frame call is built on it; "Implications" gives the detail.

**Why:** each recorded loss of save states, determinism, or instances traced to progress on a stack, in a host thread,
or in process-wide state, and floats put replays at risk (inference); one model for all systems failed in ares,
and no project shares a grain; run-ahead's author warned of issues if the frame call overshoots a frame,
and link play needs finer stops; 64 bits remove the wrap that 32-bit counters met.

## Implications for Rustalgia

- The time type and event queue are shared parts of the core architecture.
  An event is a kind from a closed set and a 64-bit due time, saved by stable kind, never by function pointer,
  with lateness passed to its handler and no allocation;
  a part on its own oscillator keeps its own count and converts with the remainder carried
  (Rust mechanisms; Recommendation).
  Inside a core, processors that touch only a window catch up there, with forced sync at line or frame events,
  and processors that share the whole bus sync at every access (Two processors on a shared bus).
  This feeds [`R4-01`][n401], and a property test of pop order against a sorted list belongs in its testing plan.
- The determinism rules fix what a state holds: no suspended chip at a return, events saved by kind,
  no float or process-wide timing state, no seeded map or transcendental float on any path into emulated state,
  and a sync test that reruns each frame from the start of the first core (Determinism, threads, and host time).
  This feeds [`R2-08`][ph2].
- Pacing changes only when the host sleeps, and netplay's frame-lead correction slows the host loop,
  never emulated time; a run-until-time call lets audio pacing ask for a stated span of samples
  (Determinism; Recommendation; the audio use is inference).
  This feeds [`R2-07`][ph2].
- The bus is where catch-up happens, so the three bus designs of [`R5-04`][ph5] each need a hook
  that runs the other parts up to the present before an access, and should be measured with that hook in place
  (Catch-up from a leading processor; inference).
- The core contract, decided once before the first core: run until a stated time and return the time reached,
  with any overshoot bounded and reported; leave no chip suspended and no host work pending at a return;
  carry a run without output and the kept, replayed, or speculative phase of a frame; take host time, seeds,
  and input only at load, reset, or a frame boundary; and give the clock rate as a fraction (Recommendation).
  This feeds [`R2-10`][ph2] and the ADR on the core boundary.
- The host-thread question, on which [`R1-03`][r03-threads] and [`R1-13`][f13-sched] recommend differently,
  is answered by default as one host thread that owns all emulated state,
  with helpers doing only work the machine cannot observe before a join the core controls;
  an exception for symmetric guests is left to the system that needs it, to be justified by measurement.
  This feeds the planning of those systems' cores.

## Open questions

- What does catch-up at each access cost in Rust on a phone-class core, against batches?
  The bus benchmark [`R5-04`][ph5] can measure it.
- Can a later symmetric multi-core guest reach full speed on one host thread on a phone?
  Only a run can say; a spike in [phase 5][ph5] or the planning of that system would answer it.
- Which nominal rate should drifting oscillators such as the SNES sound unit take?
  A console measurement such as those [`R5-12`][ph5] plans, or a published survey of consoles, would answer it.

## Sources

All sources were read on 2026-12-02.
Repository files are pinned to the commit shown in their address.

- Repository notes: [`R1-01`][r01-sched], [`R1-02`][r02-time], [`R1-03`][r03-threads], [`R1-04`][r04-time],
  [`R1-10`][f10-tests], [`R1-11`][f11-tests], [`R1-12`][f12-tech], [`R1-13`][f13-sched], [`R1-15`][f15-tests],
  [`R1-16`][f16-hard], [`R1-19`][f19-hard], [`R1-22`][f22-grain], [`R1-23`][f23-hard], [`R1-27`][f27-hard],
  [`R1-30`][s30], [`R1-32`][s32-time], [`R1-34`][s34-time], [`R1-36`][s36-time], [`R1-37`][s37-time],
  [`R1-40`][s40-time], [`R1-42`][s42-time], [`R1-43`][s43-time], [`R1-44`][s44-time], [`R1-50`][s50-time],
  [`R1-53`][s53-time], [`R1-54`][s54-time], [`R1-60`][s60-time], [`R1-61`][s61-time], [`R1-62`][s62-time],
  [`R1-67`][s67-cmp], [`R1-90`][r90-tech], [`R1-91`][r91-grain], and [`R1-92`][r92], on `main` at `7238073`.
- Near, ["Cooperative Threading"][near-coop], ["Cooperative Serialization"][near-serial]
  (both dated 2019-10-17), and ["Schedulers"][near-sched] (dated 2020-01-02), on the ares project's mirror; leads.
- MAME documentation, ["CPU devices"][mame-cpu], ["Memory"][mame-mem], and the [Lua core reference][mame-lua],
  current build with no version shown; MAME wiki, ["FAQ:Performance"][mame-faq], last edited 2017-09-22.
- MartyPC, [`bus/io.rs`][m-io] and [`devices/pit.rs`][m-pit], at `05c0d088`.
- NESdev wiki, ["Cycle reference chart"][nes-cycle] (edited 12 October 2026), ["APU Frame Counter"][nes-frame]
  (9 October 2026), and ["APU DMC"][nes-dmc] (24 October 2026).
- SNESdev wiki, ["Timing"][snes-timing] (14 May 2026) and ["Tricky-to-emulate games"][snes-tricky] (26 April 2024).
- Pan Docs, ["Audio Details"][pandocs-audio], built from gbdev/pandocs at `066177f7`.
- The Rust project: Unstable Book, ["coroutines"][ub-coro] and ["gen_blocks"][ub-gen]
  (beta channel);
  Edition Guide, ["gen keyword"][ed-gen]; Rust Blog, ["Async-await on stable Rust"][rust-async] (2019-11-07);
  the standard library, [`BinaryHeap`][std-heap] and [`fn_addr_eq`][std-fnaddr] (1.91.0),
  [`HashMap`][std-hashmap] and [`f64`][std-f64] (1.100.1); the Reference, ["Integer overflow"][rust-overflow] (1.91.0).
- corosensei 0.3.4: [documentation][coro-docs], [crate record][coro-crate], and [README][coro-gh]
  (default branch, unpinned because the guard blocked the commit lookup; research log).
  generator-rs, [README][gen-rs] (default branch, unpinned: the repository is not yet in the register).
- WebAssembly, [proposals README][wasm-props] and [stack-switching README][wasm-ss]
  (default branches, unpinned because the guard blocked the commit lookup for these unregistered repositories;
  research log).
- jgenesis, [`cpu/wdc65816-emu/src/core.rs`][jg-65816] and [`backend/gba-core/src/scheduler.rs`][jg-sched],
  at `4f201925`.
- rustboyadvance-ng, [`core/src/sched.rs`][rb-sched], at `1d7ff23a`.
- Lazuli, [`crates/lazuli/src/system/scheduler.rs`][lz-sched], at `87038b26`.
- Dolphin, [`MainSettings.cpp`][dol-settings] and [`Fifo.cpp`][dol-fifo], at `44a1e006`.
- libretro, [`libretro.h`][lr-h] in RetroArch at `321fc955`, and the ["Run Ahead" guide][lr-runahead] at `f184db43`.
- GGPO, [Developer Guide][ggpo], at `7ddadef8`; GGRS, [time synchronisation][ggrs-time], at `5ad0e634`.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[coro-crate]: https://crates.io/api/v1/crates/corosensei
[coro-docs]: https://docs.rs/crate/corosensei/0.3.4
[coro-gh]: https://github.com/Amanieu/corosensei
[dol-fifo]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/Fifo.cpp
[dol-settings]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Config/MainSettings.cpp
[ed-gen]: https://doc.rust-lang.org/edition-guide/rust-2024/gen-keyword.html
[f10-tests]: ../systems/nintendo/R1-10-game-boy-family.md#test-suites-oracles-and-published-results
[f11-tests]: ../systems/nintendo/R1-11-game-boy-advance-family.md#tests-oracles-and-published-results
[f12-tech]: ../systems/nintendo/R1-12-nintendo-ds-family.md#techniques-across-the-family
[f13-sched]: ../systems/nintendo/R1-13-nintendo-3ds-family.md#how-to-schedule-the-cores
[f15-tests]: ../systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[f16-hard]: ../systems/nintendo/R1-16-nintendo-64-family.md#how-hard-the-family-is-to-emulate
[f19-hard]: ../systems/sony/R1-19-playstation-2-family.md#how-hard-the-family-is-to-emulate
[f22-acc]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#accuracy-focused-genesis-emulators
[f22-grain]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#which-timing-granularity-the-genesis-needs
[f22-tests]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#tests-and-published-results
[f23-hard]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#how-hard-the-family-is-to-emulate
[f27-hard]: ../systems/other/R1-27-home-computers-family.md#how-hard-the-family-is-to-emulate
[f27-tests]: ../systems/other/R1-27-home-computers-family.md#tests-and-published-results
[gen-rs]: https://github.com/Xudong-Huang/generator-rs
[ggpo]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/doc/DeveloperGuide.md
[ggrs-time]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/time-synchronization.md
[jg-65816]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/wdc65816-emu/src/core.rs
[jg-sched]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gba-core/src/scheduler.rs
[lr-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[lr-runahead]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/runahead.md
[lz-sched]: https://github.com/vxpm/lazuli/blob/87038b269b2f0068ba85028e809a62a3738272c1/crates/lazuli/src/system/scheduler.rs
[m-io]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/bus/io.rs
[m-pit]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/devices/pit.rs
[mame-cpu]: https://docs.mamedev.org/techspecs/cpu_device.html
[mame-faq]: https://wiki.mamedev.org/index.php?title=FAQ:Performance
[mame-lua]: https://docs.mamedev.org/luascript/ref-core.html
[mame-mem]: https://docs.mamedev.org/techspecs/memory.html
[near-coop]: https://archive.ares-emu.net/near.sh/articles/design/cooperative-threading.html
[near-sched]: https://archive.ares-emu.net/near.sh/articles/design/schedulers.html
[near-serial]: https://archive.ares-emu.net/near.sh/articles/design/cooperative-serialization.html
[nes-cycle]: https://www.nesdev.org/wiki/Cycle_reference_chart
[nes-dmc]: https://www.nesdev.org/wiki/APU_DMC
[nes-frame]: https://www.nesdev.org/wiki/APU_Frame_Counter
[pandocs-audio]: https://gbdev.io/pandocs/Audio_details.html
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r01-68k]: ../systems/overview/R1-01-primer-8-and-16-bit.md#the-68000
[r01-audio]: ../systems/overview/R1-01-primer-8-and-16-bit.md#what-audio-asks-of-an-emulator
[r01-rec]: ../systems/overview/R1-01-primer-8-and-16-bit.md#recommendation
[r01-sched]: ../systems/overview/R1-01-primer-8-and-16-bit.md#scheduling
[r02-time]: ../systems/overview/R1-02-primer-32-and-64-bit.md#timing-synchronisation-and-input
[r03-audio]: ../systems/overview/R1-03-primer-sixth-generation.md#audio
[r03-threads]: ../systems/overview/R1-03-primer-sixth-generation.md#10-host-threads-for-guest-processors
[r04-tests]: ../systems/overview/R1-04-primer-modern.md#tests-and-sources
[r04-time]: ../systems/overview/R1-04-primer-modern.md#timing-threading-and-input
[r90-share]: ../synthesis/R1-90-functional-area-map.md#what-the-multi-system-emulators-share-and-what-they-never-share
[r90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[r91-grain]: ../synthesis/R1-91-development-patterns.md#accuracy-against-speed-the-early-timing-grain-sets-the-ceiling
[r91-rewrites]: ../synthesis/R1-91-development-patterns.md#rewrites-follow-the-timing-model-global-state-and-toolkits
[r92]: ../synthesis/R1-92-feature-baseline.md
[r92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[rb-sched]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/sched.rs
[register]: ../../../../.claude/hooks/source-register.txt
[rust-async]: https://blog.rust-lang.org/2019/11/07/Async-await-stable/
[rust-overflow]: https://doc.rust-lang.org/1.91.0/reference/behavior-not-considered-unsafe.html
[s30]: ../../emulators/nintendo/R1-30-sameboy.md#how-time-advances
[s32-other]: ../../emulators/nintendo/R1-32-mgba.md#other-features
[s32-time]: ../../emulators/nintendo/R1-32-mgba.md#time
[s34-saves]: ../../emulators/nintendo/R1-34-melonds.md#save-states-and-saves
[s34-time]: ../../emulators/nintendo/R1-34-melonds.md#time-and-synchronisation
[s34-video]: ../../emulators/nintendo/R1-34-melonds.md#video
[s36-time]: ../../emulators/nintendo/R1-36-azahar.md#time
[s37-time]: ../../emulators/nintendo/R1-37-panda3ds.md#time
[s40-time]: ../../emulators/sony/R1-40-duckstation.md#how-time-advances
[s42-gs]: ../../emulators/sony/R1-42-pcsx2.md#the-gs-and-vu1-on-their-own-threads
[s42-time]: ../../emulators/sony/R1-42-pcsx2.md#time-and-synchronisation
[s43-time]: ../../emulators/sony/R1-43-play.md#time
[s44-time]: ../../emulators/sony/R1-44-ppsspp.md#time
[s50-save]: ../../emulators/nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[s50-time]: ../../emulators/nintendo/R1-50-bsnes.md#time-and-synchronisation
[s53-threads]: ../../emulators/nintendo/R1-53-dolphin.md#threads-and-determinism
[s53-time]: ../../emulators/nintendo/R1-53-dolphin.md#time
[s54-time]: ../../emulators/multi-system/R1-54-mame.md#how-time-advances
[s60-save]: ../../emulators/multi-system/R1-60-ares.md#save-states-rewind-and-run-ahead
[s60-time]: ../../emulators/multi-system/R1-60-ares.md#time-and-synchronisation
[s61-threads]: ../../emulators/multi-system/R1-61-mesen.md#threads
[s61-time]: ../../emulators/multi-system/R1-61-mesen.md#time-and-synchronisation
[s62-poor]: ../../emulators/multi-system/R1-62-jgenesis.md#what-works-poorly
[s62-time]: ../../emulators/multi-system/R1-62-jgenesis.md#time
[s67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[s67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#video-and-audio
[s67-dust-time]: ../../emulators/multi-system/R1-67-rust-emulators.md#time
[s67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#time-4
[s67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#time-3
[snes-timing]: https://snes.nesdev.org/wiki/Timing
[snes-tricky]: https://snes.nesdev.org/wiki/Tricky-to-emulate_games
[std-f64]: https://doc.rust-lang.org/stable/std/primitive.f64.html
[std-fnaddr]: https://doc.rust-lang.org/1.91.0/std/ptr/fn.fn_addr_eq.html
[std-hashmap]: https://doc.rust-lang.org/stable/std/collections/struct.HashMap.html
[std-heap]: https://doc.rust-lang.org/1.91.0/std/collections/struct.BinaryHeap.html
[ub-coro]: https://doc.rust-lang.org/beta/unstable-book/language-features/coroutines.html
[ub-gen]: https://doc.rust-lang.org/beta/unstable-book/language-features/gen-blocks.html
[wasm-props]: https://github.com/WebAssembly/proposals
[wasm-ss]: https://github.com/WebAssembly/stack-switching
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
