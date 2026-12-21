---
title: Count each machine's time in master-clock ticks
status: approved
date: 2026-12-16
---

# Count each machine's time in master-clock ticks

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [Cooperative threads](#cooperative-threads)
  - [One global event scheduler](#one-global-event-scheduler)
  - [Catch-up from a leading processor, or lockstep](#catch-up-from-a-leading-processor-or-lockstep)
  - [Each system's choice, behind one contract and one unit](#each-systems-choice-behind-one-contract-and-one-unit)
- [Decision](#decision)
  - [The unit](#the-unit)
  - [The two shared parts](#the-two-shared-parts)
  - [Keeping a machine's parts in step](#keeping-a-machines-parts-in-step)
  - [The run call](#the-run-call)
  - [Time from outside the machine](#time-from-outside-the-machine)
  - [Why](#why)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

[ADR 0009][adr9] has a host run a core "until a target emulated time" and left the unit of that time open.
This ADR decides the unit, how a machine's parts are kept in step, and how time from outside the machine may enter.
The first core cannot count a cycle until the unit exists,
and timing grain is among the early choices the studied emulators most regret
(an inference in R1-91, carried by [`R6-03`][r603-c3]).

A console's chips are driven by a crystal, the master clock, and each chip takes its own rate from it.
A tick here is one period of that master clock.

Constraints:

- Inside one crystal the dividers are whole numbers, so a count in master clocks needs no fractions
  (inference, in [`R2-03`][r203-sys]).
  Some parts have their own oscillator, such as the SNES sound unit ([`R2-03`][r203-sys]).
- No multi-system project shares a timing grain across its systems ([`R2-03`][r203-shapes]),
  and one model for all systems did not hold in ares, whose Nintendo 64 core left it ([`R2-03`][r203-opt]).
- A state must be takable at every return of the run call, with no chip suspended ([`R2-03`][r203-imp]).
- Run-ahead and rollback need an exact step, and link play needs stops finer than a frame ([`R2-03`][r203-det]).
- [ADR 0007][adr7] puts a catch-up hook at the top of each bus's decode function.
- [`R6-04`][r604-imp] gives seeds A-01 to A-07 to "the time base and determinism" ([`R6-04`][r604-arch]).
  This ADR states the rule for four of them: A-02, host time, host randomness, and thread timing only as recorded input;
  A-03, a stored power-on seed; A-04, one thread writes a machine's state; and A-07, whole ticks at exact ratios.
  They serve A-01, the same output on every run and every host.

Already decided, and not reopened here: the run call, the one-instruction step, and the frame call as a wrapper;
a clock service whose mode is saved; and a core as a value owned by one thread ([ADR 0009][adr9]).

Left to later ADRs, departing from R6-04's grouping where each seed's own source points to the state format:
what a state holds; A-05's rule that emulation settings travel with every state; A-06, the tests of determinism;
and A-01's requirement file, which follows those tests.
The engine's plug-in point is the engine-seam ADR's.
Each system's grain is that system's design.
The shape of two processors on one bus is the owner's to choose by wave 3 ([ADR 0009][adr9]).

## Options considered

[`R2-03`][r203-opt] weighed six options.
Catch-up and lockstep are shown together here, and the sixth, host threads for guest processors,
is answered under "Time from outside the machine".
The options can be mixed inside one project, as jgenesis shows.

### Cooperative threads

- **What:** each chip runs on its own stack and switches to the chip it must wait for.
- **For:** device code reads in order, with no hand-written state.
- **Against:** a save point needs an alignment step or a copy of the stacks,
  and in Rust it needs an unstable feature or a crate with no WebAssembly support.
- **Evidence:** used by bsnes, higan, and ares; ares's Nintendo 64 core left the model ([`R2-03`][r203-opt]).

### One global event scheduler

- **What:** one absolute 64-bit clock per machine and a queue of timed events;
  processors run in slices up to the next event.
- **For:** periodic events stay exact, idle loops jump ahead, and it scales to chips that all talk to each other.
- **Against:** slice length caps accuracy for two processors.
- **Evidence:** used by Dolphin, mGBA, DuckStation, melonDS, and others ([`R2-03`][r203-opt]).

### Catch-up from a leading processor, or lockstep

- **What:** the main processor leads and every other part is run up to the present when touched;
  or every part steps together at the finest clock.
- **For:** exact order at the grain of one bus access, with no queue and plain-data state.
- **Against:** catch-up has no general place for timed events, and lockstep is slow.
- **Evidence:** used by Mesen, SameBoy, and TetaNES; jgenesis dropped lockstep for the 32X ([`R2-03`][r203-opt]).

### Each system's choice, behind one contract and one unit

- **What:** each core picks its grain and its mix of the options above, behind one run call;
  a time type and an event queue are shared parts.
- **For:** each system's grain follows its own evidence, and no system pays for another's.
- **Against:** each new system starts its timing again unless the shared parts are good enough to reuse.
- **Evidence:** used by Mesen and jgenesis without shared timing parts,
  and by mGBA with a shared scheduler ([`R2-03`][r203-opt]).

## Decision

We will count each machine's time as one unsigned 64-bit number of its master-clock ticks,
and let each core choose how its parts keep step, behind the run call and from two shared parts.
This is [`R2-03`][r203-rec]'s recommendation, as [`R6-03`][r603-c3] carries it.

### The unit

```mermaid
flowchart LR
  crystal[Master clock: one tick] -->|divided by 12| cpu[One processor cycle]
  crystal -->|divided by 4| dot[One video dot]
```

The dividers shown are the NTSC NES's ([`R2-03`][r203-sys]); each system has its own.

- **One count per machine,** unsigned and 64 bits wide, in that machine's master-clock ticks.
  A 64-bit count of a 729 MHz clock lasts about 800 years (calculated, in [`R2-03`][r203-shapes]).
- **Every other clock on the same crystal relates to it by an exact ratio of integers.**
  Most are whole divisions; the Nintendo 64's processor runs at 1.5 times its master ([`R2-03`][r203-sys]).
- **A part on its own oscillator keeps its own count,** and converts with the remainder carried,
  so no tick is lost over any length of run (A-07).
- **No floating-point number carries time** ([`R2-03`][r203-rec]).
- **A core states its rates as exact fractions:** the clock rate ([`R2-03`][r203-imp]), the sound rate
  ([ADR 0009][adr9]), and the frame period ([`R2-07`][r207-imp]).
- **There is no unit shared by all systems.**
  Two machines are compared by converting at an exact ratio, as a host core does for a hosted one ([ADR 0009][adr9]).

### The two shared parts

Both live in the Contract module ([ADR 0008][adr8]).

- **The time type:** the count above, with exact conversion between clocks.
  Every core uses it at the run call.
- **The event queue:** plain data.
  An event is a kind from a closed set and a 64-bit due time.
  It is saved by its stable kind, never by a function pointer; its handler is told how late it ran;
  and the queue does not allocate ([`R2-03`][r203-imp]).
  A core uses the queue or not; it is offered, not imposed ([`R2-03`][r203-opt]).

### Keeping a machine's parts in step

- **Each core chooses its grain** from its own evidence, before the core grows ([`R2-03`][r203-rec]).
- **Parts that share a bus catch up at the access,** through the hook of [ADR 0007][adr7].
  [`R5-04`][s504] measured that check at 3 to 12% more instructions than a check once an instruction, on one small core
  (tested locally there).
- **No chip runs on its own stack** ([`R2-03`][r203-rec]).

### The run call

One example, for a core that uses the queue; a core that only catches up has no queue to ask.

```mermaid
sequenceDiagram
  participant Host
  participant Core
  participant Queue as Event queue
  Host->>Core: run until tick T
  loop until T, or a requested event
    Core->>Queue: when is the next event due?
    Queue-->>Core: at tick E
    Core->>Core: run the processor up to the earlier of E and T
    Queue-->>Core: the events now due, to handle
  end
  Core-->>Host: the tick reached, and the events met
```

- **A run stops at its target tick, or at an event the caller asked for,**
  which settles the point [ADR 0009][adr9] left here ([`R6-03`][r603-c3]).
- **Any overshoot is bounded and reported.**
- **Every return is a save point:** no chip is suspended, and no host work is pending ([`R2-03`][r203-imp]).
- **An engine counts in its processor's cycles, and the core converts the run's target at the exact ratio.**
  [`R4-01`][r401-rec]'s run call counts master-clock ticks and [`R4-08`][r408-imp]'s engine counts processor cycles;
  the ratio is where the two meet (inference, in [`R6-03`][r603-c3]).
  A processor whose cycles vary in length, as the SNES's do,
  and the rounding of a target between cycles are the engine-seam ADR's.

### Time from outside the machine

- **Host time, seeds, and input enter only at load, at reset, or at a frame boundary,** and each is recorded
  (A-02; [`R2-03`][r203-imp]).
  A clock request inside a frame returns the value fixed at that boundary.
- **Power-on memory is filled from a seed stored with the run,** zero by default (A-03).
- **Where hardware timing varies from run to run, a core picks one value and says which**
  (inference, in [`R2-03`][r203-sys]).
- **One host thread owns all of a machine's emulated state** (A-04).
  A helper thread may do only work the machine cannot observe before a join the core controls ([`R2-03`][r203-imp]).
  R2-03 leaves room for a system with symmetric processors to ask for host threads; that would change A-04,
  so it needs a new ADR.
- **Pacing changes only when the host sleeps,** never emulated time ([`R2-03`][r203-imp]).

### Why

- A count in the machine's own master clock is exact in integers; ares's shared unit rounds ([`R2-03`][r203-shapes]).
- Each recorded loss of states, determinism, or instances traced to progress on a stack, in a host thread,
  or in process-wide state, and floats put replays at risk (inference, in [`R2-03`][r203-rec]).
- One model for all systems failed in ares, and no project shares a grain ([`R2-03`][r203-rec]).

Revisit this if a system's parts cannot be related to one master clock by exact ratios and carried remainders.

## Consequences

- Easier: a state can be taken at any return, and rewind, run-ahead, and rollback get the exact step they assume.
- Easier: linked machines and a hosted core can stop between frames.
- Harder: each system brings its own timing design, and its grain has to be chosen before its core grows.
- Harder: device code that would read in order on its own stack is written with its progress in named fields.
- Given up: host threads for guest processors;
  whether a symmetric guest reaches full speed on one thread on a phone is unmeasured ([`R2-03`][r203-open]).
- Work created: the requirement files for A-02 to A-04 and A-07;
  a property test of the queue's order against a sorted list ([`R2-03`][r203-imp]);
  and the time type and queue in the interface specification.
- Work created, for the systems that need it: a nominal rate for a part on its own oscillator,
  which [`R2-03`][r203-open] leaves open and the SNES's design chooses;
  and how data from a linked machine enters between frame boundaries, which no note settles.
- Risk: the catch-up check's cost is known for one small core on one x86-64 laptop.
  Sign: R5-04's bus benchmark on the Arm reference board, which returns in wave 1.
- Risk: a host clock or a float reaches emulated state through a dependency.
  Sign: two runs of the same input differ.
  The state-format ADR's tests catch a host clock; a float that differs between hosts waits on R5-06's replay.

[adr7]: 0007-decode-fixed-memory-maps-with-a-matched-decoder.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[r203-sys]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#what-the-systems-ask-of-the-time-base
[r203-shapes]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#the-seven-shapes-and-the-unit-each-counts
[r203-det]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#determinism-threads-and-host-time
[r203-opt]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#options-and-trade-offs
[r203-rec]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#recommendation
[r203-imp]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#implications-for-rustalgia
[r203-open]: ../research/topics/techniques/R2-03-timing-and-scheduling.md#open-questions
[r207-imp]: ../research/topics/techniques/R2-07-sync-and-latency.md#implications-for-rustalgia
[r401-rec]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md#recommendation
[r408-imp]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md#implications-for-rustalgia
[r603-c3]: ../research/topics/synthesis/R6-03-early-decisions.md#candidate-3-the-time-base
[r604-arch]: ../research/topics/synthesis/R6-04-seed-requirements.md#architecture-rules
[r604-imp]: ../research/topics/synthesis/R6-04-seed-requirements.md#implications-for-rustalgia
[s504]: ../research/spikes/R5-04-bus-designs.md#summary
