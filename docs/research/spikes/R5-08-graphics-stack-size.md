---
title: Measure the binary size of two graphics stacks on Android
roadmap_item: R5-08
status: approved
date: 2026-12-11
---

# Measure the binary size of two graphics stacks on Android

## Summary

We built the same emulator core into an Android library three ways: with no graphics,
with wgpu 31.0.1 on its Vulkan and GLES back ends and naga linked,
and with ash 0.38.0 for Vulkan and glow 0.18.0 for GLES, the versions wgpu-hal itself uses, as [`R4-05`][r405] asks.
Each draws the emulator's frame into an Android window.
We measured each library stripped and deflated, for three ABIs and six build profiles,
and ran all four renderers on an Android emulator to check they work.

On arm64 in a release build, wgpu added 4.8 MB to the stripped library and 2.0 MB once deflated, as in an APK;
ash and glow added 0.16 MB and 0.05 MB, about 30 times less (tested locally).
The smallest profile (size optimisation, full LTO, one codegen unit, panic set to abort) cut wgpu's addition to 2.4 MB,
or 1.2 MB deflated, and ash and glow's to 0.12 MB. wgpu's two back ends share about 3.1 MB;
Vulkan alone adds 1.0 MB more and GLES alone 0.7 MB.
A cold build of the wgpu library took 32 to 78 seconds, against 2 to 13 seconds for ash and glow.
All four renderers attached to the window and presented 300 frames on an Android 16 emulator.

What matters most to Rustalgia: wgpu costs about 1.2 to 2.0 MB per ABI in a download,
small beside a game library but large beside the 0.2 MB core,
and a size-optimised profile for the graphics crates alone recovers most of the saving.
The result holds for one minimal renderer; a full renderer adds its own code to both stacks.

## Question

- Question: how many bytes does each graphics stack add to an Android library, per ABI and per build profile,
  and what does each choice of profile save?
- Decided before the run: sizes are of the stripped library, as the Android Gradle Plugin ships it,
  and deflated at level 9 as an estimate of its size in an APK; a profile difference under 2% counts as none.
- From [`R4-05`][r405]: wgpu with Vulkan and GLES and naga linked, against ash with glow, at wgpu-hal's versions.
  From [`R4-03`][r403]: the stripped library per ABI and JNA's added size, against rustboyadvance-ng's 4.1 MB APK.
  From [`R4-12`][r412]: the effect of optimisation level, LTO, codegen units, and panic strategy per ABI,
  and compile time per system crate.
  From [`R4-09`][r409]: size levels per package.
- Waiting on this: the graphics ADR of [`R4-05`][r405], the release profiles of [`R4-12`][r412],
  and the performance targets of [`R6-02`][ph6].

## Method

Three libraries share the core of the [`R5-02`][ph5] spike, the [`R5-04`][ph5] machine running its workload,
and the same four C exports: create, attach to an Android window, step a frame, and free.
Stepping runs a frame of the core, fills a 160 by 144 frame, and presents it, so no renderer code is unreachable.

| Library | Graphics | Lines |
|---|---|---|
| Baseline | none | 27 |
| wgpu | uploads the frame to a texture and draws it with a WGSL shader; Vulkan or GLES chosen at attach | 153 |
| ash and glow | Vulkan: staging buffer, image, blit to the swapchain; GLES 3 over EGL: texture and shader | 327 |

Each stack was built three ways: with both back ends, with Vulkan alone, and with GLES alone,
by Cargo features. wgpu's default features were off except `std` and `wgsl`.
EGL for glow comes from khronos-egl 6.0.0, the crate wgpu-hal uses.
A NativeActivity app of 72 lines links one stack, reads the back end from a system property,
and logs whether it attached and presented; it was packaged with the SDK's own tools and signed with a throwaway key.

| Profile | Settings over Cargo's release profile |
|---|---|
| `release` | none: optimisation level 3, 16 codegen units, thin local LTO, panics unwind (from memory) |
| `size` | optimisation level `z` |
| `lto` | full LTO, one codegen unit |
| `small` | level `z`, full LTO, one codegen unit, panics abort |
| `small-unwind` | as `small`, but panics unwind |
| `mixed` | as `release`, with level `z` for wgpu, wgpu-core, wgpu-hal, wgpu-types, naga, ash, and glow |

- Machine: the one in the [`R5-03`][ph5] report, an Intel Core i7-9850H laptop, 12 logical cores, Linux 5.15.0-208,
  with no other heavy work running.
