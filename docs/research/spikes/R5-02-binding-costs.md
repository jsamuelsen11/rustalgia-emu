---
title: Measure the same core behind generated bindings and a hand-written C interface
roadmap_item: R5-02
status: approved
date: 2026-12-13
---

# Measure the same core behind generated bindings and a hand-written C interface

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

We put one emulator core behind a hand-written C interface, the jni crate, UniFFI 0.33.0 over JNA,
and UniFFI's Kotlin JNI generator, and measured each call, frame, frame of pixels, and frame of audio,
and what each does with a panic.
On one x86-64 laptop and a desktop JVM
(tested locally),
a call cost 1.3 to 1.7 ns through C, 9 ns through raw JNI, 49 ns through the jni crate's panic guard,
142 to 308 ns through UniFFI over JNA, and 9 to 23 ns through the generator;
borrowing a buffer the host owns cost no more than filling it in Rust, while returning a frame over JNA added 138 µs.
Every guarded export turned a panic into an error or a Kotlin exception, and every unguarded one aborted.
So the split [`R4-02`][r402] and [`R4-03`][r403] recommend holds on cost on this laptop; the phone and Swift runs,
deferred by the owner on 2026-12-13, are written as steps below.

## Question

- Question: on one core, what does each binding cost per call, per emulated frame, per frame of pixels,
  and per frame of audio, and what does each do when the core panics?
- Decided before the run: a binding's per-frame overhead counts as negligible below 1% of a 60 Hz frame, 167 µs;
  a difference smaller than the spread between rounds, or than the code-layout swing measured here, counts as none.
- From [`R4-03`][r403]: the jni crate against UniFFI over JNA against UniFFI's JNI generator, per call and per frame,
  with a direct buffer for frames; and the cost on a phone, which only this spike measures.
- From [`R4-02`][r402]: the C interface against UniFFI 0.33.0's mutable borrow for a frame and a batch of samples,
  and whether Swift's byte container copies on in-out access.
- Waiting on this: the ADR on hosts that [`R4-02`][r402] and [`R4-03`][r403] feed, and the size spike [`R5-08`][s508],
  which reuses these libraries.

## Method

One core crate wraps the [`R5-04`][s504] machine, its matched decoder with the catch-up hook on,
running that spike's workload image, SHA-256 `405b7fa32efd5cbed73d7147cb7dec58c09a4796ed1a8feb3fcf566406f7c022`,
which that spike's assembler script writes from its own source; no outside image is used.
Running a frame steps it 17,556 machine cycles.
A frame is 160 by 144 pixels of four bytes, 92,160 bytes, filled from video RAM;
a frame of audio is 800 stereo samples of 16 bits, a square wave.
Both fills are synthetic and identical behind every binding.

| Binding | Rust side | Host side | Written by |
|---|---|---|---|
| C interface | `extern "C"` exports, an opaque handle; shared and static | a C driver | hand: 120 lines, 16 of header |
| jni crate 0.22.4 | `extern "system"` exports for a Java class | Java natives, Kotlin | hand: 108 lines, Java 14 |
| UniFFI over JNA | proc-macro exports, 93 lines | generated Kotlin, 1,727 lines, on JNA 5.19.1 | generator |
| UniFFI JNI generator | the same crate, through generated JNI scaffolding | generated Kotlin, 1,145 lines | generator |

Each hand binding has two versions of a call: one that catches a panic at the boundary and one that does not.
The C library also calls a 12-line C++ file's function through a C shim,
once with a `try` and `catch` around it and once without, to time an exception guard on the way out of C++.
For the frame, the C interface and the jni crate fill a buffer the caller owns: a C array, a direct `ByteBuffer`,
or a Java byte array copied in with `SetByteArrayRegion`.
UniFFI returns a byte vector, and also takes the frame buffer as a mutable borrow of a direct `ByteBuffer`.
Samples cross as a caller's array in the hand bindings.
UniFFI has two forms: a returned vector, which the generated Kotlin types as a list of boxed shorts,
and a mutable borrow of a direct `ByteBuffer`
that a free function fills with little-endian samples from an array on the stack.
Each case also ran once in its own process with a panic or a thrown C++ exception, and the exit code was recorded.

