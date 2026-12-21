---
title: Measure the binary size of two graphics stacks on Android
roadmap_item: R5-08
status: approved
date: 2026-12-11
---

# Measure the binary size of two graphics stacks on Android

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

We built one emulator core into an Android library with no graphics, with wgpu 31.0.1 on Vulkan and GLES,
and with ash 0.38.0 and glow 0.18.0, and measured each stripped and deflated for three ABIs and seven build profiles.
On arm64 in a release build, wgpu added 4,865 KiB stripped and 1,995 KiB deflated, and ash and glow 159 and 54 KiB,
about 30 times less (tested locally).
A profile with size level `z` for the graphics crates only, full LTO, one codegen unit,
and panics set to abort cut wgpu's addition to 2,478 KiB and 1,227 KiB,
and cold builds took 32 to 78 s for wgpu against 2 to 13 s.
All four renderers presented 300 frames on an Android 16 emulator, a functional check only;
the sizes hold for one minimal renderer, and a full renderer adds its own code to both stacks.

## Question

- Question: how many bytes does each graphics stack add to an Android library, per ABI and per build profile,
  and what does each choice of profile save?
- Decided before the run: sizes are of the stripped library, which is what a device stores,
  and deflated at level 9 as an estimate of what it downloads; a profile difference under 2% counts as none.
  Sizes are in KiB, 1,024 bytes.
- From [`R4-05`][r405]: wgpu with Vulkan and GLES and naga linked, against ash with glow, at wgpu-hal's versions.
  From [`R4-03`][r403]: the stripped library per ABI and JNA's added size, against rustboyadvance-ng's 4.1 MB APK.
  From [`R4-12`][r412]: the effect of optimisation level, LTO, codegen units, and panic strategy per ABI.
  Its compile time per system crate needs system crates; this spike times only the graphics stacks.
  From [`R4-09`][r409]: size levels per package.
- Waiting on this: the graphics ADR of [`R4-05`][r405], the release profiles of [`R4-12`][r412],
  and the performance targets of [`R6-02`][ph6].

## Method

Three libraries share the core of the [`R5-02`][s502] spike, the [`R5-04`][s504] machine running its workload,
and the same four C exports: create, attach to an Android window, step a frame, and free.
Stepping runs a frame of the core, fills a 160 by 144 frame, and presents it, so no renderer code is unreachable.

| Library | Graphics | Lines |
|---|---|---|
| Baseline | none | 27 |
| wgpu | uploads the frame to a texture and draws it with a WGSL shader; Vulkan or GLES chosen at attach | 153 |
| ash and glow | Vulkan: staging buffer, image, blit to the swapchain; GLES 3 over EGL: texture and shader | 327 |

Each stack was built three ways: with both back ends, with Vulkan alone, and with GLES alone,
by the Cargo features `vk` and `gl`. wgpu's default features were off except `std` and `wgsl`.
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
| `phone` | as `mixed`, plus full LTO, one codegen unit, and panics abort |

- Machine: the one in the [`R5-03`][s503] report, an Intel Core i7-9850H laptop, 12 logical cores, Linux 5.15.0-208,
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
  with the [`R5-02`][s502] core read from that spike's folder.
  It is kept until phase 6 is approved and deleted then; the build folders were deleted after the run.

The steps, from the spike folder:

```shell
./sizes.sh
STRIP=~/Android/Sdk/ndk/30.0.16248370/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip
for c in base wg low; do
  for p in small-unwind mixed phone; do
    rm -rf target-x
    /usr/bin/time cargo ndk -t arm64-v8a --platform 26 build --profile "$p" -p "$c" --target-dir target-x
    "$STRIP" -o "out/$c-$p.so" "target-x/aarch64-linux-android/$p/lib$c.so"
    stat -c %s "out/$c-$p.so" && gzip -9 -c "out/$c-$p.so" | wc -c
  done
done
./apk/build.sh wg x86_64 && ./apk/build.sh low x86_64
emulator -avd rxspike -no-window -no-audio -gpu swiftshader_indirect &
adb wait-for-device
cd apk
for s in wg low; do
  adb install -r "rx-$s.apk"
  for b in 0 1; do
    adb shell setprop debug.rx.backend "$b" && adb logcat -c
    adb shell am start -W -n dev.spike.rx/android.app.NativeActivity
    sleep 20 && adb exec-out screencap -p > "../results/emu/$s-$b-mid.png"
    adb logcat -d -s rx:I && adb shell am force-stop dev.spike.rx
  done
done
```