- Toolchain: rustc and cargo 1.97.1 with the `aarch64-linux-android`, `armv7-linux-androideabi`,
  and `x86_64-linux-android` targets; NDK r30 (30.0.16248370),
  downloaded from Google's SDK repository and checked against the SHA-1 its manifest lists,
  `5107f898313790e449e87eee2183d9a20602dee9`; cargo-ndk 4.1.2 at platform level 26; build-tools 36.1.0;
  Android emulator 36.4.10 with the Android 16 (API 36.1) x86_64 Google Play image, revision 4, on SwiftShader.
- Crates: wgpu, wgpu-core, wgpu-hal, and naga 31.0.1; ash 0.38.0; glow 0.18.0; khronos-egl 6.0.0; gpu-allocator 0.28.0;
  pollster 0.4.0; android-activity 0.6.1 in the app only.
  Lock files: the libraries, 127 packages, SHA-256 `23d60f27252284ef7a92f0b96d2267bb8548300521c698040e5fca79ff27239c`;
  the app, 159 packages, SHA-256 `d38b746128f3fcb9a2ccb84c7d97f80403084d0b338c41b8faa9d39e5c4dc873`.
- Debug information was off in every profile; `llvm-strip` from the NDK stripped each library.
- Code: `~/rustalgia-spikes/R5-08` on the machine above, never committed or pushed,
  with the [`R5-02`][ph5] core read from that spike's folder.
  It is kept until phase 6 is approved and deleted then; the build folders were deleted after the run.

The steps, from the spike folder:

```text
./sizes.sh     # per variant and profile: empty the target folder, then for each ABI
               #   cargo ndk -t <abi> --platform 26 build --profile <p> -p <crate> --no-default-features --features <f>
               #   llvm-strip -o out.so lib.so; stat; gzip -9 -c out.so | wc -c
cargo ndk -t arm64-v8a --platform 26 build --profile small-unwind -p <crate>   # and mixed; base, wg, low
./apk/build.sh wg x86_64 && ./apk/build.sh low x86_64      # aapt2 link, zip, zipalign -P 16, apksigner
emulator -avd rxspike -no-window -no-audio -gpu swiftshader_indirect
adb install -r apk/rx-<stack>.apk; adb shell setprop debug.rx.backend <0|1>
adb shell am start -W -n dev.spike.rx/android.app.NativeActivity; adb logcat -d -s rx:I
```

Build times are wall time of one cold build of the arm64-v8a library from an empty target folder, once each;
the other two ABIs reused the host's build scripts, so their times are not reported.
JNA's Android archive, `jna-5.19.1.aar`, came from Maven Central,
checked against its SHA-1 `af25a9b1e286a62e2786388671c703b9a1f75a65`, and was measured as shipped.

Sources, read on 2026-12-11: the approved notes [`R3-04`][r304], [`R4-03`][r403], [`R4-05`][r405], [`R4-09`][r409],
and [`R4-12`][r412]; the [`R5-02`][ph5] spike; signatures from the crate sources of wgpu 31.0.1, ash 0.38.0,
glow 0.18.0, and khronos-egl 6.0.0 (all MIT or Apache-2.0, open tier;
khronos-egl is added to the register in this change).
The claims here were checked by one pass: each figure was read off the output it came from.

## Results

Stripped library size in KB on arm64-v8a, with the deflated size in brackets (tested locally, 2026-12-11):

| Variant | `release` | `size` | `lto` | `small` |
|---|---|---|---|---|
| Baseline | 344 (158) | 339 (157) | 313 (147) | 292 (139) |
| wgpu, Vulkan and GLES | 5,209 (2,153) | 4,274 (1,869) | 4,363 (1,940) | 2,705 (1,334) |
| wgpu, Vulkan | 4,549 (1,891) | 3,750 (1,644) | 3,812 (1,701) | 2,357 (1,169) |
| wgpu, GLES | 4,148 (1,731) | 3,418 (1,512) | 3,413 (1,546) | 2,118 (1,064) |
| ash and glow | 503 (212) | 497 (212) | 459 (199) | 415 (186) |
| ash | 421 (179) | 419 (180) | 378 (165) | 348 (155) |
| glow | 425 (191) | 416 (191) | 394 (180) | 358 (169) |

Size each stack adds over the baseline, stripped KB, release and `small`, per ABI:

| Variant | arm64-v8a | armeabi-v7a | x86_64 |
|---|---|---|---|
| wgpu, Vulkan and GLES | 4,865 and 2,413 | 3,235 and 1,739 | 5,443 and 2,826 |
| wgpu, Vulkan | 4,205 and 2,066 | 2,813 and 1,494 | 4,760 and 2,424 |
| wgpu, GLES | 3,805 and 1,826 | 2,515 and 1,299 | 4,225 and 2,144 |
| ash and glow | 159 and 123 | 113 and 91 | 167 and 131 |
| ash | 77 and 56 | 49 and 39 | 80 and 57 |
| glow | 82 and 67 | 63 and 52 | 86 and 73 |

