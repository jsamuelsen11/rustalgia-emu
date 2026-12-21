---
title: Run one Rust core inside a Compose app, and prepare the SwiftUI app
roadmap_item: R5-01
status: approved
date: 2026-12-13
---

# Run one Rust core inside a Compose app, and prepare the SwiftUI app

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

We asked whether one Rust core can draw and play sound inside a Compose app and a SwiftUI app,
through the bindings and packaging that [`R4-03`][r403] and [`R4-02`][r402] favour.
On the Android 16 emulator the Compose app draws through wgpu on Vulkan and feeds the core's samples to cpal;
the core keeps running across rotation, and after process death a new core resumes from the saved state.
A core-thread panic leaves a hung core under unwind; under abort its message reaches the tombstone,
and the next launch reads it back.
The SwiftUI half and every phone measurement need hardware this machine lacks:
the iOS library compiles here and its imports name two of Apple's required-reason categories, but the app is written,
not built.
The owner deferred the device runs on 2026-12-13, so these are the emulator and laptop results.

## Question

- Question: does the core from [`R5-02`][s502] run inside a Compose app through Binding D and Packaging A,
  and inside a SwiftUI app through a C interface with UniFFI for the cold surface, drawing, playing sound,
  and surviving the platform's life cycle?
- Each check passes or fails as observed: a drawn frame, audio callbacks, the core kept across rotation,
  the state restored after process death, and the panic and class-lookup behaviours in [`R4-03`][r403]'s list.
- [`R4-03`][r403]'s open questions: whether a Rust library passes the RELRO check and carries a build ID Play matches,
  and whether standard error reaches logcat.
- [`R4-02`][r402]'s: which required-reason categories a build uses, whether Apple's tools name Rust frames,
  and how a display link on a Rust thread compares with one on the main thread.
- Waiting on this: the ADR on hosts, which records the binding and packaging choices; [`R4-11`][r411]'s release checks;
  and [`R5-06`][ph5], which depends on this item.

## Method

The Android app is a Compose shell over the [`R5-02`][s502] core.
A process-wide holder in Rust owns a core thread, started once per process, so the activity can be recreated freely.
The core thread runs at 60 frames a second, uploads each frame to a wgpu texture,
and draws it through a full-screen triangle into the SurfaceView's window;
its samples go through a lock-free ring to a cpal stream, whose callback only pops samples and counts.
The hot path is hand-written JNI with the jni crate: start, surface changed, surface destroyed, pause, save, and tests.
Surface destroyed blocks until the core thread has dropped its surface.
The cold surface is UniFFI over JNA: statistics, volume, and an event queue that Kotlin pulls once a second.
The activity saves state when it is not changing configuration, and restores from it only after process death.
A state is the frame count; the core is deterministic, so replaying to it restores it.
Packaging A: a Gradle Exec task runs cargo-ndk for both ABIs into `jniLibs`, and a second runs UniFFI's generator.

The iOS half shares the library: a C interface for the hot path takes a CAMetalLayer,
which wgpu turns into a Metal surface, and UniFFI serves the same cold surface.
A SwiftUI app with a layer-backed view, a scene-phase handler, and a panic button is written to that interface.
It was not built: there is no Mac here.
The library itself was compiled for `aarch64-apple-ios` as a static library, which needs no Apple linker,
and its undefined symbols and Objective-C names were matched against Apple's required-reason list.

- Machine: the one in the [`R5-03`][s503] report, an Intel Core i7-9850H laptop, 15 GiB of memory, Linux 5.15.0-208.
- Toolchain: rustc 1.97.1 (LLVM 22.1.6), cargo-ndk 4.1.2, NDK r30 (30.0.16248370), OpenJDK 26.0.1, Gradle 9.9.1,
  AGP 9.5.3 with its built-in Kotlin 2.2.10, the Compose compiler plugin 2.2.10, Compose BOM 2026.12.00,
  activity-compose 1.13.0, JNA 5.19.1, build-tools 36.1.0.
- Crates: wgpu 31.0.1 (Vulkan, GL, and Metal back ends), cpal 0.18.2, rtrb 0.4.1, uniffi 0.33.0, jni 0.22.4, ndk 0.9.0,
  ndk-context 0.1.1, pollster 0.4.0.
  Lock file: 217 packages, SHA-256 `4e192d6fe5463e24c43465906b1cd03007adef292d74080a72dc2c9da80c583e`;
  the generator's own crate: 87 packages, SHA-256 `7376f2722fec08ae7493b7e117ba6fd68c1912ae97d5f6f6f7e68cea5dcb9a0d`.
  The Android runs used the lock before the Metal feature was added,
  SHA-256 `0e5ba9b9593906e6db5fbb03d7036ad12203ed637b9cb79da8625f10fed12824`; that feature builds nothing for Android.
