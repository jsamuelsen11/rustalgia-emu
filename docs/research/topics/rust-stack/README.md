# Rust stack and tooling

## Purpose

These notes cover Rust itself as the implementation language: architecture patterns, the languages it must meet,
libraries, recompilation, performance, testing, continuous integration, releases, and the supply chain.

## Layout

| File | Answers |
|---|---|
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

See also: [R2-01](../techniques/R2-01-cpu-execution.md) on CPU execution
and [R2-15](../techniques/R2-15-verifying-accuracy.md) on verifying accuracy,
under [emulation techniques](../techniques/README.md);
and [R3-10](../hosts/R3-10-user-interface.md) on the user interface, under [host platforms](../hosts/README.md).

## Conventions

- The [topic study guide](../README.md#conventions) sets the conventions for every note here,
  and each note starts from the [template](../_template.md).
- The [research guide](../../README.md#placement) says which note belongs in this folder.
