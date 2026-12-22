---
title: Share one high-level system runtime among the consoles that need one
status: approved
date: 2026-12-21
---

# Share one high-level system runtime among the consoles that need one

## Contents

<!-- toc -->

## Context

Several consoles run on Rustalgia's own high-level system software instead of the maker's firmware.
[ADR 0015][adr15] gives the Game Boy Advance, DS, PS1, and Dreamcast high-level BIOS services,
and [ADR 0019][adr19] gives the 3DS and the PSP whole high-level operating systems.
[ADR 0008][adr8] puts each console's firmware services in its core, in Systems, and says nothing of what they share.
Written one per console, each would carry its own threads, waiting, call dispatch, files, and tests.

The owner decided on 2026-12-21 that these shared needs are met once,
by one runtime that every console needing one uses, and that no console has a whole high-level system of its own.
The owner agreed that this includes the smaller BIOS services as well as the 3DS's and the PSP's systems.
This ADR records that decision, and where the runtime lives.

Constraints:

- A BIOS that boots and offers calls is a far smaller surface than a multitasking operating system
  (inference, in [`R2-12`][r212-os]); PPSSPP's high-level folder holds 204 of its 588 core files.
- Under a high-level kernel a call takes as long as the replacement chooses, and save states follow the kernel's objects
  (inferences in R1-43 and R1-44, as [`R2-12`][r212-os] records them).
- The 3DS's guest threads run on one deterministic host thread ([`R1-13`][r113-rec]),
  and one thread owns a machine's state ([ADR 0010][adr10]).
- Every service is written by [ADR 0015][adr15]'s six steps and ships with a test that runs without firmware.
- A user's dump of a whole BIOS runs as one image through [ADR 0015][adr15]'s firmware interface.
- Data crosses from the host as bytes or a virtual directory, never as a path ([ADR 0009][adr9]).
- Components depends only on the Contract, Systems may depend on Components, and both build without the standard library
  ([ADR 0008][adr8]).

No research note weighs sharing a high-level runtime between consoles;
each high-level system the notes describe serves one console (inference, from [`R2-12`][r212-os]).

Already decided, and not reopened here: the modules' dependency rules
([ADR 0008][adr8]);
the firmware interface, its classes, and the process for services ([ADR 0015][adr15]); and the state format
([ADR 0011][adr11]).
Left to design: the runtime's crates, its calls, and the order its parts are built in.

## Options considered

The first option weighs whether to share at all, and the owner has ruled it out; the other three weigh where.

### A whole system for each console

- **What:** each core holds its own system software, as [ADR 0008][adr8]'s Systems row reads on its own.
- **For:** no shared code to design before the second console needs it.
- **Against:** threads, waiting, dispatch, files, and tests are written once for each console.
- **Evidence:** each high-level system the notes describe (inference, from [`R2-12`][r212-os]).

### One runtime in Components

- **What:** the runtime is a crate of Components, generic over the guest it serves;
  each console's crate in Systems adds what is its own.
- **For:** Components already holds the parts that more than one console uses, and Systems already depends on it,
  so no dependency rule of [ADR 0008][adr8] changes.
- **Against:** the runtime cannot name a processor,
  so it reaches registers and memory through a trait each core implements;
  and part of the firmware area moves out of Systems.
- **Evidence:** the resampler and media readers sit in Components for the same reason ([ADR 0008][adr8]).

### One runtime as a shared crate in Systems

