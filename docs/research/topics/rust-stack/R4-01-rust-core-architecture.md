---
title: Rust architecture patterns for emulator cores
roadmap_item: R4-01
status: approved
date: 2026-12-04
---

# Rust architecture patterns for emulator cores

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [What the phase 2 studies ask of a core](#what-the-phase-2-studies-ask-of-a-core)
  - [Language rules that decide which patterns are sound](#language-rules-that-decide-which-patterns-are-sound)
  - [Ownership patterns and what each costs](#ownership-patterns-and-what-each-costs)
  - [Static and dynamic dispatch](#static-and-dynamic-dispatch)
  - [Sharing processors and chips across systems](#sharing-processors-and-chips-across-systems)
  - [Generic machine frameworks](#generic-machine-frameworks)
  - [Crates, features, and targets](#crates-features-and-targets)
  - [Build profiles, generated tables, and compile cost](#build-profiles-generated-tables-and-compile-cost)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. One crate per system, with shared processor and chip crates](#1-one-crate-per-system-with-shared-processor-and-chip-crates)
  - [2. A generic machine framework of device objects](#2-a-generic-machine-framework-of-device-objects)
  - [3. An entity-component or arena design](#3-an-entity-component-or-arena-design)
  - [4. Generic static composition of whole machines](#4-generic-static-composition-of-whole-machines)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks which Rust architecture Rustalgia's emulator cores should follow,
so that many systems share what they can while each core stays fast, deterministic, and testable.

The evidence favours one crate per system behind the core contract that [`R2-10`][r10-rec] recommends,
built from shared processor and chip crates that are each generic over a bus trait of their own.
Each system crate owns its whole machine by value and lends each processor a context for one step;
closed sets of devices are enums; generics sit at two seams,
the processor over its bus and the core over its host services.
The core crates can build without the standard library, with CI building them for a target that has none,
so that a crate needing it fails the build (inference; not tested); whether to hold them to that is the owner's call.
A framework of device objects, an entity-component design,
and whole machines composed from generic parts each cost more than they return for consoles.

Three points matter most to Rustalgia.
Ownership is the Rust emulators' most frequent regret
([`R1-91`][r91-impl]; inference there, from its regrets table),
and the one case that safe borrows cannot express, two processors that run each other inside an access,
decides whether a core needs unsafe code at all; the choice between an event scheduler and guarded pointers settles it,
and is the owner's, before the first core with two processors on one bus.
Single ownership is also what makes a clone a complete snapshot:
a counted handle copied by a clone shares its device with the original,
so run-ahead and rollback would no longer be independent of the running machine (inference).
And Cargo merges features across a build,
so accuracy levels and debug hooks become run-time settings or const parameters, never Cargo features.

The note recommends the pattern, the workspace shape, and the seams a first core needs.
The owner decides, and an ADR on core architecture follows.

## Scope

- Question: which Rust architecture should Rustalgia's cores follow,
  so that systems share processors and chips while each core stays fast, deterministic, and testable?
- Covered: ownership, dispatch, the unsafe code each pattern needs, sharing across systems, crates and features,
  builds without the standard library, the web target, build profiles, generated tables, and compile cost,
  and how the demands of the phase 2 studies map onto Rust patterns.
  Left to other items ([phase 4][ph4] and [phase 5][ph5]): recompilers (`R4-08`), the language bridges
  (`R4-02` to `R4-04`),
  profiling (`R4-09`), testing (`R4-10`), workspace layout and release engineering (`R4-12`),
  the supply chain and the policy on unsafe code (`R4-13`), and every measurement (`R5-03`, `R5-04`).
- Builds on the approved notes by link and does not repeat them:
  the studies of [jgenesis][r62-rust] and [the Rust emulators][r67-cmp], the syntheses [`R1-90`][r90-share],
  [`R1-91`][r91-reg], and [`R1-92`][r92-core], the MAME and Mesen studies, and the phase 2 studies [`R2-01`][r01-impl],
  [`R2-02`][r02-own], [`R2-03`][r03-rust], [`R2-04`][r04-impl], [`R2-06`][r06-impl], [`R2-07`][r07-impl],
  [`R2-08`][r08-snap], [`R2-09`][r09-impl], [`R2-10`][r10-rec], [`R2-11`][r11-impl], [`R2-12`][r12-impl],
  [`R2-13`][r13-impl], [`R2-14`][r14-reach], and [`R2-15`][r15-impl].
  Each emulator study records its subject's licence, tier, closed parts, and hazards.
- Outside sources, read on 2026-12-04 by tier under [ADR 0006][adr6] and the [register][reg]: open-tier files,
  pinned to the commits that the notes use, of jgenesis, TetaNES, rustboyadvance-ng, dust, MartyPC, and GameRoy
  (manifests, crate roots, changelogs, a benchmark README, and three files of the core contracts);
  the Rust project's own documentation, registered as other: the standard library at stable 1.100.1
  (pages of 2026-11-25),
  the Reference, the Rustonomicon, the Edition Guide's 2024 pages, the rustc book, the Cargo Book,
  the rustc development guide, and the Rust Blog; the Miri README, pinned;
  crate documentation on docs.rs and crate records on crates.io; and the prose of sources not yet in the register,
  for which the pull request proposes lines: the READMEs of moa, emulator-hal, femtos, zinc64, boytacean, Pinky,
  and RustZX, the Rust Performance Book and its author's blog on nnethercote.github.io,
  and the RustConf 2018 talk notes on kyren.github.io.
  Walled prose: the moa author's blog post on jabberwocky.ca.
  Leads only: the jgenesis author's post on the 32X, notes of a RustConf 2018 talk,
  and a rustc developer's blog post on macro output.
  Web pages of walled and unregistered sources were read through a filter that drops code blocks.
  No reader session was used: no source in this area needs one, and gopher64 stays walled
  (the [Rust study][r67-impl] already recommends a limited session for it).
- Versions: Rust facts rest on stable 1.100.1 and the 2024 edition, read 2026-12-04;
  the WebAssembly target page is that of the stable channel on the same date.
  No operating-system or store policy is relied on.
- Not examined: the paths that the register closes in the repositories read, among them dust's `core/src/cpu/hle_bios`,
  `core/src/ds_slot/rom/key1`, and `core/src/spi/firmware/default`; rustboyadvance-ng's `core/src/bios`,
  `core/benches/roms`, and its override folders; TetaNES's `tetanes/assets/roms`,
  `tetanes-core/test_roms/save_states/v3`, `docs`, and `vendored`; MartyPC's `install/media/roms`,
  `install/configs/rom_definitions`, character ROM assets, and the processor `microcode` and `gdr` folders;
  and jgenesis's 32X boot ROM files, `snes-core/src/apu/bootro*`, the Cx4 files, the cheat folders,
  and the per-game tables.
  Flagged and not opened, because their names point to firmware or games: a RustZX feature for built-in ROM images,
  moa's `binaries` folder and Macintosh ROM, boytacean's GBA BIOS emulation
  (path not known),
  any C64 ROMs in zinc64, and the web builds `boytacean.joao.me`, `boytacean.pages.dev`,
  and `koute.github.io/pinky-web`, not linked because a web build runs game images
  (boytacean's [README][boyta] says its web build loads a ROM from an address given to it);
  also the rustdoc pages of moa's crates, which hold code signatures.
  No line range was skipped under the hazard rule: only manifests, crate roots, and the files named were opened,
  and none holds firmware, keys, or system software.
  TetaNES's benchmark README names commercial games as inputs and holds no game data.
- Blocked (research log): the guard refused repository metadata for `transistorfet/moa` and `nnethercote/perf-book`,
  which are not in the register, among it the commit list that would pin moa's README;
  nothing was tried in their place beyond their READMEs,
  which are fixed by the file hashes GitHub reports. crates.io answered that `emulator-hal` does not exist,
  and its README endpoint redirects to `static.crates.io`, which is not in the register.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  A claim that restates a note carries that note's markers.
  Nothing was built or run; every figure is a published one or a count made on a pinned file.

## Findings

### What the approved notes already settle

The [Rust study][r67-cmp] compares five Rust emulators with jgenesis and [recommends][r67-impl] a single owner
or a per-step bus view, a processor generic over a memory trait where it serves several systems, enums for closed sets,
and no shared handles with unchecked mutation.
The [jgenesis study][r62-rust] records 46 crates, eight processor crates each with its own bus trait,
generics at the processor-over-bus and core-over-frontend seams, and raw pointers under Miri for the 32X.
[`R2-02`][r02-own] tabulates eight ownership patterns, five of which keep one mutable path,
puts an enum about 4.5 times ahead of a boxed trait object on one crate's micro-benchmark ([`R2-02`][r02-disp]),
and leaves the owner four decisions, among them ownership and unsafe code on the memory path ([`R2-02`][r02-rec]).
[`R2-03`][r03-rust] keeps time with no threads or coroutines and keeps resumable state as plain data;
[`R2-08`][r08-impl] asks that the core own its state by value, so that a clone is a snapshot;
[`R2-10`][r10-impl] fixes the contract, bans process-wide state, and keeps host crates out of cores.
[`R1-90`][r90-rec] recommends a component library inside independent cores,
and [`R1-91`][r91-reg] finds ownership among the regrets only in the Rust rows.

### What the phase 2 studies ask of a core

Each row is a demand from the named study's "Implications" or "Recommendation",
with the seam it needs in a core and the Rust pattern that serves it
(the pattern is an inference, in that note or here).

| Demand | Seam: Rust pattern | Note |
|---|---|---|
| Run to a stated time and return the time reached | run call: resumable state as plain data | [`R2-03`][r03-impl] |
| One 64-bit master-clock count; closed event kinds | time: a fixed plain-data queue of an enum | [`R2-03`][r03-impl] |
| A clone is a full snapshot; a durable keyed format | state: one owner, a derived clone, keys | [`R2-08`][r08-impl] |
| No process-wide state; several instances | core: a value with one owner at a time | [`R2-10`][r10-impl] |
| Width, real or debugger access, master, sequence, cost | bus: processor generic over the bus | [`R2-02`][r02-rec] |
| Other parts caught up before an access | bus: a hook in each bus design | [`R2-03`][r03-impl] |
| Debug hooks with no idle cost | step: a const boolean picks a hooked step | [`R2-14`][r14-rec] |
| Frames, samples, media, firmware, input packets | host: traits bound as generic parameters | [`R2-10`][r10-impl] |
| Processor tests on vectors; headless runs | processor: a logging bus replaces the machine | [`R2-15`][r15-impl] |
| Guest registers reachable by offset | engine: a C-layout record | [`R2-01`][r01-impl] |

The video, audio, media, and firmware studies add their own lists of what crosses the contract
([`R2-04`][r04-impl]; [`R2-06`][r06-impl]; [`R2-11`][r11-impl]; [`R2-12`][r12-impl]);
`R2-10` gathers them, and none asks for a different architecture.
The standard library's offset macro, stable since 1.77.0, gives a field's offset in bytes,
and its page warns that layout "is, in general, subject to change" without an explicit representation
([`offset_of`][std-offset]); so the register record takes a C representation (inference).

The two Rust contracts were re-read against these demands. jgenesis's core trait takes its four host services
as generic parameters of an advance call that runs a small amount of time, reports the frame rate as a 64-bit float,
takes samples one stereo pair at a time, and requires the bincode 2 encoding of its state
([`frontend.rs`][jg-front], lines 186 to 448; observed).
TetaNES's facade owns the whole console, runs by frame, scanline, instruction,
or a span in seconds given as a 32-bit float, and offers save and load through a path as well as a reader and writer
([`control_deck.rs`][teta-deck], lines 1 to 31, 1050 to 1190, and 1400 to 1430; observed).
Both meet the static dispatch and the absence of globals that `R2-10` asks for; neither runs to an integer target time,
jgenesis ties its state to a crate whose development has ended ([`R2-08`][r08-enc]),
and TetaNES's paths fall short of `R2-11`'s rule that a core never sees one (inference).

Three demands pull against each other (inference).
A snapshot made by clone and frames written into buffers the host owns meet only
if the core's own frame buffer stays out of the copy or costs little in it:
jgenesis's partial clone leaves out ROMs and frame buffers,
and TetaNES clones into the allocation left by the previous frame ([`R2-08`][r08-snap]).
The recompiler's seams, a host-pointer page table and a register record reached by offset,
need unsafe code that `R2-02` leaves for the owner to allow or refuse.
And saved resampler state uses floats,
so its arithmetic keeps to the correctly rounded operations that [`R2-08`][r08-det] allows.

### Language rules that decide which patterns are sound

A shared reference normally forbids mutation of its target; the unsafe cell is the only way to lift that,
and two mutable references to the cell itself are still undefined behaviour ([Reference, interior mutability][ref-im]).
The standard library ranks the cells below ordinary borrowing: "inherited mutability is preferred,
and interior mutability is something of a last resort."
Its run-time-checked cell panics when a borrow breaks the rules ([`std::cell`][std-cell]).

The optimiser keeps values in registers and reorders memory accesses only where it can prove
that no other pointer reaches the memory, and "writes are the primary hazard for optimizations";
raw pointers carry no aliasing promise of their own ([Rustonomicon, aliasing][nom-alias]).
A design with one mutable path gives the optimiser those facts; shared handles
and raw pointers withdraw them (inference).
The borrow checker accepts mutable borrows of disjoint fields of one structure at once,
but not of disjoint parts of a slice or container, which need unsafe code inside a safe function
([Rustonomicon, splitting borrows][nom-split]).
Since Rust 1.86.0 the slice type has a method that returns mutable references to several indices after checking
that they differ ([slice][std-slice];
observed), so an arena can lend two devices at once without unsafe code (inference).

Mutable statics are discouraged: in the 2024 edition, a lint that denies by default rejects taking a reference to one,
and the guide says that doing so in breach of the aliasing rule has always been undefined behaviour
([Edition Guide][ed-static]).
With `R2-10`'s findings that ares keeps each core as global chips and
that melonDS had to refactor away from global state to run several instances ([`R2-10`][r10-inst]),
this argues against the C emulators' global machine as a Rust pattern (inference).

Two rules tie ownership to snapshots and threads.
Cloning the standard counted pointer "creates another pointer to the same allocation"
([counted pointer][std-rc]),
so a derived clone of a core that holds such handles shares devices with the original (inference).
The thread-transfer marker is implemented by the compiler,
and the single-threaded counted pointer is the page's example of a type that may not move between threads
([`Send`][std-send]; observed), so the compiler refuses to hand such a core to an emulation thread (inference).
The standard ordered map iterates "sorted by key"
([ordered map][std-btree]),
while the standard hash map is randomly seeded ([`R2-08`][r08-det]);
the ordered map is the standard choice for keyed collections inside emulated state (inference).

### Ownership patterns and what each costs

| Pattern | Example | Unsafe needed | What checks it | Clone is a snapshot |
|---|---|---|---|---|
| One owner lends the bus each step | mooneye-gb, jgenesis | none | compiler | yes |
| One container with methods | TetaNES 0.15.0 | none | compiler | yes |
| Tree with take and return | MartyPC | none | compiler; a re-entrant call is unresolved | yes |
| Arena or vector with indices | none studied | none; a checked method for two | compiler; bounds panics | yes |
| Run-time-checked shared cells | moa | none | panics at run time | no: shares devices |
| Statically checked cells | none studied | inside the crate only | compiler | not shown |
| Counted handles, unchecked | rustboyadvance-ng | hidden behind safe calls | nothing | no: shares devices |
| Raw pointers | jgenesis 32X, dust | at each dereference | Miri on runs made (jgenesis); none (dust) | no |
| Channels | edges only | none | compiler | not applicable |

Sources: [`R2-02`][r02-own] and [the Rust study][r67-cmp] for the examples; [`std::cell`][std-cell], [qcell][qcell],
[slotmap][slotmap], and [Miri][miri] for the checks.
The last column is an inference from the counted-pointer rule above; for raw pointers,
an address does not survive a round trip through a file (inference).

TetaNES 0.15.0 (2026-08-06) flattened ownership so that one container holds the whole console,
replaced its memory traits with methods on that container, deleted nine traits, and broke every earlier save state
([TetaNES changelog][teta-log], lines 290 to 299; paraphrased).
The same shape has not been shown with more than one processor ([the Rust study][r67-teta]).

The case one owner cannot express is jgenesis's 32X, where one SH-2 runs the other inside its access.
The author's post says that lockstep fixed the fault but "tanked emulator performance",
that attempts to catch one processor up when the other touched a communication port failed,
and that he instead ordered port accesses by cycle count, which let the SH-2s run in batches of 15 instructions
([32X post][jg-32x]; lead).
The jgenesis study records a later forced sync on port access ([jgenesis][r62-time]; secondary).

qcell 0.5.5 offers cells whose borrows are checked at compile time against a separate owner,
passed down as part of a context; three of its four cell types have no run-time borrow or owner checks
and no space overhead per cell, and all can borrow at most three objects at once
([qcell][qcell], "Comparison of cell types").
That is the one-owner pattern with devices reachable from several places,
and the three-object limit bites a DMA unit that reads one device and writes another
while a third holds the bus (inference).
No studied emulator uses it (searched the notes for the crate's name).

slotmap 1.1.1 stores values in a vector, versions its keys so that a removed key stays removed,
and keeps keys valid across serialisation ([slotmap][slotmap]).
A console's devices are fixed at power-on, so the versioning is not needed;
a plain vector or a structure of named fields serves, as MartyPC and TetaNES use (inference).
A RustConf 2018 talk argues for indices into vectors as the first tool for such state in Rust
([talk notes][kyren]; lead).

Inside a core, a bus access needs its answer in the same cycle,
so a channel adds a round trip per access and keeps order only if one thread drains it in a fixed order (inference);
no studied emulator couples devices by messages
(searched the Rust, jgenesis, memory, and timing notes for "channel"; [standard channels][std-mpsc]).
bevy_ecs 0.20.1 stores components in tables or sparse sets and runs systems in parallel by default,
scheduling them from their declared access ([bevy_ecs][bevy]).
A machine has a few unique devices that interact every cycle in a fixed order,
and a parallel executor would make that order depend on scheduling (inference);
no studied emulator uses an entity-component design
(searched every note for "ECS", "entity component", "slotmap", "arena", and "generational").

Miri checks raw pointers against Stacked Borrows, experimental,
with Tree Borrows as an option that is "even more experimental"
([Miri README][miri], lines 20 to 23 and 525 to 529);
Stacked Borrows is the stricter target for CI (inference),
and a clean run covers only the runs made ([`R2-02`][r02-own]).

### Static and dynamic dispatch

Rust copies a generic item for each concrete type: "The result is fast programs,
but it comes at the cost of compile time" and binary size ([rustc development guide][dev-mono]).
The instances a crate uses are generated in that crate, while a plain function of another crate is not
(same page),
and generic code may be optimised with the settings of the crate that instantiates it ([Cargo profiles][cargo-prof]).
So a processor generic over its bus is compiled inside each system crate, where the bus's methods can be inlined,
and building dependencies at a higher optimisation level may not speed it (inference).

A trait-object call loads a function pointer from the vtable and calls it indirectly
([Reference, trait objects][ref-dyn]).
A trait can be a trait object only if its dispatchable methods take no type parameters
([Reference, traits][ref-traits]), so a bus trait generic over access width cannot be one (inference).
The Rust emulators use trait objects at host edges, in debuggers, for MartyPC's video cards,
and for renderer stages and audio sinks, never between processor and memory
([the Rust study][r67-cmp]; [jgenesis][r62-rust]; secondary).

An enum is as large as its largest variant, and a type over 128 bytes is copied by a call rather than inline code
([Performance Book, type sizes][perf-sizes]).
TetaNES measured both directions: un-boxing its 2 KiB work RAM made it 1.2% slower,
boxing one 72-byte board 2.2% faster, and its README says neither follows from size alone
([TetaNES benchmark README][teta-bench], lines 142 to 146).
The same file sets the noise those figures sit in: "Basic-block placement alone is worth ±3% here",
so each variant is built at two code layouts and a sign is believed only when both agree,
for changes accepted or rejected on their measured speed (lines 109 to 124).
It finds that its two bounds-checked hot reads cost at most about 0.5%, so unchecked indexing "has nothing to buy"
(lines 161 to 164);
that "Full LTO buys nothing" for its single-crate core, 3.007 against 3.014 ms
(line 175); and that a clone is 1.6 to 5.1 times faster per snapshot than serialising (lines 147 to 150).
Several findings name commercial games as inputs
(lines 142 to 150),
and the sample table runs a commercial corpus on one desktop
(lines 191 to 205);
the committed default input is one homebrew ROM
(lines 13 and 33),
so Rustalgia cannot reproduce the published figures from material it may hold; this is recorded as a legal limit,
and [`R5-04`][ph5] needs a corpus of test ROMs and homebrew (inference).

Const parameters may be only integers, characters, and booleans, and must stand alone inside a type
([Reference, generics][ref-gen]);
a type of the program's own, such as an enum,
cannot be one (inference). jgenesis makes access size a const parameter
and dust selects access kinds by a type parameter ([`R2-02`][r02-disp]; secondary).
Each value costs a compiled copy: jgenesis's author wrote that the SH-2 code "essentially now gets compiled twice,
once with the hooks and once without"
([jgenesis][r62-rust]; secondary),
and Mesen builds a side-effect-free twin of nine processors by a second compile in C++ ([Mesen][r61-dbg]; secondary).
No compile-time figure for any studied emulator's generic processors was found
(R1-62's open questions; TetaNES's benchmark README searched for "compile").

### Sharing processors and chips across systems

jgenesis is the one project whose manifests were read where a processor crate serves more than one system.
Its Z80 crate is a dependency of the Master System and Game Gear core
([manifest][jg-smsgg], line 15)
and of the Genesis core, which also takes the 68000 and SH-2 crates
([manifest][jg-gen], lines 16 to 22); the Sega CD core takes the 68000 again ([manifest][jg-scd], lines 16 to 18).
The SNES coprocessor crate takes the ARM7TDMI and 65816 crates
([manifest][jg-copro], lines 12 to 13),
and the ARM's second user, the GBA core, is an inference from the study's list of systems.
The Game Boy core names no processor crate
([manifest][jg-gb], lines 8 to 19), so its processor lives inside it (inference).

The processor crates are small: the Z80's normal dependencies are the shared common crate, a logging crate,
and an optional state encoding that cores switch on where they save the processor
([manifest][jg-z80], lines 8 to 16; observed).
That common crate also holds modules for cheats, patches, executable paths, and AppImage detection
([crate root][jg-common], lines 1 to 18; observed),
so a processor pulls host-flavoured helpers in with its contract (inference). rustboyadvance-ng's processor crate,
which serves one system, always depends on the project's utility crate, two terminal-colour crates, and GDB stub crates
([manifest][rbng-arm], lines 8 to 30).
No bus trait is shared between jgenesis's processor crates ([jgenesis][r62-proc]),
and the project shares no scheduler ([jgenesis][r62-time]); [`R1-90`][r90-share] names the cost,
that each new system starts its timing again.

Pinky keeps its 6502 interpreter in its own crate
and says it could serve other 6502 machines ([Pinky][pinky]). moa's workspace splits into core, 68000, Z80,
and Yamaha crates, and its author built the TRS-80 mostly to test the Z80 before the Genesis used it ([moa][moa]),
so moa is a second project where a processor serves more than one system.
Standalone processor crates exist on crates.io:
[`mos6502`][c-6502] 0.10.1 and [`iz80`][c-iz80] 0.5.1 under BSD-3-Clause,
[`z80`][c-z80] 2.0.0 and [`r68k`][c-r68k] 0.2.2 under MIT, and [`m68000`][c-68k] 0.2.3 under MPL-2.0;
none of the emulators read depends on one (observed in the manifests above; licences as each record declares them).

### Generic machine frameworks

moa is the one Rust project found that is built as a framework of interchangeable devices.
Its author chose traits over enums because enums "for the different devices in the system would be too tightly-coupled"
([moa post][moa-post], "The Memory"),
put devices in counted boxes so that one device can be reached through two traits,
and calls the run-time cost marginal beside instruction decode (same post, "Box It Up").
The same post names the faster route, a static machine configuration with types known at compile time,
as in Clock Signal (secondary), and its price:
"The downside is that each machine requires more machine-specific top level code to tie the pieces together." moa's
README states how far the framework has carried: the Genesis plays a fair number of games with no audio, in NTSC only
and one video mode, and the Macintosh ROM does not boot ([moa][moa]); nothing read says the framework caused these gaps,
so they limit only what it has shown (inference).

Its author later published the README of emulator-hal,
a set of traits for the memory bus and stepping "to allow easier code reuse",
modelled on the embedded hardware-abstraction crates ([emulator-hal][ehal]); crates.io has no such crate
(research log), and no other emulator was found to use it (searched crates.io by name).
The same author's [femtos][femtos] 0.1.1 is a femtosecond time type for simulation,
the one published emulator-oriented time crate found
(searched crates.io's emulators category);
`R2-03` owns the time unit. zinc64 describes itself as a C64 toolkit whose chips can be swapped,
built to model interactions between chips without coupling them ([zinc64][zinc64]).

MAME's device model, a validated tree of devices wired by declared look-ups, is set out in [its study][r54-dev];
[`R2-02`][r02-frame] records slow remapping and map state outside saved state,
[`R1-90`][r90-dev] save states opt-in per driver, and [`R1-90`][r90-rec] a breadth that only arcade boards need.

Where Rust projects tried trait-heavy designs, they cut them back.
TetaNES 0.15.0 removed nine traits "because nothing in the workspace was generic over them"
([the Rust study][r67-teta-bus]; secondary),
and rustboyadvance-ng's author wrote "my ownership design sucks" beside the back-pointers of its device hub
([the Rust study][r67-rbng-bus]; secondary).

### Crates, features, and targets

| Project | Core crate's own dependencies | Source |
|---|---|---|
| GameRoy | none at run time; one optional trace crate | [core manifest][gr-core], lines 19 to 24 |
| dust | six, one of them an unpinned git crate | [core manifest][dust-core], lines 33 to 39 |
| TetaNES | eleven, among them a home-folder crate | [core manifest][teta-core], lines 36 to 53 |
| MartyPC | 27, and seven more by target or option; among them TOML and regex | [core manifest][marty-core], 13 to 55 |
| rustboyadvance-ng | about forty, among them a command-line parser | [core manifest][rbng-core], lines 8 to 50 |

Counts are of dependency lines in the manifests (observed); "about" marks a count by eye.
GameRoy keeps its recompiler in a separate crate that depends on the core and on `dynasmrt`
([recompiler manifest][gr-jit], lines 9 to 30),
the one Rust emulator read with a recompiler outside its core, and its workspace adds native, web, Android,
and libretro crates ([workspace][gr-root], lines 1 to 3). boytacean takes the opposite route and puts its web, Python,
and SIMD bindings behind features of the core package ([boytacean record][c-boyta]; observed).
`tetanes-core` 1.0.0 is published and versioned apart from the application
([core manifest][teta-core], lines 1 to 5),
while dust's core cannot be published and depends on a git crate with no licence that the register walls
([core manifest][dust-core], lines 1 to 5 and 34).

The Cargo Book says that Cargo builds a dependency with the union of the features every user enables,
so "features should be additive"; for optional no-std support it advises a feature that adds the standard library,
and against mutually exclusive features ([Cargo features][cargo-feat], "Feature unification").
The cores read use features of four kinds
(observed in the manifests cited):
optional integrations such as state encoding; hardware variants, as MartyPC's video cards; API visibility,
as TetaNES's unstable feature; and accuracy knobs that change emulated behaviour, as dust's features for prefetch,
pipeline reloads, and interlocks ([core manifest][dust-core], lines 7 to 31), which are off in releases,
so the tested and shipped builds differ ([the Rust study][r67-cmp]).
A feature that changes behaviour breaks the additive rule:
any crate in the graph that enables it changes the machine for every other user (inference). jgenesis keeps `serde`
and `clap` in separate settings crates so that their derives re-run only when needed
([`ARCHITECTURE.md`][jg-arch], line 22).

No core crate read declares no-std: the pinned crate roots of TetaNES, dust, jgenesis's processors,
[rustboyadvance-ng][rbng-lib], [MartyPC][marty-lib], and [GameRoy][gr-lib] were searched for it,
and gopher64's code is walled and was not read. dust enables nightly features at its root
([crate root][dust-lib], line 1; observed).
RustZX ships a separate no-std core that still needs a global allocator ([RustZX][rustzx]),
and zinc64's core is no-std with a default feature that adds the standard library ([zinc64 record][c-zinc]).
The no-std attribute only stops the crate itself from linking the standard crate automatically;
the Reference says that a dependency can still link it into the program ([Reference, preludes][ref-prelude]).
So the guard is a CI build for a target that has no standard library:
there a core whose dependency needs it fails to compile, a stronger check than a ban list,
at the cost of the standard hash map and I/O (inference; not tested).
That the ordered map lives in the allocation crate is from memory.

The WebAssembly target `wasm32-unknown-unknown` is Tier 2: the standard library compiles, but printing does nothing,
file access fails, and spawning a thread panics, while `core` and `alloc` are fully supported;
the target aborts on panic by default ([rustc book, wasm32][rustc-wasm]).
TetaNES's manifest notes that a documentation build of its core alone fails on that target,
because only the final application can enable the random-number crate's web backend
([core manifest][teta-core], lines 15 to 16); a deterministic core has no use for a random source (inference).

Since Rust 1.81, a panic that reaches a non-unwinding ABI such as the C ABI aborts the process
([Rust 1.81.0][blog-181]), and the catching function "might not catch all Rust panics" ([`catch_unwind`][std-catch]).
TetaNES's libretro build needs unwinding, so its profile differs, and the libretro crate refuses to build under abort
([workspace manifest][teta-root], lines 93 to 100; [`Makefile.toml`][teta-make], lines 111 to 112).
The lint that catches any unsafe code is allowed by default and can be raised to forbid it per crate
([rustc lints][rustc-lints]),
so a workspace can forbid unsafe code in its core crates and confine it to named ones (inference);
each exception crate then needs its own full lint table ([`R4-13`][p413-lints]).

### Build profiles, generated tables, and compile cost

Cargo's release profile has 16 code-generation units, no overflow checks, and only thin local link-time optimisation;
the dev profile has 256 units, checks overflow, and does not optimise ([Cargo profiles][cargo-prof]).
TetaNES and GameRoy set the dev profile to optimisation level 1
([TetaNES workspace][teta-root], lines 71 to 75; [GameRoy workspace][gr-root], lines 121 to 122),
and jgenesis adds a dev-fast profile at level 1 because "most of the emulators are unusably slow without optimizations"
([jgenesis workspace][jg-root], lines 138 to 145; the rest in [`R4-12`][r412-prof]);
none of the three turns overflow checks on in any profile.
Each also has a profile with full link-time optimisation and one code-generation unit:
jgenesis's release-lto beside a thin-LTO release (lines 151 to 164), TetaNES's release
(lines 86 to 91), and GameRoy's fast profile (lines 143 to 150).
So register arithmetic that relies on wrapping uses explicit wrapping operations,
or the dev build panics where release wraps (inference).
The Performance Book puts link-time optimisation at 10 to 20% or more and profile-guided optimisation at 10% or more,
and ends "Benchmark all changes, one at a time" ([Performance Book, build configuration][perf-build]; secondary).
TetaNES trains its profile-guided build on eleven test ROMs ([`Makefile.toml`][teta-make], lines 67 to 92).

Decode tables are built four ways (see [`R2-01`][r01-interp]).
A build script cannot use the crate it builds, since it runs before the package's own dependencies are built
(inference from [Cargo build scripts][cargo-build]),
which is why rustboyadvance-ng copies its decoder; a separate decoder crate used as a build dependency avoids that
(inference, as the Rust study also infers).
Const evaluation allows loops, but a loop index is a value, not a const argument,
so it cannot pick a differently specialised handler per entry
([Reference, constant evaluation][ref-const]; inference); a build script or a macro is still needed for that.
TetaNES generates its board enum from one table in a declarative macro, and gives each row an identifier assigned once,
because with a derived tag "reordering rows silently reinterprets every existing save state"
([`mapper.rs`][teta-mapper], lines 217 to 260).

Procedural macros live in their own crate and "have the same security concerns that Cargo's build scripts have"
([Reference, procedural macros][ref-proc]).
A rustc developer measured serde's derives at 23 and 159 lines for a two-field structure
([macro output post][nn-macro]; lead),
and the 2025 compiler survey found derive expansion not yet cached,
with fewer dependencies and split crates as the users' main remedies ([survey results][blog-survey]).
The Performance Book names a tool that lists the functions emitting the most LLVM IR,
among which generic functions are often the largest ([Performance Book, compile times][perf-compile]; secondary).
A core generic over its frontend is compiled once for each frontend type, so build time grows with cores times frontends
(inference from [Cargo profiles][cargo-prof]).

## Options and trade-offs

The four options differ in how a machine is assembled from its parts.
Each sits under the contract that `R2-10` recommends, and each has the same parts.

### 1. One crate per system, with shared processor and chip crates

- **What:** each system is a crate that owns its machine by value and implements the core trait,
  lending each processor a context per step,
  with cross-device behaviour on the owner ([TetaNES][r67-teta]) or a view assembled per step ([`R2-02`][r02-own]);
  processors and recurring chips are crates generic over a bus trait of their own,
  and a shared contract crate holds the time type and event queue.
- **Costs:** a compiled copy of each processor in every system crate that uses it, and two with a hooked step,
  with no published figure (R1-62's [open questions][r62-open]); each system writes its own loop
  and timing ([`R1-90`][r90-share]); two processors that run each other inside an access need unsafe code:
  jgenesis's 32X bus has three unsafe blocks, each with a safety comment, run under Miri ([`R2-02`][r02-own]),
  while an event scheduler that never runs one processor inside another's access needs none (inference).
- **Gains:** static dispatch, generics at the processor-over-bus and core-over-host seams and enums for mappers,
  coprocessors, and devices; no unsafe code elsewhere; a derived clone is deep,
  so it is a snapshot ([`R2-08`][r08-impl]); each system crate can run alone in tests (inference).
- **Used by:** jgenesis, across eleven systems ([jgenesis][r62-rust]).

### 2. A generic machine framework of device objects

- **What:** every chip a device object behind traits, with machines assembled from descriptions,
  as in MAME's C++ ([MAME][r54-dev]) and moa in Rust ([moa post][moa-post]).
- **Costs:** shared ownership through counted boxes and run-time-checked cells,
  whose broken borrows panic far from their cause
  ([qcell][qcell]; [`std::cell`][std-cell]);
  unchecked handles instead are undefined behaviour
  ([`R2-02`][r02-own]; inference there);
  trait-object calls go through a vtable
  ([Reference, trait objects][ref-dyn])
  and are not inlined ([`R2-02`][r02-disp]); a bus trait generic over width cannot be one
  ([Reference, traits][ref-traits]);
  a clone shares devices instead of copying them (inference); MAME's save states are opt-in per driver
  ([`R1-90`][r90-dev]) and its map state lies outside them ([`R2-02`][r02-frame]).
- **Gains:** devices decoupled and reusable in any machine; the lowest compile cost,
  one copy of each device (inference).
- **Used by:** MAME; moa, whose Genesis has no audio and whose Macintosh does not boot ([moa][moa]).

### 3. An entity-component or arena design

- **What:** devices as components in a world or entries in an arena, referring to each other by index, with one owner,
  the world or arena ([slotmap][slotmap]).
- **Costs:** bevy_ecs runs systems in parallel by default ([bevy_ecs][bevy]),
  which makes device order depend on scheduling unless it is held to one thread;
  a framework dependency for a few fixed devices; compile cost not measured (inference).
- **Gains:** static dispatch per component type; indices are plain data that survive serialisation ([slotmap][slotmap]);
  no unsafe code for one device and a checked standard method for two ([slice][std-slice]),
  with checked unsafe code inside slotmap.
- **Used by:** no studied emulator (searched the notes); a talk recommends indices as a first tool
  ([talk][kyren]; lead).

### 4. Generic static composition of whole machines

- **What:** a machine generic over the types of all its parts, so that each model or variant is its own instance,
  the static configuration that moa's author names as the faster route ([moa post][moa-post]).
- **Costs:** the highest compile cost: a copy per instance, per frontend type, and per hook value
  ([rustc development guide][dev-mono]);
  const parameters take no enum ([Reference, generics][ref-gen]), so every variant the user picks at run time,
  such as a model or region, becomes a separate build, and each instance has its own state type,
  so the durable format is kept per instance (inference).
- **Gains:** one owner with every type known to the compiler, fully static dispatch with inlining across parts,
  no unsafe code, and a deep clone (inference).
- **Used by:** no Rust emulator read composes a whole machine this way; jgenesis uses generics at two seams only
  ([jgenesis][r62-rust]).

| Option | Ownership | Dispatch | Unsafe | Clone is a snapshot | Compile cost |
|---|---|---|---|---|---|
| 1. Crate per system | one owner | static at two seams, enums | only for nested processors | yes | moderate |
| 2. Device framework | shared cells | trait objects | none, or unsound | no | low |
| 3. Components or arena | one owner, indices | static | none | yes | not measured |
| 4. Whole-machine generics | one owner | static throughout | none | yes | high |

The "moderate", "low", and "high" ratings in this summary are by inference.

### Recommendation

The evidence favours option 1, with option 4's generics only at the two seams and for const flags,
option 3's indices only where a machine's device set varies at run time, and no device framework.
The reasons: jgenesis carries eleven systems on reusable processors with static dispatch;
one owner is the only shape that keeps a clone a snapshot and needs no unsafe code;
moa's framework gives up the inlining its author names as the faster route, at a cost he calls marginal,
and has not shown a complete console; an entity-component scheduler works against fixed device order;
and whole-machine generics multiply build time for no gain the two seams do not already give
(inference from the options above).
The owner decides, and an ADR on core architecture records it.

The workspace shape:

```mermaid
flowchart TB
  contract["Contract crate: core trait, host-service traits, time type, event queue"]
  cpu["Processor crates: one per family, each generic over its own bus trait"]
  chips["Chip crates: recurring video and sound chips, the resampler"]
  systems["System crates: one per system, owning the machine by value"]
  engines["Recompiler crates, outside the system crates"]
  settings["Settings crates, with serde behind a feature"]
  adapters["Adapters: native frontends, C ABI, libretro, WebAssembly"]
  tests["Test crates: processor harness on a logging bus, headless runner"]
  cpu --> contract
  chips --> contract
  systems --> cpu
  systems --> chips
  engines --> systems
  adapters --> systems
  adapters --> settings
  tests --> systems
```

Contract, processor, chip, and system crates forbid unsafe code by lint,
and named crates that need unsafe code carry a Miri job under Stacked Borrows.
If the owner holds them to no-std, they build with the allocation crate only,
and CI builds them for a target that has no standard library.

The seams a first core needs, before the second is written:

1. A run call to a target time in 64-bit master-clock ticks that returns the time reached, a one-instruction step,
   and a frame call built on it ([`R2-03`][r03-impl]; [`R2-10`][r10-impl]).
2. A plain-data event queue of closed kinds, in the contract crate.
3. A bus trait per processor with `R2-02`'s fields and a catch-up hook before each access.
4. A step generic over a const boolean for debug hooks, with one run-time test of an attached tool ([`R2-14`][r14-rec]).
5. Clone as snapshot, a state hash, and a durable encoding with identifiers assigned once,
   never derived from declaration order.
6. Host services as generic parameters, and no path, global, or random source in the core.
7. A processor runnable alone on a logging test bus, and a headless entry for test runners.
8. Cargo features for optional integrations and hardware only; accuracy levels as run-time settings.

The owner also decides two things the seams depend on: the shape for two processors on one bus
(an event scheduler that never runs one inside the other's access, or guarded pointers under Miri),
and whether the core crates are held to no-std.

## Implications for Rustalgia

- **The ADR on core architecture** takes the [Recommendation](#recommendation): option 1, the workspace shape,
  and the eight seams, with the two-processor shape and no-std as the owner's named choices.
- **The core-boundary ADR from [`R2-10`][r10-impl]** gains three Rust details:
  the contract crate builds without the standard library if the owner chooses no-std; public enums of events, devices,
  and errors are marked non-exhaustive, which "has no effect" inside the defining crate and binds only across crates
  ([Reference, attributes][ref-nonex]);
  and every C-ABI export catches panics, since an uncaught one aborts
  ([Crates, features, and targets](#crates-features-and-targets)).
- **[`R4-08`][n408]** keeps recompilers in their own crates over an interpreter core, as GameRoy does,
  with the register record in C layout reached by offset; that crate is where unsafe code on the memory path sits.
- **[`R4-12`][n412]** takes the workspace shape and the profiles the findings support: dev at optimisation level 1,
  thin link-time optimisation for everyday release,
  a distribution profile with full link-time optimisation and one unit,
  to be measured since TetaNES found full LTO bought nothing for a single-crate core,
  an unwinding profile for C-ABI and libretro builds, and settings derives kept in separate settings crates;
  build time is watched per crate before crates are split
  ([Build profiles](#build-profiles-generated-tables-and-compile-cost)).
- **[`R4-13`][n413]** takes the lint that forbids unsafe code in cores, Miri under Stacked Borrows for named exceptions,
  build scripts and procedural macros as supply-chain risks, and a minimum Rust version of at least 1.86.0,
  which the checked slice method needs ([Language rules](#language-rules-that-decide-which-patterns-are-sound)).
- **The phase 5 spikes:** [`R5-03`][ph5] runs its processor crate on a logging test bus against public vectors,
  generic over that bus, and builds it without the standard library and for the WebAssembly target;
  [`R5-04`][ph5] measures its three bus designs with the catch-up hook in place and a hooked-off variant,
  at two code layouts with a stated noise floor, on test ROMs and homebrew, and reports compile time beside run time
  ([Static and dynamic dispatch](#static-and-dynamic-dispatch)).

## Open questions

- What does monomorphisation cost in build time when one processor crate serves several systems,
  with and without a hooked twin?
  No figure is published; [`R5-04`][ph5] can measure it, and [`R4-12`][n412] uses the figure.
- Does a hooked step with no tool attached cost anything measurable?
  [`R5-04`][ph5] can measure it.

## Sources

Every outside source was read on 2026-12-04; a commit in an address fixes its version,
and the Rust documentation is that of stable 1.100.1.

- Notes of this repository: [`R1-54`][r54-dev], [`R1-61`][r61-dbg], [`R1-62`][r62-rust], [`R1-67`][r67-cmp],
  [`R1-90`][r90-share], [`R1-91`][r91-reg], [`R1-92`][r92-core], [`R2-01`][r01-impl], [`R2-02`][r02-own],
  [`R2-03`][r03-rust], [`R2-04`][r04-impl], [`R2-06`][r06-impl], [`R2-07`][r07-impl], [`R2-08`][r08-snap],
  [`R2-09`][r09-impl], [`R2-10`][r10-rec], [`R2-11`][r11-impl], [`R2-12`][r12-impl], [`R2-13`][r13-impl],
  [`R2-14`][r14-reach], and [`R2-15`][r15-impl].
- Open-tier files, pinned: jgenesis [`frontend.rs`][jg-front], [workspace manifest][jg-root],
  [`ARCHITECTURE.md`][jg-arch], [common crate root][jg-common], and the manifests of the [Z80][jg-z80],
  [Master System][jg-smsgg], [Genesis][jg-gen], [Sega CD][jg-scd], [SNES coprocessor][jg-copro],
  and [Game Boy][jg-gb] crates; TetaNES [`control_deck.rs`][teta-deck], [`mapper.rs`][teta-mapper],
  [core changelog][teta-log], [benchmark README][teta-bench], [core manifest][teta-core],
  [workspace manifest][teta-root], and [`Makefile.toml`][teta-make];
  rustboyadvance-ng [core][rbng-core] and [processor][rbng-arm] manifests and [crate root][rbng-lib];
  dust [core manifest][dust-core] and [crate root][dust-lib];
  MartyPC [core manifest][marty-core] and [crate root][marty-lib]; GameRoy [workspace][gr-root], [core][gr-core],
  and [recompiler][gr-jit] manifests and [crate root][gr-lib].
- The Rust project: [`std::cell`][std-cell], [slice][std-slice], [counted pointer][std-rc], [`Send`][std-send],
  [ordered map][std-btree], [channels][std-mpsc], [`catch_unwind`][std-catch], and [`offset_of`][std-offset];
  the Reference on [interior mutability][ref-im], [trait objects][ref-dyn], [traits][ref-traits], [generics][ref-gen],
  [type system attributes][ref-nonex], [preludes][ref-prelude], [constant evaluation][ref-const],
  and [procedural macros][ref-proc]; the Rustonomicon on [aliasing][nom-alias] and [splitting borrows][nom-split];
  the Edition Guide on [mutable statics][ed-static]; the rustc book on [wasm32][rustc-wasm] and [lints][rustc-lints];
  the Cargo Book on [features][cargo-feat], [profiles][cargo-prof], and [build scripts][cargo-build];
  the [rustc development guide][dev-mono];
  the Rust Blog on [1.81.0][blog-181] (2024-09-05) and the [2025 compiler survey][blog-survey] (2025-09-10);
  the [Miri README][miri] at commit `1701b5e`.
- Crates: [qcell][qcell] 0.5.5, [slotmap][slotmap] 1.1.1, and [bevy_ecs][bevy] 0.20.1 on docs.rs;
  crates.io records of [`mos6502`][c-6502], [`iz80`][c-iz80], [`z80`][c-z80], [`m68000`][c-68k], [`r68k`][c-r68k],
  [`boytacean`][c-boyta] 0.15.0, and [`zinc64-core`][c-zinc] 0.8.0.
- Prose of sources proposed for the register: the READMEs of [moa][moa]
  (file hash `8fb516c`),
  [emulator-hal][ehal] (`7bbedd3`), [femtos][femtos] (`1c2460c`), [zinc64][zinc64] (`542845c`), [boytacean][boyta]
  (`a8e8c32`), [Pinky][pinky] (`0537463`), and [RustZX][rustzx] (`7b8f578`), each fixed by the file hash GitHub reports,
  since the guard refused a commit lookup (research log); the Rust Performance Book on [type sizes][perf-sizes],
  [build configuration][perf-build], and [compile times][perf-compile] (live site, no version shown).
- Walled prose: the moa author's [post][moa-post] of November 2021.
- Leads: the jgenesis author's [32X post][jg-32x], the [RustConf 2018 talk notes][kyren] of 2018-09-14,
  and a rustc developer's [post on macro output][nn-macro] of 2025-06-26.

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph4]: ../../../roadmap/research.md#phase-4-technology-stack
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r54-dev]: ../../emulators/multi-system/R1-54-mame.md#parts-and-the-device-model
[r61-dbg]: ../../emulators/multi-system/R1-61-mesen.md#the-debugger
[r62-rust]: ../../emulators/multi-system/R1-62-jgenesis.md#rust-design-choices-in-summary
[r62-proc]: ../../emulators/multi-system/R1-62-jgenesis.md#processors-and-buses
[r62-time]: ../../emulators/multi-system/R1-62-jgenesis.md#time
[r62-open]: ../../emulators/multi-system/R1-62-jgenesis.md#open-questions
[r67-cmp]: ../../emulators/multi-system/R1-67-rust-emulators.md#comparison
[r67-impl]: ../../emulators/multi-system/R1-67-rust-emulators.md#implications-for-rustalgia
[r67-teta]: ../../emulators/multi-system/R1-67-rust-emulators.md#tetanes
[r67-teta-bus]: ../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-3
[r67-rbng-bus]: ../../emulators/multi-system/R1-67-rust-emulators.md#buses-and-devices-2
[r90-share]: ../synthesis/R1-90-functional-area-map.md#what-the-multi-system-emulators-share-and-what-they-never-share
[r90-rec]: ../synthesis/R1-90-functional-area-map.md#recommendation
[r90-dev]: ../synthesis/R1-90-functional-area-map.md#a-device-model-framework
[r91-reg]: ../synthesis/R1-91-development-patterns.md#regrets-and-their-lessons
[r91-impl]: ../synthesis/R1-91-development-patterns.md#implications-for-rustalgia
[r92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[r01-interp]: ../techniques/R2-01-cpu-execution.md#interpreter-design-decode-tables-and-dispatch
[r01-impl]: ../techniques/R2-01-cpu-execution.md#implications-for-rustalgia
[r02-own]: ../techniques/R2-02-memory.md#ownership-in-rust
[r02-disp]: ../techniques/R2-02-memory.md#dispatch-cost-in-rust
[r02-frame]: ../techniques/R2-02-memory.md#a-framework-of-device-objects
[r02-rec]: ../techniques/R2-02-memory.md#recommendation
[r03-rust]: ../techniques/R2-03-timing-and-scheduling.md#rust-mechanisms-for-each-model
[r03-impl]: ../techniques/R2-03-timing-and-scheduling.md#implications-for-rustalgia
[r04-impl]: ../techniques/R2-04-video-2d.md#implications-for-rustalgia
[r06-impl]: ../techniques/R2-06-audio.md#implications-for-rustalgia
[r07-impl]: ../techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r08-snap]: ../techniques/R2-08-save-states.md#snapshots-in-memory-clone-or-serialise
[r08-enc]: ../techniques/R2-08-save-states.md#rust-encodings-and-their-limits
[r08-det]: ../techniques/R2-08-save-states.md#what-breaks-determinism
[r08-impl]: ../techniques/R2-08-save-states.md#implications-for-rustalgia
[r09-impl]: ../techniques/R2-09-netplay.md#implications-for-rustalgia
[r10-rec]: ../techniques/R2-10-core-and-frontend.md#recommendation
[r10-impl]: ../techniques/R2-10-core-and-frontend.md#implications-for-rustalgia
[r10-inst]: ../techniques/R2-10-core-and-frontend.md#instances-and-process-wide-state
[r11-impl]: ../techniques/R2-11-media-formats.md#implications-for-rustalgia
[r12-impl]: ../techniques/R2-12-firmware.md#implications-for-rustalgia
[r13-impl]: ../techniques/R2-13-input-and-peripherals.md#implications-for-rustalgia
[r14-reach]: ../techniques/R2-14-debugging-and-tools.md#reaching-into-the-core-without-slowing-it
[r14-rec]: ../techniques/R2-14-debugging-and-tools.md#recommendation
[r15-impl]: ../techniques/R2-15-verifying-accuracy.md#implications-for-rustalgia
[jg-front]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/frontend.rs
[jg-root]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/Cargo.toml
[jg-arch]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/ARCHITECTURE.md
[jg-common]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/common/jgenesis-common/src/lib.rs
[jg-z80]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/cpu/z80-emu/Cargo.toml
[jg-smsgg]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/smsgg-core/Cargo.toml
[jg-gen]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/Cargo.toml
[jg-scd]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/segacd-core/Cargo.toml
[jg-copro]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/snes-coprocessors/Cargo.toml
[jg-gb]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/gb-core/Cargo.toml
[jg-32x]: https://jsgroth.dev/blog/posts/adventures-in-32x-emulation/
[teta-deck]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/control_deck.rs
[teta-mapper]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/mapper.rs
[teta-log]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/CHANGELOG.md
[teta-bench]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/benches/README.md
[teta-core]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/Cargo.toml
[teta-root]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Cargo.toml
[teta-make]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/Makefile.toml
[rbng-core]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/Cargo.toml
[rbng-lib]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/core/src/lib.rs
[rbng-arm]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/arm7tdmi/Cargo.toml
[dust-core]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/Cargo.toml
[dust-lib]: https://github.com/kelpsyberry/dust/blob/76d79f25e4ea3ce355c4ac868f5ac9a233e64b89/core/src/lib.rs
[marty-core]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/Cargo.toml
[marty-lib]: https://github.com/dbalsom/martypc/blob/05c0d088e84ad6bbfac9b3f0d051e7eadefd9f44/crates/lib/marty_core/src/lib.rs
[gr-root]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/Cargo.toml
[gr-core]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/core/Cargo.toml
[gr-lib]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/core/src/lib.rs
[gr-jit]: https://github.com/rodrigodd/gameroy/blob/a5acdc921c0561ed93a077622b598df0e068583c/jit/Cargo.toml
[moa]: https://github.com/transistorfet/moa/blob/main/README.md
[moa-post]: https://jabberwocky.ca/posts/2021-11-making_an_emulator.html
[ehal]: https://github.com/transistorfet/emulator-hal/blob/main/README.md
[femtos]: https://github.com/transistorfet/femtos/blob/main/README.md
[zinc64]: https://github.com/digitalstreamio/zinc64/blob/main/README.md
[pinky]: https://github.com/koute/pinky/blob/master/README.md
[rustzx]: https://github.com/rustzx/rustzx/blob/master/README.md
[boyta]: https://github.com/joamag/boytacean/blob/master/README.md
[c-6502]: https://crates.io/crates/mos6502
[c-iz80]: https://crates.io/crates/iz80
[c-z80]: https://crates.io/crates/z80
[c-68k]: https://crates.io/crates/m68000
[c-r68k]: https://crates.io/crates/r68k
[c-boyta]: https://crates.io/crates/boytacean
[c-zinc]: https://crates.io/crates/zinc64-core
[qcell]: https://docs.rs/qcell/0.5.5/qcell/
[slotmap]: https://docs.rs/slotmap/1.1.1/slotmap/
[bevy]: https://docs.rs/bevy_ecs/0.20.1/bevy_ecs/
[kyren]: https://kyren.github.io/2018/09/14/rustconf-talk.html
[nn-macro]: https://nnethercote.github.io/2025/06/26/how-much-code-does-that-proc-macro-generate.html
[perf-sizes]: https://nnethercote.github.io/perf-book/type-sizes.html
[perf-build]: https://nnethercote.github.io/perf-book/build-configuration.html
[perf-compile]: https://nnethercote.github.io/perf-book/compile-times.html
[std-cell]: https://doc.rust-lang.org/std/cell/index.html
[std-slice]: https://doc.rust-lang.org/std/primitive.slice.html
[std-rc]: https://doc.rust-lang.org/stable/std/rc/struct.Rc.html
[std-send]: https://doc.rust-lang.org/stable/std/marker/trait.Send.html
[std-btree]: https://doc.rust-lang.org/stable/std/collections/struct.BTreeMap.html
[std-mpsc]: https://doc.rust-lang.org/std/sync/mpsc/index.html
[std-catch]: https://doc.rust-lang.org/stable/std/panic/fn.catch_unwind.html
[std-offset]: https://doc.rust-lang.org/stable/std/mem/macro.offset_of.html
[ref-im]: https://doc.rust-lang.org/reference/interior-mutability.html
[ref-dyn]: https://doc.rust-lang.org/reference/types/trait-object.html
[ref-traits]: https://doc.rust-lang.org/reference/items/traits.html
[ref-gen]: https://doc.rust-lang.org/reference/items/generics.html
[ref-nonex]: https://doc.rust-lang.org/stable/reference/attributes/type_system.html
[ref-prelude]: https://doc.rust-lang.org/stable/reference/names/preludes.html
[ref-const]: https://doc.rust-lang.org/reference/const_eval.html
[ref-proc]: https://doc.rust-lang.org/reference/procedural-macros.html
[nom-alias]: https://doc.rust-lang.org/nomicon/aliasing.html
[nom-split]: https://doc.rust-lang.org/nomicon/borrow-splitting.html
[ed-static]: https://doc.rust-lang.org/edition-guide/rust-2024/static-mut-references.html
[rustc-wasm]: https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html
[rustc-lints]: https://doc.rust-lang.org/rustc/lints/listing/allowed-by-default.html
[cargo-feat]: https://doc.rust-lang.org/cargo/reference/features.html
[cargo-prof]: https://doc.rust-lang.org/cargo/reference/profiles.html
[cargo-build]: https://doc.rust-lang.org/cargo/reference/build-scripts.html
[dev-mono]: https://rustc-dev-guide.rust-lang.org/backend/monomorph.html
[blog-181]: https://blog.rust-lang.org/2024/09/05/Rust-1.81.0/
[blog-survey]: https://blog.rust-lang.org/2025/09/10/rust-compiler-performance-survey-2025-results/
[miri]: https://github.com/rust-lang/miri/blob/1701b5e1c9914855de3e98e1ce5c4a1bbe8e78d8/README.md
[r412-prof]: R4-12-workspace-and-releases.md#linkers-debug-information-and-profiles
[n408]: R4-08-recompilation-in-rust.md
[n412]: R4-12-workspace-and-releases.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
[p413-lints]: R4-13-supply-chain-msrv-unsafe.md#rules-and-lints-that-make-unsafe-code-reviewable