- Android settings: compile SDK 37.2, target SDK 36, minimum 26; release build type signed with the debug key;
  native symbols at the symbol-table level; libraries stored uncompressed;
  Cargo's release profile with debug information off, and an `abort` profile that differs only by `panic = "abort"`.
  The linker gets `--build-id=sha1` through `.cargo/config.toml`.
- Emulator: 36.4.10 with the Android 16 x86_64 Google Play image
  (API 36.1), 3 GiB, SwiftShader for Vulkan, SELinux enforcing.
  It checks function only; its timings are not reported as device results.
- Code: `~/rustalgia-spikes/R5-01` on the machine above, never committed or pushed: 1,136 lines across the Rust library
  (617, plus a 10-line C header),
  the generator (4), the Gradle files (113), the manifest (12), the Kotlin (170),
  and the Swift with its bridging header (97).
  UniFFI's generated Kotlin and Swift are not counted.
  It is kept until phase 6 is approved and deleted then; build folders are deleted once this report merges.

The steps, from the spike folder; the second Gradle build uses the `abort` profile:

```shell
cd ~/rustalgia-spikes/R5-01/bindgen && cargo build --release
cd ~/rustalgia-spikes/R5-01/android
"$(ls -d ~/.gradle/wrapper/dists/gradle-9.9.1-bin/*/gradle-9.9.1/bin/gradle)" --no-daemon assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -W -n dev.spike.r501/.MainActivity
AR=$(adb shell settings get system accelerometer_rotation) && UR=$(adb shell settings get system user_rotation)
adb shell settings put system accelerometer_rotation 0
adb shell settings put system user_rotation 1 && sleep 6 && adb shell settings put system user_rotation 0
adb shell settings put system accelerometer_rotation "$AR" && adb shell settings put system user_rotation "$UR"
adb shell input keyevent 3 && sleep 3 && adb shell am kill dev.spike.r501
adb shell am start -W -n dev.spike.r501/.MainActivity
for t in stderr find-class panic-call panic-thread; do
  adb shell am start -n dev.spike.r501/.MainActivity --es test "$t" && sleep 5
done
adb logcat -d -s r501:I
"$(ls -d ~/.gradle/wrapper/dists/gradle-9.9.1-bin/*/gradle-9.9.1/bin/gradle)" --no-daemon -PrustProfile=abort \
  assembleRelease
adb install -r app/build/outputs/apk/release/app-release.apk
adb shell am start -W -n dev.spike.r501/.MainActivity && sleep 4
adb shell am start -n dev.spike.r501/.MainActivity --es test panic-thread && sleep 6
adb shell am start -W -n dev.spike.r501/.MainActivity && sleep 4
adb logcat -d -s r501:I DEBUG:F
```

The library checks, and the iOS library with its symbol listing, from the same folder:

```shell
cd ~/rustalgia-spikes/R5-01/android
R=~/Android/Sdk/ndk/30.0.16248370/toolchains/llvm/prebuilt/linux-x86_64/bin
"$R/llvm-readelf" -lW app/src/main/jniLibs/arm64-v8a/librxapp.so
"$R/llvm-readelf" -n app/src/main/jniLibs/arm64-v8a/librxapp.so
~/Android/Sdk/build-tools/36.1.0/zipalign -c -P 16 -v 4 app/build/outputs/apk/release/app-release.apk
cd ~/rustalgia-spikes/R5-01/rust
rustup target add aarch64-apple-ios
cargo rustc --release --lib --target aarch64-apple-ios --crate-type staticlib
N=~/.rustup/toolchains/stable-x86_64-unknown-linux-gnu/lib/rustlib/x86_64-unknown-linux-gnu/bin/llvm-nm
"$N" -u -A target/aarch64-apple-ios/release/librxapp.a | grep -E ' _(f|l)?stat(at|fs|vfs)?$| _mach_absolute_time$'
../bindgen/target/release/uniffi-bindgen generate --library target/aarch64-apple-ios/release/librxapp.a \
  --language swift --out-dir ../ios/generated --no-format
```

The NDK's `llvm-nm` is LLVM 21 and cannot read the standard library's members, which hold LLVM 22 bitcode;
the listing uses the one that ships with Rust.