- Machine: the one in [`R5-03`][s503]'s report, an Intel Core i7-9850H laptop with 12 logical cores on Linux 5.15.0-208.
  Every timed run was pinned to logical CPU 7 with `taskset`; CPU 1 is its twin on the same physical core.
  The load average fell from 5.6 to 1.7 over the runs, and Firefox, the only other busy program,
  had a process on CPU 1 at the start.
  Frequency scaling was left on, since the machine gives no root access.
- Toolchain: rustc and cargo 1.97.1; gcc and g++ 11.4.0 from the system, for the drivers and the shim; OpenJDK 26.0.1;
  Kotlin 2.3.0; JNA 5.19.1 from Maven Central, SHA-1 `ca303052cd617c1af2e2c8d344c98a706fb63143` as Maven lists it.
- Crates: uniffi 0.33.0, uniffi-bindgen-kotlin-jni and its runtime 0.33.0, jni 0.22.4, cc 1.14.0.
  Lock file: 115 packages, SHA-256 `10af383697cafcad62bbfd2b490ce4f99fcef783ea3864a6e3ceb4501ceb924e`.
- Profiles: `release` (optimisation level 3, limited debug information), and `lto`,
  which adds full link-time optimisation and one codegen unit, as a second code layout.
- Code: `~/rustalgia-spikes/R5-02` on the machine above, never committed or pushed,
  with the [`R5-04`][s504] core and machine read from that spike's folder.
  It is kept until phase 6 is approved and deleted then.

The steps, from the spike folder:

```shell
export PATH=/usr/bin:/bin:$PATH        # the system gcc first; see below
J=~/rustalgia-spikes/data/jna/jna-5.19.1.jar
K=$(dirname "$(dirname "$(readlink -f "$(command -v kotlinc)")")")/lib/kotlin-stdlib.jar
cargo build --release && cargo build --profile lto
cargo build --release -p core-emu --example direct && cargo build --profile lto -p core-emu --example direct
for p in release lto; do
  s=$([ $p = lto ] && echo _lto)
  gcc -O2 -std=gnu11 -o c/bench_dyn$s c/bench.c -Ltarget/$p -lcabi -Wl,-rpath,$PWD/target/$p
  gcc -O2 -std=gnu11 -o c/bench_static$s c/bench.c target/$p/libcabi.a -lstdc++ -lpthread -ldl -lm
done
cargo run --release -p uni --bin uniffi-bindgen -- generate --library target/release/libuni.so \
  --language kotlin --out-dir kt/gen --no-format
cargo run --release -p jnigen -- bindings src:unijni kt/jni
javac -d kt/out kt/Native.java
kotlinc -cp "$J:kt/out" kt/gen/uniffi/uni/uni.kt kt/Bench.kt kt/Panic.kt -d kt/out
kotlinc $(find kt/jni -name '*.kt') kt/BenchJni.kt kt/PanicJni.kt -d kt/outjni
for i in 1 2 3; do ./tools-bench.sh release 7; ./tools-bench.sh lto 7; done > results/bench-rerun.tsv
for c in rust-guarded rust-unguarded cxx-guarded cxx-plain; do ./c/panic $c; echo "exit $?"; done
for c in jni-guarded jni-raw uniffi; do
  java --enable-native-access=ALL-UNNAMED -cp "$J:$K:kt/out" -Djava.library.path=target/release \
    -Djna.library.path=target/release PanicKt $c; echo "exit $?"
done
java -cp "$K:kt/outjni" -Djava.library.path=target/release PanicJniKt; echo "exit $?"
```

`tools-bench.sh` runs the Rust baseline, both C drivers, and both JVM drivers on one core.
Each driver times five trials of each case and prints their median; the JVM drivers run one more trial first, untimed,
to warm the JIT.
A call case runs 20 million calls, or 1 million for UniFFI over JNA; a frame case runs 2,000 or 20,000 frames.
The table gives the median of the three rounds' medians, with the range of the three.
The C drivers were linked with the system gcc first in `PATH`:
Homebrew's libstdc++ needs a newer glibc than this system has.