- **What:** a crate in Systems that is not a core, used by each core that needs it.
- **For:** it may use Processors directly, and the firmware area stays in Systems.
- **Against:** Systems would no longer be one core for each console (this ADR's reading of [ADR 0008][adr8]).
- **Evidence:** [ADR 0008][adr8]'s module table.

### A twelfth module

- **What:** a module of its own for high-level system software.
- **For:** the most visible home.
- **Against:** a new module and its dependency rules, for one crate.
- **Evidence:** this ADR's reading.

## Decision

We will build one high-level system runtime in Components,
shared by every console that runs Rustalgia's own system software,
and each console's crate in Systems will add only what is its own.

### What the runtime holds, and what a console adds

```mermaid
flowchart TB
  subgraph systems [Systems: one crate for each console]
    small[Game Boy Advance, DS, PS1, Dreamcast: BIOS calls]
    whole[3DS and PSP: services, libraries, and kernel rules]
  end
  subgraph runtime [Components: the high-level system runtime]
    dispatch[Call dispatch and tracing]
    tests[Service test support]
    path[The path switch, by module]
    threads[Guest threads and a deterministic scheduler]
    objects[Kernel objects and waiting]
    files[Virtual file system]
    memory[Guest memory allocation]
    text[Text from Rustalgia's own fonts]
  end
  small --> dispatch
  small --> tests
  whole --> runtime
  iface[ADR 0015's firmware interface] --> systems
```

| The runtime holds | A console adds |
|---|---|
| Dispatch by call number, a trace of each call, and a report of an unwritten one | Its table, and what each call does |
| Running a service against its test without firmware | Each service's test |
| A switch, by module, to the player's own module, and a record of which ran | Which of its modules may be replaced |
| Guest threads, run in a fixed order on the thread that owns the machine | Its scheduling rules, such as priorities |
| Handles, mutexes, semaphores, events, and timers, and waiting on them | Its error codes and object limits |
| A file system over the bytes and directories the host provides | Its paths, archives, and save layout |
| Heaps in guest memory | Its memory map and regions |
| Drawing text from a font | Its fonts, in [ADR 0019][adr19]'s order |

- **A console uses only the parts it needs.**
  A small BIOS needs dispatch and test support; a whole operating system needs everything
  (inference, from [`R2-12`][r212-os]).
- **The runtime sits behind [ADR 0015][adr15]'s firmware interface.**
  The interface still chooses the path for the whole system.
  The runtime's switch works by module, so it serves only a console whose system has modules, such as the 3DS and PSP;
  a user's dump of a whole BIOS runs as one image, as [ADR 0015][adr15] decides.
- **The runtime names no console and no processor.**
  It reaches registers and memory through a trait that each core implements, as Components requires ([ADR 0008][adr8]).
- **What only one console does stays in that console's crate.**
  The runtime gains a part when a need is common to consoles, stated without naming one.
- **A call's cost in time is chosen in the console's crate and marked as chosen,** since no hardware test gives it
  (this ADR's line, after [ADR 0015][adr15]'s rule for direct-boot values);
  the runtime counts it in the console's master-clock ticks ([ADR 0010][adr10]).
- **The runtime's objects are machine state.**
  They are captured in the keyed format of [ADR 0011][adr11], so a state does not follow the runtime's internals.
- **The runtime holds no maker's code, data, or fonts, and no key** ([ADR 0014][adr14]; [ADR 0015][adr15]).

### Where this differs from ADRs 0008 and 0015

[ADR 0008][adr8] gives the firmware area to Systems alone, and [ADR 0015][adr15] says firmware services sit in Systems.
This ADR moves the shared part of that area into Components; each console's own services stay in Systems.
No dependency rule changes.
The owner chose on 2026-12-21 to replace ADR 0008 now: [ADR 0021][adr21] restates the module map with this change.
ADR 0015 is not edited here: the difference is noted on [issue 249][i249], and P2-01 corrects it,
as the project roadmap plans for every ADR made before the requirements.

### Why

- The owner's decision: shared needs are met once, and no console has a whole system of its own.
- Components is the module for parts more than one console uses, so no dependency rule of [ADR 0008][adr8] changes.
- One deterministic scheduler and one state format for every high-level system keep [ADR 0010][adr10]
  and [ADR 0011][adr11] true by construction (inference, this ADR's).

Revisit this if a console's system cannot be expressed through the runtime without naming that console,
or if the runtime needs a processor's own types.

## Consequences

- Easier: call dispatch and service test support are proved on the small BIOSes before the 3DS and PSP use them
  (inference; the order is a target, [`R6-01`][r601-rec]).
- Easier: one place to check that every high-level service has its test and runs deterministically.
- Harder: threads, objects, and files are first used by the 3DS, so the first whole operating system may reshape them.
- Harder: a change to the runtime reaches every console that uses it, and each console's tests guard it.
- Work created: the runtime in design; [ADR 0021][adr21], which replaces ADR 0008;
  the architecture overview names it in Components; a requirement for the need behind it, written by RQ2-09,
  the item for code rules; and the note on [issue 249][i249].
- Risk: console-specific cases creep into the runtime.
  Sign: a runtime item that names a console, or a branch on which console is running.
- Risk: the shared design fits a small BIOS and fails a whole operating system.
  Sign: the 3DS or PSP core works around the runtime instead of using it.

[adr21]: 0021-divide-rustalgia-into-eleven-modules-with-a-shared-system-runtime-in-components.md
[adr8]: 0008-divide-rustalgia-into-eleven-modules-with-listed-dependencies.md
[adr9]: 0009-put-every-core-behind-one-trait-contract-with-host-services.md
[adr10]: 0010-count-each-machines-time-in-master-clock-ticks.md
[adr11]: 0011-capture-state-as-a-clone-in-memory-and-a-keyed-format-on-disk.md
[adr14]: 0014-accept-only-unencrypted-or-decrypted-games-and-hold-no-keys.md
[adr15]: 0015-boot-every-system-through-one-firmware-interface-and-ship-no-makers-firmware.md
[adr19]: 0019-emulate-the-3ds-and-the-psp-from-decrypted-games-on-rustalgias-own-system-software.md
[i249]: https://github.com/jsamuelsen11/rustalgia-emu/issues/249
[r113-rec]: ../research/topics/systems/nintendo/R1-13-nintendo-3ds-family.md#recommendation
[r212-os]: ../research/topics/techniques/R2-12-firmware.md#small-bioses-and-whole-operating-systems
[r601-rec]: ../research/topics/synthesis/R6-01-system-scope.md#recommendation
