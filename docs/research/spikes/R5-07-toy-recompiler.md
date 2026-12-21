---
title: Measure a toy recompiler against a cached interpreter, and what runs on an iPhone
roadmap_item: R5-07
status: approved
date: 2026-12-13
---

# Measure a toy recompiler against a cached interpreter, and what runs on an iPhone

## Contents

<!-- toc -->
- [Summary](#summary)
- [Question](#question)
- [Method](#method)
  - [Run on owner hardware](#run-on-owner-hardware)
- [Results](#results)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
<!-- tocstop -->

## Summary

We ran one MIPS I workload through a plain interpreter, three cached ones, an interpreter of a small IR,
and a Cranelift 0.138.1 JIT, and timed the JIT's compiles and checked it in an Android app.
On this laptop the cached interpreters took 25 to 27 host instructions per guest instruction, the IR one 31,
and the JIT 6 to 8 at 3.8 to 5.3 times the speed,
for a median of 47 to 86 µs a block and 1.3 MiB more in a phone library (tested locally).
An app targeting API 36 on an enforcing Android 16 emulator ran the JIT with no SELinux denial, debuggable or not.
The phone and iPhone runs that decide R3-01's interpreter line were deferred by the owner on 2026-12-13.

## Question

- Question: how fast do a plain, a cached, and an IR interpreter and a Cranelift JIT run one MIPS guest,
  what do the JIT's compiles cost per block, and may an Android app map Cranelift's code executable?
- Decided before the timed runs: speeds are the median of five warm rounds on one pinned core,
  engines within 5% count as equal, and every engine must end in the same state,
  checked by a digest of registers and RAM.
  Host instructions per guest instruction, from cachegrind, were added after the first runs,
  as a measure that does not depend on the laptop's varying clock.
- From [`R4-08`][r408]: a plain and a cached interpreter of one guest, the IR interpreter,
  and Cranelift at no optimisation with the single-pass allocator, with compile latency per block, run speed,
  and energy, on an iPhone and an arm64 Android phone,
  plus whether Android's SELinux policy lets an app map memory writable, then executable.
  From [`R2-01`][r201] and [`R3-01`][r301]: Rust's stable dispatch forms,
  and a cached interpreter's speed for the PS1 on a named iPhone.
  From [`R4-09`][r409]: how branch-bound dispatch is on phone cores.
  From [`R4-05`][r405]: the iPhone run with the wgpu renderer running.
- Waiting on this: the ADR on the execution engine that [`R4-08`][r408] proposes, the iOS line of [`R3-01`][r301],
  and the system order of [`R6-01`][ph6].

## Method

A toy core of the MIPS I subset that the workload uses runs one program through seven engines.
Its RAM is 1 MiB with every address masked into it, and it has no memory map, exceptions, coprocessors, or events.
Loads interlock, as on MIPS II, so it skips the R3000A's load delay slot (from memory); branch delay slots are kept.

| Engine | What it does |
|---|---|
| `plain` | fetches and decodes every instruction each time |
| `match` | decodes each block once into a cached list of operations, run by one `match` |
| `fnptr` | the same list as function pointers, with arithmetic picked by const generics |
| `closure` | the same list as boxed closures |
| `ir` | lowers each block once to a three-address IR of the spike's own and interprets it |
| `jit-fast` | lowers each block to Cranelift IR, compiled at `opt_level` none with the `single_pass` allocator |
| `jit-opt` | as `jit-fast`, at `opt_level` speed with the `backtracking` allocator |

A block runs to its branch or jump and the delay slot after it.
The IR copies a branch's operands to temporaries before the delay slot, so the delay slot rule lives in one place.
The JIT keeps guest registers in Cranelift variables within a block,
loading those used at entry and storing those written at exit; division calls a Rust function,
and the block returns the next guest address.
Its compiled code sits in Cranelift's JIT crate, which maps memory writable and then flips it to read and execute.

The workload is 109 instructions, assembled by a 272-line Python script of the spike's own.
It runs a sieve over 32,768 bytes, a multiply-and-xor hash over 16,384 words,
a copy of 8,192 words with work in the delay slot, and 1,999 calls to a function that divides signed and unsigned.
The sieve's count, 3,512 primes, matches the Python reference.

The Android test is a code-free app around a NativeActivity library that logs its SELinux domain,
then works on a worker thread and logs the result; a system property picks one of three modes:
a benchmark of every engine, the driver's compile measurement below, or a soak of one engine.
On the host, its compile mode gave a median of 44.8 µs for the workload's blocks at none with single-pass,
against the driver's 46.5 µs (tested locally).
On other targets the same library is entered through a C function, which passes each line to a callback.

- Machine: the one in the [`R5-03`][r503] report, an Intel Core i7-9850H laptop, 12 logical cores, Linux 5.15.0-208.
  A browser and an IDE were open on other cores.
  Timing ran on CPU 5 under `taskset`, and its hyperthread twin, CPU 11, ran nothing of the spike's.
- Toolchain: rustc and cargo 1.97.1 (LLVM 22.1.6); cranelift-codegen, -frontend, -jit, -module,
  and -native 0.138.1 with regalloc2 0.15.4; Python 3 for the assembler; valgrind 3.18.1.
  Lock file: 64 packages, SHA-256 `996c5d7ff3c5d9bd18139b97fe6282185a61bf642056395d2be2f5e79953f888`.
  Workload image: SHA-256 `4c7a60df2af5ba53a27e3eceba80b5f5709f36073b0982c1a30e31ee5054839d`.
- Android: NDK r30 (30.0.16248370), cargo-ndk 4.1.2 at platform 26, build-tools 36.1.0,
  emulator 36.4.10 with the Android 16 x86_64 Google Play image, revision 4 (`BE4B.251210.005`).
- Profiles: Cargo's release profile with debug information off, and the `phone` profile of [`R5-08`][r508],
  with Cranelift's code generator, front end, JIT crate, and regalloc2 also at size level `z`.
- Code: `~/rustalgia-spikes/R5-07` on the machine above, never committed or pushed: 2,074 lines across the core (112),
  decoder (177), interpreters (402), IR (166), JIT (436), driver (181), Android library (303), its host example (10),
  assembler (272), and packaging script (15).
  It is kept until phase 6 is approved and deleted then; build folders are deleted once this report merges.

The steps, from the spike folder:

```shell
python3 tools/asm.py rom/workload.bin
cargo build --release
for pass in 1 2 3; do
  for e in plain match fnptr closure ir jit-fast jit-opt; do
    RX_VERIFY=0 taskset -c 5 target/release/bench rom/workload.bin "$e" 20 6
  done
done
for v in 1 0; do
  for o in none speed; do
    for r in single_pass backtracking; do
      RX_VERIFY="$v" taskset -c 5 target/release/bench compile rom/workload.bin "$o" "$r" 50
    done
  done
done
for e in plain match fnptr closure ir jit-fast jit-opt; do
  for n in 1 11; do
    RX_VERIFY=0 valgrind --tool=cachegrind --cache-sim=no --cachegrind-out-file="cg-$e-$n.out" \
      target/release/bench rom/workload.bin "$e" "$n" 1
  done
done
cargo build --profile phone -p bench
RX_VERIFY=0 taskset -c 5 target/phone/bench compile rom/workload.bin none single_pass 50
RX_VERIFY=0 taskset -c 5 target/phone/bench compile rom/workload.bin speed backtracking 50
RXJIT_MODE=bench taskset -c 5 cargo run --release -p droid --example host
RXJIT_MODE=compile taskset -c 5 cargo run --release -p droid --example host
STRIP=~/Android/Sdk/ndk/30.0.16248370/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip
for abi in arm64-v8a x86_64; do
  t=aarch64-linux-android; [ "$abi" = x86_64 ] && t=x86_64-linux-android
  for p in release phone; do
    for f in jit nojit; do
      flags=""; [ "$f" = nojit ] && flags=--no-default-features
      cargo ndk -t "$abi" --platform 26 build --profile "$p" -p droid $flags
      "$STRIP" -o "$abi-$p-$f.so" "target/$t/$p/librxjit.so" && stat -c %s "$abi-$p-$f.so"
    done
  done
done
sh apk/build.sh x86_64
MANIFEST=AndroidManifest-release.xml SUFFIX=-release sh apk/build.sh x86_64
emulator -avd rxspike -no-window -no-audio -no-snapshot-save &
adb wait-for-device && adb shell getenforce
for apk in rxjit-x86_64 rxjit-x86_64-release; do
  adb uninstall dev.spike.rxjit; adb install "apk/$apk.apk" && adb logcat -c
  adb shell am start -W -n dev.spike.rxjit/android.app.NativeActivity
  sleep 30 && adb logcat -d -s rxjit:I && adb logcat -d | grep -c "avc: denied.*rxjit"
done
```

The driver's arguments are the image, the engine, the workload's outer iterations, and the rounds;
the first round builds the block cache, so it is the cold time, and the median of the other five is the warm time.
`RX_VERIFY=0` turns off Cranelift's IR verifier, which is on by default ([settings][cl-meta]).
The compile mode compiles each of the workload's 20 blocks 50 times, then 200 generated blocks each of 8, 16, 32,
and 64 instructions, a fixed random mix of arithmetic, shifts, word loads and stores, and multiplies;
it times the lowering, the compile, and the copy into executable memory.
Cachegrind counts host instructions for one and for 11 iterations;
the difference over the difference in guest instructions removes start-up and compiles.
Sizes are of the stripped library.

Sources, read on 2026-12-11: the approved notes [`R2-01`][r201], [`R3-01`][r301], [`R4-05`][r405], [`R4-08`][r408],
and [`R4-09`][r409]; the [`R5-03`][r503] and [`R5-08`][r508] reports;
and signatures in the crate sources of [cranelift-codegen][cl-codegen], [cranelift-codegen-meta][cl-meta],
[cranelift-frontend][cl-frontend], and [cranelift-jit][cl-jit] 0.138.1, Apache-2.0 with the LLVM exception, open tier,
registered under `bytecodealliance/wasmtime`.
The claims here were checked by one pass: each figure was read off the output it came from.

### Run on owner hardware

Two parts need hardware this machine lacks: the engines on an arm64 Android phone, and on an iPhone.
Neither was run, and the emulator does not stand in for either: it ran the app to check that it works,
and its timings are not reported.

On one arm64 Android phone with USB debugging on, from the spike folder on this machine, with the phone on its charger,
the screen kept on, and a minute's rest between rounds; run the block once, from one terminal:

```shell
MANIFEST=AndroidManifest-release.xml SUFFIX=-release sh apk/build.sh arm64-v8a
adb install -r apk/rxjit-arm64-v8a-release.apk
adb shell getprop ro.product.model && adb shell getprop ro.build.fingerprint && adb shell getenforce
adb shell svc power stayon true
adb shell setprop debug.rxjit.mode bench
for i in 1 2 3; do
  adb logcat -c && adb shell am start -W -n dev.spike.rxjit/android.app.NativeActivity
  sleep 240 && adb logcat -d -s rxjit:I > "results/phone-bench-$i.txt"
  adb shell dumpsys thermalservice > "results/phone-thermal-$i.txt"
  adb shell am force-stop dev.spike.rxjit && sleep 60
done
adb shell setprop debug.rxjit.mode compile
adb logcat -c && adb shell am start -W -n dev.spike.rxjit/android.app.NativeActivity
sleep 300 && adb logcat -d -s rxjit:I > results/phone-compile.txt
adb shell am force-stop dev.spike.rxjit
for e in match ir jit-fast; do
  adb shell setprop debug.rxjit.mode "soak:$e:600"
  adb shell dumpsys battery unplug && adb shell dumpsys batterystats --reset
  adb logcat -c && adb shell am start -W -n dev.spike.rxjit/android.app.NativeActivity
  sleep 620 && adb logcat -d -s rxjit:I > "results/phone-soak-$e.txt"
  adb shell dumpsys batterystats --charged dev.spike.rxjit > "results/phone-energy-$e.txt"
  adb shell am force-stop dev.spike.rxjit && adb shell dumpsys battery reset
done
adb shell dumpsys battery reset && adb shell svc power stayon false && adb shell setprop debug.rxjit.mode bench
```

Each bench file, and the compile file, must end in `done`, and each bench file must show one digest for every engine.
If a run is cut short, run the last line, which puts the phone's power settings back.
The energy figure is the model estimate that `batterystats` gives for the app (from memory), not a meter reading.

On an iPhone, with a Mac running Xcode and the spike folder copied to it:

1. `rustup target add aarch64-apple-ios`,
   then `cargo rustc --release -p droid --lib --target aarch64-apple-ios --crate-type staticlib`;
   the library lands in `target/aarch64-apple-ios/release/librxjit.a`.
2. In a new SwiftUI iOS app, link that library, declare `void rx_main(void (*)(const char *))` in a bridging header,
   and from the first view start a detached thread that calls `rx_main` with a C callback;
   the callback passes each line to `NSLog` and hands it to the main actor, which appends it to the view's text.
3. Build the Release configuration and run it from Xcode with the debugger attached; keep the lines.
   Then set `RXJIT_MODE` to `compile` in the scheme's environment and run it again.
4. Stop it, then start it from the home screen with no debugger, and read the lines on screen and in Console.
   A JIT engine that is refused executable memory logs `failed` and the run goes on.
5. Profile with Instruments' power template while `RXJIT_MODE` is `soak:match:600`, set in the scheme's environment,
   then `soak:ir:600`, and `soak:jit-fast:600` if step 3 or 4 ran a JIT; record the iPhone model, iOS version,
   and the energy reading.

[`R3-01`][r301] records that from iOS 17.0.1 an attached debugger lets a development-signed app run memory it wrote,
and that on iOS 26 this needs StikDebug and an app that cooperates with it, which this test app does not.
So on iOS 26 step 3 is expected to log `failed` for both JITs, and says nothing about StikDebug;
a StikDebug run belongs to [`R3-01`][r301]'s sideload variant, which the owner has not chosen.

## Results

Speed on this laptop, with 19,190,003 guest instructions a round; the median of three interleaved passes,
each the median of five warm rounds; host instructions per guest instruction from cachegrind (tested locally):

| Engine | Guest MIPS | Range over passes | Against `match` | Host instructions per guest |
|---|---|---|---|---|
| `plain` | 99.6 | 99.2 to 99.9 | 0.21 | 91.6 |
| `match` | 472.2 | 455.9 to 472.3 | 1.00 | 27.3 |
| `fnptr` | 462.5 | 459.0 to 466.7 | 0.98 | 24.9 |
| `closure` | 455.3 | 452.1 to 466.8 | 0.96 | 26.1 |
| `ir` | 390.7 | 384.7 to 391.8 | 0.83 | 30.7 |
| `jit-fast` | 1,805.0 | 1,796.4 to 1,810.6 | 3.82 | 8.0 |
| `jit-opt` | 2,496.0 | 2,432.8 to 2,504.6 | 5.29 | 6.0 |

Every engine ended with the same digest, `a81d633e990f7209`, and 3,512 primes.
The same engines built into the Android library and run once on the host gave 392, 368, 409, 367, 1,541,
and 2,108 MIPS for `match`, `fnptr`, `closure`, `ir`, and the two JITs, with the verifier on:
the three dispatch forms swapped order between the two binaries.

Compile cost per block on this laptop, with the verifier off; the workload's blocks average 7.5 instructions
(tested locally):

| Settings | Median, µs | 90th percentile, µs | µs per guest instruction | Bytes per guest instruction |
|---|---|---|---|---|
| none, single-pass | 46.5 | 72.4 | 6.70 | 24.3 |
| none, backtracking | 58.5 | 94.2 | 8.45 | 15.2 |
| speed, single-pass | 71.5 | 112.1 | 10.04 | 19.6 |
| speed, backtracking | 86.0 | 137.4 | 12.40 | 12.7 |

- Generated blocks: at none with single-pass, the median was 48.7, 70.8, 101.9, and 147.3 µs for 8, 16, 32,
  and 64 instructions; at speed with backtracking, 134.4, 153.1, 241.3, and 384.9 µs.
- The verifier on added 37% to 55% to the workload medians: 71.9, 87.9, 107.9, and 117.9 µs.
- Of each compile, lowering to Cranelift IR took a median of 6.5 to 7.5 µs and the copy into executable memory 1.7 µs.
- Built with the `phone` profile, the medians rose to 57.4 µs at none with single-pass
  and 104.6 µs at speed with backtracking, 23% and 22% more, and 46% and 50% more on 32-instruction blocks;
  code size was unchanged.
- A cold round, which compiles 21 blocks,
  took 1.2 to 2.1 ms longer than a warm one for `jit-fast` and 2.0 to 2.8 ms for `jit-opt`.

Stripped size of the Android library, in KiB (tested locally):

| ABI and profile | With the JIT | Without | Cranelift adds |
|---|---|---|---|
| arm64-v8a, release | 2,775 | 503 | 2,272 |
| arm64-v8a, `phone` | 1,746 | 466 | 1,281 |
| x86_64, release | 5,277 | 535 | 4,742 |
| x86_64, `phone` | 2,562 | 497 | 2,065 |

On the Android 16 emulator, with `getenforce` reporting `Enforcing`,
the app ran in `u:r:untrusted_app` at target SDK 36, both as a debuggable and as a non-debuggable package
(tested locally).
Each engine, both JITs included, compiled and ran its blocks and gave the host's digest for that run length,
`30981c58e02106cb`, and the log held no SELinux denial for the app.
Not run: the phone and iPhone steps above; Android 8 to 15 on an emulator,
since the API 26 image unpacks to 3.4 GB and the disk had 3.2 GB free; and any engine with a renderer running.

## Implications for Rustalgia

- **The cached interpreter's cost points the same way as [`R3-01`][r301]'s budget, without settling it:** 25 to 27 x86
  instructions per guest instruction here, against about 126 iPhone cycles per PS1 cycle there.
  The units differ, instructions on one core against cycles on another, and the toy leaves out the memory map,
  load delays, coprocessors, and events, so only the iPhone run places [`R3-01`][r301]'s line.
- **The IR interpreter costs about 17% against a cached interpreter of guest instructions,**
  and the three dispatch forms sit within 4% in one binary and swap order in another.
  So [`R4-08`][r408]'s option 3 can give iOS its engine at a measurable but not decisive cost,
  and the dispatch form can be chosen for clarity, as [`R4-09`][r409]'s warning on code layout suggests.
  This feeds the ADR on the execution engine.
- **A block compiled at no optimisation with the single-pass allocator costs about 47 µs,**
  or 6.7 µs per guest instruction: each instruction must run about 4,300 times to repay it against `match`,
  and the speed tier repays its extra cost only after about 37,000 more (calculated from the two tables).
  That argues for interpreting a block first, compiling it once hot, and compiling off the emulation thread,
  with the verifier off in release builds and on in tests (inference).
  This feeds [`R4-08`][r408]'s engine design.
- **Cranelift adds 1.3 MiB to an arm64 phone library and 2.2 MiB in a release build,** about half of wgpu's 2.4 MiB in
  [`R5-08`][r508], so the build feature that [`R3-01`][r301] puts the recompiler behind also keeps it out of builds that
  do not need it.
  This feeds [`R4-12`][r412]'s profiles.
- **Android 16 lets an ordinary app map Cranelift's code executable,** debuggable or not, at target SDK 36,
  which answers [`R4-08`][r408]'s question for that version; earlier versions and real phones remain unchecked.

## Open questions

- How fast are the engines, and what do they cost in energy, on an arm64 Android phone and an iPhone?
  The steps under "Run on owner hardware" answer both.
- Is the JIT refused on an iPhone without a debugger, and does Xcode's debugger change that on the iOS version tested?
  Steps 3 and 4 of the iPhone run answer it.
- Do Android 8 to 15 allow the same mapping?
  Running the emulator steps on the x86_64 image of each version, API 26 to 35, about 4 GB free each, answers it.
- How much CPU does the wgpu renderer take from the engines on an iPhone?
  Building a wgpu renderer for iOS on Metal, presenting to a Metal layer of the test app during the bench, answers it;
  [`R5-08`][r508]'s library draws to an Android window, so it does not serve as it is.
- How much do load delays, the memory map, and event checks add per instruction?
  The first PS1 core, measured against this toy's figures, answers it.

[r201]: ../topics/techniques/R2-01-cpu-execution.md
[r301]: ../topics/hosts/R3-01-ios-execution.md
[r405]: ../topics/rust-stack/R4-05-graphics-libraries.md
[r408]: ../topics/rust-stack/R4-08-recompilation-in-rust.md
[r409]: ../topics/rust-stack/R4-09-performance.md
[r412]: ../topics/rust-stack/R4-12-workspace-and-releases.md
[r503]: R5-03-sm83-instruction-vectors.md
[r508]: R5-08-graphics-stack-size.md
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[cl-codegen]: https://docs.rs/crate/cranelift-codegen/0.138.1/source/
[cl-meta]: https://docs.rs/crate/cranelift-codegen-meta/0.138.1/source/
[cl-frontend]: https://docs.rs/crate/cranelift-frontend/0.138.1/source/
[cl-jit]: https://docs.rs/crate/cranelift-jit/0.138.1/source/