Sources, read on 2026-12-11: the approved notes [`R2-10`][r210], [`R4-02`][r402], [`R4-03`][r403], and [`R4-13`][r413];
the [`R5-03`][s503] and [`R5-04`][s504] spikes;
the jni crate's [0.22.4 documentation][jni-docs] and the signatures of `get_direct_buffer_address` and `set_region`,
read from its crate source (MIT OR Apache-2.0, open tier);
and the [README of `uniffi-bindgen-kotlin-jni` 0.33.0][unijni-readme], through Context7 (MPL-2.0, open tier).
No other emulator, project, or document was opened.
The claims here were checked by one pass: each figure was read off the output it came from.

### Run on owner hardware

Two parts need hardware this machine lacks: the same benchmarks on an Android phone, and the Swift side on a Mac.
Neither was run, and an emulator or a simulator does not stand in for either.

The Android steps were tried on 2026-12-11 on an Android 16 x86_64 emulator, with `x86_64` in place of `arm64-v8a`:
both drivers ran every case to the end under Android's runtime (tested locally).
Its timings are not reported, since an emulator on this laptop measures the laptop.
On an arm64 Android phone, with developer options and USB debugging on, from the spike folder on this machine:

1. Install NDK r30 with `sdkmanager "ndk;30.0.16248370"`,
   then `cargo install cargo-ndk --version 4.1.2` and `rustup target add aarch64-linux-android`.
2. `cargo ndk -t arm64-v8a --platform 26 build --release -p jnilib -p uni -p unijni`;
   the libraries land in `target/aarch64-linux-android/release`.
3. Unpack JNA's Android archive, `jna-5.19.1.aar` from Maven Central, into `aar/`:
   it holds `classes.jar` and `jni/arm64-v8a/libjnidispatch.so`.
   The desktop jar's classes do not serve on Android.
4. With `D8=~/Android/Sdk/build-tools/36.1.0/d8` and `K` set to `kotlin-stdlib.jar` as above,
   run `$D8 --min-api 26 --output kt/dex $(find kt/out -name '*.class') "$K" aar/classes.jar`
   and `$D8 --min-api 26 --output kt/dexjni $(find kt/outjni -name '*.class') "$K"`, into existing empty folders.
5. `adb shell mkdir -p /data/local/tmp/r502/dex /data/local/tmp/r502/dexjni`;
   `adb push` the three libraries and `libjnidispatch.so` to `/data/local/tmp/r502`,
   and each `classes.dex` to the folder of the same name.
6. With the screen on and the phone on its charger, run `adb shell`, then in `/data/local/tmp/r502` run
   `CLASSPATH=dex/classes.dex app_process -Djava.library.path=. -Djna.library.path=. / BenchKt`, then the same with
   `dexjni` and `BenchJniKt`; three rounds each, a minute apart.
7. Run `adb shell dumpsys battery` and `adb shell dumpsys thermalservice` before and after, and record the phone,
   the Android version, and the CPU each round ran on.

On a Mac with Xcode, for [`R4-02`][r402]:

1. `rustup target add aarch64-apple-darwin`, then `cargo build --release -p cabi -p uni --target aarch64-apple-darwin`.
2. With `L=target/aarch64-apple-darwin/release/libuni.dylib`,
   run `cargo run --release -p uni --bin uniffi-bindgen -- generate` with
   `--library "$L" --language swift --out-dir swift/gen`.
3. Write a Swift driver with the same cases as `kt/Bench.kt`: the C interface through a module map over `c/rg.h`,
   and UniFFI's `frame`, `frameInto` with an in-out `Data`, `samples`, and `samplesIntoFree`.
4. For the open question on copies, record `withUnsafeBytes` base addresses of the `Data` before and after `frameInto`,
   once with the `Data` uniquely owned and once with a second variable holding it.

Both runs record the toolchain, the lock file's hash, and the device, as this report does.

## Results

