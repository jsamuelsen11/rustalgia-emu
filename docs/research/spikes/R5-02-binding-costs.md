---
title: Measure the same core behind generated bindings and a hand-written C interface
roadmap_item: R5-02
status: draft
date: 2026-12-11
---

# Measure the same core behind generated bindings and a hand-written C interface

## Summary

We put one emulator core behind five bindings: a hand-written C interface, called from C; the jni crate,
called from Kotlin; UniFFI 0.33.0's Kotlin bindings over JNA; UniFFI 0.33.0's Kotlin JNI generator;
and plain Rust as the baseline.
We measured the cost of a call, of running a frame, of handing over a 160 by 144 frame,
and of handing over a frame of audio, and what each binding does with a panic.

On one x86-64 laptop and a desktop JVM
(tested locally),
a call through the C interface cost 1.5 to 1.9 ns against 0.6 ns in Rust; a raw JNI call cost 11 ns,
and one guarded by the jni crate's panic wrapper 55 ns.
UniFFI over JNA cost 156 ns for a free function and 356 ns for a method; UniFFI's JNI generator cost 11 and 27 ns,
thirteen to fifteen times less.
Running a frame cost the same through every binding, within the noise.
Returning a frame as a byte vector added about 120 µs over JNA and 10 µs over the JNI generator;
borrowing a buffer that the host owns, which UniFFI 0.33.0 and both hand bindings allow, added no cost above the noise.
Every guarded export turned a panic into an error code or a Kotlin exception; every unguarded one aborted the process.

What matters most to Rustalgia: the split [`R4-02`][r402] and [`R4-03`][r403] recommend holds on cost,
because even UniFFI over JNA adds under 0.1 ms to a 16.7 ms frame for a few calls and a borrowed frame.
The JNI generator closes most of JNA's gap,
but its 0.33.0 output did not compile for a method that borrows a byte slice.
This report is a draft: the phone and Swift runs that [`R4-02`][r402]
and [`R4-03`][r403] hand to this spike need hardware this machine lacks, and are written as steps below.

## Question

- Question: on one core, what does each binding cost per call, per emulated frame, per frame of pixels,
  and per frame of audio, and what does each do when the core panics?
- Decided before the run: a binding's per-frame overhead counts as negligible below 1% of a 60 Hz frame, 167 µs;
  a difference smaller than the spread between rounds, or than the code-layout swing measured here, counts as none.
- From [`R4-03`][r403]: the jni crate against UniFFI over JNA against UniFFI's JNI generator, per call and per frame,
  with a direct buffer for frames; and the cost on a phone, which only this spike measures.
- From [`R4-02`][r402]: the C interface against UniFFI 0.33.0's mutable borrow for a frame and a batch of samples,
  and whether Swift's byte container copies on in-out access.
- Waiting on this: the ADR on hosts that [`R4-02`][r402] and [`R4-03`][r403] feed, and the size spike [`R5-08`][ph5],
  which reuses these libraries.

## Method

One core crate wraps the [`R5-04`][ph5] machine, its matched decoder with the catch-up hook on,
running that spike's workload image (SHA-256 `405b7fa3…`).
Running a frame steps it 17,556 machine cycles.
A frame is 160 by 144 pixels of four bytes, 92,160 bytes, filled from video RAM;
a frame of audio is 800 stereo samples of 16 bits, a square wave.
Both fills are synthetic and identical behind every binding.

| Binding | Rust side | Host side | Written by |
|---|---|---|---|
| C interface | `extern "C"` exports, an opaque handle; shared and static | a C driver | hand: 120 lines, 16 of header |
| jni crate 0.22.4 | `extern "system"` exports for a Java class | Java natives, Kotlin | hand: 108 lines, Java 14 |
| UniFFI over JNA | proc-macro exports, 78 lines | generated Kotlin, 1,704 lines, on JNA 5.19.1 | generator |
| UniFFI JNI generator | the same crate, through generated JNI scaffolding | generated Kotlin, 1,130 lines | generator |

