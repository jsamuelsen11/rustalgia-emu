---
title: Run public test ROMs headless as a continuous-integration gate
roadmap_item: R5-05
status: approved
date: 2026-12-11
---

# Run public test ROMs headless as a continuous-integration gate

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

We asked whether self-checking test ROMs can gate every pull request through one test per ROM,
ended by the ROM's own verdict or a budget of emulated time and compared with a manifest, as [`R4-10`][r410] proposes.
A minimal Game Boy on the [`R5-03`][s503] core ran the 103 Mooneye acceptance and emulator-only ROMs
(42 pass, 35 fail, 26 time out),
the gate ran green in 0.6 s in release, and a deliberate timer bug turned two tests red;
the whole job from a clean container took 26 to 29 s, mostly the build (tested locally).
Timeouts cost 80% of the run, so the budget is the main control on CI time,
and a manifest that expects failures keeps the gate green while a core is incomplete.
The result is firm for one system on Linux; the ROMs came from a prebuilt archive checked by digest,
and no hosted runner, phone, or other host was tried.

## Question

- Question: can a headless runner end each public test ROM by its own verdict within a budget of emulated time,
  gate on a manifest of expected results, and run the whole suite on every pull request?
- Decided before the run: "on every pull request" means the suite runs in under a minute of CI time once built;
  a gate works if a known failure stays green and a deliberate regression turns red.
- Waiting on this: the testing ADR and the CI jobs of [`R4-10`][r410] and [`R4-11`][r411],
  the hosted-runner timings of [`R5-10`][ph5], and the accuracy targets in [`R6-02`][ph6].

## Method

The [`R5-03`][s503] core was copied and given interrupt dispatch, HALT with its wake-up and its bug,
and a bus that reports pending interrupts.
A second crate wraps it in a minimal DMG: ROM with the MBC1 bank controller, video, work and high RAM,
object memory with OAM DMA, the timer, the serial port, and the interrupt registers.
There is no picture and no sound; the LCD has only a line counter, a VBlank request, and approximate mode bits.
Every bus access first advances every device by one machine cycle.

The behaviour came from these sources:

- Timer, from Pan Docs, [Timer and Divider Registers][pd-timer] and [Timer obscure behaviour][pd-obscure]:
  one system counter of machine cycles; `TIMA` ticked on a falling edge of a selected bit;
  writes to `DIV` and `TAC` that can tick it; reload and request one cycle after overflow;
  a `TIMA` write in that cycle cancelling both.
- Interrupt dispatch in five machine cycles, priority by bit, `EI` delayed by one instruction,
  and HALT's wake-up and bug, from Pan Docs, [Interrupts][pd-int] and [halt][pd-halt].
- Serial transfer at 8,192 Hz with the internal clock, ending with `SC` bit 7 cleared and a request, from Pan Docs,
  [Serial Data Transfer][pd-serial].
- Register state after the boot ROM, so no boot ROM is needed, from the DMG column of Pan Docs,
  [Power Up Sequence][pd-power].
- From memory: a push into `IE` during dispatch cancelling it; MBC1 banking; OAM DMA;
  114 machine cycles a line and 154 lines.
- How a test reports its result, from the Mooneye Test Suite [README][mts], "Pass/fail reporting".

The runner reads the verdict two ways, as the suite's README allows: six bytes sent through the serial port,
or the registers `B`, `C`, `D`, `E`, `H` and `L` when the processor reaches an `LD B,B` instruction.
The Fibonacci numbers 3, 5, 8, 13, 21 and 34 mean pass; six bytes of `0x42` mean fail.
A test that reaches neither within its budget is a timeout.

The gate is a datatest-stable target with one test per ROM under `acceptance/` and `emulator-only/`.
A test passes when its verdict equals the manifest's; the manifest, a tab-separated file of 61 entries,
lists every expected failure and timeout, and any ROM not listed is expected to pass.
The manifest was written from the first run, which used a 30-second budget.

The ROMs are the Mooneye Test Suite at commit `31510e12`, MIT-licensed and open in the [register][reg].
The suite's [CI workflow][mts-ci] builds them with WLA-DX pinned to commit `89a90a56`.
Building WLA-DX in this session was refused by the agent's automated permission check,
so the ROMs came from the author's [prebuilt archive][mts-builds] of the same commit,
`mts-20260714-0944-31510e1.tar.xz`, 51,248 bytes,
SHA-256 `6d4fdda2f1d8d2f5f51b0ff3f6f3cc2fbae047aa395a39c82bda3a0e7cbd2641`; that host is open in the register
(research log).
The archive also holds the `utils`, `misc`, `madness` and `manual-only` folders, which were not run.

