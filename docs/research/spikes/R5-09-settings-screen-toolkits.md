---
title: Build a settings screen in egui and Slint on Android, and prepare the iPhone run
roadmap_item: R5-09
status: approved
date: 2026-12-13
---

# Build a settings screen in egui and Slint on Android, and prepare the iPhone run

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

We asked whether a six-control settings screen drawn with egui 0.38.0
and with Slint 1.19.1 passes [`R4-07`][r407]'s phone checks
(the screen reader's tree, soft-keyboard text, safe areas, D-pad focus, and colour),
and what each adds to an Android app.
On the Android 16 emulator, a functional check only, neither passed them all
(tested locally):
egui exposed every control with its label, but only on GameActivity with a Cargo feature eframe leaves off,
and it lost the soft keyboard's text and drew under the status bar;
Slint handled the keyboard and the safe area but exposed no control at all.
Stripped for arm64 in [`R5-08`][s508]'s `phone` profile, the egui library was 7,379 KiB and Slint's 13,258 KiB.
The real-phone and iPhone runs are written as steps; the owner deferred them on 2026-12-13.

## Question

- Question: does a settings screen with a heading, a checkbox, a slider, a choice of four, a text field, and a button,
  drawn by egui and by Slint inside an Android app and an iPhone app, pass each check, and what does each add?
- Decided before the run, each check passing or failing as observed:
  every control in the accessibility tree with its label, and reached by TalkBack;
  text typed on the soft keyboard reaching the field; no control under the status bar, the cutout,
  or the navigation bar with the app drawn edge to edge;
  D-pad down reaching every control in order with a visible indicator, and D-pad centre activating it; a swatch of sRGB
  (0, 128, 255) read back within 2 per channel.
  Sizes are of the stripped library, deflated at level 9 as an estimate of the download, in KiB;
  a difference under 2% counts as none.
- From [`R4-07`][r407]: VoiceOver, TalkBack through AccessKit's adapters, input methods, safe areas, and D-pad focus,
  which decide whether its option 1 ever reaches the phone screens;
  whether AccessKit's Android injection makes a drawn overlay usable with TalkBack; egui's gamma on an sRGB swap chain;
  and whether egui has shipped bidirectional text.
- Waiting on this: the ADR on the frontend, which records the toolkit per surface, and the targets of [`R6-02`][ph6].

## Method

Two Android libraries draw the same screen. egui's runs eframe with its wgpu renderer;
Slint's runs its own Android backend with the FemtoVG renderer.
Each logs its state to logcat whenever a value changes, and logs the content area, insets, and scale of its first frame.
A swatch of sRGB (0, 128, 255) sits below the controls.
One Gradle project builds two flavours: egui on GameActivity, which eframe requires for AccessKit,
and Slint on NativeActivity, whose app holds no Java.

- Machine: the one in the [`R5-03`][s503] report, an Intel Core i7-9850H laptop, 15 GiB of memory, Linux 5.15.0-208.
- Toolchain: rustc and cargo 1.97.1, cargo-ndk 4.1.2, NDK r30 (30.0.16248370), Gradle 9.9.1, AGP 9.5.3,
  build-tools 36.1.0, OpenJDK 21.0.13 for Slint's build script, which compiles and dexes its Java helper.
- Crates: eframe, egui, egui-wgpu, and egui-winit 0.38.0; wgpu 30.0.2; winit 0.30.13; accesskit 0.25.2;
  accesskit_winit 0.34.3 with its `accesskit_android` feature; accesskit_android 0.10.0; android-activity 0.6.1; slint,
  i-slint-core, and i-slint-backend-android-activity 1.19.1; femtovg 0.28.0.
  Lock file: 588 packages, SHA-256 `e1c970af25a7fe9acbb89ccfac2e03a9b3b3ad1b79e3e7c171ca7470516d8f14`.
  The Android runs and sizes used the lock before the iPhone dependencies were added, 575 packages,
  SHA-256 `3b5e9715e336fb77ba7940771c409a43584f37eb699cd6aa251deff5738c4cc2`;
  those dependencies build nothing for Android.
- Java for egui: androidx.games games-activity 4.4.0 and androidx.appcompat appcompat 1.7.1 from Google's Maven.
- Android settings: compile SDK 36.1, target SDK 36, minimum 26, release build type signed with the debug key;
  Cargo's release profile with debug information off,
  and [`R5-08`][s508]'s `phone` profile with level `z` for the toolkit and graphics crates, full LTO, one codegen unit,
  and panics set to abort.
- Emulator: 36.4.10 with the Android 16 x86_64 Google Play image
  (API 36.1, revision 4), 1080 by 2400 at 420 dpi, SwiftShader, TalkBack and Gboard as shipped.
  It checks function only; no timing from it is reported.
- Code: `~/rustalgia-spikes/R5-09` on the machine above, never committed or pushed:
  646 lines across the two libraries and their iPhone entry points, the Gradle files and manifests,
  the iPhone project files, and the scripts.
  It is kept until phase 6 is approved and deleted then; the build folders were deleted after the run.

The steps, from the spike folder; `build.sh` builds both libraries into each flavour's `jniLibs` with cargo-ndk,
then both APKs with Gradle:

```shell
cd ~/rustalgia-spikes/R5-09
./build.sh release x86_64
emulator -avd r509 -no-window -no-audio -no-snapshot -gpu swiftshader_indirect &
adb wait-for-device
adb install -r android/app/build/outputs/apk/egui/release/app-egui-release.apk
adb install -r android/app/build/outputs/apk/slint/release/app-slint-release.apk
adb shell setprop debug.r509.wgpu gl
adb shell settings put secure enabled_accessibility_services \
  com.google.android.marvin.talkback/com.google.android.marvin.talkback.TalkBackService
adb shell settings put secure accessibility_enabled 1
adb shell am start -W -S -n dev.spike.r509.egui/com.google.androidgamesdk.GameActivity && sleep 12
./tree.sh egui eg-tree-tb
adb shell am start -W -S -n dev.spike.r509.slint/android.app.NativeActivity && sleep 12
./tree.sh slint sl-tree-tb
./checks.sh egui com.google.androidgamesdk.GameActivity 150 480 600 300
./checks.sh slint android.app.NativeActivity 150 840 650 575
./keys.sh egui com.google.androidgamesdk.GameActivity focus KEYCODE_TAB KEYCODE_DPAD_DOWN KEYCODE_DPAD_DOWN \
  KEYCODE_DPAD_DOWN KEYCODE_DPAD_DOWN KEYCODE_DPAD_UP KEYCODE_DPAD_CENTER KEYCODE_ENTER
H=300 ./keys.sh slint android.app.NativeActivity act2 KEYCODE_TAB KEYCODE_SPACE KEYCODE_DPAD_CENTER KEYCODE_TAB \
  KEYCODE_DPAD_RIGHT KEYCODE_DPAD_LEFT
adb shell cmd overlay enable com.android.internal.display.cutout.emulation.tall
./sizes.sh
```

- `tree.sh` dumps the accessibility tree with `uiautomator dump` and lists the app's nodes.
- `checks.sh` turns TalkBack off, reads the swatch's pixel from a screenshot, presses D-pad down six times and centre,
  presses Tab twice and space, taps the text field, prints the keyboard's state from `dumpsys input_method`,
  and sends `input text`; screenshots go to `results`.
- `keys.sh` relaunches the app, sends each key, and stacks a screenshot after each.
- Gboard was also typed on directly: a tap on the text field, then taps on its a, d, and a keys and its space bar.
- `sizes.sh` cold-builds each library in each profile, first for arm64-v8a from an empty target folder, then for x86_64,
  strips each with the NDK's `llvm-strip`, deflates it with `gzip -9`,
  and writes the sizes and build seconds to `results/sizes.tsv`.
- After the runs, both apps gained an iPhone entry point and a `geometry` log line with the centres of the swatch
  and the text field, which `checks.sh` reads when it is given no coordinates.
  A second emulator run of `checks.sh` without coordinates gave the same colours and keyboard results.
  Both apps passed `cargo check --release --target aarch64-apple-ios --features ios --bins --lib`,
  Slint with its Skia renderer; nothing was linked, since that needs Apple's tools.
- The egui app's Vulkan back end crashed in the emulator's driver, so the egui runs used wgpu's GLES back end,
  chosen through the `debug.r509.wgpu` property, which the app copies into `WGPU_BACKEND`.

Sources, read on 2026-12-12: the approved notes [`R4-07`][r407] and [`R5-08`][s508];
the crate sources of [eframe 0.38.0][eframe-src], [egui-winit 0.38.0][egui-winit-src],
[accesskit_winit 0.34.3][akw-src], [accesskit_android 0.10.0][aka-src], [winit 0.30.13][winit-src],
[slint 1.19.1][slint-src], [i-slint-backend-android-activity 1.19.1][slint-aa-src],
and [i-slint-backend-winit 1.19.1][slint-winit-src], described at the level of parts;
egui's [changelog at 0.38.0][egui-log] and [pull request 8836][egui-8836]; and Slint's [iOS guide][slint-ios],
which is the documentation of its next release.
All are tier "other" in the [register][reg].
The claims were checked by one pass: each result was read off the screenshot, log line, or file it came from.

### Run on owner hardware

Two parts need hardware this machine lacks: both apps on an arm64 Android phone, and both apps on an iPhone,
built on a Mac.
Neither was run, and the emulator does not stand in for either.
Both apps log the centres of the swatch and the text field in pixels on their first frame,
so the scripts below need no coordinates.

**On one arm64 Android phone** with USB debugging on, from the spike folder on this machine:

1. Build, install, and record the phone, leaving wgpu on its default back end:

   ```shell
   cd ~/rustalgia-spikes/R5-09
   ./build.sh release arm64-v8a
   adb install -r android/app/build/outputs/apk/egui/release/app-egui-release.apk
   adb install -r android/app/build/outputs/apk/slint/release/app-slint-release.apk
   adb shell getprop ro.product.model && adb shell getprop ro.build.fingerprint
   ```

2. Run the key, keyboard, colour, and focus checks, as on the emulator:

   ```shell
   ./checks.sh egui com.google.androidgamesdk.GameActivity
   ./checks.sh slint android.app.NativeActivity
   ./keys.sh egui com.google.androidgamesdk.GameActivity focus KEYCODE_TAB KEYCODE_DPAD_DOWN KEYCODE_DPAD_DOWN \
     KEYCODE_DPAD_DOWN KEYCODE_DPAD_DOWN KEYCODE_DPAD_UP KEYCODE_DPAD_CENTER KEYCODE_ENTER
   H=300 ./keys.sh slint android.app.NativeActivity act2 KEYCODE_TAB KEYCODE_SPACE KEYCODE_DPAD_CENTER KEYCODE_TAB \
     KEYCODE_DPAD_RIGHT KEYCODE_DPAD_LEFT
   ```

   Record whether the egui app ran on Vulkan, from its "available wgpu adapters" log line, and whether it crashed.
3. Type "ada" and a space on the phone's own keyboard in each app's text field,
   and record the field and the last `state` line of `adb logcat -d -s r509:I`.
4. Turn TalkBack on in the phone's accessibility settings, open each app, and swipe right through it.
   Record what TalkBack says for each control, which controls it skips,
   and whether a double tap toggles the checkbox and opens the choice.
   Then dump each tree:

   ```shell
   adb shell am start -W -S -n dev.spike.r509.egui/com.google.androidgamesdk.GameActivity && sleep 8
   ./tree.sh egui phone-eg-tree
   adb shell am start -W -S -n dev.spike.r509.slint/android.app.NativeActivity && sleep 8
   ./tree.sh slint phone-sl-tree
   ```

5. Turn TalkBack off, take a screenshot of each app in portrait and in landscape,
   and record whether any control lies under the status bar, the camera cutout, or the navigation bar.

**On a Mac with Xcode, Xcodegen, and an iPhone**,
after copying the folder `~/rustalgia-spikes/R5-09` to the same path on the Mac:

1. Generate the project, which builds each app's Rust binary from a post-compile script:

   ```shell
   rustup target add aarch64-apple-ios
   cd ~/rustalgia-spikes/R5-09/ios
   xcodegen generate
   open R509.xcodeproj
   ```

2. In Xcode, set a signing team for the targets `R509Egui` and `R509Slint`, choose the Release configuration,
   and run each on the iPhone.
   Record the iOS version, whether each app launches, and the `r509` lines in Xcode's console.
3. With Accessibility Inspector (Xcode, Open Developer Tool) pointed at the iPhone,
   record the elements it lists for each app.
   Turn VoiceOver on, swipe right through each app, and record what it says for each control and which it skips.
4. Type "ada" and a space in each app's text field on the iPhone's keyboard,
   and record the field and the last `state` line in the console.
5. Take a screenshot of each app in portrait and in landscape, and record whether any control lies under the status bar,
   the Dynamic Island, or the home indicator.
   Read the swatch's pixel at the centre that the console's `geometry` line gives.
6. If a Bluetooth keyboard is to hand, pair it and record what Tab, the arrow keys, and space do in each app.
7. Archive each app, export it with app thinning for "All compatible device variants",
   and record the iPhone's compressed and uncompressed sizes from the App Thinning Size Report.

## Results

Each check on the Android 16 emulator, 2026-12-12 (tested locally):

| Check | egui 0.38.0 on GameActivity | Slint 1.19.1 on NativeActivity |
|---|---|---|
| Accessibility tree | all six controls, labelled; only with an extra feature | no control; fail |
| TalkBack focus | first focus on the heading; walking not tested | nothing to focus |
| Soft-keyboard text | keyboard opens; no text arrives; fail | letters arrive as composed; pass |
| Safe area | heading under the status bar; fail | below the bars and the cutout; pass |
| D-pad focus | after one Tab; skipped the text field; partial | never moves; Tab only; fail |
| Swatch (0, 128, 255) | (0, 130, 255); pass | (0, 128, 255); pass |

- **Accessibility:** without the extra feature, egui's tree held only the SurfaceView,
  with TalkBack on or off. eframe refuses its `accesskit` feature with NativeActivity at compile time,
  and on GameActivity its `accesskit` feature still compiled AccessKit's empty adapter:
  the Android adapter sits behind accesskit_winit's `accesskit_android` feature, which nothing in eframe turns on.
  With it on, the tree listed the heading, the checkbox, the slider with its value, the choice, the text field,
  and the button, each labelled, plus a focused node of zero size at the root.
  TalkBack's first focus landed on the heading.
  Swipes sent through `adb shell input` and through the emulator's console moved TalkBack's focus in no app,
  Android's own Settings included, so walking each control was left to the phone.
  Slint's tree, with TalkBack on, held a focusable view covering the screen and NativeActivity's hidden title bar,
  "r509 slint"; its Android backend has no accessibility code (searched).
- **Text:** egui's field opened Gboard with a text input type;
  `input text` and typed letters stayed in Gboard's suggestion strip, the space bar committed them,
  and the field and the logged state stayed empty. winit 0.30.13's Android loop turns motion
  and key events into window events and logs any other input event as unknown
  (read in its source); whether GameActivity's text events reach it was not traced.
  Slint's field logged "a", "ad", "ada", and "ada " as Gboard composed and committed them,
  and `input text` arrived as key events.
- **Safe area:** egui's first frame reported its content from
  (0, 0) and no insets; egui-winit reads safe-area insets only on iOS (read in its source).
  Slint padded its layout by its window's safe-area insets and moved down when the tall cutout was turned on.
- **D-pad:** in egui, D-pad keys did nothing until a widget had focus.
  After one Tab, down moved from the checkbox to the slider, the choice, and the button,
  skipping the text field and the slider's value box; centre opened the choice's list.
  In Slint, D-pad keys never moved focus; Tab moved it with an outline, space toggled the checkbox, centre did nothing,
  and right and left moved the focused slider by one.
- **egui on Vulkan:** after its first frame,
  the egui app crashed with a null pointer read inside the emulator's Vulkan driver, `vulkan.ranchu.so`,
  during a queue submission; R5-08's wgpu 31 renderer ran on Vulkan on the same image.
  The checks used GLES.
- **Packaging:** games-activity 4.4.0 declares no dependencies, but its activity class extends AppCompat's,
  so the first egui build crashed at launch until appcompat was added by hand.
  Slint's build script needs a JDK and the SDK's `android.jar`, found through `ANDROID_HOME` and `ANDROID_JAR`.
- **Bidirectional text:** egui's changelog at 0.38.0 has no entry for it, and pull request 8836, "Full RTL support",
  is open, last updated 2026-11-13.

Stripped library size in KiB, with the deflated size in brackets, and the cold arm64-v8a build in seconds
(tested locally, 2026-12-12); `results/sizes.tsv` holds the bytes:

| Library | `release`, arm64 | `phone`, arm64 | `release`, x86_64 | `phone`, x86_64 | Build, `release`, `phone` |
|---|---|---|---|---|---|
| egui, wgpu, AccessKit | 11,294 (4,735) | 7,379 (3,582) | 12,905 (5,188) | 8,871 (3,916) | 100, 143 |
| Slint, FemtoVG | 15,619 (7,573) | 13,258 (6,849) | 16,620 (7,887) | 14,064 (7,066) | 103, 117 |

- `phone` cut the stripped arm64 library by 35% for egui and 15% for Slint.
  Neither library holds an emulator core, so the figures are each toolkit with its renderer.
- **APKs:** the x86_64 `release` APKs were 15,766,538 bytes for egui, which carries games-activity and appcompat,
  and 17,689,490 bytes for Slint, whose app holds no Java of its own.
- Not tested: a phone, an iPhone, VoiceOver, TalkBack's gestures, a game controller, landscape,
  egui's overlay drawn over a game view, and per-frame cost.

## Implications for Rustalgia

- **Neither toolkit is ready to draw phone settings:** egui fails text entry and safe areas, Slint fails accessibility.
  This supports [`R4-07`][r407]'s choice of SwiftUI and Compose for phone settings, and feeds the ADR on the frontend.
  It holds for these versions; the iPhone run may change egui's picture there, where its safe area is read.
- **egui as the phone overlay needs three fixes from Rustalgia:** the host passes insets to egui itself,
  the overlay builds on GameActivity with AccessKit's Android feature named in Rustalgia's manifest,
  and text fields on Android wait for a fixed winit or are left out of the overlay.
  This confirms R4-07's own focus graph for the overlay,
  since egui's geometric navigation skipped a control and gives no first focus.
- **Size favours egui for a drawn layer:** in `phone`,
  egui with wgpu came to 7,379 KiB on arm64 against Slint's 13,258 KiB,
  and egui's library is about three times [`R5-08`][s508]'s 2,478 KiB addition for wgpu 31 in the same profile,
  so most of it is the toolkit rather than its renderer (inference; the wgpu versions differ).
  This feeds the binary size targets of [`R6-02`][ph6]; the sizes hold for one screen and these versions.
- **Pinning must name features, not only versions:** a working accessibility tree depended on one Cargo feature three
  crates away, and nothing failed without it, so the frontend ADR's pinning rule needs a check that the Android tree is
  non-empty, as R4-07's accessibility checks propose.

## Open questions

- Do both apps pass on a real Android phone, with TalkBack walked by gesture, and does egui run on Vulkan there?
  The Android steps under "Run on owner hardware" answer it.
- Do both apps pass on an iPhone with VoiceOver,
  and does egui on winit 0.30 launch without a scene manifest on the iPhone's iOS version?
  The iPhone steps answer it.

[r407]: ../topics/rust-stack/R4-07-ui-toolkits.md
[s503]: R5-03-sm83-instruction-vectors.md
[s508]: R5-08-graphics-stack-size.md
[ph6]: ../../roadmap/research.md#phase-6-synthesis
[reg]: ../../../.claude/hooks/source-register.txt
[eframe-src]: https://docs.rs/crate/eframe/0.38.0/source/
[egui-winit-src]: https://docs.rs/crate/egui-winit/0.38.0/source/
[akw-src]: https://docs.rs/crate/accesskit_winit/0.34.3/source/
[aka-src]: https://docs.rs/crate/accesskit_android/0.10.0/source/
[winit-src]: https://docs.rs/crate/winit/0.30.13/source/
[slint-src]: https://docs.rs/crate/slint/1.19.1/source/
[slint-aa-src]: https://docs.rs/crate/i-slint-backend-android-activity/1.19.1/source/
[slint-winit-src]: https://docs.rs/crate/i-slint-backend-winit/1.19.1/source/
[egui-log]: https://github.com/emilk/egui/blob/0.38.0/CHANGELOG.md
[egui-8836]: https://github.com/emilk/egui/pull/8836
[slint-ios]: https://docs.slint.dev/latest/docs/slint/guide/platforms/mobile/ios/
