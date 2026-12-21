---
title: "Sync: frame pacing, audio and video sync, and latency"
roadmap_item: R2-07
status: approved
date: 2026-12-02
---

# Sync: frame pacing, audio and video sync, and latency

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Findings](#findings)
  - [Rates never match, and the clocks drift](#rates-never-match-and-the-clocks-drift)
  - [What holds the loop in the studied emulators](#what-holds-the-loop-in-the-studied-emulators)
  - [Bridging a display that runs at another rate](#bridging-a-display-that-runs-at-another-rate)
  - [Timers, stalls, and reporting](#timers-stalls-and-reporting)
  - [Where latency comes from](#where-latency-comes-from)
  - [What cuts latency, link by link](#what-cuts-latency-link-by-link)
  - [What the hosts offer](#what-the-hosts-offer)
  - [What pacing asks of the core](#what-pacing-asks-of-the-core)
  - [Corrections to the studies](#corrections-to-the-studies)
- [Options and trade-offs](#options-and-trade-offs)
  - [Audio as the clock, frames repeated or dropped](#audio-as-the-clock-frames-repeated-or-dropped)
  - [The display as the clock, audio steered by rate control](#the-display-as-the-clock-audio-steered-by-rate-control)
  - [Exact rate with variable refresh](#exact-rate-with-variable-refresh)
  - [Wall-clock timer as the clock, display at a fixed rate](#wall-clock-timer-as-the-clock-display-at-a-fixed-rate)
  - [Run-ahead as a latency layer](#run-ahead-as-a-latency-layer)
  - [Recommendation](#recommendation)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

This note asks how Rustalgia should pace frames, keep audio and video in step, and keep input latency low,
when no console's frame rate equals any host's display rate and the host's audio clock drifts from both.

The recommended answer is one chosen clock for each session: by default the display, with a small,
always-on rate control steering the audio to it, as RetroArch does by default and bsnes offers as a preset;
the content's own rate where the host reports variable refresh; audio as the clock for rates too far apart;
and run-ahead as an optional layer, off by default.
The owner decides.

Three points matter most to Rustalgia: one clock must be chosen and shown,
since RetroArch's own code says that two hardware clocks holding its loop stutter
and ares overrides the user's choice with both; phones change their refresh rate at will,
so the plan is recomputed as its inputs change; and pacing belongs in the frontend but needs a core contract,
set out under Implications.

## Scope

- Question: how should Rustalgia pace frames, keep audio and video in step, and keep latency low?
- Covered: what holds the main loop, how a display rate that differs from the content rate is bridged,
  timers and stalls, measuring pacing, the latency chain and its mitigations, what desktop and phone hosts offer,
  and what pacing asks of the core.
  Left to other items, by way of the [roadmap][roadmap]: the scheduler inside a core (R2-03), resampler design (R2-06),
  the snapshot itself (R2-08), the contract as a whole (R2-10), each host in detail
  (R3-02, R3-04, R3-07, R3-08), graphics libraries (R4-05), and the quality targets (R6-02).
- Researched on 2026-12-02.
  Repository files are fixed by the commits in their link definitions;
  platform pages by the dates or versions given in Sources.
  Nothing was built or run: published results only.
- Approved notes are built on by link and not repeated; Sources lists the eighteen studies, two primers,
  and two syntheses cited.
  A claim cited to a note rests on that note and was not checked again at its source unless the text says so.
- Outside sources, by tier in the [register][register]:
  - Open tier, code read one file at a time at a pinned commit: RetroArch, Dolphin, ares, MesenCE, bsnes, PPSSPP,
    and TetaNES; the libretro documentation; the libretro forum, used only as a lead.
  - Not consoles ("other"): GGPO's and GGRS's documentation, docs.rs pages for wgpu, winit, and cpal, and,
    proposed in this change, the Rust standard library documentation and Wayland Explorer,
    which serves the protocol texts in its pages.
  - Makers' documentation: Khronos (open), Android and Apple developer pages ("other"), and Microsoft pages:
    the `windows/win32` section is open in the register,
    and the `windows-hardware/drivers/audio` section is proposed as open in this change.
  - Every source read is open or "other", so no reader session was needed.
- Not examined: every path the register closes in the seven open repositories read,
  more than a hundred lines listed there in full, such as RetroArch's `core_signing_keys`, Dolphin's `data/sys/gc`,
  ares's `mia/firmware`, MesenCE's `core/gameboy/gbbootrom`, bsnes's `bsnes/sfc/coprocessor/dsp1`, PPSSPP's `core/hle`,
  and TetaNES's `vendored`, in the register's lower case.
  They are code spans because a reader bound by [ADR 0006][adr6] must not open them; a folder stands for its files.
  No line range inside an open file was skipped under the hazard rule: none of the files read held system software,
  keys, or firmware data.
- How claims were checked: four evidence gatherers read the sources on 2026-12-02;
  this note was written from their reports alone, with no further fetch;
  three independent verifiers who saw only the note then checked it,
  and a fix pass fetched each disputed source again and applied their findings.
  The markers are those of the [research guide][conv].

## Findings

### Rates never match, and the clocks drift

- No studied console runs at 60 Hz or 50 Hz: NES 60.0988 Hz, SNES 60.09880627 Hz, Game Boy 59.73 Hz,
  Neo Geo MVS 59.1856 Hz, WonderSwan about 75.47 Hz, with their sources in [R1-01][n01].
  The Game Boy's rate is 4,194,304 Hz over 70,224 dots, 59.727501 Hz, exactly 262,144 / 4,389
  (calculated from R1-01's figures).
- Held as whole microseconds, the Game Boy frame
  (16,742.706 µs) is 0.294 µs too long, about 63 ms of drift an hour (calculated).
  An exact ratio of whole numbers keeps the rate; a decimal frame rate or a rounded period does not (inference).
- The gap, as the display's rate against the content's: a 60 Hz display runs 0.456 % fast for the Game Boy,
  7.9 cents sharp if audio follows unresampled, 16.4 s an hour of drift if it does not follow;
  for the NES it runs 0.164 % slow at 60 Hz and 0.264 % slow at 59.94 Hz; SNES 2.9 cents
  (calculated; pitch as 1200 × log2 of the rate ratio).
  50 Hz content on a 60 Hz display is 20 % apart.
- Samples per frame are fractional: at 48 kHz a Game Boy frame makes 803.650 samples, an NES frame 798.685,
  and the SNES at the 32,040 Hz rate that [R1-01][n01-audio] records makes 533.122 (calculated).
  A core that hands over whole samples gives 803 or 804 Game Boy samples a frame, about 65 % of them 804 (calculated),
  so the count has to travel with each batch (inference).
- The host's own clocks disagree.
  Android's audio latency guide says the audio clock may run at a slightly different rate from the system clock,
  because the two may come from different crystals,
  and that "A consequence of potentially independent audio clocks is the need for asynchronous sample rate conversion"
  ([Android audio latency][an-latency]).
  The page gives no size for the drift.
- Calculation of the drift's size: a tolerance of about 100 ppm is assumed (from memory; no fetched source gives one).
  At 48 kHz that is 4.8 samples a second, so a 10 ms margin of 480 samples is used up in 100 s (calculated).
  A loop with no correction therefore fails within minutes, whichever clock leads (inference).
- Phones choose the rate.
  Android gives "no guarantee that your app will get the frame rate you request", may pick a multiple of the request,
  and can refuse a switch for battery saver ([Android frame rate][an-rate]).
  Apple says an app cannot force a ProMotion display to a given rate; the iPhone list is 120, 80, 60, 48, 40, 30, 24,
  20, 16, 15, 12, and 10 Hz, and iOS 15 and later gives games priority for 30 Hz and 60 Hz ([ProMotion][ap-promotion]).
  Available rates change with Low Power Mode, heat, and accessibility settings ([CADisplayLink][ap-link]).
  No iPhone rate fits a console's: the nearest to the Game Boy and the NES is 60 Hz,
  0.45 % and 0.16 % away (calculated).
  [R1-04][n04] records that the Switch 2 runs up to 120 Hz with variable refresh.

### What holds the loop in the studied emulators

Five open-tier emulators answer differently; the rows are this note's arrangement of the files cited.

| Emulator | What holds the loop by default | Other choices |
|---|---|---|
| RetroArch | vertical sync and blocking audio together, rate control on | timer, scanline wait, driver |
| Dolphin | emulated time against the host clock; vertical sync off | vertical sync |
| ares | one blocking device; the hint recommends "Sync to Audio" | "Sync to Video", with a GPU flush |
| Mesen | a wall-clock frame limiter; audio steered to the buffer level | variable refresh, whole-number rate |
| bsnes | blocking audio, dynamic rate off | two presets, below |

- RetroArch's defaults turn on both vertical sync and audio sync, with rate control on except on console builds,
  a largest pitch deviation of 0.005, and a largest timing skew of 0.05
  ([`config.def.h`][ra-config], L418, L1491, L1529-L1540).
  A comment in [`runloop.h`][ra-runloop-h] (L428-L447) names four sources that can block the same frame,
  says they "are not exclusive and they are not prioritised",
  and that vertical sync with audio sync "stutters - two hardware clocks holding the same loop".
  That rate control is what reconciles the two default clocks, by making audio follow the display,
  is an inference from that comment and [R1-63][n63-drc].
- The same comment says the record of which source held each frame "does not yet choose between them:
  this is the composition made explicit, so that a priority can be decided in one place later" (L441-L447).
- Dolphin's throttle maps a target cycle to a host time and sleeps until it.
  It advances its reference in whole seconds, so rounding does not build up;
  when the host falls more than 100 ms behind, it moves the reference forward instead of catching up,
  unless the "Correct Time Drift" option (off by default) is set
  ([`CoreTiming.cpp`][do-timing], L436-L495; [`MainSettings.cpp`][do-main], L52-L54).
  Vertical sync is a separate option, off by default ([`GraphicsSettings.cpp`][do-gfx], L16).
  [R1-53][n53-pace] records the rest.
- ares offers "Sync to Audio" or "Sync to Video";
  choosing video turns on blocking video and a GPU flush and turns off blocking audio, and the reverse
  ([`options.cpp`][ar-options], L5-L31).
  But when a core raises its event for leaving fast-forward, the handler turns on blocking video, blocking audio,
  and dynamic rate together, whatever the user chose, while the fast-forward hotkey saves and restores the earlier state
  ([`platform.cpp`][ar-platform], L29-L44; [`hotkeys.cpp`][ar-hotkeys], L33-L47; observed).
  Which cores raise that event was not checked; the result is two blocking clocks (inference).
- Mesen's emulation thread waits at the end of each frame for a target that advances by one frame period,
  1,000 ms over the console's rate and the speed setting.
  The limiter resets on a rate change, a pause or reset, or when it is more than 100 ms late
  ([`Emulator.cpp`][me-emu], L286-L308, L814-L825; [`FrameLimiter.h`][me-limiter], L1-L67).
  Rate control keeps the audio buffer level against that timer, outside a 3 ms band
  and by at most 0.25 % a correction ([R1-61][n61-audio]).
- bsnes defaults to blocking audio, with blocking video, dynamic rate, and exclusive modes off
  ([`settings.hpp`][bs-settings], L12-L14, L35-L44).
  Its drivers page offers two presets, "Adaptive Sync" and "Dynamic Rate Control",
  each of which refuses with a message when the drivers lack support ([`drivers.cpp`][bs-drivers], L104-L150; observed).
  [R1-50][n50-pace] records its half-percent rate control.

### Bridging a display that runs at another rate

**Rate control with the display as the clock.** bsnes's tooltip for video sync states the trade:
"Eliminates dropped or duplicated frames; but can distort audio" ([`drivers.cpp`][bs-drivers], L26-L36).
Its dynamic rate works only with three audio drivers
(OSS, XAudio2, and waveOut),
and its tooltip and preset message ask for a 60 Hz monitor for NTSC games and 50 Hz for PAL
(L80-L92, L136-L149; observed).
That is the near-rate limit of the method that [R1-63][n63-drc] records from Arntzen's paper.
The bands compared: bsnes ±0.5 %, RetroArch 0.005, Mesen at most 0.25 % a correction; in pitch,
0.5 % is 8.6 cents and 0.25 % is 4.3 cents (calculated as 1200 × log2(1 + d)).
The NES against 60 Hz falls inside all of them; against 59.94 Hz, 0.264 % apart,
it falls inside bsnes's and RetroArch's
but outside Mesen's 0.25 %; 50 Hz content on 60 Hz falls outside all (calculated).

**RetroArch's plan.**
Whenever rates are set, RetroArch decides from the display rate, the content rate, a multiple, the skew tolerance,
and the exact-rate setting whether vertical sync holds the content, the content runs at its own rate,
or it is within tolerance of the presented rate ([`runloop.h`][ra-runloop-h], L504-L514, L708-L762; observed).
Content faster than the display and beyond tolerance, without exact-rate sync, gets none,
and vertical sync is turned off for it.

**Exact rate with variable refresh.**

- RetroArch's "Sync to Exact Content Framerate", off by default,
  lets the content keep its own rate when the display can present it, and sets the automatic swap interval to 1;
  a swap interval the user set is kept
  ([`runloop.h`][ra-runloop-h], L708-L725; [`runloop.c`][ra-runloop], L6726-L6748; [`config.def.h`][ra-config], L1827).
  With it on, rate control is bypassed ([R1-63][n63-drc]).
- Mesen's variable-refresh setting, off by default, applies on Windows only in borderless fullscreen:
  it allows tearing and presents with a sync interval of 0, so the timer-paced frame reaches the panel when made.
  ([`SettingTypes.h`][me-settings], L115-L119; [`Renderer.cpp`][me-renderer], L72, L383-L399, L915; observed).
  The Linux renderer was not read.
- bsnes advises adaptive sync with audio sync and exclusive fullscreen, which, by its tooltip,
  "allows adaptive sync to work better and reduces input latency" ([`drivers.cpp`][bs-drivers], L17-L21, L70-L75).
  The panel then follows the audio-paced loop (inference).
- ares's Metal driver on macOS detects a variable-refresh screen from its range of refresh intervals.
  It then takes the present interval from a rate hint the core gives, keeps a rolling average of present intervals,
  shortens the request by five times the error when the average runs more than 0.5 % slow,
  presents at once when more than three frames are queued, and drops frames above six.
  The emulation thread does not block on the present there, even with video sync on
  ([`metal.cpp`][ar-metal], L118-L157, L294-L330, L428-L438, L470-L487; [`metal.hpp`][ar-metal-h], L18-L40; observed).
  Its header says the constants "were picked through trial and error testing; not any objective principles" (L21-L25).
  Its other video drivers were not read.
- Dolphin presents each frame at a host time computed from emulated time
  ([`Present.cpp`][do-present], L957-L972),
  so with vertical sync off a variable-refresh display receives frames at the console's rate (inference);
  its settings files hold no option named for variable refresh (searched for "VRR", "adaptive", and "refresh").
- Snes9x 1.62 moved its throttle before the present to make variable refresh work better ([R1-51][n51]).

**Repeating, dropping, and whole multiples.**

- Mesen's whole-number frame-rate option, off by default, rounds the console's rate to a whole number,
  so a 60.0988 Hz console runs at 60 ([`Emulator.cpp`][me-emu], L804-L812; [`SettingTypes.h`][me-settings], L89).
  That slows the game by 0.164 %; without it, a 60.0988 Hz timer on a 60 Hz display gains a frame every 10.1 s,
  which the present drops or doubles (calculated; what the renderer does with it was not traced).
- RetroArch's automatic swap interval holds each frame for a whole number of refreshes only
  when the display is a whole multiple of the content rate within tolerance; otherwise it falls back to 1,
  because "A multiple that is short of the true one is worse than none" ([`runloop.h`][ra-runloop-h], L672-L707).
  The default swap interval is 1 ([`config.def.h`][ra-config], L535).
- Duplicate frames are skipped at the present by Dolphin by default
  ([`Present.cpp`][do-present], L205-L221; [`GraphicsSettings.cpp`][do-gfx], L206)
  and by RetroArch's "Skip Duplicate Frames", off by default ([`video_driver.c`][ra-vdrv], L10960-L10985; observed).
  Dolphin's optional setting to skip the video interface's interrupt, off and never used when determinism is wanted,
  drops vertical-blank interrupts when the processor lags
  ([`CoreTiming.cpp`][do-timing], L520-L535; [`GraphicsSettings.cpp`][do-gfx], L212).
- RetroArch's black frame insertion and shader sub-frames present extra frames on a display at a multiple of the content
  rate; its [changelog][ra-changes] extends black frames "every 60hz multiple under 1000hz" (L788).
  None of ares, bsnes, Dolphin, or Mesen offers black frames in the settings files read (inference).

### Timers, stalls, and reporting

- RetroArch keeps its timer's schedule in nanoseconds, so a 59.94 Hz period is kept exactly over any span;
  its sleep returns early by a margin that tracks measured oversleep, capped at a quarter period with a 2 ms floor,
  and spins the rest ([`runloop.h`][ra-runloop-h], L584-L643; observed).
  Mesen sleeps to 1 ms before the target and spins at speeds from 50 % to 200 %,
  with its high-precision option on by default
  ([`FrameLimiter.h`][me-limiter], L40-L64; [`SettingTypes.h`][me-settings], L122; [`Emulator.cpp`][me-emu], L288).
  Dolphin uses a precision timer except on Android, where a comment cites power use on battery
  ([`MainSettings.cpp`][do-main], L244-L251).
- After a stall, each restarts instead of catching up: Dolphin after 100 ms, Mesen after 100 ms,
  RetroArch after a whole period ([`runloop.h`][ra-runloop-h],
  L584-L643), PCSX2 after a frame or more ([R1-42][n42-pace]), and SkyEmu after ten frames ([R1-33][n33-pace]).
  All avoid a burst of catch-up frames (inference from the passages cited).
- RetroArch reports which sources held the loop on the last frame
  ("Pacing:" with VSync, Audio, Timer, and others)
  beside a measured loop rate, built from about twenty-two facts gathered each loop
  ([`runloop.c`][ra-runloop], L6580-L6680; [`runloop.h`][ra-runloop-h], L764-L801; observed),
  and the measured audio device and core rates in parts per million ([`video_driver.c`][ra-vdrv], L10602-L10637).
- RetroArch's pacing decisions are pure functions tested by a sample program:
  one predicate over all 512 combinations of its inputs, and the period, filter, schedule, margin, swap interval,
  and plan each with a test ([`pacing_test.c`][ra-pacetest], L1-L37, L63-L1075; observed).
  Its header says the first three "were shipped on the strength of a throwaway model" (L4-L5).
- Dolphin reports speed as emulated over wall time and a maximum speed as emulated time over time spent working,
  which shows headroom ([`PerformanceMetrics.cpp`][do-metrics], L54-L103, L129-L146).
  Mesen shows frame rate, last frame time, and largest gap, with audio latency, underruns, and the adjusted output rate
  ([`DebugStats.cpp`][me-stats], L54-L96; observed).
  ares and bsnes count once a second ([`status.cpp`][ar-status], L20-L21; [`platform.cpp`][bs-platform], L239-L248),
  which cannot show uneven pacing within a second (inference).

### Where latency comes from

- A tester on the libretro forum split the chain into the controller's USB poll,
  the wait from the poll to the start of the emulated frame, the frames the game itself needs,
  the host's render and present queue, and the display's scan-out,
  and measured it with a 240 fps camera and an LED wired to a button
  ([first post][forum], created 2016-03-29 and edited 2018-01-03; lead).
  His budget: about 4 ms for the USB poll
  (a 125 Hz poll, calculated)
  and 8.33 ms of wait at 60 Hz, each half an interval, and about 8.33 ms of scan-out to the middle of the screen;
  the halves check by calculation (lead; calculated).
  Linux sets the USB polling interval by a boot parameter,
  and an API read as state once a frame never sees a press that starts and ends between two reads
  ([R2-13][n213-host]; an inference there).
- The game's own lag dominates: stepping frame by frame with the button held,
  his NES and SNES games needed at least two frames to show a press, the SNES games one or two more than the NES
  (same post; lead).
  A PAL SNES on a CRT averaged 3.6 frames over 25 presses, and his RetroArch machine one frame more on the same game
  ([post 424][forum-424], 2017-05-02; lead).
- The host's graphics driver matters: one AMD driver update added latency,
  and its OpenGL triple buffering added two frames
  ([post 291][forum-291], 2016-08-08; lead; his figures are in images, so only the prose was read).
- The libretro [latency guide][lr-latency] claims response on the next frame, citing the forum,
  with no measurement of its own (L1-L20).
  In the libretro interface a frame can be shown only once the core has handed it over
  ([R1-63][n63-limits]; an inference there).
- No independent, repeatable measurement with published raw data was found for any studied emulator.
  The approved notes were searched for "latency", "input lag", and "lag",
  with the libretro guides and the forum thread's index of updates; [R1-40][n40-video] and the others publish no figure
  (research log).

### What cuts latency, link by link

**Start the frame late.**
RetroArch's Frame Delay sleeps after the present and before input and the core,
"at the cost of higher risk of stuttering" ([`msg_hash_us.h`][ra-strings], L8506-L8508); it is off by default
([`config.def.h`][ra-config], L467-L472).
At 60 Hz a delay d leaves 16.67 − d ms for the core and the render, and a miss costs a whole frame and a stutter
(calculated; inference on the effect).
Its automatic mode keeps a reserve of at least 1 ms, averages frame times over windows of 8 frames,
reacts at once to an overrun, lowers the delay by 1 to 3 ms, and holds for 32 frames after a pause or a rate change
([`video_driver.c`][ra-vdrv], L11857-L12195, L12246-L12329; observed).
PPSSPP's frame timing states the same aim: wait as long as possible before the frame, then run and submit at once,
keeping a margin for hitches ([`FrameTiming.cpp`][pp-timing], L1-L20).
DuckStation starts each frame closer to its display and, with blocking vertical sync,
phase-locks its limiter to the blank ([R1-40][n40-video]).
RetroArch's newer "Threaded Video Display Pacing" starts each core frame as late
as the next refresh allows from measured times, and repeats a frame that runs long
([`settings_def_video_sync.h`][ra-syncdefs], L71-L79).

**Read input late.**
RetroArch polls early, normally, or late, and late, at the core's first query in the frame, is the default
([`msg_hash_us.h`][ra-strings], L11116; [`config.def.h`][ra-config], L2097).
A comment records a fixed bug in which a core switched to late polling
after load read input "up to a frame older than late polling is for" ([`runloop.c`][ra-runloop], L6835-L6848).
Late polling needs no headroom, because it only moves the sample to the core's own read (inference).

**Shorten the queue.**

- RetroArch's Hard GPU Sync places a fence after each swap and waits
  until no more than a set number of frames are queued, 0 to 3
  ([`gl2.c`][ra-gl2], L3406-L3425, L8397-L8410; observed); off by default.
  Its Direct3D counterparts are waitable swap chains, on by default outside Windows Phone and WinRT,
  and a maximum frame latency of 1 by default ([`config.def.h`][ra-config], L435-L442).
  Each queued frame is a frame of lag (inference; [R1-42][n42-gs]).
- RetroArch defaults to three swapchain images, two on the PS3 port, whose comment calls two the lowest latency
  ([`config.def.h`][ra-config], L425-L431).
  The tester found three add a whole frame in general, but once measured two slower than three on one driver
  ([post 355][forum-355]; [post 291][forum-291]; lead).
- Microsoft: a waitable swap chain signals when a frame has been presented, so the application waits
  before rendering ([GetFrameLatencyWaitableObject][ms-waitable]).
  With the flip model in Independent Flip, "you can get down to 1 frame of latency on recent versions of Windows"
  ([flip model][ms-flip]).
- PPSSPP's present-mode choice takes immediate with vertical sync off,
  mailbox where offered when its low-latency setting is on,
  immediate for fast-forward where the mode can change at once, and FIFO otherwise
  ([`FrameTiming.cpp`][pp-timing], L81-L141; observed).
- RetroArch's "Driver Pacing" hands the frame's release to NVIDIA Reflex or AMD Anti-Lag,
  keeping the limiter's period as the minimum interval "so there is still one clock"; it is off by default,
  and NVAPI is loaded at run time ([`runloop.h`][ra-runloop-h], L472-L481; [`settings_def_video_sync.h`][ra-syncdefs],
  L116-L119; [`d3d_driver_pacing.h`][ra-d3d], L26-L39; observed).
  Khronos describes Anti-Lag as pacing the processor
  so it does not run too far ahead of the GPU ([VK_AMD_anti_lag][kh-antilag]).

**Hide the game's own lag.**
Run-ahead and preemptive frames are recorded in [R1-63][n63-states], with bsnes, ares, Mesen, DuckStation,
and TetaNES in their studies; BizHawk's study infers run-ahead built on states from a scripting function
([R1-64][n64-script]).
RetroArch's help warns of jitter when the frames run ahead exceed the game's own lag frames
([`msg_hash_us.h`][ra-strings], L13385-L13395).
The [run-ahead guide][lr-runahead] tells users to count frame-advance presses
until the character moves, minus one (L1-L32), and says run-ahead combines with frame delay and GPU sync,
which act after the core (L6-L7).
Single-instance run-ahead of N must fit N + 1 frames and one save and load into 16.67 ms: 8.33 ms a frame at N = 1,
5.56 ms at N = 2, 3.33 ms at N = 4, before the state cost (calculated).
Frame delay and run-ahead compete for the same budget (inference).

### What the hosts offer

**Display.**

- Vulkan requires only FIFO; it also defines immediate, mailbox, FIFO relaxed, and FIFO latest-ready,
  which at each blank drops all ready requests but the last
  and holds a request whose target time is still ahead ([VkPresentModeKHR][kh-modes]).
  Its present-timing extension, `VK_EXT_present_timing`, revision 3 of 2024-10-09,
  reports the display's timing and schedules a present no earlier than a given time ([Khronos][kh-timing]).
  Mesa 26.1 and NVIDIA's betas carry it ([`R3-07`][r307-gpu]).
- wgpu 30.0.2 makes FIFO the default, a queue of about three frames, and lists mailbox only for DX12 on Windows 10,
  NVIDIA on Vulkan, and Wayland on Vulkan ([wgpu-types `PresentMode`][wgpu-types-mode]; the crate's own statements).
  Its surface takes a desired maximum frame latency, default 2, a hint clamped by the back end
  ([`SurfaceConfiguration`][wgpu-config]).
  Three frames at 60 Hz hold 50 ms (calculated).
- winit 0.30.13 reports a monitor's refresh rate in millihertz, optionally ([`MonitorHandle`][winit-monitor]),
  which can tell 59.94 Hz from 60 Hz (inference).
- Windows: variable refresh needs tearing allowed at swap-chain creation and present, sync interval 0,
  and the flip model ([variable refresh][ms-vrr]).
- Wayland: `presentation-time` (stable) reports each commit as presented, with time, predicted refresh,
  and a retrace counter, or discarded, and flags fixed or variable rate
  ([presentation time][wl-presentation]);
  `fifo-v1` and `commit-timing-v1` (staging) add a compositor-side FIFO and a target time,
  shown "as closely as possible to, but not before" it
  ([fifo][wl-fifo]; [commit timing][wl-commit]);
  `tearing-control-v1` (staging) hints asynchronous presents ([tearing control][wl-tearing]).
  Which compositors ship them is in [`R3-07`][r307-wl].
- Android: SurfaceFlinger repeats the previous frame when one is late,
  and submitting as fast as possible fills a queue typically two deep, adding a frame of latency.
  Swappy, the Frame Pacing library, uses Choreographer, presentation timestamps, and fences,
  picks the device rate nearest the target,
  and offers a mode with lower latency when processor and GPU work fit one interval ([Frame Pacing][an-pacing]).
  From API 33 the NDK Choreographer offers several frame timelines a vsync,
  each with a deadline and an expected presentation time, and says the expected presentation time, not the frame time,
  should drive animation ([Choreographer][an-choreo]).
  A refresh-rate change callback exists from API 30.
  The frame-rate API asks for the exact rate, 29.97 rather than 30 ([frame rate][an-rate]).
- Apple: CADisplayLink gives each callback the start of the interval and a target time for the next frame,
  and a callback that overruns loses the next one; Apple warns
  that varying render quality with the rate can oscillate ([ProMotion][ap-promotion]).
  On macOS, a Metal layer's display sync can be turned off, with tearing ([`displaySyncEnabled`][ap-sync]);
  its drawable pool is 2 or 3, default 3 ([`maximumDrawableCount`][ap-drawables]).
- Hosts that report when a frame will show, not only when to start it, share one model:
  Android's expected presentation time, Apple's target time, Wayland's feedback and target,
  and Vulkan's present timing (inference).

**Audio.**

- Android: typical buffers are 96 to 512 frames, 2.0 to 10.7 ms at 48 kHz (calculated),
  and the lowest latency comes at the device's own rate and a multiple of its buffer size;
  no API reports output latency at run time ([audio latency][an-latency]).
  The AAudio guide advises tuning the buffer by bursts, lowering it until underruns
  and then raising it ([AAudio][an-aaudio]).
- iOS: the I/O buffer duration is a request whose result is read back, with a minimum of about 5 ms,
  lower on some hardware ([`setPreferredIOBufferDuration`][ap-iobuf]);
  the session reports output latency and warns
  that AirPlay can delay audio by two seconds ([`outputLatency`][ap-outlat]), which bears on Delta's AirPlay output
  ([R1-65][n65]; inference).
- Windows: shared-mode latency fell to 1.3 ms in the engine, with driver buffers of 5, 3, or 1 ms where offered
  ([low latency audio][ms-audio]).
  The audio clock gives a device position paired with the performance-counter time of the read
  ([`IAudioClock`][ms-clock]; [`GetPosition`][ms-position]), which is what measuring drift needs (inference).
- cpal 0.18.2 gives each output callback its time and a predicted time at
  which the data reaches the device ([`OutputStreamTimestamp`][cpal-ts]); the accuracy of each back end was not checked.

**Phone emulators.**
PPSSPP's Android port opens a shared, low-latency Oboe stream with game usage,
sets no callback size because a forced one adds a buffer, starts at two bursts and grows on underrun,
and reopens the stream on a route change ([`OboeContext.cpp`][pp-oboe], L58, L70-L71, L106-L126; observed).
It reads the panel's rate on each surface change,
asks for 60 Hz through the frame-rate API on Android 11 and later when its frame-rate mode setting is on,
and reports each frame's processor time to Android's performance-hint service with a target of half a frame
([`NativeSurfaceManager.java`][pp-surface], L75-L76, L169; [`PpssppActivity.java`][pp-activity], L922-L945;
[`PerformanceHint.cpp`][pp-hint], L29-L33, L59-L60; observed).
No use of Choreographer, Swappy, or frame timelines was found in three of its files searched (research log).
Dolphin on Android uses OpenSL ES at the device's native rate and buffer size, two buffers
([`AudioCommon.cpp`][do-audio], L95-L101; [`OpenSLESStream.cpp`][do-opensl], L19-L56; observed).
Delta's and Provenance's prose says nothing on pacing to the refresh ([R1-65][n65]; [R1-66][n66]).

### What pacing asks of the core

- **Call unit.**
  Five studied projects return after one frame and jgenesis steps in small units ([R1-90][n90-boundary]).
  The libretro header defines its run call as "Runs the game for one video frame."
  ([`libretro.h`][ra-header], L10000-L10010).
  The run-ahead guide's author expects "issues
  if calling the 'run a frame' function left you in a state further along than a single frame"
  ([run-ahead guide][lr-runahead-b], L61-L62), the overrun Mesen's comment admits ([R1-61][n61-contract]).
  TetaNES separates a display frame from a console frame, reports whether a display frame owes more,
  and can stop between instructions and resume ([`control_deck.rs`][te-deck], L1-L31, L373-L390; observed).
  GGPO asks for a fixed quantum per advance ([GGPO guide][ggpo]); for an emulator that is the console frame (inference).
- **Timing.** libretro's timing is two floating-point numbers, changed only by a drastic call that may reset drivers;
  the frontend can tell the core its target refresh rate and its throttle mode,
  but never asks the core for a frame's length
  ([`libretro.h`][ra-header], L8506-L8513, L1360-L1397, L1843-L1853, L2463-L2466, L9225-L9300).
  SameBoy's frame length varies when a game turns the display off ([R1-30][n30-poor]).
- **Audio.** libretro can report the buffer's fill and a likely underrun before each run, so that a core can skip frames
  ([`libretro.h`][ra-header], L2146-L2160, L7060-L7074), which places a pacing decision in the core (inference).
- **Snapshots and frame kinds.** libretro names five contexts for a state,
  from disk through rollback netplay to a managed state in the same instance; a core may ask whether a frame is kept,
  a replay with corrected input, or speculative,
  and the rule for replays is "Effects already emitted for this frame should not be emitted again."
  ([`libretro.h`][ra-header], L7769-L7872).
  After a frame with output off, the next frame's output and states must be as if output had been on
  (L1797-L1817, L5055-L5135).
  The run-ahead guide gives the reason for a second instance:
  "Many of the cores do not leave audio emulation in a clean state after loading state, so you would get buzzing"
  ([run-ahead guide][lr-runahead], L34-L64).
  TetaNES runs ahead by copying the console, only at normal speed,
  because "speculating past the current frame only makes sense when one display frame is one NES frame"
  ([`control_deck.rs`][te-deck], L1347-L1377).
  RetroArch re-syncs the second instance only when the inputs the core read have changed
  ([`runahead.c`][ra-runahead], L228-L235; observed).
  [R1-92][n92-core] lists one exact, cheap snapshot and a frame without output among the features that shape a core.
- **State volume.**
  60 states of one PlayStation core take 267 MB in RetroArch's changelog example, as R1-63 records, about 4.45 MB each;
  one save and one load each frame at 60 Hz moves about 534 MB/s (calculated; [R1-63][n63-states]).
- **Determinism.**
  GGPO's rule: "for any given game state and inputs,
  advancing the game state by exactly 1 frame must result in identical game states for all players";
  its sync test re-runs each frame and compares ([GGPO guide][ggpo]).
  GGRS keeps that test, which needs a checksum with each save, and offers sparse saving for costly states
  ([GGRS requests][ggrs-requests]; [sparse saving][ggrs-sparse]).
  Rust's default hash map is randomly seeded and iterates in arbitrary order ([`HashMap`][rs-hashmap]),
  and 33 methods on the 32-bit float page are marked as having non-deterministic precision ([`f32`][rs-f32]; observed).
  PPSSPP's lag sync changes only when the host sleeps ([R1-44][n44-pace]);
  determinism added later as a mode left failures in Dolphin and Azahar
  ([R1-53][n53-threads]; [R1-36][n36-poor]),
  and Flycast reached it by removing sources of nondeterminism one at a time ([R1-52][n52]; an inference there).

### Corrections to the studies

- [R1-63][n63-poor] says the pacing options exclude one another by rules in help text.
  At the same commit, [`runloop.h`][ra-runloop-h] also holds a plan decided when rates are set (L708-L762),
  a record of which source held each frame (L428-L481), built from facts gathered each loop (L764-L801),
  and a test of the decisions ([`pacing_test.c`][ra-pacetest]); the record does not yet set a priority.
- [R1-61][n61-audio] says pacing uses dynamic rate control; the loop is paced by a wall-clock limiter,
  and rate control keeps the audio buffer against it ([`FrameLimiter.h`][me-limiter]).
- [R1-60][n60-pace] says the choice is audio or video, never both; the fast-forward event sets both
  ([`platform.cpp`][ar-platform], L38-L44).
  On macOS Metal with a variable-refresh screen, video timing is corrected ([`metal.cpp`][ar-metal], L470-L487).
- [R1-50][n50-pace] can add the three audio drivers and the two presets ([`drivers.cpp`][bs-drivers], L80-L150).

## Options and trade-offs

The first four options choose what holds the loop; the fifth is a layer over any of them.
All five assume the latency measures that cost nothing: late input reads and a short present queue.

### Audio as the clock, frames repeated or dropped

- **What:** the blocking audio write holds the loop at the console's true rate;
  the display shows the newest frame at each refresh, so frames repeat or drop.
- **Costs:** a visible hitch every few seconds near 60 Hz, every 10.1 s for the NES on 60 Hz (calculated);
  output latency rises with the audio buffer; hosts without a reliable audio clock,
  or with unreported delay such as AirPlay, hold the loop badly (inference).
- **Gains:** exact pitch and exact speed; works for any pair of rates, including 50 Hz content on 60 Hz.
- **Used by:** ares as its recommended choice, bsnes by default, and RetroArch's exact-rate path with vertical sync off
  (an inference in [R1-63][n63-drc]).

### The display as the clock, audio steered by rate control

- **What:** each frame is presented once at each refresh
  (or whole multiple);
  a closed-loop correction of at most about 0.5 % adjusts the resampling ratio to keep the audio buffer half full.
- **Costs:** pitch moves by up to 8.6 cents and speed by up to 0.5 %; only near rates;
  the display must have a stable rate, which phones do not promise.
- **Gains:** no dropped or repeated frames, and the correction also absorbs crystal drift, which every option needs.
- **Used by:** RetroArch by default, bsnes's "Dynamic Rate Control" preset, and in a timer-paced form Mesen.

### Exact rate with variable refresh

- **What:** a timer, or emulated time against the host clock, holds the content at its own rate,
  and a variable-refresh display shows each frame when made; rate control may stay on for drift only
  (inference; RetroArch's exact-rate sync bypasses it, and bsnes's adaptive preset turns it off).
- **Costs:** needs a variable-refresh panel and the host's support
  (tearing allowed on Windows; on macOS and Android, the present-timing interfaces in Findings, an inference);
  ares's correction is by trial and error.
- **Gains:** exact speed, no dropped frames, and pitch moves only by crystal drift.
- **Used by:** RetroArch's exact-rate sync, Mesen's variable-refresh setting, ares on Metal,
  and Dolphin's throttle with vertical sync off (inference for Dolphin).

### Wall-clock timer as the clock, display at a fixed rate

- **What:** a precise sleep-then-spin timer holds the content rate;
  a fixed-rate display under FIFO drops or doubles the odd frame,
  or a whole-number rate option rounds the rate to the display's.
- **Costs:** two clocks unless rounding or variable refresh is on, the weakness found in Mesen (inference);
  rounding changes the game's speed by 0.164 % for the NES.
- **Gains:** independent of audio hardware; the simplest loop for headless runs, tests, and fast-forward.
- **Used by:** Mesen and Dolphin; PCSX2 and SkyEmu keep a schedule of the same kind, by their studies.

### Run-ahead as a latency layer

- **What:** each host frame runs N hidden frames from a snapshot so the shown frame reflects input N frames early;
  preemptive frames re-run only when input changes.
- **Costs:** N + 1 frames of work a host frame, plus a save and a load; jitter if N exceeds the game's own lag;
  needs an exact snapshot that includes audio state, and a frame with output off.
- **Gains:** removes the game's own lag,
  which no pacing setting touches and which a forum tester found the largest link (lead).
- **Used by:** RetroArch, bsnes, ares, Mesen, DuckStation, and TetaNES; BizHawk through a scripting function
  (an inference in [R1-64][n64-script]).

### Recommendation

The evidence favours one clock for each session, chosen by a plan recomputed whenever the display rate,
the content rate, or the host's offer changes, and shown with its measured rate:
by default the display with rate control where the content is within about 0.5 % of the display rate
or a whole multiple; the content's own rate where the host reports variable refresh; and audio as the clock,
the wall-clock timer, and run-ahead, off by default, as options.
One clock, because RetroArch's code says that two hardware clocks holding its loop stutter
and ares overrides the user's choice with both; the display with rate control,
because the correction is needed anyway for crystal drift, and the NES, SNES,
and Game Boy on 60 Hz and 120 Hz panels fall inside the band, the Game Boy narrowly,
while the Neo Geo MVS at 59.19 Hz does not (calculated).
The owner decides; the latency defaults and the core contract this asks for are under Implications.

## Implications for Rustalgia

- The core contract is the input that pacing gives [R2-10][roadmap]:
  a call to run until a time or event that returns the emulated time reached, with a frame call built on it;
  the frame period and audio rate as exact ratios of the master clock, and each frame's actual length when it varies;
  native-rate samples with their count per batch; an exact, cheap snapshot that includes audio; frames marked kept,
  replayed, or speculative, and frames with output off; input pulled at the emulated moment of the read,
  with a report of what was read; and no sleep, host clock, or pacing inside the core,
  so that no pacing choice changes emulated results.
  It matches what [R1-30][n30-imp], [R1-61][n61-imp],
  and [R1-63][n63-imp] recommend for the call unit and extends it with frame kinds and input reports.
- The pacing plan is one frontend part for every host, which feeds [R3-09][roadmap]: pure decisions, each with a test,
  exhaustive where the inputs are few, as RetroArch keeps ([`pacing_test.c`][ra-pacetest]).
  Its latency defaults would be late input reads, a queue of one frame where the host allows, and restart after a stall;
  an automatic late frame start stays off until phase 5 measures it on phones,
  where heat lowers the headroom it needs (inference).
- iOS ([R3-02][roadmap]) has to show how CADisplayLink's target time, the 60 Hz game priority, the I/O buffer read back,
  and output latency on AirPlay routes feed the plan; the ProMotion findings set the questions.
- Android ([R3-04][roadmap]) has to choose between Swappy and the NDK Choreographer's frame timelines,
  use the frame-rate API with the exact rate, and follow PPSSPP's audio practice and performance hints;
  the host findings feed that choice.
- The quality targets ([R6-02][roadmap]) need a latency method before a number:
  a camera or photodiode rig with raw data, since no studied emulator publishes one, plus the pacing record
  (clock, measured rate, dropped and repeated frames) as a measured target.
- The replay spike ([R5-06][roadmap]) tests the rule that pacing never changes results:
  the same input on four hosts with different clocks and display rates gives identical frames only
  if host time enters the core as an input.
  A per-frame sync test of the kind [GGPO][ggpo] and [GGRS][ggrs-requests] provide, run in CI, belongs with it.
- The snapshot in [R2-08][roadmap] must be exact for audio state and cheap enough for several per frame,
  or run-ahead buzzes or misses its budget, as the libretro guide and the state-volume calculation show.

## Open questions

- How large is crystal drift between the audio and display clocks on the target phones and desktops?
  No fetched source gives a figure; a measurement in phase 5, alongside [R5-01][roadmap], would answer it.
- How much latency does each layer remove on Rustalgia's own hosts,
  and does an automatic late frame start hold up under thermal throttling?
  Only a run can say; a phase 5 measurement with a camera rig, not yet an item, would answer.
- Do 60 Hz frames on a 120 Hz ProMotion panel judder in practice?
  [R1-66][n66-open] leaves behaviour on 120 Hz displays open; a spike on a device in phase 5 would answer it.

## Sources

All were read on 2026-12-02.
Repository files are fixed by the commit in each address.
The closed paths named in Scope are not sources and are not listed.

Repository documents, read at `7238073`:

- Studies: [R1-30][n30], [R1-33][n33], [R1-36][n36], [R1-40][n40], [R1-42][n42], [R1-44][n44], [R1-50][n50],
  [R1-51][n51], [R1-52][n52], [R1-53][n53], [R1-60][n60], [R1-61][n61], [R1-62][n62], [R1-63][n63], [R1-64][n64],
  [R1-65][n65], [R1-66][n66], and [R1-67][n67].
- Primers [R1-01][n01] and [R1-04][n04]; syntheses [R1-90][n90] and [R1-92][n92].
- For the correction of 2026-12-04, read that day: [R2-13][n213-host].
- [ADR 0006][adr6], the [research guide][conv], the [roadmap][roadmap], and the [source register][register].

Emulators, open tier:

- RetroArch at `321fc95`: [`runloop.h`][ra-runloop-h]; [`runloop.c`][ra-runloop]; [`config.def.h`][ra-config];
  [`gfx/video_driver.c`][ra-vdrv]; [`CHANGES.md`][ra-changes]; [`pacing_test.c`][ra-pacetest];
  [`msg_hash_us.h`][ra-strings], searched and read at the lines cited; [`settings_def_video_sync.h`][ra-syncdefs];
  [`gl2.c`][ra-gl2]; [`d3d_driver_pacing.h`][ra-d3d]; [`libretro.h`][ra-header]; [`runahead.c`][ra-runahead].
- Dolphin at `44a1e00`: [`CoreTiming.cpp`][do-timing]; [`MainSettings.cpp`][do-main]; [`GraphicsSettings.cpp`][do-gfx];
  [`Present.cpp`][do-present]; [`PerformanceMetrics.cpp`][do-metrics]; [`AudioCommon.cpp`][do-audio];
  [`OpenSLESStream.cpp`][do-opensl]; [`VideoConfig.h`][do-vconfig], searched.
- ares at `1875ec6`: [`options.cpp`][ar-options]; [`platform.cpp`][ar-platform]; [`status.cpp`][ar-status];
  [`hotkeys.cpp`][ar-hotkeys]; [`metal.cpp`][ar-metal]; [`metal.hpp`][ar-metal-h].
- MesenCE at `7756516`: [`Emulator.cpp`][me-emu]; [`FrameLimiter.h`][me-limiter]; [`SettingTypes.h`][me-settings];
  [`DebugStats.cpp`][me-stats]; [`Renderer.cpp`][me-renderer].
- bsnes at `d217a2c`: [`drivers.cpp`][bs-drivers]; [`settings.hpp`][bs-settings]; [`platform.cpp`][bs-platform].
- PPSSPP at `1cd06ff`: [`FrameTiming.cpp`][pp-timing]; [`OboeContext.cpp`][pp-oboe];
  [`NativeSurfaceManager.java`][pp-surface]; [`PpssppActivity.java`][pp-activity]; [`PerformanceHint.cpp`][pp-hint].
- TetaNES at `f90064a`: [`control_deck.rs`][te-deck], doc comments.
- libretro documentation: [latency guide][lr-latency] and [run-ahead guide][lr-runahead] at `f184db4`;
  [run-ahead guide][lr-runahead-b] at `f25e7dd`.
- libretro forum, "An input lag investigation", leads: [first post][forum], [post 291][forum-291],
  [post 355][forum-355], [post 424][forum-424].

Libraries and language:

- [GGPO developer guide][ggpo] at `7ddadef`; GGRS at `5ad0e63`: [requests and events][ggrs-requests],
  [sparse saving][ggrs-sparse].
- docs.rs: wgpu 30.0.2 [`SurfaceConfiguration`][wgpu-config]; wgpu-types 30.0.2 [`PresentMode`][wgpu-types-mode];
  winit 0.30.13 [`MonitorHandle`][winit-monitor]; cpal 0.18.2 [`OutputStreamTimestamp`][cpal-ts].
- Rust 1.91.0 standard library: [`HashMap`][rs-hashmap]; [`f32`][rs-f32].

Platforms:

- Khronos: [VkPresentModeKHR][kh-modes], "latest" page with no version shown; [VK_EXT_present_timing][kh-timing],
  revision 3; [VK_AMD_anti_lag][kh-antilag], revision 1 of 2024-06-06.
- Microsoft: [flip model][ms-flip] and [variable refresh rate displays][ms-vrr], both dated 2018-05-31;
  [GetFrameLatencyWaitableObject][ms-waitable], dated 2018-12-05; [low latency audio][ms-audio], dated 2024-12-13;
  [`IAudioClock`][ms-clock] and [`GetPosition`][ms-position], no date shown.
- Android, by "Last updated": [Frame Pacing library][an-pacing], 2026-11-23; [frame rate][an-rate], 2026-12-01;
  [NDK Choreographer][an-choreo], 2025-01-15; [AAudio][an-aaudio], 2026-11-26; [audio latency][an-latency], 2026-10-23.
- Apple, no date shown, read through the documentation's JSON for the same pages: [CADisplayLink][ap-link];
  [ProMotion displays][ap-promotion]; [`displaySyncEnabled`][ap-sync]; [`maximumDrawableCount`][ap-drawables];
  [`setPreferredIOBufferDuration`][ap-iobuf]; [`outputLatency`][ap-outlat].
- Wayland Explorer, rendering the wayland-protocols texts: [presentation time][wl-presentation] (stable);
  [fifo][wl-fifo], [commit timing][wl-commit], and [tearing control][wl-tearing] (staging).

[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[an-aaudio]: https://developer.android.com/ndk/guides/audio/aaudio/aaudio
[an-choreo]: https://developer.android.com/ndk/reference/group/choreographer
[an-latency]: https://developer.android.com/ndk/guides/audio/audio-latency
[an-pacing]: https://developer.android.com/games/sdk/frame-pacing
[an-rate]: https://developer.android.com/media/optimize/performance/frame-rate
[ap-drawables]: https://developer.apple.com/documentation/quartzcore/cametallayer/maximumdrawablecount
[ap-iobuf]: https://developer.apple.com/documentation/avfaudio/avaudiosession/setpreferrediobufferduration(_:)
[ap-link]: https://developer.apple.com/documentation/quartzcore/cadisplaylink
[ap-outlat]: https://developer.apple.com/documentation/avfaudio/avaudiosession/outputlatency
[ap-promotion]: https://developer.apple.com/documentation/quartzcore/optimizing-iphone-and-ipad-apps-to-support-promotion-displays
[ap-sync]: https://developer.apple.com/documentation/quartzcore/cametallayer/displaysyncenabled
[ar-hotkeys]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/input/hotkeys.cpp
[ar-metal]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ruby/video/metal/metal.cpp
[ar-metal-h]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/ruby/video/metal/metal.hpp
[ar-options]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/settings/options.cpp
[ar-platform]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/platform.cpp
[ar-status]: https://github.com/ares-emulator/ares/blob/1875ec6ec4942e162b1ac84ed482dc8d960ed69f/desktop-ui/program/status.cpp
[bs-drivers]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/settings/drivers.cpp
[bs-platform]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/program/platform.cpp
[bs-settings]: https://github.com/bsnes-emu/bsnes/blob/d217a2c6a465959876c142076a526dac3c9329f4/bsnes/target-bsnes/settings/settings.hpp
[conv]: ../../README.md#conventions
[cpal-ts]: https://docs.rs/cpal/0.18.2/cpal/struct.OutputStreamTimestamp.html
[do-audio]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/AudioCommon/AudioCommon.cpp
[do-gfx]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Config/GraphicsSettings.cpp
[do-main]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/Config/MainSettings.cpp
[do-metrics]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/PerformanceMetrics.cpp
[do-opensl]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/AudioCommon/OpenSLESStream.cpp
[do-present]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/Present.cpp
[do-timing]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/Core/CoreTiming.cpp
[do-vconfig]: https://github.com/dolphin-emu/dolphin/blob/44a1e006d172b426c489581ee1c362b82438438d/Source/Core/VideoCommon/VideoConfig.h
[forum]: https://forums.libretro.com/t/an-input-lag-investigation/4407
[forum-291]: https://forums.libretro.com/t/an-input-lag-investigation/4407/291
[forum-355]: https://forums.libretro.com/t/an-input-lag-investigation/4407/355
[forum-424]: https://forums.libretro.com/t/an-input-lag-investigation/4407/424
[ggpo]: https://github.com/pond3r/ggpo/blob/7ddadef8546a7d99ff0b3530c6056bc8ee4b9c0a/doc/DeveloperGuide.md
[ggrs-requests]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/requests-and-events.md
[ggrs-sparse]: https://github.com/gschup/ggrs/blob/5ad0e634f98ddb7dd80aff9329a4b454e8945b45/docs/sparse-saving.md
[kh-antilag]: https://registry.khronos.org/vulkan/specs/latest/man/html/VK_AMD_anti_lag.html
[kh-modes]: https://registry.khronos.org/vulkan/specs/latest/man/html/VkPresentModeKHR.html
[kh-timing]: https://registry.khronos.org/vulkan/specs/latest/man/html/VK_EXT_present_timing.html
[lr-latency]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/latency.md
[lr-runahead]: https://github.com/libretro/docs/blob/f184db433bd476efdd70f21880980088f0f1ce71/docs/guides/runahead.md
[lr-runahead-b]: https://github.com/libretro/docs/blob/f25e7dda983271162e4bbb8ca247129d361f8f77/docs/guides/runahead.md
[me-emu]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Emulator.cpp
[me-limiter]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/FrameLimiter.h
[me-renderer]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Windows/Renderer.cpp
[me-settings]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/SettingTypes.h
[me-stats]: https://github.com/nesdev-org/MesenCE/blob/775651628f7c7339f22200746d80114ca6ba0deb/Core/Shared/Video/DebugStats.cpp
[ms-audio]: https://learn.microsoft.com/en-us/windows-hardware/drivers/audio/low-latency-audio
[ms-clock]: https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nn-audioclient-iaudioclock
[ms-flip]: https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/for-best-performance--use-dxgi-flip-model
[ms-position]: https://learn.microsoft.com/en-us/windows/win32/api/audioclient/nf-audioclient-iaudioclock-getposition
[ms-vrr]: https://learn.microsoft.com/en-us/windows/win32/direct3ddxgi/variable-refresh-rate-displays
[ms-waitable]: https://learn.microsoft.com/en-us/windows/win32/api/dxgi1_3/nf-dxgi1_3-idxgiswapchain2-getframelatencywaitableobject
[n01]: ../systems/overview/R1-01-primer-8-and-16-bit.md#what-accuracy-means-here
[n01-audio]: ../systems/overview/R1-01-primer-8-and-16-bit.md#audio
[n04]: ../systems/overview/R1-04-primer-modern.md#timing-threading-and-input
[n30]: ../../emulators/nintendo/R1-30-sameboy.md
[n30-imp]: ../../emulators/nintendo/R1-30-sameboy.md#implications-for-rustalgia
[n30-poor]: ../../emulators/nintendo/R1-30-sameboy.md#what-works-poorly
[n33]: ../../emulators/nintendo/R1-33-skyemu.md
[n33-pace]: ../../emulators/nintendo/R1-33-skyemu.md#pacing-and-threads
[n36]: ../../emulators/nintendo/R1-36-azahar.md
[n36-poor]: ../../emulators/nintendo/R1-36-azahar.md#what-works-poorly
[n40]: ../../emulators/sony/R1-40-duckstation.md
[n40-video]: ../../emulators/sony/R1-40-duckstation.md#how-video-is-produced
[n42]: ../../emulators/sony/R1-42-pcsx2.md
[n42-gs]: ../../emulators/sony/R1-42-pcsx2.md#the-gs-and-vu1-on-their-own-threads
[n42-pace]: ../../emulators/sony/R1-42-pcsx2.md#audio-and-frame-pacing
[n44]: ../../emulators/sony/R1-44-ppsspp.md
[n44-pace]: ../../emulators/sony/R1-44-ppsspp.md#display-pacing-and-latency
[n50]: ../../emulators/nintendo/R1-50-bsnes.md
[n50-pace]: ../../emulators/nintendo/R1-50-bsnes.md#audio-and-frame-pacing
[n51]: ../../emulators/nintendo/R1-51-snes9x.md#how-video-is-produced
[n52]: ../../emulators/sega/R1-52-flycast.md#how-state-is-saved-and-rollback-netplay
[n53]: ../../emulators/nintendo/R1-53-dolphin.md
[n53-pace]: ../../emulators/nintendo/R1-53-dolphin.md#audio-and-pacing
[n53-threads]: ../../emulators/nintendo/R1-53-dolphin.md#threads-and-determinism
[n60]: ../../emulators/multi-system/R1-60-ares.md
[n60-pace]: ../../emulators/multi-system/R1-60-ares.md#audio-and-pacing
[n61]: ../../emulators/multi-system/R1-61-mesen.md
[n61-audio]: ../../emulators/multi-system/R1-61-mesen.md#audio
[n61-contract]: ../../emulators/multi-system/R1-61-mesen.md#parts-and-the-console-contract
[n61-imp]: ../../emulators/multi-system/R1-61-mesen.md#implications-for-rustalgia
[n62]: ../../emulators/multi-system/R1-62-jgenesis.md#the-contract-between-a-core-and-a-frontend
[n63]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md
[n63-drc]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-audio-and-dynamic-rate-control
[n63-imp]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#implications-for-rustalgia
[n63-limits]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-api-limits-of-the-contract
[n63-poor]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#what-works-poorly
[n63-states]: ../../emulators/multi-system/R1-63-retroarch-and-libretro.md#the-frontend-save-states-rewind-run-ahead-and-replay
[n64]: ../../emulators/multi-system/R1-64-bizhawk.md#how-time-advances
[n64-script]: ../../emulators/multi-system/R1-64-bizhawk.md#tools-and-scripting
[n65]: ../../emulators/multi-system/R1-65-delta.md#video
[n66]: ../../emulators/multi-system/R1-66-provenance.md#video-audio-and-pacing
[n66-open]: ../../emulators/multi-system/R1-66-provenance.md#not-learnable-from-prose
[n67]: ../../emulators/multi-system/R1-67-rust-emulators.md
[n90]: ../synthesis/R1-90-functional-area-map.md
[n90-boundary]: ../synthesis/R1-90-functional-area-map.md#where-the-core-and-frontend-boundary-falls
[n213-host]: R2-13-input-and-peripherals.md#host-input-apis
[n92]: ../synthesis/R1-92-feature-baseline.md
[n92-core]: ../synthesis/R1-92-feature-baseline.md#features-that-constrain-core-design
[pp-activity]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/src/org/ppsspp/ppsspp/PpssppActivity.java
[pp-hint]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/jni/PerformanceHint.cpp
[pp-oboe]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/jni/OboeContext.cpp
[pp-surface]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/android/src/org/ppsspp/ppsspp/NativeSurfaceManager.java
[pp-timing]: https://github.com/hrydgard/ppsspp/blob/1cd06ff11dd7010123e0b5ada244f76597c42ea5/Core/FrameTiming.cpp
[ra-changes]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/CHANGES.md
[ra-config]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/config.def.h
[ra-d3d]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/common/d3d_driver_pacing.h
[ra-gl2]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/drivers/gl2.c
[ra-header]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/libretro-common/include/libretro.h
[ra-pacetest]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/samples/runloop/pacing/pacing_test.c
[ra-runahead]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runahead.c
[ra-runloop]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runloop.c
[ra-runloop-h]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/runloop.h
[ra-strings]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/intl/msg_hash_us.h
[ra-syncdefs]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/settings/settings_def_video_sync.h
[ra-vdrv]: https://github.com/libretro/RetroArch/blob/321fc95591f99e72d4f0dafeb6fd49fdf50f416d/gfx/video_driver.c
[register]: ../../../../.claude/hooks/source-register.txt
[roadmap]: ../../../roadmap/research.md
[rs-f32]: https://doc.rust-lang.org/1.91.0/std/primitive.f32.html
[rs-hashmap]: https://doc.rust-lang.org/1.91.0/std/collections/struct.HashMap.html
[te-deck]: https://github.com/lukexor/tetanes/blob/f90064aa861fb0bb6e76289393f6173bccf288f9/tetanes-core/src/control_deck.rs
[wgpu-config]: https://docs.rs/wgpu/30.0.2/wgpu/type.SurfaceConfiguration.html
[wgpu-types-mode]: https://docs.rs/wgpu-types/30.0.2/wgpu_types/enum.PresentMode.html
[winit-monitor]: https://docs.rs/winit/0.30.13/winit/monitor/struct.MonitorHandle.html
[wl-commit]: https://wayland.app/protocols/commit-timing-v1
[wl-fifo]: https://wayland.app/protocols/fifo-v1
[wl-presentation]: https://wayland.app/protocols/presentation-time
[wl-tearing]: https://wayland.app/protocols/tearing-control-v1
[r307-gpu]: ../hosts/R3-07-linux-platform.md#gpu-drivers-and-present-timing
[r307-wl]: ../hosts/R3-07-linux-platform.md#wayland-protocols-and-which-compositors-carry-them