- Machine: the laptop of the [`R5-03`][s503] report, Intel Core i7-9850H on Linux 5.15.0-208.
  During the native timings the load average was 6 to 8.5, with Firefox running.
- Toolchain: rustc and cargo 1.97.1, cargo-nextest 0.9.152; Docker 29.1.3 with the image `rust:1.97.1-slim-bookworm`,
  digest `sha256:2775a09d208ff0d7c1f50490c45b62db929e87ba1dcbc3f2132ac71a704bcdd3`.
- Lock file: 40 packages, SHA-256 `93b0016238546fc943b9fd8b38bd346c46aba984c5f9d3cee2d74acf1369b5bd`;
  the registry crates are under MIT, Apache-2.0, or Unlicense, and none concerns consoles.
- Code: `~/rustalgia-spikes/R5-05` on the machine above, never committed or pushed: 1,010 lines across the core (534),
  the DMG (350), the runner binary (10), the gate (32), the manifest (63), and the container job (21).
  It is kept until phase 6 is approved and deleted then.

The steps, from the spike folder:

```shell
M=~/rustalgia-spikes/data/mts-prebuilt/x/mts-20260714-0944-31510e1
for b in 10 30; do
  find "$M/acceptance" "$M/emulator-only" -name '*.gb' | sort | xargs env BUDGET_S="$b" target/release/runner
done
for i in 1 2 3 4 5; do cargo test --release -p runner --test mooneye; done
for i in 1 2 3 4 5; do cargo test -p runner --test mooneye; done
for i in 1 2 3 4 5; do cargo nextest run --cargo-profile release -p runner --test mooneye; done
for i in 1 2 3 4 5; do cargo nextest run -p runner --test mooneye; done
for i in 1 2 3; do
  docker run --rm --cpus 4 -v "$PWD":/src:ro \
    rust@sha256:2775a09d208ff0d7c1f50490c45b62db929e87ba1dcbc3f2132ac71a704bcdd3 \
    bash -c "apt-get update -qq && apt-get install -y -qq curl xz-utils && bash /src/ci/job.sh"
done
```

The container job downloads the archive and checks its digest, copies the source, fetches crates with `--locked`,
builds the gate in release, and runs it, timing each phase.
The regression check changed the timer so that `TIMA` reloads in the cycle it overflows, ran the gate,
and put the code back.

Sources, read on 2026-12-11: the Mooneye Test Suite [README][mts] and [CI workflow][mts-ci] at commit `31510e12`;
the archive listing on [gekkio.fi][mts-builds]; the Pan Docs pages [Timer and Divider Registers][pd-timer],
[Timer obscure behaviour][pd-obscure], [Interrupts][pd-int], [halt][pd-halt], [Power Up Sequence][pd-power],
and [Serial Data Transfer][pd-serial], at commit `7edc65a8`; and the approved notes [`R4-10`][r410] and [`R4-11`][r411].
No emulator's code was opened.
The claims here were checked by one pass: each figure was read off the output it came from.

## Results

Verdicts at a ten-second budget (tested locally):

| Group | Pass | Fail | Timeout |
|---|---|---|---|
| Timer (`acceptance/timer`, 13) | 10 | 3 | 0 |
| Interrupts, HALT, `EI` and `DI`, `DAA`, register bits (17) | 16 | 1 | 0 |
| Boot state for this model, DMG revisions A to C (4) | 1 | 3 | 0 |
| Boot state for other models: DMG0, MGB, SGB, SGB2 (9) | 0 | 9 | 0 |
| Instruction timing (14) | 1 | 4 | 9 |
| OAM DMA (6) | 1 | 5 | 0 |
| PPU (12) | 0 | 4 | 8 |
| MBC1 (13) | 12 | 1 | 0 |
| MBC2 (7) | 1 | 5 | 1 |
| MBC5 (8, not implemented) | 0 | 0 | 8 |
| All 103 | 42 | 35 | 26 |

The nine tests for other models are named for the models they pass on, and fail on a DMG as their names predict.
The longest test to reach a verdict ran 6,113,441 machine cycles, 5.8 emulated seconds.

