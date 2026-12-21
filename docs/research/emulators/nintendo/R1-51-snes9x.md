---
title: Snes9x
subject: Snes9x
roadmap_item: R1-51
status: approved
date: 2026-11-30
---

# Snes9x

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts and ports](#parts-and-ports)
  - [How the processor is executed](#how-the-processor-is-executed)
  - [How time advances](#how-time-advances)
  - [Coprocessors and firmware](#coprocessors-and-firmware)
  - [How video is produced](#how-video-is-produced)
  - [How audio is produced](#how-audio-is-produced)
  - [How state is saved](#how-state-is-saved)
  - [Per-game hacks and options labelled as hacks](#per-game-hacks-and-options-labelled-as-hacks)
  - [Tests and published results](#tests-and-published-results)
  - [History and maintenance](#history-and-maintenance)
  - [Not learnable from prose](#not-learnable-from-prose)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

Snes9x is an emulator of the SNES (Super Famicom) that has been developed since 1997
and is the most widely shipped SNES emulator ([family survey][survey-summary]).
Its site says that it plays most games, and its README lists builds for hosts from desktop computers to the Wii,
the GameCube, and the PSP.
Its licence is the project's own and forbids commercial use, so the source is closed to Rustalgia.
This note studies it from prose and published results only: no code of Snes9x or of any fork was read.

The question is how Snes9x is built and why it works, as far as prose can show.
The project publishes no design document; its README is a title and two tables of builds.
The main evidence is a changelog of 2,923 lines, without dates, that runs from version 0.1 to 1.63.
It states that the hand-written assembly cores of the 1990s were removed in steps that ended at 1.53,
that timing moved from scanlines and events towards clock cycles in steps from 1.5 to 1.62,
most of them named for the game repaired, and that the sound unit was replaced twice by other authors' cores,
in 1.52 and 1.54.
Other prose dates those versions from 2006 to 2023, and commit titles continue the timing work into 2026.
From the changelog this note infers that one portable C++ core is interpreted; the file never mentions a recompiler
(inference).

The newest published test table is of 2014 and scores version 1.53, of 2011, at 53 of 59 ([TASVideos][tas-acc]).
The changelog of 1.57 claims passes that appear to cover the five failed tests by Blargg;
no re-run by a third party was found.
The project publishes no test result, no compatibility list, and no accuracy aim.

The lessons that matter most to Rustalgia are to fix the timing grain before the first game runs,
to tie each timing change to a test program and not to a game, to keep one implementation of each processor,
and to give saved state a version and a completeness check from the first format.
The licence is a lesson of its own: the 40 people and handles in its header make it permanent in practice.
The recommendations are in ["Implications for Rustalgia"](#implications-for-rustalgia); the owner decides.

## Scope

- **Version and date.**
  The head of `master` was commit `1bcc369e89f08243e0a462882fb1f3e42e51de3a`, committed 2026-09-24
  (commit list; observed).
  The newest release was 1.63, published 2024-07-09, and 228 commits follow it (releases list; counted).
  The evidence was gathered on 2026-11-28, and the fix pass read the disputed passages again on 2026-11-30.
  No code of Snes9x was read at that commit or at any other.
- **Licence and tier.**
  The [survey][survey-snes] records Snes9x as closed under its own non-commercial licence,
  and its [legal section][survey-legal] and [frontends section][survey-front] record the hazards;
  this note builds on those passages.
  A closed emulator is read as prose only ([ADR 0006][adr6-closed]).
  The licence, the changelog, and the wiki are the project's own text under that licence,
  so they are quoted word for word or stated as facts in this note's own words and structure.
- **Kinds of source, and how they are cited.**
  "Changelog, 1.53" means the entry under that version's heading in `docs/changes.txt` at the head commit;
  the file was read in full from 1.63 down to 1.5 and by keyword search below that.
  "README" and "licence file" are `README.md` and `LICENSE` at the same commit.
  "Release notes of 1.59" are the bodies in the releases list, which holds 19 releases from 1.52 to 1.63.
  "Commit list" means titles, authors, and dates in the list of commits, cited by date.
  The newest 700 titles were read, back to 2022-04-10, and the whole list of 2,724 was counted by year.
  The lists of tags and contributors and the repository's metadata were read too.
  "Wiki" means two pages of the repository's wiki, "Ports" and "What version should I use?",
  which one gatherer and the fix pass read as prose of a closed source, as ADR 0006 allows.
  The guard blocked the wiki's home page for another gatherer and the raw form of the wiki's address for two verifiers,
  who therefore did not check the wiki claims (research log).
  None of the repository's addresses is a link, because the repository is closed.
- **Other sources.**
  The [project site][site]: its home, [news][site-news], [journal][site-journal],
  and downloads pages. libretro's documentation of the [Snes9x core][lr] and of the four snapshot cores.
  TASVideos's pages on its [accuracy tests][tas-acc], on [Snes9x][tas-s9x], and on the [movie format][tas-smv].
  [Wikipedia][wp], as a secondary source.
  The READMEs of the forks `libretro/snes9x`, `libretro/snes9x2010`, `libretro/snes9x2005`, and `libretro/snes9x2002`,
  all closed ([register][register]), where they bear on Snes9x itself; only that of the 2010 fork is used.
- **Deliberately not examined.**
  In `github.com/snes9xgit/snes9x` and its forks: every source, build, script, and data file;
  every documentation file but the changelog, among them the porting guide that the changelog names;
  the licence files of bundled parts; every single commit, comparison, issue, pull request, discussion,
  and release download; and the wiki's other pages.
  Also not opened: `www.snes9x.com/freeroms`, which is closed in the register, the site's forum,
  the four download mirrors that the downloads page names, the two build services behind the README's badges,
  the re-recording fork `github.com/TASEmulators/snes9x-rr` and its downloads,
  and the test downloads that TASVideos links.
  Both Ars Technica articles by bsnes's author returned HTTP 403 and were not tried again
  (research log), so they are cited through the survey.
  Nothing was built or run; every test result here is a published one.
- **Skipped under the hazard rule.**
  No open-tier file was read, so no line range of one was skipped.
  In the closed changelog, entries on the sound CPU's boot ROM
  (under 1.17, 1.53, and 1.60),
  on BS-X support and its BIOS (1.41, 1.5, 1.52, 1.55, 1.56), on coprocessor emulation,
  and on per-game hacks were read only for the fact and version of a change.
  Three entries that describe the inside of a coprocessor's emulation were passed over: near lines 657 to 658 (1.51),
  near line 154 (1.59), and near line 2407 (an early version).
  The journal's entry for 1.42 discusses how a decompression chip's algorithm was worked out; nothing of it is recorded.
  On libretro's five pages, everything below "Author/License" was skipped by one gatherer,
  and the checksums printed beside the two optional firmware files were recorded by none; no line range was noted.
  The code blocks of the movie-format page, its field tables, were dropped by the prose filter.
  The wiki's paragraphs on console custom firmware, and the 2010 fork README's lists of internal names, were not used.
- **How the claims were checked.**
  Four evidence gatherers fetched the pages and lists and confirmed each quotation against the raw text.
  This note was written from their reports alone; the writer fetched nothing.
  Four independent verifiers who saw only the note then checked each claim against its source.
  A fix pass fetched each disputed source again as raw text, through the prose filter, and corrected the note.
  The verifiers did not check the gatherers' own records of what they read and skipped,
  which stand here as research log.
  A claim with no marker rests on the original text as read on those dates; markers follow the [research guide][guide].

## Architecture

### What the prose can and cannot show

No design documentation was read.
The README states no goal, no accuracy policy, and no contribution rule (observed);
it points to the wiki for everything else.
The [site][site]'s home text is signed "Gary, 04/15/1999", and its newest [news][site-news] entry is of 2006-07-04.

The changelog is the record.
Each entry is a line or two by a developer, or a short paragraph in the oldest versions, saying that a change was made,
often with the game it repaired.
It carries no dates at all (observed, whole file).
It does not say how a part works, and it does not prove that a change works.
Commit titles carry the same limits, and those after 2024-07-09 belong to no release.

This section therefore keeps two things apart.
What the changelog, a page, or a title states is cited to it.
What follows by reasoning is marked as an inference; every structural reading built on changelog entries is one.

The changelog names many internal identifiers: file names, build flags, and option names.
None is recorded here, and no hardware value is taken from it.
The note uses it as a record, ordered by version,
of which behaviours mattered and of how the project says it checked its work.

### Parts and ports

The README calls the program a "Portable Super Nintendo Entertainment System (TM) emulator".
It lists nightly builds of five front ends: Windows, Linux with GTK, Linux with X11, FreeBSD with X11, and macOS.
It lists a separate libretro core for 13 targets: five Linux architectures, two Android ones, Emscripten, macOS,
the Wii, the Switch, the GameCube, and the PSP (README, "Nightly builds"; counted).
So one core is built both into the project's own front ends and as a libretro library (inference).

The changelog files its entries under a part with no prefix and under a prefix for each port: Win32, GTK, Mac, Unix,
and libretro (changelog, 1.52 to 1.63; observed).
That the entries with no prefix are the shared core is an inference from their subjects: the processors, the video chip,
the sound unit, and the coprocessors.

The libretro port entered the main tree at 1.54
(changelog, 1.54),
and 1.57 records a large update of it from the downstream fork,
so changes pass between the fork and the main tree in both directions (changelog, 1.57; the second half is inference).
The GTK port was added at 1.52, when the plain Unix port was cut down (changelog, 1.52).
The macOS port was rewritten at 1.61 by one contributor (changelog, 1.61).
A sixth front end, built on Qt, appears only in commit titles: one of 2023-08-25 announces it,
and dozens of later titles concern it (commit list; observed).
Neither the README nor the changelog of 1.63 mentions it.

The ports once shared less.
The founder wrote in 2001 that the Windows interface needed a complete rewrite and asked for a volunteer
([journal, page 3][site-journal-3]).
Version 1.5 shipped with no Windows build, because, in the [news][site-news] entry's words,
"no one cared to maintain the Windows port", which it calls "radically different than every other port".
The wiki's "Ports" page, last edited 2019-03-18, counts only Windows, GTK, macOS, libretro,
and Unix as current official ports.
Of the PSP, Wii, GameCube, Android, iOS, PS3, and Xbox ports it says: "We are unfamiliar with the following ports,
so they are not directly supported."

A guide for porters exists and was brought in line with 1.5 (changelog, 1.5).
It is a file of the closed repository and was not opened, so the seam between core and port is not described here.

The diagram shows the parts that the prose names.
It is drawn from the README, the changelog, and titles, and is not a map of the code.

```mermaid
flowchart TB
    subgraph shells["Front ends named in prose"]
        win["Windows"]
        gtk["GTK on Linux"]
        qt["Qt, in no release yet"]
        mac["macOS, rewritten at 1.61"]
        x11["X11 on Linux and FreeBSD"]
        lib["libretro core, 13 targets"]
    end
    subgraph core["Shared core in C++"]
        cpu["Main processor: interpreter"]
        ppu["Video chip: software renderer"]
        apu["Sound unit: imported CPU and DSP cores"]
        chips["Coprocessors: SA-1, Super FX, DSP-n, and others"]
        state["Save states, movies, cheats, netplay"]
    end
    subgraph host["Owned by each front end"]
        vid["Video output: OpenGL, Vulkan, Direct3D, Xv, with filters and shaders"]
        aud["Audio drivers: sync and rate control"]
    end
    shells --> core
    core --> vid
    core --> aud
```

### How the processor is executed

The main processor is interpreted.
The changelog never mentions a recompiler
(searched the whole file for "dynarec" and "recompil"; the only two matches concern rebuilding with a compiler).
That today's core is a C++ interpreter with no assembly is an inference from the removals below;
no current document says so in one sentence.

The [site][site]'s text of 1999 says that Snes9x "is coded in C++,
with three assembler CPU emulation cores on the i386 Linux and Windows ports".
The changelog gives their history.
The main processor was rewritten in assembly for Intel hosts at 0.7, for speed (changelog, 0.7).
The sound CPU was partly rewritten in assembly,
went back to C because the assembly lacked the C version's optimisations and had faults in a speed hack,
and lost its assembly version at 1.16, where that version broke music (changelog, 0.20, 1.01, and 1.16).
Assembly from ZSNES was taken in for the Super FX and for the Cx4;
the Cx4 entry says the assembly still had to be turned into C "so other, non-Intel ports can have C4 emulation"
(changelog, 0.97 and 1.33).

Two implementations of one processor then drifted apart.
A lock-up fixed at 1.33 happened "only when using the asm code CPU core",
and 1.40 to 1.43 carry several fixes for the assembly core alone (changelog, 1.33, 1.40, and 1.43).
At 1.5 the option to build the assembly processor was removed on Unix because that core was "out of date",
and 1.53 "Removed remaining outdated asm code" (changelog, 1.5 and 1.53).

Idle-loop skipping followed the same course.
By 0.20 the core skipped cycles while the main processor waited for an event,
and 0.96 added the same to the assembly core for a processor waiting in a simple loop (changelog, 0.20 and 0.96).
It then needed switches for named games, a fix for a case where it skipped a software delay, and a twin for the SA-1
(changelog, 1.32 to 1.36).
Version 1.53 removed it, together with two options that disabled HDMA and interrupts (changelog, 1.53).

The interpreter moved towards cycles in steps.
Version 1.53 says that "now Snes9x can handle events in a opcode a little"
(the changelog's wording);
1.56.2 broke one instruction into cycles to repair one game; 1.62 "Fixed timing on several instructions"
(changelog, 1.53, 1.56.2, and 1.62).
So events have been served inside an instruction, to some degree, since 1.53 (inference).
That instructions are split one at a time, as a game shows the need, is an inference from the wording of 1.56.2.

### How time advances

The table gives the timing changes that the changelog states, with the dates that other prose fixes.
The dates of 1.42 and 1.5 are from the [journal][site-journal] and the [news][site-news] page,
that of 1.53 is its tag's commit, and the later ones are publication dates in the releases list.

| Version | Date | What the changelog states |
|---|---|---|
| 0.6 | not dated | events processed inside a line, to place the horizontal interrupt |
| 1.42 | 2003-12-04 | the access-timing map made address-based; an older build path removed |
| 1.5 | 2006-07-04 | fixes to interrupts, memory refresh, and line length; some per-game hacks removed |
| 1.51 | not dated | nine fixes to interrupt, DMA, and HDMA timing |
| 1.53 | 2011-04-24 | interrupt handling rebuilt; events inside an instruction; idle skipping removed |
| 1.56 | 2018-06-06 | NMI timing redone; the time of the next interrupt worked out in advance |
| 1.59 | 2019-02-27 | the SA-1 kept in step with the main processor by counting clock cycles |
| 1.60 | 2019-04-23 | NMI timing when its enable bit is toggled; one game's hack removed |
| 1.62 | 2023-03-23 | timing of several instructions |

The oldest controls were coarse.
An early version added "initial cycle counting - not accurate enough for some ROMs though",
0.20 lowered the cycles run for each line to 90 per cent by default,
and 1.34 adjusted the cycles in a line for three named games as work-arounds
(changelog, an early entry, 0.20, and 1.34).

Version 1.5 credits bsnes's author for "much information" behind its timing fixes (changelog, 1.5).
Version 1.51 lets HDMA and horizontal-counter events run during a DMA transfer,
and blocks invalid writes to video memory behind a switch
(changelog, 1.51):
"Blocked invalid VRAM writings, though you can turn off this option due to Snes9x's inaccurate timings."
The switch still exists in 2026 as an option of the libretro core ([libretro docs][lr], "Block Invalid VRAM Access").

The change at 1.56 from checking for an interrupt continuously to working out its time ahead is a move from polling to a
computed next event (inference).
Versions 1.56 to 1.60 then adjust interrupt behaviour release by release, most entries ending with the game repaired
(changelog, 1.56 to 1.60).

The work has not ended.
Commit titles of July to September 2026 latch a pending timer interrupt on a status read, fix the wait instruction,
and compare the position at which Mode 7 values are latched "in cycles, not dots".
A change that rendered one game's effects inside a scanline was merged on 2026-08-17 and reverted on 2026-09-21
(commit list; observed).
That raster effects inside a line are still not general is an inference from the revert; the reason was not readable.

**The sound unit and the coprocessors.**
The sound clock was guessed for years.
The first author opened a console to read the sound processor's clock
(changelog, 1.16),
wrote later that he had had the speed wrong "by almost a factor of two"
(changelog, 1.34), and 1.16 to 1.37 list game after game given its own sound timing.
After the imported cores, 1.59 set the clock to "nominal values for original hardware",
and 1.60 chose to "Revert to measured APU clock speed instead of nominal speed", which repaired a named game
(changelog, 1.59 and 1.60).
Neither value is given, and who measured, on which console, is not stated.

Coprocessor clocks were tuned the same way.
SA-1 speed was raised at 1.56 "to match hardware more closely" and synchronised by cycle count at 1.59,
in the entry's words "Based mostly on work by Vitor Vilela".
Super FX speed was raised at 1.57 and the raise was reverted at 1.61 (changelog, 1.56 to 1.61).
A title of 2026-07-18 claims cycle-accurate Super FX timing (commit list; observed).

**Speed options.**
Fast-forward is at least as old as 1.33, which maps a key to it on Linux (changelog, 1.33 and 1.35).
Rewind arrived at 1.54 and "libretro's fast snapshot support" at 1.57 (changelog, 1.54 and 1.57).
Version 1.57 added an overclock that the changelog itself calls a hack, and 1.56 a modifier for the Super FX clock.
The libretro core exposes the second as a range from 50 to 500 per cent, and the first as "Reduce Slowdown
(Hack, Unsafe)" ([libretro docs][lr], "Core options").
The changelog never mentions run-ahead (searched for "run-ahead", "runahead", and "run ahead"; no match).
Fast snapshots are what a front end's run-ahead needs,
so run-ahead is supplied by the libretro front end and not by Snes9x (inference).

### Coprocessors and firmware

The table gives what the changelog states of each add-on chip: that it exists, and when it changed.
Nothing about any chip's internals is recorded.

| Part | First named | What the changelog states |
|---|---|---|
| Super FX | 0.9x | ZSNES's assembly beside a C version; clock options at 1.56, 1.57, 1.61 |
| DSP-1 | 1.03 | built on ZSNES's code with its authors' approval (1.12); completed (1.5) |
| SA-1 | 1.16 | support for the first games at 1.20, one of them tested; cycle-counted sync at 1.59 |
| Cx4 | 1.33 | ZSNES's assembly, then a C version (1.40) |
| S-RTC | 1.35 | replaced by bsnes's code at 1.52, to share clock files with bsnes |
| SPC7110 | 1.39mk | replaced by bsnes's code at 1.52 |
| DSP-2, OBC1, ST-010 | 1.40 | OBC1 rewritten at 1.43; ST-010 fixed at 1.57 |
| S-DD1 | 1.34 | packs of graphics decompressed in advance (1.39mk to 1.52); decompression at 1.42 |
| ST-018 | 1.42 | games "now boot before locking up"; no later entry found |
| SuFami Turbo | 1.33 | support at 1.51 |
| BS-X | 1.25 | a memory map first; partial support at 1.5; memory packs at 1.55; more at 1.56 |
| MSU-1 | 1.55 | mixing and looping fixes at 1.60 and 1.62 |

The changelog never uses "HLE" or "LLE" (searched for both and for "low-level" and "high-level"; no match).
It calls the DSP-1 a "simulation" (changelog, 1.56). libretro's firmware table for the core lists only two files,
for BS-X and SuFami Turbo, both marked optional ([libretro docs][lr], "BIOS").
So the DSP-n, ST-01x, and Cx4 chips are emulated at a high level with no chip image from the user
(inference from those two facts).
The SA-1 and the Super FX are processors and are emulated as such; the changelog has instruction-level entries for both.
The ST-011 is never named in the changelog, and no entry was found for a Super Game Boy (searched).

The two optional files are the user's own. libretro's page is inconsistent about them: its table marks both optional,
and its text says the user will need both to load those games ([libretro docs][lr], "BS-X and Sufami Turbo").

The sound CPU's boot ROM is mapped by the emulator itself: 1.53 fixes the echo buffer overwriting it,
and 1.60 reverts an optimisation of its mapping (changelog, 1.53 and 1.60).
No source asks the user for it ([survey][survey-fw]).
Whether Snes9x holds a copy of the console's 64 bytes or a replacement cannot be told from prose.

### How video is produced

**The renderer.**
An early entry says the graphics code was changed "to perform true line-by-line screen updates" (changelog, 0.5).
The only entry that records a rewrite of the whole renderer is at 1.5, by one contributor
(changelog, 1.5); older entries rewrite parts of the drawing code.
At 1.61 the tile renderer was restructured "from heavy macros into C++ templates, significantly lowering compile time"
(changelog, 1.61), which is the only statement found about its internal form.
That it is a software renderer working line by line in every port is an inference from those entries
and from the back ends below being described as output methods; the changelog never says so in those words.

Three areas return again and again.
High resolution: 1.37 added games that switch to it part of the way down the screen,
1.53 fixed its pixel plotter and added optional blending, and 1.55 corrected pixel placement.
Interlace: fixes at 1.40 to 1.42, 1.53, 1.56, 1.57, 1.59, 1.62, and 1.63,
a recurring source of defects over twenty years (inference from the count of entries).
Mode 7: its arithmetic was fixed at 1.40 with three per-game hacks removed,
and its latching was still being changed in September 2026 (changelog at those versions; commit list).

The changelog admits an approximation in pseudo high resolution:
1.27 added a "translucency hack" that shows one use of it as transparency, noting that the console cannot do that
(changelog, 1.27).
Whether it survives is not stated.

**Output.**
Back ends came and went with their hosts: 3dfx Glide from 1.19, OpenGL on Windows by 1.32 and on Linux at 1.38,
Direct3D at 1.52, Xv in the GTK port by 1.53 and in the Unix port at 1.54, Wayland through EGL at 1.57,
and Vulkan for GTK and Windows at 1.62 (changelog at each version).
Shader formats were adopted and dropped in turn: bsnes-style XML shaders and HLSL at 1.53, Cg at 1.54,
GLSL presets at 1.56, HLSL removed at 1.57, and libretro's slang format on OpenGL at 1.59 and on Vulkan at 1.62.
The release notes of 1.59 say that slang support needs SPIRV-Cross,
so slang shaders are translated for OpenGL through it (inference).

**Presentation.**
An option to reduce input lag was added to the GTK port's OpenGL output at 1.53 and to the Windows port at 1.56,
and 1.56 moved the point where input is polled "to potentially reduce lag".
Version 1.62 moved the frame-skip throttle to the moment before a frame is shown, "making VRR work better"
(changelog, 1.53, 1.56, and 1.62).
Since 1.63 a GUI library is used "to draw things on top of the screen instead of inside"
(changelog, 1.63); that these are on-screen messages drawn by the front end over the emulated image is an inference.

### How audio is produced

The licence file's header credits the "Sound emulator code used in 1.5-1.51" to two named authors,
and the wiki says that 1.51 "is the last version without proper sound emulation".
An outside author's faster cores were tried in a beta of 1.30 and rejected as "too unstable"
for a main release (changelog).
Version 1.5 added four-point Gaussian interpolation and envelopes, with thanks to two outside authors.

Version 1.52 replaced both the sound CPU and the DSP with Blargg's library,
and the entry says "This renders savestates incompatible with older versions" (changelog, 1.52).
The import needed patches of its own: a new timing hack at 1.53 for games that misbehaved with the library,
and one more for a single game at 1.55 (changelog, 1.53 and 1.55).
Version 1.54 then replaced the sound CPU with one by bsnes's author: "This has the effect of increased accuracy,
fewer speed hacks, but also regresses a few speed-hack games" (changelog, 1.54).
The entry names only the sound CPU; that the DSP stayed Blargg's is an inference from the absence of a later entry.

The output path was rebuilt at 1.59 to buffer less in the front end, and the options for 8-bit, mono,
and reversed stereo were removed (changelog, 1.59).
The release notes call it the largest change of that release and warn users not to use 1.59;
1.59.1 and 1.59.2 followed within a day to repair the sound core and an out-of-bounds access.

Pacing against the host is a separate mechanism.
Dynamic rate control was added at 1.56 for one Windows driver and for the GTK port,
there to "reduce buffer overflows and underflows".
In the Windows port, 1.59 moved sound sync into the drivers so that "sound sync
and dynamic resampling work more reliably" (changelog, 1.56 and 1.59).
A title of 2025-09-23 turns dynamic rate control off by default in three front ends,
and one of 2026-08-07 says that sync through one Windows driver could lock about 20 per cent below real time
(commit list; observed).
Sync against the host device is still a source of defects (inference).
The libretro core's sample rate is 32,040 Hz, and its interpolation option offers five methods
([libretro docs][lr]); the changelog of 1.57 calls that option a hack.

### How state is saved

**Save states.**
The changelog calls them freeze files, snapshots, and save states by turns.
It announces one break, at 1.52: "Snes9x 1.52 cannot read the savestates created by 1.51 or older",
with the new sound cores as the cause (changelog, 1.52).
No break is announced for the sound CPU change of 1.54
(searched the 1.54 entries for "state", "snapshot", and "freeze"),
and whether a state of 1.53 loads in 1.54 is not stated.
The release notes of 1.62.3, a week after 1.62,
say that it "fixes the backward-compatibility with save states from before 1.62".
So 1.62 broke older states without meaning to, and the project treats the loading of older states as a requirement
(both inference).

Coverage grew chip by chip.
The Cx4, the DSP-1, and the Super FX entered states at 1.51, the DSP-2, DSP-4, ST-010, and OBC1 at 1.52,
and 1.57 lists "Many fixes to variables not saved or saved incorrectly in save states"
(changelog, 1.51, 1.52, and 1.57).
Completeness was found by defect reports and not by construction (inference).

Of the format, prose shows little.
An entry of 1.51 fixes blocks above 999,999 bytes, which implies named blocks with a decimal size field (inference);
1.51 also added an optional screen image.
[TASVideos][tas-smv] says that the state inside a movie is "a gzip-compressed file".

Loading is made recoverable: since 1.43 a failed load no longer resets the game, 1.5 added an automatic snapshot,
and the GTK port gained undo of a load at 1.56.2 (changelog).
States of ZSNES could be loaded from 1.34, and that support was removed at 1.52 (changelog, 1.34 and 1.52).

**Battery saves.**
From 1.27 the save file is written some seconds after the game writes to its memory, 30 by default (changelog, 1.27).
The release notes of 1.62.2 record the worst regression found:
"Version 1.62.1 had a bug that would erase games' SRAM if save states were loaded."

**Movies.**
Recording with re-recording was added at 1.43 (changelog, 1.43).
Version 1.51 extended it to resets and to the mouse and light guns,
and added a work-around for desynchronised playback "until all ports have deterministic sound" (changelog, 1.51).
So determinism across ports was not a given at 1.51 (inference).
The release notes of 1.58 say that movie support had been broken in 1.56.

[TASVideos's format page][tas-smv], last edited 2025-05-22, documents the file from outside.
Its header is 32 bytes in the format of 1.43 and 64 bytes in that of 1.51, and a version byte is 1, 4, or 5 for 1.43,
1.51, and 1.52.
Then come a title block, an optional 30-byte record on the game, a compressed block of saved data, and the input,
two bytes for each controller in each frame.
What the saved block holds when a movie starts from reset is in the page's field tables, which were not read.
The page says of the newest: "TODO: Document any other changes to the file format in 1.52."
So there are three movie versions, one for each generation of the core (inference).

**Netplay.**
The first version, at 1.10, let up to five machines play one game (changelog, 1.10).
It was rewritten for Windows at 1.30, disabled there at 1.43, and restored at 1.51,
in an entry that still calls it poor (changelog).
Four titles of 2026-08-12 add validation and bounds to its messages and file names
(commit list; observed),
so its inputs went unchecked until then (inference). libretro calls the core "Recommended for netplay"
([libretro docs][lr], "Features");
that is the front end's netplay over the core's states, not Snes9x's own protocol (inference).

**Cheats, patches, and devices.**
Cheats moved to a readable file for each game at 1.56, which also bundled a third party's database
(changelog, 1.56); nothing of it was read.
Patches in three formats are applied on loading, and a title of 2026-04-05 adds a bounds check to one of them
(changelog, 1.5, 1.52, and 1.54; commit list).
The multi-player adaptor needed switches for named games from 1.19 to 1.40,
when it was made off by default and several switches were removed (changelog, 1.19 to 1.40).

### Per-game hacks and options labelled as hacks

The changelog uses the word "hack" for four things: a work-around for one game, a shortcut for speed,
an optional enhancement, and a fan-modified game.
Lines that contain it number 32 from 0.1 to 1.39, 31 from 1.39mk to 1.43, 1 from 1.5 to 1.52, and 13 from 1.53 to 1.63
(counted by search, a contributor's handle left out; a rough measure).

The direction after 1.5 is removal.
Version 1.5 "Removed some game specific hacks", 1.53 removed idle skipping,
and 1.60 removed one game's interrupt hack once the general fix had landed; 1.58 had still been adjusting that hack
(changelog, 1.5, 1.53, 1.58, and 1.60).
Nine earlier entries remove hacks: six name a game, one of them only as an attempt, three are general,
and two name the fix that replaced the hack (changelog, 1.39mk to 1.43; counted, a rough measure).

Hacks were also still being added.
The 13 modern lines include the sound timing hacks of 1.53 and 1.55, a DMA timing hack for one fan translation at 1.56,
and at 1.61 "a render position hack" that "Fixes glitches in several games" (changelog; read line by line).
No entry gives the number that remain. bsnes's author wrote in 2011
that Snes9x kept a list of about fifty games with tweaked timing
([survey][survey-snes], citing Ars Technica; secondary, not read again).

Three enhancements of 1.57 lower accuracy by choice and are labelled as hacks: the choice of sound interpolation,
the removal of the limit on sprites in a line, and the overclock
(changelog, 1.57).
libretro marks two of the matching options, the overclock and the sprite limit, "(Hack, Unsafe)";
its interpolation option is unmarked ([libretro docs][lr], "Core options").

Fixes also broke software that relied on the old faults.
The Windows port of 1.60 gained "a hacks dialog to enable settings for older hacks to run", and the release notes warn:
"Use with caution and don't submit bug reports associated with enabling these hacks."
That "hacks" here means fan-modified games written against the emulator's errors is an inference,
supported by libretro's option "Echo Buffer Hack (Unsafe, only enable for old addmusic hacks)".

### Tests and published results

**What the project claims.**
The README makes no claim of accuracy, speed, or compatibility (observed).
The [site][site]'s text of 1999 says the emulator lets a user "play most games designed for the SNES
and Super Famicom Nintendo game systems on your PC or Workstation".
No compatibility list, statement of an accuracy aim, or table of results was found
(searched the README, four pages of the site, the changelog, and the 19 release notes for "accura", "compatib",
and "test").
The project's one claim of high accuracy is for the sound unit:
an entry of 1.52 calls the imported sound cores highly accurate, in a misspelt word that the search term missed
(changelog, 1.52; found by the verifiers).
The release notes of 1.57 and 1.60 speak of "accuracy fixes" and "accuracy improvements" and give no measure.
For the emulator as a whole the claim is a distributor's: libretro lists "Highly accurate SNES emulation" as a feature
([libretro docs][lr], "Features"; secondary for Snes9x).
The wiki concedes that there are "games that Snes9x doesn't support" and names bsnes and higan for them.

**What the changelog gives as evidence.**
Three entries in the whole file name a test program as the reason for a change (searched every line with "test").
Two are of 1.57: "Pass blargg OAM tests with proper write behavior" and "Pass decimal tests in blargg's math test ROMs".
The third, of 1.42, reports passing one test of the maker's own test cartridge;
[R0-05][r005] bars the use of that program, so only the statement is recorded.
One entry of 1.41 gives a run over about 500 game images as its check.

Hardware is credited in at least seven places: an early entry that matched the joypad mapping to a console,
one DSP-1 command whose results were compared with a real chip at 1.04, the opened console of 1.16,
a wish at 1.25 to write a test program and run it on a console, which nothing read says was done,
thanks at 1.39mk to a contributor for hardware tests of one coprocessor, the two coprocessor speeds of 1.56 and 1.57,
and the measured sound clock of 1.60.
Only that of 1.04 names a method, a comparison of results.

Against those, 76 lines contain "fixes" followed by a space, and most name a game
(counted by search: 29, 22, 4, and 21 lines in the four eras used above; 95 lines contain the word in any form).
All 16 lines that appeal to a "real SNES" are in 1.51 or earlier, and most compare by ear, by eye, or by reasoning.
The titles of the 228 commits after 1.63 name no test program (searched for "test", "blargg", "hardware", "accura").
Much of the accuracy gained after 2006 was imported from projects that test against hardware,
and was not derived from tests of Snes9x's own (inference).

**Continuous integration.**
The README's 18 badges report builds and offer their output; none names a test job (observed).
Whether the repository holds automated tests cannot be told from prose: the changelog never mentions a test suite
(searched for "regression", "unit test", "CI", and "test suite").
Three releases shipped with faults that a round-trip test of saved data or of a movie would catch (inference):
1.56 for movies, 1.59 for sound, and 1.62.1 for battery saves (release notes of 1.58, 1.59, and 1.62.2).

**Published results.**
The one table found that includes Snes9x is [TASVideos's][tas-acc], last edited 2014-10-27.
It scores 59 items: 9 tests by Blargg, 30 of the maker's own programs, 8 items of a self-test inside two Cx4 games,
and 12 of a check program inside three SPC7110 games.
Only the published scores are used here.

| Emulator | Blargg, 9 | Maker's, 30 | Cx4, 8 | SPC7110, 12 | Total, 59 |
|---|---|---|---|---|---|
| ZSNES 1.51 | 2 | 20 | 8 | 12 | 42 |
| Snes9x 1.43 | 3 | 23 | 7 | 12 | 45 |
| Snes9x 1.51 | 4 | 24 | 8 | 12 | 48 |
| Snes9x 1.53 | 4 | 29 | 8 | 12 | 53 |
| BizHawk | 9 | 26 | 8 | 12 | 55 |
| higan v094, and lsnes | 9 | 30 | 8 | 12 | 59 |

The rows are arranged for this note from the page's summary table.
Version 1.53 failed the four ADC and SBC arithmetic tests, the third of three tests of sprite memory,
and one item of the maker's programs, a colour test with its bottom line wrong.
The sound item of the maker's programs fails on 1.43 and 1.51 and passes on 1.53,
which fits the new sound cores of 1.52 (inference).

The table is twelve years old and its newest Snes9x is of 2011, before every release from 1.54 to 1.63.
The two claims of 1.57 appear to cover the five tests by Blargg that 1.53 failed
(inference from the test names),
so on the project's word a current build would pass all nine; no re-run by a third party was found
(searched TASVideos's three pages, libretro's page, and Wikipedia; the gatherers also searched the survey's hubs).
The colour test is not mentioned in the changelog (searched three phrasings).
A full score would not show cycle accuracy, since 50 of the 59 items are factory programs and self-tests in games
(inference; the [survey][survey-tests] makes the same point of the NES table).

TASVideos no longer takes Snes9x: "All versions of Snes9x are considered deprecated by the site as of 2022-01-29
and are no longer allowed for submission" ([TASVideos, "Snes 9x"][tas-s9x]).
The page gives no reason.
The builds it lists are re-recording forks of 1.43, 1.51, and 1.52, so what was retired was old forks (inference).

libretro's page lists seven games with known faults, with no version or date for any
([libretro docs][lr], "Compatibility").
One is the game whose mid-scanline rendering was merged and reverted in 2026, so that fault is open (inference).
Another is claimed fixed by the changelog of 1.56, so the list is out of date in part (inference).

### History and maintenance

**Origin.**
Development began in July 1997, when Snes96 and Snes97 merged ([Wikipedia][wp]; secondary).
The oldest changelog entries are Snes96's: it was ported from Windows 95 to Linux and Solaris,
it took in Snes97's graphics code, and it tried Snes97's processor code and took it out again as slower
(changelog, 0.1 and 0.5).
The founder's last [journal entry][site-journal-3] is of 2001-10-15.
The releases of 2003 to 2006 were made by other people ([journal, page 2][site-journal-2]; [news][site-news]).

**Maintainers and cadence.**
The repository was created on 2010-09-25 with an import of 1.52
(commit list; metadata), so the changelog is the only record of what came before (inference).
The wiki says "Development happens almost entirely on github now";
its older text sends porters to the forum to be let into the developers' area.
That the tree was private to the team before 2010, and published as release archives, is an inference.

The list of contributors shows 98 accounts and 2,638 contributions: one account has 1,585, a second 530, a third 107,
a fourth 50, and nobody else more than 25 (contributors list; calculated).
Since 1.63 the first has made 142 of 228 commits, and every release from 1.56 on was published by that account
(commit list; releases list).
Commits number 27 in 2014, 652 in 2018, 425 in 2019, 23 in 2021, and 361 in 2023 (counted by year).
The work therefore comes in bursts that follow one person's time (inference).

Releases show it.
Versions 1.56 to 1.60 appeared within eleven months.
The gaps are five years and five months from 1.53 to 1.54, two years and ten months from 1.60 to 1.61,
and two years and four months from 1.63 to the day of reading, with commits continuing (calculated from the dates).
Nightly builds are the only way those commits reach users (inference from the README).

**Licence.**
The [survey][survey-snes] quotes the grant and the definition of commercial use; this note adds the file's structure.
Use, copying, modification, and redistribution are free of charge if the notice stays with every copy and derived work;
any commercial use needs the holders' consent (licence file, restated).
The file states that "Snes9x is freeware for PERSONAL USE only."
Beside the names of the libretro port's two authors it adds: "(Under no circumstances will commercial rights be given)".

The header names 40 people and handles, credited module by module;
two of them are credited only for research or for a port from assembly (licence file, header; counted).
The header credits ZSNES's authors for four coprocessor parts,
bsnes's author for the sound CPU "used in 1.54+" and for two chips, and Blargg for the sound code "used in 1.52+".
Commercial permission would need every holder; two have refused in the file itself,
and several are handles whose credited years end by 2006.
So relicensing is not practical and the term is permanent in practice (inference; a legal finding).

The last block says that some bundled parts are "usually available under a different license" and
that their authors "have granted exception for their use in Snes9x (and/or they are licensed as LGPL)".
It names GPL and LGPL parts, one of them under GPL version 3.
The text of that exception is not in the licence file, and the per-part files it points to were not opened.
A GPL-3.0 part inside a work that forbids commercial use is consistent only through that exception
(inference; a legal risk that this note records and cannot close).

The header's last year is 2023, although commits continue to 2026 (observed).
The flow of code was one way: Snes9x took timing information, findings, and code from bsnes
(changelog, 1.5 to 1.54), and its licence bars a GPL project from taking anything back (inference).

**The snapshot forks.** libretro documents four cores that are "snapshots from the year their code is based on":
2002 from 1.39, 2005 from 1.43, 2005 Plus with Blargg's sound unit, and 2010 from 1.52
([libretro docs, 2002][lr-2002]; [2005][lr-2005]; [2005 Plus][lr-2005p]; [2010][lr-2010]).
Each "Provides more favorable performance thresholds at the cost of accuracy".
The 2010 fork's README describes a core written in C that targets "low-to-mid power hardware" (`libretro/snes9x2010`).

The upstream wiki explains why old versions stay in use.
Version 1.52 "was the last version without close HDMA and IRQ timing, so people prefer it for speed".
Version 1.53 "added more accurate IRQ timing, so was more CPU intensive.
This performance loss has been mostly mitigated."
No figure is given.

So each accuracy step upstream cost speed that small hosts could not pay,
and upstream removed its shortcuts where it could have kept them as options (inference).
Each snapshot then lived on as a separate code base with its own fixes;
the wiki prefers the 2010 core to old releases because of the fixes "that libretro contributors have backported".
One emulator became five (inference).

### Not learnable from prose

Reading the code would answer each of these, and no session may do that while the licence stands.

- What a port must supply to the core, whether the core has global state, and whether two instances can run at once.
- How the interpreter dispatches, how many instructions are split into cycles,
  and what serving events inside an instruction means in terms of bus accesses.
- The unit the scheduler counts in, and how the main processor, the sound CPU, and the coprocessors are kept in step.
- Whether the renderer can restart inside a line, and why the change of 2026 that tried it was reverted.
- How many per-game hacks remain, which games they cover, and how a game is recognised.
- Whether each small coprocessor is emulated at a high level, which is inferred only, and the state of the ST-011.
- Whether the sound CPU's boot ROM is a copy or a replacement.
  The [survey][survey-open] left this to the emulator studies; for Snes9x no permitted reading can answer it.
  It does not bear on Rustalgia's design, since the survey recommends a replacement written independently.
- The two sound clock values, who measured the second, and the control law of dynamic rate control.
- The layout and versioning of a save state, whether states move between ports, and how rewind stores history.
- Whether any automated test exists, and what the build services run beyond building.
- Any current speed figure: no benchmark or hardware requirement is stated in the README, site, changelog,
  or release notes; the changelog's only number is a gain of "10 fps+" for some games at 1.19.
- Whether the copyright holders ever granted or refused a commercial licence.
  The wiki says only that a third-party Android port was taken down from a store, without cause or date.

## What works well

- **One portable core behind many shells.**
  Five front ends and a libretro library for 13 targets are built from one tree (README),
  and the libretro port has lived in that tree since 1.54 (changelog, 1.54).
  The mechanism is that a core fix reaches every shell at once (inference);
  the stand-alone console and phone ports are the ones the wiki says are not directly supported.
- **Accuracy bought from specialists.**
  Two imports, Blargg's sound library at 1.52 and a sound CPU from bsnes's author at 1.54,
  replaced sound code whose timing had been set game by game from 1.16 to 1.37;
  the first still needed timing hacks at 1.53 and 1.55 (changelog).
  The sound item of the [published table][tas-acc] fails on 1.51 and passes on 1.53,
  which fits the import of 1.52 (inference).
  The price was a save-state break and a few regressions (changelog, 1.52 and 1.54).
- **Accuracy raised in separate steps.**
  Events inside an instruction (1.53), a computed next interrupt (1.56),
  and cycle-counted SA-1 sync (1.59) each arrived in its own release;
  the neighbouring timing entries name the games repaired (changelog).
  The published score rose from 45 to 48 to 53 of 59 across 1.43, 1.51, and 1.53.
- **Willingness to delete.**
  Assembly cores and idle skipping were removed
  (changelog, 1.5 and 1.53), and a per-game hack once a general fix existed (changelog, 1.60).
- **A candid record.**
  The changelog names its hacks as hacks, admits "inaccurate timings", and records its regressions,
  so a reader can tell when a behaviour changed.
  Options that lower accuracy are labelled as unsafe hacks ([libretro docs][lr]).
- **Older states are kept loading.**
  One incompatibility is announced in the changelog's whole length, at 1.52;
  an early entry also changes the snapshot format without saying whether old files load.
  The break of 1.62 was repaired within a week
  (changelog, 1.52; release notes of 1.62.3), so loading older states is treated as a requirement (inference).
  A failed load does not reset the game (changelog, 1.43).
- **Few files asked of the user.**
  Only two firmware files are named and both are optional
  ([libretro docs][lr]); the coprocessors run without chip images (inference on the method).

## What works poorly

- **Timing is corrected game by game.**
  The core began approximate and has moved towards cycles since 2006,
  with most timing entries from 1.56 to 1.60 ending in the game repaired.
  The sound clock was changed at 1.59 and changed back at 1.60, the revert repairing one named game
  (changelog, 1.59 and 1.60),
  a coprocessor clock was raised and put back
  (1.57 and 1.61), and a mid-scanline change was reverted within five weeks in 2026 (commit list).
  The cause is a core that is not stepped by cycle throughout, so each edge is patched where it shows (inference).
- **Games are the test suite.**
  Three test programs are named in 2,923 lines; no result is published and no test job is visible (changelog; README).
  This fits the [site][site]'s description of 1999, that it lets a user play most games (inference).
  The only published test table found is of 2014, on a version of 2011.
- **Speed was bought with second implementations.**
  The assembly cores drifted from the C++ core from 1.33 to 1.53 and produced faults seen in one core only,
  until they were deleted as out of date (changelog, 1.33 to 1.53).
  The cause was speed on the hosts of the 1990s; the cost was every fix made twice (inference).
  Later, four snapshot cores stayed in use because each accuracy step cost speed
  and the shortcuts were removed upstream, so fixes are carried across five code bases
  ([libretro docs, 2010][lr-2010]; wiki; the cause and the count of five are inference).
- **Hacks remain, and old faults became a contract.**
  Hacks were added as late as 1.61, no count of the rest is given,
  and a dialog of 1.60 enables "settings for older hacks to run"
  (changelog, 1.60 and 1.61); that these are fan-modified games that depended on old faults is an inference.
- **Saved data broke with core changes.**
  States broke at 1.52 and at 1.62, a release erased battery saves,
  coprocessor state entered states only at 1.51 and 1.52, and the movie format has three versions
  (changelog; release notes; [TASVideos][tas-smv]).
  The cause is a format that mirrors internal structures, with no check that it is complete (inference).
- **One maintainer, and prose that lags.**
  One account holds 60 per cent of contributions and has published every release since 2018
  (contributors list; releases list).
  The changelog has no dates, the site's news stopped in 2006, the licence header in 2023,
  and a front end has sat in the tree since 2023 with no release (observed).
- **A licence that cannot change.**
  The header's 40 names and two written refusals fix a non-commercial term on a widely shipped core (licence file).
  The text of the exception under which it bundles GPL parts is not in the licence file,
  and the per-part files it names were not opened.

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Fix the timing grain before the first game runs.**
  Snes9x reached events inside an instruction in 2011,
  was still splitting single instructions in 2018 and fixing instruction timing in 2023,
  and reverted mid-line rendering in 2026.
  Stepping the SNES core by clock cycle from the start, as the accuracy line of the [survey][survey-snes] does,
  is recommended for [R2-03][roadmap], with speed recovered afterwards by measurement.
  The alternative, a fast approximate core that is tightened later, is the course whose cost this note records.
- **Tie every timing change to a test program, and publish the results.** "Fixes a game" is a symptom.
  A change to timing should come with a test derived from hardware, or with a measurement whose origin is recorded,
  and a results table for each suite and release is recommended through [R2-15][roadmap] and [R5-05][roadmap].
  The clock episode of 1.59 and 1.60 shows a nominal value losing to a measured one:
  both values belong in the code as named constants with their sources, and neither can come from Snes9x.
  A score should state what its tests are, since factory self-tests pass on inaccurate emulators.
- **Keep one implementation of each processor, and make speed a configuration.**
  No second core in assembly or for one host is recommended for [R2-01][roadmap]; Snes9x deleted all of its own.
  If weak hosts need a faster profile, it should be a setting of the one core and never a fork,
  since four snapshot cores are what the other course produced.
- **Count every per-game override, and give each an exit.**
  A single visible table is recommended, each entry with its reason and the test that would retire it.
  Options that depart from the hardware, such as overclock and the sprite limit,
  should be labelled as Snes9x and libretro label them, and kept out of the default path.
- **Give saved state a version and a completeness check from the first format.**
  Recommended for [R2-08][roadmap]: a stated policy on loading older states;
  a list of saved fields derived from the types, so that a new coprocessor cannot be left out;
  round-trip tests of states, battery saves, and movies in continuous integration;
  and a movie format that is an input log under its own versioned header, independent of the core's internals.
  Determinism, sound included, should be a property of the core, so that movies, rewind, and netplay rest on it.
- **Keep pacing, resampling, and overlays in the front end.**
  Rate control and device sync behind one interface, and on-screen text drawn outside the emulated frame,
  are recommended for [R2-07][roadmap] and [R2-10][roadmap].
  One shader format with a living library is worth the same thought, as five formats between 1.53 and 1.62 show.
  Netplay messages and patch files are untrusted input from the first version ([R2-09][roadmap]).
  A plain controller should be the default, with other devices attached on request ([R2-13][roadmap]).
- **Do not ship or load a Snes9x core.**
  Any Rustalgia build that offered one would carry a non-commercial term that GPL-3.0-or-later cannot carry
  ([ADR 0002][adr2]; inference; a legal risk).
  It is the most widely shipped SNES emulator ([survey][survey-summary]), so users may ask for it (inference),
  and the README should say why it is absent.
  Rustalgia's own choices, one licence with contributions on the same terms
  ([ADR 0004][adr4]), already avoid the frozen licence recorded here.
- **What a designer may take from Snes9x, and what not.**
  May take: its published behaviour, the published scores, and the changelog as a list, ordered by version,
  of where a scanline-and-event SNES emulator goes wrong.
  That list covers interrupt edges, DMA and HDMA interplay, interlace, high resolution, sprite limits,
  and the clocks of the sound unit and the coprocessors, most with the game that exposed it.
  Those games and fault classes can seed a checklist for [R2-15][roadmap],
  each item confirmed against a hardware test or an open-tier emulator.
  May not take: any code, structure, constant, table, heuristic, or patch; any issue or pull request;
  anything on coprocessor firmware or the boot ROM; the bundled cheat database.
- **No further study of Snes9x is recommended.**
  Its prose has been read as far as it goes, and no session may read its code.
  The open-tier SNES emulators, studied under [R1-50](R1-50-bsnes.md) and later items, can be read in full.
  Register lines for the re-recording fork, its download folder,
  and the two download mirrors not yet registered are proposed to the owner with this note;
  the two mirrors already in the [register][register] keep their lines.

## Open questions

- How does a current Snes9x build score on the open SNES test suites?
  No result newer than 2014 is published.
  Running the suites against its binary through [R5-05][roadmap]'s runner would answer it;
  nothing is built or run before phase 5.
- Does a state of one release load in the next, and does a movie replay identically on two ports?
  Prose answers the first for two releases only, 1.52 and 1.62.3, and the second not at all;
  observing two builds in phase 5, with [R5-06][roadmap], would answer both.

## Sources

Every source below was read on 2026-11-28 by the evidence gatherers,
and the fix pass read the disputed passages again on 2026-11-30.
The writer opened no source beyond this repository's files.

Repository notes and files:

- [R1-15, "NES and SNES: family survey"][survey]; [R0-05][r005]; [research guide][guide]; [research roadmap][roadmap];
  [ADR 0006][adr6]; [ADR 0002][adr2]; [ADR 0004][adr4]; [source register][register].

Snes9x's repository, closed, so no address is a link:

- Changelog, `github.com/snes9xgit/snes9x/blob/1bcc369e89f08243e0a462882fb1f3e42e51de3a/docs/changes.txt`
  (2,923 lines; newest heading 1.63).
- README and licence file, `README.md` and `LICENSE` at the same commit.
- Releases list and release notes, `github.com/snes9xgit/snes9x/releases`: 19 releases, the newest 1.63 of 2024-07-09;
  bodies only, no download.
- Commit list, `github.com/snes9xgit/snes9x/commits/master`, titles, authors, and dates only: the newest 700 entries,
  and counts by year for all 2,724.
- Lists of tags and contributors, and repository metadata (last push 2026-09-24).
- Wiki, `github.com/snes9xgit/snes9x/wiki`: "Ports" (last edited 2019-03-18) and "What version should I use?"
  (last edited 2019-03-17).

Forks, closed, READMEs only:

- `github.com/libretro/snes9x2010`, README at commit `82904a95e9bab2c3e63395e4b9ece8fdca8b785d` of 2026-11-17,
  the head of its default branch on both dates of reading.
- The READMEs of `github.com/libretro/snes9x`, `github.com/libretro/snes9x2005`,
  and `github.com/libretro/snes9x2002` were read at the heads of their default branches on 2026-11-28
  and hold nothing used.

Snes9x's pages:

- [www.snes9x.com][site], home page, text signed 04/15/1999; the downloads page was read only for the count of mirrors.
- [News][site-news]; newest entry 2006-07-04.
- [Developers' journal][site-journal], with its [second][site-journal-2] and [third][site-journal-3] pages;
  entries from 2001 to 2006.

Third parties:

- libretro docs: ["Nintendo - SNES / SFC (Snes9x)"][lr], page dated 2026-10-22; [Snes9x 2002][lr-2002];
  [Snes9x 2005][lr-2005]; [Snes9x 2005 Plus][lr-2005p]; [Snes9x 2010][lr-2010].
- TASVideos: ["SNES Accuracy Tests"][tas-acc] (last edited 2014-10-27); ["Snes 9x"][tas-s9x]
  (last edited 2022-01-30); ["SMV"][tas-smv] (last edited 2025-05-22).
- Wikipedia, ["Snes9x"][wp] (revision 1375488534 of 2026-09-18); secondary.

[survey]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md
[survey-summary]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#summary
[survey-snes]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#snes-and-super-famicom-emulators
[survey-front]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#frontends-mobile-and-web
[survey-fw]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#firmware
[survey-legal]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#legal-exposure
[survey-tests]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#difficulty-and-tests
[survey-open]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#open-questions
[r005]: ../../topics/policy/R0-05-source-map.md
[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr6-closed]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md#closed-tier
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr4]: ../../../adr/0004-take-contributions-on-the-outbound-licence.md
[register]: ../../../../.claude/hooks/source-register.txt
[site]: https://www.snes9x.com/
[site-news]: https://www.snes9x.com/news.asp
[site-journal]: https://www.snes9x.com/journal.asp
[site-journal-2]: https://www.snes9x.com/journal.asp?PageNo=2
[site-journal-3]: https://www.snes9x.com/journal.asp?PageNo=3
[lr]: https://docs.libretro.com/library/snes9x/
[lr-2002]: https://docs.libretro.com/library/snes9x_2002/
[lr-2005]: https://docs.libretro.com/library/snes9x_2005/
[lr-2005p]: https://docs.libretro.com/library/snes9x_2005_plus/
[lr-2010]: https://docs.libretro.com/library/snes9x_2010/
[tas-acc]: https://tasvideos.org/EmulatorResources/SNESAccuracyTests
[tas-s9x]: https://tasvideos.org/EmulatorResources/Snes9x
[tas-smv]: https://tasvideos.org/EmulatorResources/Snes9x/SMV
[wp]: https://en.wikipedia.org/w/index.php?title=Snes9x&oldid=1375488534
