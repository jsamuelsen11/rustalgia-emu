---
title: "Linux: display, audio, input, packaging, and handheld devices"
roadmap_item: R3-07
status: approved
date: 2026-12-04
---

# Linux: display, audio, input, packaging, and handheld devices

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [What the approved notes already settle](#what-the-approved-notes-already-settle)
  - [Wayland is now the default session](#wayland-is-now-the-default-session)
  - [Wayland protocols and which compositors carry them](#wayland-protocols-and-which-compositors-carry-them)
  - [GPU drivers and present timing](#gpu-drivers-and-present-timing)
  - [Audio: PipeWire in front of every older interface](#audio-pipewire-in-front-of-every-older-interface)
  - [What winit, SDL 3, wgpu, and cpal cover on Linux](#what-winit-sdl-3-wgpu-and-cpal-cover-on-linux)
  - [Controllers: device nodes, permissions, and two paths to a pad](#controllers-device-nodes-permissions-and-two-paths-to-a-pad)
  - [Steam Input and handheld input daemons](#steam-input-and-handheld-input-daemons)
  - [Flathub as the studied emulators use it](#flathub-as-the-studied-emulators-use-it)
  - [Flathub's rules and the Flatpak sandbox](#flathubs-rules-and-the-flatpak-sandbox)
  - [AppImage, Snap, and distribution packages](#appimage-snap-and-distribution-packages)
  - [Steam Deck, SteamOS, and gamescope](#steam-deck-steamos-and-gamescope)
  - [ARM Linux handhelds and their distributions](#arm-linux-handhelds-and-their-distributions)
  - [Legal and policy risks](#legal-and-policy-risks)
- [Options and trade-offs](#options-and-trade-offs)
  - [1. Flatpak on Flathub first](#1-flatpak-on-flathub-first)
  - [2. AppImage](#2-appimage)
  - [3. Distribution packages by others](#3-distribution-packages-by-others)
  - [4. A build for ARM handheld distributions](#4-a-build-for-arm-handheld-distributions)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks what Linux offers and demands of an emulator frontend, and how Rustalgia should package and support it,
handheld devices included.

Linux offers a Wayland-first desktop, Vulkan drivers that now report present timing,
one audio server in front of every older audio interface, and two kernel paths to a game controller,
and it demands that a program cope with uneven compositors, sandboxed files and devices,
and Steam's layer between the pad and the game.
The evidence favours, for the owner to decide: native Wayland with an X11 fallback,
wgpu on Vulkan with a GLES 3 path for cheap ARM devices, PipeWire for sound, SDL 3 for controllers,
a Flatpak submitted to Flathub by the project as the main package with an AppImage beside it, and two handheld targets:
SteamOS-class x86-64 devices and an aarch64 build for the ARM handheld distributions.

Handheld PCs are now a main Linux audience,
giving 47 to 71% of last month's Flathub installs for five of the six studied emulators,
and in Game Mode an emulator is one full-screen client of gamescope behind Steam Input's virtual Xbox pad,
where popups and a pad read only through the Xbox layout fail.
The ARM handheld floor is four small cores and a Mali-G31 GPU with GLES 3.1 on vendor kernels,
reached by being built into each distribution as a standalone program or a libretro core.

## Scope

- Question: what does Linux offer and demand of an emulator frontend, and how should Rustalgia package and support it,
  handheld devices included?
- Covered: display servers and Wayland protocols, GPU drivers and present timing, audio servers,
  controller access and Steam Input, Flatpak, AppImage, Snap, and distribution packages,
  the Steam Deck and other SteamOS-class devices, and ARM Linux handhelds and their distributions.
  Left to [`R3-09`][r309-req] and, on the [roadmap][ph3], `R3-12`, `R4-05`, `R4-06`, `R4-11`, and `R4-12`.
  This note is not legal advice; its legal points are recorded as risks.
- Sources and checks: approved notes, listed under [Sources](#sources), are built on by link and not checked again.
  Outside sources were read on 2026-12-04 under [ADR 0006][adr6] and the [register][reg],
  tier by tier as [Sources](#sources) groups them; walled and closed sources as prose only, with no reader session.
  Nothing was built or run; every figure is a published one or a calculation from one.
- Versions: each source's version, commit, or page date is given under [Sources](#sources).
- Not examined: every path the register closes in the open repositories read.
  Skipped under the hazard rule: the RetroArch Flatpak's libretro database module
  (content hash data);
  the "Supported Bios Files" tables in the DuckStation sections of ROCKNIX's device pages
  `rocknix.org/devices/anbernic/rg35xx-plus/` and `rocknix.org/devices/anbernic/rg353pmvvs/`, so neither page is relied
  on; every page under `rocknix.org/systems/`, which ROCKNIX's FAQ says lists required files per system; ROCKNIX's
  `documentation/PER_DEVICE_DOCUMENTATION` folder; muOS's BIOS Checker, Cheats, Torrents, and Catalogue pages; and
  Knulli's Cheats and Firmware Extraction pages, seen only in its menu.
  None of these is linked, because a reader must not open them.
  Blocked or unreadable (research log): the guard refused metadata for eight unregistered repositories,
  ArkOS's releases and wiki, and two flatpak-builder-tools files; three sites load by script.

## Findings

### What the approved notes already settle

The desktop band on Linux is one Rust frontend over Rust crates or SDL 3,
with the portals as the desktop-neutral route to files and inhibition ([`R3-09`][r309-req]).
Graphics go through wgpu ([`R2-05`][r205-rec]); desktop input through SDL 3,
which [`R2-13`][r213-rec] recommends for its sensors, pressure path, and mapping database;
the audio library is chosen by what it reports ([`R2-06`][r206-impl]).
[`R2-07`][r207-hosts] records the Vulkan present modes and the Wayland timing protocols,
and left open which compositors ship the staging protocols and which drivers support present timing;
both are answered below.
[`R3-10`][r310-makers] records Valve's Deck Verified rules for controller navigation and text size.
[`R1-92`][r92-hosts] records that ares leaves Linux to packagers, that RetroArch's Steam build has no core updater,
and that Dolphin left Steam in 2023; the Dolphin survey,
that Dolphin offers no Linux builds on its website ([`R1-17`][r117-dolphin]).

### Wayland is now the default session

The two largest desktops now default to Wayland-only sessions.
GNOME 49 (2025-09-17) states: "Support for a dedicated X11 session has been disabled by default in GNOME 49."
X11 support stays a build option ([GNOME 49 developers][gnome49-dev], "Disabled X11 Session").
Fedora 43 removed the GNOME X11 packages and moved their users to Wayland
([Fedora change][fedora-wl]),
and Ubuntu runs its desktop only on Wayland since 25.10, a change that Ubuntu 26.04 LTS (2026-04-23) carries,
with X11 programs served by XWayland ([Ubuntu 26.04 summary][ubuntu-lts], "Wayland session").
KDE Plasma 6.8 (2026-10-14) says "support for starting X11 sessions in Plasma is being retired",
while single X11 programs keep working through XWayland ([Plasma 6.8][kde68], "Wayland").
XWayland is a complete X server that acts as a Wayland client ([Wayland book][xwayland]).
So an X11-only program still runs on these desktops, but as a guest of the compositor (inference).

GNOME 50 (2026-03-18) turns variable refresh rate and fractional scaling on by default
and supports version 2 of the Wayland colour-management protocol ([GNOME 50][gnome50]; observed).
Plasma 6.8 makes triple buffering the default on NVIDIA GPUs ([Plasma 6.8][kde68]; observed).
Which smaller desktops still default to X11 was not checked against their own notes.

### Wayland protocols and which compositors carry them

What an emulator needs from the compositor lives in optional protocols.
The table gives the highest version of each that each compositor supports
("x" for none),
from the "Compositor Support" section of each protocol's page on Wayland Explorer,
which names among others Mutter 51 (GNOME), KWin 6.7 (KDE), Sway 1.11, GameScope 3.17.0, and Muffin 6.7.4 (Cinnamon).

| Protocol (status) | Mutter | KWin | Sway | Hyprland | COSMIC | niri | GameScope | Weston | Muffin |
|---|---|---|---|---|---|---|---|---|---|
| [presentation-time][wl-pres] (stable) | 2 | 2 | 2 | 2 | 2 | 2 | 1 | 2 | x |
| [fifo-v1][wl-fifo] (staging) | 1 | 1 | x | 1 | x | x | x | 1 | x |
| [commit-timing-v1][wl-commit] (staging) | 1 | x | x | 1 | x | x | x | 1 | x |
| [tearing-control-v1][wl-tear] (staging) | x | 1 | 1 | 1 | x | x | x | 1 | x |
| [fractional-scale-v1][wl-frac] (staging) | 1 | 1 | 1 | 1 | 1 | 1 | x | x | x |
| [idle-inhibit][wl-idle] (unstable) | 1 | 1 | 1 | 1 | 1 | 1 | x | x | 1 |
| [linux-drm-syncobj-v1][wl-sync] (staging) | 1 | 1 | 1 | 1 | 1 | x | 1 | x | x |
| [xdg-decoration][wl-deco] (unstable) | x | 2 | 1 | 2 | 1 | 1 | x | x | x |
| [color-management-v1][wl-color] (staging) | 2 | 2 | x | 3 | x | x | x | x | x |

Read across, the table says (inference): presentation feedback, which tells a program when a frame reached the screen,
is on every major compositor but Muffin (Cinnamon); the compositor-side FIFO is on GNOME and KDE but not Sway, COSMIC,
or niri, and a target time only on GNOME among the two large desktops; GNOME offers no tearing control;
GNOME offers no server-side decorations, so a program draws its own frame there; and GameScope,
the Steam Deck's compositor, carries none of FIFO, commit timing, tearing control, or fractional scale.
The tearing-control text says a client presenting through EGL or Vulkan should not use the protocol itself,
since the graphics API is likely to use it internally ([tearing-control-v1][wl-tear]);
so a wgpu program gets tearing only if the driver's window-system layer asks for it (inference).
Idle inhibition matters because a game played by controller sends no keyboard or mouse input
and the screen would otherwise blank (inference).

### GPU drivers and present timing

Mesa covers Intel, AMD, NVIDIA from Maxwell on through NVK, Qualcomm Adreno through Freedreno, Broadcom VideoCore,
ARM Mali through Lima and Panfrost, and Vivante, with LLVMpipe in software
([Mesa platforms][mesa-sys]; observed), and 26.3.0 (2026-11-09) implements Vulkan 1.4 ([Mesa 26.3.0][mesa-263]).
`VK_EXT_present_timing` arrived in Mesa 26.1.0 (2026-05-06) on RADV, NVK, Turnip
(Adreno's Vulkan driver),
ANV, Honeykrisp, and panvk, and 26.2.0 (2026-08-05) added it on X11
([Mesa 26.1.0][mesa-261]; [Mesa 26.2.0][mesa-262], "New features").
On Wayland, Mesa 24.3.0 (2024-11-21) lists changes by which its Vulkan window-system layer uses the FIFO protocol
for FIFO mode and paces frames with commit timing
([Mesa 24.3.0][mesa-243]; observed),
and 25.0.0 (2025-02-19) lists commit timing used only alongside presentation time,
no fallback to the older throttling under FIFO, and FIFO-to-mailbox switches handled
([Mesa 25.0.0][mesa-250]; observed).
So on Mesa a Vulkan program in FIFO mode uses the compositor's FIFO and timing protocols where they exist (inference).

NVIDIA's newest Linux driver is 620.73.04 ([latest][nv-latest]).
Its README says explicit synchronisation on Wayland uses DRM sync objects and needs kernel 6.8 or newer,
and that without the framebuffer module option two drivers can claim the display, giving a black screen or flicker
([Wayland known issues][nv-wayland]; observed).
NVIDIA recommends its open kernel modules, and "Blackwell and later are only supported by the open kernel modules"
([open kernel modules][nv-open]);
the proprietary flavour starts at Turing, so older NVIDIA cards need an older branch or Nouveau and NVK
(inference; which branch serves Maxwell and Pascal was not checked).
NVIDIA's Vulkan page lists `VK_EXT_present_timing` in Linux beta 580.94.10 (2025-11-14),
with a later fix for inconsistent present times on Wayland
([Vulkan driver support][nv-vk]; observed); whether it reached a general release was not checked.
So present timing exists in Vulkan on both Mesa and NVIDIA in 2026 (inference),
which closes the gap [`R2-07`][r207-hosts] left for the open drivers and NVIDIA's betas.

### Audio: PipeWire in front of every older interface

PipeWire 1.6.12 opens ALSA devices like any ALSA client, offers a virtual ALSA device to programs that use ALSA,
serves JACK clients through its own JACK libraries, and leaves policy to a session manager, WirePlumber
([PipeWire overview][pw-overview]; observed).
Its `pipewire-pulse` daemon is "a drop-in replacement for the PulseAudio daemon" ([pipewire-pulse][pw-pulse]),
so a program written for PulseAudio runs unchanged (inference).
The default clock is 48,000 Hz with a quantum from 32 to 8,192 frames and 1,024 by default
([pipewire.conf][pw-conf]; observed), that is 0.67 ms, 21.3 ms, and 170.7 ms (calculated).
A client's latency request is a suggestion that the graph meets or betters unless it is forced higher
([pipewire-props][pw-props], node properties; observed),
so the whole graph runs at the smallest request in force,
and an emulator asking for a small quantum shortens every other program's period too (inference).

cpal's README warns: "When PipeWire or PulseAudio is running, it holds the ALSA `default` device exclusively."
A second stream on it fails as busy, and the default buffer can be anything from one quantum to a far deeper one
([cpal README][cpal-readme], lines 169 to 179).
In a Flatpak, sound goes through the `pulseaudio` socket, and the page names no separate PipeWire audio socket
([Flatpak permissions][fp-perm]; searched for "pipewire").

### What winit, SDL 3, wgpu, and cpal cover on Linux

| Library | Linux coverage | Gaps for an emulator |
|---|---|---|
| winit 0.30.13 | X11 and Wayland, Wayland loaded at run time, own decorations | no idle, timing, or gamepad support |
| SDL 3.4.22 | Wayland first, X11, KMSDRM; PipeWire, PulseAudio, ALSA, JACK | Wayland limits listed in its README |
| wgpu 31.0.1 | Vulkan first-class, GLES 3.0 "Downlevel/Best Effort" | no present timing, no immediate mode on Wayland |
| cpal 0.18.2 | ALSA default; PipeWire, PulseAudio, JACK as features | ALSA `default` busy under a server |

Sources, row by row. winit builds both back ends by default and draws client-side decorations
([winit Cargo.toml][winit-cargo], lines 59 to 74; observed);
its features table gives no gamepad events and no raw device events on Wayland
([FEATURES.md][winit-feat], lines 174 to 240; observed);
and its Wayland helper folder holds no module for presentation time, FIFO, commit timing, tearing, or idle inhibition
([listing][winit-types]; observed, other folders not searched).
SDL 3.4.22 says Wayland "is favored over X11 by default in SDL3" and lists the limits a program accepts there:
decorations from libdecor on GNOME, no window positioning, no global cursor position, no minimise events
([README-wayland][sdl-wayland], lines 1 to 60; observed).
In its code the favoured Wayland back end is chosen only when the compositor offers `fifo-v1`;
otherwise SDL logs that it falls back to XWayland for GPU performance, unless the user names the Wayland driver
([SDL Wayland video][sdl-wlvideo], lines 523 to 547 and 578 to 590; observed).
To suspend the screensaver it asks the desktop over D-Bus first
and otherwise inhibits idle through the Wayland protocol on each window
([SDL Wayland window][sdl-wlwin], lines 3279 to 3314; observed).
Release 3.4.22 bundles the idle-inhibit, fractional-scale, and colour-management protocols but not presentation time,
FIFO, commit timing, or tearing control
([protocol folder][sdl-protocols]; observed);
SDL's development branch at `c77564f`, after 3.4.22, adds presentation time, FIFO, and commit timing
([later protocol folder][sdl-protocols-dev]; observed).
So SDL 3.4.22 leaves Wayland frame timing to the graphics driver, and picks XWayland on Sway, COSMIC, niri,
and GameScope, which lack `fifo-v1` in the table above (inference).
By default SDL links only against glibc and loads the rest at run time
([README-linux][sdl-linux], lines 1 to 8),
trying PipeWire first where it looks ready, then PulseAudio, then ALSA and others
([SDL_audio.c][sdl-audio], lines 28 to 78; [SDL_pipewire.c][sdl-pw]; observed, described at the level of parts).
wgpu rates Vulkan first-class on Linux
([wgpu README][wgpu-readme], lines 68 to 79),
lists immediate presents on "Most platforms except older DX12 and Wayland",
and has no present-timing mode ([PresentMode][wgpu-mode]). cpal's PipeWire back end, a feature in 0.18.2
([cpal record][cr-cpal]; observed), needs PipeWire 0.3.53 or later ([cpal README][cpal-readme], lines 19 to 72).

So on Wayland through wgpu the lowest-latency choices are mailbox or a short FIFO, presentation feedback is not exposed,
frame timing is left to the driver, and idle inhibition comes from SDL 3 or, with winit, from the frontend (inference).

### Controllers: device nodes, permissions, and two paths to a pad

A pad appears as one or more event nodes under `/dev/input` ([force feedback][k-ff]; observed).
It may also have a raw HID node, which udev creates and which programs are told to find through libudev
([HIDRAW][k-hidraw], Linux 7.4.0-rc5 documentation).
logind grants the user of an active seat access to the seat's device nodes, but only for certain device classes
([Multiseat][multiseat], "Uses"; [systemd-logind][logind], systemd 262; observed),
and a udev rule adds a device to that access with the `uaccess` tag, as the Dolphin wiki tells GameCube adapter users
([Dolphin wiki][dw-adapter], "Linux", revision 195990; observed).
That the stock systemd rules already tag joystick nodes is
(from memory);
gilrs reports the outcome: most distributions give access, otherwise a udev rule is needed
([gilrs][gilrs], "Platform specific notes").
SDL's README answers a permission error with a sample rule that makes the node world-writable
([README-linux][sdl-linux], lines 58 to 104; observed),
which would widen access for every local user (inference; a risk).
Rumble needs write access too (the force-feedback page; observed).

One pad is often several nodes.
The kernel puts an accelerometer and gyroscope on a node of their own
([event codes][k-codes]; observed);
Dolphin joins nodes that share a unique ID and physical path,
and filters out power buttons and webcams by a loose count of axes and buttons
([Dolphin evdev][do-evdev], lines 248 to 300 and 620 to 646; observed);
RetroArch keeps a pad's motion, touchpad, and raw HID siblings, reading DualShock 3 pressures from the raw node
([RetroArch udev driver][ra-udev], lines 127 to 160 and 1186 to 1230; observed).
SDL scans event nodes itself, then uses libudev for hot-plugging,
and falls back to watching the folder when it detects a container
([SDL Linux joystick][sdl-sysjoy], lines 1026 to 1069; observed).

The kernel has its own drivers for PlayStation, Nintendo, Sony, and Steam pads,
the Steam one for using a Deck "without running the Steam Client" ([HID Kconfig][k-kconfig], tag v7.3).
SDL's raw HID drivers reach the same pads directly, and most are on by default;
the PS3 driver is off on Linux and the Bluetooth Steam Controller driver is off everywhere
([SDL hints][sdl-hints], lines 1520 to 1530, 1661 to 1681, and 1795 to 1810).
Its event-node back end drops a pad that another SDL driver handles
([SDL Linux joystick][sdl-sysjoy], lines 337 to 340; observed),
so a pad whose raw driver is on and whose raw node SDL can open is read through the raw path (inference).
That path adds features: SDL's enhanced reports, on by default,
give rumble on Bluetooth PlayStation pads and gyro on Switch pads,
and once set "can't be disabled on PlayStation controllers without power cycling the controller"
([SDL hints][sdl-hints], lines 1380 to 1404).
Pressure buttons need raw HID access on Linux, as RetroArch's reading and PCSX2's turning on SDL's PS3 driver show
([`R2-13`][r213-map]; inference).
Uploading a rumble effect can block when the pad is a virtual one made by another program,
so RetroArch writes rumble from a thread of its own, keeping only the latest strength
([RetroArch udev driver][ra-udev], lines 218 to 232; observed).

### Steam Input and handheld input daemons

When Steam sends gamepad input, "it will appear in your game as regular Xbox controller input,
rather than the normal device", and Remote Play or the user's choice can route even natively supported pads through it
([Steamworks getting started][sw-start]).
On Linux the virtual pad comes from a driver and extra inputs are duplicated onto Xbox buttons; under gamepad emulation,
gyro reaches the game only through mouse emulation (inference from [gamepad emulation][sw-emul]).
Steam passes an ignore list of real pads through `SDL_GAMECONTROLLER_IGNORE_DEVICES`, which SDL and RetroArch honour
([SDL hints][sdl-hints], lines 995 to 1011; [RetroArch udev driver][ra-udev], lines 1306 to 1315; observed);
a program that ignores it sees each pad twice (inference).
SDL reads Steam's description of each virtual slot and reports the real pad type behind it
([SDL Steam virtual pad][sdl-steamvirt], lines 125 to 145 and 215 to 230; observed),
and undoes Steam's Nintendo face-button swap on Switch pads
([SDL joystick][sdl-joystick], lines 1306 to 1325; observed).
Dolphin records that Steam turns the Deck's gyro off when gyro is not mapped in Steam Input,
so it re-enables it over raw HID ([Dolphin Steam Deck back end][do-deck], lines 282 to 299; observed).
Valve says "Steam Input should not add additional latency" ([Steam Deck FAQ][sw-deckfaq]); no measurement was found
(searched that page and the developer guide for "latency").
Bazzite tells users that some emulators need Steam Input disabled ([Bazzite Game Mode][bz-gm]).

Handheld PCs other than the Deck rely on user-space daemons that present virtual devices.
InputPlumber (GPL-3.0) combines input devices into a composite device and maps it to virtual targets
([InputPlumber][inputplumber]; [its documentation][ip-docs]),
and Handheld Daemon (LGPL-2.1) provides "controller emulation including gyro, back buttons,
and SteamOS shortcuts" for Lenovo, Asus, GPD, and other devices
([Handheld Daemon][hhd]); which pad type they present was not checked.
Bazzite's Deck image ships a ported copy of SDGyroDSU (SteamDeckGyroDSU), enabled by default
([Bazzite README][bz-readme]),
which by its name serves the Deck's gyro over DSU, the protocol of Dolphin's motion client
(inference, from [`R2-13`][r213-map]).

### Flathub as the studied emulators use it

| App | Licence (metadata) | Runtime | Verified | Installs, last month | SteamOS (with Bazzite) |
|---|---|---|---|---|---|
| Dolphin | GPL-2.0+ | KDE 6.11 | no | 49,454 | 50.3% (64.3%) |
| PPSSPP | GPL-2.0-or-later | Freedesktop 26.08 | yes | 57,928 | 39.3% (48.9%) |
| DuckStation | CC-BY-NC-ND-4.0 | Freedesktop 26.08 | no | 7,513 | 12.7% (26.6%) |
| RetroArch | GPL-3.0-or-later | KDE 6.11 | yes | 57,060 | 43.0% (55.2%) |
| melonDS | GPL-3.0 | KDE 6.10 | yes | 36,906 | 57.4% (71.2%) |
| ares | ISC | Freedesktop 25.08 | no | 2,124 | 39.3% (47.1%) |

Source: the Flathub API for [Dolphin][st-dol], [PPSSPP][st-pps], [DuckStation][st-duck], [RetroArch][st-ra],
[melonDS][st-mds], and [ares][st-ares], read 2026-12-04; the shares are calculated from its per-distribution counts,
which are read as last month's.
All six ship x86-64 and AArch64 builds (observed).
SteamOS and Bazzite together gave 47 to 71% of the installs of all but DuckStation (calculated),
so handhelds are a main Flathub audience for emulators (inference).

All six manifests ask for every device; none uses the narrower `input` permission;
five ask for host or home file access; three add the gamescope socket
([Dolphin][fh-dolphin], lines 8 to 28; [PPSSPP][fh-ppsspp], lines 8 to 20; [RetroArch][fh-ra], lines 9 to 25;
[melonDS][fh-melonds], lines 9 to 16; [ares][fh-ares], lines 10 to 16; [DuckStation][fh-duck], lines 6 to 14; observed).
DuckStation's asks for no file access, so its files arrive only through portals (inference).
Dolphin's packagers give the reasons: every device for gamepads and GPU,
host access only to show a games folder on old distributions,
and "There's no practical way of installing a udev rule from within a Flatpak
(at least not without going against flathub rules),
so the user must do this manually" ([Dolphin Flathub README][fh-dolphin-readme], line 44 and lines 72 to 82).
RetroArch's packagers say udev support for Flatpak is not ready upstream,
so the Flatpak uses SDL with fewer controller profiles
([RetroArch Flathub README][fh-ra-readme], line 37).
ares builds a Rust dependency offline with the Rust SDK extension and a generated list of cargo sources
([ares][fh-ares], lines 5 to 33; [ares Flathub README][fh-ares-readme]; observed).
DuckStation's package wraps the upstream AppImage because of its licence
([DuckStation][fh-duck], lines 17 to 30; [`R1-40`][r140-hist]).

### Flathub's rules and the Flatpak sandbox

Flathub's requirements at `2f25b33` name no console emulators; their emulation section concerns Wine-like layers,
accepted only from upstream ([requirements][fh-req], lines 125 to 131; searched for "emulat", "ROM", "BIOS",
"firmware").
Content must allow legal redistribution, names and icons must not infringe trademarks,
and submissions that violate copyrights are rejected (lines 232 to 240 and 407 to 420).
"Static permissions ... must be kept to an absolute minimum", and a portal that covers the use is mandatory
(lines 473 to 485).
Builds run without network from declared sources,
and "Binary or precompiled files must not be present in the submission pull request" (lines 487 to 503).
Neither Flathub repository, stable or beta, may carry nightly or development builds or software updated daily
(lines 546 to 561);
Dolphin serves development builds from its own Flatpak repository instead
([Dolphin Flathub README][fh-dolphin-readme], lines 162 to 176).
If upstream ships its own Flatpak, third-party submissions are rejected (lines 119 to 123).
Verification proves the publisher by a token on the app ID's domain, a DNS record,
or ownership of the code-hosting account, and the app ID fixes which method applies
([verification][fh-verif]; [requirements][fh-req], lines 267 to 276).
The Freedesktop runtime has a new major each August with two years of support ([runtimes][fh-runtimes]),
and the linter turns an end-of-life runtime into an error after three releases ([linter][fh-linter]).
The linter requires a declared minimum Flatpak of 1.16.0 for the `input` and `usb` permissions
and allows the conditional fallback to all devices only beside `input`
([linter][fh-linter], lines 773 to 790 and 1262 to 1290).
No rule on in-app updaters was found (searched for "updater" and "download").

The sandbox grants no host files, network, or devices by default ([Flatpak permissions][fp-perm]).
`input` exposes `/dev/input`, game controllers included, from Flatpak 1.15.6, and `usb` from 1.15.11;
conditional permissions from 1.17.0 fall back to an older grant where these are not understood (same page).
`input` names `/dev/input` only, so raw HID nodes are outside it
(inference; not tested), and SDL turns off udev inside a container ([SDL Linux joystick][sdl-sysjoy]; observed).
The document portal shows each granted file in its own directory and folders since its version 4
([Documents portal][xdg-doc]),
and the file chooser picks folders since its version 3 ([FileChooser][xdg-fc]);
so a picked file arrives without its siblings, which breaks cue sheets, multi-disc sets,
and saves beside a game unless the user grants the folder, and a game list needs a persistent folder grant (inference).

### AppImage, Snap, and distribution packages

An AppImage needs FUSE on the host ([FUSE troubleshooting][ai-fuse]),
stays portable by being built on the oldest base targeted and bundling the rest
([best practices][ai-best]),
and updates by deltas from embedded update information and a published zsync file ([updates][ai-upd]).
That it applies no sandbox is (from memory). melonDS builds its AppImage on Ubuntu 22.04 runners for x86-64 and AArch64
([melonDS workflow][mds-ci], lines 24 to 27 and 50 to 61),
and PPSSPP's official Linux builds are Flathub and AppImage ([`R1-20`][r120-front]).

Snap's joystick interface does not connect automatically, nor does removable media;
home does on traditional distributions ([joystick][sn-joy]; [removable media][sn-rm]; [home][sn-home]).
The Snap Store holds PPSSPP 1.12.3, Dolphin 5.0, and melonDS 0.9.4 from one unverified individual, and RetroArch 1.22.2,
also unverified ([Snap Store API][sn-api]; observed); that three of the four are years old rests on release dates
(from memory).

Debian keeps in main only packages that need nothing outside it
([Debian Policy][deb-policy], 2.2.1 and 2.2.3),
yet places PCSX2 in main's "games" section
([pcsx2 in sid][deb-pcsx2]; observed),
although PCSX2 needs a user-supplied BIOS ([`R1-19`][r119-emus]), so Debian treats a user's BIOS as data (inference).
Fedora refuses software that downloads code bundles from the internet to be useful
and requires every binary built from source
([what can be packaged][fed-what], updated 2023-01-31);
neither its page nor [Forbidden items][fed-forbid] mentions emulators.
Stable releases lag: Debian trixie holds Dolphin 2503 and PCSX2 1.6.0 while sid holds 2609.b and 2.8.2,
and trixie also carries RetroArch, ares, and DeSmuME
([madison][madison]; observed);
Fedora rawhide holds Dolphin and RetroArch
([mdapi][mdapi]; observed);
Arch's official repository holds Dolphin, PPSSPP, RetroArch, DeSmuME, and mGBA, not melonDS, PCSX2, ares,
or DuckStation, and gives RetroArch's licence as GPL-3.0-only where Flathub gives "or later"
([Arch packages][arch-pkg]; observed).

### Steam Deck, SteamOS, and gamescope

The Steam Deck OLED has a Zen 2 APU of 4 cores and 8 threads, an 8-unit RDNA 2 GPU, 4 to 15 W, 16 GB of LPDDR5,
and a 1280 by 800 HDR OLED at up to 90 Hz, with four grip buttons, two trackpads, and a 6-axis IMU
([Steam Deck tech specs][deck-tech]; observed); it runs at full performance undocked ([Steam Deck FAQ][deck-faq]).
It is a mid-range x86-64 Linux PC with Vulkan, so the APU's power budget, not the instruction set, is its constraint,
and the x86-only recompilers of [`R1-92`][r92-hosts] would run there (inference).

SteamOS 3 is Arch-based, with a Game Mode and a KDE Plasma desktop,
an immutable system with only the home folder writable ([Wikipedia, SteamOS][wp-steamos]; secondary).
Valve ships updates as whole images and recommends "installing additional applications via flatpak to avoid issues",
warning that software installed otherwise may be wiped
([Steam Deck developer FAQ][sw-devfaq]);
the same page says non-Steam games can be added to the main interface,
and that the Deck runs games full-screen by default, windowed play needing the desktop.
Since 2025 SteamOS has run on third-party AMD handhelds
([Wikipedia, SteamOS][wp-steamos]; secondary),
and Valve's review now rates Steam Deck, Steam Machine, and other SteamOS devices ([compatibility review][sw-compat]).
Bazzite, a Fedora Atomic image, boots its Deck edition into Game Mode "matching SteamOS's behavior",
ships Flathub enabled, and patches Mesa for frame control from gamescope ([Bazzite README][bz-readme]).

gamescope is a "micro-compositor" that takes game frames from XWayland, flips them to the screen directly when it can,
and offers frame-rate limits, FSR, NIS, integer scaling, and filters
([gamescope README][gamescope], blob `67a72566b628`; observed).
Valve's bar for a game: a default of 30 frames per second at 800p on Steam Deck,
a launcher fully navigable by controller, 1280 by 800 preferred, a frame limit,
and Vulkan for performance and battery life
([compatibility review][sw-compat]; [recommendations][sw-rec]; [developer FAQ][sw-devfaq]).
Mesen 2's guide shows the failure mode: gamescope does not show its toolkit's popups,
so its settings menus are out of reach in Game Mode, and the guide works around it with shortcuts on the grips
([Mesen 2 SteamOS guide][mesen-steamos], lines 1 to 21; observed).
EmuDeck's scripts download and configure emulators and work with Steam ROM Manager or EmulationStation DE
([EmuDeck README][emudeck]),
and RetroDECK ships emulators and a frontend as one Flatpak ([RetroDECK README][retrodeck]).
So in Game Mode an emulator does not own the display mode, refresh rate, or scaler,
and is launched with a game path from outside (inference).

### ARM Linux handhelds and their distributions

| System on chip | CPU and GPU | Devices on Knulli's list | Knulli's kernel |
|---|---|---|---|
| Rockchip RK3326 | 4 Cortex-A35, Mali-G31 | none; RG351 and Odroid Go Advance (from memory) | - |
| Allwinner H700 | 4 Cortex-A53, Mali-G31 (from memory) | nine, such as RG35XX Plus and RG40XX H | BSP 4.9.170 |
| Rockchip RK3566 | 4 Cortex-A55, Mali-G52 | RG Arc S, Miyoo Flip, Powkitty RGB30 and X55 | BSP 4.19 |
| Allwinner A133 | PowerVR GE8300 GPU | TrimUI Brick and Smart Pro | BSP |
| Snapdragon 865 | Kryo 585, Adreno 650 (from memory) | Retroid Pocket 5 and Pocket Mini | not given |

Sources: [Knulli devices][kn-dev] for the last three columns and the A133's GPU (observed), which lists 17 devices;
[Wikipedia, Rockchip][wp-rockchip] for the Rockchip CPUs and GPUs (secondary).
ROCKNIX's device pages are not used, for the BIOS tables named in Scope.
Low-end screens are 640 by 480 or 480 by 320 (from memory).
Mesa's Panfrost page lists the Mali-G31 and G52 at OpenGL ES 3.1 and, through PanVK, Vulkan 1.3,
with a conformance submission named only for GLES 3.1 on the G52,
and says PanVK refuses to load by default where its support is experimental ([Panfrost][mesa-panfrost]; observed).
The floor is therefore four small cores, in order (from memory), and a Mali-G31 with GLES 3.1, memory near 1 GB
(from memory),
and Vulkan only where a distribution ships a recent Mesa, with a Snapdragon with Vulkan through Turnip at the top
(inference).

ROCKNIX is an immutable distribution
([ROCKNIX README][rx-readme])
that configures emulators and game engines per device and runs RetroArch cores
and standalone emulators under EmulationStation ([ROCKNIX FAQ][rx-faq]).
Its fake suspend freezes the game, sets power-saving governors, and takes all cores but one offline
([fake suspend][rx-suspend]).
Each package is a recipe that pins a source version and checksum,
and the build toolchains it documents do not include Cargo ([packages][rx-pkg]; observed).
Knulli, a Batocera fork built with Buildroot,
writes each emulator's configuration per game at launch from its frontend's settings
([Knulli README][kn-readme]; [about Knulli][kn-about]),
and its wiki has pages for RetroArch and standalone PPSSPP
(same page, menu; observed).
muOS's player loads a libretro core directly and falls back to defaults for missing settings
([muOS players][mu-players]); its device list did not load.
ArkOS's README gives only its name and points to a wiki the guard blocks
([ArkOS README][arkos]), and the guard refused its repository metadata (research log), so its range is not recorded.
These distributions are integrators: they take an emulator as a libretro core or a standalone program,
write its settings, and manage power from outside (inference across the four).

### Legal and policy risks

- **Licence of a distribution's branding.**
  ROCKNIX's branding is under CC BY-NC-SA 4.0,
  and "Device Makers and others who would like to bundle on devices may not do so without our express permission"
  ([ROCKNIX FAQ][rx-faq]).
  Rustalgia inside it keeps its own licence, but a maker preloading the image needs ROCKNIX's permission (inference).
- **Copyleft on preloaded devices.**
  Knulli aims at handhelds that ship "often non GPL compliant software"
  ([Knulli README][kn-readme]),
  so a vendor could preload Rustalgia without source, a breach Rustalgia would have to pursue itself (inference).
- **Takedowns reach packaging.**
  Notices in 2026 named AppImage and Flathub packaging, and GitHub blocked a Flathub manifest ([`R1-14`][r114-legal]).
- **Third-party licences.**
  A licence that forbids derivatives pushes packagers into wrapping binaries against Flathub's from-source rule
  ([`R1-40`][r140-hist]); Steam Input's action API would tie a build to a proprietary SDK ([`R0-03`][r03-deps];
  inference).
- **Pointers to firmware.**
  ROCKNIX's and muOS's pages carry BIOS sections (Scope);
  Rustalgia's documentation for these systems must not send users to them (inference).

## Options and trade-offs

The options are packaging and delivery routes; the display, audio,
and input paths follow from the findings and are named in the [Recommendation](#recommendation).

### 1. Flatpak on Flathub first

- **What:** an upstream submission to Flathub with a verified app ID,
  built offline from locked cargo sources on the current Freedesktop runtime,
  asking for `input` with the conditional fallback to all devices, and files through portals.
- **Costs:** portals hand over files one by one, so loaders and the game list need folder grants;
  raw HID and udev rules are outside the sandbox, so gyro and pressure may need all devices or a documented rule;
  no nightlies on Flathub.
- **Gains:** one package for SteamOS, Bazzite, and every desktop, handhelds being a main audience on Flathub
  (inference from the install shares above); upstream submission excludes third-party listings and allows verification.
- **Used by:** PPSSPP, RetroArch, and melonDS verified; Dolphin, DuckStation, and ares unverified,
  DuckStation's by a third party ([`R1-40`][r140-hist]).

### 2. AppImage

- **What:** one file per architecture, built on an old base system, with zsync update information.
- **Costs:** needs FUSE; the author supports every host's libraries; no sandbox (from memory) and no store.
- **Gains:** runs on any distribution and in Game Mode as a shortcut,
  the project controls updates and can ship development builds, and an AppImage can feed a Flatpak when needed.
- **Used by:** PPSSPP, melonDS, DuckStation, and Mesen 2, whose README lists x86-64 and ARM64 AppImage builds
  ([Mesen 2 README][mesen-readme], lines 34 to 36; observed).

### 3. Distribution packages by others

- **What:** Debian, Fedora, Arch, and the like package Rustalgia themselves from its releases.
- **Costs:** stable releases lag by months to years, and packagers' licence fields drift; Snap shows the same drift,
  three of four studied snaps being years old (from memory).
- **Gains:** native integration, udev rules shipped with the package
  (from memory),
  and no work for the project if the build is easy: GPL-3.0, vendorable, built from source,
  and fetching no code at run time.
- **Used by:** Dolphin, RetroArch, ares, and DeSmuME in Debian
  ([madison][madison]; observed), all but ares in Arch; ares relies on it for Linux.

### 4. A build for ARM handheld distributions

- **What:** an aarch64 build as a standalone program that starts full-screen into a game from a path,
  takes settings from files and the command line, and needs no mouse, plus a libretro core, both packaged by ROCKNIX,
  Knulli, and muOS.
- **Costs:** a GLES 3 or software renderer for Mali-G31 devices, a memory budget near 1 GB, vendor kernels,
  and a manual build recipe without Cargo support.
- **Gains:** the 17 devices on Knulli's list alone
  ([Knulli devices][kn-dev]; observed),
  and more through the other distributions, whose frontends, hotkeys, and power management then do the integration.
- **Used by:** RetroArch cores and standalone emulators in ROCKNIX
  ([ROCKNIX FAQ][rx-faq]), and standalone PPSSPP beside RetroArch in Knulli ([about Knulli][kn-about], menu; observed).

### Recommendation

The evidence favours, for the owner to decide:

- **Display:** native Wayland through the desktop band, with X11 as a fallback for XWayland and smaller desktops;
  wgpu on Vulkan, with its GLES 3 back end or a software path for Mali-G31 devices;
  frame timing from presentation feedback or `VK_EXT_present_timing` beneath wgpu,
  and idle inhibition through the Wayland protocol or the portal.
- **Audio:** PipeWire, directly or through its PulseAudio interface, by SDL 3's order or cpal's features;
  never ALSA `default`; a small quantum asked for only while a game runs.
- **Input:** SDL 3 with its raw HID drivers on, the PS3 driver included,
  honouring Steam's ignore list and real pad types, rumble written off the emulation thread,
  and the `uaccess` route documented instead of a world-writable rule.
- **Packaging:** option 1 as the main channel, option 2 beside it for development builds, and option 3 left to others;
  no Snap, whose joystick interface does not connect automatically and whose studied emulator snaps are all unverified.
- **Handheld targets:** SteamOS-class x86-64 devices through the Flatpak,
  with a controller-only full-screen mode that works inside gamescope; and option 4,
  starting with RK3566 and H700 devices, once the cores that fit them exist.

The reasons: the large desktops default to Wayland, the drivers carry present timing,
PipeWire fronts every older interface, SDL 3 handles Steam's duplicates and the raw path,
and the ARM distributions take only cores or standalone programs they build;
SDL 3 against winit for the window stays with [`R4-06`][n406].

## Implications for Rustalgia

- **The desktop band of [`R3-09`][r309-impl]** gains Linux duties: idle inhibition, present timing below wgpu,
  folder grants from the portals, and a controller-only full-screen mode for gamescope;
  SDL 3.4.22 brings idle inhibition but leaves Wayland timing to the driver
  and picks XWayland on compositors without `fifo-v1` ([SDL](#what-winit-sdl-3-wgpu-and-cpal-cover-on-linux)).
- **Other hosts ([`R3-12`][ph3])** inherit the handheld split: SteamOS-class devices ride the Linux build,
  and ARM handhelds are reached through their distributions, leaving R3-12 the handhelds
  that do not run Linux (inference).
- **Audio, window, and input libraries ([`R4-06`][n406])** choose by: Wayland timing and idle protocols,
  native PipeWire or PulseAudio back ends, raw HID pad drivers, Steam's ignore list,
  and behaviour in a Flatpak without udev ([controllers](#controllers-device-nodes-permissions-and-two-paths-to-a-pad)).
- **Device testing ([`R4-11`][n411])** needs x86-64 and aarch64 builds,
  runs nested in gamescope with Steam Input on and off, a Flatpak with `input` only, and one Mali-G31 or G52 device
  ([Steam Deck](#steam-deck-steamos-and-gamescope); [ARM handhelds](#arm-linux-handhelds-and-their-distributions)).
- **Release engineering ([`R4-12`][n412])** needs an app ID chosen for Flathub verification before the first submission,
  locked and vendorable cargo sources for offline builds, an AppImage built on an old base with zsync data,
  and a build that a distribution recipe can run without network
  ([Flathub rules](#flathubs-rules-and-the-flatpak-sandbox)).
- **An ADR on Linux delivery** can record the packaging order and the handheld targets once the owner decides.

## Open questions

- Can a Flatpak with `input` alone give SDL's raw HID drivers gyro and pressure, or must it ask for all devices?
  Only a run can answer it; device testing under [`R4-11`][n411] and a phase 5 spike ([phase 5][ph5]) do.
- Does wgpu's GLES back end run Rustalgia's 2D renderers at full rate on a Mali-G31 device in 1 GB?
  Only a run can answer it; [`R4-05`][n405] sets the path and a phase 5 spike measures it.
- Does Steam Input add latency, against Valve's statement?
  A measurement in phase 5 answers it.
- Which devices and emulators does ArkOS carry?
  The guard blocks its unregistered repository; once the register line this pull request proposes is in,
  its releases page answers it, in a follow-up to this note (`R3-07`).

## Sources

Every outside source was read on 2026-12-04; a commit, version, revision, or page date fixes it as given.
The approved notes were read at commit `2925a48` of the worktree's branch.

- Notes of this repository: [`R0-03`][r03-deps], [`R1-14`][r114-legal], [`R1-17`][r117-dolphin], [`R1-19`][r119-emus],
  [`R1-20`][r120-front], [`R1-92`][r92-hosts], [`R2-05`][r205-rec], [`R2-06`][r206-impl], [`R2-07`][r207-hosts],
  [`R2-13`][r213-map] (and [its recommendation][r213-rec]), [`R3-09`][r309-req], [`R3-10`][r310-makers],
  and the [DuckStation][r140-hist] study; [ADR 0006][adr6], the [register][reg], and the [roadmap][ph3].
- Desktops: [GNOME 49][gnome49] and [its developer notes][gnome49-dev] (2025-09-17),
  [GNOME 50][gnome50] and [its developer notes][gnome50-dev] (2026-03-18), [Fedora WaylandOnlyGNOME][fedora-wl]
  (updated 2025-09-17),
  [Ubuntu 26.04 LTS release notes][ubuntu-rn] and [LTS summary][ubuntu-lts], [Plasma 6.8][kde68] (2026-10-14),
  [Wayland book, XWayland][xwayland] (no version shown).
- Wayland Explorer protocol pages: [presentation-time][wl-pres], [fifo-v1][wl-fifo], [commit-timing-v1][wl-commit],
  [tearing-control-v1][wl-tear], [fractional-scale-v1][wl-frac], [idle-inhibit][wl-idle],
  [linux-drm-syncobj-v1][wl-sync], [xdg-decoration][wl-deco], [color-management-v1][wl-color].
- Drivers: Mesa [platforms][mesa-sys], [Panfrost][mesa-panfrost], [release index][mesa-rel], [24.3.0][mesa-243],
  [25.0.0][mesa-250], [26.1.0][mesa-261], [26.2.0][mesa-262], [26.3.0][mesa-263]; NVIDIA [latest version][nv-latest],
  [Wayland known issues][nv-wayland] and [open kernel modules][nv-open] (620.73.04), [Vulkan driver support][nv-vk]
  (beta 621.73.03).
- Audio: PipeWire 1.6.12 [index][pw-index], [overview][pw-overview], [pipewire-pulse][pw-pulse],
  [pipewire.conf][pw-conf], [pipewire-props][pw-props];
  [cpal README][cpal-readme] at `bcd2577` and [cpal on crates.io][cr-cpal] (0.18.2).
- Libraries, pinned: SDL at `4efb4a0`, tag release-3.4.22
  ([README-wayland][sdl-wayland], [README-linux][sdl-linux], [protocol folder][sdl-protocols], [SDL_audio.c][sdl-audio],
  [SDL_pipewire.c][sdl-pw], [Wayland video][sdl-wlvideo], [Wayland window][sdl-wlwin], [Linux joystick][sdl-sysjoy],
  [hints][sdl-hints], [joystick][sdl-joystick], [Steam virtual pad][sdl-steamvirt]),
  and its development branch at `c77564f`, after 3.4.22
  ([protocol folder][sdl-protocols-dev]);
  winit at `e9809ef`, tag v0.30.13 ([Cargo.toml][winit-cargo], [FEATURES.md][winit-feat], [Wayland types][winit-types])
  and [winit on crates.io][cr-winit]; [wgpu README][wgpu-readme] at `b5241ea`; [wgpu-types PresentMode][wgpu-mode]
  (31.0.1); [gilrs][gilrs] (0.11.2).
- Input: kernel documentation 7.4.0-rc5
  ([HIDRAW][k-hidraw], [force feedback][k-ff], [event codes][k-codes]);
  [HID Kconfig][k-kconfig] at tag v7.3; [Multiseat][multiseat] (edited 2017-09-17); [systemd-logind][logind]
  (systemd 262);
  [Dolphin wiki, GameCube adapter][dw-adapter] (revision 195990); Dolphin at `44a1e00`
  ([evdev][do-evdev], [Steam Deck][do-deck]);
  [RetroArch udev driver][ra-udev] at `321fc95`; [InputPlumber][inputplumber], [its documentation][ip-docs],
  and [Handheld Daemon][hhd] (default branches).
- Valve (undated pages): Steamworks [getting started][sw-start], [gamepad emulation][sw-emul],
  [Steam Deck FAQ][sw-deckfaq], [developer FAQ][sw-devfaq], [compatibility review][sw-compat],
  [recommendations][sw-rec]; [Steam Deck tech specs][deck-tech]
  (footer 2022) and [customer FAQ][deck-faq]; [gamescope README][gamescope] (blob `67a72566b628`, linked on its branch).
- Packaging: Flathub API statistics of the six apps
  (linked in the Flathub section);
  Flathub manifests of [Dolphin][fh-dolphin] (with [README][fh-dolphin-readme]), [PPSSPP][fh-ppsspp], [RetroArch][fh-ra]
  (with [README][fh-ra-readme]),
  [melonDS][fh-melonds], [ares][fh-ares]
  (with [README][fh-ares-readme]),
  and [DuckStation][fh-duck], each at the commit in its address; Flathub documentation at `2f25b33`
  ([requirements][fh-req], [verification][fh-verif], [runtimes][fh-runtimes], [linter][fh-linter]);
  [Flatpak permissions][fp-perm] ("latest"); XDG portal [Documents][xdg-doc] (version 5) and [FileChooser][xdg-fc]
  (version 4);
  AppImage [FUSE][ai-fuse], [best practices][ai-best], [updates][ai-upd]; [melonDS workflow][mds-ci] at `8818c4f`;
  Snap [joystick][sn-joy] (2026-01-21), [removable media][sn-rm] and [home][sn-home] (2026-10-19),
  [Snap Store API][sn-api]; [Debian Policy][deb-policy] 4.7.4.1, [pcsx2 in sid][deb-pcsx2], [madison][madison];
  Fedora [what can be packaged][fed-what] (2023-01-31), [Forbidden items][fed-forbid]
  (revision 651643), [mdapi][mdapi]; [Arch packages][arch-pkg].
- Handheld distributions: [Wikipedia, SteamOS][wp-steamos] (revision 1387311339); [Bazzite README][bz-readme]
  (blob `3c5fc6ea3e59`)
  and [Bazzite Game Mode][bz-gm] (2026-07-30); [RetroDECK README][retrodeck]
  (blob `0f3f1a0b1c42`);
  [EmuDeck README][emudeck] (blob `958f556c10c8`); Mesen 2 at `b9fa69d`
  ([SteamOS guide][mesen-steamos], [README][mesen-readme]);
  [Wikipedia, Rockchip][wp-rockchip] (revision 1365350060); [ROCKNIX README][rx-readme]
  (blob `a627dc3fa633`),
  [FAQ][rx-faq], [fake suspend][rx-suspend], [packages][rx-pkg], [Knulli README][kn-readme]
  (blob `48fc112b98c5`),
  [devices][kn-dev], and [about][kn-about]; [muOS players][mu-players] (2026-10-24); [ArkOS README][arkos]
  (blob `8f0b436d65fd`).
  The READMEs of gamescope, Bazzite, RetroDECK, EmuDeck, ROCKNIX, Knulli,
  and ArkOS are linked on their default branches with the blob read,
  because the guard refused commit metadata for these unregistered repositories (research log).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[reg]: ../../../../.claude/hooks/source-register.txt
[ph3]: ../../../roadmap/research.md#phase-3-host-platforms
[ph5]: ../../../roadmap/research.md#phase-5-hands-on-spikes
[r03-deps]: ../policy/R0-03-licence-strategy.md#dependency-licences
[r114-legal]: ../systems/nintendo/R1-14-nintendo-switch-family.md#legal-exposure
[r117-dolphin]: ../systems/nintendo/R1-17-gamecube-wii-wii-u-family.md#dolphin
[r119-emus]: ../systems/sony/R1-19-playstation-2-family.md#the-emulators-compared
[r120-front]: ../systems/sony/R1-20-psp-and-vita-family.md#frontends-and-stores
[r92-hosts]: ../synthesis/R1-92-feature-baseline.md#host-platforms-mobile-and-store-builds
[r205-rec]: ../techniques/R2-05-video-3d.md#recommendation
[r206-impl]: ../techniques/R2-06-audio.md#implications-for-rustalgia
[r207-hosts]: ../techniques/R2-07-sync-and-latency.md#what-the-hosts-offer
[r213-map]: ../techniques/R2-13-input-and-peripherals.md#mapping-layers-in-the-studied-frontends
[r213-rec]: ../techniques/R2-13-input-and-peripherals.md#recommendation
[r309-req]: R3-09-cross-platform-layers.md#what-the-platforms-require-now
[r309-impl]: R3-09-cross-platform-layers.md#implications-for-rustalgia
[r310-makers]: R3-10-user-interface.md#what-the-platform-makers-ask
[r140-hist]: ../../emulators/sony/R1-40-duckstation.md#history-and-maintenance
[gnome49]: https://release.gnome.org/49/
[gnome49-dev]: https://release.gnome.org/49/developers/
[gnome50]: https://release.gnome.org/50/
[gnome50-dev]: https://release.gnome.org/50/developers/
[fedora-wl]: https://fedoraproject.org/wiki/Changes/WaylandOnlyGNOME
[ubuntu-rn]: https://documentation.ubuntu.com/release-notes/26.04/
[ubuntu-lts]: https://documentation.ubuntu.com/release-notes/26.04/summary-for-lts-users/
[kde68]: https://kde.org/announcements/plasma/6/6.8.0/
[xwayland]: https://wayland.freedesktop.org/docs/book/Xwayland.html
[wl-pres]: https://wayland.app/protocols/presentation-time
[wl-fifo]: https://wayland.app/protocols/fifo-v1
[wl-commit]: https://wayland.app/protocols/commit-timing-v1
[wl-tear]: https://wayland.app/protocols/tearing-control-v1
[wl-frac]: https://wayland.app/protocols/fractional-scale-v1
[wl-idle]: https://wayland.app/protocols/idle-inhibit-unstable-v1
[wl-sync]: https://wayland.app/protocols/linux-drm-syncobj-v1
[wl-deco]: https://wayland.app/protocols/xdg-decoration-unstable-v1
[wl-color]: https://wayland.app/protocols/color-management-v1
[mesa-sys]: https://docs.mesa3d.org/systems.html
[mesa-panfrost]: https://docs.mesa3d.org/drivers/panfrost.html
[mesa-rel]: https://docs.mesa3d.org/relnotes.html
[mesa-243]: https://docs.mesa3d.org/relnotes/24.3.0.html
[mesa-250]: https://docs.mesa3d.org/relnotes/25.0.0.html
[mesa-261]: https://docs.mesa3d.org/relnotes/26.1.0.html
[mesa-262]: https://docs.mesa3d.org/relnotes/26.2.0.html
[mesa-263]: https://docs.mesa3d.org/relnotes/26.3.0.html
[nv-latest]: https://download.nvidia.com/XFree86/Linux-x86_64/latest.txt
[nv-wayland]: https://download.nvidia.com/XFree86/Linux-x86_64/620.73.04/README/wayland-issues.html
[nv-open]: https://download.nvidia.com/XFree86/Linux-x86_64/620.73.04/README/kernel_open.html
[nv-vk]: https://developer.nvidia.com/vulkan-driver
[pw-index]: https://docs.pipewire.org/
[pw-overview]: https://docs.pipewire.org/page_overview.html
[pw-pulse]: https://docs.pipewire.org/page_man_pipewire-pulse_1.html
[pw-conf]: https://docs.pipewire.org/page_man_pipewire_conf_5.html
[pw-props]: https://docs.pipewire.org/page_man_pipewire-props_7.html
[cpal-readme]: https://github.com/RustAudio/cpal/blob/bcd257783b47836b6ad2669b344ad378f6745476/README.md
[cr-cpal]: https://crates.io/api/v1/crates/cpal
[cr-winit]: https://crates.io/api/v1/crates/winit
[sdl-wayland]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/docs/README-wayland.md
[sdl-linux]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/docs/README-linux.md
[sdl-protocols]: https://github.com/libsdl-org/SDL/tree/4efb4a0d95e8187a77f2574d197e6843e483c5bf/wayland-protocols
[sdl-protocols-dev]: https://github.com/libsdl-org/SDL/tree/c77564fe929f15bfdff9d480abcbb3a48d1bf114/wayland-protocols
[sdl-audio]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/SDL_audio.c
[sdl-pw]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/audio/pipewire/SDL_pipewire.c
[sdl-wlvideo]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/video/wayland/SDL_waylandvideo.c
[sdl-wlwin]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/video/wayland/SDL_waylandwindow.c
[sdl-sysjoy]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/linux/SDL_sysjoystick.c
[sdl-hints]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/include/SDL3/SDL_hints.h
[sdl-joystick]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/SDL_joystick.c
[sdl-steamvirt]: https://github.com/libsdl-org/SDL/blob/4efb4a0d95e8187a77f2574d197e6843e483c5bf/src/joystick/SDL_steam_virtual_gamepad.c
[winit-cargo]: https://github.com/rust-windowing/winit/blob/e9809ef54b18499bb4f2cac945719ecc2a61061b/Cargo.toml
[winit-feat]: https://github.com/rust-windowing/winit/blob/e9809ef54b18499bb4f2cac945719ecc2a61061b/FEATURES.md
[winit-types]: https://github.com/rust-windowing/winit/tree/e9809ef54b18499bb4f2cac945719ecc2a61061b/src/platform_impl/linux/wayland/types
[wgpu-readme]: https://github.com/gfx-rs/wgpu/blob/b5241ea0af632ece4fa0e2ff162509d30f211334/README.md
[wgpu-mode]: https://docs.rs/wgpu-types/31.0.1/wgpu_types/enum.PresentMode.html
[gilrs]: https://docs.rs/gilrs/0.11.2/gilrs/
[k-hidraw]: https://docs.kernel.org/hid/hidraw.html
[k-ff]: https://docs.kernel.org/input/ff.html
[k-codes]: https://docs.kernel.org/input/event-codes.html
[k-kconfig]: https://github.com/torvalds/linux/blob/c03c1a14507dfaf8b856c2608f9ac216021fc222/drivers/hid/Kconfig
[multiseat]: https://www.freedesktop.org/wiki/Software/systemd/multiseat/
[logind]: https://www.freedesktop.org/software/systemd/man/latest/systemd-logind.service.html
[dw-adapter]: https://wiki.dolphin-emu.org/index.php?title=How_to_use_the_Official_GameCube_Controller_Adapter_for_Wii_U_in_Dolphin
[do-evdev]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/InputCommon/ControllerInterface/evdev/evdev.cpp
[do-deck]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/InputCommon/ControllerInterface/SteamDeck/SteamDeck.cpp
[ra-udev]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/input/drivers_joypad/udev_joypad.c
[inputplumber]: https://github.com/ShadowBlip/InputPlumber
[ip-docs]: https://shadowblip.github.io/InputPlumber/
[hhd]: https://github.com/hhd-dev/hhd
[sw-start]: https://partner.steamgames.com/doc/features/steam_controller/getting_started_for_devs
[sw-emul]: https://partner.steamgames.com/doc/features/steam_controller/steam_input_gamepad_emulation_bestpractices
[sw-deckfaq]: https://partner.steamgames.com/doc/steamdeck/faq
[sw-devfaq]: https://partner.steamgames.com/doc/steamhardware/steamdeck/faq
[sw-compat]: https://partner.steamgames.com/doc/steamdeck/compat
[sw-rec]: https://partner.steamgames.com/doc/steamdeck/recommendations
[deck-tech]: https://www.steamdeck.com/en/tech
[deck-faq]: https://www.steamdeck.com/en/faq
[gamescope]: https://github.com/ValveSoftware/gamescope/blob/master/README.md
[st-dol]: https://flathub.org/api/v2/stats/org.DolphinEmu.dolphin-emu
[st-pps]: https://flathub.org/api/v2/stats/org.ppsspp.PPSSPP
[st-duck]: https://flathub.org/api/v2/stats/org.duckstation.DuckStation
[st-ra]: https://flathub.org/api/v2/stats/org.libretro.RetroArch
[st-mds]: https://flathub.org/api/v2/stats/net.kuribo64.melonDS
[st-ares]: https://flathub.org/api/v2/stats/dev.ares.ares
[fh-dolphin]: https://github.com/flathub/org.DolphinEmu.dolphin-emu/blob/2937bf02ab05bc73e3de8046945d9eefdf53c54c/org.DolphinEmu.dolphin-emu.yml
[fh-dolphin-readme]: https://github.com/flathub/org.DolphinEmu.dolphin-emu/blob/2937bf02ab05bc73e3de8046945d9eefdf53c54c/README.md
[fh-ppsspp]: https://github.com/flathub/org.ppsspp.PPSSPP/blob/36d2dcc9d3aa8e89ceb12da47994219c7a37b798/org.ppsspp.PPSSPP.yml
[fh-ra]: https://github.com/flathub/org.libretro.RetroArch/blob/2dda51c3e699c5f0851c236923f4803798edb20c/org.libretro.RetroArch.json
[fh-ra-readme]: https://github.com/flathub/org.libretro.RetroArch/blob/2dda51c3e699c5f0851c236923f4803798edb20c/README.md
[fh-melonds]: https://github.com/flathub/net.kuribo64.melonDS/blob/e5ce45048244ad48b5cf8dccf4e0e1124a673078/net.kuribo64.melonDS.yml
[fh-ares]: https://github.com/flathub/dev.ares.ares/blob/1259ea09a76a8e1b4d35091bbba1ab1b8c6b6329/dev.ares.ares.yaml
[fh-ares-readme]: https://github.com/flathub/dev.ares.ares/blob/1259ea09a76a8e1b4d35091bbba1ab1b8c6b6329/README.md
[fh-duck]: https://github.com/flathub/org.duckstation.DuckStation/blob/699d259eb8d4d6a15bb3cbd6db1895119613b2ae/org.duckstation.DuckStation.yml
[fh-req]: https://github.com/flathub/documentation/blob/2f25b33a023c4a5a6196b2463e8d8b1ea2f357f5/docs/02-for-app-authors/02-requirements.md
[fh-verif]: https://github.com/flathub/documentation/blob/2f25b33a023c4a5a6196b2463e8d8b1ea2f357f5/docs/02-for-app-authors/10-verification.md
[fh-runtimes]: https://github.com/flathub/documentation/blob/2f25b33a023c4a5a6196b2463e8d8b1ea2f357f5/docs/02-for-app-authors/04-runtimes.md
[fh-linter]: https://github.com/flathub/documentation/blob/2f25b33a023c4a5a6196b2463e8d8b1ea2f357f5/docs/02-for-app-authors/12-linter.md
[fp-perm]: https://docs.flatpak.org/en/latest/sandbox-permissions.html
[xdg-doc]: https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.Documents.html
[xdg-fc]: https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.FileChooser.html
[ai-fuse]: https://docs.appimage.org/user-guide/troubleshooting/fuse.html
[ai-best]: https://docs.appimage.org/reference/best-practices.html
[ai-upd]: https://docs.appimage.org/packaging-guide/optional/updates.html
[mds-ci]: https://github.com/melonDS-emu/melonDS/blob/8818c4fe2c48790c94bf84d49e91bbd82efe5ebc/.github/workflows/build-ubuntu.yml
[sn-joy]: https://snapcraft.io/docs/reference/interfaces/joystick-interface/index.html
[sn-rm]: https://snapcraft.io/docs/reference/interfaces/removable-media-interface/index.html
[sn-home]: https://snapcraft.io/docs/reference/interfaces/home-interface/index.html
[sn-api]: https://api.snapcraft.io/
[deb-policy]: https://www.debian.org/doc/debian-policy/ch-archive.html
[deb-pcsx2]: https://packages.debian.org/sid/pcsx2
[madison]: https://qa.debian.org/madison.php
[fed-what]: https://docs.fedoraproject.org/en-US/packaging-guidelines/what-can-be-packaged/
[fed-forbid]: https://fedoraproject.org/wiki/Forbidden_items
[mdapi]: https://mdapi.fedoraproject.org/
[arch-pkg]: https://archlinux.org/packages/
[wp-rockchip]: https://en.wikipedia.org/w/index.php?oldid=1365350060
[wp-steamos]: https://en.wikipedia.org/w/index.php?oldid=1387311339
[bz-readme]: https://github.com/ublue-os/bazzite/blob/main/README.md
[bz-gm]: https://docs.bazzite.gg/Handheld_and_HTPC_edition/Steam_Gaming_Mode/
[retrodeck]: https://github.com/RetroDECK/RetroDECK/blob/main/README.md
[emudeck]: https://github.com/dragoonDorise/EmuDeck/blob/main/README.md
[mesen-readme]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/README.md
[mesen-steamos]: https://github.com/SourMesen/Mesen2/blob/b9fa69ddc6d0a331fb103fdb5eef6904305703c2/SteamOS.md
[rx-readme]: https://github.com/ROCKNIX/distribution/blob/next/README.md
[rx-faq]: https://rocknix.org/faqs/
[rx-suspend]: https://rocknix.org/configure/fake-suspend/
[rx-pkg]: https://rocknix.org/contribute/packages/
[kn-readme]: https://github.com/knulli-cfw/knulli-linux/blob/main/README.md
[kn-dev]: https://knulli.org/devices/
[kn-about]: https://knulli.org/about-knulli/
[mu-players]: https://muos.dev/docs/infrastructure/players
[arkos]: https://github.com/christianhaitian/arkos/blob/main/README.md
[n405]: ../rust-stack/R4-05-graphics-libraries.md
[n406]: ../rust-stack/R4-06-audio-windowing-input.md
[n411]: ../rust-stack/R4-11-devices-and-ci.md
[n412]: ../rust-stack/R4-12-workspace-and-releases.md
