# Emulation techniques

## Purpose

These notes cover how an emulator is built, whatever the system or the host: processors, memory, timing, video, audio,
state, netplay, media, firmware, input, tools, and verification.

## Layout

| File | Answers |
|---|---|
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

See also, under the [Rust stack](../rust-stack/README.md):
[R4-08](../rust-stack/R4-08-recompilation-in-rust.md) on recompilation in Rust,
and [R4-10](../rust-stack/R4-10-testing.md) on testing.
The [spike reports](../../spikes/README.md) measure several of these techniques.

## Conventions

- The [topic study guide](../README.md#conventions) sets the conventions for every note here,
  and each note starts from the [template](../_template.md).
- The [research guide](../../README.md#placement) says which note belongs in this folder.
