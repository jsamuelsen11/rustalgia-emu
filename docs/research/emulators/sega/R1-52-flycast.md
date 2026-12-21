---
title: Flycast
subject: Flycast
roadmap_item: R1-52
status: approved
date: 2026-11-30
---

# Flycast

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts, lineage, and hosts](#parts-lineage-and-hosts)
  - [How time advances](#how-time-advances)
  - [How the processors are executed](#how-the-processors-are-executed)
  - [Threads](#threads)
  - [How video is produced](#how-video-is-produced)
  - [How audio is produced](#how-audio-is-produced)
  - [How state is saved, and rollback netplay](#how-state-is-saved-and-rollback-netplay)
  - [Discs, persistence, peripherals, and networking](#discs-persistence-peripherals-and-networking)
  - [Tests and published results](#tests-and-published-results)
  - [History and maintenance](#history-and-maintenance)
  - [Licence and provenance](#licence-and-provenance)
  - [Not learnable from prose](#not-learnable-from-prose)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

Flycast is "a multi-platform Sega Dreamcast, Naomi, Naomi 2,
and Atomiswave emulator derived from reicast" ([README][readme]).
It is known for the number of hosts it runs on, its libretro core, rollback netplay,
and an automated run of about 900 games whose results it publishes.
This note asks what its design teaches Rustalgia, and studies it from prose, lists of commit titles,
and published test data only; no code of Flycast was read.

The prose says little about design.
The README is an install guide, and the notes of the thirteen [releases][releases] are lists of features and, from v2.3,
of games fixed; one is empty.
The project's user guide is a wiki that the [register][register] closes.
[Commit titles][commits], release notes, and [libretro's page][lr] give an outline and no more:
an interpreter and recompilers for four host architectures behind one interface, a cycle counter with a scheduler on it,
a renderer on its own thread by default in the libretro core, and five graphics back ends.
How any of them works is not in anything read.

The points that matter most to Rustalgia are four.
By its commit titles, rollback netplay was reached by saving the whole machine fast
and by pinning down sources of nondeterminism one by one, with several accuracy features switched off
while it runs (inference); the titles are a checklist of what a core has to fix.
The [published game run][fc-tests] is addressed by commit and keeps a log and a screenshot for each game,
but nothing published shows the screenshot compared with anything, so its 99.8% shows that the games ran,
not that they were right (inference).
Accuracy is offered by option and by game, and timing looks tuned against games
(inference from commit titles); no stated goal or hardware oracle was found in the prose read.
The licence grant is a bare GPL version 2 text, the design is recorded in no prose read,
and one person wrote most of the history since 2018 and holds the stores and the builds site.

The note recommends a scoped reader session,
held after a check of the licence notices and after the open code of old Redream has been read directly;
the owner decides.
The check was made on 2026-12-12 and Flycast stays walled:
every notice that names a GPL version allows "any later version",
but 227 of Flycast's 629 own code files state no licence (["Licence and provenance"](#licence-and-provenance)).

## Scope

- **Version and date.**
  The head of `master` on 2026-11-28 and 2026-11-30, commit `12a7f18b81c0c7dc2e52c29b6615c7fe0d496ee5`, dated 2026-11-24
  ([commit list][commits]; observed).
  The latest release is v2.7, tagged on 2026-08-14 and published on 2026-08-19 ([releases][releases]; observed).
  The `dev` branch was read as a list of titles up to 2026-11-29 ([commit list of `dev`][commits-dev]).
- **Kinds of source.**
  The repository's [README][readme] and [licence file][licence-file] at that commit; the thirteen release notes;
  repository metadata; the lists of commits, tags, branches, and contributors, of which only titles, dates,
  and author names were read; the project's [builds page][builds] and [test results page][fc-tests],
  with the result data they load; [libretro's page on the core][lr] and its [Dreamcast compatibility page][lr-compat];
  the [Google Play][play] and [Flathub][flathub] listings; and the READMEs of [parallel-dc][pdc], [Flycast Dojo][dojo],
  [Reicast][reicast], [inolen/redream][redream-readme], [SingleStepTests sh4][sst-sh4],
  and the closed `snickerbockers/dc-arm7wrestler`.
  No issue, pull request, discussion, single commit, comparison, or download was opened.
- **Licence, tier, and code.**
  The family survey records Flycast's licence, tier, closed parts, and hazards
  ([R1-23, "The emulators compared"][survey-compared] and ["Flycast and its forks"][survey-flycast];
  [R1-25][r125-naomi] for the arcade boards).
  This note builds on those passages and does not repeat them.
  Flycast is walled, and a walled emulator is read as prose only unless the owner starts a reader session
  ([ADR 0006][adr6]);
  none was started, so no source, build, script, test, or data file of Flycast or of a fork was read.
  The survey [recommended][survey-rec] a reader session for this study; this batch does not hold one.
  A later reader session, on 2026-12-12, read only the leading licence comments of the code files
  (["Licence and provenance"](#licence-and-provenance)).
- **Nothing was built or run.**
  Every result here is a published one.
- **Deliberately not examined.**
  `thearcadestriker/flycast-wiki`, the user guide to which the README sends readers, and `dcnet.flyca.s`,
  the online service's site, which redirects to it: both are closed in the register, so neither is a link.
  The high-level BIOS inside Flycast's tree: closed whatever the tier; no path is named because no tree was listed.
  `flycast-builds.s3.fr-par.scw.cloud`, which serves the build downloads.
  The screenshots on `flycast-tests.s3.fr-par.scw.cloud`, which are images of commercial games;
  the host is not a link for that reason, and only its result files, seven logs, and two date headers were read.
  Neither host was in the register; lines for both are added in the same change.
  The source guard blocked four requests, none retried
  (research log):
  a build-status badge of the repository, its community-profile endpoint, the commit list of `pond3r/ggpo`,
  and `libretro/docs`.
  Neither repository was registered; lines for both are added in the same change, from their licence metadata.
  A request for `CONTRIBUTING.md` at the repository's root returned 404
  (research log); no file named CHANGELOG, NEWS, AUTHORS, or the like was probed, because no file listing was read.
- **Sections skipped under the hazard rule.**
  No open-tier file was read, and no code file was opened at all, so no file and line range applies.
  Commit titles that name the high-level BIOS were seen in the list and are not described.
  Lines of the commit list and the release notes that name arcade security, cartridge decryption,
  or card and chip data were seen and nothing of them was recorded; arcade card, tag-reader,
  and network-board items of v2.2 to v2.7 are not described beyond the category "card readers".
  The libretro page's "BIOS" section, a table of firmware archive names with a checksum
  (lines 379 to 429 of the filtered text): not recorded.
  One gatherer printed it once while reading and deleted it from the saved copies (research log).
  One line of the page's "General Flycast Issues" that names a checksum was deleted unread in the fix pass
  (research log).
  The README's lines 97 to 103, a block of build commands: nothing taken.
  The lists of games fixed in release notes v2.3 to v2.7: counted, 77 entries over five releases, and not copied.
  The Flycast Dojo README: five code blocks dropped by the filter,
  and its text on matching game and non-volatile memory files not used beyond the one point cited.
  The test result files list the titles of the games tested: only counts were taken, and one example.
- **How the claims were checked.**
  The process is reported by those who ran it and no source shows it (research log).
  Four evidence gatherers, one for each of structure and timing, video and audio and state, accuracy and tests,
  and project and weaknesses, fetched the pages one at a time, through a filter that drops code blocks,
  and confirmed quotations against the raw text.
  This note was written from their reports alone,
  by a writer who fetched no source and confirmed each quotation again against the gatherers' saved copies.
  Four independent verifiers who saw only the note then re-checked it,
  and a fix pass fetched each disputed source again and applied their findings: three passes in all.
  A claim with no marker rests on the original text; markers follow the [research guide][guide].
  A commit title is its author's one-line label and not evidence of what the change does,
  so a claim from a title is marked as observed and cited by the title's date or period,
  and what a change does or why it was made is marked as an inference.

## Architecture

### What the prose can and cannot show

Flycast's own prose is thin.
The [README][readme] is 107 lines of badges, download channels, and install steps for each host; it has no feature list,
no status table, and no statement of method, and it holds none of the words "accurate", "accuracy", "compatibility",
or "compatible" (searched the whole file).
For features and configuration it points to the closed wiki.
Of the thirteen [release notes][releases], v1.0 is empty and v2.3.2 is one sentence;
the others are bullets of features and, from v2.3, lists of games fixed with at most a few words of cause in brackets.
None explains what was wrong in the emulator, and the words "interpreter", "recompiler", and "dynarec" appear in none
(searched all thirteen).
No design document, changelog file, or contributing guide was found
(searched: the README, the release notes, and the builds page; the root `CONTRIBUTING.md` is absent).

Four kinds of statement are therefore kept apart below.

- **What the project's prose states**, cited to the README, a release note, or the builds page.
- **What libretro's page states.**
  It is libretro's text about the options of the libretro core, not the author's and not about the standalone program;
  its footer gives a last update of 22 October 2026 (observed), and it may lag the core.
- **What a commit title shows**, marked as observed.
  The `master` list holds 7,411 commits (calculated from the list's pagination).
  One gatherer read the 5,200 newest titles, back to 2018-08-07, and the others the 3,500 to 3,700 newest,
  back to 2020-03-29 or 2019-11-03; a count below names the set it was made on.
  Counts by keyword are approximate.
- **What follows by reasoning**, marked as an inference.

What only a reader session could show is gathered at the end,
under ["Not learnable from prose"](#not-learnable-from-prose).

### Parts, lineage, and hosts

**Lineage.**
Flycast descends from Reicast, whose own [README][reicast] says the project "is no longer active"
and points users to a derivative such as Flycast.
Reicast in turn derives from nullDC ([R1-23, "Reicast and nullDC"][survey-reicast]; secondary).
The repository was created on 2018-04-27 and GitHub does not mark it as a fork
(metadata; observed),
but its history is Reicast's: the oldest commit in the list is the import of a project,
dated 2013-12-19 and attributed to the author who signs Reicast's README (observed),
and 1,851 commits predate the repository ([commit list][commits]; calculated from the list).
No reason for the fork is stated in anything read
(searched: the README, the licence file, the release notes, the store listings, the libretro page,
and the three fork and parent READMEs).

**Systems.**
The [Play listing][play] says "It runs most Dreamcast games
(including Windows CE ones) as well as arcade games for Naomi, Naomi 2, Atomiswave and System SP."
NAOMI 2 arrived in v2.0 and System SP in v2.2 (release notes).
Arcade boards are supported; this note records nothing of their security hardware
([R1-25][r125-naomi] covers the boards).

**Hosts and frontends.**
The README gives install steps for Android, Linux, macOS, and the Xbox One and Series consoles,
and shows downloads or build badges for Windows, the Nintendo Switch, and BSD (observed).
The release notes date the additions: Apple Silicon (v1.1); iOS, the Switch, and a "New Libretro core" (v1.2);
the Xbox consoles (v1.3); a Google Play release (v2.4).
The libretro core has lived in the same repository since v1.2,
and titles with a libretro prefix run to 2026-10-27 (observed).
The older fork kept by libretro is now [parallel-dc][pdc], which "has since been developed independently" (its README).
GitHub marks that repository as a fork of Reicast created on 2016-12-04, before Flycast's repository existed
(metadata; observed), which completes the [survey][survey-flycast].

Removed hosts are covered under ["History and maintenance"](#history-and-maintenance).
How the core and the two frontends are divided, and what the core asks of a host, is not stated anywhere.

The diagram shows the parts that the prose and the titles name.
It is not a map of the code, and the arrows are this note's inference of which part feeds which; no source states them.

```mermaid
flowchart TB
    fe["Frontends: standalone program, libretro core"]
    subgraph machine["Emulated machine"]
        cpu["SH-4: interpreter, or a recompiler for one of four host architectures"]
        sched["Cycle counter and event scheduler"]
        snd["Sound: ARM7 and optional DSP, each with recompilers"]
        gd["GD-ROM drive: disc images or a host optical drive"]
        bus["Controller port bus: pads, memory units, other devices"]
        net["Modem and broadband adapter"]
        pvr["PowerVR2 lists and the NAOMI 2 geometry stage"]
        hle["High-level BIOS: optional, closed to this project"]
    end
    rend["Renderer thread: OpenGL, OpenGL ES, Vulkan, Direct3D 9, Direct3D 11"]
    aud["Host audio back ends"]
    st["Save states, in-memory states, rollback"]
    fe --> cpu
    cpu --> sched
    sched --> snd
    sched --> gd
    sched --> bus
    sched --> net
    cpu --> pvr
    hle --> cpu
    pvr --> rend
    snd --> aud
    st --> machine
```

### How time advances

No release note or README line describes the time base.
The commit titles give a dated outline, all of it observed from titles and none of it confirmed.

| Date | What the title or note says |
| --- | --- |
| 2019-05-02 | Speed limiting relies on slowing emulated time and not on the frame rate |
| 2019-05-14 | Windows CE work brings better counting of SH-4 instruction cycles |
| 2021-10-07 | The SH-4 scheduler is fixed and one common cycle counter is used |
| 2023-03-07 and -08 | More accurate cycle counting, first for the SH-4, then in the recompiler |
| 2023-03-30 | An option to underclock or overclock the SH-4; shipped in v2.2 |
| 2023-10-16 | Penalty cycles are limited to the first three memory operations |
| 2024-01-22 | Overclocking is disabled for rollback and online games |
| 2026-02-05 | "sh4: increase timers resolution" |
| 2026-03-17 | The renderer detects the game's frame rate and adjusts the swap interval; shipped in v2.7 |

That time is driven by a count of SH-4 cycles with a scheduler of timed events on it,
and that cycle costs are approximate and were refined at least twice, are inferences from the table.
That a clock-rate option can exist at all shows device timing to be derived from the cycle count
and not fixed by a bus-exact model (inference).

Device timing looks tuned against games.

- **Disc.**
  Titles read "gdrom: increase gdrom ticks by 10%" (2023-11-23) and speak of a longer delay for small DMA transfers
  (2025-01-31; observed).
  The v2.5 note says "GD-ROM arcade games load time reduced to zero." and "Improved GD-ROM access time,
  particularly with HLE BIOS."
  The [libretro page][lr] has an option named "GD-ROM Fast Loading (inaccurate)", enabled by default
  (first value listed; observed).
  That the drive has a timing model that can be shortened is an inference; no seek or read figure is in prose.
- **Controller port bus.**
  One title reads "maple: yet another maple timing change" (2025-01-28; observed).
- **Timers and DMA.**
  Four titles of 2022-11 to 2023-03 say "more accurate" of the controller port's payload size calculation
  (in a title that also lowers its transfer rate),
  the SH-4's DMA controller, and cycle counting; one names a demo program that it fixes,
  and none names a hardware measurement (observed).

One fork README bears on the same ground from outside. [parallel-dc][pdc] lists among its changes "an optional
cycle-accurate timing model" (secondary for Flycast).
That upstream has no such model is an inference from a fork's claim about itself.

### How the processors are executed

**SH-4.**
An interpreter and a recompiler both exist and were placed behind one common interface on 2024-11-07,
and a build with no recompiler is kept working ("fix build without dynarec", 2024-12-14; titles, observed).
Titles among the 5,200 name recompiler back ends for x86-64, 32-bit x86, 32-bit Arm, and 64-bit Arm;
none names a RISC-V back end (searched the 5,200 titles for "risc"), and a title of 2019-08-30 removes a browser target.
This supports, at title level, what the [survey][survey-flycast] gave from memory.

The recompiler has an intermediate stage: a title of 2019-06-04 begins a static single assignment form,
and one of 2022-12-23 speaks of register allocation and of avoiding "some interpreter fallbacks" (observed).
That blocks pass through an intermediate form with optimisation passes,
and that an operation with no native form falls back to the interpreter, is an inference.
The README of parallel-dc says that in the fork "every instruction now has a recompiled form",
which implies that in Flycast some do not (secondary; inference).

Other points that titles show (observed):

- A memory mode named only by an abbreviation is supported or left out host by host
  (2021-07-13, 2024-01-22, 2025-01-02).
  That it is a host virtual-memory mapping of guest memory, with a slower path where a host lacks it,
  is an inference from the abbreviation.
- Checks for self-modifying code were made an option with three levels,
  and the full check was made the default the same day (2019-03-29).
- The approximate vector operations were first given reduced precision on x86 (2019-12-17)
  and later computed in double precision (2024-06-12; Arm on 2025-01-27).
  No hardware comparison is published, so the survey's [open question][survey-open] on those instructions stands.
- Corrections continued on `dev` in the days read:
  a delay-slot ordering fix in the interpreter and saturation for two multiply-and-accumulate instructions
  (2026-11-26 to 2026-11-29).

**Memory management.**
Full emulation of the memory management unit is a separate mode for Windows CE games.
The libretro option "Force Windows CE Mode" is described as "Enable full MMU
(Memory Management Unit) emulation and other settings for Windows CE games.", disabled by default.
Support arrived one recompiler at a time: a branch in 2019
(merge titles to 2019-07-30; observed),
32-bit Arm in v1.2, and 32-bit x86 with "Improved detection of Windows CE games" in v2.2 (release notes).
Titles show the manual option replaced by detection on 2023-02-18,
the unit enabled on demand in January 2026 when a guest creates certain mappings, and, on `dev`, "mmu:
use full MMU for non-WinCE games" (2026-11-26; observed).
That the full unit has been a slower path entered on evidence from the guest, and is now moving towards the default,
is an inference.

**ARM7 and the DSP.**
Titles show recompilers for the sound processor on x86-64 and 64-bit Arm, and for the DSP on x86-64, 32-bit x86,
and both Arm widths, added between 2019 and 2021, with an ARM7 interpreter kept for some instructions
(2023-01-22; observed).
The libretro core's "Enable DSP" option is on by default: "Improves the accuracy of generated sound,
but increases performance requirements."

How often the ARM7 runs against the SH-4 is not stated.
The `dc-arm7wrestler` README says some emulators draw its text slowly
because they do not interleave the two processors tightly, and names no emulator
(closed, so prose only and no link; [R1-23, "Tests"][survey-tests]).

### Threads

In the libretro core the guest processor and the renderer run on separate threads by default.
The [libretro page][lr] says of "Threaded Rendering", whose first listed value is enabled:
"Runs the GPU and CPU on different threads.
Highly recommended."
Nothing read states the standalone program's default.
Two of its options apply only with threading on: "Delay Frame Swapping",
"Useful to avoid flashing screens or glitchy videos", and "Auto Skip Frame",
which will "Automatically skip frames when the emulator is running slow."

The standalone program gained a "Single-threaded mode" in v1.3 ([release notes][releases]).
Its title is dated 2021-09-29, 27 days after the first rollback title of 2021-09-02 (observed);
that the mode was introduced for rollback is an inference.

Titles record repairs to thread safety over five years: races on start and stop
(2021-08-05, 2024-09-23),
a deadlock on restart of the processor (2024-10-12), synchronisation in the Vulkan renderer (2026-09-28),
and a rule that the libretro frontend is not called from the emulator thread (2026-10-23; observed).

[parallel-dc][pdc] says its own threaded rendering was reworked to give one emulated frame for each frontend call,
with no skipped frames and "output identical to non-threaded rendering" (secondary).
That upstream's threaded path can skip frames and differ from the single-threaded output is an inference from that claim
and from the frame-skip option.
What crosses the thread boundary is not stated.

### How video is produced

**Back ends.**
Five are named: OpenGL, OpenGL ES, Vulkan, Direct3D 9 (v1.1), and Direct3D 11 (v1.3)
([README][readme], "Dependencies"; [release notes][releases]; [Play listing][play]).
Vulkan serves macOS from v1.3.
No Metal renderer and no software renderer is stated
(searched: the README, the release notes, the libretro page, the Play listing, and 3,500 titles for "metal",
"software rend", and the like).

**Translucent polygons.**
The libretro core offers three sorting modes, labelled "Per-Strip
(fast, least accurate)",
"Per-Triangle (normal)", and "Per-Pixel (accurate, but slowest)" ([libretro page][lr], "Video").
The same page says: "Polygon sorting issues can make objects appear distorted.
Use Per-Pixel Alpha sorting for accurate rendering (at the expense of performance)."

Per-pixel sorting reached the back ends unevenly.
A footnote of the libretro page ties it to the Vulkan driver;
a title of 2021-12-11 adds a per-pixel renderer for Direct3D 11,
and one of 2022-10-05 enables its options in the libretro core; v2.6, of January 2026,
brings "Per pixel rendering with OpenGL ES on mobile"; and nothing mentions it for Direct3D 9
(searched 3,500 titles; observed).
The mode has bounded storage: titles make a maximum number of layers and a pixel buffer size into options
(2021-07-06, 2022-05-05),
and three of 2024 raise the layer limit for some games, unnamed in the titles,
one of them "Set OIT max layers for more games" (observed).
No figure is in prose.
The README of parallel-dc says its own renderer draws frames
that exceed the buffers "in bands instead of losing pixels";
that upstream can lose them is an inference from a fork's claim.
Of 3,500 titles, 51 name the per-pixel mode, spread over 2021 to 2026 (counted by text match).

**Framebuffer and render-to-texture.**
"Full framebuffer emulation" was added in V2.1 for one named game and for homebrew, with dithering in v2.2
(release notes).
The libretro core's render-to-texture buffer option is off by default,
and titles keep a list of games for which rendered textures are copied back into emulated video memory
(2025-12-29, 2026-11-22; observed).
That the copy is off by default and switched on by game is an inference; its cost is not stated.

**NAOMI 2.**
Titles of January to March 2022 state that the board's extra geometry stage does transform and lighting on the host GPU,
with support added for Direct3D 11, Vulkan, and in part for OpenGL ES 2 (observed).

**Host differences.**
Release v2.0 says that one option "fixes many rendering issues with AMD GPUs",
and v2.5 and v2.6 each fix per-pixel mode on one mobile GPU family (release notes).

**Enhancements.**
Widescreen has two mechanisms in the libretro core
(libretro page):
"Widescreen Cheats", which "Activates cheats that allow certain games to display in widescreen format.",
and "Widescreen Hack", which will "Draw geometry outside of the normal 4:3 aspect ratio.
May produce graphical glitches in the revealed areas."
The first is a list of patches for each game kept by the project: 36 of 3,500 titles mention widescreen,
about 30 of them to add or adjust a patch (counted by text match).
Release v2.6 says "Texture upscaling is no longer available" and gives no reason.

### How audio is produced

Almost nothing about audio is in prose; the titles below are observed.

- **Generation.**
  Samples were once produced in batches.
  Titles force batching off for Windows CE games (2019) and for rollback (2021-09-13),
  one of 2022-12-05 speaks of removing it, and one of 2024-11-01 reads "aica: don't batch samples".
  That batching traded timing accuracy for speed and was dropped for every game by 2024 is an inference.
- **Hardware checks.**
  A title of 2025-10-27 says envelope and loop behaviour were fixed "from real hw tests",
  and the v2.6 note lists an improved envelope generator.
  No test program or capture is published.
- **Output.**
  Titles name at least six host back ends in the 3,500 newest
  (nine in the 5,200 newest), one of them for Android, and build options to choose them (2024-11-14).
  No prose lists them, so the set may be incomplete.
- **Latency and sync.**
  The work is done for each back end and shows no single design:
  a dedicated thread for one (2021-04-19) and a 200 ms limit on a blocking write for another (2026-11-13).
  One fix bounds a queue of messages to the renderer "to fix libretro audio drift" (2026-07-04).
  That a blocking audio write paces emulation on at least one host is an inference.
  Whether audio is stretched or resampled to hide a speed mismatch is not stated
  (searched 3,500 titles for "stretch", "resampl", and "underrun": no audio match).

### How state is saved, and rollback netplay

**Save states.**
The standalone program has ten slots, loading and saving at start and exit (v1.1), hotkeys (v2.2), and thumbnails (v2.4)
([release notes][releases]; [Play listing][play]).
No prose states the format.
Titles show the following (observed).

- States carry a version, and old versions are cut at intervals: "savestates: dropping support
  for old formats" (2023-01-31), and a cut of states older than version 16 and of old libretro states (2024-04-16).
  Other titles keep compatibility across a change on purpose (2023-01-11, 2025-02-04).
  No release note announces a cut (searched all thirteen for "state"),
  so a user learns of one only from the commit list (inference).
- Serialisation was rebuilt on a new framework on 2021-11-13, two months after rollback began,
  and moved into the components on 2023-01-31.
- Loading was hardened in October 2026: titles check buffer lengths and reject invalid values instead of aborting.
- States held in memory were added on 2026-02-25.
- States are refused in some modes: under rollback, and with a linked external device (2026-01-17).

The [libretro page][lr]'s feature table marks states as supported and rewind and netplay as unsupported (observed).

**Rollback.**
"GGPO netplay" shipped in v1.3 on 2022-04-09.
The work runs from a first title on 2021-09-02 to a merge on 2021-12-23, and about 50 titles name it (observed).
The titles list what rollback required, each as its author's label:

1. The real-time clock is fixed while netplay is on (2021-09-04).
2. Peers verify checksums of the BIOS, the game, and a save state (2021-10-16),
   with verification data exchanged during synchronisation (2021-10-01).
3. Audio batching is forced off (2021-09-13).
4. Fast-forward, cheats, and save states are disabled online, and only changed memory is saved: "ggpo:
   always save delta ram" (2021-09-08), with the watch on memory writes made cheaper on 2022-12-10.
5. Analogue inputs are zeroed or sent as digital values, and unused inputs are initialised to zero
   (2021-09, 2022-11-29); one title fixes a verification mismatch caused by an uninitialised variable (2021-10-15).
6. Rendering gets a timeout under rollback or without threading (2021-10-01),
   and input is polled late in the single-threaded mode (2021-09-30).
7. Features are switched off under rollback: full framebuffer emulation (2022-12-17),
   the NAOMI 2 geometry stage while rolling back (2022-02-01), and overclocking (2024-01-22).

That Flycast reached rollback by a fast save of the whole machine
and by removing named sources of nondeterminism one at a time, and not from a core designed to be deterministic,
is an inference from that list.
Nothing in the prose read says that two host architectures stay in step;
that item 2 checks only the state from which play starts is an inference.

The fork [Flycast Dojo][dojo], "with a focus on netplay features and replay", tells players to hold the same files,
"or else you will be looking at different game states entirely" (its README).
That is the fork's design, and it shows the same dependence on an identical start (inference).

### Discs, persistence, peripherals, and networking

**Discs.**
The libretro core loads CDI, GDI, CHD, and CUE with BIN images, and lists of discs for games with several
([libretro page][lr], "Extensions").
Release v2.5 adds "Hardware CD/DVD/BD-ROM support", reading a disc in a host drive ([release notes][releases]).
Subchannel handling appears in titles only: one generates raw subcode (2022-04-27),
and one on `dev` returns two identifying codes in subcode replies (2026-11-22; observed); no prose mentions it.

**System software.**
A high-level BIOS exists as an option: "Force use of high-level emulation BIOS.", disabled by default,
and the libretro page marks the Dreamcast BIOS as optional (seen by one gatherer in the section not recorded).
Release notes v2.2 and v2.5 mention it as an existing part.
It is closed for Rustalgia ([survey][survey-flycast]); this note records that it exists and nothing else.

**Persistence.**
Without an option, the libretro core's "all games share 4 VMU save files"; options give each game its own first unit,
or four (libretro page, "Visual Memory Unit").

**Peripherals.**
Release notes name pads, memory units, light guns, a microphone, and adapters for real controllers (v1.1 to v2.6).

**Networking.**
The Play listing states "modem and LAN adapter emulation".
Titles of December 2025 to March 2026 add modem protocol layers, and v2.7 lists "Improved modem emulation" (observed).
Release v2.5 introduces "DCNet: a free dedicated VPN service for Dreamcast games
that only needs a basic Internet connection."
Titles take it from experimental (2025-01-09) to enabled by default (2026-02-10; observed).
Release notes also name a link cable (v2.3) and project-run servers for matching and rankings
(v2.2, v2.6), so the author runs services as well as the emulator (inference).
Titles speak of patches applied to named games for online play (2025-05-21; observed).

### Tests and published results

**What the project states.**
One sentence: "Automated test results are available from the builds page as well." ([README][readme], "Downloads").
Neither the README nor any release note mentions unit tests, hardware tests, or an accuracy goal
(searched both for "test"; the word "hardware" occurs once in the thirteen notes, for host optical drives).

**The game run, as published.**
The [builds page][builds] lists, for each commit of a branch, a download for each host and a link to test results;
it warns that "The master branch should be relatively stable."
The link appears only where result data exists, so a commit without a run is silent and not marked as untested
(page script; observed).
The [test results page][fc-tests] takes a commit hash and loads seven result files:
three Dreamcast regions and four arcade boards.
The loads are chained, so one missing file ends the page with "No Test Found";
that a partial run would look like a missing one is an inference.
The data sits on `flycast-tests.s3.fr-par.scw.cloud`, not linked for the reasons Scope gives.

Each record has seven fields: name, region, system, status, duration, screenshot, and log.
Status has two values, "OK" and "FAIL" (test data, two runs; observed).
A test replays recorded controller input into the game and then ends;
a passing log ends shortly after it reports that the replay has finished (one log; observed).
The page shows a thumbnail of one screenshot and a link to the log.

**Nothing is compared.**
No field, page element, or log line read records a reference image, a hash, or a difference
(page script; data fields; the logs read; observed).
That a pass means "ran the recorded input to the end with no fatal error or time-out",
and that the image is judged by eye if at all, is an inference.
Whether the harness compares images out of sight cannot be told from prose.
This completes the [survey's table][survey-tests], which gives the oracle as "boot and screenshot".

The logs show one host: a desktop graphics card, the Vulkan renderer, and a 640 by 480 window (three logs; observed).
The other back ends and the Arm recompilers are therefore outside the published runs (inference),
and which SH-4 core the run uses is not shown.

**Counts.**
Each cell gives games passed over games run, counted from the data on 2026-11-30.

| Run, commit date | US | EU | Japan | Naomi | Naomi 2 | Atomiswave | System SP | All |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `d3c90b0`, 2026-09-06 | 233/235 | 233/235 | 227/227 | 164/167 | 12/12 | 27/27 | 10/10 | 906/913 |
| `e670746`, 2026-09-18 | 233/235 | 234/235 | 226/227 | 162/167 | 12/12 | 27/27 | 10/10 | 904/913 |
| `83757b3`, 2026-11-27 | 236/236 | 230/230 | 225/225 | 165/167 | 12/12 | 27/27 | 10/10 | 905/907 |

The middle row confirms every figure the survey gives.
The Dreamcast sets changed size between runs, so the runs are not over one corpus.
How the roughly 230 games for each region were chosen is not stated.
One example of a failure in run `e670746` is the US release of Hydro Thunder.

All four Dreamcast failures of that run end in a fatal error raised in the input-replay step,
and the one read in full reports an automation time-out of five seconds; both failures of the newest run stop 0.4 s in,
with a report that the game failed to load (six logs; observed).
That the last two are faults of the test set and not of emulation is an inference.

**Frequency and cost.**
Of the 515 newest commits on `dev`, three have published results, and the two newest on `master` have none
(one request for each commit; research log).
The durations of the newest run sum to about 42,700 s, or 11.9 hours if run one after another (calculated).
That the run is an occasional check before a merge and not a gate on each change is an inference: "gdrom:
fix regressions" is dated the day run `e670746`'s results were uploaded (observed).

**Unit tests.**
They exist by titles only: tests for the SH-4 and its floating-point unit, the sound processor, save states,
disc index parsing, an input mapping parser, and network code (2021 to 2026; observed).
Titles that repair them on Windows, Apple hosts, and macOS, and "fix test build" of 2026-11-28,
suggest that continuous integration builds them (inference; no workflow file was read).
The README's five badges are named for builds, not tests, and their state could not be read (research log).
No count, coverage, or result is published.

**Hardware.**
Two titles in about 3,700 cite the real machine: the audio fix above,
and one of 2026-02-10 that resets a video converter "as on real hw" (observed).
Who ran the tests, with what program, and whether results exist anywhere is not stated.

**Third parties.**
No published result for Flycast was found
(searched: the survey's test table and its sources, and the READMEs of SingleStepTests sh4, `dc-arm7wrestler`,
and parallel-dc).
[SingleStepTests sh4][sst-sh4] was generated from Reicast's interpreter:
"Any bugs present in Reicast will be reproduced in this test".
Passing it would show agreement with Flycast's ancestor and not with hardware (inference).
The [libretro compatibility page][lr-compat] is dated 20 July 2020, before v1.0, and lists two games.
No compatibility list published by the project was found
(searched: the README, the release notes, the builds page, and the branch list).

### History and maintenance

**Authorship.**
Of 7,411 commits on `master`, 3,809 carry the main author's account:
51% of all history and 69% of the 5,560 commits dated from the repository's creation
([commit list][commits]; calculated from the list).
The [contributors list][contributors] puts the next accounts at 971, 400, 209, and 162 commits (observed).
Release notes welcome 44 first-time contributors over V2.1 to v2.7 (counted).
No second maintainer is named in anything read, and the builds site and the store listings are in the main author's name
([builds page][builds]; [Flathub][flathub]; [Play listing][play]).
That direction, release, and the servers rest on one person is an inference.

**Cadence.**
The `master` list holds between 380 and 866 commits for each year from 2019
(counted from the saved list of the 5,200 newest; 380 is 2026 up to 2026-11-24).
Three years of work preceded the first tagged release.
The thirteen releases run from v1.0 on 2021-05-28 to v2.7 on 2026-08-19,
about four months apart at first and mostly five to eight since 2023, with v2.3 and the v2.3.2 repair sooner
([releases][releases]; calculated from publication dates).
There are three channels: tagged releases, "regular builds from the `master` branch with recent fixes and updates",
and nightly builds of `dev` ([README][readme], "Downloads").

**Withdrawals.**
Support for iOS was added in v1.2, repaired in v2.3.2, and dropped:
a commit titled "dropping iOS support" is dated 2025-06-06, and v2.6 says "iOS is no longer supported".
The README gives the reason, which the [survey][survey-flycast] quotes: harassment by one user.
A host was thus withdrawn for a personal reason and not a technical one (inference).

**Regressions and fixes by game.**
About 30 titles contain "regression" (29 in 3,719; 30 in 5,200; counted).
The five notes from v2.3 list 77 games fixed or newly supported.
Of 5,200 titles, 27 mention settings for single games (counted by text match; approximate).
The size of the table of such settings is not known.

### Licence and provenance

The [licence file][licence-file] is the text of the GNU General Public License, version 2, in its usual 339 lines
(not compared with a canonical copy).
"Any later version" occurs only in the licence's own section 9 and its sample notice (searched the raw file).
The [README][readme] says nothing about a licence: no licence section, no copyright line, no credits,
and no list of bundled libraries (all 107 lines read).
GitHub, [Flathub][flathub], libretro,
and parallel-dc each label the project as version 2 and none says "only" or "or later" (observed).

Section 9 bears on the question: "If the Program does not specify a version number of this License,
you may choose any version ever published by the Free Software Foundation."
Whether the program specifies one is decided by the notices in its source files, which this study may not open,
so the question cannot be closed from prose (inference).
The register's line stands, and no tier change is proposed.

**Header census, 2026-12-12.**
The owner allowed a check of the notices ([issue 117][i117]), held in a reader session.
The session saved the file listing at `12a7f18b` and, before opening any file,
closed nine paths in the [register][register] by their names: the high-level BIOS (`core/reios`),
the arcade boards with their security and decryption code (`core/hw/naomi`), a secure EEPROM, two SH-4 ROM tables,
arcade flash images, the BIOS font, the printer fonts, and a signing key.
It then read only the leading comment of each remaining code file, which a script cut off at the first line of code.
That covered 2,005 files: 629 of Flycast's own and 1,376 in the 21 libraries under `core/deps`.
A script sorted the comments, and every distinct comment was read to check the sorting.
Build scripts, data, and other files that are not code were not checked.

| Flycast's own code files | Files |
|---|---|
| GPL version 2 "or (at your option) any later version", or "GPLv2+" | 378 |
| Another licence GPL-3.0 code can combine with: MIT, BSD, LGPL-2.1+, GPL-3.0+, public domain | 9 |
| A copyright line only, a pointer to Reicast's licence file, or a question about its own licence | 15 |
| No licence statement, or no leading comment | 227 |

- **No file says "only".**
  Every notice in Flycast's own files that names a GPL version also allows any later one.
- **The files with no statement are the old core.**
  93 of the 141 files left under `core/hw` state no licence, and so do 30 of the 33 test files.
  The rendering back ends, input, networking, the libretro shell,
  and 11 of the 12 recompiler files carry the "or later" notice in every file.
- **So Flycast stays walled.**
  [ADR 0006][adr6] applies its test to every part read.
  A file with no statement falls under the bare licence file, which is GPL-2.0 with neither "only" nor "or later",
  and that is walled.
  The register's line now records the counts.
- **Eighteen folders are open.**
  On 2026-12-13 the owner chose to open the folders whose code files all carry a compatible notice
  ([issue 118][i118]):
  the Vulkan, DirectX 11, DirectX 9, and OpenGL 4 renderers with their sorting code, networking, input,
  two of the four recompilers, the libretro shell, and nine smaller folders.
  Their build files, which state nothing, stay walled.
  The per-pixel sorting is now open to any session; the rollback state, the memory management unit in the recompilers,
  the scheduler, and the test harness are not.
- **Bundled libraries.**
  Most libraries state a licence in some files and leave the rest to a licence file; `glm` states one in 9 of 649.
  Every licence the libraries name can be combined with GPL-3.0 code,
  except in two xxHash test programs marked `GPL-2.0-only`. picotcp's notices point to its [COPYING][picotcp-copying],
  which grants "version 2, or (at your option) version 3" (prose, read).
  `md5` and `chdpsr` state nothing in their two files each, and the listing holds no licence file for either.

Four findings of legal risk follow from the census.

- Eleven files of the iOS sideloading helper, AltKit, carry "All rights reserved" and no licence.
- `core/hw/aica/dsp_interp.cpp` names the Audio Overload SDK, "All rights reserved", and no licence.
- `tools/gdtool/src/cdromfs.cpp` says it was "hacked from" a magazine article's code
  and asks "Is this bsd + adv license?"; its terms are unknown.
- `core/achievements/achievements.cpp` carries Flycast's "or later" notice
  and says it derives from DuckStation under `GPL-3.0 OR CC-BY-NC-ND-4.0`.
  Only the GPL-3.0 choice can be combined with Flycast's grant, so
  that file can be passed on under GPL-3.0 alone (inference).

Three findings on provenance and legal risk follow.

- **A mixed inheritance.**
  Reicast's licence file grants a BSD licence beside bare GPL and LGPL texts, and nullDC carries only a "gpl2" label
  ([R1-23, "How the survey chose and checked emulators"][survey-chose]; secondary).
  parallel-dc's README says that contributions to the fork are not bound by Reicast's contributor agreement,
  which shows that Reicast had one ([R1-23, "Reicast and nullDC"][survey-reicast] reads it the same way).
  The history spans three projects and many authors with no single statement of terms,
  so the ambiguity is unlikely to be cleared by a statement from the main author alone (inference).
- **Bundled code is not credited in prose.**
  Release notes and titles name bundled libraries, and their licences could not be checked,
  because the files that would state them are not readable.
- **The risk for Rustalgia.**
  Rustalgia is licensed under GPL-3.0-or-later.
  Code under version 2 only cannot be combined with it, and Flycast's grant is unstated,
  so nothing of Flycast could be reused even if the project's rules allowed copying, which they do not.
  One fork ships a GPL version 3 file over this code ([survey][survey-flycast]);
  that is the fork's reading and no authority.

No statement of where hardware behaviour was learned was found in anything read.

### Not learnable from prose

A reader session would be needed for each of these, unless noted.

- The division between the core and the two frontends, and what the core asks of a host.
- The scheduler's unit and slice, the order in which devices are stepped, and what an instruction costs in cycles.
- How the SH-4 recompilers form, link, and invalidate blocks, which operations fall back to the interpreter,
  and how the full memory management unit is handled inside them.
- Whether the interpreter and the recompilers, or two host architectures, give the same results.
- How tightly the ARM7 is interleaved with the SH-4, and where the DSP sits in the audio path.
- The GD-ROM seek and read model, and what the fast-loading option leaves out.
- How PowerVR2 lists become host draw calls; the per-pixel sorting method, its limits, and its cost;
  whether a software or reference renderer exists.
- What crosses the render thread boundary, and how frames and audio are paced against it.
- The state format: its container, version rule, size, and contents; how a rollback save is made fast,
  how far back it reaches, and whether any desynchronisation test exists.
- What the game run asserts after the replay ends, which core, settings, and BIOS it uses,
  and what the unit tests cover.
- How many games have settings of their own, and which settings they force.
- How the high-level BIOS and the arcade security code work.
  Both are closed, so no session can read them.
- Why the fork was made, how the test games were chosen, and who ran hardware tests with what program.
  Only the author's future prose would say.

## What works well

- **One tree serves many hosts.**
  An interpreter and recompilers for four host architectures sit behind one interface,
  a build without a recompiler is kept working, and five graphics back ends cover desktop, mobile,
  and two console families ([commit titles][commits], observed; [release notes][releases]; [README][readme]).
  The mechanism is breadth of back ends fed by automated builds for each host ([builds page][builds]).
- **Rollback on a 3D console.**
  A save of changed memory, a fixed clock, initialised inputs, unbatched audio,
  and a checksum check are what the [titles][commits] list as rollback's requirements
  (the list under ["How state is saved"](#how-state-is-saved-and-rollback-netplay); observed);
  that they make it workable, and that the save is fast, is an inference.
  The list is the most concrete published account found of what a Dreamcast core has to pin down.
- **A game run addressed by commit, with public artefacts.**
  Recorded input is replayed in the real program, and for each of about 900 games a log is kept,
  with a screenshot for each passing one, so a failure's log can be read by anyone without the games
  ([test results page][fc-tests] and its script; test data, observed).
  A fatal error or a time-out is the only oracle it needs, which makes crashes, hangs,
  and load failures cheap to catch (inference).
- **Costly accuracy is a switch.**
  The DSP, the full memory management unit, per-pixel sorting,
  and disc timing can each be turned on or off in the libretro core,
  and the cheap disc path is labelled "inaccurate" by name ([libretro page][lr]).
  Full framebuffer emulation is a mode in the release notes (V2.1, v2.2); that it is a switch is an inference.
  Slow hosts can shed cost; the price is listed under "What works poorly".
- **Detection replaces settings over time.**
  Windows CE detection replaced a manual option in 2023, and frame-rate detection drives pacing in v2.7
  (titles, observed; release notes).

## What works poorly

- **The game run publishes no correctness oracle and runs seldom.**
  It shows a screenshot and publishes no comparison, and it records only "OK" or "FAIL"
  ([test results page][fc-tests] and its script; test data, observed).
  The three logs read show one host and one renderer (observed),
  and results were published for three of the 515 newest `dev` commits (research log).
  The cause is inferred: about twelve hours for a run, a private library of commercial games,
  and the cost of keeping reference images stable across renderers.
  [Titles][commits] still name processor corrections in November 2026 under a pass rate above 99% (observed).
- **Timing looks tuned and not modelled.**
  A 10% change to disc ticks, "yet another" change to controller port timing,
  two rounds of "more accurate" cycle counting, and a user setting for the clock rate suggest adjustment against games
  (inference from titles and from [release notes][releases], v2.2).
  A fork lists an optional cycle-accurate timing model among its differences from upstream
  ([parallel-dc][pdc]; secondary); that upstream lacks one is an inference.
- **Determinism is conditional.**
  Rollback turns off full framebuffer emulation, the NAOMI 2 geometry stage, and overclocking,
  the libretro core has neither netplay nor rewind, and nothing in the prose read states that two hosts stay in step
  (titles, observed; [libretro page][lr]; the closed wiki was not read).
  That threading, host floating point, and speed options were not designed around repeatability is an inference.
- **Correct transparency depends on the host.**
  Per-pixel sorting reached OpenGL ES only in 2026, is not mentioned for Direct3D 9,
  has bounded layers that are raised for some games, and needed two fixes for one mobile GPU family
  (release notes, v2.5 and v2.6; titles, observed).
  The cause is that the method needs storage for each pixel that host GPUs provide unevenly (inference).
- **Fixes accumulate by game.**
  Widescreen patches, copy-back lists, layer limits, forced modes, and patches for online play are kept for named games
  (titles, observed), and release notes never give the cause of a fix.
  Each entry is an accuracy gap covered for one title and not solved in general (inference).
- **Thread safety keeps needing repair.**
  Races, deadlocks, and synchronisation repairs recur in titles from 2021 to 2026 (observed);
  that they stem from the separate render thread is an inference.
  Two libretro options apply only with threaded rendering on, one of them to avoid flashing screens (libretro page).
- **The project cannot be read cleanly by a third party.**
  The licence grant is a bare text over inherited code, the README credits nothing,
  and the design is recorded in no prose read;
  the user guide is a third party's wiki with no licence by the [register][register].
  The stores and the builds site are in one person's name, and a host was withdrawn for a personal reason
  ([README][readme]; [licence file][licence-file]; [builds page][builds]; [Flathub][flathub]; [Play listing][play]);
  that the same person holds direction and the servers is an inference.
  State compatibility is cut, and a feature was withdrawn, with no reason in any release note.

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Make determinism a property of the core, and write its conditions down.**
  Flycast's rollback [titles][commits] list what otherwise has to be retrofitted: the clock, input initialisation,
  audio batching, speed options, the renderer's coupling, and the size of a state.
  Recommended: no host time, host floating-point mode, or thread timing in emulated results from the first design,
  a cheap in-memory snapshot beside the serialised state, and a renderer whose threading cannot change a frame.
  The other option, pinning sources down later as Flycast did, leaves features that have to be switched off.
  [R2-08][roadmap] and [R2-09][roadmap] can weigh it, and [R5-06][roadmap] can test it across hosts.
- **Keep the interpreter and every recompiler behind one execution interface from the start, and plan the full memory
  management unit for all of them at once.**
  Flycast made the first change in 2024 and took from 2019 to 2023 to bring Windows CE support to each back end
  (titles, observed; [release notes][releases]).
  Recommended: the interpreter as the stated reference, with results compared between cores in tests,
  which nothing published shows Flycast doing ([R2-01][roadmap]; [R2-02][roadmap]).
- **Copy the shape of the game run, and add the oracle that nothing published shows it to have.**
  Recommended: a run addressed by commit, with a log and an image for each test, published as static data;
  a stored reference and the comparison's result in each record; statuses that tell a failure from a time-out,
  a load fault, and a known failure; a bound on every test's time; and a mark on commits that were not tested.
  A corpus of commercial games cannot be shared, so the published suite has to rest on redistributable test programs,
  with any game run kept private and labelled so ([R2-15][roadmap]; [R5-05][roadmap]).
  A boot rate is not to stand for accuracy: the only public SH-4 vectors the survey found descend from Reicast,
  so console tests are needed, as the [survey][survey-rec] says.
- **Plan exact per-pixel sorting as the reference path, and budget for it.**
  Flycast's history shows the exact mode arriving back end by back end, on OpenGL ES only in 2026, with bounded buffers.
  Recommended: the exact path first, with cheaper sorting as a named optimisation and a stated behaviour
  when a scene exceeds the buffers; this agrees with the [survey][survey-impl] ([R2-05][roadmap]).
- **Model device timing from one cycle counter and one scheduler, and record where each value came from.**
  Recommended: a clock-rate setting only if the design tolerates it,
  with the features that refuse a changed rate listed, and every timing value tied to a document, a console measurement,
  or a named game it was tuned against ([R2-03][roadmap]).
  Settings for single games, if any, belong in a declared database in which each entry records the gap it covers.
- **Keep the tree readable by others.**
  Recommended: a licence grant with "or later" or "only" in the README and in each file; design prose in the repository;
  the cause of each fix in the release notes; a state format with a version and each break announced,
  and states treated as untrusted input from the start; and a record of who can release.
  Flycast shows the cost of each omission, and the unstated grant is why this study could not read its code.
- **A scoped reader session is recommended, in three steps.**
  First, the per-file licence notices are checked.
  Done on 2026-12-12: the tier stays walled, because 227 own files state no licence
  (["Licence and provenance"](#licence-and-provenance)).
  Second, the open code of [inolen/redream][redream-gh] is read directly, with no reader session,
  for SH-4 recompiler structure, scheduling, and a baseline PowerVR2 renderer.
  The survey records a recompiler and per-triangle sorting there from the project's own posts
  ([R1-23, "Redream"][survey-redream]; secondary);
  its code was not opened for this study, so what it covers is not confirmed, and its high-level BIOS is closed.
  Third, since the tier stays walled,
  a reader session on Flycast is worth holding for what nothing open was found to cover:
  the state layout that makes rollback fit in a frame, the per-pixel sorting method and its limits,
  the path of the memory management unit through the recompilers, the scheduler's unit and device order,
  and what the test harness asserts.
  The reasons for it are that Flycast is the upstream of the libretro core and of every fork the survey lists,
  that the survey records rollback for no other Dreamcast emulator
  (searched R1-23 for "rollback" and "netplay"), and that the prose route is exhausted.
  The reasons against are that the design is inherited from 2013 and earlier and carries fixes for single games,
  that its accuracy rests on nothing published, so a description records what works and not what the hardware does,
  and that a reader's functional description is knowledge at one remove.
  The session would leave closed the high-level BIOS, the arcade security and cartridge decryption code,
  and any data derived from firmware.
  Titles on `dev` show both areas still named in November 2026 (observed);
  that the second sits in general board code is an inference from the titles' prefix.
  The register closes paths and not parts of files,
  so the closed paths have to be listed in the [register][register] before the session starts,
  and the reader stops wherever a general file handles such material.
  The commit examined here, `12a7f18b`, is the recommended pin, so that the description matches the titles read.

## Open questions

- How does Flycast form and invalidate blocks, step its devices, and lay out a state for rollback?
  The reader session recommended above would answer it; no prose does.
- Do the interpreter and the recompilers give the same guest-visible results, do two hosts stay in step,
  and does Flycast pass [SingleStepTests sh4][sst-sh4], dctest, or `dc-arm7wrestler`?
  No result is published, and this project runs no emulator for a study;
  only results that the Flycast project or a third party publishes would answer it.
- Do games depend on the SH-4's approximate vector results, which commit titles show Flycast changing twice (observed)?
  The survey's console comparison in [phase 5][roadmap] would answer it ([R1-23, "Open questions"][survey-open]).
- Does the game run compare images out of sight, how were its games chosen, and who ran the hardware tests?
  The reader session would answer the first; only the author's future prose would answer the others.

## Sources

Each entry gives the date read by the evidence gatherers.
The writer fetched no source and worked from their reports and saved copies (research log).

Repository notes and files, read 2026-11-30:

- [R1-23, "Sega Saturn and Dreamcast: family survey"][survey]; [R1-25, "Arcade hardware: family survey"][r125-naomi];
  [research guide][guide]; [research roadmap][roadmap]; [ADR 0006][adr6]; [source register][register].

Flycast's repository, at commit `12a7f18b81c0c7dc2e52c29b6615c7fe0d496ee5`:

- [README][readme] (blob `be285cd`) and [licence file][licence-file]
  (blob `d159169`), read 2026-11-28 and again, unchanged, 2026-11-30.
- [Releases][releases]: thirteen notes, v1.0 to v2.7, read 2026-11-28 and again, unchanged, 2026-11-30.
- [Commit list of `master`][commits]: titles and dates of the 5,200 newest, read 2026-11-28;
  counts, authors, and the oldest page, 2026-11-30.
  [Commit list of `dev`][commits-dev] (head `d025d77`): titles, 2026-11-28 and 2026-11-30.
- [Contributors list][contributors], 2026-11-28; [repository][repo] metadata and the lists of tags and branches,
  2026-11-30.
- Header census, in a reader session on 2026-12-12
  ([issue 117][i117]):
  the file listing at that commit, the leading comments of 2,005 code files, and picotcp's [COPYING][picotcp-copying].

Flycast's published builds and tests:

- ["Flycast CI Builds"][builds] and ["Flycast Test Results"][fc-tests],
  for runs `e670746` and [`83757b3`][fc-tests-new], with their page scripts; no version shown; saved 2026-11-28
  (run `e670746`) and 2026-11-30 (run `83757b3`), read 2026-11-30.
- Not linked: the result files and seven logs on `flycast-tests.s3.fr-par.scw.cloud`, for runs `d3c90b0`, `e670746`,
  and `83757b3`, fixed by hash and by modification dates of 2026-09-07, 2026-09-19, and 2026-11-29; read 2026-11-30.
  The host also holds screenshots of commercial games; its register line is added in the same change.

Other pages:

- libretro, ["Sega - Dreamcast/NAOMI (Flycast)"][lr], last update 22 October 2026, read 2026-11-28, as prose,
  with its "BIOS" section not recorded; ["Sega - Dreamcast Compatibility List"][lr-compat], dated 20 July 2020,
  read 2026-11-28.
- [Google Play, "Flycast"][play], updated 2026-10-08, read 2026-11-28; [Flathub, "Flycast"][flathub], listing v2.7,
  read 2026-11-28.

Other projects, READMEs only:

- [parallel-dc][pdc], read 2026-11-28 and again, unchanged, 2026-11-30; [Flycast Dojo][dojo], read 2026-11-28;
  [Reicast][reicast], read 2026-11-28; each pinned to the head of its commit list on the day read.
- [inolen/redream][redream-readme], at the head of its default branch, commit `ffb7302` of 2018-04-18, read 2026-11-30;
  taken from it only that the open repository exists and what it says it is.
  The [repository][redream-gh] is named in "Implications" as code to read later.
- [SingleStepTests sh4][sst-sh4], head of 2026-06-14, read 2026-11-28.
- Not linked: `snickerbockers/dc-arm7wrestler`, README only, read 2026-11-30, because the repository is closed.

[survey]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md
[survey-compared]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#the-emulators-compared
[survey-flycast]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-flycast-and-its-forks
[survey-reicast]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-reicast-and-nulldc
[survey-chose]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#how-the-survey-chose-and-checked-emulators
[survey-redream]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#dreamcast-redream
[survey-tests]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#tests-and-published-results
[survey-rec]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#recommendation
[survey-impl]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#implications-for-rustalgia
[survey-open]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#open-questions
[r125-naomi]: ../../topics/systems/other/R1-25-arcade-family.md#naomi-atomiswave-and-hikaru-demul-and-flycast
[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[register]: ../../../../.claude/hooks/source-register.txt
[repo]: https://github.com/flyinghead/flycast
[readme]: https://github.com/flyinghead/flycast/blob/12a7f18b81c0c7dc2e52c29b6615c7fe0d496ee5/README.md
[licence-file]: https://github.com/flyinghead/flycast/blob/12a7f18b81c0c7dc2e52c29b6615c7fe0d496ee5/LICENSE
[releases]: https://github.com/flyinghead/flycast/releases
[commits]: https://github.com/flyinghead/flycast/commits/master
[commits-dev]: https://github.com/flyinghead/flycast/commits/dev
[contributors]: https://github.com/flyinghead/flycast/graphs/contributors
[builds]: https://flyinghead.github.io/flycast-builds/
[fc-tests]: https://flyinghead.github.io/flycast-builds/test-results.html?hash=e670746
[fc-tests-new]: https://flyinghead.github.io/flycast-builds/test-results.html?hash=83757b3
[lr]: https://docs.libretro.com/library/flycast/
[lr-compat]: https://docs.libretro.com/library/compatibility/dc/
[play]: https://play.google.com/store/apps/details?id=com.flycast.emulator
[flathub]: https://flathub.org/apps/org.flycast.Flycast
[pdc]: https://github.com/libretro/parallel-dc/blob/150625cc31c711527dcaa2e70d4012df11f99ac1/README.md
[dojo]: https://github.com/blueminder/flycast-dojo/blob/f236ebe5e273d97327118fa1fd9f8d5b48c650af/README.md
[reicast]: https://github.com/skmp/reicast-emulator/blob/2e32999c422f997a791c64cbe3720c8e9333bec0/README.md
[redream-gh]: https://github.com/inolen/redream
[redream-readme]: https://github.com/inolen/redream/blob/ffb7302245ff40515cb9f0f0b0e233a4b39342d3/README.md
[sst-sh4]: https://github.com/SingleStepTests/sh4/blob/48975cb/README.md
[i117]: https://github.com/jsamuelsen11/rustalgia-emu/issues/117
[picotcp-copying]: https://github.com/flyinghead/flycast/blob/12a7f18b81c0c7dc2e52c29b6615c7fe0d496ee5/core/deps/picotcp/COPYING
[i118]: https://github.com/jsamuelsen11/rustalgia-emu/issues/118
