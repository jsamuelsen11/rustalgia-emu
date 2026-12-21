---
title: Save states, determinism, rewind, and run-ahead
roadmap_item: R2-08
status: approved
date: 2026-12-02
---

# Save states, determinism, rewind, and run-ahead

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the notes already record](#what-the-notes-already-record)
  - [Formats, and how long their states last](#formats-and-how-long-their-states-last)
  - [Rust encodings and their limits](#rust-encodings-and-their-limits)
  - [Snapshots in memory: clone or serialise](#snapshots-in-memory-clone-or-serialise)
  - [Rewind](#rewind)
  - [Run-ahead](#run-ahead)
  - [What breaks determinism](#what-breaks-determinism)
  - [How determinism is tested](#how-determinism-is-tested)
- [Options and trade-offs](#options-and-trade-offs)
  - [Positional binary of live types](#positional-binary-of-live-types)
  - [Versioned positional records with conversion on load](#versioned-positional-records-with-conversion-on-load)
  - [Keyed, self-describing format with versions and migrations](#keyed-self-describing-format-with-versions-and-migrations)
  - [Fast in-memory snapshot plus a durable keyed format](#fast-in-memory-snapshot-plus-a-durable-keyed-format)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should save state so that save states, rewind, run-ahead, replays, and netplay all work,
and so that a save state written by one release still loads in the next.

The evidence points to two capture paths: a clone in memory of a core that owns all its state, never written to disk,
for rewind, run-ahead, and rollback; and a durable file format with field names, its own format version,
and a conversion step for each older version, for save states and replays.
Formats whose version must match exactly invalidate every older state on each change,
and Dolphin and PCSX2 do so about ten to fifteen times a year.

Determinism has to be a property of the first core, not a mode switched on later: host time, host randomness,
thread timing, randomly seeded maps, and host floating-point functions stay out of emulated results,
power-on contents come from a recorded seed, and settings that change emulation travel with every state, replay,
and netplay session.
Tests that can run on test programs rather than games catch leaks (inference):
a rollback on every frame with checksums and two instances compared frame by frame find one at its frame,
and runs compared with and without each host-side mode find one at fixed stops.

## Scope

- Question: how should Rustalgia save state so that states, rewind, run-ahead, replay, and netplay all work,
  and states survive upgrades?
  Researched on 2026-12-02.
  Left to other items: netplay transport and link cables ([`R2-09`][ph2]), the core interface ([`R2-10`][ph2]),
  the timing model ([`R2-03`][ph2]), and Rust architecture ([`R4-01`][n401]).
- Built on, by link and not repeated: the emulator studies, chiefly [`R1-30`][n30], [`R1-32`][n32], [`R1-33`][n33],
  [`R1-34`][n34], [`R1-36`][n36], [`R1-41`][n41], [`R1-44`][n44], [`R1-50`][n50], [`R1-53`][n53], [`R1-60`][n60],
  [`R1-61`][n61], [`R1-62`][n62], [`R1-63`][n63], [`R1-64`][n64], and [`R1-67`][n67]; the syntheses [`R1-90`][n90],
  [`R1-91`][n91], and [`R1-92`][n92]; and [`R0-03`][r03] for dependency licences.
  All were read on `main` at commit `7238073`.
  An emulator's licence, tier, closed parts, and hazards are in its study and are not restated.
  Outside sources were checked against the [register][reg] before use.
  Open tier, code read one file at a time at a pinned commit, with nothing copied or ported: RetroArch, MesenCE,
  jgenesis, TetaNES, ares, PPSSPP, Dolphin, PCSX2, melonDS, mGBA, SameBoy (its BESS specification), and Ymir.
  Open tier, prose: the libretro documentation and blog, the FCEUX help, and TASVideos.
  Tier "other", prose only: the GGPO guide, crate pages on docs.rs and crates.io, and bincode's README.
  Six sources had no line in the register and were evaluated in this change from their prose as tier "other",
  with lines proposed for it: the Rust documentation, serde's site, the postcard specification, the rkyv FAQ,
  Firecracker's design document, and the serialisation benchmark.
  No walled or closed source was reopened: BizHawk, Flycast, PCSX-Redux, Azahar's closed parts, DeSmuME, DuckStation,
  Snes9x, gopher64, and dust appear only through their studies.
  No reader session was asked for: the one walled source in the area, dust's utility crate with its state derive,
  would add one more derive design, and the open TetaNES and jgenesis code already covers the ground.
- Not examined, because [ADR 0006][adr6-closed] closes replacement system software and the register closes keys,
  firmware, and per-game data; these are code spans, not links, because a reader bound by ADR 0006 must not open them.
  A folder stands for its files, and the paths are spelled as the register spells them.
  The list names the closed paths that lie beside the files read; the register holds the rest, none of which was opened.
  - Dolphin: `source/core/core/hle`, `source/core/core/ios`, `source/core/core/hw/dsphle`, `data/sys/gc`.
  - PPSSPP: `core/hle`, `core/hw`, `core/dialog`.
  - mGBA: `src/gba/hle-bios`, `src/gba/bios`. melonDS: `freebios`, `src/spi_firmware`.
  - PCSX2: `pcsx2/iopbios`, `pcsx2/ps2/biostools`. ares: `ares/system`, `mia/firmware`, `ares/n64/pif/hle`.
  - SameBoy: `bootroms`, `core/sgb`.
    MesenCE: `core/gameboy/gbbootrom`, `ui/dependencies`.
  - jgenesis: the boot ROM paths under `backend/s32x-core/src` and `backend/snes-core/src/apu`.
  - TetaNES: the game database under `tetanes-core` and `docs`.
    RetroArch: `core_signing_keys`.

  Skipped inside open files under the hazard rule: no range.
  Dolphin's `NetPlayServer.cpp` L1451-L1452 and `Movie.cpp` L1330-L1331 only say whether a boot ROM dump exists and
  that DSP ROM hashes are computed at run time; they hold no bytes or values.
  The GGPO guide's L248-L266 are code examples, and nothing was taken from them.
  Ymir's serialiser names a field holding a hash of the CD-block ROM in use; no value was read.
- How the claims were checked: four evidence gatherers read the sources on 2026-12-02;
  this writer worked from their reports alone and fetched nothing;
  three independent verifiers who saw only this note checked it, and a fix pass applied their findings,
  fetching each disputed source again.
  Markers follow the [research guide][guide-claims]; a claim that restates a linked note carries that note's marker.
  Nothing was built or run.
  Research log: Dolphin's wiki answered a raw-text request with a bot challenge;
  a libretro blog post on run-ahead returned "Page not found"; a TASVideos page for BizHawk's editor does not exist;
  the source guard blocked requests for the commit lists of bincode and of the benchmark,
  so the benchmark and Firecracker's document are cited at their default branches.
  None was retried in another form.

## Findings

### What the notes already record

The syntheses set the frame.
[`R1-90`][n90-share] places rewind above the cores in seven studies and records run-ahead in bsnes, ares, RetroArch,
and Mesen; it sorts the state formats in [its technique table][n90-tech].
[`R1-91`][n91-states] finds that every study with states records a break, a format tied to memory layout, or no rule,
and that three of 30 projects make a written promise, SameBoy, TetaNES, and SkyEmu,
whose promise rests on a best-effort restore
(an inference in that note, counted from the studies' state sections;
SkyEmu added on 2026-12-04 from [`R1-33`][n33-state]).
[`R1-92`][n92-core] names the core properties that the features rest on: one exact,
cheap snapshot kept apart from the file format, determinism as structure rather than a mode,
several instances in one process, and a frame that runs without output.

The studies hold the detail per emulator: SameBoy's append-only sections and BESS fallback ([`R1-30`][n30-state]),
mGBA's reserved-byte layout ([`R1-32`][n32-state]), SkyEmu's memory image in a picture ([`R1-33`][n33-state]),
melonDS's tagged sections ([`R1-34`][n34-state]), PPSSPP's per-section versions ([`R1-44`][n44-state]),
bsnes's and ares's coroutine stacks ([`R1-50`][n50-state],
[`R1-60`][n60-state]), Dolphin's exact match ([`R1-53`][n53-state]), Mesen's keyed fields ([`R1-61`][n61-state]),
jgenesis's derived partial clone ([`R1-62`][n62-state]), the libretro state contexts ([`R1-63`][n63-api]),
BizHawk's movies ([`R1-64`][n64-movies]), and the Rust emulators' derives ([`R1-67`][n67-cmp]).
This note adds the measured rates of breakage, the mechanisms of rewind and run-ahead read in code, the Rust crates,
and the sources of non-determinism.

### Formats, and how long their states last

The studies show seven shapes of state (inference, grouped from the notes above):

| Shape | Emulators | What a field change does |
|---|---|---|
| Raw memory image of internal records | SkyEmu, mGBA (fixed block), PCSX2 (in part) | moves bytes |
| One routine per part, positional fields, one version | Dolphin, bsnes, ares, melonDS, Azahar | breaks all states |
| Positional fields, versions, load branches | PPSSPP (per section), Ymir (one per file) | converted on load |
| Tagged, length-prefixed sections | SameBoy, BESS, melonDS, RetroArch's wrapper | older readers skip |
| Keyed fields | Mesen, TetaNES from 0.19; PCSX-Redux by field number | absorbed by key |
| Rust derive, positional binary | jgenesis, rustboyadvance-ng, gopher64, TetaNES before 0.19 | breaks all states |
| Container around an opaque core payload | RetroArch, BizHawk, Delta, Provenance | host cannot judge |

Azahar's routine per part and its states locked to one release are in [`R1-36`][n36-state].
PCSX-Redux writes protocol buffers and keeps an in-memory snapshot slot apart from its files ([`R1-41`][n41-state]);
protocol buffers key fields by number, not name
(from memory), and that its states carry a version is an inference in R1-41 from commit titles.

Exact-match versions break often, measured from the version constants at two commits each (calculated):

- Dolphin's state version rose from 65 to 139 between 2016-10-31 and 2021-10-13, and to 192 by 2026-11-25:
  about 15 and then 10 bumps a year, each refusing every older state
  ([`State.cpp`][do-state] L102; the same line at [2021][do-state21] L76 and [2016][do-state16] L74).
- PCSX2's version moved from high half `0x9A29` to `0x9A5D` between 2021-11-21 and 2026-11-27, 52 steps,
  with the low half 0 at both commits, so about ten breaks a year
  ([`SaveState.h`][p2-ss] L23-L29; [2021][p2-ss21] L34); only the two end points were read.
- melonDS went from major 9 to major 14 in about 5.2 years, each major refusing all older states
  ([`Savestate.h`][me-ss] L27-L28; [2021][me-ss21] L25-L26).
- ares's Super Famicom core went from `v145` on 2026-04-18 to `v147` at [1875ec6e][ar-sfc] L1, matched exactly on load
  (L36), two breaks in about seven months (commit list, observed).
- mGBA's version word went from `0x01000004` to `0x0100000B` in about 5.8 years, seven revisions,
  and its loader still accepts every older one
  ([`serialize.h`][mg-state] L23; [2021][mg-state21] L23),
  because new fields take reserved bytes ([`R1-32`][n32-state]).
- Of jgenesis's 39 releases, the 21 from v0.7.2, the first to speak of compatibility, split so: nine record full breaks,
  three record partial ones for most or some systems
  (0.8.1, 0.11.4, 0.12.0),
  three say states stay compatible, and six say nothing on compatibility (0.8.0, 0.9.0, 0.10.1, 0.14.0, 0.14.1, 0.15.0)
  ([releases][jg-rel], counted by searching every release body for states and compatibility; [`R1-62`][n62-state]).

The formats that last share a mechanism.
SameBoy's sections carry a length, fields are only appended,
and a mismatch falls back to the BESS block at the end of the same file ([`R1-30`][n30-state]).
BESS itself tells an implementation to ignore a block it does not know, without failing,
and not to enforce the order of unknown blocks
([BESS][bess] L29, L49);
its version rule is that "Implementations are expected to reject incompatible majors,
but still attempt to read newer minor versions." (L55-L58).
BESS is lossy by design, accurate enough for casual use (L5),
and restores mapper state as a list of register writes to replay (L129-L144).

Ymir, a Saturn emulator outside the 30 studies whose README lists forward-compatible states
([README][ym-readme] L41; recorded in [`R1-23`][n23-ymir]),
keeps plain state records per component apart from its live objects and writes them through a portable binary archive
([service][ym-svc] L18-L19, L150-L153), whose purpose is a fixed byte order (from memory, as the archive's purpose).
One format version for the whole file, 17 at the commit, must rise once per release if any serialiser changed
([`cereal_savestate.hpp`][ym-cereal] L16-L37),
and each component's loader keeps a log of new and changed fields with their defaults and branches on that version
(the processor's loader at L80-L100, for one).
The file holds 112 version comparisons
(grep count, observed); the cost is a branch kept for ever per change (inference).

TetaNES writes the rule beside its version constant: with field names, adding a defaulted field, removing a field,
or reordering needs no bump; a bump is for a change of meaning, with conversion of the older version where it is read;
and the battery-save and game-database versions are kept independent so
that a state change cannot make a player's saves unreadable ([`fs.rs`][tn-fs] L21-L39, comments read).
It still reads its old positional version 3 and keeps old-format fixtures in its tests ([`R1-67`][n67-teta]).

Two habits help the user in every shape.
Identity recorded with the state (game hash, model, emulator and format version) lets a loader refuse or warn precisely,
as mGBA, TetaNES, Mesen, and Provenance do
([`R1-32`][n32-state], [`R1-67`][n67-teta], [`R1-61`][n61-state], [`R1-66`][n66-state]),
and as Delta appears to (an inference in [`R1-65`][n65-state] from commit titles).
A refusal that names the release that wrote the file,
as Dolphin's does, gives the user a way back ([`R1-53`][n53-state]).

### Rust encodings and their limits

Every Rust emulator whose state code was read derives its state from the live machine structure
and keeps no separate schema ([`R1-67`][n67-cmp], (secondary)). jgenesis configures bincode 2 for little-endian,
fixed-width integers and a 100 MiB decode limit
([`mainloop.rs`][jg-ml] L1305-L1311, observed),
and refuses any file whose version string differs
([`state.rs`][jg-st] L213-L226, observed), which confirms the study's "no migration" from the code.

A positional encoding cannot absorb a field change. bincode's 2.x README says the encoding is stable only under the same
configuration and that bincode "does not implement any sort of data versioning scheme or file headers"
([2.0.1 README][bc-2]).
The postcard specification says compatibility between schema revisions is "outside of the scope of the postcard wire
format", and it writes a structure's fields in order with neither names nor lengths ([specification][pc-spec]).
Its format is stable across the 1.x releases, not across changes to the user's types;
a 2.0 would bring a new wire format (same page), and crates.io lists 2.0.0-rc.2 of 2026-11-29 ([postcard][pc-crate]).
Enum variant numbers become part of the file in both
(same pages, observed), which is why TetaNES fixes its board numbers once ([`R1-67`][n67-teta]).

bincode has ended.
Its 3.0.0 release holds only a compile error, its README says development "has ceased", and it points to wincode,
postcard, and rkyv ([3.0.0 README][bc-3]; [docs.rs][bc-docs]; [crates.io][bc-crate] lists 3.0.0 on 2025-12-16). jgenesis
and rustboyadvance-ng therefore depend on a frozen crate (inference).

serde's field attributes give the tools for schema change: extra old names for a field, a default when it is missing,
and skipping ([serde field attributes][serde-attr], observed).
Defaults work only where the format can say a field is absent,
which needs names or lengths on the wire (inference). rmp-serde writes MessagePack in a compact form,
structures as arrays, or a named form that "will contain field names"
([encoder pages][rmp-enc]); TetaNES uses the named form.
Its crate page warns that serde writes byte vectors as arrays of separate values,
"about a 50% overhead in storage size", unless a wrapper or a configuration override writes them
as byte strings ([rmp-serde][rmp]).
For a state that is mostly memory arrays that wrapper matters (inference).

Other crates take versioning on themselves. savefile keeps one data version for the whole structure,
marks each field with the range of versions in which it exists, never removes a field, and reads every older version
([savefile documentation][sf-docs], observed);
it warns that wrong markings make "data corruption" likely (same). obake declares each version of a structure
and the migrations between them, with no release since 2023 ([obake README][obake]).
Firecracker, a Rust virtual machine monitor,
serialises device and processor state with bitcode under a format version of its own, independent of the release,
checked on load, and its document says almost every change to the state description bumps the major version
([versioning document][fc-ver], observed).
bitcode lists a format stable across major versions, and self-description, among its non-goals
([bitcode README][bitcode]).

A published benchmark measures the cost of names ([Rust serialization benchmark][bench], updated 2026-11-05, observed):

| Crate | "mesh" write | "mesh" size, bytes | "minecraft_savedata" size after zstd, bytes |
|---|---|---|---|
| postcard 1.1.3 | 411.56 µs | 6,000,003 | 207,244 |
| bitcode 0.6.9 | 1.0012 ms | 6,000,006 | 182,040 |
| savefile 0.20.6 | 405.78 µs | 6,000,024 | 231,478 |
| rmp-serde 1.3.1 | 11.746 ms | 8,125,006 | 226,077 |
| ciborium 0.2.2 | 38.030 ms | 13,122,324 | 274,345 |

On "mesh", one large array of numbers and the shape closest to emulated memory,
the positional formats write about 12 to 29 times faster than rmp-serde and are about 26 % smaller;
after zstd on structured records the gap between postcard and rmp-serde is about 8 % (calculated from the table).
The benchmark does not say which rmp-serde form it ran (searched its rows), so the cost of names is not isolated.
A file written a few times a minute can afford a self-describing format;
a path run every frame cannot afford any encoding (inference).

The licences declared on crates.io are MIT or Apache-2.0 for every crate above,
Apache-2.0 alone for wincode and ciborium, and BSD-3-Clause for the zstd binding, all of which GPL-3.0 can take in
([`R0-03`][r03-deps]; crates.io metadata, observed).
The risk found is maintenance, not licence: bincode has ended,
and ciborium and obake have had no release since 2024 and 2023 (crates.io dates, observed).

### Snapshots in memory: clone or serialise

A derived clone of a core that owns all its state by value is a complete snapshot with no format and no version,
valid inside one run (inference).
TetaNES moved run-ahead from a bincode serialisation to such a clone in 0.15.0,
cloning into the allocation left by the previous frame,
because a frame buffer's default allocates and zeroes 120 KiB and the console's arena is cartridge sized
([`control_deck.rs`][tn-cd] L404-L429; [changelog][tn-chg] L353-L354).
jgenesis takes a partial clone that leaves out ROMs and frame buffers on the emulation thread
and encodes it on another ([`R1-62`][n62-state]).

Shared handles break this.
Cloning a counted pointer copies the handle, not the device
(from memory, as Rust semantics),
and rustboyadvance-ng skips such pointers and reconnects them by hand after a load ([`R1-67`][n67-rbang]);
a single owner, which [`R1-67`][n67-well] records in TetaNES, dust, and MartyPC, avoids both problems.

A raw memory image is a stricter contract. bytemuck's plain-data trait requires a type that accepts any bit pattern,
has no padding, and holds no pointers
([bytemuck][bytemuck], "Safety", observed), which rules out enums, booleans, boxed parts, and handles (inference).
No studied Rust core meets it, and an image is tied to layout and byte order,
the breakage pattern of [`R1-91`][n91-states] (inference).
The practical middle is large memories kept as plain byte arrays copied in one block,
with small structures handled field by field
(inference; dust writes its main memory by hand, [`R1-67`][n67-dust]).
rkyv reads an archive in place, but its FAQ says nothing on schema change
(searched for "evolution", "version", and "schema"; [rkyv FAQ][rkyv-faq]).

Progress inside an instruction has to be plain data too.
Rust's language coroutines are unstable, each is a fresh unnamed type,
and they do not implement copying or cloning automatically ([Unstable Book][rs-coro], nightly as of 2026-12-02).
Progress held in one, or in an async future, can be neither cloned for run-ahead nor serialised (inference).
None of the five Rust emulators read suspends a processor mid-instruction with threads or coroutines
([`R1-67`][n67-cmp], (secondary)),
and [`R1-62`][n62-rust] favours a cycle-stepped state machine partly because it serialises as plain data
(an inference in that note);
bsnes and ares, whose progress sits on coroutine stacks, keep stack copies valid for one process run
([`R1-50`][n50-state], [`R1-60`][n60-state]; an inference in both studies).

### Rewind

Rewind stores history in four ways, read in code:

| Emulator | History | Budget | Decode per step |
|---|---|---|---|
| RetroArch | reverse deltas of 16-bit words in a byte ring | bytes, 20 MiB default | one patch |
| Mesen | 30-frame blocks with input; one block in 30 full, the rest XOR against it; fast compression | bytes | two |
| PPSSPP | 8 KiB blocks against a rotating base, zstd level 1 on a worker; 20 states | count | one base, one delta |
| jgenesis, TetaNES, ares | whole states; compressed off-thread in jgenesis, none in ares | count | one state |

Sources: [`state_manager.c`][ra-sm] L509-L581 and [`config.def.h`][ra-cfg] L1628-L1654;
[`RewindData.cpp`][mc-rd] L20-L96 and [`RewindManager.cpp`][mc-rm] L121-L145;
[`SaveStateRewind.cpp`][pp-rw] L182-L212 and [`SaveStateRewind.h`][pp-rwh] L10-L14, L54-L61;
[jgenesis `rewind.rs`][jg-rw] L11-L130; [TetaNES `rewind.rs`][tn-rw] L13-L62; [`rewind.cpp`][ar-rw] L15-L40.

The designs differ in what the user sees.
Mesen loads a block, re-runs its frames from the logged input, and plays the pictures and the audio back in reverse,
which gives smooth reverse play from sparse checkpoints
([`RewindManager.cpp`][mc-rm] L250-L402, observed).
jgenesis, TetaNES, and ares show one frame per stored state, and jgenesis plays no audio while rewinding
([jgenesis `rewind.rs`][jg-rw] L131-L188, observed).
RetroArch refuses rewind for a core that drives audio from its own thread ([`state_manager.c`][ra-sm] L1037-L1050).

Spacing and back-pressure decide how history behaves under load.
TetaNES counts its interval in emulated frames
because counting display calls at 4x speed would leave a fast-forwarded stretch rewinding four times as fast
([TetaNES `rewind.rs`][tn-rw] L20-L26);
PPSSPP spaces snapshots by host time, so that fast-forwarded snapshots are not too close,
and skips one while its worker is busy
([`SaveStateRewind.cpp`][pp-rw] L15-L19, L285-L310).
jgenesis bounds its compressor queue at ten items ([jgenesis `rewind.rs`][jg-rw] L46-L47).

Published sizes set the budget.
RetroArch's default comment asks for about 15 to 20 MB a minute ([`config.def.h`][ra-cfg] L1628-L1654).
Its replay checkpoints cut 60 states of one PlayStation core from 267 MB to 77 MB by incremental encoding
and to 4 MB compressed ([`CHANGES.md`][ra-chg] L258-L262),
about 4.45 MB a state (calculated). jgenesis's changelog reports 600 MB cut to 40 to 80 MB
for ten seconds of 32X ([`R1-62`][n62-state]);
with a snapshot every tenth frame that is about 5 to 10 MB a raw snapshot,
depending on whether the ten seconds are play time or the setting, which counts playback at twice real speed
([jgenesis `rewind.rs`][jg-rw] L222-L226) (calculated).
FCEUX's TAS editor puts most NES frames at about 10 KB compressed, keeps the newest frames whole,
and thins older ones by halves, so a jump into a thinned stretch re-emulates a few frames
([FCEUX customisation][fceux-cust]);
it asks of states that they restore the game precisely, run fast, and carry no movie input
([FCEUX implementation][fceux-impl]).

### Run-ahead

RetroArch has three modes, read in [`runahead.c`][ra-ra], with these costs per displayed frame at N frames ahead
(counted from L2062-L2162 and L2533-L2612):

| Mode | Every frame | Extra when input changes |
|---|---|---|
| Single instance (also Mesen, bsnes, TetaNES) | N+1 runs, 1 save, 1 load | none |
| Second instance | 2 runs | 1 save, 1 load, N-1 runs |
| Preemptive frames | 1 run, 1 save | 1 load, N runs, N-1 saves |

The second instance is a second copy of the core's library loaded beside the first,
so a statically linked build or a core that owns a GPU context falls back to one instance (L472-L481, L1293-L1303).
It exists for audio: the method's author says many cores "do not leave audio emulation in a clean state
after loading state", which causes buzzing, and the second instance keeps the heard core free of loads
([run-ahead guide][lr-ra], "More detailed explanation").
For a core with managed states, a refused load is tried twice and then the core is reset;
any other core gets one attempt and an error (L1886-L1907).
When rewind and preemptive frames are both on, one serialisation a frame feeds both,
except for a core with managed states, whose rewind push is made after the frame ([`runahead.c`][ra-ra] L2587-L2601).

The only speed figures found are one tester's on a Raspberry Pi 4
(searched the run-ahead guide, RetroArch's changelog, the studies, and the libretro blog):
five frames ahead in one Snes9x core ran at 68 frames a second with one instance and 140 with two
([libretro blog][lr-blog], 2019-06-29; no method stated).
No source read gives the time of a save or load per frame for any core, apart from PPSSPP's file-save stall,
which includes compression ([`R1-44`][n44-state]).
At an assumed copy rate of 10 GB/s, a 5 MB state takes about 0.5 ms to copy against a 16.7 ms frame at 60 Hz,
and an NES state of tens of KB a few microseconds (calculated; the rate is an assumption).

Mesen runs ahead through the same keyed serialiser as its files,
writing and indexing field names every frame at compression level 0
([`Emulator.cpp`][mc-emu] L233-L271, L971-L979; [`Serializer.cpp`][mc-serial] L67-L150, observed),
and polls controllers again at the start of each pass,
so the first frame after a load starts from current input rather than the input restored with the state (L241-L244).
TetaNES applies run-ahead only at normal speed, says values above about four are rarely useful,
and keeps what run-ahead ran out of the debugger's history
([`control_deck.rs`][tn-cd] L1353-L1371; [changelog][tn-chg] L154).
Speculative frames must leak into no kept state, audio, or tool history, which RetroArch expresses
as execution phases ([`R1-63`][n63-front]).

### What breaks determinism

GGPO states the requirement: "The game simulation must be fully deterministic.
That is, for any given game state and inputs,
advancing the game state by exactly 1 frame must result in identical game states for all players."
([GGPO guide][ggpo] L19).
It counts as input anything that changes state, such as the time of day (L11),
and asks that state advance without rendering (L224).
TASVideos asks that a movie sync for several people from start to end,
and calls zeroed power-on RAM and clock seeds "standard practice" by default or as an option
([Emulator Requirements][tv-req], last edited 2026-07-15).

The sources found fall into seven classes:

- **Host time.**
  Dolphin takes a movie's clock start from the netplay session, a custom clock, or host time,
  writes it into the movie header, and restores it on playback
  ([`Movie.cpp`][do-movie] L463-L475, L833, L1319),
  so host time enters once and becomes input (inference). melonDS's sync-to-host clock
  and SkyEmu's per-frame host clock make runs non-deterministic
  ([`R1-34`][n34-state], an inference there; [`R1-33`][n33-poor]).
  PPSSPP found by test that a clock which dropped a fraction of a microsecond on rebasing made game time depend on
  which host code asked first ([`lag-sync.md`][pp-lag] L129-L133).
- **Power-on contents.**
  TetaNES offers zero, ones, or random RAM, draws random fill from a thread-local generator rather than a recorded seed,
  and defaults the core configuration to random
  ([`memory.rs`][tn-mem] L1134-L1173; [`control_deck.rs`][tn-cd] L351-L357);
  its replays start from a stored console state instead ([`replay.rs`][tn-rep] L16-L17).
  Mesen embeds a state in any movie when power-on is random ([`MovieRecorder.cpp`][mc-mov] L51-L69, L213-L218).
  TetaNES therefore cannot replay from power-on by default (inference).
  TASVideos asks that a movie say whether it starts from power-on, Save RAM, or a state,
  and that the tool can verify a stored state at run time ([Emulator Requirements][tv-req], "Movie authenticity").
- **Randomness and map order.**
  GGPO wants a generator seeded identically and held in state ([GGPO guide][ggpo] L230-L232).
  Rust's standard hash map is randomly seeded and iterates "in arbitrary order" ([`HashMap`][rs-map]),
  so serialising one can give different bytes for equal content (inference).
  No study records an emulator hitting this (searched the notes for "hash map", "HashMap", and "iteration order").
- **Threads.**
  Dolphin keeps the CPU thread the only writer only in its deterministic modes, switched on for movies and netplay
  ([`R1-53`][n53-threads]; inference, as in R1-53);
  BizHawk forces ported cores onto one thread at a cost in speed ([`R1-64`][n64-time]);
  PPSSPP applies debugger changes on the emulation thread ([`R1-44`][n44-parts]).
- **Floating point.**
  In Rust a NaN result has a non-deterministic sign and payload
  ([`f32`][rs-f32], "NaN bit patterns"),
  and 33 functions of the 64-bit type are marked as varying "by platform, Rust version,
  and can even differ within the same execution"
  ([`f64`][rs-f64], counted by text search);
  basic operations ([`f32`][rs-f32]), square root, and fused multiply-add ([`f64`][rs-f64]) are correctly rounded.
  Dolphin's netplay sends every client the host's float settings and uses host fused multiply-add only
  if every player has it ([`NetPlayServer.cpp`][do-nps] L1436-L1440, L1497-L1500;
  [`NetPlayClient.cpp`][do-npc] L821-L826). libm is a pure-Rust maths library ([libm][libm]);
  that it gives the same bits on every target is an inference.
- **Settings.**
  Dolphin's netplay host sends about seventy settings, 27 of them graphics
  (counted by name prefix), and forces the broadband adapter off ([`NetPlayServer.cpp`][do-nps] L1357-L1481, observed).
  Mesen writes the emulator version, the game's hash, and the whole settings object into each movie
  ([`MovieRecorder.cpp`][mc-mov] L84-L111);
  BizHawk carries only declared sync settings,
  and one wrongly left out is a named cause of desync ([`R1-64`][n64-movies]).
- **Input order and hidden state.**
  Dolphin's playback depends on polling controllers in the recorded order ([`Movie.cpp`][do-movie] L1121-L1122).
  GGPO warns that static variables and unrebased pointers escape rollback ([GGPO guide][ggpo] L240-L246).
  BizHawk's largest group of named desync causes is a state that is incomplete or wrong
  ([`R1-64`][n64-movies]; inference, as in R1-64).

Projects that added determinism later carry its costs:
a Dolphin member wrote in 2016 that the free-running GPU mode's faults cannot be fixed ([`R1-53`][n53-poor]),
and Flycast turns features off online under rollback ([`R1-52`][n52-state]).

### How determinism is tested

Four tests can run on test programs rather than games (inference; PPSSPP's comparison as written runs a game):

- **Rollback every frame.**
  GGPO's sync test rolls back one frame every frame and compares the two results
  ([GGPO guide][ggpo] L277-L283);
  GGRS 0.13.0 does the same over a configurable distance, comparing checksums ([GGRS sync test][ggrs], "How it works").
  On a mismatch it returns an error ([`R2-09`][n209-ggrs]), and it refuses sparse saving ([`R2-09`][n209-cost]);
  the distance has to be smaller than the prediction window ([`sync_test_session.rs`][ggrs-sts] L34-L36).
- **Two processes, a checksum a frame.**
  RetroArch's netplay test runs two frontends on the loopback with a test core that logs a CRC of its RAM each frame,
  and covers a state too large to roll back and a core whose states never hash alike
  ([`netplay_e2e.py`][ra-e2e] L1-L26).
- **With and without a host mode.**
  PPSSPP compares a paced run against a plain one from the same state, with the debugger at fixed stops:
  "A difference is a bug." ([`lag-sync.md`][pp-lag] L129-L131).
- **Save, load, and compare with an uninterrupted run**, which [`R1-64`][n64-impl] recommends for every core in CI.

PPSSPP also fuzzes its processor cores against each other on two host architectures ([`R1-44`][n44-tests]). mGBA's test
runner gives each test an empty save and a fixed clock ([`R1-32`][n32-tests]), SameBoy's tester turns off random initial
memory and ties its clock to emulated time ([`R1-30`][n30-well]), and TetaNES keeps old-format fixtures in its tests
([`R1-67`][n67-teta]).

## Options and trade-offs

### Positional binary of live types

- **What:** derive an encoding from the running structures and write fields in order, with one version that must match:
  bincode or postcard in Rust, hand-written routines in C++.
- **Costs:** every field change, reorder, or enum change invalidates every older state;
  Dolphin's states break about ten to fifteen times a year, and bincode has ended.
- **Gains:** least code, fast writes (as fast as savefile's versioned records in the benchmark),
  completeness by construction when derived.
- **Used by:** jgenesis, rustboyadvance-ng, gopher64, Dolphin, bsnes, ares, melonDS, Firecracker.

### Versioned positional records with conversion on load

- **What:** plain records kept apart from the live objects, a format version raised per release,
  and a loader that branches on it to default new fields and fix changed ones.
- **Costs:** a branch kept for ever per change
  (112 version comparisons in Ymir's file);
  a wrong version marking makes data corruption likely
  (savefile's warning); fast-path snapshots still need a separate route.
- **Gains:** compact files with a written history of every change; old states load.
- **Used by:** Ymir, PPSSPP, mGBA (reserved bytes), savefile and obake as crates.

### Keyed, self-describing format with versions and migrations

- **What:** each field written under its name, a format version separate from the release,
  and a conversion step only when a field's meaning changes; old formats kept as test fixtures.
- **Costs:** names on the wire cost space and time; in one benchmark, whose rmp-serde form is unknown,
  the size gap after zstd was about 8 % (inference); byte arrays need the byte-string wrapper; using it every frame,
  as Mesen does, pays name work every frame.
- **Gains:** add, remove, reorder, and widen without a bump; the only shape in the studies with a written,
  tested promise in Rust (TetaNES).
- **Used by:** Mesen, TetaNES from 0.19, and PCSX-Redux, keyed by protocol-buffer field number
  ([`R1-41`][n41-state]; its versions an inference there).

### Fast in-memory snapshot plus a durable keyed format

- **What:** two capture paths: a clone of the owned core, or a memory image where the types allow it,
  kept in memory for rewind, run-ahead, and rollback; and the keyed format above for files,
  encoded off the emulation thread.
- **Costs:** two paths to keep complete; the core has to own its state with no shared handles, no coroutines,
  and large memories as plain arrays; a raw image adds plain-data rules no studied Rust core meets.
- **Gains:** per-frame paths pay a copy, not an encoding; the durable format can change without touching rewind;
  matches the property that [`R1-92`][n92-core] names and the libretro state contexts.
- **Used by:** TetaNES (clone for run-ahead), jgenesis (clone, then off-thread encoding), bsnes and ares
  (stack copies), PCSX-Redux (an in-memory slot, [`R1-41`][n41-state]), RetroArch's contexts.

### Recommendation

The evidence favours the last option, with the clone as the fast path and the keyed format as the durable one,
because per-frame paths then pay a copy and not an encoding,
and the durable format can change without breaking older states or touching rewind.
The durable format carries its own version, the game hash, the system and model, the core version,
and the settings that change emulation, converts each older version on load with fixtures in CI,
and leaves battery saves outside with a version of their own; the owner decides.

Recommended with it, so that determinism holds from the first core (inference from "What breaks determinism"):

1. No host time, host randomness, or thread timing is read inside the core; each enters as recorded input.
2. Power-on contents come from a seed stored with the run, with zero fill as the default.
3. One thread writes emulated state; other threads only consume its output.
4. No randomly seeded map or iteration order reaches emulated results or the encoding.
5. No host transcendental function or NaN payload reaches emulated results;
   a guest FPU's rules are modelled in integer terms where the guest can observe them.
6. Settings are split into those that change emulation and those that do not; the first travel with every state, replay,
   and netplay session.
7. Progress inside an instruction is held in named fields, with no coroutine or async state.
8. The core is told whether a frame is kept, speculative, or replayed, and a frame can run without output.
9. The four tests above run in CI from the first core.

## Implications for Rustalgia

- An ADR on the state format: two capture paths, the keyed durable format with its own version, conversion on load,
  and a written promise tested with fixtures
  ("Fast in-memory snapshot plus a durable keyed format"; "Formats, and how long their states last").
- [`R4-01`][n401]: the core owns all its state by value, with no shared handles, coroutines, or randomly seeded maps,
  so that a clone is a complete snapshot ("Snapshots in memory: clone or serialise").
- [`R2-10`][ph2]: the core interface carries the frame kind (kept, speculative, replayed), output suppression,
  recorded host inputs, and the split of settings ("Run-ahead"; "What breaks determinism").
- [`R2-09`][ph2]: rollback netplay builds on the fast snapshot and on preemptive frames, and its handshake carries the
  core version, game hash, and sync settings; a core with no global state runs a second instance in-process,
  avoiding RetroArch's library copy ("Run-ahead"; "What breaks determinism") (inference).
- Testing: [`R5-06`][ph5] replays input on four hosts to test rules 1 to 5, floating point above all,
  and [`R2-15`][ph2] and [`R4-10`][n410] put the four determinism tests and the old-format fixtures in the test plan
  ("What breaks determinism"; "How determinism is tested").
- Dependency choice under [`R4-13`][n413]: no positional crate for durable files,
  and a check on maintenance as well as licence ("Rust encodings and their limits").

## Open questions

- How long a clone, a save, and a load take per frame for each core, which no source read gives: phase 5 measurement,
  with [`R4-09`][n409].
- Whether a pure-Rust maths library gives identical bits on all four hosts: [`R5-06`][ph5].
- How much the named format costs a real Rustalgia state after compression, which the benchmark does not isolate:
  a measurement in phase 5.

## Sources

All sources were read on 2026-12-02.
Repository files are pinned to the commit examined; RetroArch at `321fc955`, MesenCE at `77565162`,
jgenesis at `4f201925`, TetaNES at `f90064aa`, ares at `1875ec6e`, PPSSPP at `1cd06ff1`, Dolphin at `44a1e006`,
PCSX2 at `c8e5f569`, melonDS at `ff972523`, mGBA at `c4fe856f`, SameBoy at `ea667ad7`, Ymir at `1526ade4`,
and the older commits named in the text.
The benchmark and Firecracker's document are not pinned: their repositories await register lines,
and the guard blocked the commit lists.

- Notes of this repository, on `main` at `7238073`: [`R0-03`][r03], [`R1-23`][n23-ymir],
  the emulator studies [`R1-30`][n30] to [`R1-67`][n67] cited above, among them [`R1-36`][n36] and [`R1-41`][n41],
  and [`R1-90`][n90], [`R1-91`][n91], [`R1-92`][n92]; and [`R2-09`][n209-ggrs], read on 2026-12-04.
- RetroArch: [`state_manager.c`][ra-sm], [`runahead.c`][ra-ra], [`config.def.h`][ra-cfg], [`CHANGES.md`][ra-chg],
  [`netplay_e2e.py`][ra-e2e].
- libretro: ["RetroArch Run Ahead"][lr-ra] at `f25e7dda`; ["RetroArch, runahead and Raspberry Pi 4"][lr-blog],
  published 2019-06-29, updated 2020-05-27.
- MesenCE: [`RewindData.cpp`][mc-rd], [`RewindManager.cpp`][mc-rm], [`Emulator.cpp`][mc-emu],
  [`Serializer.cpp`][mc-serial], [`MovieRecorder.cpp`][mc-mov].
- jgenesis: [`rewind.rs`][jg-rw], [`mainloop.rs`][jg-ml], [`state.rs`][jg-st],
  [release notes][jg-rel] of all 39 releases, v0.1.0 to v0.15.1.
- TetaNES: [`rewind.rs`][tn-rw], [`control_deck.rs`][tn-cd], [`CHANGELOG.md`][tn-chg], [`fs.rs`][tn-fs],
  [`memory.rs`][tn-mem], [`replay.rs`][tn-rep].
- ares: [`rewind.cpp`][ar-rw], [`serialization.cpp`][ar-sfc] and its commit list.
- PPSSPP: [`SaveStateRewind.cpp`][pp-rw], [`SaveStateRewind.h`][pp-rwh], [`lag-sync.md`][pp-lag].
- Dolphin: [`State.cpp`][do-state], also at [`78bfd259`][do-state21] and [`b9e43700`][do-state16];
  [`NetPlayServer.cpp`][do-nps], [`NetPlayClient.cpp`][do-npc], [`Movie.cpp`][do-movie].
- PCSX2 [`SaveState.h`][p2-ss], also at [`ae7b84a8`][p2-ss21]; melonDS [`Savestate.h`][me-ss],
  also at [`9514efe4`][me-ss21]; mGBA [`serialize.h`][mg-state], also at [`33098926`][mg-state21].
- SameBoy: ["BESS – Best Effort Save State 1.0"][bess].
- Ymir: [README][ym-readme], [`cereal_savestate.hpp`][ym-cereal], [`save_state_service.cpp`][ym-svc].
- FCEUX TAS Editor help: ["Implementation"][fceux-impl] and ["Program Customization"][fceux-cust], help dated 2011-2013,
  no revision shown.
- TASVideos: ["Emulator Requirements"][tv-req], last edited 2026-07-15.
- GGPO: [Developer Guide][ggpo] at `7ddadef8`.
  GGRS: [sync test session][ggrs], 0.13.0; and [`sync_test_session.rs`][ggrs-sts] at `5ad0e634`, read on 2026-12-04.
- Rust 1.91.0 documentation: [`HashMap`][rs-map], [`f32`][rs-f32], [`f64`][rs-f64];
  [Unstable Book, coroutines][rs-coro], nightly as of 2026-12-02.
- Crates: bincode [docs.rs, 3.0.0][bc-docs], [crates.io][bc-crate], [3.0.0 README][bc-3], [2.0.1 README][bc-2];
  postcard [wire format][pc-spec], 1.x, and [crates.io versions][pc-crate];
  rmp-serde 1.3.1 [crate page][rmp] and [encoders][rmp-enc]; [serde field attributes][serde-attr];
  [savefile 0.20.7][sf-docs]; [obake 1.0.5 README][obake]; [bitcode 0.6.9 README][bitcode]; [bytemuck 1.25.2][bytemuck];
  [rkyv FAQ][rkyv-faq]; [libm 0.2.16][libm].
- Firecracker: ["Firecracker snapshot versioning"][fc-ver], `main` branch as fetched; the commit was not resolved.
- [Rust serialization benchmark][bench] README, "Last updated: 2026-11-05 07:40:20".

[reg]: ../../../../.claude/hooks/source-register.txt
[guide-claims]: ../../README.md#claim-status
[adr6-closed]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r03]: ../policy/R0-03-licence-strategy.md
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[n23-ymir]: ../systems/sega/R1-23-saturn-and-dreamcast-family.md#saturn-ymir
[n90]: ../synthesis/R1-90-functional-area-map.md
[n90-tech]: ../synthesis/R1-90-functional-area-map.md#technique-by-emulator-and-area
[n90-share]: ../synthesis/R1-90-functional-area-map.md#what-the-multi-system-emulators-share-and-what-they-never-share
[n91]: ../synthesis/R1-91-development-patterns.md
[n91-states]: ../synthesis/R1-91-development-patterns.md#save-states-break-and-few-projects-promise-otherwise
[n92]: ../synthesis/R1-92-feature-baseline.md
[n92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[n209-cost]: R2-09-netplay.md#what-rollback-costs
[n209-ggrs]: R2-09-netplay.md#desyncs-handshakes-and-spectators
[n30]: ../../emulators/nintendo/R1-30-sameboy.md
[n30-state]: ../../emulators/nintendo/R1-30-sameboy.md#state-rewind-and-debugging
[n30-well]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-well
[n32]: ../../emulators/nintendo/R1-32-mgba.md
[n32-state]: ../../emulators/nintendo/R1-32-mgba.md#saved-state
[n32-tests]: ../../emulators/nintendo/R1-32-mgba.md#tests-and-continuous-integration
[n33]: ../../emulators/nintendo/R1-33-skyemu.md
[n33-state]: ../../emulators/nintendo/R1-33-skyemu.md#state-rewind-and-saves
[n33-poor]: ../../emulators/nintendo/R1-33-skyemu.md#what-works-poorly
[n34]: ../../emulators/nintendo/R1-34-melonds.md
[n34-state]: ../../emulators/nintendo/R1-34-melonds.md#save-states-and-saves
[n36]: ../../emulators/nintendo/R1-36-azahar.md
[n36-state]: ../../emulators/nintendo/R1-36-azahar.md#state
[n41]: ../../emulators/sony/R1-41-pcsx-redux.md
[n41-state]: ../../emulators/sony/R1-41-pcsx-redux.md#how-state-is-saved
[n44]: ../../emulators/sony/R1-44-ppsspp.md
[n44-state]: ../../emulators/sony/R1-44-ppsspp.md#save-states-and-rewind
[n44-parts]: ../../emulators/sony/R1-44-ppsspp.md#parts-and-ownership
[n44-tests]: ../../emulators/sony/R1-44-ppsspp.md#tests-and-published-results
[n50]: ../../emulators/nintendo/R1-50-bsnes.md
[n50-state]: ../../emulators/nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[n52-state]: ../../emulators/sega/R1-52-flycast.md#how-state-is-saved-and-rollback-netplay
[n53]: ../../emulators/nintendo/R1-53-dolphin.md
[n53-state]: ../../emulators/nintendo/R1-53-dolphin.md#save-states-movies-netplay-and-storage
[n53-threads]: ../../emulators/nintendo/R1-53-dolphin.md#threads-and-determinism
[n53-poor]: ../../emulators/nintendo/R1-53-dolphin.md#what-works-poorly
[n60]: ../../emulators/multi-system/R1-60-ares.md
[n60-state]: ../../emulators/multi-system/R1-60-ares.md#save-states-rewind-and-run-ahead
[n61]: ../../emulators/multi-system/R1-61-mesen.md
[n61-state]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[n62]: ../../emulators/multi-system/R1-62-jgenesis.md
[n62-state]: ../../emulators/multi-system/R1-62-jgenesis.md#state-rewind-and-saves
[n62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#implications-for-rustalgia
[n63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[n63-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-serialisation-and-what-a-state-is-for
[n63-front]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-save-states-rewind-run-ahead-and-replay
[n64]: ../../emulators/multi-system/R1-64-bizhawk.md
[n64-movies]: ../../emulators/multi-system/R1-64-bizhawk.md#input-movies-and-determinism
[n64-time]: ../../emulators/multi-system/R1-64-bizhawk.md#how-time-advances
[n64-impl]: ../../emulators/multi-system/R1-64-bizhawk.md#implications-for-rustalgia
[n65-state]: ../../emulators/multi-system/R1-65-delta.md#save-states
[n66-state]: ../../emulators/multi-system/R1-66-provenance.md#saves-states-and-sync
[n67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[n67-dust]: ../../emulators/multi-system/R1-67-rust-emulators.md#state
[n67-rbang]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-2
[n67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#state-3
[n67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[n67-well]: ../../emulators/multi-system/R1-67-rust-emulators.md#what-works-well
[ra-sm]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/state_manager.c
[ra-ra]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runahead.c
[ra-cfg]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/config.def.h
[ra-chg]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[ra-e2e]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/samples/network/netplay_e2e/netplay_e2e.py
[lr-ra]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/guides/runahead.md
[lr-blog]: https://www.libretro.com/index.php/retroarch-runahead-and-raspberry-pi-4-the-results-are-in/
[mc-rd]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RewindData.cpp
[mc-rm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/RewindManager.cpp
[mc-emu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Emulator.cpp
[mc-serial]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Utilities/Serializer.cpp
[mc-mov]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Movies/MovieRecorder.cpp
[jg-rw]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/rewind.rs
[jg-ml]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop.rs
[jg-st]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/mainloop/state.rs
[jg-rel]: https://github.com/jsgroth/jgenesis/releases
[tn-rw]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/emulation/rewind.rs
[tn-cd]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/control_deck.rs
[tn-chg]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/CHANGELOG.md
[tn-fs]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/fs.rs
[tn-mem]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/memory.rs
[tn-rep]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/emulation/replay.rs
[ar-rw]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/rewind.cpp
[ar-sfc]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/sfc/system/serialization.cpp
[pp-rw]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/SaveStateRewind.cpp
[pp-rwh]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/SaveStateRewind.h
[pp-lag]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/docs/lag-sync.md
[do-state]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/State.cpp
[do-state21]: https://github.com/dolphin-emu/dolphin/blob/78bfd25964206a1f0a34170fdd90ca1a8ce242db/Source/Core/Core/State.cpp
[do-state16]: https://github.com/dolphin-emu/dolphin/blob/b9e43700232d09691ef9bf687c38d40e171997f4/Source/Core/Core/State.cpp
[do-nps]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/NetPlayServer.cpp
[do-npc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/NetPlayClient.cpp
[do-movie]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Movie.cpp
[p2-ss]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/SaveState.h
[p2-ss21]: https://github.com/PCSX2/pcsx2/blob/ae7b84a85f3bb409ac84a6888b8ed975eb050dd7/pcsx2/SaveState.h
[me-ss]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/Savestate.h
[me-ss21]: https://github.com/melonDS-emu/melonDS/blob/9514efe4a0a5acfa2a27cc014808d450af653ed2/src/Savestate.h
[mg-state]: https://github.com/mgba-emu/mgba/blob/c4fe856f2b33d116b8f54267359d4c81653759f6/include/mgba/internal/gba/serialize.h
[mg-state21]: https://github.com/mgba-emu/mgba/blob/33098926577f52a74730de1708a427e275a9bc88/include/mgba/internal/gba/serialize.h
[bess]: https://github.com/LIJI32/SameBoy/blob/ea667ad79aa28409f034b1fd6da7304e1844750d/BESS.md
[ym-readme]: https://github.com/ymir-emu/ymir/blob/1526ade4ca3970002a1b6668fbd1d7f4674f62a5/README.md
[ym-cereal]: https://github.com/ymir-emu/ymir/blob/1526ade4ca3970002a1b6668fbd1d7f4674f62a5/apps/ymir-sdl3/src/serdes/cereal_savestate.hpp
[ym-svc]: https://github.com/ymir-emu/ymir/blob/1526ade4ca3970002a1b6668fbd1d7f4674f62a5/apps/ymir-sdl3/src/app/services/save_state_service.cpp
[fceux-impl]: https://fceux.com/web/help/taseditor/Implementation.html
[fceux-cust]: https://fceux.com/web/help/taseditor/ProgramCustomization.html
[tv-req]: https://tasvideos.org/EmulatorResources/Requirements
[ggpo]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/doc/DeveloperGuide.md
[ggrs]: https://docs.rs/ggrs/0.13.0/ggrs/struct.SyncTestSession.html
[ggrs-sts]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/src/sessions/sync_test_session.rs
[rs-map]: https://doc.rust-lang.org/1.91.0/std/collections/struct.HashMap.html
[rs-f32]: https://doc.rust-lang.org/1.91.0/std/primitive.f32.html
[rs-f64]: https://doc.rust-lang.org/1.91.0/std/primitive.f64.html
[rs-coro]: https://doc.rust-lang.org/nightly/unstable-book/language-features/coroutines.html
[libm]: https://docs.rs/crate/libm/0.2.16
[bc-docs]: https://docs.rs/bincode/3.0.0/bincode/
[bc-crate]: https://crates.io/api/v1/crates/bincode
[bc-3]: https://crates.io/api/v1/crates/bincode/3.0.0/readme
[bc-2]: https://crates.io/api/v1/crates/bincode/2.0.1/readme
[pc-spec]: https://postcard.jamesmunns.com/wire-format
[pc-crate]: https://crates.io/api/v1/crates/postcard
[rmp]: https://docs.rs/rmp-serde/1.3.1/rmp_serde/
[rmp-enc]: https://docs.rs/rmp-serde/1.3.1/rmp_serde/encode/
[serde-attr]: https://serde.rs/field-attrs.html
[sf-docs]: https://docs.rs/savefile/0.20.7/savefile/
[obake]: https://crates.io/api/v1/crates/obake/1.0.5/readme
[bitcode]: https://crates.io/api/v1/crates/bitcode/0.6.9/readme
[bytemuck]: https://docs.rs/bytemuck/1.25.2/bytemuck/trait.Pod.html
[rkyv-faq]: https://rkyv.org/faq.html
[fc-ver]: https://github.com/firecracker-microvm/firecracker/blob/main/docs/snapshotting/versioning.md
[bench]: https://github.com/djkoloski/rust_serialization_benchmark
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
[n409]: ../rust-stack/R4-09-performance.md
[n410]: ../rust-stack/R4-10-testing.md
[n413]: ../rust-stack/R4-13-supply-chain-msrv-unsafe.md
