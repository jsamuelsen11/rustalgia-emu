# Topic studies

## Purpose

A topic study answers one research question about hardware, a technique, a platform, or policy.
It sets out the options and their trade-offs, and recommends one where a design choice remains.

## Layout

One file for each item of the [research roadmap](../../roadmap/research.md) that asks for a topic study.

| File | Answers |
|---|---|
| [R0-01](R0-01-clean-room-policy.md) | Which sources may be read, and how notes are taken |
| [R0-02](R0-02-legal-baseline.md) | What law and enforcement history constrain an emulator project |
| [R0-03](R0-03-licence-strategy.md) | How Rustalgia holds its licence, reaches app stores, and takes contributions and dependencies |
| [R0-04](R0-04-glossary-and-conventions.md) | Which terms need fixed meanings, and what a note may quote and tabulate |
| [R0-05](R0-05-source-map.md) | Where each system's documentation lives, and each hub's licence, origin, and tier |
| [R0-06](R0-06-provenance-controls.md) | What can record and control where agent-written work comes from |
| [R1-01](R1-01-primer-8-and-16-bit.md) | How 8-bit and 16-bit consoles and handhelds work, and what that asks of an emulator |
| [R1-02](R1-02-primer-32-and-64-bit.md) | How the 32-bit and 64-bit machines work, and what that asks of an emulator |
| [R1-03](R1-03-primer-sixth-generation.md) | How the sixth era's machines work, and what that asks of an emulator |
| [R1-04](R1-04-primer-modern.md) | How modern consoles work, and what that asks of an emulator |
| [R1-05](R1-05-catalogue-8-and-16-bit.md) | Which consoles and handhelds the 8-bit and 16-bit era sold, and their hardware and sources |
| [R1-06](R1-06-catalogue-32-and-64-bit.md) | Which consoles and handhelds the 32-bit and 64-bit era sold, and their hardware and sources |
| [R1-07](R1-07-catalogue-sixth-generation.md) | Every console and handheld of the sixth-generation era, with sources |
| [R1-08](R1-08-catalogue-modern.md) | Which consoles and handhelds were sold from the seventh generation on, and their hardware |
| [R1-09](R1-09-catalogue-home-computers.md) | Which home computers games were sold for, and their hardware, firmware, and sources |
| [R1-10](R1-10-game-boy-family.md) | Which Game Boy and Game Boy Color emulators matter, how they work, and the family's risks |
| [R1-11](R1-11-game-boy-advance-family.md) | Which Game Boy Advance emulators matter, and the family's legal exposure and difficulty |
| [R1-12](R1-12-nintendo-ds-family.md) | Which DS and DSi emulators matter, how they work, and the family's legal exposure and difficulty |
| [R1-13](R1-13-nintendo-3ds-family.md) | Which emulators matter for the Nintendo 3DS family, its legal exposure, and how hard it is |
| [R1-14](R1-14-nintendo-switch-family.md) | Which Switch and Switch 2 emulators matter, and how exposed and hard the family is |
| [R1-15](R1-15-nes-and-snes-family.md) | Which NES and SNES emulators matter, how they work, and the families' legal exposure and difficulty |
| [R1-16](R1-16-nintendo-64-family.md) | Which Nintendo 64 emulators matter, how they work, and the family's legal exposure and difficulty |
| [R1-17](R1-17-gamecube-wii-wii-u-family.md) | Which GameCube, Wii, and Wii U emulators matter, and the family's legal exposure and difficulty |
| [R1-18](R1-18-playstation-1-family.md) | Which emulators the PlayStation 1 family has, and its legal exposure and difficulty |
| [R1-19](R1-19-playstation-2-family.md) | Which PlayStation 2 emulators matter, how they work, and the family's legal exposure and difficulty |
| [R1-20](R1-20-psp-and-vita-family.md) | Which PSP and Vita emulators matter, how they work, and the family's legal exposure and difficulty |
| [R1-21](R1-21-playstation-3-4-5-family.md) | Which PS3, PS4, and PS5 emulators matter, and the family's legal exposure and difficulty |
| [R1-22](R1-22-sega-8-and-16-bit-family.md) | Which Sega 8-bit and 16-bit emulators matter, and the family's legal exposure and difficulty |
| [R1-23](R1-23-saturn-and-dreamcast-family.md) | Which Saturn and Dreamcast emulators matter, and the family's legal exposure and difficulty |
| [R1-24](R1-24-xbox-family.md) | Which Xbox, Xbox 360, and later emulators matter, and the family's legal exposure and difficulty |
| [R1-25](R1-25-arcade-family.md) | Which arcade emulators matter, how they work, and the family's legal exposure and difficulty |
| [R1-26](R1-26-other-consoles-family.md) | Which other console and handheld emulators matter, and the family's legal exposure and difficulty |
| [R1-27](R1-27-home-computers-family.md) | Which home computer emulators matter, and the family's legal exposure and difficulty |
| [R1-90](R1-90-functional-area-map.md) | Which functional areas every emulator has, and which are shared across systems |
| [R1-91](R1-91-development-patterns.md) | What emulator authors do, what went wrong for them, and what they regret |
| [R1-92](R1-92-feature-baseline.md) | What users of the popular emulators expect, as a feature baseline |
| [R2-01](R2-01-cpu-execution.md) | How to run guest processor code: interpreters, cached interpreters, and recompilers |
| [R2-02](R2-02-memory.md) | How to model buses, address maps, and fast memory access |
| [R2-03](R2-03-timing-and-scheduling.md) | How to advance emulated time across many systems, and in what unit |
| [R2-04](R2-04-video-2d.md) | How to render tile and sprite hardware in software |
| [R2-05](R2-05-video-3d.md) | How to render 3D-era consoles on a host GPU, and avoid shader stutter |
| [R2-06](R2-06-audio.md) | How to synthesise each console's sound and resample it to the host's rate |
| [R2-07](R2-07-sync-and-latency.md) | How to pace frames, keep audio and video in step, and keep input latency low |
| [R2-08](R2-08-save-states.md) | How to save state so that states, rewind, run-ahead, replays, and netplay all work |
| [R2-09](R2-09-netplay.md) | How to offer play over a network and emulated link cables |
| [R2-10](R2-10-core-and-frontend.md) | Where the boundary between cores and frontends sits, and what crosses it |
| [R2-11](R2-11-media-formats.md) | Which media and storage formats to read and write, and through what interface |
| [R2-12](R2-12-firmware.md) | How to handle firmware, system by system, within the project's rules and the law |
| [R2-13](R2-13-input-and-peripherals.md) | How to model emulated input devices and map host controllers to them |
| [R2-14](R2-14-debugging-and-tools.md) | What debugging, tracing, cheat, and achievement support to build |
| [R2-15](R2-15-verifying-accuracy.md) | How to verify accuracy on every change and at every release |
| [R3-01](R3-01-ios-execution.md) | What runs on iOS without dynamic recompilation, and what a JIT build would need |
| [R3-02](R3-02-ios-platform.md) | How an iOS shell handles graphics, audio, files, the background, and controllers |
| [R3-03](R3-03-ios-distribution.md) | Which routes can carry Rustalgia to iOS users, and what each demands |
| [R3-04](R3-04-android-platform.md) | What Android offers and demands for native code, storage, audio, and sustained performance |
| [R3-05](R3-05-android-graphics.md) | Which graphics API floor and fallbacks to use on Android, and how to handle driver bugs |
| [R3-06](R3-06-android-distribution.md) | Which routes can carry Rustalgia to Android users, and how to sign and verify for them |
| [R3-07](R3-07-linux-platform.md) | What Linux offers and demands for display, audio, input, packaging, and handhelds |
| [R3-08](R3-08-windows-platform.md) | What Windows offers and demands for graphics, audio, input, signing, and ARM64 |
| [R3-09](R3-09-cross-platform-layers.md) | Whether one shared frontend layer or native shells should reach each host |
| [R3-10](R3-10-user-interface.md) | Whether the interface should be native, drawn, or a hybrid of both |
| [R3-11](R3-11-accessibility-localisation-privacy.md) | What accessibility, localisation, and privacy Rustalgia must provide from its first release |
| [R3-12](R3-12-other-hosts.md) | Which other hosts to take on, and what the core must keep possible for them |
| [R4-01](R4-01-rust-core-architecture.md) | How to structure emulator cores in Rust: crates, buses, ownership, and seams |
| [R4-02](R4-02-rust-with-swift.md) | How Rust meets Swift: bindings, packaging, threads, and panics on Apple hosts |
| [R4-03](R4-03-rust-with-kotlin.md) | How Rust meets Kotlin: JNI and UniFFI, packaging, threads, surfaces, and panics on Android |
| [R4-04](R4-04-rust-with-c-and-cpp.md) | When to reuse a C or C++ library, and how to bind and govern one |
| [R4-05](R4-05-graphics-libraries.md) | Which graphics library each host uses, its minimum features, and the escape hatches |
| [R4-06](R4-06-audio-windowing-input.md) | Which audio, window, and input libraries each host uses, with fallbacks |
| [R4-07](R4-07-ui-toolkits.md) | Which interface toolkit draws the shell, debugger, and overlay, and how phones show settings |
| [R4-08](R4-08-recompilation-in-rust.md) | Whether and how to recompile in Rust, and the interpreters that avoid it |
| [R4-09](R4-09-performance.md) | How to profile, benchmark, and tune builds, and the speed budget per system class |
| [R4-10](R4-10-testing.md) | How to test cores with test ROMs, instruction vectors, frame goldens, and fuzzing |
| [R4-11](R4-11-devices-and-ci.md) | Which CI jobs and device farms test each host, and how releases are signed |
| [R4-12](R4-12-workspace-and-releases.md) | How to lay out the workspace, keep builds fast, and cut releases |
| [R4-13](R4-13-supply-chain-msrv-unsafe.md) | How to vet dependencies, set the minimum Rust version, and confine unsafe code |

## Conventions

- Files are named `R<phase>-<nn>-<slug>.md`, and start from [`_template.md`](_template.md).
- Every claim says how it was checked.
  A claim from memory is marked "(from memory)".
- The [research guide](../README.md#conventions) sets the rules for sources, claim markers, quoting,
  constants and tables, notation, and descriptions of algorithms.
- Terms of art are used as the [glossary](../../glossary/terms.md) defines them.
- A note on law or policy says that it is not legal advice.
- Sources are opened only as [ADR 0001](../../adr/0001-restrict-reading-by-licence-tier.md) allows.
- The status values are defined in [the documentation guide](../../README.md#status).
