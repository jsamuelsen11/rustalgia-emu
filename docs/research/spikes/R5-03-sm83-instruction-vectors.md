---
title: Run a small processor core against public instruction test vectors
roadmap_item: R5-03
status: approved
date: 2026-12-11
---

# Run a small processor core against public instruction test vectors

## Summary

We asked whether a small Rust processor core, built as [`R4-01`][r401] recommends,
can be checked against a public vector set through [`R4-10`][r410]'s data-driven harness, and at what cost.
A 484-line SM83 interpreter matched the final state of all 500,000 SingleStepTests sm83 cases and the bus trace of all
but the 2,000 HALT and STOP cases, in about 0.35 s per run in release (tested locally).
That is cheap enough to gate every pull request, and it fixes two conventions the bus trait must choose:
what an idle cycle shows on the address bus, and how HALT and STOP are cut into steps.
The result is firm for one 8-bit processor on one x86-64 laptop; it says nothing about interrupts or larger processors.

## Question

- Question: does a processor core built to [`R4-01`][r401]'s seams pass a public vector set through [`R4-10`][r410]'s
  harness, and how long does the set take to fetch, build, and run?
- Decided before the run: "passes" means final registers, flags, interrupt-enable state, and listed memory all match,
  and separately that each bus cycle's kind, address, and data match.
  A set that runs in under ten seconds on a laptop counts as cheap enough for every pull request;
  over a minute would move it to a scheduled job.
- Also asked, from [`R4-01`][r401]'s implications: does the same crate build without the standard library,
  and for the WebAssembly target?
- Waiting on this: the bus benchmark [`R5-04`][s504] and the headless runner [`R5-05`][s505], which build on this core;
  the testing jobs [`R4-11`][r411] lays out; and the accuracy targets in [`R6-02`][ph6].

## Method

A throwaway SM83 interpreter was written as one crate that forbids unsafe code, has no dependencies,
and is declared without the standard library.
It is generic over a bus trait of three calls, read, write, and idle, each of which stands for one machine cycle
(four ticks of the 4.19 MHz system clock; from memory),
so a bus can run other parts up to the present inside any call, which is the catch-up hook of [`R2-03`][r203].
A step fetches the opcode and runs one instruction.
The instruction set was written from the author's memory, with no document, emulator, or listing open;
the vectors were the only check.
Interrupt dispatch was left out, because no vector exercises it.

A second crate holds a logging test bus over 64 KiB of flat memory that records each cycle's address, data, and kind,
and a checker that loads a case, runs one step, and compares state and trace.
A test target built with datatest-stable 0.3.3 turns each of the 500 vector files into one test, named for its opcode,
as [`R4-10`][r410] recommends.
A third crate instantiates the core on flat memory behind one exported function,
to show that generic code compiles to a target without the standard library and to WebAssembly.

The vectors are SingleStepTests sm83 at commit `f9c30210`, MIT-licensed and in the open tier of the [register][reg]
([README][sst-readme]; [LICENSE][sst-lic]).
Each file holds 1,000 cases for one opcode: initial and final registers and memory,
and one entry per machine cycle with its address, data, and a read, write, or idle marker.
A fetch script checks out that commit shallowly
and computes one SHA-256 digest over the sorted per-file digests of `v1/*.json`;
the script fails if it differs from the recorded value.

- Machine: Intel Core i7-9850H, 6 cores and 12 threads at 2.60 GHz, 15 GiB of memory, Ubuntu with Linux 5.15.0-208,
  x86-64.
- Toolchain: rustc 1.97.1 (`8bab26f4f` 2026-07-14), cargo 1.97.1, edition 2024, cargo-nextest 0.9.152,
  and the `thumbv7em-none-eabihf` and `wasm32-unknown-unknown` standard libraries from rustup.
- Lock file: 46 packages, SHA-256 `3ff90744bd9ebde4ae306eab6a8dd74b191566dad9943c9d2691368f20e46822`.
- Vector digest: `3c44c4679612f720236393a8e7ec0d7200abfc7ab144eeb4427766424ebb0b38`.
- Code: `~/rustalgia-spikes/R5-03` on the machine above, never committed or pushed: 632 lines across the core (484),
  the logging bus and checker (80), the test target (27), the flat-memory instantiation (26), and the fetch script (15).
  It is kept until phase 6 is approved, so that `R5-04` and `R5-05` can build on it, and deleted then.

The steps, from the spike folder:

```shell
scripts/fetch-vectors.sh                        # prints "ok" and the digest, or fails
cargo clean && /usr/bin/time cargo test --release -p sst --no-run
cargo clean && /usr/bin/time cargo test -p sst --no-run
for i in 1 2 3 4 5; do cargo test --release -p sst; done
for i in 1 2 3 4 5; do cargo test -p sst; done
for i in 1 2 3 4 5; do cargo nextest run --cargo-profile release -p sst --no-fail-fast; done
for i in 1 2 3 4 5; do cargo nextest run -p sst --no-fail-fast; done
SST_REPORT=$PWD/results/sst.tsv cargo test --release -p sst -- --test-threads=1
cargo clippy -p sm83 -- -D warnings
cargo build -p sm83 --release --target thumbv7em-none-eabihf
cargo build -p flat --profile size --target wasm32-unknown-unknown
cargo rustc -p flat --profile size --target thumbv7em-none-eabihf --crate-type staticlib
llvm-size target/thumbv7em-none-eabihf/size/libflat.a
```

The `size` profile is release with optimisation level `s`, full link-time optimisation, one codegen unit,
abort on panic, and stripped symbols.
Run times are the harness's own "finished in" figure for `cargo test` and nextest's summary time;
each was taken five times in a row on an otherwise idle machine, and the range is reported.
A first set of release runs, taken while `cargo install cargo-nextest` was compiling in the background,
ran 0.85 to 0.98 s and was discarded.
Each cold build was timed twice from an empty target folder, after the crates were downloaded,
in a second session the same evening; the first session's builds, 49.3 s and 31.7 s,
overlapped other compiles on the machine and were discarded.

Sources, all read on 2026-12-11: Pan Docs on [STOP][pd-stop] and [HALT][pd-halt];
the SingleStepTests sm83 [README][sst-readme] and [LICENSE][sst-lic] at the pinned commit;
the datatest-stable 0.3.3 crate documentation in its downloaded source, which matches [docs.rs][dts];
and the approved notes [`R2-02`][r202], [`R2-03`][r203], [`R4-01`][r401], [`R4-10`][r410], and [`R4-13`][r413].
No emulator's code or documentation was opened.
The claims here were checked by one pass: each figure was read off the command output it came from.

## Results

The vector run, by instruction group (tested locally).
Every count is out of 1,000 cases per file.

| Group | Files | State matches | Trace matches |
|---|---|---|---|
| `0x00` to `0x3F`: loads, `INC` and `DEC`, 16-bit adds, rotates on `A`, `JR`, `DAA`, flag ops | 63 | 63,000 | 63,000 |
| `0x40` to `0x7F`: register-to-register loads, less `HALT` | 63 | 63,000 | 63,000 |
| `0x80` to `0xBF`: arithmetic and logic on registers | 64 | 64,000 | 64,000 |
| `0xC0` to `0xFF`: jumps, calls, returns, `RST`, `PUSH`, `POP`, `LDH`, immediates, `DI`, `EI` | 52 | 52,000 | 52,000 |
| `0xCB 0x00` to `0xCB 0x3F`: rotates, shifts, `SWAP` | 64 | 64,000 | 64,000 |
| `0xCB 0x40` to `0xCB 0xFF`: `BIT`, `RES`, `SET` | 192 | 192,000 | 192,000 |
| `HALT` (`0x76`) and `STOP` (`0x10`) | 2 | 2,000 | 0 |
| All | 500 | 500,000 | 498,000 |

The eleven unused opcodes have no files, so 244 base opcodes and 256 prefixed ones make the 500.
Every file but `0x76` and `0x10` matched 1,000 of 1,000 cases on both checks;
the per-file counts are in the spike folder's `results/sst.tsv`.
The core passed them all on its first run; nothing was changed to fit the vectors.

Two conventions of the vectors showed up (tested locally):

- In all 1,000 `HALT` cases and all 1,000 `STOP` cases the trace is the opcode read followed by two idle cycles at the
  same address, and the program counter advances by one.
  The core's step ends after the opcode read, so its trace is one cycle long.
  The vectors' README says nothing about either instruction (searched for "halt" and "stop").
  Pan Docs says STOP is normally two bytes with the second ignored,
  and that what it does depends on the state of the machine; the vectors and the core both treat it as one byte,
  so the STOP state match shows agreement with the vectors, not with hardware.
- On an idle cycle the vectors repeat the address of the previous read or write.
  Compared with the addresses the core passed to its idle call, 456,090 traces matched;
  under the rule "repeat the last access's address" all 498,000 traces of the right length matched.

