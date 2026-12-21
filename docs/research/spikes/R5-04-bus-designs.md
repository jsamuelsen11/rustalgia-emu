---
title: Benchmark three bus designs on one processor core
roadmap_item: R5-04
status: approved
date: 2026-12-11
---

# Benchmark three bus designs on one processor core

## Contents

<!-- toc -->
- [Summary](#summary)
- [Question](#question)
- [Method](#method)
- [Results](#results)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
<!-- tocstop -->

## Summary

We asked which of three bus designs runs the [`R5-03`][s503] SM83 core fastest: a bounds-checked page table,
a page table of raw pointers, or a decoder that matches on the address over fixed-size arrays.
The matched decoder needed 17 to 19% fewer host instructions than the checked table, as few as the raw-pointer table,
with no unsafe code, and both beat the checked table on wall time in both code layouts (tested locally).
A catch-up check before every access cost 3 to 12% in instructions, a compiled-in debug hook 3.4%,
and each extra instantiation of the core about 0.3 s of release build time;
Miri caught an unsound first draft of the raw-pointer table that ran correctly.
The result holds for one small processor, one synthetic workload, and one x86-64 laptop, with no bank switching.

## Question

- Question: on one processor core and one workload,
  which bus design runs in the fewest host instructions and the least time,
  with the catch-up hook in place and with it compiled out?
- Decided before the run: instruction counts decide where they differ by more than 2%, because they are deterministic;
  wall time counts only where both code layouts agree in sign
  and the gap is larger than the interquartile range of the runs, the rule [`R4-01`][r401] takes from TetaNES.
- Also asked, from [`R4-01`][r401]'s open questions:
  does a step with a debug hook compiled in but no tool attached cost anything measurable,
  and what does monomorphisation cost in build time per instantiation?
- Waiting on this: the core-architecture ADR from [`R4-01`][r401], the unsafe-code policy from [`R4-13`][r413],
  the build profiles of [`R4-12`][r412], and the performance budget of [`R6-02`][ph6].

## Method

The [`R5-03`][s503] core was copied into a new spike folder, and one change made:
its step became generic over a const boolean that compiles in a debug hook,
an optional tool that sees the program counter before each instruction and may stop it, as [`R2-14`][r214] proposes.
The plain step calls it with the flag off.

Three buses implement the core's bus trait over a Game Boy-like map: 32 KiB of ROM; 8 KiB each of video, cartridge,
and work RAM; the work-RAM echo; and a slow path in a separate function for object memory, I/O, high RAM,
and the interrupt-enable register (map from memory of the Game Boy; from memory).
Each bus is generic over a const boolean for the catch-up hook.

| Design | Fast path for one access | Slow path |
|---|---|---|
| Safe page table | 256 entries of offsets into one owned buffer; one bounds-checked index | entry holds a sentinel |
| Raw-pointer page table | 256 entries of pointers; one unchecked read through the pointer | entry is null |
| Matched decoder | a match on the address range, then an index masked to the array's fixed size | the last match arm |

Every access adds one machine cycle to a clock.
With the hook on, every read, write,
and idle cycle first compares the clock with the next event's time and runs any due event;
the one event source steps a line counter every 114 machine cycles, read back at the line-counter register.
With the hook off, the same check runs once after each instruction instead.

The workload is a program written for this spike and assembled by a short script into a 32 KiB image.
In a loop it clears work RAM, runs a sieve of Eratosthenes over 8,192 bytes, counts the primes in a subroutine,
stores the count in high RAM, copies 4 KiB from ROM to video RAM, and reads the divider register.
Every run must leave 1,028 in high RAM, the number of primes below 8,192, or the driver stops.
Measured with a counting bus over 60 frames, 74.2% of cycles are ROM reads
(instruction and operand fetches),
1.6% work-RAM reads, 6.0% work-RAM writes, 0.8% video-RAM writes, 17.5% idle, and high RAM and I/O under 0.1%.

Seven variants were built: each design with the hook on and off,
and the safe page table with the hook on and the debug hook compiled in.
The tool slot is passed through `std::hint::black_box`,
because without it the compiler proved that no tool could be attached and removed the hook:
the first count showed the debug variant identical to the plain one.

- Machine: the one in [`R5-03`][s503]'s report, an Intel Core i7-9850H laptop on Linux 5.15.0-208.
  During every timed run Firefox used about 1.2 cores and the load average was 3.9 to 5.2;
  runs were pinned to core 5 with `taskset` and interleaved, so the load falls on every variant alike.
  Frequency scaling was left on, since the machine gives no root access.
- Toolchain: rustc and cargo 1.97.1; nightly cargo 1.102.0
  (`17f7fa48a` 2026-12-05) for Miri; valgrind 3.18.1 for instruction counts.
- Lock file: two packages, the core and the benchmark, with no outside crates;
  SHA-256 `0133e27f9387e145050855f24b1bfffdc03bdbd29e0fcab000e394b82afc78d9`.
  Workload image SHA-256 `405b7fa32efd5cbed73d7147cb7dec58c09a4796ed1a8feb3fcf566406f7c022`.
- Code layouts: L1 is the release profile
  (optimisation level 3, limited debug information);
  L2 adds `-C llvm-args=-align-all-functions=6 -C llvm-args=-align-all-nofallthru-blocks=5`,
  which moves every function and block boundary, in its own target folder.
- Code: `~/rustalgia-spikes/R5-04` on the machine above, never committed or pushed: 975 lines across the core (505),
  the buses and run loop (344), the driver (34), the assembler script (81), and the round script (11),
  plus a 27-line Miri test.
  It is kept until phase 6 is approved and deleted then.

The steps, from the spike folder:

```shell
python3 -I tools/asm.py rom/workload.gb
cargo build --release
RUSTFLAGS="-C llvm-args=-align-all-functions=6 -C llvm-args=-align-all-nofallthru-blocks=5" \
  cargo build --release --target-dir target-l2
for t in target target-l2; do
  for v in safe-h safe-n raw-h raw-n match-h match-n safe-h-dbg; do
    valgrind --tool=cachegrind --cache-sim=no "$t/release/bench" "$v" 300
  done
done
taskset -c 5 tools/rounds.sh 30 3000         # 30 rounds; each runs all 14 builds in a shuffled order
for set in safe safe,raw,matched safe,raw,matched,nohook safe,raw,matched,nohook,dbg; do
  for i in 1 2 3; do
    cargo clean --release -p bench -p sm83
    /usr/bin/time cargo build --release -p bench --no-default-features --features "$set"
  done
done
for set in safe safe,raw,matched,nohook,dbg; do
  for i in 1 2 3; do
    cargo clean -p bench -p sm83 && /usr/bin/time cargo build -p bench --no-default-features --features "$set"
  done
done
cargo +nightly miri test -p bench --test miri
target/release/bench mix 60
```

The variant names are the hook on (`-h`) or off (`-n`) for each design, and `safe-h-dbg` for the debug twin;
the feature sets build one, three, six, and seven instantiations of the core.

Instruction counts are cachegrind's instruction references for 300 frames, 5,266,800 machine cycles,
less 614,654 for start-up, divided by the machine cycles.
Wall times are the driver's own timing of 3,000 frames, 52,668,000 machine cycles, per run;
the median of 30 runs per build is reported, with the interquartile range as the noise floor.
A first set of 15 rounds gave the same signs and is not reported.
Build time is the wall time of building the benchmark crate and the core after cleaning both, three times each.
The Miri test runs 3,000 instructions on each design and checks that all three reach the same clock.

Sources, read on 2026-12-11: the approved notes [`R2-02`][r202], [`R2-03`][r203], [`R2-14`][r214], [`R4-01`][r401],
[`R4-09`][r409], [`R4-12`][r412], and [`R4-13`][r413], and the [`R5-03`][s503] spike.
No outside source, emulator, or document was opened.
The claims here were checked by one pass: each figure was read off the output it came from.

## Results

Host instructions per emulated machine cycle, and wall time against the safe page table with the hook on
(tested locally).
Instruction counts are from L1; L2's are within 0.3% of them.

| Variant | Instructions per cycle | Against safe, hooked | Wall, L1 | Wall, L2 |
|---|---|---|---|---|
| Safe page table, hook on | 44.36 | 0% | 258.2 ms | 235.0 ms |
| Safe page table, hook off | 39.76 | -10.3% | -0.5% | +2.9% |
| Raw-pointer page table, hook on | 39.28 | -11.4% | -20.5% | -17.3% |
| Raw-pointer page table, hook off | 35.96 | -18.9% | -19.2% | -17.6% |
| Matched decoder, hook on | 36.96 | -16.7% | -18.4% | -6.6% |
| Matched decoder, hook off | 35.76 | -19.3% | -21.3% | -10.5% |
| Safe page table, hook on, debug hook compiled in | 45.86 | +3.4% | +8.6% | -1.8% |

The interquartile range of the 30 runs was 3.2 to 5.4% of the median for every build in both layouts.
The fastest build ran 272 million machine cycles a second and the slowest 188 million,
or about 180 to 260 times a Game Boy's 1.05 million (calculated, with the clock from memory).

What the table shows, by the rule set before the run:

- **Safe table against raw table:** the safe table needs 12.9% more instructions than the raw table with the hook
  and 10.6% without; on wall time it is slower in both layouts by more than the noise.
  The two differ in the bounds check and in adding an offset to a base instead of reading through a pointer,
  so the gap is an upper bound on the check's cost, not a measurement of it alone.
- **Catch-up hook:** it adds 11.6% instructions to the safe table, 9.2% to the raw table,
  and 3.4% to the matched decoder.
  On wall time, its effect on the two page tables is inside the noise in both layouts, with mixed signs;
  on the matched decoder it costs 3.7% and 4.4%, the same sign in both layouts and about at the noise floor.
- **Debug hook with no tool:** 2.95 more host instructions per emulated instruction, or 3.4%;
  the two layouts disagree in sign on wall time, so no wall-time cost is shown.
- **Layout:** the same source moved by up to 12 points between layouts
  (matched decoder with the hook: -18.4% and -6.6%), more than any difference between the safe table's variants.

Build time of the benchmark crate in seconds, three runs each (tested locally):

| Instantiations of the core | Release | Dev |
|---|---|---|
| 1: safe page table, hook on | 1.06, 0.82, 0.84 | 0.42, 0.43, 0.35 |
| 3: each design, hook on | 1.39, 1.30, 1.27 | not run |
| 6: each design, hook on and off | 2.12, 2.20, 2.12 | not run |
| 7: the six, plus the debug twin | 2.48, 2.37, 2.48 | 0.53, 0.52, 0.53 |

Miri, under its default Stacked Borrows model, passed all three designs in 6.9 s of wall time.
The first draft of the raw-pointer design kept its buffer as a boxed slice in the struct and took the page pointers
before moving the box into place; Miri stopped on the first read with "Undefined Behavior:
attempting a read access using ... but that tag does not exist in the borrow stack",
the pointers having been "invalidated ... by a Unique retag".
Holding the buffer as a raw pointer from `Box::into_raw`, freed in `Drop`, passed.
The release build ran the same draft without any visible fault.

Not tested: an Arm host, bank switching, a workload with heavy I/O, and a second processor.

## Implications for Rustalgia

- **A matched decoder with masked indexing is the default to beat for fixed memory maps.**
  It matched the raw-pointer table's instruction count without unsafe code, and beat the safe table in both layouts.
  So this spike does not meet [`R4-13`][r413]'s condition for a raw-pointer bus.
  A real cartridge adds a bank number to the ROM arm, which a page table handles by rewriting entries;
  whether the matched decoder keeps its lead with banking is open (inference).
  This feeds the core-architecture ADR from [`R4-01`][r401].
- **A checked page table costs up to a tenth more instructions than a raw one here,** which is more than TetaNES's 0.5%
  for two checked reads that [`R4-01`][r401] cites; the gap includes the offset arithmetic as well as the check,
  and every machine cycle here goes through one (inference).
  A safe table that wants that back needs fixed-size pages with masked indices, as the matched decoder has,
  rather than unsafe code.
- **A catch-up check before every access is affordable:** 3 to 12% in instructions
  and not separable from the noise in wall time on two of three designs.
  [`R2-03`][r203]'s rule that the bus runs other parts up to the present
  before each access can stand without a measured penalty at this size.
- **A debug hook compiled in with no tool costs about three host instructions per emulated instruction,** answering
  [`R4-01`][r401]'s open question for this core; whether to ship a hooked twin or one hooked build is then a build-time
  question, and the twin costs one more instantiation.
  A benchmark of a hook must hide the tool slot from the optimiser, or it measures nothing.
- **Each instantiation of a 500-line processor costs about 0.3 s of release build time, linearly,**
  and little in dev builds; this is the figure [`R4-12`][r412] asked for.
  Larger processors and more systems scale it (inference).
- **The unsafe-code policy should require Miri on every raw-pointer crate from its first commit:** the draft
  that Miri rejected ran correctly in release, so a test run would not have found it.
  This feeds [`R4-13`][r413]'s ADR.
- **Wall-time comparisons need both layouts and instruction counts:** layout alone moved one result by 12 points,
  which confirms [`R4-09`][r409]'s method; instruction counts were stable to 0.3% across layouts.

## Open questions

- Do the rankings hold on an Arm host?
  [`R4-09`][r409] asks for one.
  This machine has none.
  On an arm64 Linux host with rustup and valgrind, copy `~/rustalgia-spikes/R5-04`, then run the build, cachegrind,
  and round commands above unchanged; a hosted arm64 runner in [`R5-10`][ph5] also serves.
- Does the matched decoder keep its lead once ROM banking, a cartridge controller, and frequent I/O are in the map?
  The test ROMs of [`R5-05`][s505] run through banked ROMs and I/O and can carry the same variants.
- Does the cost of the hook and the bounds checks shrink on a processor that does more work per access,
  such as the PlayStation's?
  A spike on a larger core would show it.

[r202]: ../topics/techniques/R2-02-memory.md
[r203]: ../topics/techniques/R2-03-timing-and-scheduling.md
[r214]: ../topics/techniques/R2-14-debugging-and-tools.md
[r401]: ../topics/rust-stack/R4-01-rust-core-architecture.md
[r409]: ../topics/rust-stack/R4-09-performance.md
[r412]: ../topics/rust-stack/R4-12-workspace-and-releases.md
[r413]: ../topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[s503]: R5-03-sm83-instruction-vectors.md
[s505]: R5-05-headless-test-rom-runner.md