`sizes.sh` builds each of seven variants
(`base`; `wg` and `low` with `vk,gl`, `vk`, or `gl`)
in each of the first four profiles for each ABI, emptying the target folder before the first ABI,
then strips each library with the NDK's `llvm-strip`, deflates it with `gzip -9`, and writes the raw, stripped,
and deflated sizes and the build time to `results/sizes.tsv`.
`apk/build.sh` builds the app library, links it with `aapt2`, zips it, aligns it with `zipalign -P 16`,
and signs it with `apksigner`.
Back end 0 is Vulkan and 1 is GLES.

Build times are wall time of one cold build of the arm64-v8a library from an empty target folder, once each;
the other two ABIs reused the host's build scripts, so their times are not reported.
JNA's Android archive, `jna-5.19.1.aar`, came from Maven Central,
checked against its SHA-1 `af25a9b1e286a62e2786388671c703b9a1f75a65`, and was measured as shipped.

Sources, read on 2026-12-11: the approved notes [`R3-04`][r304], [`R4-03`][r403], [`R4-05`][r405], [`R4-09`][r409],
and [`R4-12`][r412]; the [`R5-02`][s502] spike; signatures from the crate sources of [wgpu 31.0.1][wgpu-src],
[ash 0.38.0][ash-src], [glow 0.18.0][glow-src], and [khronos-egl 6.0.0][egl-src], with khronos-egl's README
(all MIT or Apache-2.0, open tier; khronos-egl is added to the register in this change).
The claims here were checked by one pass: each figure was read off the output it came from.

## Results

Stripped library size in KiB on arm64-v8a, with the deflated size in brackets (tested locally, 2026-12-11):

| Variant | `release` | `size` | `lto` | `small` |
|---|---|---|---|---|
| Baseline | 344 (158) | 339 (157) | 313 (147) | 292 (139) |
| wgpu, Vulkan and GLES | 5,209 (2,153) | 4,274 (1,869) | 4,363 (1,940) | 2,705 (1,334) |
| wgpu, Vulkan | 4,549 (1,891) | 3,750 (1,644) | 3,812 (1,701) | 2,357 (1,169) |
| wgpu, GLES | 4,148 (1,731) | 3,418 (1,512) | 3,413 (1,546) | 2,118 (1,064) |
| ash and glow | 503 (212) | 497 (212) | 459 (199) | 415 (186) |
| ash | 421 (179) | 419 (180) | 378 (165) | 348 (155) |
| glow | 425 (191) | 416 (191) | 394 (180) | 358 (169) |

The same for the other two ABIs, both back ends:

| ABI and variant | `release` | `size` | `lto` | `small` |
|---|---|---|---|---|
| armeabi-v7a, baseline | 253 (142) | 248 (140) | 242 (137) | 228 (130) |
| armeabi-v7a, wgpu | 3,488 (1,929) | 2,809 (1,509) | 3,091 (1,791) | 1,966 (1,148) |
| armeabi-v7a, ash and glow | 366 (192) | 359 (186) | 354 (187) | 319 (172) |
| x86_64, baseline | 377 (167) | 366 (164) | 346 (157) | 321 (146) |
| x86_64, wgpu | 5,820 (2,294) | 4,849 (1,906) | 4,880 (2,063) | 3,146 (1,369) |
| x86_64, ash and glow | 544 (220) | 536 (218) | 496 (209) | 452 (193) |

Size each stack adds over the baseline, stripped KiB, `release` and `small`, per ABI;
`results/sizes.tsv` holds every variant, profile, and ABI with its deflated size:

| Variant | arm64-v8a | armeabi-v7a | x86_64 |
|---|---|---|---|
| wgpu, Vulkan and GLES | 4,865 and 2,413 | 3,235 and 1,739 | 5,443 and 2,826 |
| wgpu, Vulkan | 4,205 and 2,066 | 2,813 and 1,494 | 4,760 and 2,424 |
| wgpu, GLES | 3,805 and 1,826 | 2,515 and 1,299 | 4,225 and 2,144 |
| ash and glow | 159 and 123 | 113 and 91 | 167 and 131 |
| ash | 77 and 56 | 49 and 39 | 80 and 57 |
| glow | 82 and 67 | 63 and 52 | 86 and 73 |

Single settings and the combined profile on arm64-v8a, stripped KiB, with deflated in brackets:

| Comparison | Baseline | wgpu | ash and glow |
|---|---|---|---|
| `small-unwind`, then `small` | 293, 292 | 2,976, 2,705: 9% | 427, 415: 3% |
| `mixed`, then `release` | 344, 344 | 4,260, 5,209: 18% | 499, 503 |
| `size`, then `release` | 339, 344 | 4,274, 5,209: 18% | 497, 503 |
| `phone` | 311 (146) | 2,790 (1,372) | 445 (196) |

Cold build of the arm64-v8a library, seconds:

| Variant | `release` | `size` | `lto` | `small` |
|---|---|---|---|---|
| Baseline | 0.9 | 0.9 | 4.2 | 3.8 |
| wgpu, Vulkan and GLES | 49.1 | 42.8 | 77.9 | 56.3 |
| wgpu, Vulkan | 39.7 | 33.4 | 73.2 | 51.1 |
| wgpu, GLES | 35.9 | 32.4 | 76.4 | 49.4 |
| ash and glow | 9.9 | 8.8 | 12.7 | 12.9 |
| ash | 8.5 | 8.2 | 11.6 | 11.1 |
| glow | 2.1 | 2.2 | 5.5 | 4.9 |

In `phone`, the builds took 3.1 s for the baseline, 58.5 s for wgpu, and 12.5 s for ash and glow.

- **JNA on Android:** its native library is 176,520 bytes on arm64-v8a, 126,496 on armeabi-v7a, and 126,912 on x86_64,
  42,724 bytes deflated on arm64-v8a; its Java classes are a 223,133-byte jar before dexing.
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

- **wgpu adds 1.7 to 2.8 MiB stripped per ABI in `small`, and 3.2 to 5.3 MiB in `release`;** deflated,
  the addition is 1.0 to 1.2 MiB against 1.7 to 2.1 MiB.
  The stripped figure is what a device stores, since current Android packaging leaves native libraries uncompressed
  (from memory), and the deflated one estimates the download (inference).
  [`R4-03`][r403]'s 4.1 MB for rustboyadvance-ng's whole APK is a reference point, not a like-for-like measure.
  This does not by itself argue against wgpu, which [`R4-05`][r405] recommends for other reasons.
- **ash and glow are about 20 to 30 times smaller,** 0.1 to 0.2 MiB,
  so a hand-written back end remains the escape hatch [`R4-05`][r405] keeps open if size becomes binding,
  at the price of the unsafe code [`R4-13`][r413] counts.
- **The `phone` profile is the candidate for release builds on phones:** level `z` for the graphics crates only,
  full LTO, one codegen unit, and panics set to abort cut wgpu's addition from 4,865 to 2,478 KiB on arm64,
  within 3% of setting level `z` for every crate, while the core keeps level 3, as [`R4-09`][r409] proposes.
  This feeds [`R4-12`][r412]'s profiles.
- **Smaller levers:** shipping one wgpu back end saves 0.6 to 1.0 MiB on arm64,
  which matters only if Vulkan alone suffices; JNA adds 0.12 to 0.17 MiB per ABI plus its classes, small beside wgpu.
- **A renderer's errors must not panic across the C boundary.** wgpu's default handler panics on a validation error,
  so Rustalgia sets its own error handler and returns errors as values.
  Catching panics at every export, as [`R5-02`][s502] found for bindings, works only where panics unwind;
  in a build that sets panics to abort, as `phone` does, any panic ends the app,
  so the panic policy and the profile must be decided together.

## Open questions

- How large is the full app bundle that Play delivers per device?
  Building Rustalgia's Android app with the Android Gradle Plugin and reading the Play Console's size report answers it.
- Does the size ranking hold for a renderer with Rustalgia's real post-processing?
  Measuring the first real renderer against this baseline answers it.

[r304]: ../topics/hosts/R3-04-android-platform.md
[r403]: ../topics/rust-stack/R4-03-rust-with-kotlin.md
[r405]: ../topics/rust-stack/R4-05-graphics-libraries.md
[r409]: ../topics/rust-stack/R4-09-performance.md
[r412]: ../topics/rust-stack/R4-12-workspace-and-releases.md
[r413]: ../topics/rust-stack/R4-13-supply-chain-msrv-unsafe.md
[wgpu-src]: https://docs.rs/crate/wgpu/31.0.1/source/
[ash-src]: https://docs.rs/crate/ash/0.38.0/source/
[glow-src]: https://docs.rs/crate/glow/0.18.0/source/
[egl-src]: https://docs.rs/crate/khronos-egl/6.0.0/source/
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[s502]: R5-02-binding-costs.md
[s503]: R5-03-sm83-instruction-vectors.md
[s504]: R5-04-bus-designs.md