### Run on owner hardware

Two parts need hardware this machine lacks: the Compose app on an arm64 Android phone,
and the SwiftUI app on a Mac and an iPhone.
Neither was run, and the emulator does not stand in for the phone.

**On one arm64 Android phone** with USB debugging on, from the spike folder on this machine:

1. Build, install, and log a minute of the running app:

   ```shell
   cd ~/rustalgia-spikes/R5-01/android
   "$(ls -d ~/.gradle/wrapper/dists/gradle-9.9.1-bin/*/gradle-9.9.1/bin/gradle)" --no-daemon assembleRelease
   adb install -r app/build/outputs/apk/release/app-release.apk
   adb shell getprop ro.product.model && adb shell getprop ro.build.fingerprint
   adb logcat -c && adb shell am start -W -n dev.spike.r501/.MainActivity && sleep 60
   adb logcat -d -s r501:I > ../results/phone-run.txt
   ```

   The `stats` lines give frames, audio callbacks, underruns, and cpal's mean output latency.
2. Repeat the rotation, process-death, and test commands of the method on the phone.
3. Dual debugging: open the `android` folder in Android Studio, set the run configuration's debug type to "Dual
   (Java + Native)", put a breakpoint on `core_thread` in `rust/src/lib.rs`, and debug.
   Record whether it stops there, and whether locals show.
4. Play symbolication needs a Play developer account, and Play refuses the debug key the spike signs with.
   Make a throwaway upload key and build the bundle signed with it:

   ```shell
   cd ~/rustalgia-spikes/R5-01/android
   keytool -genkeypair -keystore ../upload.jks -storepass r501spike -keypass r501spike -alias upload \
     -keyalg RSA -keysize 4096 -validity 3650 -dname "CN=r501 spike"
   "$(ls -d ~/.gradle/wrapper/dists/gradle-9.9.1-bin/*/gradle-9.9.1/bin/gradle)" --no-daemon -PrustProfile=abort \
     -Pandroid.injected.signing.store.file="$HOME/rustalgia-spikes/R5-01/upload.jks" \
     -Pandroid.injected.signing.store.password=r501spike -Pandroid.injected.signing.key.alias=upload \
     -Pandroid.injected.signing.key.password=r501spike bundleRelease
   ```

   Upload `app/build/outputs/bundle/release/app-release.aab` to an internal testing track, install it from Play,
   run the `panic-thread` test, and record whether Android vitals shows `rxapp::core_thread` in the crash.

**On a Mac with Xcode and an iPhone**, after copying the folder `~/rustalgia-spikes/R5-01` to the same path on the Mac:

1. Build the static library with line tables and with panics set to abort, so the panic test crashes the app,
   and the Swift bindings:

   ```shell
   cd ~/rustalgia-spikes/R5-01/rust
   rustup target add aarch64-apple-ios
   CARGO_PROFILE_RELEASE_DEBUG=line-tables-only CARGO_PROFILE_RELEASE_PANIC=abort \
     cargo rustc --release --lib --target aarch64-apple-ios --crate-type staticlib
   cd ../bindgen && cargo build --release && cd ../rust
   ../bindgen/target/release/uniffi-bindgen generate --library target/aarch64-apple-ios/release/librxapp.a \
     --language swift --out-dir ../ios/generated --no-format
   ```

2. In Xcode, make an iOS App project named `R501` with a SwiftUI interface and the bundle ID `dev.spike.r501`,
   saved in `~/rustalgia-spikes/R5-01/ios/xcode`.
   Delete its generated Swift files.
   Add `ios/R501/R501App.swift` and `ios/generated/rxapp.swift`.
   Set the target's build settings, with absolute paths because Xcode nests the project in its own folder:
   Objective-C Bridging Header to `$(HOME)/rustalgia-spikes/R5-01/ios/R501/R501-Bridging-Header.h`;
   Header Search Paths to `$(HOME)/rustalgia-spikes/R5-01/ios/R501` and `$(HOME)/rustalgia-spikes/R5-01/ios/generated`;
   Library Search Paths to `$(HOME)/rustalgia-spikes/R5-01/rust/target/aarch64-apple-ios/release`;
   Other Linker Flags to `-lrxapp`.
   UniFFI's Swift imports its C module only if it can
   (`#if canImport(rxappFFI)`), so the bridging header serves in place of its module map.
   Set Swift Language Version to 6, and Debug Information Format to "DWARF with dSYM File" for Release.
   Record every warning and error from Swift 6's strict checking, in the shell and in `rxapp.swift`.
