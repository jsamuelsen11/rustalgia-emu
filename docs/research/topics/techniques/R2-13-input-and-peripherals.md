---
title: Input and peripherals
roadmap_item: R2-13
status: approved
date: 2026-12-02
---

# Input and peripherals

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already record](#what-the-approved-notes-already-record)
  - [Device range: a long tail behind one standard pad](#device-range-a-long-tail-behind-one-standard-pad)
  - [What a device presents to the game, and when](#what-a-device-presents-to-the-game-and-when)
  - [Light guns, pointers, and motion](#light-guns-pointers-and-motion)
  - [Outputs, microphones, cameras, and accessories](#outputs-microphones-cameras-and-accessories)
  - [How emulators structure devices, and where state restore bites](#how-emulators-structure-devices-and-where-state-restore-bites)
  - [Host input APIs](#host-input-apis)
  - [Mapping layers in the studied frontends](#mapping-layers-in-the-studied-frontends)
  - [Touch layouts and skins](#touch-layouts-and-skins)
  - [Haptics and accessibility](#haptics-and-accessibility)
  - [Recording, the polling point, and lag](#recording-the-polling-point-and-lag)
  - [What netplay needs from input](#what-netplay-needs-from-input)
  - [Legal risks](#legal-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. A fixed abstract pad per system](#1-a-fixed-abstract-pad-per-system)
  - [2. A typed device model per port](#2-a-typed-device-model-per-port)
  - [3. SDL 3 for host input on every platform](#3-sdl-3-for-host-input-on-every-platform)
  - [4. Platform APIs for host input](#4-platform-apis-for-host-input)
  - [5. A declarative touch-layout format of Rustalgia's own](#5-a-declarative-touch-layout-format-of-rustalgias-own)
  - [6. Importing another app's format as the native one](#6-importing-another-apps-format-as-the-native-one)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should model the input devices a console sees, and how it should map a host's controllers,
keyboards, and touch screens onto them.

The note recommends, for the owner to decide,
a typed device model for each port as the studied multi-device emulators use,
with the standard pad of each system built first; native input APIs on iOS and Android and SDL 3 on desktops,
behind one frontend layer of Rustalgia's own; and a declarative touch-layout format of Rustalgia's own,
with Delta import considered later.

The moment the game reads a device is machine state: it decides lag frames, movie playback, and rollback,
and one emulator, MesenCE, records two first-frame bugs from getting it wrong.
Devices are clocked by emulated time, not by host frames, because some have game-visible timing windows,
such as the `TH` line of the Mega Drive pad port, which games need high within about 70 cycles but not before about 15.
Every input from outside the machine, a microphone sample or a light-gun aim as much as a button,
has to pass through one recorded, fixed-size packet, or replay and netplay break.

## Scope

- Question: how should Rustalgia model emulated input devices and map host input to them?
- Covered: the devices consoles see (pads, guns, pointers, motion, rumble, microphones, cameras,
  accessories on the controller bus), host input APIs, mapping layers, touch controls and skins on phones, haptics,
  input recording, the polling point, and what netplay needs from input.
  Left to other items, by way of the [roadmap][ph2]: latency in full (`R2-07`), save-state formats (`R2-08`),
  link cables and netplay transport (`R2-09`), the core boundary (`R2-10`), the iOS and Android shells
  (`R3-02`, `R3-04`), accessibility in full (`R3-11`), and the choice of input library (`R3-09`, `R4-06`).
- Builds on the approved notes by link: the map [`R1-90`][r90-areas], the baseline [`R1-92`][r92-stage],
  the primers [`R1-01`][r01-in], [`R1-02`][r02-in], [`R1-03`][r03-in], and [`R1-04`][r04-in],
  and the emulator studies cited below, each of which records its emulator's licence, tier, closed parts, and hazards.
  Two notes were read from open pull requests, `R2-07-sync-and-latency.md` and `R2-08-save-states.md`;
  they are linked through the [roadmap][ph2] until they reach `main`, because the link check refuses a missing file.
  Outside sources, read on 2026-12-02 by tier under [ADR 0006][adr6] and the [register][reg]:
  open-tier code of RetroArch, Dolphin, PCSX2, ares, Mesen 2, MesenCE, TetaNES, jgenesis, melonDS, melonDS Android,
  Azahar, PPSSPP, and Lemuroid, pinned and described at the level of parts after reading the implementation;
  open-tier wikis (NESdev, SNESdev, Pan Docs, N64brew, TASVideos) and the FCEUX help;
  open-tier prose of Delta's FAQ and the Provenance documentation; walled prose of the Provenance changelog,
  the community Delta skin tutorial, and two `emuskins.com` pages, each read through the prose filter;
  makers' documentation from Apple, Google, Microsoft, the Linux kernel, and the W3C; the SDL wiki;
  crate documentation on docs.rs; and the GGPO guide, tier other.
  Sources not yet in the register were read as prose only
  (their licence and README), and the pull request proposes register lines for them.
  No reader session was used; every source needed was open tier or prose.
- Sources and limits.
  Refused or blocked (research log): the guard blocked commit look-ups in the unregistered repositories
  `libsdl-org/SDL`, `mdqinc/SDL_GameControllerDB`, and `Swordfish90/RadialGamePad`, so their READMEs and licences are
  cited on the default branch; GBATEK's touch-screen chapter returned HTTP 403; the Yabause wiki returned its main page
  for "SMPC", so Saturn peripherals rest only on [`R1-02`][r02-in]; libretro's autoconfiguration guide returned an error
  page.
  Closed or unopened paths, as code spans because a reader bound by ADR 0006 must not open them
  (a folder stands for its files):
  the GameInput documentation under `learn.microsoft.com/gaming/gdk`;
  Dolphin `Source/Core/Core/HW/WiimoteEmu/Encryption.*`
  (closed by [`R1-53`][r53-mov])
  and `Source/Core/Core/HW/SI/SI_DeviceAMBaseboard.*`
  (arcade baseboard, may hold security data);
  PCSX2's memory-card protocol file, closed by the register; mGBA `src/gba/sio/gbp.c`
  (may compare a logo bitmap);
  N64brew's `PIF-NUS` page (closed per [`R1-02`][r02-in]); `rileytestut/deltacore` and its wiki page on skins;
  `provenance-emu/skinkit`; the reference, schema, and editor pages of `emuskins.com`;
  and the skin downloads the tutorial links.
  Skipped inside open files under the hazard rule: melonDS `src/SPI.cpp` at `ff97252`, lines 61 to 273
  (the firmware flash device and the direct-boot setup of firmware user settings, system-software behaviour),
  so only lines 358 to 565 were read; Dolphin `Source/Core/Core/Movie.cpp` at `44a1e006`, lines 1400 to 1430,
  not displayed or read, around the range [`R1-53`][r53-mov] skipped;
  the settings and game-hash ranges near it were left unopened.
  No other hazard was met.
- How claims were checked: four evidence gatherers read the notes and the outside sources;
  this writer worked from their reports alone;
  three independent verifiers who saw only this note tested its claims against the sources it links;
  a fix pass applied the corrections.
  Nothing was built or run; every figure is a published one or calculated from one.

## Findings

### What the approved notes already record

- Area 13 of [`R1-90`][r90-areas] is input and peripherals: controllers, touch, motion, light guns, cameras,
  microphones, and accessories on cartridges.
  [`R1-92`][r92-stage] stages "Controller mapping; touch on phones" in the first release for the mobile class.
- The primers hold the hardware: the NES shift register, Four Score, Zapper, SNES auto-read,
  and Super Scope ([`R1-01`][r01-in]); Joybus through the PIF, the Saturn SMPC,
  and the PS1's shared serial bus ([`R1-02`][r02-in]); 3DS input buffers, GameCube polling, the Wii Remote, PS2 SIO2,
  and Maple ([`R1-03`][r03-in]); Switch report rates ([`R1-04`][r04-in]).
- The studies hold each emulator's input seam: libretro's abstract devices
  and poll-then-query model ([`R1-63`][r63-api]); mGBA's host-device interfaces for rumble, sensors,
  and an image source ([`R1-32`][r32-if]); melonDS and DeSmuME microphones, touch, lid, and Slot-2 devices
  ([`R1-34`][r34-parts], [`R1-35`][r35-state]);
  Azahar's input device factories ([`R1-36`][r36-core]);
  Dolphin's late poll ([`R1-53`][r53-pace]) and poll-order limit on movies ([`R1-53`][r53-mov]);
  BizHawk's lag frames and sub-frame cores ([`R1-64`][r64-time]); SameBoy's thread-input bug ([`R1-30`][r30-poor]);
  Delta's and Provenance's skins ([`R1-65`][r65-skin], [`R1-66`][r66-skin]).
  This note builds on them and does not repeat them.

### Device range: a long tail behind one standard pad

- The NESdev input-devices page lists 23 controller entries, from the standard pad to the Power Pad, Oeka Kids tablet,
  and Power Glove, plus 16 other I/O devices such as the data recorder and R.O.B.
  ([NESdev, "Input devices"][nesdev-inputs]; counted).
  Mesen 2 has 26 NES device files, and for the SNES a pad, mouse, multitap, Super Scope, and rumble pad
  ([Mesen 2 NES input folder][m2-nes-in]; counted from the listing).
- ares models, by folder, Famicom pad and Zapper; Super Famicom pad, Justifier, mouse, keypad, rumble pad, multitap,
  Super Scope, and Twin Tap; Mega Drive three- and six-button pads and mouse; PlayStation digital pad, DualShock,
  and memory card; N64 pad and mouse ([ares tree][ares-tree]; observed from five listings).
- Dolphin's GameCube serial devices include the pad, wheel, dance mat, keyboard, a linked Game Boy Advance,
  a pass-through for the official USB adapter, and the Triforce baseboard ([Dolphin `HW/SI`][dol-si]; listing).
  PCSX2 has DualShock, DualShock 2, guitar, Jogcon, Negcon, Pop'n pad, and "not connected"
  ([PCSX2 `SIO/Pad`][pcsx2-pad]; listing),
  and beside them multitap and memory-card folders ([PCSX2 `SIO`][pcsx2-sio]; listing).
- The N64 Joybus serves pads, a mouse, train and fishing controllers, Controller, Rumble, Transfer, and Bio Sensor Paks,
  a voice unit, and a keyboard, and the same protocol serves GameCube pads ([N64brew, "Joybus Protocol"][n64-joy]).
  On the Dreamcast one Maple device can offer several functions, as a VMU is memory card, screen, and clock at once
  ([Comstedt, "Maple Bus"][maple]; a lead, not relied on alone).
- Every multi-system emulator studied models the standard pad first and a subset of the rest (inference),
  and [`R1-92`][r92-class] calls cartridge sensors and peripherals a handheld concern.

### What a device presents to the game, and when

- The NES pad is a shift register: while the strobe bit is high it reloads and reads return A;
  after a latch each read returns one button in a fixed order, and after eight reads an official pad returns 1s.
  Undriven upper bits keep the last bus value, usually `0x40`, and some games depend on it
  ([NESdev, "Standard controller"][nesdev-std]).
- A read conflict with the NES sample channel (DPCM) can delete a pad bit and produce a spurious Right,
  so games re-read until two reads match; for the same reason a turbo pad must not toggle on each strobe,
  or such games hang (same page, "Turbo").
  The value a game sees therefore depends on the exact timing of the sample channel's reads (inference).
- SNES auto-read runs in the background for about the first three lines of vertical blank
  and reads 16 bits from each controller into the four registers `0x4218` to `0x421F`;
  a short window exists where blank has begun but reading has not ([SNESdev, "Controller reading"][sd-read]).
  A SNES mouse reports 32 bits with motion since the last read, so the rest needs manual reads;
  one clone needs at least 170 master cycles between bit reads ([SNESdev, "Mouse"][sd-mouse]).
  A host mouse's motion must therefore be summed between reads and clamped to the device's range (inference).
- On the Game Boy, writes to `0xFF00` select buttons or directions and a pressed line reads 0;
  Super Game Boy software uses the same register to send commands and read up to four pads
  ([Pan Docs, "Joypad Input"][pandocs]).
- The Mega Drive six-button pad steps through five report modes on rising edges of the `TH` line
  and returns to the first after 12150 68000 cycles without one, a count matched to a public-domain test program
  ([jgenesis `gamepad.rs`][jg-pad], L45-L58); at 7.6 MHz that is about 1.6 ms (calculated).
  When `TH` becomes an input, jgenesis lets it rise after 30 cycles,
  between one game needing it high within about 70 and another needing it low for about 15
  ([jgenesis `input.rs`][jg-in], L58-L71).
  Devices there are ticked by elapsed processor cycles (same file, L426-L431).
- Joybus bits take 4 µs, and the console stop bit 3 µs;
  every device answers an info command with a 2-byte identifier and a status byte,
  and "Official devices never reply to commands they do not support, causing a timeout"
  ([N64brew, "Joybus Protocol"][n64-joy]).
  The N64 stick counts optical encoder steps from zero, so its position is relative
  ([N64brew, "Controller"][n64-ctl]),
  and the reset command recentres it ([N64brew, "Joybus Protocol"][n64-joy], "Reset / Info").
- Dolphin's GameCube pad answers status, reset, poll, origin, and recalibrate commands,
  and packs analogue values in one of several layouts chosen by a mode the game sets.
  Hardware takes its origin from the stick at connection; Dolphin reports a centred origin by design
  ([Dolphin `SI_DeviceGCController.cpp`][dol-gc], L29-L36, L48-L105, L162-L225).
- ares runs the PS1 pad and memory card on one serial interface stepped by processor clocks:
  after each byte the device picks an acknowledge delay and the interface tells the scheduler its next event
  ([ares `io.cpp`][ares-io], L28, L39);
  the stepping counts that delay down, then a 68-clock pulse raises the interrupt
  ([ares `peripheral.cpp`][ares-per], L74-L144; [`peripheral.hpp`][ares-perh], L37).
  At 33.8688 MHz that pulse is about 2.0 µs (calculated; that the clock is the processor's is an inference).
  PCSX2's DualShock 2 keeps an analogue-light state, a lock flag, a motor mapping, and a choice of digital, analogue,
  or pressure replies, and in PS1 mode a digital pad stops acknowledging earlier
  ([PCSX2 `PadDualshock2.cpp`][pcsx2-ds2], L151-L155, L261-L276).
- melonDS puts the DS touch controller on the SPI bus beside the firmware flash and power manager;
  a control byte picks a 12-bit conversion of X, Y, or the microphone, each byte completes as a scheduled event,
  and a microphone conversion starts host capture on demand ([melonDS `SPI.cpp`][mel-spi], L386-L448, L543-L565).

### Light guns, pointers, and motion

- The NES Zapper reports light and trigger on two bits;
  test programs show light sensed for about 26 lines on white and 19 on dark grey,
  and the wiki models the sensor as charge that drains over several lines against a threshold
  ([NESdev, "Zapper"][nesdev-zap]).
  Games blank the screen and draw targets for a frame each (same page), so a gun needs the beam position (inference).
- Mesen 2 senses light when a pixel near the aim point, drawn this frame within 20 lines behind the beam,
  is above a brightness threshold ([Mesen 2 `Zapper.h`][m2-zap],
  L28-L92): a step in place of the wiki's decay (inference).
  Because the gun reads emulated pixels, host display lag and LCDs do not matter (inference).
- libretro carries guns as a base device with subclasses, such as the Super Scope and Justifier,
  so that a frontend can choose a suitable physical device for each; it reports an off-screen state
  ([`libretro.h`][lr-h], L105-L138, L441).
  Its pointer reports absolute coordinates from `-0x7FFF` to `0x7FFF` across the game image, with multi-touch by index
  (L262-L316), and its sensors give acceleration in g, rotation in rad/s, and light in lux (L6395-L6462).
- Dolphin's Wii Remote takes host groups for buttons, shake, IR pointer, tilt, swing,
  and a host accelerometer and gyroscope, and models the IR camera, speaker, MotionPlus, and extension bus inside
  ([Dolphin `WiimoteEmu.h`][dol-wii], L194-L207, L287-L348).
  With no host sensor, motion is synthesised from buttons and a pointer (inference from the comments, L200-L202).
- PCSX2 applies a circular stick dead zone and a modifier that scales face-button pressure
  ([PCSX2 `PadDualshock2.cpp`][pcsx2-ds2], L632-L720).

### Outputs, microphones, cameras, and accessories

- Outputs flow from core to host. libretro offers strong and weak motors per port, 0 to `0xFFFF` each
  ([`libretro.h`][lr-h], L6929-L6968);
  the DualShock 2's small motor is on or off and the large one variable
  ([PCSX2 `PadDualshock2.cpp`][pcsx2-ds2], L238-L258);
  GameCube rumble has stop, rumble, and hard stop
  ([Dolphin `SI_DeviceGCController.cpp`][dol-gc], L292-L312);
  N64 rumble is a Pak written by the accessory command ([N64brew, "Joybus Protocol"][n64-joy]).
- Microphones appear as a 1-bit level on the Famicom's second pad
  ([NESdev, "Standard controller"][nesdev-std]),
  a converter channel on the DS ([melonDS `SPI.cpp`][mel-spi]), the N64 voice unit
  ([N64brew, "Joybus Protocol"][n64-joy]),
  and a Dreamcast microphone plugged into a controller as a sub-peripheral
  ([Comstedt, "Maple Bus"][maple]; a lead).
  libretro has experimental microphone and camera interfaces ([`libretro.h`][lr-h], L1253, L2540-L2557).
- DeSmuME embeds microphone samples in movies ([`R1-35`][r35-state]) and labels generated noise unsafe
  for replay ([`R1-35`][r35-audio]): a live host source has to be recorded to replay (inference).
- Accessories share the controller bus: PS1 memory cards ride the pad's serial line
  ([ares `peripheral.cpp`][ares-per]);
  N64 Paks plug into the pad and share its accessory commands ([N64brew, "Joybus Protocol"][n64-joy]).
  The NES Four Score and the Famicom four-player adapter are wired differently,
  so a game written for one does not see the other ([TetaNES `input.rs`][tn-core-in], L80-L92).

### How emulators structure devices, and where state restore bites

- Mesen 2 gives every device a state that can be set from host input, from text, or from raw bytes,
  with read and write handling on the port addresses and serialisation
  ([Mesen 2 `BaseControlDevice.h`][m2-base], L22-L109; observed, and the header ties no form to a use).
  [`R1-61`][r61-mov] records that rewind, movies, and netplay all carry input logs;
  that device state kept as data per frame is what lets them share one seam is an inference.
- ares and jgenesis hold one device per port from a closed set, ticked by emulated cycles;
  jgenesis resets a port when its device type changes ([jgenesis `input.rs`][jg-in], L167, L184-L188).
- TetaNES learned that selecting the device already plugged in must change nothing, because each state restore,
  and rewind every frame, carries the adapter across, and an unconditional reset released held buttons.
  After a load it takes held buttons from the live controls and shift positions from the state;
  its states name devices by variant, so renaming one breaks old states
  ([TetaNES `input.rs`][tn-core-in], L143, L205, L410-L447).
- SameBoy's thread-pushed input once made a game see every button pressed ([`R1-30`][r30-poor]).
  With TetaNES's lost holds, both faults come from input state kept outside the snapshot rules (inference).

### Host input APIs

| Host | API read | Shape | Points that matter | Source |
|---|---|---|---|---|
| Desktop | SDL 3 | events and state | layout by position from a mapping; sensors at run time | [SDL wiki][sdl-gp] |
| Desktop, web | gilrs 0.11.2 | events and state | SDL mappings; no Android backend | [gilrs][gilrs] |
| Apple | Game Controller | state, handlers, queue | live-input queue; unmapped view; remaps | [Apple][apple-gc] |
| Android | InputDevice and events | events, batched | historical samples per event; flat range | [Android][and-gc] |
| Windows | XInput, WGI | state | four slots, fixed indices; WGI needs focus | [XInput][xinput]; [gilrs][gilrs] |
| Linux | evdev | events, timestamped | gamepad layout; overrun marker | [kernel][k-input] |
| Web | Gamepad API | state, timestamped | gesture before exposure; may trim buttons | [W3C][w3c-gp] |

- SDL 3 has a joystick layer of anonymous controls and a gamepad layer that reports controls by position
  once a mapping says how a device's raw controls correspond:
  "a gamepad tells you where a button or axis is on the device" ([SDL wiki, gamepad category][sdl-gp]).
  A mapping is a GUID, a name, and correspondences, and can be added at run time ([SDL, adding a mapping][sdl-map]).
  SDL 3 uses GameInput by default only on GDK platforms
  ([SDL, GameInput hint][sdl-gi]); HIDAPI drivers are on by default ([SDL, HIDAPI hint][sdl-hid]).
  Licence zlib ([SDL licence][sdl-lic]).
  SDL documents builds for iOS 11.0 and newer and for Android
  ([SDL iOS README][sdl-ios]; [Android README][sdl-and]); that it is written in C is from memory.
- The community database [SDL_GameControllerDB][sdl-db] holds one line per device, keyed by GUID and platform,
  mapped to the Xbox layout, under zlib. gilrs names it its main mapping source,
  and PCSX2 loads a controller database file from the user's folder or a bundled one
  ([PCSX2 `SDLInputSource.cpp`][pcsx2-sdl], L699-L711; observed); that this is the same database is an inference.
- gilrs gives one layout over the platform APIs, stable IDs for reconnected pads, and force feedback;
  its table shows input and hotplug on Linux, Windows, macOS, and the web, and no Android support;
  on Windows it uses Windows.Gaming.Input, which needs a focused window ([gilrs documentation][gilrs]).
  It lists no gyroscope or touchpad (inference from the page; confirmed in [`R4-06`][p406-gilrs]).
  TetaNES depends on gilrs 0.11 ([TetaNES `Cargo.toml`][tn-cargo],
  L54); jgenesis moved from SDL 2 to SDL 3 ([`R1-62`][r62]).
- Apple's framework covers PlayStation, Xbox, and other pads, keyboards, and mice through profiles that hide the layout
  ([Game Controller][apple-gc]);
  its live input buffers state snapshots in a queue of chosen depth
  and offers a view "without any system-level remapping" ([live input][apple-live]).
  Users remap controls in Settings, so Apple asks apps to show the remapped control ([Game Controller][apple-gc]).
- Android sends buttons as key events and sticks as motion events;
  one event carries the current position and the historical ones since the last, to be processed first
  ([controller input][and-gc]).
  The View reference warns that requesting unbuffered dispatch does not in general cut latency
  and can raise it ([View][and-view]).
- XInput serves up to four controllers at indices that follow the port and cannot be changed,
  read as state each frame with a packet number ([XInput][xinput]); Windows.Gaming.Input also compares readings
  ([input practices][wgi]).
  A tap that starts and ends between two reads 16.7 ms apart is never seen (calculated; inference).
- evdev passes kernel events to the program with timestamps
  ([kernel, input][k-input]);
  on overrun the kernel sends a drop marker and the client must re-query the device ([event codes][k-codes]).
  The kernel's gamepad specification fixes one layout and says user space must supply fixups
  for legacy drivers ([gamepad][k-pad]).
- The W3C Gamepad draft is a state model with a timestamp per update, normalised axes, and a "standard" mapping;
  pads appear only after a user gesture, and a browser may trim buttons and axes against fingerprinting
  ([Gamepad, 2026-11-19][w3c-gp], "Receiving inputs" and 14.1).
- USB polling at 125, 250, and 1000 Hz adds a mean wait of 4, 2, and 0.5 ms (calculated),
  and Linux sets the interval by a boot parameter ([kernel parameters][k-params]).
  No primary measurement of the latency each API adds was found in the pages read;
  `R2-07` holds the chain in "What cuts latency, link by link" ([roadmap][ph2]).

### Mapping layers in the studied frontends

- RetroArch has joypad drivers for Android, Linux, MFi, three SDL versions, udev, and XInput, among others
  ([`drivers_joypad`][ra-joyd]; observed in the listing).
  It scores a connected device against each autoconfiguration profile by name, vendor and product IDs,
  and physical port; numbers each hotplug so a late scan cannot overwrite a newer one;
  and lets a device reserve a player ([`task_autodetect.c`][ra-auto], L100-L107, L199-L212, L1232-L1243; observed).
  Its [profile repository][ra-joy] (MIT) keeps one profile per driver, so one pad needs a file for each (inference).
- RetroArch applies remaps, turbo, and hold at the poll; turbo has a period and duty cycle and counts input polls;
  a "Hotkey Enable" bind lets the command binds share pad buttons
  ([`input_driver.c`][ra-drv], L205-L222, L4411-L4579, L19099-L19114; observed),
  64 of them counting that bind ([`input_defines.h`][ra-def], L133-L208; counted).
- Dolphin joins backends for Win32 (DirectInput, Windows.Gaming.Input, XInput), Xlib, macOS, SDL, Android, evdev, pipes,
  a UDP motion client, and Steam Deck; a lock keeps the device list stable, and hotkeys are read on their own thread
  ([Dolphin `ControllerInterface.cpp`][dol-ci], L12-L45, L124-L158; observed).
- PCSX2 uses SDL 3 and turns on SDL's PS3 driver outside Windows,
  which a comment says gives pressure-sensitive buttons on Linux, and the Sixaxis driver on Windows,
  because no PS3 option there reaches every pressure axis
  ([PCSX2 `SDLInputSource.cpp`][pcsx2-sdl], L721-L730; observed); labels follow the pad type (same file, L27-L99).
  A standard layout does not carry per-button pressure (inference).
- ares binds up to three host inputs per control, an axis as either half,
  and stores a device identifier so a binding finds its pad again; it skips a hardware poll within 5 ms of the last
  ([ares `input.cpp`][ares-in], L18-L57, L656-L677; observed).
  It has 21 hotkeys ([ares `hotkeys.cpp`][ares-hk]; counted) and no turbo
  (searched that file, `input.cpp`, and `input.hpp` for "turbo").
- Mesen 2 reads Linux pads through libevdev on one thread per device, captures each axis's rest value at open,
  and sets the dead zone from it ([Mesen 2 `LinuxGameController.cpp`][m2-linux], L77-L150; observed). jgenesis records
  at connect which axes rest at an extreme, so triggers resting at -1 are not read as pressed
  ([jgenesis frontend `input.rs`][jg-front], L115-L245; observed); its default dead zone is 8000 of 32767
  ([jgenesis config `input.rs`][jg-cfg], L369), about 24 % (calculated).
- jgenesis turbo flips a button each frame, so it runs at half the frame rate
  (same file, L1185-L1215; calculated), and names pads by index, which can move after hotplug (inference).
  TetaNES names pads by the library's ID, else by vendor and product, else at random
  ([TetaNES frontend `input.rs`][tn-in], L640-L660; observed), so two identical pads share an identity (inference).
  Another Rust emulator's users had to remake input profiles twice ([`R1-67`][r67]).

### Touch layouts and skins

- Delta's skin is a ZIP renamed `.deltaskin` with images and one JSON description: identity, system,
  and representations keyed by device, screen shape, and orientation, each with artwork, a mapping size in points,
  touch padding beyond the artwork, button items, a 3 by 3 d-pad grid, a thumbstick,
  and screens as crops of the core's frame
  (community tutorial `noah978.gitbook.io/delta-docs/skins`; secondary, re-read today against its raw text;
  no link because the register walls it and it carries download links).
  The tutorial warns: "Be aware that the properties of Delta Skins may change over time."
  [`R1-65`][r65-skin] records the rest.
- Delta's [release notes][d-notes] show the format growing by device: iPad skins and Split View windows (1.6),
  skins for use with a controller (1.7), folding-phone poses and animated buttons (2.0).
  Rotation faults recur in 1.4.1, 1.6.2, and 2.0.2; that they come from image-per-orientation layouts is an inference.
- Provenance reads Delta's format, validates imports
  (missing files, unknown system, malformed JSON),
  and adds themes, animated backgrounds, keyboard overlays, and per-button haptics ([Provenance skins][pv-skins]).
  Its [changelog][pv-log] files several of these under an unreleased 3.4.0,
  and fixes hit areas about 34 points off on phones with a home indicator and skins mapped in pixels, not points
  (#3566, #3134; observed).
- Provenance's format 2.0 "describes the controller as a tree of screens, controls and artwork,
  and a compatible app lays that tree out for the screen in front of it", baked into a classic archive for older readers
  ([Skin Format 2.0][pv-2]).
  The walled `emuskins.com` overview says a skin lists required and optional features;
  a reader draws the classic bake when it lacks the format version or a required feature,
  and draws the skin without a part whose optional feature it lacks;
  its conversion notes advise anchoring to the safe area in place of canvas constants
  (prose filter; no link while walled).
- RetroArch overlays are packs of descriptors and images, data with artwork as Delta's skins are,
  with radial or rectangular hit shapes, reach beyond the image, separate portrait and landscape scaling,
  and up to 16 touches ([`input_overlay.h`][ra-ovl], L36-L57, L106-L125, L149-L156, L237-L250, L493-L512).
  The other Android ports studied store control positions as settings.
  PPSSPP stores positions as fractions of the screen with a scale, separately for each orientation
  ([PPSSPP `Config.h`][pp-cfg], L109-L157; [`GamepadEmu.cpp`][pp-gp], L851-L860).
  Dolphin and Azahar store absolute pixels per control with a portrait suffix and size buttons from the shorter side
  ([Dolphin `InputOverlay.kt`][dol-ovl], L1138-L1170, L1365-L1440; [Azahar `InputOverlay.kt`][az-ovl], L342-L347),
  so a stored layout does not follow a screen-size change (inference).
- melonDS Android keys layout variants by UI size, insets, orientation, folds, and displays
  ([`UILayoutVariant.kt`][mda-var], L6-L11), the closest Android analogue of Delta's traits (inference).
  Lemuroid computes layout from a description through RadialGamePad, with no per-device artwork
  ([Lemuroid README][lem]; [RadialGamePad][radial]; the absence of artwork is an inference).
- Apple's Touch Controller framework, from iOS 26, offers on-screen buttons, d-pads, sticks,
  and touchpads through the Game Controller framework
  ([Touch Controller][apple-tc]), and draws artwork the app supplies, as images or Metal textures ([`R3-02`][r302-fix]).

### Haptics and accessibility

- Haptics are mostly one switch: Delta ([settings][d-settings]), PPSSPP
  ([`Config.h`][pp-cfg], L573),
  Azahar's platform feedback ([Azahar `InputOverlay.kt`][az-ovl], L110-L112);
  Provenance adds per-button strength. melonDS Android vibrates 100 ms at a user strength
  where the device supports amplitude control, and otherwise for a time scaled by the strength, up to about 510 ms
  ([`TouchVibrator.kt`][mda-vib], L7-L33).
- Android's guidance: "Given the choice of buzzy haptics or no haptics for touch feedback, choose no haptics",
  and a keyclick should last 10 to 20 ms, using predefined constants
  ([haptics principles][and-hap]). melonDS Android's 100 ms pulse is five to ten times that length (calculated).
- Minimum targets: 44 by 44 pt for frequent game controls on Apple
  ([HIG, Game controls][apple-hig]);
  48 by 48 dp on Android ([accessibility][and-a11y]); 24 by 24 CSS pixels in WCAG 2.2
  ([SC 2.5.8][wcag]), web guidance used by analogy.
  Delta's mapping sizes are in points, so a padded hit frame can be checked against 44 pt (inference).
  No format read declares a minimum, and nothing read gives touch controls labels for screen readers
  (searched the Delta notes and FAQ, the Provenance pages, the tutorial, RetroArch's overlay header,
  and PPSSPP's config for accessibility, VoiceOver, TalkBack, and switch-control terms).

### Recording, the polling point, and lag

| Format | Unit of the input log | Start | Source |
|---|---|---|---|
| BizHawk `.bk2` | one line per frame | power-on or embedded state | [BK2 format][bk2] |
| Dolphin `.dtm` | one record per controller poll | boot or state | [Dolphin `Movie.h`][dol-mh] |
| MesenCE | one line per input sampling | power-on, with battery files, or state | [`MesenMovie.cpp`][mce-movie] |
| RetroArch replay | per frame: answers to queries | initial state, checkpoints | [`bsvmovie.c`][ra-bsv] |
| FCEUX `.fm2` | one record per frame | power-on unless a state | [FM2][fm2] |
| lsnes `.lsmv` | one line per sub-frame, grouped in frames | power-on or state | [LSMV][lsmv] |
| TetaNES replay | events stamped with a frame | whole console state | [`replay.rs`][tn-replay] |

- TASVideos requires that a movie replays for several people, that its format be published enough to parse,
  and that its start point be clear; for "polled or sub-frame
  (e.g. cycle-level) input" the exact duration goes in the metadata ([Emulator Requirements][tv-req], "Timing").
  It also asks for peripherals, resets, and power cycles recorded, a full movie in every state, and a lag counter
  ([Emulator Features][tv-feat]; observed).
- A frame-indexed log gives one value per control per frame; RetroArch answers every query in a frame from it
  ([`bsvmovie.c`][ra-bsv], L581-L609).
  A poll-indexed log can change within a frame,
  but Dolphin's comment says playback is "entirely dependent on the emulator polling the controllers in the same order
  done during recording" ([Dolphin `Movie.cpp`][dol-mc], L1122-L1123), so a fix that moves a poll breaks old movies
  (inference).
- BizHawk added sub-frame input as separate core variants from 2.3.2
  ([release history][bh-hist]); lsnes stores sub-frame lines inside frames ([LSMV][lsmv]).
  On the NES the game decides when the pad latches, and may latch more than once a frame,
  as games that re-poll until two reads match do ([NESdev][nesdev-std]),
  which only a poll-indexed or sub-frame log can capture (inference).
- MesenCE keeps the host sampling the pad apart from the game reading it:
  a poll counter advances on sampling and is in the save state, while a separate flag set on a game read decides lag,
  since "any frame where the input is read does not count as lag"
  ([`BaseControlManager.cpp`][mce-bcm], L135-L138, L155-L202).
  Two of its comments record first-frame bugs: one from where a state sits relative to the first frame's poll
  ([`MovieRecorder.cpp`][mce-rec], L222-L227),
  and one that skipped the first frame of movies recorded from power-on ([`MesenMovie.cpp`][mce-movie], L176-L181).
- Lag is defined per core: Dolphin counts a frame with no controller poll
  ([Dolphin `Movie.cpp`][dol-mc], L174-L186),
  BizHawk adds a GPU-frame option for the PlayStation and a separate count for the DS's second processor
  ([release history][bh-hist]). lsnes keeps poll counters in its states ([LSMV][lsmv]).
- Formats tied to code age badly: FCEUX stores two Zapper values internal to its implementation ([FM2][fm2]),
  TetaNES depends on the order of its event kinds
  ([`replay.rs`][tn-replay], L16-L27),
  and RetroArch's first replay version depended on query order ([`bsvmovie.c`][ra-bsv], L581-L609).

### What netplay needs from input

- GGPO synchronises input at the top of each frame, and the game must advance with the library's values, not the pad's
  ([GGPO guide][ggpo], L88-L89, L124); it counts time of day as input (L11).
  GGRS defaults to no input delay and a prediction window of 8, and requires a default input for "no input"
  ([GGRS SessionBuilder][ggrs-sb]; [GGRS Config][ggrs-cfg]).
- RetroArch's netplay assumes the core reads only pads and sticks ([netplay README][ra-net], L7).
  Mesen skips recording on run-ahead frames, and RetroArch does not embed a replay that lags by unconfirmed frames
  ([`BaseControlManager.cpp`][mce-bcm], L178-L182; [`bsvmovie.c`][ra-bsv], L1417-L1421).
- So a netplay layer needs a fixed-size, comparable input value per player per frame with a neutral value,
  every in-frame poll answered from it, and every non-pad input either inside it or excluded (inference);
  `R2-08` holds run-ahead and the determinism rules in "Run-ahead" and "What breaks determinism" ([roadmap][ph2]).

### Legal risks

- Skin artwork may copy console makers' marks and controller designs; an app that ships, hosts,
  or links a catalogue takes on that exposure, as Provenance's in-app catalogue and Delta's 2.0.2 download button do
  (inference from [Provenance skins][pv-skins] and the [release notes][d-notes]).
  Shipping only original default skins and an import path keeps Rustalgia out of hosting (inference).
- Delta's skins are handled in the closed framework `rileytestut/deltacore`
  (no link: closed),
  as [`R1-65`][r65-parts] infers from the README;
  an importer built from public descriptions reads a data format and copies no code (inference).
  The mapping database is zlib, so a source distribution keeps the notice,
  and an acknowledgement in the app is requested but not required
  ([SDL_GameControllerDB][sdl-db], licence); it holds identifiers and layouts, no firmware or game data (inference).

## Options and trade-offs

Options 1 and 2 are the device model in the core; 3 and 4 the host side; 5 and 6 touch layouts.

### 1. A fixed abstract pad per system

- **What:** each core exposes one pad layout, buttons and sticks, which the frontend fills each frame.
- **Costs:** guns, mice, multitaps, pressure, microphones, and accessories do not fit, so they become exceptions;
  timing windows inside a device, such as the six-button reset, still need a device model (inference).
- **Gains:** one fixed-size input value per frame, which netplay and movies want (inference);
  devices limited to pads and sticks, which RetroArch's netplay assumes ([netplay README][ra-net], L7).
- **Used by:** libretro's joypad class at its simplest ([`R1-63`][r63-api]), and RetroArch's netplay, above.

### 2. A typed device model per port

- **What:** each port holds one device from a closed set per system, with its own report,
  timing ticked by emulated cycles, and state inside the snapshot, fed by a recorded packet.
- **Costs:** more types and a mapping screen per device; device names enter save states and break when renamed
  ([TetaNES `input.rs`][tn-core-in]).
- **Gains:** covers the long tail as data; exact idle values and timing; one seam for movies, rewind, and netplay
  ([Mesen 2 `BaseControlDevice.h`][m2-base]).
- **Used by:** Mesen 2, ares, jgenesis, TetaNES, Dolphin, PCSX2.

### 3. SDL 3 for host input on every platform

- **What:** SDL's gamepad layer and mapping database on desktops and phones.
- **Costs:** a C dependency (from memory); on Apple, SDL sits above the system remap and live-input queue (inference);
  bindings needed from Rust.
- **Gains:** one mapping database and sensors ([SDL wiki][sdl-gp]), HIDAPI drivers
  ([SDL, HIDAPI hint][sdl-hid]),
  and pressure through the PS3 driver outside Windows ([PCSX2 `SDLInputSource.cpp`][pcsx2-sdl], L721-L730).
- **Used by:** PCSX2; ares for pads, whose joypad driver folder holds only an SDL driver
  ([ares `ruby/input/joypad`][ares-joy]; observed in the listing); jgenesis ([`R1-62`][r62]).

### 4. Platform APIs for host input

- **What:** Game Controller on Apple, InputDevice on Android, and on desktops gilrs or per-OS backends,
  still reading the SDL mapping format.
- **Costs:** one backend per host; gilrs has no Android support ([gilrs][gilrs]) and lists no gyroscope or touchpad
  (inference from the page).
- **Gains:** the live-input queue and unmapped view on Apple, historical samples on Android, and a Rust library, gilrs,
  on desktops.
- **Used by:** Delta and Provenance, by inference from their MFi, PlayStation, and Xbox support
  ([`R1-65`][r65-skin]; [`R1-66`][r66-ios]); Mesen 2; TetaNES through gilrs; Dolphin, beside an SDL backend.

### 5. A declarative touch-layout format of Rustalgia's own

- **What:** layouts as data: controls anchored to safe areas, positions as fractions, hit padding apart from art,
  variants keyed by size class, orientation, insets, folds, and displays, and a declared feature list.
- **Costs:** a format, a validator, and default skins to write and keep stable.
- **Gains:** new device shapes as data; validator checks for 44 pt and 48 dp targets and labels;
  no dependence on another app's unstable format.
- **Used by:** in parts, Provenance's format 2.0
  ([Skin Format 2.0][pv-2]) and melonDS Android ([`UILayoutVariant.kt`][mda-var]).

### 6. Importing another app's format as the native one

- **What:** adopt Delta's archive as Rustalgia's layout format, as Provenance did.
- **Costs:** handled in a closed framework ([`R1-65`][r65-parts]) and described by a third-party tutorial
  that says it may change; fixed canvases per device with recurring rotation and safe-area faults
  ([release notes][d-notes]; [changelog][pv-log]).
- **Gains:** an existing catalogue of skins on day one.
- **Used by:** Provenance ([`R1-66`][r66-skin]).

### Recommendation

Option 2 for the device model, with the standard pad of each system built first and other devices added on request;
it keeps option 1's benefit by giving each device a fixed-size recorded packet.
For host input, option 4 on iOS and Android,
where the shells are native and the platform queues keep sub-frame presses (inference),
and option 3 on desktops for its sensors, pressure path, and mapping database,
all behind one frontend layer of Rustalgia's own; [`R3-09`][ph3] and [`R4-06`][n406] confirm the library.
Option 5 for touch, with import of Delta skins considered later from public documentation,
as [`R1-65`][r65-imp] recommends; the owner decides.

## Implications for Rustalgia

- **The input packet at the core boundary**
  ([option 2](#2-a-typed-device-model-per-port); netplay findings):
  per player per frame, fixed size with a neutral value, carrying every external input
  (buttons, axes, pointer, light-gun aim, microphone and camera samples, resets, media changes),
  with room for sub-frame entries.
  This feeds [`R2-10`][ph2] and an ADR on the core contract.
- **Polling point as state** ([Recording](#recording-the-polling-point-and-lag)):
  each core declares where its machine samples input, keeps host sampling apart from game reads,
  derives lag from game reads, and saves the poll position; the first frame after power-on and after a load is tested.
  This feeds [`R2-10`][ph2] and the movie format of [`R2-08`][ph2].
- **Devices clocked by emulated time** that report their next event to the scheduler, with exact idle values
  ([What a device presents](#what-a-device-presents-to-the-game-and-when)); re-plugging the same device is a no-op.
  This feeds [`R2-10`][ph2] and [`R4-01`][n401].
- **The host input layer** ([Recommendation](#recommendation)): timestamped events drained when the core reads,
  device identity by GUID, name, and path, persisted player reservations, rest values at connect,
  turbo and hotkeys in the frontend counted in emulated frames, and a raw path for pressure and gyroscope.
  On iOS it reads the unmapped view and shows the system's labels.
  This feeds [`R3-02`][ph3] and [`R4-06`][n406].
- **Touch layouts** ([option 5](#5-a-declarative-touch-layout-format-of-rustalgias-own)): a format and validator,
  platform haptic constants with a global switch, and controls with screen-reader labels and minimum target sizes.
  This feeds [`R3-02`][ph3] and [`R3-11`][ph3].

## Open questions

- How much latency does each host input path add,
  and does SDL 3 lose sub-frame presses on iOS or Android compared with the native queues?
  No primary measurement was found in the pages read; a phase 5 spike can measure it, and none is in the roadmap yet,
  so it needs adding beside [`R5-06`][ph5].
- Does a step model of the NES light sensor reproduce the published Zapper measurements as well as a decay model?
  An accuracy study under [`R2-15`][ph2] can compare the two against the published test results,
  and [`R5-05`][ph5] can then run the public Zapper test programs against Rustalgia's model.

## Sources

Every outside source was read on 2026-12-02; a commit in an address fixes its version.
The approved notes were read at `main` commit `77258ce`.

- Notes of this repository: [`R1-90`][r90-areas], [`R1-92`][r92-stage], [`R1-01`][r01-in], [`R1-02`][r02-in],
  [`R1-03`][r03-in], [`R1-04`][r04-in], [`R1-30`][r30-poor], [`R1-32`][r32-if], [`R1-34`][r34-parts],
  [`R1-35`][r35-state], [`R1-36`][r36-core], [`R1-53`][r53-mov], [`R1-61`][r61-mov], [`R1-62`][r62], [`R1-63`][r63-api],
  [`R1-64`][r64-time], [`R1-65`][r65-skin], [`R1-66`][r66-skin], [`R1-67`][r67], and, from open pull requests,
  `R2-07` and `R2-08` ([roadmap][ph2]).
- Hardware wikis: NESdev [Input devices][nesdev-inputs]
  (revision 24498),
  [Standard controller][nesdev-std] (23466), [Zapper][nesdev-zap] (24469); SNESdev [Controller reading][sd-read] (1565),
  [Mouse][sd-mouse] (1239); [Pan Docs][pandocs]
  (source at `813c39d`);
  N64brew [Joybus Protocol][n64-joy] (5942), [Controller][n64-ctl] (1485); [Comstedt, Maple Bus][maple]
  (undated; a lead).
- Open-tier code, pinned: Mesen 2 [NES input][m2-nes-in], [`Zapper.h`][m2-zap], [`BaseControlDevice.h`][m2-base],
  [`LinuxGameController.cpp`][m2-linux]; MesenCE [`BaseControlManager.cpp`][mce-bcm], [`MovieRecorder.cpp`][mce-rec],
  [`MesenMovie.cpp`][mce-movie]; ares [tree][ares-tree], [`peripheral.cpp`][ares-per], [`peripheral.hpp`][ares-perh],
  [`io.cpp`][ares-io], [`input.cpp`][ares-in], [`hotkeys.cpp`][ares-hk], [`ruby/input/joypad`][ares-joy];
  jgenesis [`input.rs`][jg-in], [`gamepad.rs`][jg-pad], [frontend `input.rs`][jg-front], [config `input.rs`][jg-cfg];
  Dolphin [`HW/SI`][dol-si], [`SI_DeviceGCController.cpp`][dol-gc], [`WiimoteEmu.h`][dol-wii],
  [`ControllerInterface.cpp`][dol-ci], [`Movie.h`][dol-mh], [`Movie.cpp`][dol-mc], [`InputOverlay.kt`][dol-ovl];
  PCSX2 [`SIO`][pcsx2-sio], [`SIO/Pad`][pcsx2-pad], [`PadDualshock2.cpp`][pcsx2-ds2], [`SDLInputSource.cpp`][pcsx2-sdl];
  RetroArch [`libretro.h`][lr-h], [`task_autodetect.c`][ra-auto], [`drivers_joypad`][ra-joyd],
  [`input_driver.c`][ra-drv], [`input_defines.h`][ra-def], [`input_overlay.h`][ra-ovl], [`bsvmovie.c`][ra-bsv],
  [netplay README][ra-net]; TetaNES [core `input.rs`][tn-core-in], [frontend `input.rs`][tn-in],
  [`Cargo.toml`][tn-cargo], [`replay.rs`][tn-replay]; melonDS [`SPI.cpp`][mel-spi]; PPSSPP [`Config.h`][pp-cfg],
  [`GamepadEmu.cpp`][pp-gp]; Azahar [`InputOverlay.kt`][az-ovl]; melonDS Android [`UILayoutVariant.kt`][mda-var],
  [`TouchVibrator.kt`][mda-vib]; [Lemuroid README][lem].
- Recording and netplay: TASVideos [BK2 format][bk2]
  (last edited 2023-10-19),
  [Emulator Requirements][tv-req] (2026-07-15), [Emulator Features][tv-feat] (2026-05-23),
  [BizHawk release history][bh-hist] (2026-05-26), [LSMV][lsmv] (2022-01-01); [FCEUX FM2][fm2]
  (no version shown);
  [GGPO guide][ggpo] (pinned, tier other); GGRS 0.13.0 [SessionBuilder][ggrs-sb] and [Config][ggrs-cfg].
- Skins: Delta [release notes][d-notes]
  (to 2.0.2),
  [settings][d-settings]; Provenance [skins][pv-skins], [Skin Format 2.0][pv-2] (no revision shown), [changelog][pv-log]
  (walled, prose, pinned);
  walled prose not linked: `noah978.gitbook.io/delta-docs/skins`, `emuskins.com/format/`,
  `emuskins.com/format/migration.html`; [RadialGamePad][radial] (unregistered, prose, default branch).
- Host input, unregistered or prose: SDL [gamepad category][sdl-gp], [adding a mapping][sdl-map],
  [GameInput hint][sdl-gi], [HIDAPI hint][sdl-hid]
  (wiki undated),
  [SDL licence][sdl-lic], [iOS README][sdl-ios], [Android README][sdl-and], and [SDL_GameControllerDB][sdl-db]
  (default branch); [gilrs 0.11.2][gilrs]; [RetroArch joypad profiles][ra-joy] (default branch).
- Makers' documentation: Apple [Game Controller][apple-gc], [live input][apple-live], [Touch Controller][apple-tc],
  [HIG, Game controls][apple-hig] (change note 2025-06-09); Android [controller input][and-gc] (2026-11-23),
  [View][and-view] (2026-08-28), [haptics principles][and-hap] (2026-10-26), [accessibility][and-a11y] (2026-11-13);
  Microsoft [XInput][xinput] (2025-07-14), [input practices][wgi] (2017-11-20); Linux kernel 7.4.0-rc5 [input][k-input],
  [event codes][k-codes], [gamepad][k-pad], [parameters][k-params]; W3C [Gamepad][w3c-gp]
  (Working Draft 2026-11-19), [SC 2.5.8][wcag].

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph2]: ../../../roadmap/research.md#phase-2-cross-cutting-engineering
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r90-areas]: ../synthesis/R1-90-functional-area-map.md#the-functional-areas
[r92-stage]: ../synthesis/R1-92-feature-baseline.md#implications-for-rustalgia
[r92-class]: ../synthesis/R1-92-feature-baseline.md#features-common-in-one-class
[r01-in]: ../systems/overview/R1-01-primer-8-and-16-bit.md#timing-synchronisation-and-input
[r02-in]: ../systems/overview/R1-02-primer-32-and-64-bit.md#input-and-peripherals
[r03-in]: ../systems/overview/R1-03-primer-sixth-generation.md#input
[r04-in]: ../systems/overview/R1-04-primer-modern.md#timing-threading-and-input
[r30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[r32-if]: ../../emulators/nintendo/R1-32-mgba.md#the-boundary-between-core-and-frontend
[r34-parts]: ../../emulators/nintendo/R1-34-melonds.md#parts-and-the-boundary
[r35-state]: ../../emulators/nintendo/R1-35-desmume.md#how-state-is-saved
[r35-audio]: ../../emulators/nintendo/R1-35-desmume.md#how-audio-is-produced
[r36-core]: ../../emulators/nintendo/R1-36-azahar.md#core-and-frontend
[r53-mov]: ../../emulators/nintendo/R1-53-dolphin.md#save-states-movies-netplay-and-storage
[r53-pace]: ../../emulators/nintendo/R1-53-dolphin.md#audio-and-pacing
[r61-mov]: ../../emulators/multi-system/R1-61-mesen.md#save-states-rewind-movies-and-netplay
[r62]: ../../emulators/multi-system/R1-62-jgenesis.md#project-and-history
[r63-api]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-content-timing-video-audio-and-input
[r64-time]: ../../emulators/multi-system/R1-64-bizhawk.md#how-time-advances
[r65-skin]: ../../emulators/multi-system/R1-65-delta.md#controller-skins-and-input
[r65-imp]: ../../emulators/multi-system/R1-65-delta.md#implications-for-rustalgia
[r65-parts]: ../../emulators/multi-system/R1-65-delta.md#parts-and-the-core-boundary
[r66-skin]: ../../emulators/multi-system/R1-66-provenance.md#skins-controllers-and-play-with-others
[r66-ios]: ../../emulators/multi-system/R1-66-provenance.md#what-ios-and-tvos-impose
[r67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[nesdev-inputs]: https://www.nesdev.org/w/index.php?title=Input_devices&oldid=24498
[nesdev-std]: https://www.nesdev.org/w/index.php?title=Standard_controller&oldid=23466
[nesdev-zap]: https://www.nesdev.org/w/index.php?title=Zapper&oldid=24469
[sd-read]: https://snes.nesdev.org/w/index.php?title=Controller_reading&oldid=1565
[sd-mouse]: https://snes.nesdev.org/w/index.php?title=Mouse&oldid=1239
[pandocs]: https://gbdev.io/pandocs/Joypad_Input.html
[n64-joy]: https://n64brew.dev/w/index.php?title=Joybus_Protocol&oldid=5942
[n64-ctl]: https://n64brew.dev/w/index.php?title=Controller&oldid=1485
[maple]: http://mc.pp.se/dc/maplebus.html
[m2-nes-in]: https://github.com/SourMesen/Mesen2/tree/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Core/NES/Input
[m2-zap]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Core/NES/Input/Zapper.h
[m2-base]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Core/Shared/BaseControlDevice.h
[m2-linux]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/Linux/LinuxGameController.cpp
[mce-bcm]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/BaseControlManager.cpp
[mce-rec]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Movies/MovieRecorder.cpp
[mce-movie]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Movies/MesenMovie.cpp
[ares-tree]: https://github.com/ares-emulator/ares/tree/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares
[ares-per]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/peripheral/peripheral.cpp
[ares-perh]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/peripheral/peripheral.hpp
[ares-io]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ares/ps1/peripheral/io.cpp
[ares-in]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/input/input.cpp
[ares-hk]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/input/hotkeys.cpp
[ares-joy]: https://github.com/ares-emulator/ares/tree/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ruby/input/joypad
[jg-in]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/input.rs
[jg-pad]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/backend/genesis-core/src/input/gamepad.rs
[jg-front]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-driver/src/input.rs
[jg-cfg]: https://github.com/jsgroth/jgenesis/blob/4f2019251b3391d196d13f3a6b905dc73e8b6edf/frontend/jgenesis-native-config/src/input.rs
[dol-si]: https://github.com/dolphin-emu/dolphin/tree/c241bf33a3fcb8d675e05b45fca3cf0293fe373a/Source/Core/Core/HW/SI
[dol-gc]: https://github.com/dolphin-emu/dolphin/blob/c241bf33a3fcb8d675e05b45fca3cf0293fe373a/Source/Core/Core/HW/SI/SI_DeviceGCController.cpp
[dol-wii]: https://github.com/dolphin-emu/dolphin/blob/c241bf33a3fcb8d675e05b45fca3cf0293fe373a/Source/Core/Core/HW/WiimoteEmu/WiimoteEmu.h
[dol-ci]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/InputCommon/ControllerInterface/ControllerInterface.cpp
[dol-mh]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Movie.h
[dol-mc]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Movie.cpp
[dol-ovl]: https://github.com/dolphin-emu/dolphin/blob/c241bf33a3fcb8d675e05b45fca3cf0293fe373a/Source/Android/app/src/main/java/org/dolphinemu/dolphinemu/overlay/InputOverlay.kt
[pcsx2-sio]: https://github.com/PCSX2/pcsx2/tree/3428caf4004baaba2563d28d4e48b17d87877d3a/pcsx2/SIO
[pcsx2-pad]: https://github.com/PCSX2/pcsx2/tree/3428caf4004baaba2563d28d4e48b17d87877d3a/pcsx2/SIO/Pad
[pcsx2-ds2]: https://github.com/PCSX2/pcsx2/blob/3428caf4004baaba2563d28d4e48b17d87877d3a/pcsx2/SIO/Pad/PadDualshock2.cpp
[pcsx2-sdl]: https://github.com/PCSX2/pcsx2/blob/c8e5f56927539da604448e300e6f8ccba30c7514/pcsx2/Input/SDLInputSource.cpp
[lr-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[ra-auto]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/tasks/task_autodetect.c
[ra-joyd]: https://github.com/libretro/RetroArch/tree/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/drivers_joypad
[ra-drv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/input_driver.c
[ra-def]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/input_defines.h
[ra-ovl]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/input_overlay.h
[ra-bsv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/bsv/bsvmovie.c
[ra-net]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/network/netplay/README
[ra-joy]: https://github.com/libretro/retroarch-joypad-autoconfig
[tn-core-in]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/input.rs
[tn-in]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/input.rs
[tn-cargo]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/Cargo.toml
[tn-replay]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes/src/nes/emulation/replay.rs
[mel-spi]: https://github.com/melonDS-emu/melonDS/blob/ff972523f8a70e877dd054439876c3c8c6b79197/src/SPI.cpp
[pp-cfg]: https://github.com/hrydgard/ppsspp/blob/6f6efc02e5b3b95c58a5c62eff3169ad4d5f7d68/Core/Config.h
[pp-gp]: https://github.com/hrydgard/ppsspp/blob/6f6efc02e5b3b95c58a5c62eff3169ad4d5f7d68/UI/GamepadEmu.cpp
[az-ovl]: https://github.com/azahar-emu/azahar/blob/785aceab688603f54b561338141b19516d680067/src/android/app/src/main/java/org/citra/citra_emu/overlay/InputOverlay.kt
[mda-var]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/app/src/main/java/me/magnum/melonds/domain/model/layout/UILayoutVariant.kt
[mda-vib]: https://github.com/rafaelvcaetano/melonDS-android/blob/909647ba95ce903797e0112fedae570732bfd9cc/app/src/main/java/me/magnum/melonds/common/vibration/TouchVibrator.kt
[lem]: https://github.com/Swordfish90/Lemuroid/blob/3625bc121d5d79fd4b80ce930fb0f3236c9334e8/README.md
[radial]: https://github.com/Swordfish90/RadialGamePad
[bk2]: https://tasvideos.org/Bizhawk/BK2Format
[tv-req]: https://tasvideos.org/EmulatorResources/Requirements
[tv-feat]: https://tasvideos.org/EmulatorResources/Features
[bh-hist]: https://tasvideos.org/Bizhawk/PreviousReleaseHistory
[lsmv]: https://tasvideos.org/EmulatorResources/Lsnes/LSMV
[fm2]: https://fceux.com/web/FM2.html
[ggpo]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/doc/DeveloperGuide.md
[ggrs-sb]: https://docs.rs/ggrs/0.13.0/ggrs/struct.SessionBuilder.html
[ggrs-cfg]: https://docs.rs/ggrs/0.13.0/ggrs/trait.Config.html
[d-notes]: https://faq.deltaemulator.com/release-notes
[d-settings]: https://faq.deltaemulator.com/getting-started/settings
[pv-skins]: https://wiki.provenance-emu.com/using-provenance/skins-guide
[pv-2]: https://wiki.provenance-emu.com/using-provenance/skins-guide/skin-format-2
[pv-log]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/CHANGELOG.md
[sdl-gp]: https://wiki.libsdl.org/SDL3/CategoryGamepad
[sdl-map]: https://wiki.libsdl.org/SDL3/SDL_AddGamepadMapping
[sdl-gi]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_GAMEINPUT
[sdl-hid]: https://wiki.libsdl.org/SDL3/SDL_HINT_JOYSTICK_HIDAPI
[sdl-lic]: https://github.com/libsdl-org/SDL
[sdl-ios]: https://github.com/libsdl-org/SDL/blob/main/docs/README-ios.md
[sdl-and]: https://github.com/libsdl-org/SDL/blob/main/docs/README-android.md
[sdl-db]: https://github.com/mdqinc/SDL_GameControllerDB
[gilrs]: https://docs.rs/gilrs/0.11.2/gilrs/
[apple-gc]: https://developer.apple.com/documentation/gamecontroller
[apple-live]: https://developer.apple.com/documentation/gamecontroller/gccontrollerliveinput
[apple-tc]: https://developer.apple.com/documentation/touchcontroller
[apple-hig]: https://developer.apple.com/design/human-interface-guidelines/game-controls
[and-gc]: https://developer.android.com/develop/ui/views/touch-and-input/game-controllers/controller-input
[and-view]: https://developer.android.com/reference/android/view/View
[and-hap]: https://developer.android.com/develop/ui/views/haptics/haptics-principles
[and-a11y]: https://developer.android.com/guide/topics/ui/accessibility/apps
[xinput]: https://learn.microsoft.com/en-us/windows/win32/xinput/getting-started-with-xinput
[wgi]: https://learn.microsoft.com/en-us/windows/uwp/gaming/input-practices-for-games
[k-input]: https://docs.kernel.org/input/input.html
[k-codes]: https://docs.kernel.org/input/event-codes.html
[k-pad]: https://docs.kernel.org/input/gamepad.html
[k-params]: https://docs.kernel.org/admin-guide/kernel-parameters.html
[w3c-gp]: https://www.w3.org/TR/2026/WD-gamepad-20261119/
[wcag]: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
[r302-fix]: ../hosts/R3-02-ios-platform.md#corrections-to-approved-notes
[n401]: ../rust-stack/R4-01-rust-core-architecture.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[p406-gilrs]: ../rust-stack/R4-06-audio-windowing-input.md#input-gilrs-sdl-3-and-the-mapping-file