Single settings on arm64-v8a, stripped:

| Comparison | Baseline | wgpu | ash and glow |
|---|---|---|---|
| Unwind: `small-unwind`, then `small` | 293, 292 KB | 2,976, 2,705 KB: 9% | 427, 415 KB: 3% |
| Graphics crates at `z`: `mixed`, then `release` | 344, 344 KB | 4,260, 5,209 KB: 18% | 499, 503 KB |
| Every crate at `z`: `size`, then `release` | 339, 344 KB | 4,274, 5,209 KB: 18% | 497, 503 KB |

Cold build of the arm64-v8a library, seconds: baseline 0.9; wgpu 49.1 in `release`, 42.8 in `size`, 77.9 in `lto`,
56.3 in `small`; wgpu with Vulkan alone 39.7 and with GLES alone 35.9 in `release`; ash and glow 9.9; ash alone 8.5;
glow alone 2.1.

- **JNA on Android:** its native library is 176,520 bytes on arm64-v8a, 126,496 on armeabi-v7a, and 126,912 on x86_64,
  about 44 KB each deflated; its Java classes are a 223,133-byte jar before dexing.
- **APKs:** the test app for x86_64 in `release`, with its library not stripped,
  was 2,818,472 bytes with wgpu and 459,176 bytes with ash and glow.
- **Emulator:** all four renderers attached to the 1080 by 2400 window and presented 300 frames.
  Screenshots taken mid-run held the expected colour exactly,
  (0, 85, frame count),
  except wgpu on GLES, which showed it converted from sRGB to linear once: my texture was sRGB and the surface was not.
- **A crash first:** the first wgpu build asked for WebGL2-level limits, which cap textures at 2,048 pixels,
  and the window was 2,400 pixels tall. wgpu's default error handler panicked on the validation error,
  and the panic aborted the app at the `extern "C"` export, with the message only on standard error.
  A panic hook that logs to logcat showed it.
  With the adapter's own limits, it ran; the library grew by 416 bytes.
- Not tested: a phone, a full renderer with post-processing, wgpu's other back ends,
  and the size inside an App Bundle as Play delivers it.

## Implications for Rustalgia

- **wgpu costs about 2.4 MB stripped and 1.2 MB deflated per ABI with size settings,** and twice
  that in a plain release build.
  For one ABI per device, as Play delivers it, that keeps a wgpu app well under rustboyadvance-ng's 4.1 MB,
  the figure [`R4-03`][r403] cites (inference).
  It does not by itself argue against wgpu, which [`R4-05`][r405] recommends for other reasons.
- **ash and glow are about 20 to 30 times smaller,** 0.1 to 0.2 MB,
  so a hand-written back end remains the escape hatch [`R4-05`][r405] keeps open if size becomes binding,
  at the price of the unsafe code [`R4-13`][r413] counts.
- **Release builds for phones should use level `z` for the graphics crates and full LTO,** with panics set to abort
  if the panic policy allows it: together they halve wgpu's size.
  Level `z` for the graphics crates alone gives the same saving as for every crate, so the core can stay at level 3,
  as [`R4-09`][r409] proposes.
  This feeds [`R4-12`][r412]'s profiles.
- **Shipping only one wgpu back end saves 0.7 to 1.0 MB on arm64;** shipping GLES alone is not an option
  where Vulkan is the target, so this matters only if Vulkan alone suffices.
- **JNA adds 0.12 to 0.17 MB per ABI plus its classes,** small beside wgpu.
- **A renderer's errors must not panic across the C boundary:** wgpu's default handler panics on a validation error,
  so Rustalgia sets its own error handler and catches panics at every export, as [`R5-02`][ph5] found for bindings.

## Open questions

- How large is the full app bundle that Play delivers per device?
  Building Rustalgia's Android app with the Android Gradle Plugin and reading the Play Console's size report answers it.
- Does the size ranking hold for a renderer with Rustalgia's real post-processing?
  Measuring the first real renderer against this baseline answers it.

[r304]: ../topics/R3-04-android-platform.md
[r403]: ../topics/R4-03-rust-with-kotlin.md
[r405]: ../topics/R4-05-graphics-libraries.md
[r409]: ../topics/R4-09-performance.md
[r412]: ../topics/R4-12-workspace-and-releases.md
[r413]: ../topics/R4-13-supply-chain-msrv-unsafe.md
[ph5]: ../../roadmap/research.md#phase-5-hands-on-spikes
[ph6]: ../../roadmap/research.md#phase-6-synthesis