Each hand binding has two versions of a call: one that catches a panic at the boundary and one that does not.
The C library also calls a 12-line C++ file's function through a C shim,
once with a `try` and `catch` around it and once without, to time an exception guard on the way out of C++.
For the frame, the C interface and the jni crate fill a buffer the caller owns: a C array, a direct `ByteBuffer`,
or a Java byte array copied in with `SetByteArrayRegion`.
UniFFI returns a byte vector, and also takes the frame buffer as a mutable borrow of a direct `ByteBuffer`.
Samples cross as a caller's array in the hand bindings and as a returned vector in UniFFI,
which the generated Kotlin types as a list of boxed shorts.
Each case also ran once in its own process with a panic or a thrown C++ exception, and the exit code was recorded.

- Machine: the one in [`R5-03`][ph5]'s report, an Intel Core i7-9850H laptop with 12 logical cores on Linux 5.15.0-208.
  Firefox used about 1.2 cores and the load average was 3.3 to 5.5.
  A fuzzer ran on cores 0 to 3 throughout, pinned there with `taskset`; every timed run was pinned to core 7.
  Frequency scaling was left on, since the machine gives no root access.
- Toolchain: rustc and cargo 1.97.1; gcc and g++ 11.4.0 from the system, for the drivers and the shim; OpenJDK 26.0.1;
  Kotlin 2.3.0; JNA 5.19.1 from Maven Central, SHA-1 `ca303052cd617c1af2e2c8d344c98a706fb63143` as Maven lists it.
- Crates: uniffi 0.33.0, uniffi-bindgen-kotlin-jni and its runtime 0.33.0, jni 0.22.4, cc 1.14.0.
  Lock file: 115 packages, SHA-256 `10af383697cafcad62bbfd2b490ce4f99fcef783ea3864a6e3ceb4501ceb924e`.
- Profiles: `release` (optimisation level 3, limited debug information), and `lto`,
  which adds full link-time optimisation and one codegen unit, as a second code layout.
- Code: `~/rustalgia-spikes/R5-02` on the machine above, never committed or pushed,
  with the [`R5-04`][ph5] core and machine read from that spike's folder.
  It is kept until phase 6 is approved and deleted then.

The steps, from the spike folder:

```text
cargo build --release && cargo build --profile lto
cargo build --release -p core-emu --example direct
gcc -O2 -std=gnu11 -o c/bench_dyn c/bench.c -Ltarget/release -lcabi -Wl,-rpath,$PWD/target/release
gcc -O2 -std=gnu11 -o c/bench_static c/bench.c target/release/libcabi.a -lstdc++ -lpthread -ldl -lm
cargo run --release -p uni --bin uniffi-bindgen -- generate --library target/release/libuni.so \
  --language kotlin --out-dir kt/gen --no-format
cargo run --release -p jnigen -- bindings src:unijni kt/jni
javac -d kt/out kt/Native.java
kotlinc -cp jna-5.19.1.jar:kt/out kt/gen/uniffi/uni/uni.kt kt/Bench.kt kt/Panic.kt -d kt/out
kotlinc $(find kt/jni -name '*.kt') kt/BenchJni.kt kt/PanicJni.kt -d kt/outjni
for i in 1 2 3; do ./tools-bench.sh release 7; ./tools-bench.sh lto 7; done
./c/panic <case>; java ... PanicKt <case>; java ... PanicJniKt
```

`tools-bench.sh` runs the Rust baseline, both C drivers, and both JVM drivers on one core.
Each driver times five trials of each case and prints their median; the JVM drivers run one more trial first, untimed,
to warm the JIT.
A call case runs 20 million calls, or 1 million for UniFFI over JNA; a frame case runs 2,000 or 20,000 frames.
The table gives the median of the three rounds' medians, with the range of the three.
The C drivers were linked with the system gcc first in `PATH`:
Homebrew's libstdc++ needs a newer glibc than this system has.

Sources, read on 2026-12-11: the approved notes [`R2-10`][r210], [`R4-02`][r402], [`R4-03`][r403], and [`R4-13`][r413];
the [`R5-03`][ph5] and [`R5-04`][ph5] spikes;
the jni crate's 0.22.4 documentation and the signatures of `get_direct_buffer_address` and `set_region`,
read from its crate source (MIT OR Apache-2.0, open tier);
and the README of `uniffi-bindgen-kotlin-jni` through Context7 (MPL-2.0, open tier).
No other emulator, project, or document was opened.
The claims here were checked by one pass: each figure was read off the output it came from.

### Run on owner hardware