Per call and per frame, median of three rounds (tested locally, 2026-12-11, 20:53 to 20:59).
In each case the three rounds' medians lay within 10% of each other for calls and within 21% for frames.

| Case | Release | LTO |
|---|---|---|
| Rust, a call | 0.52 ns | 0.51 ns |
| C interface, shared library, a call, no guard / guarded | 1.68 / 1.61 ns | 1.65 / 1.60 ns |
| C interface, static library, a call, no guard / guarded | 1.31 / 1.34 ns | 1.03 / 1.30 ns |
| C++ through a C shim, static, a call, no guard / `try` and `catch` | 1.24 / 1.27 ns | 1.23 / 1.58 ns |
| JNI, a call, raw / guarded by the jni crate | 9.32 / 49.03 ns | 9.40 / 47.49 ns |
| UniFFI over JNA, a free function / a method | 141.97 / 307.64 ns | 139.03 / 304.29 ns |
| UniFFI JNI generator, a free function / a method | 9.23 / 22.52 ns | 9.21 / 22.54 ns |

| Frame case | Release | LTO |
|---|---|---|
| Rust, run a frame | 46.39 µs | 53.67 µs |
| C, JNI, UniFFI over JNA, UniFFI JNI, run a frame | 46.07 to 49.16 µs | 47.83 to 56.20 µs |
| Rust, fill a frame | 32.19 µs | 31.33 µs |
| C interface, fill a caller's frame, static / shared | 31.65 / 44.17 µs | 31.29 / 31.71 µs |
| JNI, fill a direct `ByteBuffer` | 42.94 µs | 32.09 µs |
| JNI, fill and copy into a byte array | 47.46 µs | 36.24 µs |
| UniFFI over JNA, return a byte vector | 172.40 µs | 170.05 µs |
| UniFFI over JNA, borrow a direct `ByteBuffer`, method / function | 34.61 / 34.12 µs | 34.33 / 34.47 µs |
| UniFFI JNI generator, return a byte vector | 41.51 µs | 41.27 µs |
| UniFFI JNI generator, borrow a direct `ByteBuffer`, function | 31.77 µs | 43.89 µs |
| Samples into a caller's array, Rust / C static | 0.85 / 0.84 µs | 0.78 / 0.84 µs |
| Samples into a caller's array, C shared / JNI | 0.78 / 1.02 µs | 0.77 / 1.41 µs |
| UniFFI over JNA, samples as a returned list / into a borrowed buffer | 14.76 / 2.41 µs | 15.11 / 2.38 µs |
| UniFFI JNI generator, samples as a returned list / into a borrowed buffer | 6.99 / 1.05 µs | 7.10 / 1.02 µs |

A first set of rounds ran while a fuzzer used CPU 1, the twin of the timed CPU, and is not reported.

What each boundary did with a failure, one process each:

| Case | Exit code | What the host saw |
|---|---|---|
| C interface, guarded, panic | 0 | `-1` returned; the panic message on standard error |
| C interface, no guard, panic | 134 | abort, with "panic in a function that cannot unwind" after the message |
| C++ exception through the guarded shim | 0 | `-1` returned |
| C++ exception through the plain shim | 134 | `terminate called after throwing an instance of 'std::runtime_error'` |
| jni crate, guarded with `with_env`, panic | 0 | `java.lang.RuntimeException: Rust panic: guarded panic` |
| JNI, no guard, panic | 134 | abort, as the unguarded C export |
| UniFFI over JNA, panic | 0 | `uniffi.uni.InternalException: uniffi panic` |
| UniFFI JNI generator, panic | 0 | `uniffi.InternalException: Rust panic: uniffi panic` |

- **Code layout:** the same fill loop moved by up to 40% between builds of identical source:
  the C fill took 32 µs from the static library and 44 µs from the shared one in release, and 31 and 32 µs with LTO;
  the generator's borrowed fill went from 32 µs to 44 µs.
  LTO made running a frame 12 to 20% slower in every library but the one built for JNA, which did not change.
  A difference under about 13 µs per frame between two libraries is within this swing.