3. Run a Release build on the iPhone from Xcode.
   Record a drawn frame, the `stats` line, the attach and detach lines in the console, rotation,
   and the saved frame after going to the home screen.
   Stop the app from Xcode while it is in the background, launch it again, and record the frame it resumes from.
4. Tap "Panic core", relaunch, and open the crash in Xcode's device logs:
   record whether frames show `rxapp::core_thread` demangled.
   Profile with the Time Profiler and record whether the core thread's frames are named.
5. Check that dsymutil collected Rust's line tables: `dwarfdump --lookup` on the `core_thread` address from the crash,
   against the archive's dSYM.
6. Archive, export with app thinning for "All compatible device variants",
   and record the iPhone's compressed and uncompressed sizes from the App Thinning Size Report.
7. List the linked app's required-reason symbols, from the exported archive's app folder:

   ```shell
   xcrun nm -u R501.app/R501 | grep -E '_(f|l)?stat(at|fs|vfs)?$|_mach_absolute_time$|_getattrlist'
   strings R501.app/R501 | grep -x -E 'systemUptime|modificationDate|creationDate|NSUserDefaults'
   ```

## Results

Every check below ran on the Android 16 emulator unless the row says otherwise (tested locally).

| Check | Result |
|---|---|
| Release build, all Rust crates rebuilt for both ABIs (new linker flag; new profile) | 120.8 s; 120.8 s |
| Library in the APK, stripped by AGP: arm64-v8a, x86_64 | 4,958,472 and 5,585,480 bytes |
| JNA's `libjnidispatch.so`: arm64-v8a, x86_64 | 165,992 and 116,904 bytes |
| LOAD alignment, both ABIs | 0x4000 for every segment |
| `zipalign -c -P 16` | every library OK; verification successful |
| GNU_RELRO | its own RW LOAD segment; writable data starts in the next one |
| Build ID, default Rust link | none |
| Build ID with `--build-id=sha1` | the same in `jniLibs`, the APK, and AGP's symbols file, per ABI |
| Surface | Vulkan on the emulator's SwiftShader device; frame drawn (screenshot kept) |
| Audio | cpal opened 48 kHz stereo; its callback copied the core's ±2,000 square wave; sound out not checked |
| Rotation, twice | activity recreated; core kept running (frames 1,158 then 1,219); surface dropped and reattached |
| Surface destroyed, blocking wait for Rust | 85 to 226 ms on the emulator |
| Home, then `am kill` | saved frame 1,431 in 14.5 ms; relaunch restored, core resumed at frame 1,431 |
| Exit reason after the kill | 10, `REASON_USER_REQUESTED` (from memory), "[KILL BACKGROUND] kill background" |
| `eprintln!` and `println!` | neither line reached logcat |
| FindClass from a Rust thread | failed: class not found |
| The jni crate's `load_class` from a Rust thread | failed: class not found |
| A class cached at init, called from a Rust thread | `Events.onNative` ran |
| Panic inside a JNI call, unwind | Kotlin caught `RuntimeException: Rust panic: …`; app kept running |
| Panic on the core thread, unwind | hook logged it; process alive; frames stuck at 2,531; audio callbacks went on |
| Panic on the core thread, abort | SIGABRT; tombstone "Abort message: 'test panic on the core thread at frame 199'" |
| Next launch, exit reasons | 5 (native crash), status 6; its 284,576-byte tombstone holds the panic text |
| Crash frames against AGP's symbols file | named, from `abort_internal` down to `rxapp::core_thread`; no line numbers |
| iOS static library, `aarch64-apple-ios`, built on Linux | 38,870,688 bytes; 316 symbols imported |

UniFFI's Kotlin prints a variant with fields readably, such as `CoreStarted(fromFrame=0)`,
but a variant without fields as an object address, such as `Event$SurfaceDropped@f6e980`.
The emulator ran the core at about 40 frames a second under SwiftShader,
with underruns and a mean output latency near 120 ms; these are the emulator's, not a phone's.

Four problems along the way are wiring facts for Packaging A:

- Compose BOM 2026.12.00 pulls Compose 1.13.1, Material 3 1.5.0, and androidx.core 1.19.0, which need compile SDK 37;
  the API 36.1 platform failed the build.
- UniFFI's library mode runs `cargo metadata` in its working directory, so the Gradle task must start in the crate.
- With `.cargo/config.toml` missing from the Exec task's inputs,
  a linker-flag change left the task up to date and the APK unchanged.