Two parts need hardware this machine lacks: the same benchmarks on an Android phone, and the Swift side on a Mac.
Neither was run, and an emulator or a simulator does not stand in for either.

These steps are written from memory of the Android tools and were not tried here, since no NDK is installed.
On an arm64 Android phone, with developer options and USB debugging on, from the spike folder on this machine:

1. Install an NDK of r28 or later with `sdkmanager`
   (`sdkmanager --list` names the package)
   and `cargo install cargo-ndk --version 4.1.2`, the versions [`R4-03`][r403] names;
   then `rustup target add aarch64-linux-android`.
2. `cargo ndk -t arm64-v8a --platform 26 build --release -p jnilib -p uni -p unijni`.
3. Take `jni/arm64-v8a/libjnidispatch.so` out of JNA's Android archive, `jna-5.19.1.aar` from Maven Central.
4. `d8 --min-api 26 --output kt/dex kt/out/*.class kt/out/uniffi/uni/*.class kotlin-stdlib.jar jna-5.19.1.jar`,
   and the same for `kt/outjni` into `kt/dexjni`.
5. `adb push` the three libraries and `libjnidispatch.so` to `/data/local/tmp/r502`,
   and `kt/dex` and `kt/dexjni` to folders of the same names under it.
6. With the screen on and the phone on its charger, `adb shell`, change to `/data/local/tmp/r502`,
   and run `CLASSPATH=dex/classes.dex app_process -Djava.library.path=. -Djna.library.path=. / BenchKt`,
   then the same with `dexjni` and `BenchJniKt`; three rounds each, a minute apart.
7. Run `adb shell dumpsys battery` and `adb shell dumpsys thermalservice` before and after, and record the phone,
   the Android version, and the CPU each round ran on.

On a Mac with Xcode, for [`R4-02`][r402]:

1. `cargo build --release -p cabi -p uni --target aarch64-apple-darwin`.
2. Generate Swift bindings with `uniffi-bindgen generate --library ... --language swift`.
3. Write a Swift driver with the same cases as `kt/Bench.kt`: the C interface through a module map over `c/rg.h`,
   and UniFFI's `frame`, `frameInto` with an in-out `Data`, and `samples`.
4. For the open question on copies, record `withUnsafeBytes` base addresses of the `Data` before and after `frameInto`,
   once with the `Data` uniquely owned and once with a second variable holding it.

Both runs record the toolchain, the lock file's hash, and the device, as this report does.

## Results

Per call and per frame, median of three rounds (tested locally, 2026-12-11):

| Case | Release | Release range | LTO |
|---|---|---|---|
| Rust, a call | 0.57 ns | 0.57–0.94 | 0.58 ns |
| C interface, shared library, a call, no guard / guarded | 1.88 / 1.81 ns | 1.73–4.05 | 1.86 / 1.79 ns |
| C interface, static library, a call, no guard / guarded | 1.47 / 1.55 ns | 1.39–1.61 | 1.55 / 1.64 ns |
| C++ through a C shim, static, a call, no guard / `try` and `catch` | 1.47 / 1.45 ns | 1.42–1.49 | 1.41 / 1.44 ns |
| JNI, a call, raw / guarded by the jni crate | 10.87 / 54.83 ns | 10.83–55.55 | 10.68 / 53.87 ns |
| UniFFI over JNA, a free function / a method | 155.94 / 355.50 ns | 149.76–361.28 | 154.49 / 349.12 ns |
| UniFFI JNI generator, a free function / a method | 10.56 / 26.87 ns | 10.41–27.87 | 10.58 / 26.55 ns |

