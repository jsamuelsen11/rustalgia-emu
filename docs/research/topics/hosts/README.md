# Host platforms

## Purpose

These notes cover the platforms Rustalgia runs on: iOS, Android, Linux, Windows, and the hosts kept as options.
They also cover what every host shares: the cross-platform layer, the user interface, accessibility, localisation,
and privacy.

## Layout

| File | Answers |
|---|---|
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

See also, under the [Rust stack](../rust-stack/README.md):
[R4-05](../rust-stack/R4-05-graphics-libraries.md) on graphics libraries,
[R4-06](../rust-stack/R4-06-audio-windowing-input.md) on audio, windowing, and input libraries,
and [R4-07](../rust-stack/R4-07-ui-toolkits.md) on interface toolkits.

## Conventions

- The [topic study guide](../README.md#conventions) sets the conventions for every note here,
  and each note starts from the [template](../_template.md).
- The [research guide](../../README.md#placement) says which note belongs in this folder.