- wgpu 31's `create_surface` needs a display handle on the instance, even on Android.
  A type returning `DisplayHandle::android()` supplies it, and the ndk crate's window then serves as a safe target.

The iOS library's imports against Apple's required-reason categories
([API types][ap-apitype], read 2026-12-11; the category of each API taken from the page's data):

| Category | In the archive | From |
|---|---|---|
| File timestamp | `stat`, `fstat`, `fstatat`, `lstat` | Rust's standard library |
| System boot time | `mach_absolute_time` | cpal and wgpu-hal |
| System boot time | the name `systemUptime` | objc2-foundation |
| File timestamp | the name `modificationDate` | objc2-foundation |
| User defaults | the names `NSUserDefaults`, `standardUserDefaults` | objc2-foundation |
| Disk space, active keyboards | nothing | none |

An archive holds code the linker may drop, so this lists what the app might use, not what it does.
UniFFI's generated Swift marks both records `Sendable` and its handle map `@unchecked Sendable`; neither the Swift,
the C header, the module map, nor the Kotlin carries a licence notice.

## Implications for Rustalgia

- Binding D and Packaging A work end to end, with three conditions for [`R4-12`][r412]'s Gradle-driven build:
  the Cargo config is a declared input of the Rust task, the generator task runs in the crate,
  and the compile SDK follows the Compose BOM, here 37 against a target of 36.
  Rust links carry no build ID unless `--build-id=sha1` is passed, and Play matches symbols by it; with it,
  AGP's symbol-table file names Rust frames.
  This feeds the ADR on hosts and [`R4-11`][r411]'s release checks.
- A panic on the core thread under unwind leaves a running app with a dead core and silent audio,
  and nothing tells the user.
  Under abort the message reaches the tombstone and the next launch can report it;
  under abort a panic inside a JNI call aborts too instead of becoming an exception (inference from the strategy).
  The recommendation for the panic rule is abort in release builds, with the exit-reason report at launch,
  because state after a core panic cannot be trusted; the owner decides.
- App classes are found from a Rust thread only through a reference cached on a Java thread.
  The jni crate's default look-up tries the thread's context class loader and then FindClass
  ([jni 0.22.4][jni-loader] `refs/loader_context.rs`, read 2026-12-11; observed);
  on a thread attached from native code both reach the system loader (inference from the failure).
  Rust code caches classes, or the app's ClassLoader, at start.
- Standard error does not reach logcat, so Rust's logging goes through the Android log function,
  and the panic hook writes there too.
- An iOS build declares file-timestamp and system-boot-time reasons in its privacy manifest at least:
  the standard library and cpal call listed functions directly.
  Whether objc2-foundation's names survive into the app is for the linked-app check in [`R4-02`][r402]'s release job.

## Open questions

- How does the Compose app perform on a phone: frame pacing, underruns, and cpal's output latency?
  Does its square wave come out of the speaker?
  Step 1 of the Android run on owner hardware answers both, with the volume up.
- Does Android Studio's dual debugger stop in Rust, and does Play's console name Rust frames?
  Steps 3 and 4 of the Android run answer them.
- Does the SwiftUI app draw, play, and survive its life cycle, and does Swift 6 accept the shell and UniFFI's output?
  Steps 2 and 3 of the Mac run answer them.
- Do Xcode's crash logs and Instruments name Rust frames, and does dsymutil keep Rust's line tables?
  Steps 4 and 5 answer them.
- What is the thinned download size, and which required-reason names survive linking?
  Steps 6 and 7 answer them.
- How does a display link driving the core from the main thread compare with the core's own timer?
  A second pacing mode in the spike, a CADisplayLink calling into the core each frame,
  measured on the iPhone against the timer for frame-time spread, answers it.

[r402]: ../topics/rust-stack/R4-02-rust-with-swift.md
[r403]: ../topics/rust-stack/R4-03-rust-with-kotlin.md
[r411]: ../topics/rust-stack/R4-11-devices-and-ci.md
[r412]: ../topics/rust-stack/R4-12-workspace-and-releases.md
[s502]: R5-02-binding-costs.md
[s503]: R5-03-sm83-instruction-vectors.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
[ap-apitype]: https://developer.apple.com/documentation/bundleresources/app-privacy-configuration/nsprivacyaccessedapitypes/nsprivacyaccessedapitype
[jni-loader]: https://docs.rs/crate/jni/0.22.4/source/src/refs/loader_context.rs
