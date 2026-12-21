---
title: Rust with Kotlin
roadmap_item: R4-03
status: approved
date: 2026-12-07
---

# Rust with Kotlin

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [What Android asks of JNI code](#what-android-asks-of-jni-code)
  - [Hand-written JNI with the jni crate](#hand-written-jni-with-the-jni-crate)
  - [UniFFI's Kotlin output](#uniffis-kotlin-output)
  - [The surface](#the-surface)
  - [Threads, coroutines, and performance hints](#threads-coroutines-and-performance-hints)
  - [Audio off the JVM](#audio-off-the-jvm)
  - [Life cycle: configuration changes, saved state, and process death](#life-cycle-configuration-changes-saved-state-and-process-death)
  - [Panics, errors, and crash reports](#panics-errors-and-crash-reports)
  - [Building the Rust library: cargo-ndk and Mozilla's plugin](#building-the-rust-library-cargo-ndk-and-mozillas-plugin)
  - [Gradle, 16 KiB pages, symbols, and ABIs](#gradle-16-kib-pages-symbols-and-abis)
  - [Caching the build in CI](#caching-the-build-in-ci)
  - [Who ships Rust in Android apps, and what it cost](#who-ships-rust-in-android-apps-and-what-it-cost)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [Binding A: hand-written JNI with the jni crate](#binding-a-hand-written-jni-with-the-jni-crate)
  - [Binding B: UniFFI-generated Kotlin](#binding-b-uniffi-generated-kotlin)
  - [Binding C: a GameActivity shell through android-activity](#binding-c-a-gameactivity-shell-through-android-activity)
  - [Binding D: Binding A for the hot path, UniFFI for the cold surface](#binding-d-binding-a-for-the-hot-path-uniffi-for-the-cold-surface)
  - [Packaging A: cargo-ndk run from a Gradle task](#packaging-a-cargo-ndk-run-from-a-gradle-task)
  - [Packaging B: Mozilla's rust-android-gradle plugin](#packaging-b-mozillas-rust-android-gradle-plugin)
  - [Packaging C: a prebuilt AAR from a separate pipeline](#packaging-c-a-prebuilt-aar-from-a-separate-pipeline)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia's Kotlin app on Android should call the Rust core,
and how the Rust code should be built and packaged for Gradle.

The evidence favours a narrow, hand-written JNI layer over the jni crate for the machine's life cycle
and per-frame path, kept in one small Rust crate of Rustalgia's own and registered at library load,
beside the UniFFI surface for library, settings,
and events that [`R4-02`][r402-rec] already shares with Kotlin. cargo-ndk runs from a Gradle task
that declares its inputs and outputs, on one pinned NDK of r28 or later,
the Gradle-driven route [`R4-12`][r412-rec] also favours.
Kotlin creates the one thread that owns a running core; the surface, the audio stream,
and the input block are handed to Rust once and used there, so no frame, sample, or key press crosses JNI as a call.
Every export maps an error to a Kotlin exception and catches every panic.
If the owner drops UniFFI on the Swift side, the hand layer carries the cold surface too;
GameActivity stays the fallback for a game-only shell.
The owner decides, and the ADR on hosts records it.

Three points matter most to Rustalgia.
The cost of the boundary is set by its threads, not its tool: JNI's environment is per thread,
a thread made in native code lacks the app's classes,
and both Mozilla and Google advise blocking calls dispatched by the managed side over callbacks into it
([JNI tips][jni-tips]; [Application Services FAQ][appsvc-faq]).
The binding tools churn: jni 0.22 had two yanked releases within a month,
and UniFFI's Kotlin bindings ride on JNA while their JNI replacement is marked experimental
([jni changelog][jni-cl]; [UniFFI changelog][uf-cl]).
And packaging is mostly settled by Google's tools once the Rust library reaches Gradle unstripped and 16 KiB aligned:
the Android Gradle Plugin strips it, puts its symbols in the bundle when a symbol level is set,
and Play delivers one ABI per device ([native symbols][agp-symbols]; [app bundles][app-bundle]).

## Scope

- Question: how should the Kotlin app on Android call the Rust core, and how is the Rust code packaged for Gradle?
- Covered: the binding tools (hand-written JNI with the jni crate, UniFFI's Kotlin output,
  and a GameActivity shell through android-activity), the platform's JNI rules, the surface, threads, audio, life cycle,
  errors and panics, crash reports, the Rust and Gradle build tools, 16 KiB alignment, symbols, ABI delivery,
  CI caching, and the projects that ship Rust in Android apps.
  Left to other items: Swift ([`R4-02`][r402]), graphics and audio libraries
  ([`R4-05`][n405], [`R4-06`][n406]),
  device tests and the CI matrix ([`R4-11`][r411]), release engineering ([`R4-12`][r412]), unsafe-code policy
  ([`R4-13`][n413]); and every measurement to [phase 5][ph5] (`R5-01`, `R5-02`, `R5-08`, `R5-10`).
  Kotlin/Native was not pursued: its page on kotlinlang.org served no text,
  and its source repository was blocked as unregistered (research log).
- Builds on the approved notes by link and does not repeat them: [`R1-92`][r92-mobile], [`R2-07`][r207-hosts],
  [`R2-10`][r210-cross], [`R3-04`][r304-glue], [`R3-05`][r305-surf], [`R3-06`][r306-fdroid], [`R3-09`][r309-rec],
  [`R3-10`][r310-rec], [`R4-01`][r401-rules], [`R4-02`][r402], [`R4-04`][r404-unwind], [`R4-09`][r409-build],
  [`R4-11`][r411], [`R4-12`][r412], and the studies of [Dolphin][r53] and [the Rust emulators][r67-rba].
  A claim cited to a note rests on that note and carries its markers.
- Platform versions: Android 16 (API 36) behaviour changes, AGP 9.5 with its default NDK 28.2, NDK r30
  as the LTS ([`R3-04`][r304-ndk]), Gradle 9.6 to 9.9, Rust 1.100.1, jni 0.22.4, UniFFI 0.33.0, cargo-ndk 4.1.2,
  and rust-android-gradle 0.11.0.
  Outside sources were read on 2026-12-07 and 2026-12-08 (UTC); each Google page's "Last updated" date is in Sources.
- Outside sources, by tier under [ADR 0006][adr6] and the [register][reg]:
  - Open tier, code read one file at a time at a pinned commit and described at the level of parts:
    Dolphin's Android activity, fragment, manifest, and JNI entry file and its state-saving file,
    and rustboyadvance-ng's Gradle files and JNI manifest.
  - Not consoles ("other"): Google's Android developer pages, Play Console Help, AOSP documentation, Google's blogs,
    the Rust documentation, docs.rs and crates.io records, and pinned files of jni-rs, UniFFI, flutter_rust_bridge,
    cargo-ndk, rust-android-gradle, wgpu, cpal, and rust-lang/rust; and, pinned, the READMEs of rust-cache, sccache,
    libsignal, and the Matrix Rust SDK, and Application Services' README and root build file, with its book,
    all registered as "other" by [`R4-02`][r402] and [`R4-11`][r411].
  - Read as prose only, with register lines proposed in this change: kotlinlang.org, docs.gradle.org,
    the Crashlytics documentation, the JNA licence, and the READMEs of wgpu-in-app, gradle/actions,
    the Matrix Kotlin components, Element X Android, and LibretroDroid.
    These are cited on their default branch, because the guard blocks the commit look-ups of unregistered repositories
    (research log).
  - No walled or closed source was needed, so no reader session was used.
- Not examined: every path the register closes in the open repositories read,
  among them Dolphin's `source/core/core/ios`, `source/core/core/hle`, `source/core/core/boot`, `source/core/discio`,
  and `data/sys`, and rustboyadvance-ng's `core/src/bios`, `core/benches/roms`, `core/overrides`,
  and `core/src/overrides`, in the register's lower case; a folder stands for its files.
  Skipped under the hazard rule inside an open file:
  Dolphin's `Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/fragments/EmulationFragment.kt` at `44a1e006`,
  lines 230 to 232, which launch the console's own system menu from the user's files; no system software is there,
  and the lines were read past and not described.
- How claims were checked: four evidence gatherers read the sources; this writer worked from their reports alone,
  with no further fetch; three independent verifiers who saw only this note checked it against its sources,
  and a fix pass fetched each disputed source again as raw text and applied their findings.
  The markers are those of the [research guide][conv].
  Nothing was built or run; every figure is a published one.

## Findings

### What the approved notes already settle

[`R2-10`][r210-cross] records JNI's per-thread environment, Android's ranked JNI advice, direct byte buffers,
the unwind rules, and the JNI surfaces of PPSSPP and Dolphin;
[its binding table][r210-bind] gives the crates' versions and licences and UniFFI's copy of returned values.
[`R3-04`][r304-glue] records the class-loader trap, GameActivity, android-activity, cargo-ndk, and Mozilla's plugin,
recommends a Kotlin interface over a native view
([Activity B][r304-rec]),
and hands this note a surface, a frame-driven core thread, input forwarding, descriptor hand-off,
and a queue for calls into Kotlin.
[`R3-05`][r305-surf] records that wgpu takes any native window and that the surface lives between resume and suspend.
[`R3-09`][r309-rec] and [`R3-10`][r310-rec] recommend a thin Kotlin shell with Compose screens over one Rust library.
[`R4-04`][r404-unwind] records that a panic at a boundary that does not unwind aborts,
since Rust 1.81. [`R4-02`][r402-rec] recommends a hand-written C ABI for the life cycle and per-frame path on iOS,
and UniFFI for the colder library, settings, and events surface,
which it expects Kotlin to share and leaves this note its own hot path.
[`R4-12`][r412-mob] favours builds driven from Gradle, with one NDK pinned for Rust and C++,
and [`R4-11`][r411-rec] runs an Android Emulator glue test on every change.
The findings below add what those notes leave open.

### What Android asks of JNI code

Google's [JNI tips][jni-tips] apply to Kotlin and Java alike, and rank four rules: marshal little,
keep asynchronous traffic on the managed side with one thread making a blocking native call,
keep the threads that touch JNI few, and keep the interface code in few places,
where it says to "Consider using a JNI auto-generation library as appropriate."
Most apps are advised to register native methods in the library-load callback,
so mistakes show at load and only that callback is exported; discovery by name fails only at the first call.
With code shrinking on, keep rules are needed for classes used only from JNI.

Java strings are UTF-16, and JNI's 8-bit form is Modified UTF-8, so arbitrary UTF-8 needs converting.
Getting array elements may pin or copy and must always be released; region copies cannot leak.
For bitmaps and samples Google contrasts a managed array with a direct buffer, which native code can always address,
and says: "If there's no clear winner, use a direct byte buffer."
Managed exceptions do not unwind native frames: a pending exception takes effect on return,
and most JNI calls are forbidden until it is cleared, so native code checks after every call into Java.
Android does not suspend threads in native code; a collection's suspend takes effect at their next JNI call.

Two fast-call annotations cut transition cost but block garbage collection while they run,
so they suit only short calls; they are tested public API from Android 14, and Android 7 and older ignore them,
where the lighter one's calling convention would misread arguments.
CheckJNI, on for debuggable builds, catches wrong-thread environments, calls with a pending exception,
and invalid Modified UTF-8 (all from [JNI tips][jni-tips], last updated 2026-10-23).

### Hand-written JNI with the jni crate

[jni][jni-docs] 0.22.4 (MIT or Apache-2.0, minimum Rust 1.85) is the current release.
The crate dates from 2016 ([crates.io][cr-jni-crate]).
0.22.0 and 0.22.1 were yanked within a month of each other,
and 0.22.2 brought "non-trivial changes to how exceptions are handled",
with safety and soundness fixes in its re-exported macros crate; the line before, 0.21, dates from 2023
([changelog][jni-cl] lines 21 to 160; [crates.io][cr-jni]).
A three-year gap followed by a twice-yanked breaking line is a churn risk (inference).

The crate turns Android's rules into types.
The per-thread environment is only lent inside a closure; attachment is permanent, detached at thread exit,
or scoped to a closure, and its [VM page][jni-vm] calls attaching "an expensive operation"
and advises the permanent form for native threads.
Local references carry a lifetime tied to their JNI frame, so the compiler stops use after the frame ends;
global references work on any thread; local ones are not freed on drop, so long loops must delete them
([environment page][jni-env], "References and Lifetimes").
Class look-up now tries the thread's context class loader first
([changelog][jni-cl] lines 176 and 311);
whether that finds app classes on a thread made in Rust was not checked (inference).

Creating a direct buffer over Rust memory is unsafe, because the JVM may keep the buffer after the call,
and a Java exception comes back as an error with the exception left pending ([environment page][jni-env]).
The wrapper for native-method bodies runs its body under a panic catch, "To avoid the risk of unwinding into the JVM
(which will abort the process)",
and a chosen policy then logs the error or throws a runtime exception
([unowned environment page][jni-unowned]; [changelog][jni-cl] lines 180 to 190).
0.22 adds macros that bind a Java class with checked signatures and register methods one by one
([crate docs][jni-docs], "Macros").
No mention of Android's fast-call annotations was found in the crate root, the environment page, or the changelog
(research log).
rustboyadvance-ng's JNI crate still requires the 0.21 line, 0.21.1 or later ([Cargo.toml][rbng-jni] line 15; observed).

### UniFFI's Kotlin output

[UniFFI][uf-gradle] 0.33.0's standard Kotlin bindings call native code through JNA 5.12 or later,
with kotlinx coroutines 1.6 or later for async calls.
For a thread made in Rust that calls Kotlin, the manual urges attaching it once, "Otherwise,
[JNA] has to attach and detach a Java thread into the native thread in every function call".
0.33.0 removed most per-call overhead for calls that pass only primitives or objects,
and added a JNI-based Kotlin generator whose changelog reports large benchmark gains and expects it to be more stable,
but calls the code new and to be used at one's own risk ([changelog][uf-cl] lines 28 to 43).
That generator uses the low-level jni-sys crate,
because an earlier version on the jni crate measured roughly two to four times slower
(UniFFI's own figure; [DESIGN.md][ufj-design] lines 224 to 232).

Strings, records, and sequences cross as serialised buffers ([`R2-10`][r210-bind]).
Since 0.32.0 a borrowed byte slice from Kotlin must be a direct buffer and crosses without a copy,
and 0.33.0 lets a synchronous call take a mutable slice that Rust fills in place,
which suits a frame or a batch of samples; the caller keeps the buffer alive and unshared for the call,
and such slices cannot be returned ([bytes][uf-bytes] lines 3 to 117;
versions from the [changelog][uf-cl] lines 91 and 123).

Every object crosses as a reference-counted handle and must be safe to call from any thread
([object references][uf-objref]);
Kotlin implementations of Rust traits must be too
(observed: the manual's example traits are bound to be shareable across threads),
and a cycle between the two sides leaks ([foreign traits][uf-traits]).
A Rust error becomes a thrown Kotlin exception,
and a panic becomes an internal-error exception unless the panic strategy is abort
([errors][uf-errors]; [Rust calls][uf-rustcalls] lines 59 to 82).
The standard Kotlin wrappers need an explicit close "in lieu of reliable finalizers" ([lifetimes][uf-life]);
the generated code also uses Java's cleaner unless a Java 8 compatibility option turns it off
([changelog][uf-cl] lines 19 and 407; observed).
UniFFI's own [ADR 0008][uf-adr8] chose freeing by collection, which only the JNI generator has adopted
([its README][ufj-readme] lines 65 to 69).
Android's process-wide cleaner, from API 33, warns that a slow cleaning action may hang
or kill the process ([SystemCleaner][cleaner]).

flutter_rust_bridge binds Rust to Dart, not Kotlin, so on Android the Kotlin layer is Flutter's
([README][frb] lines 89 to 98); it is a whole-interface choice that [`R3-09`][r309-rec] already weighed (inference).

### The surface

A SurfaceView's surface exists only between its created and destroyed callbacks,
and a rendering thread must stop touching it before the destroyed callback returns;
"only one thread can ever draw into a Surface" ([SurfaceHolder.Callback][sh-cb]).
So the Kotlin callback blocks until Rust has dropped its surface,
which ties the UI thread to one frame's time (inference).
The NDK turns a Java surface into a native window in a JNI call that takes a reference, which must be released
([native window JNI][nw-jni]; [native window][anw]).

The [ndk crate][ndk-nw] 0.9.0 wraps that window as a type that assumes or acquires ownership of the pointer
and has a destructor, so it releases its reference on drop (observed), may be sent and shared between threads,
and provides a window handle. [raw-window-handle][rwh-err] 0.6.2 warns that "on Android,
the native window pointer can arbitrarily be replaced or removed by the system",
and its plain handle is a copyable raw pointer that owns no reference
([Android handle][rwh-and]; observed).
wgpu 31.0.1's unsafe target needs the handles valid until the surface is dropped ([target][wgpu-unsafe]),
while its safe target takes any provider that can be sent and shared across threads
([safe target][wgpu-safe]);
the ndk crate's owned window fits it, so the surface holds its own reference (inference; not built).
Reconfiguring a surface waits for the GPU and panics if a frame from it is still held ([Surface][wgpu-surf]),
so a size change is applied between frames (inference). wgpu's [mobile page][wgpu-mobile] names wgpu-in-app
as the example of embedding in an existing Android app; only its README was read ([wgpu-in-app][wia]).

Dolphin hands the surface to native code from the changed callback, which always follows creation,
reports its destruction, and defers a start that arrives before a surface exists
([EmulationFragment.kt][dol-frag] lines 149 to 166 and 191 to 216; observed).

### Threads, coroutines, and performance hints

Dolphin's emulation thread is a Kotlin thread that makes one blocking native call for the whole session
([EmulationFragment.kt][dol-frag] lines 218 to 261; observed),
so it is attached from birth and keeps the app's class loader (inference from [JNI tips][jni-tips]).
A thread made in Rust must attach, detach before it exits, and look classes up through a loader that lacks the app's
([`R3-04`][r304-glue]; [JNI tips][jni-tips]).

A coroutine dispatcher limited to one task at a time orders work,
but "there is no guarantee that the underlying system thread will always be the same"
([limitedParallelism][kx-limited]); a dedicated single-thread context is costly and must be closed when no longer needed
or kept and reused for the app's lifetime ([dispatchers][kx-dispatch]).
A core that cannot move between threads ([`R4-01`][r401-rules]) or that holds a thread's attachment, surface,
or hint session therefore needs a real thread, not a limited view (inference).
Cancellation is cooperative ([coroutine practices][co-bp]), so a run call that never returns cannot be cancelled;
returning each frame avoids that (inference).

A hint session takes the operating system's thread IDs and fails if one is not the app's;
its NDK calls are not thread-safe ([PerformanceHintManager][phm]; [NDK hints][ndk-hint]).
Rust's thread ID is not the system's ([ThreadId][std-tid]);
the system ID comes from the C library through the [libc crate][libc-gettid] or, on a Kotlin thread,
from Android's [Process][process] class.

### Audio off the JVM

AAudio runs its data callback on its own higher-priority thread
([AAudio guide][aaudio]),
which must not allocate, lock, sleep, or do "anything that could cause an unbounded delay";
Google suggests an atomic FIFO to feed it ([AAudio reference][aaudio-ref]).
A JNI call is such a delay, so the callback never touches the JVM (inference). cpal runs the app's closure inside
that callback, with its error path behind a lock
([aaudio.rs][cpal-aaudio] lines 300 to 395; observed),
and needs the VM and an Android context set once before any call when embedded
([cpal README][cpal-readme] lines 77 to 85).
That context store, ndk-context 0.1.1, may be set from Kotlin ([crate root][ndk-ctx-root]), exactly once
([its setter][ndk-ctx]);
since an activity is recreated on configuration changes, the application context is the safe one to give (inference).
The core thread then writes samples into a lock-free ring that cpal's callback reads,
and [`R2-07`][r207-hosts]'s Android buffer sizes bound the ring (inference).

### Life cycle: configuration changes, saved state, and process death

A configuration change recreates the activity by default,
and Google warns "It is impossible to entirely disable Activity recreation." ([configuration changes][runtime-changes]).
Apps targeting Android 16 cannot fix orientation or aspect ratio on displays whose smallest width is 600 dp or more,
unless they declare the game category ([Android 16 changes][a16]).
Pausing is brief and not for saving; the system kills processes, not activities;
instance state is serialised on the main thread and suits only small data ([activity life cycle][lifecycle]).
A ViewModel survives configuration changes but not process death,
and Google advises keeping an identifier in saved state and writing application data to disk
([saving states][save-states]).

Dolphin declares its emulation activity with no configuration-change handling, so it is recreated
([manifest][dol-man] lines 95 to 99),
yet keeps its native core running across rotation;
it writes a temporary state to app storage whenever its instance state is saved
for any reason other than a configuration change, boots from that file when the process has died,
and pauses in the pause callback ([EmulationActivity.kt][dol-act] lines 198 to 212 and 258 to 260;
[EmulationFragment.kt][dol-frag] lines 115 to 121, 191 to 203, and 269 to 272; observed).
It starts that save from a main-thread callback;
the native side captures the state on the emulation thread and queues compression and the file write on a worker thread
([MainAndroid.cpp][dol-jni] line 324; [State.cpp][dol-state] lines 494 and 502 to 504; observed),
so the interface waits for the capture, not the write (inference).
So a Rust core lives in a holder above the activity,
and its resume state is written to a file from the core thread (inference).

### Panics, errors, and crash reports

Rust's unwind catch takes only unwinding panics, not those under the abort strategy ([catch_unwind][std-catch]).
Under abort, the standard library on Android passes the panic message to the C library's abort-message facility
([android.rs][rust-abort] lines 9 to 17; observed).
AOSP's crash guide shows an abort's tombstone with an "Abort message" line
([native crashes][aosp-crash]),
and the NDK's default log aborter sets that same message before aborting
([NDK logging][ndk-log]), so the panic message reaches the tombstone (inference from both pages).
The default panic hook prints to standard error ([set_hook][std-hook]);
whether an app's standard error reaches logcat was not found in the logcat or NDK pages
(from memory: Android discards it).
A Rust thread outside any JNI call has no caller to report a panic to (inference).
Google's 2025 post records a Rust overflow whose crash report did not show that an overflow caused it,
which slowed triage ([Rust in Android, 2025][gsec-2025]).

Play shows symbolicated native crashes only with a native symbols file,
which AGP 4.1 or later puts in the bundle at a symbol-table or full level ([native symbols][agp-symbols]).
Play's thresholds are a user-perceived crash rate of 1.09% and an ANR rate of 0.47% overall, 8% per phone model,
above which "Play may reduce the visibility of your title"
([Android vitals][vitals]); a native abort is a crash and a JNI call that blocks the main thread feeds ANRs (inference).
From Android 12 an app can read its own native tombstone
([NDK debugging][ndk-debug]),
which serves an F-Droid build that may not use Firebase ([`R3-06`][r306-fdroid]; inference).
Crashlytics for NDK assumes libraries built by standard NDK tools and may need the unstripped path set otherwise
([Crashlytics NDK][crashlytics]).
Android Studio's dual Java and native debugger is listed as available only with C or C++ code
([Debug your app][studio-debug]),
and Mozilla's recipe for stepping into Rust forces a crash and calls itself "admittedly suboptimal"
([Application Services FAQ][appsvc-faq]).

### Building the Rust library: cargo-ndk and Mozilla's plugin

| Point | [cargo-ndk][cndk-readme] 4.1.2 | [rust-android-gradle][rag-readme] 0.11.0 |
|---|---|---|
| Last release | 2025-08-09 ([crates.io][cr-cndk]) | 2026-11-16 ([releases][rag-rel]) |
| Gradle link | none: writes per-ABI `jniLibs` folders | a cargo task before each variant's merge |
| Floor | any Gradle or AGP | AGP 9.0 and Gradle 9.1 ([changelog][rag-cl] 3); AGP 8 stays on 0.10.0 |
| NDK | newest installed, or `ANDROID_NDK_HOME` | AGP's resolved NDK ([plugin][rag-plugin] 226 to 234) |
| API level | 21 unless set ([cli][cndk-cli] 46 to 60) | the app's minimum SDK |
| Profile | cargo's flags | debug unless set |
| Stripping | none since 4.0.0 ([changelog][cndk-cl] 45) | not stated |
| 16 KiB flags | one, NDK r23 to r27 ([cargo.rs][cndk-cargo]) | two, r27 or older ([cargo task][rag-task] 251 to 255) |
| Other needs | none | Python on every build machine |

Sources: the READMEs and changelogs at their pins;
cells marked with a file rest on that file (observed). cargo-ndk adds only the maximum-page-size flag
for NDK r23 to r27, where Google's page asks for two
([cargo.rs][cndk-cargo] lines 240 to 250; [page sizes][page-sizes]; observed).
It copies only the cdylib of the package built
([cli][cndk-cli] lines 756 and 821 to 828; observed),
and its README and changelog name its shared libc++ flag differently.
Mozilla's cargo task declares inputs but no outputs
([CargoBuildTask.kt][rag-task]; observed),
so Gradle runs it every build, since "incremental build won't work unless a task has at least one task output"
([Gradle incremental build][gradle-incr]);
cargo's own check then decides what is rebuilt (inference). rustboyadvance-ng uses the plugin 0.9.6 on AGP 8.7.3
([build.gradle][rbng-root] lines 10 and 11)
with NDK 27.1 and no page-size flag ([app/build.gradle][rbng-app] lines 1 to 7 and 43 to 70; observed),
so nothing in its build asks for 16 KiB alignment (inference).
Its one release with assets lists an unsigned release APK of 4,134,311 bytes
([releases][rbng-rel]; not downloaded), the only published Android size of a Rust emulator found.

### Gradle, 16 KiB pages, symbols, and ABIs

AGP 9.5 is current, with NDK 28.2 by default
([AGP release notes][agp-rel]);
each AGP uses its own default NDK unless the build names one ([install the NDK][install-ndk]).
Prebuilt libraries go in the module's `src/main/jniLibs/<abi>` folder
([prebuilt libraries][gradle-ext]), the door both Rust tools use (inference).
Prefab packages in AARs name only CMake and ndk-build as consumers
([native dependencies][native-deps]),
so a Rust build cannot take a Jetpack native library from an AAR directly (inference).
AGP's packaging settings can keep libraries unstripped, pick the first of duplicates,
and leave libraries uncompressed and page-aligned when the minimum SDK is 23 or more ([packaging DSL][jnilibs-pkg]).

The [page sizes][page-sizes] page asks for two alignments: of each library's LOAD segments, 2**14 or more,
and of uncompressed libraries in the APK, which needs AGP 8.5.1 or later.
NDK r28 and AGP 8.5.1 make an app 16 KiB compatible by default;
a newer RELRO check fails a library whose writable data follows an unaligned RELRO end in one segment.
None of the Rust tools' files read mentions RELRO (observed); whether a Rust library passes needs a built one.

AGP strips release libraries and extracts symbols only from what arrives unstripped
([native symbols][agp-symbols]);
so Cargo's `strip` stays at its default "none", and the full level needs line tables in the profile
([Cargo profiles][cargo-profiles]; inference).
The symbols file limit is 1.6 GB on that page and 800 MB on Play's [Help page][play-symbols].
Play builds per-device APKs from a bundle and caps the install download at 4 GB
([app bundles][app-bundle]);
Gradle's ABI splits make one APK per ABI, each of which must be given its own version code, for stores without bundles
([multiple APKs][apk-splits]).

### Caching the build in CI

rust-cache keys on the Rust version, flags, and lock file,
and caches dependencies only ([README][rust-cache]). sccache cannot cache crates that call the linker, cdylib among them
([README][sccache] line 397),
so a thin cdylib over an ordinary library crate leaves only the last link uncached (inference).
GitHub evicts caches unused for 7 days and caps a repository at 10 GB by default ([dependency caching][gh-cache]).
The Gradle maker's setup action caches by default through a proprietary component under separate terms,
free for public repositories, and offers an MIT "Basic Caching" provider by one setting
([gradle/actions][gradle-actions]; [DISTRIBUTION.md][gradle-dist]).

### Who ships Rust in Android apps, and what it cost

Google's ultra-wideband stack, reached from Java, has "exactly two uses of unsafe",
to recover and to tear down a Rust object held in a Java object ([Android 13 post][gsec-2022]).
Its 2025 post reports Rust changes needing about 20% fewer revisions and rolling back about four times less than C++,
with about 4% of Android's Rust in unsafe blocks ([Rust in Android, 2025][gsec-2025]).
Its 24.8% faster Rust toolchain measures the platform build, not an app's ([toolchain post][adb-toolchain]).

Mozilla's Application Services bind most components with UniFFI
([README][appsvc] line 58) and call hand-written bindings "a last resort" ([Android FAQ][appsvc-faq]).
It chose JNA so that one Rust FFI serves every platform,
and reports JNA's 32-bit booleans and its ease of corrupting memory unnoticed as costs.
It lists several challenges in calling back into Kotlin and advises avoiding callbacks wherever there is an alternative:
a blocking call that Kotlin runs on a background thread is "vastly simpler and less painful than using callbacks"
(same page).
It builds one shared library for all components, which gives cross-component optimisation and one copy of std,
with a dependency graph it calls "a kind of strange inversion" ([megazording][appsvc-mega]).
Its root build file applies Mozilla's Gradle plugin for the Rust build
([build.gradle][appsvc-build] lines 33 and 85 to 86; observed).

libsignal publishes its Rust as Java, Swift, and TypeScript libraries; for its own use,
an Android package for four ABIs must be paired with a client package whose desktop libraries an app must exclude itself
([libsignal][libsignal] lines 149 to 169).
The Matrix SDK's bindings are UniFFI's
([bindings README][matrix-bind] lines 8 to 10),
and its Kotlin AARs are built with cargo-ndk in a separate repository that vendors a prebuilt library
([Kotlin components][matrix-kotlin]), consumed by Element X Android, on Play and F-Droid ([Element X][elementx]).
LibretroDroid packages a native emulator frontend as a Gradle dependency under GPL-3.0 ([LibretroDroid][libretrodroid]).
No published build time for an app-sized Rust library was found
(searched Mozilla's build pages and the Matrix and Signal READMEs).

### Legal risks

UniFFI's licence file holds MPL-2.0's Exhibit B only as a template
([LICENSE][uf-license] lines 369 to 373; observed),
so the licence of generated Kotlin stays the question [`R2-10`][r210-bind] records (inference).
JNA is Apache-2.0 or LGPL-2.1-or-later ([JNA][jna]); Apache-2.0 is "compatible with version 3 of the GNU GPL"
([FSF licence list][gnu-list]).
The setup-gradle default runs proprietary code under separate terms; the MIT provider avoids accepting them (inference).
No other licence question arose: cargo-ndk, the Gradle plugin, and the jni crate are Apache-2.0 or MIT, and rust-cache,
LGPL-3.0, runs only in CI and is not shipped (register; inference).

## Options and trade-offs

Two choices remain: the binding, and how the Rust library reaches Gradle.

### Binding A: hand-written JNI with the jni crate

- **What:** a small Rust crate of Rustalgia's own holds every export, registered in the load callback;
  Kotlin holds an opaque handle; the surface, a direct buffer for input, and the audio stream are handed over once.
- **Costs:** both sides written by hand, with unsafe code at the handle and buffers;
  a long-lived crate whose 0.22 line broke and had two releases yanked
  ([crates.io][cr-jni-crate]; [changelog][jni-cl]);
  UniFFI's generator measured roughly two to four times better after moving from the jni crate to jni-sys
  (UniFFI's own figure; [DESIGN.md][ufj-design]), and a hand layer was not measured.
- **Gains:** meets Google's ranked advice on marshalling, asynchronous traffic, and threads,
  and its separate advice on registration at load, cached classes, and direct buffers,
  though its fourth ranked rule suggests an auto-generation library
  ([JNI tips][jni-tips]);
  checked lifetimes and panic catching
  ([environment page][jni-env]; [unowned environment page][jni-unowned]); no run-time library.
- **Used by:** rustboyadvance-ng ([`R1-67`][r67-rba]); Dolphin and PPSSPP do the same in C++ ([`R2-10`][r210-cross]).

### Binding B: UniFFI-generated Kotlin

- **What:** one interface definition generates Kotlin here and Swift for [`R4-02`][r402], over JNA,
  or over JNI with the new generator.
- **Costs:** JNA at run time and per-call attaches on Rust threads;
  objects that must be thread-safe against a core owned by one thread; explicit close;
  a JNI generator marked experimental ([UniFFI][uf-gradle]; [changelog][uf-cl]).
- **Gains:** less glue, shared with Swift; errors become exceptions and panics are caught;
  frames and samples can cross in place through a mutable direct buffer ([bytes][uf-bytes]).
- **Used by:** Mozilla's Firefox components and the Matrix SDK
  ([Application Services][appsvc]; [Matrix bindings][matrix-bind]).

### Binding C: a GameActivity shell through android-activity

- **What:** a thin Kotlin subclass of GameActivity;
  android-activity runs Rust on its own thread and delivers life-cycle and input events ([`R3-04`][r304-acta]).
- **Costs:** android-activity may raise its GameActivity version in a patch release;
  library and settings screens still need Kotlin
  or a Rust toolkit; rotation recreates the activity ([`R3-05`][r305-surf]).
- **Gains:** Google's recommended path for games, buffered input, little JNI code ([`R3-04`][r304-glue]).
- **Used by:** no studied emulator ([`R3-04`][r304-acta]).

### Binding D: Binding A for the hot path, UniFFI for the cold surface

- **What:** Binding A for create, load, run, input, the surface, audio, snapshots, and drop; UniFFI for the library,
  settings, actions, and events surface that [`R4-02`][r402-rec] defines once for both phones; both in the one cdylib,
  with Kotlin pulling events instead of Rust calling back (inference).
- **Costs:** two binding styles to keep; JNA and its attaches on the cold calls; UniFFI's any-thread rule,
  explicit close, and breaking minor releases on that surface ([`R4-02`][r402-opt]; [changelog][uf-cl]).
- **Gains:** one definition of the cold surface for Swift and Kotlin;
  the per-frame path keeps Binding A's control of threads and buffers,
  and JNA's per-call cost falls only on calls that do not run each frame (inference).
- **Used by:** Rustalgia's iOS plan in [`R4-02`][r402-rec], with a C ABI in place of JNI;
  no Android project read for this note combines the two.

### Packaging A: cargo-ndk run from a Gradle task

- **What:** a Gradle task of Rustalgia's own, with declared inputs and outputs, runs cargo-ndk into `jniLibs`.
- **Costs:** the wiring is written by hand; the NDK and API level must be pinned to AGP's;
  the tool's last release is from August 2025 ([crates.io][cr-cndk]).
- **Gains:** no Gradle or AGP floor, no Python, one cargo command shared with CI and desktop.
- **Used by:** the Matrix Kotlin components' build ([Kotlin components][matrix-kotlin]).

### Packaging B: Mozilla's rust-android-gradle plugin

- **What:** the plugin's cargo task runs before every variant's merge, on AGP's own NDK.
- **Costs:** AGP 9 and Gradle 9.1 floors for its current release, Python, and a debug default ([README][rag-readme]);
  a task that is never up to date and reruns on every build
  ([cargo task][rag-task]; [Gradle incremental build][gradle-incr]).
- **Gains:** one NDK for Rust and the app with no wiring; maintained, last released 2026-11-16.
- **Used by:** Mozilla's Application Services ([build.gradle][appsvc-build])
  and rustboyadvance-ng ([build.gradle][rbng-root]).

### Packaging C: a prebuilt AAR from a separate pipeline

- **What:** the Rust library is built and published as an AAR, and the app takes it from Maven.
- **Costs:** a second pipeline and repository, version pinning between them, desktop binaries to keep out.
- **Gains:** the Kotlin app builds without a Rust toolchain.
- **Used by:** the Matrix SDK for Element X, and libsignal ([Kotlin components][matrix-kotlin]; [libsignal][libsignal]).

### Recommendation

The evidence favours **Binding D** and **Packaging A**; the owner decides, and the ADR on hosts records it.

- **Binding:** hand-written JNI through jni 0.22 for the life cycle and per-frame path,
  pinned and wrapped in one crate so a breaking release touches one place,
  with registration in the load callback and classes cached there;
  UniFFI 0.33 over JNA for the cold surface [`R4-02`][r402-rec] defines, with events pulled by Kotlin.
  The hand surface stays small because the per-frame data never crosses as calls (inference from the findings).
  If the owner drops UniFFI on the Swift side, Binding A carries the cold surface too;
  [`R5-02`][ph5] measures both parts, and the JNI generator replaces JNA if it stops being experimental;
  Binding C stays the fallback for a game-only shell, as [`R3-04`][r304-rec] says.
- **Packaging:** cargo-ndk from a Gradle task with declared outputs; one pinned NDK of r28 or later shared with AGP;
  the API level equal to the app's minimum SDK; release profile, unstripped; arm64-v8a and x86_64;
  app bundles for Play and per-ABI APKs for F-Droid and direct download; a thin cdylib over the core's library crate.
- **Threads:** Kotlin creates one dedicated thread per running machine,
  which calls a Rust run function that returns each frame, drains a command queue,
  and reports its system thread ID for the hint session.
- **Surface:** Kotlin owns the SurfaceView and passes the surface from its changed callback;
  Rust turns it into an owned native window that the core thread's wgpu surface holds;
  the destroyed callback waits until Rust has dropped it.
- **Audio:** Rust owns the stream through cpal; the core thread fills a lock-free ring that AAudio's thread reads;
  cpal's context is the application context, set once at load.
- **Errors and panics:** every export maps a Rust error to a Kotlin exception through the crate's wrapper,
  which also catches panics; every UniFFI function throws; a panicked core is dropped,
  and a panic hook writes to Android's log first.

```mermaid
flowchart LR
  ui["Kotlin UI thread: Compose screens, SurfaceView"]
  cold["UniFFI cold surface: library, settings, events"]
  vm["ViewModel holder: core handle, command queue"]
  core["Core thread made by Kotlin: run each frame, wgpu present"]
  ring["Lock-free sample ring"]
  audio["AAudio thread: cpal callback"]
  ui -- "queries and settings" --> cold
  ui -- "commands and the surface" --> vm
  vm -- "blocking run call over JNI" --> core
  core -- "events drained once a frame" --> vm
  core --> ring
  ring --> audio
```

Why: Google ranks little marshalling first and few threads third, which a narrow hand layer meets directly;
Mozilla and Google both favour blocking calls from the managed side over callbacks;
a Kotlin-made thread keeps the app's class loader and gives the hint session its ID;
UniFFI's thread-safety rule clashes with a core owned by one thread ([`R2-10`][r210-bind]) but suits a cold surface,
as [`R4-02`][r402-rec] reasons, and sharing that surface's definition saves writing it twice;
and cargo-ndk ties Rust to no Gradle version,
while the plugin's current release needs AGP 9 and Python and its task reruns on every build.

## Implications for Rustalgia

- **The ADR on hosts** records the binding split it shares with [`R4-02`][r402-rec], the packaging, thread, surface,
  audio, and panic choices of the [Recommendation](#recommendation), and whether panics unwind to the export or abort,
  with a panic hook either way.
- **[`R4-11`][r411-rec]'s Android jobs** add a check of every release artefact for LOAD alignment of 2**14,
  the RELRO rule, the bundle's 16 KiB setting, and the native symbols file
  ([Gradle, 16 KiB pages, symbols, and ABIs](#gradle-16-kib-pages-symbols-and-abis)).
- **[`R4-12`][r412-mob]'s Gradle-driven mobile builds** take cargo-ndk from a Gradle task,
  pin the NDK once for Rust and AGP, keep a thin cdylib crate for caching,
  use setup-gradle's MIT provider if that action is used, and build bundles for Play and per-ABI APKs elsewhere
  ([Caching the build in CI](#caching-the-build-in-ci)).
- **The Compose spike ([`R5-01`][ph5])** builds Binding D and Packaging A,
  and checks the surface hand-off on rotation and process death, the panic message in logcat and the tombstone,
  symbolicated crashes in Play, dual debugging into Rust,
  and whether the jni crate finds app classes from a thread made in Rust.
- **The binding spike ([`R5-02`][ph5])** measures the jni crate, UniFFI over JNA, and UniFFI's JNI generator,
  per call and per frame, with the mutable direct buffer for frames ([UniFFI's Kotlin output](#uniffis-kotlin-output)).
- **The size spike ([`R5-08`][ph5])** measures the stripped library per ABI, and JNA's added size,
  against rustboyadvance-ng's 4.1 MB APK, the only published figure
  ([Building the Rust library](#building-the-rust-library-cargo-ndk-and-mozillas-plugin)).

## Open questions

- Does a Rust library linked by NDK r28 pass the RELRO check, and does it carry a build ID that Play matches?
  Inspecting a built library in [`R5-01`][ph5] answers both.
- Does an app's standard error reach logcat?
  A run in [`R5-01`][ph5] answers it.
- What does each binding cost per call and per frame on a phone?
  Only [`R5-02`][ph5] can measure it.
- How long does a clean and an incremental build of the Android library take?
  [`R5-10`][ph5] times it.

## Sources

Outside sources were read on 2026-12-07 and 2026-12-08 (UTC); a commit in an address fixes a file's version,
a Google page's "Last updated" date is given in brackets, and a page without one shows no version.
The approved notes were read on the branch of this change.

- Notes of this repository: [`R1-92`][r92-mobile], [`R2-07`][r207-hosts], [`R2-10`][r210-cross], [`R3-04`][r304-glue],
  [`R3-05`][r305-surf], [`R3-06`][r306-fdroid], [`R3-09`][r309-rec], [`R3-10`][r310-rec], [`R4-01`][r401-rules],
  [`R4-02`][r402], [`R4-04`][r404-unwind], [`R4-09`][r409-build], [`R4-11`][r411], [`R4-12`][r412],
  and the studies of [Dolphin][r53] and [the Rust emulators][r67-rba].
- Android developer pages: [JNI tips][jni-tips] (2026-10-23), [SystemCleaner][cleaner] (2026-12-04),
  [SurfaceHolder.Callback][sh-cb] (2026-12-04), [native window JNI][nw-jni] (2026-08-27), [native window][anw]
  (2026-12-01), [AAudio guide][aaudio] (2026-11-26), [AAudio reference][aaudio-ref] (2026-12-01),
  [configuration changes][runtime-changes] (2026-12-03), [Android 16 changes][a16] (2026-12-04),
  [activity life cycle][lifecycle] (2026-11-13), [saving states][save-states] (2026-12-07), [coroutine practices][co-bp]
  (2026-11-25), [PerformanceHintManager][phm] and [Process][process] (2026-12-04), [NDK hints][ndk-hint] (2026-08-27),
  [Debug your app][studio-debug] (2026-12-04), [native symbols][agp-symbols] (2026-11-12), [Android vitals][vitals]
  (2026-10-19), [NDK debugging][ndk-debug] (2026-03-06), [AGP release notes][agp-rel] and [install the NDK][install-ndk]
  (2026-12-04), [prebuilt libraries][gradle-ext] (2026-03-06), [native dependencies][native-deps] (2026-11-12),
  [packaging DSL][jnilibs-pkg] (AGP 9.0 API), [page sizes][page-sizes] (2026-11-30), [app bundles][app-bundle]
  (2026-11-16), and [multiple APKs][apk-splits] (2026-11-12).
- Play Console Help: [symbolicate crash stack traces][play-symbols].
  AOSP: [native crashes][aosp-crash] (2026-12-01).
  NDK reference: [NDK logging][ndk-log] (2025-11-03).
  FSF: [licence list][gnu-list].
  Firebase: [Crashlytics NDK][crashlytics] (2026-12-03).
- Google's blogs: [Android 13 post][gsec-2022] (2022-12-01), [Rust in Android, 2025][gsec-2025] (2025-11-13),
  and [toolchain post][adb-toolchain] (December 2023).
- Rust: [catch_unwind][std-catch], [set_hook][std-hook], and [ThreadId][std-tid]
  (std 1.100.1); [Cargo profiles][cargo-profiles]; [android.rs][rust-abort] at `9141d6f`.
- docs.rs and crates.io: [jni 0.22.4][jni-docs], [its environment page][jni-env],
  [its unowned environment page][jni-unowned], and [its VM page][jni-vm], [ndk 0.9.0][ndk-nw],
  [raw-window-handle 0.6.2][rwh-and] and [its errors][rwh-err], [wgpu 31.0.1][wgpu-unsafe]
  ([safe target][wgpu-safe], [Surface][wgpu-surf]),
  [ndk-context 0.1.1][ndk-ctx-root] and [its setter][ndk-ctx], [libc 0.2.191][libc-gettid];
  the crates.io records of [jni][cr-jni-crate], [its versions][cr-jni], and [cargo-ndk][cr-cndk].
- Kotlin documentation: [dispatchers][kx-dispatch] and [limitedParallelism][kx-limited], no version shown.
- Pinned files: jni-rs [changelog][jni-cl] at `5ae9458`; UniFFI at `39baae7`
  ([Gradle][uf-gradle], [bytes][uf-bytes], [errors][uf-errors], [Rust calls][uf-rustcalls],
  [object references][uf-objref], [lifetimes][uf-life], [foreign traits][uf-traits], [changelog][uf-cl],
  [ADR 0008][uf-adr8], [JNI generator README][ufj-readme], [DESIGN.md][ufj-design], and [LICENSE][uf-license]);
  flutter_rust_bridge [README][frb] at `8631db9`; wgpu [mobile page][wgpu-mobile] at `b5241ea`;
  cpal [README][cpal-readme] and [aaudio.rs][cpal-aaudio] at `bcd2577`; cargo-ndk [README][cndk-readme],
  [changelog][cndk-cl], [cargo.rs][cndk-cargo], and [cli][cndk-cli] at `8cffdef`;
  rust-android-gradle [README][rag-readme], [changelog][rag-cl], [releases][rag-rel], [plugin][rag-plugin],
  and [cargo task][rag-task] at `9b38430`.
- Open-tier code, pinned: Dolphin [EmulationFragment.kt][dol-frag], [EmulationActivity.kt][dol-act],
  [manifest][dol-man], [MainAndroid.cpp][dol-jni], and [State.cpp][dol-state] at `44a1e006`;
  rustboyadvance-ng [app/build.gradle][rbng-app], [build.gradle][rbng-root], and [Cargo.toml][rbng-jni] at `1d7ff23`,
  and its [releases list][rbng-rel].
- Other pinned files: Application Services [README][appsvc] and [build.gradle][appsvc-build] at `5bba91d`;
  libsignal [README][libsignal] at `10415b1`; Matrix Rust SDK [bindings README][matrix-bind] at `7e06889`;
  rust-cache [README][rust-cache] at `eedcf2f`; sccache [README][sccache] at `29f0f59`.
- Application Services book: [Android FAQ][appsvc-faq] and [megazording][appsvc-mega], no version shown.
- Gradle and GitHub: [Gradle incremental build][gradle-incr] (manual 9.9.3) and [dependency caching][gh-cache].
- Prose on default branches, not pinned: [wgpu-in-app][wia], [JNA][jna],
  [gradle/actions][gradle-actions] and its [DISTRIBUTION.md][gradle-dist], [Matrix Kotlin components][matrix-kotlin],
  [Element X][elementx], and [LibretroDroid][libretrodroid].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[conv]: ../../README.md#claim-status
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r92-mobile]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r210-cross]: ../techniques/R2-10-core-and-frontend.md#crossing-languages-and-hosts
[r210-bind]: ../techniques/R2-10-core-and-frontend.md#binding-tools-and-their-licences
[r304-ndk]: ../hosts/R3-04-android-platform.md#native-code-the-ndk-abis-and-16-kib-pages
[r304-glue]: ../hosts/R3-04-android-platform.md#activities-jni-threads-and-the-rust-glue
[r304-acta]: ../hosts/R3-04-android-platform.md#activity-a-gameactivity-with-a-thin-kotlin-shell
[r304-rec]: ../hosts/R3-04-android-platform.md#recommendation
[r305-surf]: ../hosts/R3-05-android-graphics.md#the-surface-rotation-colour-and-caches
[r306-fdroid]: ../hosts/R3-06-android-distribution.md#f-droid-izzyondroid-and-obtainium
[r309-rec]: ../hosts/R3-09-cross-platform-layers.md#recommendation
[r310-rec]: ../hosts/R3-10-user-interface.md#recommendation
[r401-rules]: R4-01-rust-core-architecture.md#language-rules-that-decide-which-patterns-are-sound
[r402]: R4-02-rust-with-swift.md
[r402-rec]: R4-02-rust-with-swift.md#recommendation
[r402-opt]: R4-02-rust-with-swift.md#2-uniffi-generated-swift
[r411]: R4-11-devices-and-ci.md
[r411-rec]: R4-11-devices-and-ci.md#recommendation
[r412]: R4-12-workspace-and-releases.md
[r412-rec]: R4-12-workspace-and-releases.md#recommendation
[r412-mob]: R4-12-workspace-and-releases.md#mobile-2-builds-driven-from-gradle-and-xcode
[r404-unwind]: R4-04-rust-with-c-and-cpp.md#panics-exceptions-and-unwinding
[r409-build]: R4-09-performance.md#build-profiles-and-code-generation
[r53]: ../../emulators/nintendo/R1-53-dolphin.md
[r67-rba]: ../../emulators/multi-system/R1-67-rust-emulators.md#rustboyadvance-ng
[jni-tips]: https://developer.android.com/training/articles/perf-jni
[cleaner]: https://developer.android.com/reference/android/system/SystemCleaner
[sh-cb]: https://developer.android.com/reference/android/view/SurfaceHolder.Callback
[nw-jni]: https://developer.android.com/ndk/reference/native__window__jni_8h
[anw]: https://developer.android.com/ndk/reference/group/a-native-window
[aaudio]: https://developer.android.com/ndk/guides/audio/aaudio/aaudio
[aaudio-ref]: https://developer.android.com/ndk/reference/group/audio
[runtime-changes]: https://developer.android.com/guide/topics/resources/runtime-changes
[a16]: https://developer.android.com/about/versions/16/behavior-changes-16
[lifecycle]: https://developer.android.com/guide/components/activities/activity-lifecycle
[save-states]: https://developer.android.com/topic/libraries/architecture/saving-states
[co-bp]: https://developer.android.com/kotlin/coroutines/coroutines-best-practices
[phm]: https://developer.android.com/reference/android/os/PerformanceHintManager
[process]: https://developer.android.com/reference/android/os/Process
[ndk-hint]: https://developer.android.com/ndk/reference/group/a-performance-hint
[studio-debug]: https://developer.android.com/studio/debug
[agp-symbols]: https://developer.android.com/build/include-native-symbols
[vitals]: https://developer.android.com/topic/performance/vitals
[ndk-debug]: https://developer.android.com/ndk/guides/debug
[agp-rel]: https://developer.android.com/build/releases/gradle-plugin
[install-ndk]: https://developer.android.com/studio/projects/install-ndk
[gradle-ext]: https://developer.android.com/studio/projects/gradle-external-native-builds
[native-deps]: https://developer.android.com/build/native-dependencies
[jnilibs-pkg]: https://developer.android.com/reference/tools/gradle-api/9.0/com/android/build/api/dsl/JniLibsPackaging
[page-sizes]: https://developer.android.com/guide/practices/page-sizes
[app-bundle]: https://developer.android.com/guide/app-bundle
[apk-splits]: https://developer.android.com/build/configure-apk-splits
[play-symbols]: https://support.google.com/googleplay/android-developer/answer/9848633?hl=en
[aosp-crash]: https://source.android.com/docs/core/tests/debug/native-crash
[ndk-log]: https://developer.android.com/ndk/reference/group/logging
[gnu-list]: https://www.gnu.org/licenses/license-list.html#apache2
[crashlytics]: https://firebase.google.com/docs/crashlytics/android/get-started-ndk
[gsec-2022]: https://security.googleblog.com/2022/12/memory-safe-languages-in-android-13.html
[gsec-2025]: https://blog.google/security/rust-in-android-move-fast-fix-things/
[adb-toolchain]: https://android-developers.googleblog.com/2023/12/faster-rust-toolchains-for-android.html
[std-catch]: https://doc.rust-lang.org/stable/std/panic/fn.catch_unwind.html
[std-hook]: https://doc.rust-lang.org/std/panic/fn.set_hook.html
[std-tid]: https://doc.rust-lang.org/stable/std/thread/struct.ThreadId.html
[cargo-profiles]: https://doc.rust-lang.org/cargo/reference/profiles.html
[rust-abort]: https://github.com/rust-lang/rust/blob/9141d6fc9b7e1c74002f9329833d2cf985c49dfa/library/panic_abort/src/android.rs
[jni-docs]: https://docs.rs/jni/0.22.4/jni/
[jni-env]: https://docs.rs/jni/0.22.4/jni/struct.Env.html
[jni-unowned]: https://docs.rs/jni/0.22.4/jni/struct.EnvUnowned.html
[jni-vm]: https://docs.rs/jni/0.22.4/jni/vm/struct.JavaVM.html
[ndk-nw]: https://docs.rs/ndk/0.9.0/ndk/native_window/struct.NativeWindow.html
[rwh-and]: https://docs.rs/raw-window-handle/0.6.2/raw_window_handle/struct.AndroidNdkWindowHandle.html
[rwh-err]: https://docs.rs/raw-window-handle/0.6.2/raw_window_handle/enum.HandleError.html
[wgpu-unsafe]: https://docs.rs/wgpu/31.0.1/wgpu/enum.SurfaceTargetUnsafe.html
[wgpu-safe]: https://docs.rs/wgpu/31.0.1/wgpu/enum.SurfaceTarget.html
[wgpu-surf]: https://docs.rs/wgpu/31.0.1/wgpu/struct.Surface.html
[ndk-ctx-root]: https://docs.rs/ndk-context/0.1.1/ndk_context/
[ndk-ctx]: https://docs.rs/ndk-context/0.1.1/ndk_context/fn.initialize_android_context.html
[libc-gettid]: https://docs.rs/libc/0.2.191/aarch64-linux-android/libc/fn.gettid.html
[cr-jni-crate]: https://crates.io/api/v1/crates/jni
[cr-jni]: https://crates.io/api/v1/crates/jni/versions
[cr-cndk]: https://crates.io/api/v1/crates/cargo-ndk
[kx-dispatch]: https://kotlinlang.org/docs/coroutine-context-and-dispatchers.html
[kx-limited]: https://kotlinlang.org/api/kotlinx.coroutines/kotlinx-coroutines-core/kotlinx.coroutines/-coroutine-dispatcher/limited-parallelism.html
[jni-cl]: https://github.com/jni-rs/jni-rs/blob/5ae9458a4ec44c5318f37ddc7569c1d4ae8a69e7/CHANGELOG.md
[uf-gradle]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/kotlin/gradle.md
[uf-bytes]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/types/bytes.md
[uf-errors]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/types/errors.md
[uf-rustcalls]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/internals/rust_calls.md
[uf-objref]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/internals/object_references.md
[uf-life]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/kotlin/lifetimes.md
[uf-traits]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/manual/src/foreign_traits.md
[uf-cl]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/CHANGELOG.md
[uf-adr8]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/docs/adr/0008-freeing-objects-and-resources.md
[ufj-readme]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/uniffi-bindgen-kotlin-jni/README.md
[ufj-design]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/uniffi-bindgen-kotlin-jni/DESIGN.md
[uf-license]: https://github.com/mozilla/uniffi-rs/blob/39baae76c21fc47603f890d702072254592f7dd8/LICENSE
[frb]: https://github.com/fzyzcjy/flutter_rust_bridge/blob/8631db91a90c699439c9ce2a1fb4164ae8661da9/README.md
[wgpu-mobile]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/wgpu/src/documentation/platforms/mobile_app_integration.rs
[cpal-readme]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[cpal-aaudio]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/src/host/aaudio.rs
[cndk-readme]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/README.md
[cndk-cl]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/CHANGELOG.md
[cndk-cargo]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/src/cargo.rs
[cndk-cli]: https://github.com/bbqsrc/cargo-ndk/blob/8cffdefbc9fc29b15ef50390b73258032b26734b/src/cli/mod.rs
[rag-readme]: https://github.com/mozilla/rust-android-gradle/blob/9b38430b52e454142cddf62f6f4167807f968c79/README.md
[rag-cl]: https://github.com/mozilla/rust-android-gradle/blob/9b38430b52e454142cddf62f6f4167807f968c79/CHANGELOG.md
[rag-rel]: https://github.com/mozilla/rust-android-gradle/releases
[rag-plugin]: https://github.com/mozilla/rust-android-gradle/blob/9b38430b52e454142cddf62f6f4167807f968c79/plugin/src/main/kotlin/com/nishtahir/RustAndroidPlugin.kt
[rag-task]: https://github.com/mozilla/rust-android-gradle/blob/9b38430b52e454142cddf62f6f4167807f968c79/plugin/src/main/kotlin/com/nishtahir/CargoBuildTask.kt
[dol-frag]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/fragments/EmulationFragment.kt
[dol-act]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/activities/EmulationActivity.kt
[dol-man]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/app/src/main/AndroidManifest.xml
[dol-jni]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Android/jni/MainAndroid.cpp
[dol-state]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/State.cpp
[rbng-app]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/platform/android/app/build.gradle
[rbng-root]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/platform/android/build.gradle
[rbng-jni]: https://github.com/michelhe/rustboyadvance-ng/blob/1d7ff23a6adb42d803ebd393c3d27d94e4fea15e/platform/rustboyadvance-jni/Cargo.toml
[rbng-rel]: https://github.com/michelhe/rustboyadvance-ng/releases
[gradle-incr]: https://docs.gradle.org/current/userguide/incremental_build.html
[gh-cache]: https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching
[rust-cache]: https://github.com/Swatinem/rust-cache/blob/eedcf2fb1c22f010a0eb66b92f378c110977f266/README.md
[sccache]: https://github.com/mozilla/sccache/blob/29f0f592d14141de0a11afea48c61ede4fd2f33f/README.md
[gradle-actions]: https://github.com/gradle/actions/blob/main/README.md
[gradle-dist]: https://github.com/gradle/actions/blob/main/DISTRIBUTION.md
[wia]: https://github.com/jinleili/wgpu-in-app
[jna]: https://github.com/java-native-access/jna
[appsvc]: https://github.com/mozilla/application-services/blob/5bba91d071d3c567821b635883f49ab8e65f399c/README.md
[appsvc-build]: https://github.com/mozilla/application-services/blob/5bba91d071d3c567821b635883f49ab8e65f399c/build.gradle
[appsvc-faq]: https://mozilla.github.io/application-services/book/android-faqs.html
[appsvc-mega]: https://mozilla.github.io/application-services/book/design/megazords.html
[libsignal]: https://github.com/signalapp/libsignal/blob/10415b1cce9e96880e6c0161d0380ec133790efc/README.md
[matrix-bind]: https://github.com/matrix-org/matrix-rust-sdk/blob/7e068899084279dd9eb2b5e7774b0d3a35ab0e1a/bindings/README.md
[matrix-kotlin]: https://github.com/matrix-org/matrix-rust-components-kotlin
[elementx]: https://github.com/element-hq/element-x-android
[libretrodroid]: https://github.com/Swordfish90/LibretroDroid
[n405]: R4-05-graphics-libraries.md
[n406]: R4-06-audio-windowing-input.md
[n413]: R4-13-supply-chain-msrv-unsafe.md
