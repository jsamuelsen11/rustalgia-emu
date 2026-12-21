---
title: Decode fixed memory maps with a matched decoder
status: approved
date: 2026-12-12
---

# Decode fixed memory maps with a matched decoder

## Contents

<!-- toc -->
- [Context](#context)
- [Options considered](#options-considered)
  - [A checked page table](#a-checked-page-table)
  - [A page table of raw pointers](#a-page-table-of-raw-pointers)
  - [A matched decoder](#a-matched-decoder)
- [Decision](#decision)
- [Consequences](#consequences)
<!-- tocstop -->

## Context

Every emulated processor reads and writes memory through a bus, which decides for each address whether it reaches ROM,
RAM, video memory, or a device register.
The bus runs on nearly every emulated cycle, so its design sets a floor on every core's speed,
and it decides whether the hottest path in the project needs unsafe code.
The first core cannot be written until its bus has a shape, and every later core copies that shape.

Constraints:

- The workspace forbids unsafe code; a raw-pointer bus is an exception only if [`R5-04`][s504] shows it is needed
  ([`R4-13`][r413], Recommendation).
- Each processor is generic over a bus trait of its own, and the core over its host services ([`R4-01`][r401]).
- The bus runs other parts up to the present before each access, through a hook in each bus design
  ([`R2-03`][r203]; [`R4-01`][r401]).
- A design choice needs evidence from a measurement where one is possible: instruction counts first,
  wall time only where both code layouts agree ([`R4-01`][r401], after TetaNES; [`R5-04`][s504], Question).

Already decided, and not reopened here: the processor-over-bus trait seam of [`R4-01`][r401].
Out of this decision: buses shared by two processors, which R4-01 leaves to the owner before the first such core,
and a recompiler's host-pointer page table, which [`R4-08`][r408] covers.

## Options considered

### A checked page table

- **What:** the address space is cut into pages; a table maps each page to a slice of memory or a device,
  and every access indexes the slice with Rust's bounds check.
- **For:** one uniform mechanism; bank switching is a table write; safe code throughout.
- **Against:** the slowest of the three measured:
  17 to 19% more host instructions than the matched decoder on the SM83 workload.
- **Evidence:** [`R5-04`][s504], Results, on one x86-64 laptop with one synthetic workload (tested locally there).

### A page table of raw pointers

- **What:** as the checked table, but each entry is a raw pointer, read without a bounds check.
- **For:** as few instructions as any design measured; bank switching is a table write.
- **Against:** unsafe code on the hottest path of every core.
  A first draft in R5-04 ran correctly in release and was unsound; only Miri caught it.
- **Evidence:** [`R5-04`][s504], Results and Implications.

### A matched decoder

- **What:** a `match` on the address selects a region held as a fixed-size array,
  and the address is masked to the array's size, so the compiler can drop the bounds check.
- **For:** the same instruction count as the raw-pointer table,
  and faster than the checked table on wall time in both code layouts, with no unsafe code;
  the memory map reads as one function.
- **Against:** a bank number has to be added to each banked arm,
  and whether it keeps its lead with heavy banking was not measured.
- **Evidence:** [`R5-04`][s504], Summary and Implications.

## Decision

We will decode fixed memory maps with a matched decoder over fixed-size arrays with masked indexing, in safe code.

- It matched the raw-pointer table's speed without unsafe code,
  so the condition [`R4-13`][r413] set for a raw-pointer bus is not met.
- It beat the checked table on instructions and on wall time.

A core may use a page table instead where its own benchmark, by R5-04's rule, shows the matched decoder behind:
instruction counts more than 2% worse, or wall time worse in both code layouts by more than the spread of the runs.
Heavy bank switching is the expected case.
Revisit this decision if a second processor or a second host architecture reverses R5-04's ranking.

## Consequences

- Easier: a system's memory map is one function that a reviewer can check against the hardware's documentation, and,
  holding no unsafe code, the bus needs no Miri run.
- Easier: the catch-up hook of [`R2-03`][r203] goes at the top of the decode function, in one place.
- Harder: a banked cartridge adds a bank register to its arm, and a system with many small banks may need a table;
  each such core carries a benchmark against this default.
- Work created: the core-architecture ADR from [`R4-01`][r401] refers to this one for the bus,
  and the first core's crate includes an instruction-count benchmark of its bus, as R5-04's was measured.
- Work created: the unsafe-code ADR from [`R4-13`][r413] drops the raw-pointer bus from its list of exception crates,
  unless a core's benchmark brings it back.
- Risk: the result came from one small processor, one synthetic workload, and one laptop.
  Sign: the first real core's bus benchmark shows a page table ahead.

[r203]: ../research/topics/techniques/R2-03-timing-and-scheduling.md
[r401]: ../research/topics/rust-stack/R4-01-rust-core-architecture.md
[r408]: ../research/topics/rust-stack/R4-08-recompilation-in-rust.md
[r413]: ../research/topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md
[s504]: ../research/spikes/R5-04-bus-designs.md