- **UniFFI's JNI generator:** its 0.33.0 output did not compile for a method that borrows a byte slice,
  read-only or mutable: the generated interface declares a `ByteBuffer` parameter
  and the class implements it with a `ByteArray`, and `kotlinc` reports that the class does not implement the interface.
  A free function with the same borrowed parameter compiled and ran, so the frame was passed that way,
  with the object as its first argument.
- **Sizes:** the stripped shared libraries were 370 KB for the C interface, which includes the C++ shim;
  593 KB for the jni crate; 442 KB for UniFFI with JNA; and 510 KB for UniFFI with JNI scaffolding.
  LTO took them to 335, 498, 432, and 449 KB.
  JNA's jar is 1.95 MB.
  [`R5-08`][s508] measures sizes on Android.
- **Effort:** the hand bindings took 136 and 122 lines of boundary code, including the panic cases;
  UniFFI took 93 lines of Rust and generated 1,727 or 1,145 lines of Kotlin.
- Not tested: a phone, Swift, threads other than the caller's, callbacks from Rust into Kotlin,
  and UniFFI's asynchronous functions.

## Implications for Rustalgia

- **A per-frame path costs microseconds through any binding,** under 1% of a frame on this machine,
  as long as the frame and the samples are borrowed and not returned, the rule [`R4-03`][r403] already sets:
  borrowing through UniFFI cost 1 to 3 µs more than the hand bindings at most, inside the layout swing.
  The hand-written per-frame layer of [`R4-02`][r402] and [`R4-03`][r403] is justified by threads and control,
  not by call cost.
  This feeds the ADR on hosts.
- **Returning a frame as a byte vector over JNA costs about 138 µs,** 0.8% of a frame here,
  and a returned list of samples about 12 µs more than a borrowed buffer: under the threshold set in advance,
  but with little margin for a phone's slower cores (inference).
  The ADR on hosts should keep both off the per-frame path, whichever binding.
- **UniFFI's JNI generator cuts a call from 142–308 ns to 9–23 ns,**
  which would let the cold surface carry chattier calls such as input events,
  but its 0.33.0 output failed on a borrowed slice in a method; [`R4-03`][r403] called it experimental,
  and this spike agrees.
  The ADR should keep JNA for the cold surface until the generator's output compiles for every type Rustalgia uses,
  checked by a build in [`R4-11`][r411]'s pipeline.
- **A panic guard costs nothing measurable in C and about 40 ns in the jni crate's wrapper,**
  and an unguarded panic aborts the process.
  Every export catches panics, as [`R4-02`][r402] and [`R4-03`][r403] require;
  at one guarded call per frame the jni wrapper's cost is negligible.
- **Benchmarks across libraries need two code layouts and an idle twin CPU,** as [`R5-04`][s504] found for layout:
  layout alone moved the same loop by 40%.
  These figures come from a desktop JVM on one laptop;
  the phone run above decides whether the ranking holds on Android's runtime.

## Open questions

- What does each binding cost on an Android phone?
  The phone steps under "Run on owner hardware" answer it.
- What does the C interface cost against UniFFI's mutable borrow from Swift,
  and does `Data` copy on in-out access when shared?
  The Mac steps answer both.
- Is the JNI generator's failure on borrowed slices in methods fixed in a later release?
  Generating the same crate with each new release answers it.
  A search of the project's issues on 2026-12-11 found no report of it.

[jni-docs]: https://docs.rs/jni/0.22.4/jni/
[unijni-readme]: https://crates.io/crates/uniffi-bindgen-kotlin-jni/0.33.0
[r210]: ../topics/techniques/R2-10-core-and-frontend.md
[r402]: ../topics/rust-stack/R4-02-rust-with-swift.md
[r403]: ../topics/rust-stack/R4-03-rust-with-kotlin.md
[r411]: ../topics/rust-stack/R4-11-devices-and-ci.md
[r413]: ../topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md
[s503]: R5-03-sm83-instruction-vectors.md
[s504]: R5-04-bus-designs.md
[s508]: R5-08-graphics-stack-size.md
