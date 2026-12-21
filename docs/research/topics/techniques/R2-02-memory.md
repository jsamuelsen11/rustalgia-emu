---
title: "Memory: buses, address maps, and fast access"
roadmap_item: R2-02
status: approved
date: 2026-12-02
---

# Memory: buses, address maps, and fast access

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the systems ask of a bus](#what-the-systems-ask-of-a-bus)
  - [How the studied emulators decode addresses](#how-the-studied-emulators-decode-addresses)
  - [Timing, open bus, and tool views](#timing-open-bus-and-tool-views)
  - [Mappers, coprocessors, and remapping](#mappers-coprocessors-and-remapping)
  - [Fast memory through host virtual memory](#fast-memory-through-host-virtual-memory)
  - [Host support, page size, and the address-space budget](#host-support-page-size-and-the-address-space-budget)
  - [Guest MMUs and code invalidation](#guest-mmus-and-code-invalidation)
  - [Ownership in Rust](#ownership-in-rust)
  - [Dispatch cost in Rust](#dispatch-cost-in-rust)
- [Options and trade-offs](#options-and-trade-offs)
  - [Handler tables per page with a slow path](#handler-tables-per-page-with-a-slow-path)
  - [A generated or matched decoder per system](#a-generated-or-matched-decoder-per-system)
  - [Host-virtual-memory fast memory](#host-virtual-memory-fast-memory)
  - [A framework of device objects](#a-framework-of-device-objects)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should model buses, address maps,
and fast memory access for systems from the 8-bit consoles to the sixth generation,
given that Rust forbids two live mutable paths to one value.

The answer is a two-level design for each system:
a software page table sends plain memory to host memory and marks every other page for a slow path,
and behind it sits a decoder written for that system, with mappers and coprocessors as enum variants.
Host virtual-memory tricks ("fastmem") are an optional layer above the page table, never the source of truth,
because every studied emulator that has them keeps a slower path beneath, and several hosts lack what the trick needs:
the web has no fault handler (inference), a 32-bit host has no room for the mirror,
and iOS needs an entitlement for the address space.

Two points matter most to Rustalgia.
The bus contract has to carry the access width, whether the access is real or a debugger's look, the bus master,
and the cost, because the systems differ most in these;
and ownership has to be settled before the first processor is written,
since one owner that lends a view for each step needs no unsafe code,
while ownership is the Rust projects' most frequent regret (inference in [`R1-91`][dev-imp]).

## Scope

- Question: how should Rustalgia model buses, address maps, and fast access across many systems,
  given Rust's ownership rules?
- Covered: 8-bit consoles to the sixth generation, home computers and arcade boards where they add a demand,
  and the host side of fast memory on Windows, macOS, Linux, Android, iOS, and the web.
  Processor execution and recompilers are left to [`R2-01`][ph2], scheduling to [`R2-03`][ph2],
  save states to [`R2-08`][ph2], crate and architecture patterns to [`R4-01`][n401],
  and the measurement of bus designs to the spike [`R5-04`][ph5].
- Sources: the approved notes listed under Sources, linked and not repeated; a claim that restates one keeps its marker.
  Outside sources were checked against the [register][reg] under [ADR 0006][adr6]:
  open-tier code at pinned commits in ares, Dolphin, SwanStation, PCSX2, PPSSPP, melonDS, Dynarmic
  (Azahar's fork),
  TetaNES, mooneye-gb, jgenesis, dust, rustboyadvance-ng, and MartyPC, described at the level of parts;
  open-tier references and maker documents
  (NESdev, SNESdev, Pan Docs, GBATEK, N64brew, Bauer, the Sinclair Wiki, Wikipedia, lxdream's notes,
  Dolphin's blog in a capture, MAME's documentation, Microsoft's API pages); "other"-tier documentation
  (Linux kernel, Apple, docs.rs);
  and, prose only and pending the register lines proposed with this note, the Rust reference, book,
  and standard library, the Miri README, and the moa author's blog.
  MAME's code is walled and Flycast and DuckStation are known only from their studies.
- How claims were checked: four evidence gatherers read the sources on 2026-12-02 and reported with pinpoints;
  this writer worked from their reports alone; three independent verifiers who saw only this note tested its claims;
  a fix pass fetched each disputed source again and applied the corrections.
  Nothing was built or run; costs are the sources' own figures or calculations.
- Hazard rule: skipped inside open files were SwanStation `src/core/bus.cpp` lines 215 to 249
  (a timing calculation whose comment credits the Nocash PlayStation specification, a tainted source, so not linked)
  and 625 to 646 (the BIOS region's access, not read beyond its heading); ares `ares/md/bus/inline.hpp` lines 5 and 6
  (a read from a stored boot-ROM image, seen, not described);
  MartyPC `crates/lib/marty_core/src/bus/mod.rs` lines 708 to 727 at `05c0d08`
  (ROM patch installation; the file was fetched whole, these lines not printed);
  GBATEK `gba.md` at `64b5087` lines 486 to 490
  (the map row for the system ROM);
  and the N64brew "RDRAM" page, revision 5529, beyond its first section and its lines on byte order.
  Closed or unopened paths near the files read, not examined: SwanStation `src/core/bios.*` and `dep/openbios`;
  mooneye-gb `core/src/hardware/bootrom.rs` and `core/src/config/bootrom.rs` (precaution);
  PPSSPP `Core/HLE` and `docs/VSHBootInvestigation.md`
  (by its name, about booting the PSP's system software);
  dust `core/src/cpu/hle_bios`; and Dolphin's replacement DSP ROM under `docs/dsp`.

## Findings

### What the systems ask of a bus

The demands differ by orders of magnitude between classes, and some sit inside a single system.
Each item gives the range across the systems and its sources.

- **Address space:** 16-bit on the NES and Game Boy, 24-bit on the SNES,
  32-bit on the GBA and the fifth and sixth generations, and up to 42-bit on the Switch
  ([NESdev][nes-map]; [Pan Docs][pandocs]; [`R1-01`][p01-mem]; [GBATEK][gbatek]; [`R1-04`][p04-mem]).
- **Decode unit:** from one byte (a Spectrum 128 port, NES registers) to 16 KiB DS blocks
  ([Sinclair Wiki][zx128], see below; [NESdev][nes-map]; [Rust study][s67-dust]).
- **Width rules:** GBA video memory ignores byte writes to sprite memory
  and duplicates them across the halfword in background and palette memory, and cartridge save RAM takes bytes only;
  the N64 and PS1 widen narrow I/O writes ([GBATEK][gbatek], "Writing 8bit Data to Video Memory"; [`R1-02`][p02-wait]).
- **Alignment and byte order:** the 68000 raises an address error on an odd word access ([`R1-01`][p01-mem]);
  the N64's memory chips are little-endian behind a big-endian RCP, which matters only
  for the chips' own registers ([N64brew][n64-rdram]).
- **Hidden bits:** N64 memory has a ninth bit per byte that only the renderer
  and video output use ([N64brew][n64-rdram]).
- **Reads with effects:** during DMA the NES's 2A03 repeats reads,
  and "these repeated reads are externally visible on any no-operation DMA cycle"
  ([NESdev DMA][nes-dma]); a read of the Spectrum 128's paging port can crash it ([Sinclair Wiki][zx128]).
- **Unmapped access:** open bus of five kinds
  (last value, decay, pull-ups, next fetch on the Genesis (lead), last video byte);
  on the N64 an unmapped read never completes and the CPU locks up
  ([`R1-01`][p01-open]; [Bauer][bauer]; [`R1-02`][p02-cache]).
- **Cost per access:** 6, 8, or 12 SNES master clocks by address and a fast-ROM setting; GBA cycles by region, width,
  and sequence ([SNESdev][snes-timing]; [GBATEK][gbatek]).
- **Other masters:** the C64's VIC-II accesses memory on every cycle; Amiga chipset DMA blocks the CPU in chip RAM only;
  Spectrum 128 contention differs by bank and by model ([Bauer][bauer]; [Wikipedia][amiga]; [Sinclair Wiki][zx128]).

Several of these break the idea of a page as one uniform thing (inference from the items above).
On the SNES the slow joypad registers sit among fast ones, so cost varies inside a page ([SNESdev][snes-timing]).
On the C64 a write to a ROM area changes the RAM beneath it,
so a read and a write to one address reach different devices,
and the VIC-II sees character ROM where the processor sees RAM, so each master needs its own map ([Bauer][bauer]).
N64 memory with the Expansion Pak carries 1 MiB of hidden bits beside its 8 MiB
(calculated: one bit for each byte), so a byte array alone cannot hold it ([N64brew][n64-rdram]).

Banking is an ordinary event on the 8-bit and 16-bit systems.
An NES cartridge sees nearly every processor access and supplies the reset vectors,
so a mapper either fixes a bank over the top of the space or repeats the vectors in every bank ([NESdev][nes-map]);
SNES boards differ in how the cartridge's address lines are wired, and coprocessors bring their own maps
([SNESdev][snes-map]; [`R1-01`][p01-mem]).
Game Boy controllers are driven by writes to the ROM area, and some map other hardware into the RAM window
([Pan Docs][pandocs]).
A Spectrum 128 pages eight RAM banks into four 16 KiB slots through a port ([Sinclair Wiki][zx128]).
The Sinclair Wiki claims in this section rest on a gatherer's reading of revision 2403;
the verifiers' and the fix pass's fetches of the page were refused (research log).

Two processors that share memory need tight agreement on time.
The Saturn's two SH-2s have no cache coherency ([`R1-02`][p02-cache]),
and Fighters Megamix crashes unless they are closely synchronised
([Saturn survey][f23-ymir]);
the DS runs two ARM processors at different clocks over shared work RAM
([`R1-02`][p02-clk]; [`R1-02`][p02-pool]);
the N64's signal processor loses or corrupts an access when both sides collide ([`R1-02`][p02-dma]).
DMA engines range from two units on the NES to ten channels with tag chains on the PS2,
and their registers are live state that games read during a transfer
([NESdev DMA][nes-dma]; [`R1-02`][p02-dma]; [`R1-03`][p03-mem]).
NES DMA timing depends on the instruction in flight, since it can halt the processor only on a read cycle
([NESdev DMA][nes-dma]).

Caches decide correctness on named games for the Saturn ([`R1-02`][p02-cache]), the 32X
([Sega survey][f22-hard]),
the PS1 ([DuckStation][s40-cpu]), and the PS2 ([`R1-03`][p03-ps2]), and by inference on the DS ([`R1-02`][p02-cache]);
Dolphin's progress report of April and May 2021 calls processor cache emulation "a huge performance problem",
handling the rare games by patching them ([GameCube survey][f17-hard]).
Address translation runs from fixed segments (N64, PS1; [`R1-02`][p02-cache]) through TLBs
(the PS2's 48 entries written by software, the Dreamcast's 64)
to none at all (PSP) ([`R1-03`][p03-mem]; the range is inference, as in [`R1-03`][p03-pat]).
Arcade boards span all of these: MAME's buses have 8 to 64 data bits, up to 32 address bits, and either byte order
([MAME study][s54-mem]).

### How the studied emulators decode addresses

The studies show five ways to turn an address into a device, often two in one emulator.

| Mechanism | Used by | Common path |
|---|---|---|
| Table or match on the top bits | SameBoy, mGBA, SkyEmu, melonDS, rustboyadvance-ng | an index, then a handler |
| Page table, null or flag for slow | Azahar, Panda3DS, dust, TetaNES, MartyPC, Mesen | one indexed load and a check |
| An entry for every address | Mesen's NES, ares's SNES | one or two loads, an indirect call |
| Ordered ranges or a switch | ares's N64 and Mega Drive, SwanStation, jgenesis | a chain of compares |
| A declared map in a framework | MAME | not stated; dispatch is cached |

Page sizes in the second row run from 256 bytes
(Mesen's Game Boy and PC Engine, calculated from 256 pointers over 64 KiB)
and 1 KiB (TetaNES) through 4 KiB (Azahar, Panda3DS) and 8 KiB (MartyPC) to 16 KiB (dust).

Sources by row: [SameBoy][s30-mem], [mGBA][s32-mem], [SkyEmu][s33-cpu], [melonDS][s34-mem], [Azahar][s36-mem],
[Panda3DS][s37-mem], [Mesen][s61-mem], the [Rust study][s67-cmp], and the outside reads below.
Azahar's own words for the page table's common case are "an indexed fetch and a check for NULL" ([Azahar][s36-mem]).

ares decodes the SNES's 24-bit space with one byte per address naming one of up to 255 handler pairs,
and a 32-bit offset per address; a write is two array loads and an indirect call,
and a read first undoes work RAM's mirror with a test and asks for a cheat
([`memory.hpp`][a-sfc-h], lines 24 to 52; [`inline.hpp`][a-sfc-inl], lines 26 to 35; observed).
Both tables have 16 Mi entries, so they take 16 MiB plus 64 MiB, 80 MiB for each machine
(calculated from the allocations in [`memory.cpp`][a-sfc-cpp], lines 22 and 23).
Other mirrors and partial decode are folded into the offset when a range is mapped,
so most mirrors cost nothing at access time
([`memory.cpp`][a-sfc-cpp], lines 33 to 79; observed; the cost is inference).

ares's Mega Drive bus is a chain of range tests, each with its own rule:
refresh waits on cartridge and work-RAM accesses, a cartridge range routed to the cartridge, Mega-CD,
or 32X by configuration, a Z80 window open only while the bus is granted, and mirrors folded by clearing address bits
([`md/bus/inline.hpp`][a-md], lines 1 to 63; observed).
Two cases are marked in comments as ones that ought to hang the machine,
and a third as one that ought to return the video chip's open bus; all three return another value instead
(lines 51 to 54), a known gap recorded in place.
Its N64 bus is an ordered chain of upper-bound comparisons, one device per range; when the recompiler is built in,
writes first invalidate compiled code for the range,
and cache-line bursts take a separate path that accepts only main memory and one arcade board's memory
([`n64/memory/bus.hpp`][a-n64], lines 1 to 80; observed).

SwanStation, the open fork of DuckStation, decodes a PlayStation access in two stages:
a switch on the top three address bits sorts the segments and tests the scratchpad,
then a range chain sends the physical address to one of about fifteen devices.
Every handler returns the cycle cost, so timing travels with dispatch
([`bus.cpp`][sw-bus], lines 1156 to 1262; observed).
Per-region access times at three widths are recomputed when the memory-control registers change and saved in states
(lines 83 to 87, 173, 191 to 195, 251 to 258, and 740 to 746; observed).

Dolphin dispatches device registers apart from main memory.
A register address becomes an index into six handler arrays, one per width and direction
([`MMIO.h`][d-mmio], lines 25 to 78 and 166 to 188; observed).
Each handler is one of a few declared kinds: a constant read, an ignored write,
a masked direct read or write of a host variable, a general call, or an invalid default that logs
([`MMIOHandlers.h`][d-mmio-hand], lines 29 to 86).
Because the kind is data, the x86-64 recompiler turns an access at a known address into a direct load for memory,
an immediate for a constant, a masked host load for a direct register, or a call
([`EmuCodeBlock.cpp`][d-emu], lines 213 to 235 and 446 to 465; observed).

MAME describes an address space as one bus that any device can own; a map is a static description of the decode,
with mirrors, masks, lanes, and views that switch sub-maps, and the last range declared wins an overlap
([MAME study][s54-mem]).
Its documentation lists "address bus decoding and dispatching with caching" without saying how the cache works
([MAME memory page][mame-mem], section 1).
Taps run on a range without replacing its handler and are dropped when a new handler is installed
(section 5.11; observed).
The study records that remapping often "can be slow" and that map state is rebuilt after a state load
([MAME study][s54-mem]).

### Timing, open bus, and tool views

Where the bus charges time decides how far accuracy can go. mGBA performs an instruction's accesses together
and adds cycles at the end, which its author says prevents interlacing concurrent operations;
its prefetch estimates were tuned and partly reverted ([mGBA][s32-poor]). melonDS charges one number per instruction,
the ceiling its study names ([melonDS][s34-cpu]). bsnes's processor calls a read, a write,
or an idle step once per bus cycle, and the system turns each into 6, 8, or 12 master clocks ([bsnes][s50-cpu]);
Mesen places the access itself at a fixed point inside the NES's 12-clock cycle ([Mesen][s61-time]).
SkyEmu's interpreter reports width, sequential flag, and internal cycles, and the system applies its wait tables,
so one interpreter serves an exact GBA and a coarse DS ([SkyEmu][s33-cpu]).

Open bus is per console and sometimes per source of the read:
SkyEmu returns one of at least three values depending on why the read missed: the latched bus word, the last BIOS word,
or a pattern made from the address ([SkyEmu][s33-cpu]).
MAME returns a fixed value per address space
([MAME memory page][mame-mem], section 4.2.2), which is not a latched last value (inference).
On the C64 the undriven bits are often the last byte the VIC-II read ([Bauer][bauer]),
so the open-bus value can come from another bus master (inference).

Tools need a view of the bus that does not disturb it. mGBA has a side-effect-free view and a patch that writes memory
but not I/O ([mGBA][s32-mem]); Mesen's debugger turns reads into looks that do not advance time ([Mesen][s61-dbg]);
in BizHawk, reading or writing one ported core's system-bus view can change memory while paused
and may desynchronise a movie ([BizHawk][s64-movie]).

### Mappers, coprocessors, and remapping

The Rust emulators put boards and coprocessors in enums.
TetaNES keeps cartridge memory in one allocation behind two tables of 1 KiB pages,
16 for the video side and 64 for the processor side; a board rewrites entries only on a register write
([`memory.rs`][t-mem], lines 1 to 22).
Its boards are an enum generated from one table, because board dispatch is on the hottest path,
and it removed nine traits that nothing was generic over ([TetaNES][s67-teta]). jgenesis dispatches mappers,
coprocessors, and add-ons by enum, never by trait object, in every file its study read ([jgenesis][s62-bus]).
In Mesen a SNES coprocessor is one object that is both a memory handler and a saved unit ([Mesen][s61-cop]).

SameBoy shows the cost of the other way: its mappers share one record and one routine that recomputes the banks,
and model differences are tests spread through the code ([SameBoy][s30-mem]);
its study recommends each mapper as one unit that yields the banks reads use ([SameBoy][s30-imp]).
Mesen's NES core has 296 files of cartridge mappers ([Mesen][s61-parts]),
so the mapper set is the largest closed set a bus must carry (inference).

### Fast memory through host virtual memory

Fast memory reserves a block of host address space laid out like the guest's map,
so that a guest address plus a base is a host address, and a plain host load or store does the access.
Pages that are not plain memory are left unbacked; an access there faults, and a handler sends it to the slow path.
Dolphin describes this for its 4 GiB views, with the view picked by the guest's data-translation bit
([`Memmap.cpp`][d-memmap-cpp], lines 190 to 219).

The published gain is large.
Dolphin's blog puts a fast access at as few as 2 host instructions against up to 1000 for a slow one,
and says memory checks defeat it ([Dolphin blog][dolphin-blog], 2016).
Outside emulation, Wasmtime reports guest programs measured up to twice as slow with fault-based traps turned off,
without naming the workload ([Wasmtime `Config`][wasmtime]); yuzu reported gains of "15-60%" by its own benchmarks
([Switch survey][f14-hard]).

The address-space cost is large too.
Dolphin surrounds its two 4 GiB views with 2 GiB guards,
because its x86-64 recompiler can add a signed 32-bit offset without wrapping the address
([`Memmap.cpp`][d-memmap-cpp], lines 203 to 219),
so it reserves 14 GiB (calculated: three guards of 2 GiB and two views of 4 GiB). melonDS reserves about 8 GiB per
console ([melonDS][s34-cpu]).

Three designs handle the fault:

1. Dolphin catches it, generates a trampoline to the slow path, and overwrites the faulting site ([Dolphin][s53-mem]);
   watchpoints remove the fast mapping of their pages ([`MMU.cpp`][d-mmu], lines 1614 and 1615).
2. PCSX2 records, for each fast access it emits, the host address, size, live registers, and operands.
   On a fault it patches the site, queues the block for recompilation,
   and remembers the guest instruction's address so the new block emits the slow form there;
   a fault it does not recognise goes to the next handler ([`vtlb.cpp`][p-vtlb], lines 1103 to 1144 and 1498 to 1535).
3. Dynarmic, the ARM recompiler that Azahar and Panda3DS use, offers its embedder three tiers: call-backs only;
   a page table whose null entries fall back to the call-backs; and a 4 GiB fast-memory base whose faults fall back too,
   with an option to recompile a faulting block without it ([`config.h`][dy-config], lines 153 to 198).
   Exclusive accesses can optionally go through fast memory, an option off by default;
   on x86-64 they then rely on compare-and-exchange, which "may not provide fully accurate emulation" (same lines).

PPSSPP uses the same mechanism for a different job.
The PSP has no TLB ([`R1-03`][p03-psp]);
a fault inside PSP memory "(likely) means it was a guest executable that did the bad access",
and if the user chose to ignore bad accesses, the handler steps over the host instruction,
capped per frame so that a looping guest cannot stall Android past its not-responding limit
([`MemFault.cpp`][pp-fault], lines 78 to 80, 186 to 226, and 330 to 345).

### Host support, page size, and the address-space budget

Each host exposes faults differently.
Dolphin's handler file serves Windows through a vectored exception handler,
macOS through a Mach exception port per emulation thread, and Linux, Android,
and BSD through a signal handler on an alternate stack that restores and re-raises the previous handler
when the fault is not its own; a build with no recompiler installs nothing
([`MemTools.cpp`][d-memtools], lines 45 to 366).
melonDS turns fast memory off on Apple systems and OpenBSD, needs Windows 10's placeholder reservations,
and accepts only 4 KiB or 16 KiB host pages
([`ARMJIT_Memory.cpp`][m-jitmem], lines 743 to 766; [`ARMJIT_Memory.h`][m-jitmem-h], lines 53 and 54);
Microsoft documents that placeholders let a reservation be split, overlaid, and remapped ([VirtualAlloc2][ms-va2]).
PPSSPP masks addresses instead of mirroring on 32-bit hosts, UWP, address-sanitiser builds, iOS, and Emscripten
([`MemMap.h`][pp-memmap], lines 93 to 97).

Apple silicon adds two costs: a thread cannot write and run one region at the same time,
so a patch needs a permission switch, and instruction caches are not coherent with data caches,
so patched code needs a cache flush ([Apple, JIT porting][apple-jit]; the cost is inference). iOS needs an entitlement
for an extended address space ([Apple, entitlement][apple-eva]).
A WebAssembly host has neither a fault handler nor a second mapping of one memory
(inference; Play has no page protection on its web build, [Play][s43-cpu]).

The budget is set by the host's address space (calculated from the figures cited):

- A 32-bit host cannot hold a 4 GiB mirror at all.
- AArch64 Linux with 4 KiB pages gives 39-bit (512 GiB) or 48-bit user spaces
  ([kernel docs][k-arm64]);
  Dolphin's 14 GiB arena plus its lazily committed 64 GiB block table ([Dolphin][s53-mem]) is 78 GiB,
  about 15 % of a 39-bit space.
  That many Android phones use the 39-bit layout is from memory.
- A Switch title with a 39-bit space ([`R1-04`][p04-mem]) cannot be mirrored one to one on a 39-bit host;
  on x86-64 Linux with about 128 TiB of user space ([kernel docs][k-x86]) it fits 256 times.
- A flat page table over a 32-bit space has 2^20 entries at 4 KiB (8 MiB at 8 bytes each) or 2^18 at 16 KiB
  (2 MiB); over the SNES's 24-bit space, 4,096 entries at 4 KiB.

Host pages larger than the guest's break the one-to-one mapping.
Dolphin classifies the host page size at run time and combines guest pages into larger host pages where it can
([`Memmap.cpp`][d-memmap-cpp], lines 49 to 57; [`Memmap.h`][d-memmap-h], lines 168 to 176 and 281 to 285);
PCSX2 maps a host page fast only when every guest page inside it is contiguous and aligned
([`vtlb.cpp`][p-vtlb], lines 811 to 860).
On 16 KiB hosts, such as Apple silicon (from memory), any 4 KiB guest page outside such a group stays slow
(inference from both files).

### Guest MMUs and code invalidation

A guest MMU multiplies the work.
Dolphin mirrors cached BAT ranges and pages mapped by the guest's page table into its logical view,
keeps a copy of the guest table updated on the guest's own invalidations,
and saves that copy in states for deterministic recordings
([`MMU.cpp`][d-mmu], lines 77 to 80, 1292 to 1297, 1381 to 1392, 1957 to 1959).
Uncached ranges get no fast mapping, because some of their quirks cannot be emulated by fast accesses (same file).
Dynamic BATs let the last GameCube game boot, and the blog says games without MMU use should vary by less than 1 %
([Dolphin blog][dolphin-blog]).
PCSX2 unmaps and remaps pages on each write to the PS2's 48-entry TLB
([`COP0.cpp`][p-cop0], lines 227 to 335 and 421 to 455),
and ares searches the N64's TLB in software on each mapped access, with no host mapping in the file read
([`tlb.cpp`][a-tlb], lines 1 to 41).
For the Dreamcast, lxdream's 0.9.1 notes call MMU translation "painfully slow to the point of unusability"
([lxdream 0.9.1][lxdream]; released 2009-06-29 by [the Saturn and Dreamcast survey][f23-lx]),
and Flycast runs full MMU emulation as a separate mode for Windows CE games ([Flycast][s52-cpu]).

Page protection also invalidates compiled code.
PCSX2's fault handler first asks whether a write hit a page protected because it holds compiled code;
if so it clears that page's blocks and continues ([`vtlb.cpp`][p-vtlb], lines 1497 to 1535).
Because any host write faults there, DMA and interpreter writes invalidate code with no separate hook (inference).
Many games mix code and data in one 4 KiB page, so such pages fall back to comparing code (lines 1389 to 1406).
Azahar sends pages the renderer has cached to a slow path that flushes or invalidates them ([Azahar][s36-mem]),
the page-attribute form of the coherence that [`R1-04`][p04-coh] describes.

### Ownership in Rust

The Rust emulators show eight ways to let a processor reach devices.
The first five keep a single mutable path at a time;
the last three alias mutable state through raw pointers or counted handles (inference from the files named).

| Pattern | Example | Unsafe keyword | Source |
|---|---|---|---|
| Processor written on the owning machine | TetaNES | 0 in the file | [`cpu.rs`][t-cpu], lines 1 to 8 |
| Registers-only processor, generic context | mooneye-gb | 0 in the file | [`cpu.rs`][mo-cpu], lines 30 to 121 |
| Borrows gathered into a view per step | jgenesis SNES | not counted | [`api.rs`][j-snes], lines 130 to 330 |
| Owning bus lending a short view | jgenesis NES | not counted | [`api.rs`][j-nes], lines 150 to 176 |
| Device taken from a slot and put back | MartyPC | 0 in two files | [`io.rs`][ma-io], lines 236 to 275 |
| Raw pointers behind a lifetime guard | jgenesis 32X | 3, all commented | [`bus.rs`][j-32x], lines 65 to 300 |
| Raw host pointers per 16 KiB page | dust | 8, no comments | [`access.rs`][du-access]; [`ptrs.rs`][du-ptrs] |
| Counted handles, unchecked mutation | rustboyadvance-ng | behind safe calls | [`lib.rs`][rb-utils], 131 to 206 |

The counts are of the keyword in the files named, counted by the gatherer;
the MartyPC count covers [`bus/mod.rs`][ma-bus] and `io.rs`.
In the 32X file every one of the three has a safety comment,
and in dust none of the eight does. mooneye-gb's processor tests run it against a flat test machine with no video,
audio, or cartridge ([`test.rs`][mo-test], lines 44 to 103), so the context pattern also gives test doubles.
MartyPC's comment says the ownership tree avoids checked cells for devices ([MartyPC][s67-marty]);
while a device is out of its slot the bus cannot reach it, so a call that leads back to that device is not resolved
(inference from [`io.rs`][ma-io]).

The 32X case is the one safe borrows cannot express: in the middle of one SH-2's access,
the other SH-2 runs against the same bus until it catches up
([`bus.rs`][j-32x], lines 278 to 300; observed).
jgenesis runs those crates under Miri in CI, because the bus uses raw pointers to avoid lifetime parameters
([`run-miri-tests.sh`][j-miri], lines 14 to 16; [`rust.yml`][j-ci], lines 63 to 79).

The language rules decide which of these are sound.
The Rust reference makes two live mutable references to one value undefined behaviour,
including through the unsafe cell, and says "The exact aliasing rules are not determined yet"
([interior mutability][ref-im]; [undefined behaviour][ref-ub]).
The standard library calls interior mutability a last resort ([`std::cell`][std-cell]).
By those rules, cloning rustboyadvance-ng's handle and dereferencing both clones mutably is undefined behaviour,
with no unsafe keyword at the call site (inference).
An outside report on the same file's raw-pointer wrapper, open since 2024-12-10,
says a public constructor lets safe code dereference null,
and the author answered that the type is meant only for the project ([issue 177][rb-177]).
For dust, whether later borrows invalidate its stored pointers depends on rules not yet settled,
and no Miri run is recorded ([Rust study][s67-dust]; inference).
Miri finds undefined behaviour only in the runs it executes and cannot reach most platform calls
([Miri README][miri]), so a clean run is necessary, not sufficient.
The Rust projects' most frequent regret is ownership, in rustboyadvance-ng and MartyPC,
with jgenesis's raw pointers for the 32X beside them ([`R1-91`][dev-reg]; inference there, from its regrets table).

### Dispatch cost in Rust

A trait-object call is looked up at run time and blocks inlining,
while generics are compiled once per type with no run-time cost
([Rust book, trait objects][book-dyn]; [Rust book, generics][book-gen]).
The enum_dispatch crate's own micro-benchmark, on one desktop processor,
puts an enum at 471,740 ns per iteration against 2,131,736 ns for a boxed trait object, about 4.5 times faster
(calculated from [its documentation][enum-disp]);
it is not an emulator measurement. moa places devices in counted boxes of trait objects, checked at run time,
for flexible machine configuration; its author writes that the penalties "are marginal relative to the decode
and execution times of each instruction", gives no figure, and does not aim for speed
([moa post][moa], "Box It Up").
dust selects the pointer table and the tightly coupled memory check by an access-kind type parameter,
and its watchpoint checks by a build feature, and jgenesis makes the access size a const parameter,
so both are resolved at compile time
([`access.rs`][du-access], lines 64 to 118; [`bus.rs`][j-32x]; [jgenesis][s62-rust]);
the cost is a compiled copy per kind (inference, from [Rust book, generics][book-gen]).
The Rust emulators of the studies, where the evidence shows it
(not for gopher64), keep trait objects off the processor-to-memory path ([Rust study][s67-cmp]).

## Options and trade-offs

The four options differ in where decode happens and what it costs.
Ownership is a separate choice, settled under the recommendation, because every option needs it.

### Handler tables per page with a slow path

- **What:** a flat table per bus master, one entry per page
  (1 KiB to 16 KiB by system),
  holding an offset into host memory or a flag; plain memory is read from the table,
  and everything else goes to a slow path that decodes devices.
  Watchpoints, cached video pages, and code invalidation clear a page's entry.
- **Costs:** pages smaller than a device's decode need the slow path anyway
  (SNES joypad registers, Spectrum ports);
  a 32-bit space at 4 KiB takes 2^20 entries; every remap rewrites entries, which banked systems do often.
- **Gains:** one indexed load and a check on the common path; a single trap for debugger and invalidation;
  works on every host, the web and iOS included (inference); TetaNES shows it needs no unsafe code
  ([`memory.rs`][t-mem]).
- **Used by:** Azahar, Panda3DS, dust, TetaNES, MartyPC, Mesen, PCSX2's virtual TLB, and Dynarmic's middle tier
  ([Azahar][s36-mem]; [Panda3DS][s37-mem]; [Rust study][s67-cmp]; [PCSX2][s42-cpu]; [`config.h`][dy-config]).

### A generated or matched decoder per system

- **What:** each system's decode written as a match on address bits or ordered ranges, or generated from a declared map,
  with mirrors folded at build or map time, and each handler returning its cost.
- **Costs:** a compare chain grows with the device count; a per-address table such as ares's SNES costs 80 MiB;
  each system's decoder is its own code.
- **Gains:** fits demands a page cannot carry: cost per register, side-effecting reads,
  reads and writes to different devices, per-master maps; timing travels with dispatch
  ([`bus.cpp`][sw-bus]; [`md/bus/inline.hpp`][a-md]).
- **Used by:** SwanStation, ares (all three systems read), jgenesis, mGBA, SkyEmu, melonDS, and rustboyadvance-ng.

### Host-virtual-memory fast memory

- **What:** a mirrored reservation of the guest's 32-bit space,
  with device pages left unbacked so they fault to the slow path, and compiled code patched on the first fault.
- **Costs:** process-wide fault handling in three host interfaces; 8 to 14 GiB of address space
  (78 GiB for Dolphin with its recompiler's block table);
  page-size coupling on 16 KiB hosts; patching costs a permission switch and a cache flush on Apple silicon;
  absent on 32-bit hosts, the web, and parts of iOS; useful mainly with a recompiler ([`MemTools.cpp`][d-memtools]).
- **Gains:** as few as 2 host instructions per access on a hit, against up to 1000 on the slow path
  ([Dolphin blog][dolphin-blog]);
  host page protection, which the same fault handler serves, invalidates code for every writer
  (inference from [`vtlb.cpp`][p-vtlb]).
- **Used by:** Dolphin, PCSX2, melonDS, PPSSPP, Panda3DS (optional), SwanStation, and DuckStation,
  each above a slower path ([Dolphin][s53-mem]; [PCSX2][s42-cpu]; [melonDS][s34-cpu]; [SwanStation][s40-swan];
  [DuckStation][s40-cpu]).

### A framework of device objects

- **What:** every chip and board a device object that owns or joins address spaces;
  a machine is assembled from declared maps, mirrors, views, and taps.
- **Costs:** remapping can be slow and map state is outside saved state
  ([MAME study][s54-mem]);
  in Rust, heterogeneous devices push towards trait objects,
  about 4.5 times slower than an enum on one crate's micro-benchmark, and counted, checked cells
  ([enum_dispatch][enum-disp]; [moa post][moa]).
- **Gains:** a board is a description, so breadth comes cheaply; a device can appear many times in one machine
  ([MAME study][s54-dev]).
- **Used by:** MAME and moa.

### Recommendation

The evidence favours the first two together for every class from 8-bit to sixth generation:
a page table per bus master for plain memory and as the debugger and invalidation trap,
with a decoder for each system behind it, devices and boards as enum variants, and every handler returning its cost;
host fast memory is a later, optional layer for 32-bit guests with recompilers
(such as GameCube, PS1, PS2, PSP, DS, and 3DS), with the page table still authoritative, as Dynarmic's tiers arrange it.
The reasons are that the page table serves plain memory on every host,
the decoder carries the per-register costs and side effects a page cannot, fast memory is absent on some hosts,
and the device framework buys arcade breadth the consoles do not need at a cost in speed and saved state
(inference from the options above).

Before the first core, the owner decides four things:

1. The bus contract's fields: width, real access or debugger look, bus master, sequential flag, and the returned cost.
2. Ownership: one owner that lends each processor a cycle-sized context for each step, with no shared handles,
   and the shape for two processors on one bus (an event-driven scheduler or jgenesis's guarded pointers under Miri).
3. The page unit: chosen per system, with host page size read at run time.
4. Whether unsafe code is allowed on the memory path at all, and if so the invariant and Miri requirement it carries.

The owner decides.

## Implications for Rustalgia

- **The processor interface of [`R2-01`][ph2] carries the bus contract.**
  The fields in the recommendation's first item, and an interpreter that does each access as a timed step,
  follow from the systems' demands and from mGBA's and melonDS's limits ([Timing](#timing-open-bus-and-tool-views)).
  Dolphin's declared handler kinds are what a later recompiler needs to inline device accesses.
- **Cost returned with dispatch feeds [`R2-03`][ph2].**
  SwanStation, ares, and the SNES and GBA rules make cost a function of address, width, sequence, and other masters,
  not a per-page constant; two processors on one bus
  (32X, Saturn, DS)
  need a catch-up shape that does not run one processor inside another's access,
  or a guarded exception to the borrow rules.
- **Ownership and dispatch feed [`R4-01`][n401].**
  A context generic over a cycle-sized bus, views assembled per step, enums for closed sets,
  and access kinds as type parameters give static dispatch
  ([Dispatch cost](#dispatch-cost-in-rust));
  the single owner and the generic context give test doubles with no unsafe code ([Ownership](#ownership-in-rust)).
  The policy on unsafe code and Miri in CI belongs to [`R4-13`][n413], likely as an ADR.
- **The spike [`R5-04`][ph5] measures three designs on one core:** a safe offset page table, a raw-pointer page table,
  and a matched decoder, all with a single owner, to put a number on the bounds checks and the pointer table.
- **Fast memory is a host module for [phase 3][ph3]:** one contract per host that answers patched, invalidated,
  or not mine, chaining the previous handler, and designed for 16 KiB pages from the start
  ([Host support](#host-support-page-size-and-the-address-space-budget)).
- **Map state is saved or rebuilt, a choice for [`R2-08`][ph2]:** SwanStation saves its access times
  and Dolphin its page-table copy with the devices, while MAME rebuilds its maps from saved device state after a load.

## Open questions

- How much do bounds checks cost on a safe offset page table against raw pointers, on the hosts Rustalgia targets?
  The spike [`R5-04`][ph5] can measure it.
- Does the Rust standard library install its own handler for stack overflow on Unix hosts
  (from memory), and does a fast-memory handler that chains to the previous one, as Dolphin's does, leave it working?
  Reading the standard library's source answers it, once `rust-lang/rust` has the register line proposed with this note
  (walled until then); the fast-memory host module of [phase 3][ph3] needs the answer.

## Sources

All sources were read on 2026-12-02.
Repository files are pinned to the commit examined.

- Open-tier code: ares at `1875ec6`, [`sfc/memory/memory.hpp`][a-sfc-h], [`memory.cpp`][a-sfc-cpp],
  [`inline.hpp`][a-sfc-inl], [`md/bus/inline.hpp`][a-md], [`n64/memory/bus.hpp`][a-n64], [`n64/cpu/tlb.cpp`][a-tlb];
  Dolphin at `44a1e00`, [`MMIO.h`][d-mmio], [`MMIOHandlers.h`][d-mmio-hand], [`EmuCodeBlock.cpp`][d-emu],
  [`Memmap.cpp`][d-memmap-cpp], [`Memmap.h`][d-memmap-h], [`MMU.cpp`][d-mmu], [`MemTools.cpp`][d-memtools];
  SwanStation at `631f0fb`, [`bus.cpp`][sw-bus]; PCSX2 at `c8e5f56`, [`vtlb.cpp`][p-vtlb], [`COP0.cpp`][p-cop0];
  PPSSPP at `1cd06ff`, [`MemFault.cpp`][pp-fault], [`MemMap.h`][pp-memmap]; melonDS at `ff97252`,
  [`ARMJIT_Memory.cpp`][m-jitmem], [`ARMJIT_Memory.h`][m-jitmem-h]; Dynarmic
  (Azahar's fork) at `a466015`, [`config.h`][dy-config].
- Open-tier Rust code: TetaNES at `f90064a`, [`memory.rs`][t-mem], [`cpu.rs`][t-cpu]; mooneye-gb at `3856dcb`
  (2022-05-09), [`cpu.rs`][mo-cpu], [`test.rs`][mo-test]; jgenesis at `4f20192`, [`s32x-core/src/bus.rs`][j-32x],
  [`snes-core/src/api.rs`][j-snes], [`nes-core/src/api.rs`][j-nes], [`run-miri-tests.sh`][j-miri], [`rust.yml`][j-ci];
  dust at `76d79f2`, [`access.rs`][du-access], [`ptrs.rs`][du-ptrs]; rustboyadvance-ng at `1d7ff23`,
  [`utils/src/lib.rs`][rb-utils], and [issue 177][rb-177] with its comments to 2025-01-22; MartyPC at `05c0d08`,
  [`bus/mod.rs`][ma-bus], [`bus/io.rs`][ma-io].
- Hardware references: NESdev, ["CPU memory map"][nes-map] (revision 24447) and ["DMA"][nes-dma]
  (revision 23450);
  SNESdev, ["Memory map"][snes-map] (revision 1504) and ["Timing"][snes-timing]
  (revision 1467);
  [Pan Docs, `Memory_Map.md`][pandocs] at `f5cfcbc`; [GBATEK, `gba.md`][gbatek]
  (mGBA's copy)
  at `64b5087`; N64brew, ["RDRAM"][n64-rdram]
  (revision 5529, 2024-12-15);
  Bauer, ["The MOS 6567/6569 video controller (VIC-II)"][bauer]
  (undated text);
  Sinclair Wiki, ["ZX Spectrum 128"][zx128] (revision 2403, 2024-03-10); Wikipedia, ["Amiga Chip RAM"][amiga]
  (revision 1329168361).
- Emulator prose: Dolphin blog, ["Booting the Final GameCube Game"][dolphin-blog], 2016-09-06,
  capture of 2026-11-16 02:24:04; [lxdream 0.9.1 release notes][lxdream] (2009); MAME Documentation 0.289,
  ["Emulated system memory and address spaces management"][mame-mem]; ["Making a 68000 Emulator in Rust"][moa],
  November 2021, by moa's author.
- Platform documentation: Linux kernel,
  ["Memory Layout on AArch64 Linux"][k-arm64] (7.4.0-rc5) and ["x86_64 memory map"][k-x86]; Microsoft Learn,
  ["VirtualAlloc2 function"][ms-va2] (2025-08-08); Apple,
  the guide to [porting JIT compilers to Apple silicon][apple-jit]
  (its title spells out JIT)
  and the ["Extended Virtual Addressing entitlement"][apple-eva]
  (both undated); [Wasmtime 51.0.0 `Config`][wasmtime] on docs.rs.
- Rust documentation: the Rust Reference, ["Interior mutability"][ref-im] and ["Behavior considered undefined"][ref-ub];
  [`std::cell`][std-cell] (std 1.100.1); The Rust Programming Language,
  ["Using trait objects"][book-dyn] and ["Generic data types"][book-gen]; the [Miri README][miri]
  (default branch, unpinned: the guard blocked the call for its head commit, research log);
  [enum_dispatch 0.3.13][enum-disp].
- This repository, each note as linked in the text: the primers [`R1-01`][p01-mem] to [`R1-04`][p04-mem];
  the family surveys [`R1-14`][f14-hard], [`R1-17`][f17-hard], [`R1-22`][f22-hard], and [`R1-23`][f23-ymir];
  the emulator studies of SameBoy, mGBA, SkyEmu, melonDS, Azahar, Panda3DS, DuckStation
  (with SwanStation),
  PCSX2, Play, bsnes, Flycast, Dolphin, MAME, Mesen, jgenesis, BizHawk, and the Rust emulators
  ([`R1-30`][s30-mem] to [`R1-67`][s67-cmp]);
  the syntheses [`R1-90`][map] and [`R1-91`][dev]; [ADR 0006][adr6], the [research roadmap][ph2],
  and the [register][reg].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[map]: ../synthesis/R1-90-functional-area-map.md#what-the-multi-system-emulators-share-and-what-they-never-share
[dev]: ../synthesis/R1-91-development-patterns.md#what-the-six-rust-emulators-add
[dev-reg]: ../synthesis/R1-91-development-patterns.md#regrets-and-their-lessons
[dev-imp]: ../synthesis/R1-91-development-patterns.md#implications-for-rustalgia
[p01-mem]: ../systems/overview/R1-01-primer-8-and-16-bit.md#memory-buses-and-cartridges
[p01-open]: ../systems/overview/R1-01-primer-8-and-16-bit.md#open-bus-and-mirrors
[p02-cache]: ../systems/overview/R1-02-primer-32-and-64-bit.md#caches-and-segments
[p02-wait]: ../systems/overview/R1-02-primer-32-and-64-bit.md#buses-and-wait-states
[p02-pool]: ../systems/overview/R1-02-primer-32-and-64-bit.md#one-pool-or-several
[p02-dma]: ../systems/overview/R1-02-primer-32-and-64-bit.md#dma
[p02-clk]: ../systems/overview/R1-02-primer-32-and-64-bit.md#clocks-and-frames
[p03-mem]: ../systems/overview/R1-03-primer-sixth-generation.md#memory-buses-and-storage
[p03-pat]: ../systems/overview/R1-03-primer-sixth-generation.md#patterns
[p03-ps2]: ../systems/overview/R1-03-primer-sixth-generation.md#playstation-2-emotion-engine-vector-units-io-processor
[p03-psp]: ../systems/overview/R1-03-primer-sixth-generation.md#psp-and-vita-1
[p04-mem]: ../systems/overview/R1-04-primer-modern.md#memory-and-storage
[p04-coh]: ../systems/overview/R1-04-primer-modern.md#coherence-between-cpu-and-gpu-memory
[f14-hard]: ../systems/nintendo/R1-14-nintendo-switch-family.md#how-hard-the-family-is-to-emulate
[f17-hard]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#what-makes-the-family-hard
[f22-hard]: ../systems/sega/R1-22-sega-8-and-16-bit-family.md#how-hard-the-family-is-to-emulate
[f23-ymir]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-ymir
[f23-lx]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#the-emulators-compared
[s30-mem]: ../../emulators/nintendo/R1-30-sameboy.md#processor-memory-and-models
[s30-imp]: ../../emulators/nintendo/R1-30-sameboy.md#implications-for-rustalgia
[s32-mem]: ../../emulators/nintendo/R1-32-mgba.md#memory-and-cartridge-hardware
[s32-poor]: ../../emulators/nintendo/R1-32-mgba.md#what-works-poorly
[s33-cpu]: ../../emulators/nintendo/R1-33-skyemu.md#processor-execution
[s34-cpu]: ../../emulators/nintendo/R1-34-melonds.md#processor-execution-and-its-cost-model
[s34-mem]: ../../emulators/nintendo/R1-34-melonds.md#memory-map-cartridges-and-dsi
[s36-mem]: ../../emulators/nintendo/R1-36-azahar.md#memory
[s37-mem]: ../../emulators/nintendo/R1-37-panda3ds.md#processor-and-memory
[s40-swan]: ../../emulators/sony/R1-40-duckstation.md#comparison-swanstation-the-older-structure
[s40-cpu]: ../../emulators/sony/R1-40-duckstation.md#how-the-processor-is-executed
[s42-cpu]: ../../emulators/sony/R1-42-pcsx2.md#processor-execution
[s43-cpu]: ../../emulators/sony/R1-43-play.md#processor-execution
[s50-cpu]: ../../emulators/nintendo/R1-50-bsnes.md#processor-execution
[s52-cpu]: ../../emulators/sega/R1-52-flycast.md#how-the-processors-are-executed
[s53-mem]: ../../emulators/nintendo/R1-53-dolphin.md#processor-and-memory
[s54-mem]: ../../emulators/multi-system/R1-54-mame.md#memory
[s54-dev]: ../../emulators/multi-system/R1-54-mame.md#parts-and-the-device-model
[s61-mem]: ../../emulators/multi-system/R1-61-mesen.md#processors-and-memory
[s61-parts]: ../../emulators/multi-system/R1-61-mesen.md#parts-and-the-console-contract
[s61-time]: ../../emulators/multi-system/R1-61-mesen.md#time-and-synchronisation
[s61-cop]: ../../emulators/multi-system/R1-61-mesen.md#coprocessors-and-firmware
[s61-dbg]: ../../emulators/multi-system/R1-61-mesen.md#the-debugger
[s62-bus]: ../../emulators/multi-system/R1-62-jgenesis.md#processors-and-buses
[s62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[s64-movie]: ../../emulators/multi-system/R1-64-bizhawk.md#input-movies-and-determinism
[s67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#dust
[s67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[s67-marty]: ../../emulators/multi-system/R1-67-rust-emulators.md#martypc
[s67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[a-sfc-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/memory/memory.hpp
[a-sfc-cpp]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/memory/memory.cpp
[a-sfc-inl]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/memory/inline.hpp
[a-md]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/md/bus/inline.hpp
[a-n64]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/memory/bus.hpp
[a-tlb]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/n64/cpu/tlb.cpp
[d-mmio]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/MMIO.h
[d-mmio-hand]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/MMIOHandlers.h
[d-emu]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/Jit64Common/EmuCodeBlock.cpp
[d-memmap-cpp]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/Memmap.cpp
[d-memmap-h]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/HW/Memmap.h
[d-mmu]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/PowerPC/MMU.cpp
[d-memtools]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/MemTools.cpp
[sw-bus]: https://github.com/libretro/swanstation/blob/631f0fb31b809e0f889d7c551fe695788e39c1d3/src/core/bus.cpp
[p-vtlb]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/vtlb.cpp
[p-cop0]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/COP0.cpp
[pp-fault]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/MemFault.cpp
[pp-memmap]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/MemMap.h
[m-jitmem]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/ARMJIT_Memory.cpp
[m-jitmem-h]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/ARMJIT_Memory.h
[dy-config]: https://github.com/azahar-emu/dynarmic/blob/a46601580d5512d324104f985b5f0209dc980ddc/src/dynarmic/interface/A32/config.h
[t-mem]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/memory.rs
[t-cpu]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/cpu.rs
[mo-cpu]: https://github.com/gekkio/mooneye-gb/blob/3856dcbca82a7d32bd438cc92fd9693f868e2e23/core/src/cpu.rs
[mo-test]: https://github.com/gekkio/mooneye-gb/blob/3856dcbca82a7d32bd438cc92fd9693f868e2e23/core/src/cpu/test.rs
[j-32x]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/s32x-core/src/bus.rs
[j-snes]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-core/src/api.rs
[j-nes]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/nes-core/src/api.rs
[j-miri]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/scripts/run-miri-tests.sh
[j-ci]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/.github/workflows/rust.yml
[du-access]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/arm9/bus/access.rs
[du-ptrs]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/cpu/arm9/bus/ptrs.rs
[rb-utils]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/utils/src/lib.rs
[rb-177]: https://github.com/michelhe/rustboyadvance-ng/issues/177
[ma-bus]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/bus/mod.rs
[ma-io]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/bus/io.rs
[nes-map]: https://www.nesdev.org/wiki/CPU_memory_map
[nes-dma]: https://www.nesdev.org/wiki/DMA
[snes-map]: https://snes.nesdev.org/wiki/Memory_map
[snes-timing]: https://snes.nesdev.org/wiki/Timing
[pandocs]: https://github.com/gbdev/pandocs/blob/f5cfcbcab91c4b16b0e7c0988b9dcdfc461c46f2/src/Memory_Map.md
[gbatek]: https://github.com/mgba-emu/gbatek/blob/64b5087aa45cd0187b8b239d77e54ee5eb2917d1/gba.md
[n64-rdram]: https://n64brew.dev/wiki/RDRAM
[bauer]: https://cebix.net/VIC-Article.txt
[zx128]: https://sinclair.wiki.zxnet.co.uk/wiki/ZX_Spectrum_128
[amiga]: https://en.wikipedia.org/wiki/Amiga_Chip_RAM
[dolphin-blog]: https://web.archive.org/web/20261116022404/https://dolphin-emu.org/blog/2016/09/06/booting-the-final-gc-game/
[lxdream]: https://www.lxdream.org/0_9_1-notes.php
[mame-mem]: https://docs.mamedev.org/techspecs/memory.html
[moa]: https://jabberwocky.ca/posts/2021-11-making_an_emulator.html
[k-arm64]: https://docs.kernel.org/arch/arm64/memory.html
[k-x86]: https://docs.kernel.org/arch/x86/x86_64/mm.html
[ms-va2]: https://learn.microsoft.com/en-us/windows/win32/api/memoryapi/nf-memoryapi-virtualalloc2
[apple-jit]: https://developer.apple.com/documentation/apple-silicon/porting-just-in-time-compilers-to-apple-silicon
[apple-eva]: https://developer.apple.com/documentation/bundleresources/entitlements/com.apple.developer.kernel.extended-virtual-addressing
[wasmtime]: https://docs.rs/wasmtime/51.0.0/wasmtime/struct.Config.html
[ref-im]: https://doc.rust-lang.org/reference/interior-mutability.html
[ref-ub]: https://doc.rust-lang.org/reference/behavior-considered-undefined.html
[std-cell]: https://doc.rust-lang.org/std/cell/index.html
[book-dyn]: https://doc.rust-lang.org/book/ch18-02-trait-objects.html
[book-gen]: https://doc.rust-lang.org/book/ch10-01-syntax.html
[miri]: https://github.com/rust-lang/miri
[enum-disp]: https://docs.rs/enum_dispatch/0.3.13/enum_dispatch/
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
