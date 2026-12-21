---
title: Give every processor an interpreter and one seam for other engines
status: approved
date: 2026-12-16
---

# Give every processor an interpreter and one seam for other engines

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Interpreters only, with no seam](#interpreters-only-with-no-seam)
  - [A recompiler for each processor family and host](#a-recompiler-for-each-processor-family-and-host)
  - [An interpreter as the reference, a seam from the first core, and engines beside it](#an-interpreter-as-the-reference-a-seam-from-the-first-core-and-engines-beside-it)
  - [Translating games ahead of time](#translating-games-ahead-of-time)
- [Decision](#decision)
  - [Where each engine lives](#where-each-engine-lives)
  - [The seam](#the-seam)
  - [Blocks and time](#blocks-and-time)
  - [Which engine runs](#which-engine-runs)
  - [Engines and state](#engines-and-state)
  - [The page table](#the-page-table)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

An engine is the code that runs a console's processor.
An interpreter reads one guest instruction at a time and carries it out.
A recompiler translates blocks of guest code into host machine code as the game runs,
which is several times faster and needs memory the host lets a program execute.
This ADR decides what every processor offers so that a faster engine can be added later, and where each kind lives.
The first core's processor is written against it.

Constraints:

- Every processor from the Game Boy to the DS can run interpreted
  (inference, in R2-01);
  the GameCube and Wii need a recompiler, and by R2-01's inference the PS2; the Nintendo 64, PS1, Saturn,
  and Dreamcast are unmeasured ([`R6-03`][r603-seam]).
- No store build for the iPhone may recompile, and a dormant recompiler in one is a review risk ([`R3-01`][r301-rec]).
- A recompiler ran at 3.8 to 5.3 times the speed of an interpreter on one laptop (tested locally, in [`R5-07`][s507]).
  The phone runs that would place the iPhone's interpreter line were deferred by the owner on 2026-12-13.
- Recompilers written for each host drifted apart and stalled in the studied projects ([`R4-08`][r408-opt]).
- [`R2-01`][r201-imp] asks for a page table of host pointers from the first core;
  [ADR 0007][adr7] chose a matched decoder and left a recompiler's page table open.
- [`R6-04`][r604-imp] gives seeds A-20 to A-22 to this ADR ([`R6-04`][r604-arch]):
  no recompiler in an iPhone store build, an interpreter for every processor as the reference,
  and a declaration by each core.

Already decided, and not reopened here: Engines depend on Processors and on no system,
and an adapter joins an engine to a system
([ADR 0008][adr8]);
a host runs a core to a target time, and steps one instruction for a debugger
([ADR 0009][adr9]);
each core chooses its grain, parts that share a bus catch up at the access, any overshoot is bounded and reported,
and an engine counts in its processor's cycles ([ADR 0010][adr10]); a core owns its state by value ([ADR 0011][adr11]).

Handed to this ADR: whether a cached or intermediate-form interpreter sits in Processors or in Engines
([ADR 0008][adr8]);
a core's declaration of whether it needs a recompiler
([ADR 0009][adr9]);
the rounding of a target, and processors whose cycles vary in length ([ADR 0010][adr10]); and an engine's settings
([ADR 0012][adr12]).

Left to design: an intermediate form, a code generator, the executable-memory crate's rules for each host,
the page table, the length of a block, and how compiled code is kept correct.
[`R4-08`][r408-rec] recommends a shared intermediate form lowered to Cranelift.
Left to the engineering rules: the policy on unsafe code, and whether the no-std crates may allocate.

## Options considered

[`R2-01`][r201-opt] weighed five strategies, and [`R4-08`][r408-opt] three back ends and none; they are grouped here.

### Interpreters only, with no seam

- **What:** a plain interpreter for each processor, and a cached one for the heavier guests;
  nothing kept for a recompiler.
- **For:** no unsafe code on code pages, one engine on every host, and exact timing and stepping.
- **Against:** the GameCube and Wii stay out of reach on phones, and by inference the PS2 ([`R4-08`][r408-opt]).
- **Evidence:** used by SameBoy, mGBA, bsnes, Mesen, jgenesis, and the five Rust emulators ([`R4-08`][r408-opt]).

### A recompiler for each processor family and host

- **What:** a recompiler written by hand for each guest family and each host architecture.
- **For:** code shaped to the guest, with no compiler latency beyond encoding (inference, in R4-08).
- **Against:** one emitter for each host and guest; the studied ones drift and stall; nothing for the iPhone.
- **Evidence:** used by Dolphin, PCSX2, melonDS, and DuckStation ([`R4-08`][r408-opt]).

### An interpreter as the reference, a seam from the first core, and engines beside it

- **What:** every processor has a plain interpreter and offers the same small seam;
  a cached interpreter or a recompiler fills that seam later.
- **For:** a faster engine can grow one instruction class at a time, checked against the interpreter.
- **Against:** the first processors carry a seam nothing else uses until much later.
- **Evidence:** [`R2-01`][r201-rec] and [`R4-08`][r408-rec] recommend the layers, and their Implications give the seam
  ([`R2-01`][r201-imp]; [`R4-08`][r408-imp]).

### Translating games ahead of time

- **What:** translate each game to host code before it runs.
- **For:** no translation at run time.
- **Against:** every such product found ships output for each game, or needs data for each game
  (inference, in [`R4-08`][r408-legal]), and R4-08 records it as a legal risk.
- **Evidence:** [`R2-01`][r201-opt], option 5, which [`R2-01`][r201-rec] leaves out.

## Decision

We will give every processor a plain interpreter, which is the reference,
and have every processor crate offer one seam that any other engine fills.
Recompilers sit in the Engines module, behind a build feature that an iPhone store build never enables.
This is [`R6-03`][r603-c5]'s recommended decision, which that note leaves to the owner.

### Where each engine lives

An arrow marked "fills" means an engine implements the seam; every other arrow means "depends on", as in ADR 0008.

```mermaid
flowchart TB
  subgraph proc[Processors: builds without the standard library]
    seam[The seam]
    plain[Plain interpreter: the reference]
    cached[Cached or intermediate-form interpreter]
  end
  subgraph eng[Engines: behind a build feature]
    jit[Recompiler]
    mem[Executable-memory crate]
  end
  plain -->|fills| seam
  cached -->|fills| seam
  jit -->|fills| seam
  jit --> mem
  system[A system: offers its processor's interpreters] --> seam
  adapter[An adapter: may hand a system a recompiler] --> system
  adapter --> jit
```

- **Every processor has a plain interpreter,** the reference every other engine is checked against (A-21).
- **An interpreter of any kind sits in Processors.**
  A cached or intermediate-form interpreter makes no host code and needs no host service
  (this ADR's line, on the point [ADR 0008][adr8] left).
  Its cache follows the rules of the no-std set and of [ADR 0011][adr11].
- **Engines holds only what makes host code:** a recompiler's back end and the executable-memory crate,
  which is the only crate with unsafe code on code pages ([`R6-03`][r603-c5]).
  An iPhone store build therefore holds no crate from Engines (A-20).
- **[`R4-08`][r408-imp]'s three crates divide accordingly:** an intermediate form and its interpreter in Processors,
  the lowering to host code and executable memory in Engines.
  The intermediate form arrives with the first engine that needs it, which may be an interpreter.
- **A system offers the interpreters of its processor; an adapter may hand it a recompiler.**
  An adapter may not name a processor crate ([ADR 0008][adr8]), so the system names the interpreters.
  [`R4-08`][r408-imp] has the system pick every engine; [ADR 0008][adr8] reversed that for recompilers,
  so that no core names one.

### The seam

Every processor crate offers parts 1 to 5 from its first core ([`R4-08`][r408-imp], an inference there).
Part 6 is the core's, declared through the contract ([ADR 0009][adr9]).

1. **One guest record.**
   The processor's registers and flags sit in one plain record with a C layout, reachable by offset,
   owned by the processor and shared by every engine.
   [`R2-01`][r201-imp] has the engine own it; the processor must, for the record to be state.
2. **A run call to a cycle target,** which returns the cycles used,
   and a precise mode that steps one instruction with an exact program counter.
3. **Block ends and cycle charges set by the processor crate,** and honoured by every engine,
   the plain interpreter included.
4. **A notice from the bus when code is written,** at line or page granularity and cheats included,
   and a key of the mode bits that decoding assumes, so that compiled code is found only under the same mode.
5. **Fall-back to the interpreter's handler for any one instruction.**
6. **A declaration by the core** that it needs a recompiler, can use one, or does not need one (A-22).

### Blocks and time

All of this section is this ADR's line, fitting the seam to [ADR 0010][adr10].

- **A core fixes how its processor is stepped, and every engine follows it.**
  A core that needs exact timing steps one instruction at a time, which is a block of one.
  A core that can use or needs a recompiler runs in longer blocks under its interpreter too,
  so the choice of engine never changes when an event is seen.
- **A block's length is bounded,** which keeps [ADR 0010][adr10]'s overshoot bounded,
  and its end depends only on the guest's state at its start, so every engine ends it at the same place.
- **The cycle count is current at every bus access,** under every engine,
  so a part that catches up at an access sees the same time whichever engine runs.
- **Rounding.**
  The core converts the run's target to whole cycles, rounding down.
  The engine stops at the first block end at or after it.
  The core keeps the processor's exact position and reports the tick reached rounded up, so no fraction is lost.
- **Cycles of varying length.**
  Where the length of a cycle depends on the access, as on the SNES, the system's bus charges each access,
  and the target is counted in what the bus charges.

### Which engine runs

```mermaid
flowchart TB
  start[A machine is created] --> decl{What does the core declare?}
  decl -->|does not need| interp[Run an interpreter]
  decl -->|can use| has{Recompiler in this build, and executable memory allowed by the host?}
  decl -->|needs| has2{Recompiler in this build, and executable memory allowed by the host?}
  has -->|yes| jit[Run the recompiler]
  has -->|no| interp
  has2 -->|yes| jit
  has2 -->|no| out[The system is not offered]
```

- **A build without recompilers leaves out every core that declares "needs"** (A-22),
  so a system that needs one is absent from iPhone store builds by its own declaration ([`R6-03`][r603-c5]).
- **Whether the host allows executable memory is found at run time** ([`R4-08`][r408-imp]).
  What the diagram does then is this ADR's: a core that can use a recompiler falls back to an interpreter,
  and a core that needs one is reported by its adapter as not offered.
- **The engine is chosen when a machine is created,** from those the build holds and the host allows.
  Switching engines on a running machine is not required (this ADR's line).
- **An engine declares its settings as any module does,** and its adapter, which alone names it,
  passes them to the Host library ([ADR 0012][adr12]; this ADR's line).

### Engines and state

All of this section is this ADR's line, drawn from [ADR 0011][adr11].

- **The guest record is state; compiled code is not.**
  No snapshot or state file holds compiled code, and an engine keeps its compiled code correct across a restore,
  which changes memory without a notice from the bus.
- **Every engine must reach the interpreter's state and cycle count at every block end,** checked by a lockstep test
  that is strict from its first day ([`R4-08`][r408-imp]; A-21).
  A state or a replay made under one engine therefore runs under any other on the same host;
  across hosts it rests on [ADR 0011][adr11]'s rules on floating point, which are not yet tested.
- **So the choice of engine is not an emulation setting.**
  [`R4-08`][r408-imp] allows a written list of divergences; it starts empty,
  and an entry would make the engine an emulation setting, which the owner would decide.

### The page table

- **A page table of host pointers belongs to a recompiler, not to the first core's bus** ([`R6-03`][r603-c5]).
  This settles the conflict between [`R2-01`][r201-imp] and [ADR 0007][adr7] that [`R6-03`][r603-conf] lists.
  The cost is that a processor's bus interface gains what the table needs when the first recompiler is written.

### Why

- The interpreter is the only engine every host allows, and the oracle for every other ([`R2-01`][r201-rec]).
- Shared block ends and cycle charges keep engines in agreement
  where separate recompilers drifted ([`R4-08`][r408-rec]).
- The systems that need a recompiler are few and late, so only the seam is needed now
  (inference, in [`R4-08`][r408-rec]).

Revisit this if a phone measurement shows a system short of full speed that declares "does not need",
or if an engine cannot be written against the seam without changing a core's state.

## Consequences

- Easier: the first recompiler, in wave 7 ([ADR 0008][adr8]), changes no state format or replay.
- Easier: the iPhone store build's check is that no crate from Engines is in it.
- Easier: the Game Boy's core steps one instruction at a time and pays nothing for blocks.
- Harder: a core that may ever use a recompiler runs in blocks from its first day,
  and gives up exact timing between them.
- Harder: a recompiler must match the interpreter exactly, where a looser match would be faster.
- Given up: translating games ahead of time, and the GameCube, Wii, and PS2 in iPhone store builds.
- Work created: the requirement files for A-20 to A-22; the seam in an interface specification; and the lockstep test,
  with the first second engine.
- Unmeasured: where the iPhone's interpreter line falls; R5-07's deferred phone runs measure one MIPS guest.
- Risk: the seam is wrong for a processor not yet studied closely, or the page table changes a bus interface widely.
  Sign: the first recompiler needs a seventh part, or a change to an older core.
- Risk: keeping compiled code correct across a restore every frame costs more than run-ahead can afford.
  Sign: the frame time of run-ahead with a recompiler against an interpreter.

[adr7]: 0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr12]: 0012-declare-settings-in-each-module-and-store-them-in-the-host-library.md
[r201-opt]: ../research/topics/techniques/R2-01-cpu-execution.md#options-and-trade-offs
[r201-rec]: ../research/topics/techniques/R2-01-cpu-execution.md#recommendation
[r201-imp]: ../research/topics/techniques/R2-01-cpu-execution.md#implications-for-rustalgia
[r301-rec]: ../research/topics/hosts/R3-01-ios-execution.md#recommendation
[r408-opt]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#options-and-trade-offs
[r408-rec]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#recommendation
[r408-imp]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#implications-for-rustalgia
[r408-legal]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#legal-and-store-risks
[r603-seam]: ../research/topics/synthesis/R6-03-early-decisions.md#the-execution-engines-seam
[r603-conf]: ../research/topics/synthesis/R6-03-early-decisions.md#where-the-notes-conflict
[r603-c5]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-5-the-execution-engines-seam
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
[s507]: ../research/spikes/R5-07-toy-recompiler.md#summary