| Frame case | Release | Release range | LTO |
|---|---|---|---|
| Rust, run a frame | 52.67 µs | 52.41–53.13 | 65.37 µs |
| C, JNI, UniFFI over JNA, UniFFI JNI, run a frame | 52.55 to 54.19 µs | 51.08–67.36 | 54.40 to 65.45 µs |
| Rust, fill a frame | 37.48 µs | 35.97–39.62 | 36.76 µs |
| C interface, fill a caller's frame, static / shared | 36.33 / 51.51 µs | 36.15–53.04 | 50.93 / 36.80 µs |
| JNI, fill a direct `ByteBuffer` | 36.70 µs | 36.66–37.64 | 36.11 µs |
| JNI, fill and copy into a byte array | 43.27 µs | 41.46–45.92 | 40.37 µs |
| UniFFI over JNA, return a byte vector | 158.28 µs | 155.85–192.64 | 158.99 µs |
| UniFFI over JNA, borrow a direct `ByteBuffer`, method / function | 41.48 / 41.48 µs | 39.50–42.61 | 39.49 / 40.87 µs |
| UniFFI JNI generator, return a byte vector | 47.03 µs | 46.35–50.15 | 43.42 µs |
| UniFFI JNI generator, borrow a direct `ByteBuffer`, free function | 37.77 µs | 36.09–38.26 | 36.40 µs |
| Rust / C / JNI, samples into a caller's array | 0.95 / 0.90 / 1.27 µs | 0.89–1.37 | 0.87 / 0.85 / 1.66 µs |
| UniFFI over JNA / JNI generator, samples as a returned list | 19.92 / 7.91 µs | 7.75–24.41 | 17.42 / 7.86 µs |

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

- **Code layout:** the same fill loop moved by up to 42% between builds of identical source:
  the C fill took 36 µs from the static library and 52 µs from the shared one in release, and the reverse with LTO.
  LTO made running a frame 17 to 24% slower in every library but the one built for JNA, which did not change.
  A difference under about 15 µs per frame between two libraries is within this swing.
- **UniFFI's JNI generator:** its 0.33.0 output did not compile for a method that borrows a byte slice,
  read-only or mutable: the generated interface declares a `ByteBuffer` parameter
  and the class implements it with a `ByteArray`, and `kotlinc` reports that the class does not implement the interface.
  A free function with the same borrowed parameter compiled and ran, so the frame was passed that way,
  with the object as its first argument.
- **Sizes:** the stripped shared libraries were 369 KB for the C interface, which includes the C++ shim;
  593 KB for the jni crate; 439 KB for UniFFI with JNA; and 503 KB for UniFFI with JNI scaffolding.
  LTO took them to 334, 497, 429, and 444 KB.
  JNA's jar is 1.95 MB.
  [`R5-08`][ph5] measures sizes on Android.
- **Effort:** the hand bindings took 136 and 122 lines of boundary code, including the panic cases;
  UniFFI took 78 lines of Rust and generated 1,704 or 1,130 lines of Kotlin.
- Not tested: a phone, Swift, threads other than the caller's, callbacks from Rust into Kotlin,
  and UniFFI's asynchronous functions.

## Implications for Rustalgia

- **A per-frame path costs microseconds through any binding,** under 1% of a frame on this machine as long
  as the frame is borrowed and not returned, the rule [`R4-03`][r403] already sets.
  The hand-written per-frame layer of [`R4-02`][r402] and [`R4-03`][r403] is justified by threads and control,
  not by call cost.
  This feeds the ADR on hosts.
- **Returning a frame as a byte vector over JNA costs about 120 µs,** 0.7% of a frame here:
  under the threshold set in advance, but with little margin for a phone's slower cores (inference).
  A returned list of samples boxes every sample.
  The ADR on hosts should keep both off the per-frame path, whichever binding carries it.
- **UniFFI's JNI generator cuts a call from 156–356 ns to 11–27 ns,**
  which would let the cold surface carry chattier calls such as input events,
  but its 0.33.0 output failed on a borrowed slice in a method; [`R4-03`][r403] called it experimental,
  and this spike agrees.
  The ADR should keep JNA for the cold surface until the generator's output compiles for every type Rustalgia uses,
  checked by a build in [`R4-11`][r411]'s pipeline.
- **A panic guard costs nothing measurable in C and 44 ns in the jni crate's wrapper,**
  and an unguarded panic aborts the process.
  Every export catches panics, as [`R4-02`][r402] and [`R4-03`][r403] require;
  at one guarded call per frame the jni wrapper's cost is negligible.
- **Benchmarks across libraries need two code layouts,** as [`R5-04`][ph5] found:
  layout alone moved the same loop by 42%.
- These figures come from a desktop JVM on one laptop;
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

[r210]: ../topics/R2-10-core-and-frontend.md
[r402]: ../topics/R4-02-rust-with-swift.md
[r403]: ../topics/R4-03-rust-with-kotlin.md
[r411]: ../topics/R4-11-devices-and-ci.md
[r413]: ../topics/R4-13-supply-chain-msrv-unsafe.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