Time (tested locally):

| Measurement | Result |
|---|---|
| Serial run, 10 s budget: 42 passes, 35 fails, 26 timeouts | 0.52 s, 0.17 s, 2.64 s; 3.33 s in all |
| Serial run, 30 s budget: the same | 0.51 s, 0.17 s, 7.41 s; 8.09 s in all |
| Cold build of the gate, release and dev | 16.9 s and 9.6 s |
| Gate under `cargo test`, release and dev, five runs | 0.62 to 0.72 s and 1.85 to 2.07 s |
| Gate under nextest, release and dev, five runs | 0.73 to 0.84 s and 2.02 to 2.20 s |
| Container job on four CPUs, three runs: archive, crates, build, run | 0.4-0.6, 2.1-4.5, 22.4-22.8, 1.0-1.1 s |
| Container job, total | 25.9 to 28.8 s, plus 33.9 s to pull a 910 MB image once |

All five runs in each row ended with 103 of 103 tests green.
A fourth container run, to check the command above as written, took 18.1 s with a 14.5 s build, on a quieter machine.
The emulator ran about 100 million machine cycles a second on one core, about 100 times a DMG
(calculated from the timeout rows).
With the timer changed, `acceptance/timer/tima_reload` went from pass to fail
and `acceptance/timer/rapid_toggle` changed from its expected failure, so the gate reported two tests;
with the code restored it reported none.
Clippy warned once, on an I/O address matched before the range that holds it, which the order makes intended.

Not tested: a hosted CI runner, Windows, macOS, an Android device or emulator, and building the ROMs from source.

## Implications for Rustalgia

- **The budget decides the gate's cost.**
  Timeouts were a quarter of the tests and 80% of the run time at ten seconds, 92% at thirty.
  A budget set a little above the longest finishing test, recorded per ROM in the manifest,
  keeps CI time near what passing tests need (inference).
  This feeds [`R4-10`][r410]'s manifest format.
- **Expected failures belong in the manifest from the first core,** with the model a test is for:
  that kept an incomplete core's gate green while a single timer change still showed, in both directions,
  as [`R4-10`][r410] proposed.
- **The job is cheap enough for every pull request:** under 30 s from nothing on four CPUs, nearly all of it the build,
  and about a second to run.
  A warm cache removes most of the build; [`R5-10`][ph5] measures hosted runners.
- **Test ROMs need no boot ROM** when the core starts in the documented post-boot state;
  one boot-state test for this model passed and three failed on details of `DIV` and I/O state at hand-off,
  which a core can fix from documentation.
- **Building test content from source needs a rule for running outside tools.**
  The assembler build was refused here; the author's archive of the same commit, checked by digest, was an equal input.
  This feeds [`R4-10`][r410]'s choice between building in CI and fetching,
  and the owner's decision on PR #182's open item about builds of fetched code.

## Open questions

- How long does the job take on hosted Linux, Windows and macOS runners, and with a warm cache?
  [`R5-10`][ph5] runs it there.
- Does the same gate run as a native test executable on an Android emulator and a phone, as [`R4-11`][r411] plans?
  It needs the Android NDK, which this machine lacks; [`R5-10`][ph5] installs it and tries.
- Do the ROMs built from source with the pinned WLA-DX match the archive byte for byte?
  A build, once the owner allows it, answers it.

[r410]: ../topics/rust-stack/R4-10-testing.md
[r411]: ../topics/rust-stack/R4-11-devices-and-ci.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[reg]: ../../../.claude/hooks/source-register.txt
[mts]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/README.markdown
[mts-ci]: https://github.com/Gekkio/mooneye-test-suite/blob/31510e12eea6286d36eea060a6adde755e1067aa/.github/workflows/ci.yml
[mts-builds]: https://gekkio.fi/files/mooneye-test-suite/
[pd-timer]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/Timer_and_Divider_Registers.md
[pd-obscure]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/Timer_Obscure_Behaviour.md
[pd-int]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/Interrupts.md
[pd-halt]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/halt.md
[pd-power]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/Power_Up_Sequence.md
[pd-serial]: https://github.com/gbdev/pandocs/blob/7edc65a8ab4bafc8db2bed84ee2240cadebef981/src/Serial_Data_Transfer_(Link_Cable).md
[s503]: R5-03-sm83-instruction-vectors.md