Time and size (tested locally):

| Measurement | Result |
|---|---|
| Cold fetch of the pinned commit, digest checked | 4.5 s; 161 MB of vectors plus 31 MB of git data |
| Cold build of the test target, release | 16.6 and 16.7 s |
| Cold build of the test target, dev | 7.2 and 7.2 s |
| 500 files under `cargo test`, release | 0.33 to 0.41 s |
| 500 files under `cargo test`, dev | 2.13 to 2.16 s |
| 500 files under nextest, release | 1.06 to 1.17 s |
| 500 files under nextest, dev | 2.78 to 2.90 s |
| Core and flat bus as a static library for `thumbv7em-none-eabihf` | 4,200 bytes of code, plus 64 KiB of RAM |
| The same as WebAssembly, size profile | 71,598 bytes: 5,903 of code and 65,611 of zeroed RAM in a data segment |

Clippy with warnings as errors reported nothing on the core.
The core built for `thumbv7em-none-eabihf` with no standard library and no allocator.
The flat instantiation needed a panic handler and an exported function marked unsafe to name; it lives outside the core,
which keeps its lint against unsafe code.

## Implications for Rustalgia

- **The vector gate is cheap enough for every pull request**
  (from the run times above), as [`R4-10`][r410]'s job table assumes.
  A CI job pays the cold build, about 7 to 17 s on this laptop, more than the run;
  [`R5-10`][ph5] measures it on hosted runners.
  This feeds [`R4-11`][r411]'s job layout and the testing ADR.
- **nextest costs about three times `cargo test` on this set in release**
  (1.1 s against 0.35 s),
  because it starts a process per test (inference from nextest's design as [`R4-10`][r410] records it).
  At this size the gap does not matter; for sets with many small files it could,
  and nextest's per-test kill of a hung test, which `cargo test` cannot do, is the reason to pay it.
- **The bus trait has to fix what an idle cycle carries.**
  The vectors show the previous address.
  Recommended: an idle call with no address, with the bus repeating its last access's address where a trace needs one,
  because it matched all 498,000 traces and keeps the core from tracking addresses it does not use.
  This feeds the bus trait in the core-architecture ADR from [`R4-01`][r401].
- **HALT and STOP need a rule for the harness, not a change to the core.**
  Recommended until a hardware result exists: compare those two files on state alone, because the alternative,
  stepping a halted processor for the listed cycles, would encode an emulator's guess.
  STOP's length also needs a hardware source, since Pan Docs and the vectors disagree;
  [`R5-05`][s505]'s test ROMs exercise HALT with timing.
- **No-std and WebAssembly builds come free for a core of this shape**
  (tested locally),
  so holding core crates to no-std, a choice [`R4-01`][r401] leaves to the owner, costs nothing at this size.
  The 64 KiB data segment in the WebAssembly build is a property of the demo's static RAM, not of the core.

## Open questions

- Does the same harness hold for a set of about 1 GB, as [`R4-10`][r410] estimates for the larger processors?
  A run of a larger SingleStepTests set, such as m68000 or arm7tdmi, through the same target would show it.
- What does a real SM83 put on the address bus during an internal cycle,
  and how many cycles does HALT take before it waits?
  The vectors were generated from an emulator, not captured from a console; a logic-analyser capture on a console,
  the kind of run [`R5-12`][ph5] does for the PlayStation, would answer it.
- How many cycles does interrupt dispatch take, and in what order are its bus accesses?
  No vector covers it; [`R5-05`][s505]'s test ROMs exercise it.

[r202]: ../topics/R2-02-memory.md
[r203]: ../topics/R2-03-timing-and-scheduling.md
[r401]: ../topics/R4-01-rust-core-architecture.md
[r410]: ../topics/R4-10-testing.md
[r411]: ../topics/R4-11-devices-and-ci.md
[r413]: ../topics/R4-13-supply-chain-msrv-unsafe.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[reg]: ../../../.claude/hooks/source-register.txt
[pd-stop]: https://gbdev.io/pandocs/Reducing_Power_Consumption.html
[pd-halt]: https://gbdev.io/pandocs/halt.html
[sst-readme]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/README.MD
[sst-lic]: https://github.com/SingleStepTests/sm83/blob/f9c30210245dd691661db39f5ace022c465ecc2f/LICENSE
[dts]: https://docs.rs/datatest-stable/0.3.3/datatest_stable/
[s504]: R5-04-bus-designs.md
[s505]: R5-05-headless-test-rom-runner.md
