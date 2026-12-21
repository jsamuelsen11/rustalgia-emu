---
title: BizHawk
subject: BizHawk
roadmap_item: R1-64
status: approved
date: 2026-12-01
---

# BizHawk

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts: one frontend, many cores](#parts-one-frontend-many-cores)
  - [The core table and core selection](#the-core-table-and-core-selection)
  - [The sandbox for ported cores](#the-sandbox-for-ported-cores)
  - [How time advances](#how-time-advances)
  - [Video, audio, and pacing](#video-audio-and-pacing)
  - [Save states](#save-states)
  - [Input movies and determinism](#input-movies-and-determinism)
  - [Rewind and TAStudio](#rewind-and-tastudio)
  - [Tools and scripting](#tools-and-scripting)
  - [The standard: acceptable on TASVideos](#the-standard-acceptable-on-tasvideos)
  - [Tests and published results](#tests-and-published-results)
  - [History, hosts, and maintenance](#history-hosts-and-maintenance)
  - [Licence and provenance](#licence-and-provenance)
  - [Corrections to the surveys](#corrections-to-the-surveys)
  - [Not learnable from prose](#not-learnable-from-prose)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

BizHawk is a multi-system emulator made for tool-assisted speedruns: one frontend, EmuHawk, hosts 49 emulation cores,
15 of them its own and 34 ported from other projects.
It is the emulator that TASVideos prefers for most systems, and it is known for giving every core the same recording,
save-state, memory, and scripting tools.
This note asks what that host teaches Rustalgia.
It answers from prose alone: no code of BizHawk or of any bundled core was read.

The prose is deep on behaviour seen from outside: the movie and save-state files, the rules a movie has to meet,
the scripting interface, and 14 years of release notes.
It is almost silent on the two parts that carry the design: the contract a core meets towards the host,
and the sandbox that holds ported native cores.
The contributing guide gives the sandbox two short entries and the contract none,
and no page read says why the sandbox exists.

Four lessons matter most to Rustalgia.
Determinism is enforced by the host, not left to the user: ported cores are forced onto one thread,
a deterministic mode is forced on while a movie is recorded or queued,
and the settings that affect sync travel inside the movie.
The test of a core is a movie that replays on another person's machine from power-on,
or from a save that a power-on movie creates, and 684 publications have been replayed on real consoles;
the accuracy tables on TASVideos last tested a BizHawk build of 2018.
Save states carry no stated promise of compatibility,
and a state that is incomplete or corrupted is the largest group of desync causes that the release notes name
(the note's grouping).
Hosting other projects' cores imports their licences:
the licence file calls the repository "an illegal combination of several incompatible GPL licenses".

The note recommends against a reader session now, and names the narrow one to hold if a question remains;
the owner decides.

## Scope

- **Version and date.**
  The release studied is 2.11.1 of 2026-05-01, the latest in the [releases list][releases].
  Repository files are pinned to commit `9add62f7793cc15cc1c45595445d15da09d5e23e`,
  the head of the default branch when read; the [commit list][commits] dates it 2026-12-02 in UTC (research log).
  Every source was read on 2026-12-01.
- **Kinds of source.**
  The repository's root [README][readme], [LICENSE][licence], and [contributing guide][contrib];
  its repository metadata and its lists of releases, commits, and contributors, as titles, dates, and counts;
  the BizHawk pages of [TASVideos][hub], which hold the project's documentation and full release notes;
  the site's rules, emulator lists, accuracy tables, and console-verification pages;
  and the [Mednafen documentation][mednafen].
  Nothing was built or run, and every result here is a published one.
- **Licence, tier, and code.**
  The family surveys record BizHawk's licence, tier, and hazards, most fully the [NES and SNES survey][survey-nes],
  and the [register][register] holds it as walled; this note builds on them.
  A walled emulator is read as prose only unless the owner starts a reader session ([ADR 0006][adr6]).
  None was started, so no source, build, script, test, or data file of BizHawk or of a bundled core was read.
  Pages were fetched through a filter that drops code blocks, and nothing is taken from a code example.
- **Deliberately not examined.**
  Every non-prose path of `tasemulators/bizhawk`, and its wiki, issues, pull requests, single commits, workflows,
  and release downloads.
  Four prose files in its sub-folders, which the source guard blocks: `waterbox/readme.txt`,
  `waterbox/waterboxhost/README.md`, `src/BizHawk.Tests.Testroms.GB/readme.md`, and `Dist/nix_expr_usage_docs.md`.
  The source file that the README links for command-line options, and the game and firmware databases,
  whose place in the repository no prose read states.
  `gitlab.com/tasvideos/bizhawk`, `sappharad/bizhawk`, `tasemulators/bizhawk-externaltools`,
  `tasemulators/bizhawk-prereqs`, `nightly.link/tasemulators/bizhawk`, and `www.bestpractices.dev/projects/5365`:
  none has a register line yet, so none was opened.
  On TASVideos: `tasvideos.org/Bizhawk/Firmwares`, which lists firmware names and hashes, the cheat page,
  `tasvideos.org/Games/List`, `tasvideos.org/UserFiles`, and every movie download.
  The shared spreadsheet and the test-program links on the accuracy-table pages,
  and a PlayStation table on another wiki.
  The 3DO core beyond its name and origin, as the [other-consoles survey][survey-other] asks.
- **Sections skipped under the hazard rule.**
  No repository file beyond the three named was opened, so no line range was skipped inside one.
  Two open pages held material that was dropped, and neither is a link here for that reason.
  - `tasvideos.org/Bizhawk/CodeDataLogger` carries flag tables written as code that look like BizHawk source.
    The gatherer deleted its copy and recorded no flag, value, or field; only the prose facts below were kept.
  - `tasvideos.org/Bizhawk/3DS` names two key files and where to set them, and holds no key bytes.
    Its first sentence alone is used; the copy was deleted.
  - Firmware is recorded only as far as this: some cores need files that the user supplies.
- **Research log.**
  The guard blocked a sub-folder README and a request for one commit; neither was retried.
  `tasvideos.org/Bizhawk/TAStudio` and the console-verification list that the Movie Rules link returned 404;
  the list is now the [legacy page][cvm].
- **How the claims were checked.**
  The process is reported by those who ran it and no source shows it (research log).
  Four evidence gatherers fetched the pages one at a time and confirmed every quotation against the fetched text.
  This note was written from their reports alone, by a writer who fetched no source.
  Three independent verifiers who saw only the note then re-checked it.
  A fix pass fetched each disputed page again, applied their findings,
  and confirmed the six counts of verified publications from the headers of the lists.
  What the two unlinked pages and the blocked folder READMEs hold was not re-checked by anyone after the gatherers.
  A claim with no marker rests on the original text; markers follow the [research guide][guide].
  A release-note line or a title says what a change was called, not what the code does.

## Architecture

### What the prose can and cannot show

Three kinds of prose exist.
The repository's three root files state what the project is, how it is laid out, and how it is licensed.
The TASVideos pages document use: file formats, configuration, a generated reference of the scripting interface,
and the release notes from 1.0.0 to 2.11.1 ([older][prev] and [newer][rel] history pages).
The site's own rules say what a movie has to do to be published.

Several pages are old or admit gaps.
The [rerecording page][rr] was last edited in 2012
and the [save-state format page][ssf] contradicts later release notes.
The [speed page][spd] says of rewind:
"We should probably write a lot about the rewind system here and all the zany options,
but maybe that should go to a Savestates section instead."
The [command-line page][cmd] lists no options and points to a source file.
The README's own section on making movies has not been written (README, "Usage"; observed).

So the note describes behaviour as documented, and marks as inference every statement about how the host is built.
What only the code could show is gathered under ["Not learnable from prose"](#not-learnable-from-prose).

### Parts: one frontend, many cores

EmuHawk is the application, a frontend written in C#, and a disc-image tool sits beside it ([README][readme], opening).
A core is the smaller piece that emulates one system or one family of systems (README, "Cores").
The README claims the frontend's features for every core: its list is headed "EmuHawk's features
(common across all cores)
are:" and names save states, speed control with frame stepping and rewind, memory tools, input recording,
audio and video capture, and scripting ("Features and systems").
The [hub page][hub] qualifies the claim: one debugging and one scripting interface for 45 or more systems,
"with few exceptions".

```mermaid
flowchart TB
    fe["EmuHawk frontend: display, sound, input, files, movies"]
    tools["Tools: memory tools, debugger, TAStudio, Lua, external tools"]
    contract["Core contract: not described in any prose read"]
    hawk["Bespoke cores: 14 in C#, one in C++"]
    port["Ported cores: managed wrapper and native library"]
    box["Sandbox host and toolchain for some ported cores"]
    lr["Libretro bridge: cores the user supplies"]
    fe --> contract
    tools --> contract
    contract --> hawk
    contract --> port
    port --> box
    contract --> lr
```

The diagram is drawn from the prose and is not a map of the code; the box in the middle is an inference.

**The project map.**
The [contributing guide][contrib] lists the projects a contributor may meet,
25 in five languages by the gatherer's count: C# for the host, tools, and analysers,
C and C++ for the native sides of ported cores, Rust for the sandbox host,
and x86 assembly for a small shim used by one of the host's libraries.
The source of EmuHawk and "the supporting libraries" is in `/src`,
and most projects target .NET Standard 2.0 or .NET Framework 4.8 ("EmuHawk").
The guide does not break the host down further.

**Two halves for a ported core.**
The guide calls the native project of many cores "the unmanaged side": for three older Mednafen ports, for the N64, NES,
3DS, and MSX cores, and, as submodules, for a TI-83 core, two Game Boy cores, and the GBA core.
Each ported core is therefore a C# wrapper inside the main solution and a native library built apart (inference);
the prose never describes the wrapper.

**Two generations of Mednafen port.**
The newer ones, which the project calls Nyma cores, are "Several cores ported from Mednafen with minimal changes,
so tracking upstream is easier" (contributing guide),
and release notes show them moved to new Mednafen versions as a group ([older history][prev], 2.6 and 2.6.3).
The older PlayStation port stands outside that scheme:
its page says disc loading does not use Mednafen's code and that save states were written again ([PSX page][psx]).
That is the cost the minimal-change rule avoids (inference).

**Libretro cores.**
A bridge loads cores that the user supplies, as "Experimental Libretro player support" ([Libretro page][lr]).
The page's table, tested against 2.11.1, has 77 check marks and 63 crosses (counted), many of the crosses a crash,
and it lists cores that run, "not if they're TASable".
Libretro cores get the player and not the rerecording guarantees (inference).

### The core table and core selection

The README's table has 40 system rows and 49 core names; 43 are in bold and 6 are not (counted from the table).
The README says that the names in bold "are accuracy-focused and acceptable on TASVideos",
that the cores whose names end in Hawk "are part of the BizHawk project", and that "All other cores are ported,
mainly from the Mednafen project" (README, "Cores").

The six not in bold are Atari2600Hawk, Faust, HyperNyma, Mupen64Plus, Snes9x, and quickerNES.
The README gives no reason for any one of them; its general reason for a second core is "the choice between speed
(in terms of CPU usage) and accuracy", and the hub page says "some less-accurate cores are included (for botting)".

Four bundled cores come from projects that the register holds closed: Genplus-gx, PicoDrive, Snes9x,
and Opera for the 3DO.
They are closed inside BizHawk too, and only their names and origins are recorded here.

Ten rows offer more than one core: Atari 2600, Game Boy and Color, N64, NES, PlayStation, Master System, SNES,
Super Game Boy, TI-83, and PC Engine (counted).
The choice is a preference for each system, kept by the frontend (README, "Selecting and configuring cores").
The README's sentence on that menu names five systems, so it trails its own table (observed).
The table also trails the releases: 2.11.1 added an experimental core for the PSP that has no row
([newer history][rel]).

Each core has its own settings, and they are of two kinds.
The [movie format page][bk2] says a movie stores "all core settings required for sync",
and the release notes speak throughout of "sync settings" and "non-sync settings" for a core.
The host's contract therefore includes two sets of settings for each core,
one of which is part of the deterministic input to a run (inference).
This is the plainest design fact the prose gives about the contract.

### The sandbox for ported cores

All that the prose states about the sandbox, which the project calls Waterbox,
is two entries of the [contributing guide][contrib] and a few release-note lines.
The host, in Rust, does "Memory management and other wizardry for loading Waterboxed cores."
The toolchain does "Sandboxing wizardry" and builds C and C++ cores "targeting Linux w/ a custom libc based on musl";
the Nyma cores are built with it.

Release 2.9 added a way to "avoid waterbox overhead for many nonsequential memory accesses",
used to speed up memory search and some script functions, and moved rewind, sandboxed core files,
and save states to zstd compression; an earlier release fixed a crash of a memory tool with sandboxed cores
([older history][prev]).
Release 2.10 fixed an issue titled as a sandbox escape in the Mupen64Plus core
([newer history][rel]); the title does not say which sandbox.

No page read says why the sandbox exists.
The words "waterbox" and "sandbox" were searched in the README, the licence file, the hub, the FAQ,
eleven further BizHawk pages, both history pages, and the titles of the latest 100 commits;
the only hits were two lines of the older history and the one title in the newer.

The usual account is an inference here, and none of it is stated in a page read:
a ported native core is built as a Linux-style binary whatever the host system and loaded into memory
that the host manages, so that the host can capture and restore the core's whole memory
as a save state without the core serialising itself,
and so that the core cannot reach host services that would break determinism.
What fits: "Memory management" as the host's one stated job, a custom C library as the core's only way out,
a cost for each access when the frontend reads sandboxed memory, cores ported "with minimal changes",
and the older PlayStation port, outside the scheme, needing its save states written again.
BizHawk's developers have described it in those terms (from memory).

Which cores are sandboxed is stated only for the Nyma cores.

### How time advances

**The frame is the unit.**
Frame advance emulates one more frame and pauses ([speed page][spd]; [TASVideos glossary][gloss]).
In the movie editor, frame 0 "is the point before anything has been emulated",
and input entered there is sent on the first frame of emulation ([FAQ][faq]);
so the input for a frame is fixed before the frame runs (inference).

**Lag.**
The glossary defines lag as the game taking two or more frames for the work of one, often ignoring input meanwhile.
The [scripting reference][lua] exposes whether the current frame is a lag frame, a running count,
and an event that fires "after each time the emulator core polls for input".
The host's lag frame is thus a frame in which the core did not poll input, reported by the core (inference);
the [older history][prev] (1.7.4) says the lag counter counts frames without input,
and adds an N64 option to count frames without a video interrupt instead, which 2.10 fixed ([newer history][rel]).
The older history adds a PlayStation option to "determine lag from GPU frames" (1.11.5),
a hotkey for "Frame Advance Skips Lag Frames" (1.12.0),
and a DS setting that moves second-processor and touch-screen polls to a separate "alt lag" count (2.9).
The [PSX page][psx] lists lag detection as a feature of one core, so the definition varies by core (inference).
A movie keeps lag frames: one input row for each emulated frame, polled or not ([N64 page][n64]; inference).

**One thread.**
"The cores ported to BizHawk are generally going to be slower than their standalone emulators
because we force them into single-threaded mode", and the FAQ gives the purpose as making rerecording work.
Upstream Mednafen documents separate threads for emulation, disc reads, and video output ([Mednafen][mednafen]),
so the ports replace Mednafen's driver layer and keep its system modules (inference).

**Between frames and inside them.**
A memory poke from the frontend applies once a frame; anything finer needs a memory callback,
and "some callbacks happen before the event, and some happen after (depending on the core)" (FAQ).
Tools therefore run between frames, and only callbacks run inside one, with timing that is not normalised (inference).

**A frame is not always a video frame.**
Sub-frame input came as separate variants of single cores:
an experimental NES variant with poll-based input and resets at a chosen point inside a frame (2.3.2),
a Game Boy variant (2.4.1), and a variant of the accurate SNES core (2.9),
with the length of each movie frame written into the movie (older history, 2.4).
No format page documents this.

**Processors.**
Only one line read says how a core executes its processor: 2.11 enabled the recompiler of the ported DS core
(newer history; the [DS survey][survey-ds] records it).

### Video, audio, and pacing

The [display page][dsp] gives the order of the picture's path: a raw capture without overlays, optional padding,
a script layer in game coordinates, a prescale, a scaling filter, a final fit to the window,
a second script layer in window coordinates, the on-screen display, and a capture with overlays.
Display methods are OpenGL, Direct3D, and a slow GDI+ fallback.
Scripts draw on two surfaces, the core's picture and the window ([scripting reference][lua]).

The [speed page][spd] names four throttles: the clock, the audio, the display's refresh, and none.
Each of the first three risks a hiccup elsewhere: the clock in audio and scrolling, the audio in scrolling,
and the refresh in audio and in game speed.
The page admits it cannot say how "none" differs from "unthrottled".
Frame skip probably works less well than in other emulators, it says,
because drawing is an indispensable part of emulation in many newer ones.

Sound is, the [sound page][snd] says, essentially always emulated, even when output is off.
The host applies a dynamic rate control to smooth audio, audible as a pitch warble, most on the PlayStation core:
"There's no way to disable it" (sound page).

Audio and video capture is a common feature, with several writers,
taken either from the core's picture or from the composed window ([FAQ][faq]; display page).

### Save states

The frontend offers "10 save slots with hotkeys and infinite named savestates" ([README][readme]).

**The file.**
A state is a zip archive holding a marker that names the format and version, the core's own state, a framebuffer, and,
while a movie records, the input log ([save-state format page][ssf], edited 2024).
Of the core's part: "Binary file containing whatever the emulation core wants to put in it."
The container is the host's and the payload is opaque and belongs to the core (inference).
The page says entries are stored uncompressed; the notes for 2.9 say zstd is used for save states,
so the page is stale on that point.

**In memory.**
The [scripting reference][lua] separates a core state kept in memory, which is the core's raw data alone,
from a full state with the input log and framebuffer.

**Tied to the movie.**
By the [rerecording page][rr] of 2012, a state made during a movie holds the whole movie's input,
not only the input up to that frame, and the movie's identifier.
Three checks on loading follow: a state from another movie raises an error the user may override;
in playback mode the state's input is compared with the movie's and the first differing frame is reported;
and a state from beyond the movie's end is refused.
No later page confirms that the checks still exist.

**Compatibility.**
Release notes record states broken by changes to single cores, several of them fixes that added data: in 1.0.4b, 1.6.0a,
1.7.0, 1.8.0, 1.9.2, 1.11.6, 2.3, and, for a refactoring, 2.4.1; by a container change in 1.7.2;
and by a renaming of state files in 2.5 ([older history][prev]).
No promise of compatibility and no migration was found
(searched for "compat", "break", and "invalid" in the format, rerecording, FAQ, hub, and history pages and the README).
Editor projects have an escape that states lack: export to the plain movie format and import again (2.5).
For movies that two cores' changes broke in the same release, the remedy stated is a hand edit of the sync settings.

**Limits by core.**
The [DOS core's page][dos] warns that the default buffers for rewind and the editor are too small for its large states
and can end in a fatal error.

### Input movies and determinism

**The file.**
A movie is a zip archive of separate entries: a text header, a text input log with one line for each frame, comments,
subtitles, the core's sync settings, and, for a movie that starts from a state, that state ([movie format page][bk2]).
The header names the emulator version, the platform, the core, and a hash of the game, among others.
The sync settings are "A JSON blob of all core settings required for sync.
These will be automatically loaded and applied by the emulator when the movie is loaded."
The format replaced an older one in 1.7.2 ([older format page][bkm]; [older history][prev]).

**Start.**
A movie starts from power-on, from a state, or from saved cartridge memory
([scripting reference][lua]);
TASVideos accepts the last two only with a verification movie from power-on ([Movie Rules][rules]).

**The host forces determinism.**
Release 2.3.1 forced the deterministic mode of cores on whenever a movie is recorded or queued;
1.7.3 barred recording on the fast profile of the SNES core;
2.9 made one core's clock use "deterministic time when recording instead of (host) system time" (older history).
A core may thus have a mode that is not deterministic, and the host, not the user, switches it off (inference).

**Memory views can break it.**
The page of the ported arcade core warns that reading
or writing its system-bus view can change memory "while emulation is paused" and may desync a movie
([MAME page][mamep]).
For some ported cores a read through the host has side effects in the core (inference).

**Bound to a version.**
In 2.5 changes to two cores' sync settings left older movies broken unless edited by hand,
and 1.7.0 changed frame timing and announced it in capitals as breaking sync (older history).
The rules bind a movie to a release, not the format to a behaviour (inference).

**What the notes say causes desyncs.**
Of 5,568 list items in the two history pages, 24 name a desync (counted by word, not by bug).
The causes named, in the note's own grouping: state missing from a save state or written wrongly,
in about ten of the items; state changed by rewind; a setting that should have been a sync setting and was not;
optional hardware not always saved; a speed shortcut; and editor logic,
including a state-corruption bug of 2.6 that the 2.6.1 notes say "causes desync issues on most cores".
The largest group of determinism failures here is thus a state that is incomplete or wrong, and rewind, the editor,
and branches all load states (inference).

### Rewind and TAStudio

**Rewind.**
Rewind steps back one frame when tapped while paused and runs backwards when held, and it "may not work all the time"
([speed page][spd]).
Its design is known only from option names in release notes: a choice of disk or memory, a buffer size,
and delta compression (1.5.0); "New Rewinder, much faster and more performant" (2.5); a delta option again (2.6.2);
a fixed interval in frames (2.6.3); zstd (2.9) ([older history][prev]).
From those names, rewind is a ring of core states in a buffer of fixed size,
optionally stored as differences and then compressed (inference).

**TAStudio.**
The piano-roll editor is modelled on another emulator's:
"It uses savestates internally to let you rewind in an instant and adjust inputs" ([hub page][hub]).
Its project file is a movie archive with extra entries ([FAQ][faq]): by the notes, a state history,
branches with screenshots and states, markers, and a lag log.

The state history is called the greenzone
(older history, 1.12.0),
and an edit can invalidate the cached states after the edited frame:
the [scripting reference][lua] documents a callback
for an edit "that could invalidate savestates in the movie's state history".
How the history is thinned is known from titles alone: "Smart greenzone decay algorithm" (2.2.2),
a fix for decay "failing to drop states" (2.3), and an interval for "ancient" states (2.11).
The history is a bounded store, dense near the cursor and thinned with distance,
and the size of a state sets how dense it can be (inference); FCEUX's TAS Editor documents that design,
thinning older frames by halves ([R2-08](../../topics/techniques/R2-08-save-states.md#rewind)),
but BizHawk's own rule was not confirmed.
2.8 notes that smaller states of one core gave "increased frequency for TAStudio/rewind".

**Its record.**
The [releases list][releases] says of 2.6.1: "Fixes a major TAStudio bug that was corrupting savestates."
The older history marks 2.3.3 for synchronisation problems in the editor,
and 2.11.1 fixed a greenzone regression new in 2.11 ([newer history][rel]).

### Tools and scripting

**Memory.**
"Each core has its own set of valid memory domains", one marked as main memory, often with a system-bus view
([scripting reference][lua]).
Memory watch, search, and a hex editor work on them;
2.9's bulk access exists because reads into a sandboxed core cost more ([older history][prev]).

**Debugging varies by core.**
The reference exposes registers, disassembly, and callbacks on execute, read, and write,
some noted as fixed "if this feature is only partially implemented", and a trace logger where a core has one.
"Note that not every Bizhawk core implements memory callbacks and register editing" ([FAQ][faq]).
A code-data logger marks how each byte of a game was used, for five groups of systems
(`tasvideos.org/Bizhawk/CodeDataLogger`, edited 2020; not a link, as Scope explains).

**Scripting.**
The reference is generated from the program and lists 26 libraries (counted): general ones for the client, emulation,
events, drawing, input, memory, movies, states, and the editor, and five for single systems.
The common abstraction does not cover everything, and system-specific services sit beside it (inference).
A script can show a frame from the future: the host emulates ahead, shows that frame, and returns (2.11.1),
which is run-ahead built on states (inference).
External tools in C# can replace a script; the [README][readme] points to a wiki for them, which was not opened
("External tools").

**A bot.**
The [Basic Bot][bot] tries input chosen by percentages, which reads as random (inference),
over a short window from a slot or branch and keeps the best by memory comparisons:
"This is a dumb bot and does not learn."

### The standard: acceptable on TASVideos

The bold mark joins two things: a design aim, "accuracy-focused", and an outside body's acceptance.
The README and the contributing guide give no criteria for either
(searched for "accura", "test", "TASVideos", and "verif").

**What the site asks.**
"Your submission must be reproducible.
Judges and Publishers will attempt to verify
that your input file syncs on an officially released build of an accepted emulator" ([Movie Rules][rules]).
The rules ban glitches that come from emulation bugs, and add: "Console verification is not required for a submission,
however your gameplay should match console behavior as much as possible anyway."

**What a new emulator has to do.**
The site's [requirements page][req] asks that movies "sync for multiple people", from beginning to end.
A departure from the original system that a casual viewer would notice in many games is unacceptable,
while extra or missing lag and minor cosmetic faults are acceptable.
Seeds taken from system state, such as power-on memory and the clock,
are by standard practice zeroed "by default or as an option", and old releases should stay downloadable.

So the site's bar is determinism and plausible authenticity, which is lower than cycle accuracy,
and the two halves of the bold mark are different standards (inference).
The judge is not fully independent either: the hub page was last edited by the repository's most active contributor
(observed), and the [site history][sitehist] says development was "led by TASVideos staff and administration".

**Where BizHawk stands.**
The hub calls it "the preferred emulator for submissions to TASVideos in most cases.
This is because accuracy has been valued over performance when choosing which cores to include".
In the preferred table of [Emulator Resources][emures], BizHawk is the emulator in 46 of 72 rows,
and a 47th names a tool run inside it; it is the only preferred one for 35 of 59 system labels, or 36 with
that row (counted).
Those include the N64, DS, PlayStation, Genesis, Master System, Saturn, and PC Engine.
[Platforms][plat] adds that another emulator is preferred for one N64 game.

### Tests and published results

**The project's own tests.**
"We have an automated test suite in the solution which runs in CI",
and the suites for regression-testing cores "are not included in the solution and need to be run manually"
([contributing guide][contrib], "EmuHawk").
Static analysers run by default.
What the suites hold, and whether CI runs any emulation, is not stated; the folder README that may say is blocked.
The frontend also tells the user whether a game is a known good dump, a known bad one, or unknown ([README][readme]);
the database was not opened.

**The accuracy tables are stale.**
TASVideos keeps three tables, each filled by hand.

| Table | Edited | Tests | BizHawk | Build tested | Others, as the page gives them |
|---|---|---|---|---|---|
| [NES][t-nes] | 2026-09-15 | 156 | 156 | 2.3, of 2018 | Mesen and Nestopia 156, puNES 153, FCEUX 75 to 84 |
| [Game Boy][t-gb] | 2023-07-11 | 47 | 42 | 1.1.0, of 2012 | Gambatte and BGB 42, Gearboy 38 |
| [SNES][t-snes] | 2014-10-27 | 59 | 55 | not given | lsnes and higan 59, Snes9x 53 |

The NES page says it "is not a definitive source of truth, and may contain out of date information",
and points to a newer shared spreadsheet, which was not opened.
Three real consoles with flash cartridges score 123 to 132 of 156 in the same table,
so it measures agreement with the tests' expectations, as the [NES and SNES survey][survey-nes] found.
None of the three tests a current build of any core, and the site has no table for the GBA, N64, DS, Genesis,
or PlayStation (inference from the pages).
Part of the SNES suite cannot be used by Rustalgia, as that survey records; only the scores are cited.

The release notes gave a numeric score in 2012 alone, when the NES core passed 92 of 153 tests;
later claims are qualitative or tied to one game or one named test (searched both history pages).

**Console verification.**
A replay device feeds a movie's inputs through the controller port of a real console
([console verification][cv]; [guide][cvg]).
The site's lists of verified publications hold 684 entries: 434 for the NES and its disk system,
203 for the Game Boy family, 22 SNES, 11 Genesis and 32X, 10 N64, and 3 Atari 2600
(the totals that the lists linked from the [legacy page][cvm] show; the six sum to 683).
In the first 100 entries of the full list, BizHawk made 77 and a fork of it 12 (a sample; the order is not stated).

This is the strongest published evidence for the cores:
an input log made on the emulator drives real hardware to the same outcome,
so every timing the game's logic depends on matched (inference).
Its limits: one path through one game and no check of picture
or sound (inference), 93 % of entries in two families (calculated), no list for the PlayStation, Saturn, DS,
or PC Engine, and no record of which core made each movie.
A movie file holds one input value for each controller in each frame,
which the guide says is not how most systems handle input, so it is converted by a replay in the emulator first
(guide, "Input Preparation").
The guide lists dump scripts for six families and encourages the TASD dump format of 2025,
while its page on recording verification evidence holds only "TODO"
([R2-15](../../topics/techniques/R2-15-verifying-accuracy.md#input-replays-and-console-verification)).

The project used the verified set as a regression set at least once:
2.4.1 lists "Maintain sync for all existing GBP console verified TASes" for one Game Boy core ([older history][prev]).

### History, hosts, and maintenance

**Origin.**
BizHawk was announced on 2012-03-03 as "the first emulator built from scratch to support TAS features",
a move away from forking emulators so that tools could be built once for all systems ([site history][sitehist]).
Cores then arrived mostly as ports, and the project swapped cores when a better one appeared:
its first GBA core gave way to the present one, and its first Saturn core to a Mednafen port in 2.0.

**Releases.**
The [releases list][releases] holds 91 entries, and the full notes are on TASVideos.
Releases 2.7, 2.8, 2.9, 2.10, and 2.11 each added cores, and the gap between 2.9.1 and 2.10 was 20 months
(calculated from the dates).

**People.**
The default branch has 23,785 commits, 462 of them in the year to the day of reading ([commit list][commits]).
In the [contributors list][contributors], five accounts hold 77 % of the contributions of the first 100 (calculated).
Two people wrote 83 of the latest 100 commits (calculated), so the working team is small (inference).
The first 100 accounts cover 12,601 of the commits and show three for the founder; a second page was not read,
and the list is not the full history (inference).
The README says "many of our in-house cores are without a maintainer" and
that the project does not want cores added unasked.

**Hosts.** Windows on x86-64 is the main host.
Linux runs under Mono: "While the Linux port is about at parity, this remains a Windows-centric project",
and one N64 core is missing there (README, "Unix").
"EmuHawk depends on certain libraries for graphics, and these don't work on macOS"; macOS has only a legacy 1.x port,
Android and iOS have nothing, and AArch64 may run "with missing features".
The README states the limit to x86-64 and not its cause; the assembly shim
and the prebuilt native parts fit it (inference).

**Rules for contributors.**
A contributor declares that additions are their own, or were copied from a compatibly licensed source and attributed.
A policy on generative AI says: "Content created by generative AI, including large language models (LLMs),
should not be submitted to this repository", issues and pull requests included (contributing guide).

**A risk left in place.**
In-game saves stay in memory until flushed by hand, and the README warns:
"Automatic flushing is extremely unreliable and not being maintained."

### Licence and provenance

The surveys and the register record the tier.
This study adds what the [licence file][licence] itself says, which no survey quotes.

It lists five kinds of content: the team's own work, chiefly in C#, under MIT; submodules with a licence;
submodules from other authors without one; the team's changes to those;
and compiled binaries from other authors with neither licence nor origin shown (line 1, in the note's words).
Then: "its condition as-is should be considered an illegal combination of several incompatible GPL licenses" (line 3).
If many of the C and C++ cores were removed, it says, the rest would be "an almost pristine MIT-licensed work"
(line 5), and anyone interested in the licence of a part "should contact us or else assume it is a minefield" (line 7).

The [README][readme] draws a different line:
"anything outside /src isn't ours and we can't give you permission to share, use, or sell it",
and so not every file in a release is free to share ("License").
A list of bundled libraries and their licences is marked there as still to do (observed).

Three findings follow, each an inference from those statements.

- The project concedes that a release is not licence-clean.
  Anyone who redistributes a build or a fork carries that risk; it is a legal risk recorded as a finding.
- The two documents disagree on the sandbox host, which is the team's work in Rust and sits outside `/src`.
  The licence file would make it MIT; the README would not.
  The folder's own README may settle it, and the guard blocks that file.
- `/src` is not shown to be MIT throughout: the contribution rule admits attributed code from elsewhere,
  and no prose read says where the game and firmware databases sit.

The register's note, "repository mixes licences", understates this; the walled tier is right,
since the mix is one "the project has not resolved" ([ADR 0006][adr6], "Walled tier").

### Corrections to the surveys

- **Closed cores.**
  The [Sega survey][survey-sega] and a register comment name two cores as closed inside BizHawk.
  By the same rule the Snes9x core is a third, and Opera, which the [other-consoles survey][survey-other] names,
  a fourth.
  The README's table calls the 32X core PicoDrive, not "PicoDrive32x".
- **Game Gear and SG-1000.**
  The Sega survey takes from the 2.10 notes that the Genplus-gx core serves both.
  The README's table still lists the Game Gear under the bespoke core alone and has no SG-1000 row.
  The survey is not wrong; the table lags.
- **The second NES core.**
  The [NES and SNES survey][survey-nes] calls quickerNES BizHawk's fast core.
  The README only leaves it out of bold; "fast" is an inference.
- **Blocked metadata.**
  The Sega survey records that the guard blocked the releases, and the NES and SNES survey that it blocked the metadata.
  On 2026-12-01 the releases, commit, and contributors lists and the metadata all passed (research log).
- **The firmware page.**
  The Sega survey links `tasvideos.org/Bizhawk/Firmwares`, a list of file names and hashes.
  No register line closes it; this study did not open it, and flags it for the owner.
- **The reader session.**
  The NES and SNES survey [says][survey-nes-opt] that this study needs one.
  The answer here is that it does not, for the reasons under "Implications for Rustalgia".

The other family surveys' passages on BizHawk were compared with the evidence and stand: the [Game Boy][survey-gb],
[GBA][survey-gba], [DS][survey-ds], [3DS][survey-3ds], [N64][survey-n64], [Saturn][survey-saturn],
and [home computer][survey-computers] surveys.

### Not learnable from prose

A reading of the code would be needed for each of these.

- **The core contract.**
  Its services, which are required, how a core declares what it supports,
  and how the managed and native sides stay in step.
- **The sandbox.**
  Its purpose as the project states it, the memory layout, how state is captured and restored,
  what the custom C library allows, how files and time are presented, and which cores use it.
- **Stepping and threads.**
  How the host defines a lag frame, how sub-frame input is represented, and where the emulation loop, the interface,
  sound, and scripts run.
- **State and movies.**
  Whether a core writes a stream or a memory image, the present entries of the three archive files,
  whether the three load-time checks of 2012 still exist, and what the deterministic mode changes in each core.
- **Rewind and the state history.**
  The buffer's layout, the delta method, how spacing follows state size, and the decay rule.
- **Tests.**
  The contents of the automated suite and of the hand-run core suites, what CI runs, any pass count after 2018,
  and who grants the bold mark.
- **Licence and people.**
  The licence of each file outside `/src`, which binaries lack a stated origin,
  and who maintains the sandbox host and each bespoke core.

## What works well

- **One contract gives every core the same tools.**
  Save states, rewind, recording, memory tools, and scripting are claimed for all cores,
  and TASVideos prefers BizHawk in 46 of 72 rows, with a 47th for a tool that runs inside it
  ([README][readme]; [Emulator Resources][emures]; counted).
  The mechanism is one host contract that each core adapts to (inference).
- **The host enforces determinism.**
  Ported cores are forced onto one thread, deterministic mode is forced while a movie is recorded or queued,
  one core's clock was made deterministic when recording,
  and the sync settings travel inside the movie and are applied on load
  ([FAQ][faq]; [older history][prev]; [movie format page][bk2]).
- **Files are archives of named text and binary entries.**
  A project is a movie with extras, a corrupted one is repaired with an archive tool,
  and export and import through the plain movie format is the route across a breaking change (FAQ; older history).
- **A state knows its movie.**
  By the [rerecording page][rr] of 2012, a state carries the movie's input and identifier,
  which makes cheap checks against a wrong timeline possible.
- **One state primitive serves many features.**
  Slots, rewind, the editor's history, branches, the bot, and the future-frame view all rest on core states
  ([hub page][hub]; [scripting reference][lua]; [Basic Bot][bot]; inference for the last).
- **The acceptance test is run by others, on real consoles too.**
  A movie has to replay on a judge's machine from power-on, or from a save that a power-on verification movie creates,
  and 684 publications have been replayed on hardware ([Movie Rules][rules]; [legacy page][cvm]).
  Nondeterminism is found by use, without a test that someone has to write (inference).
- **Cores are labelled, and replaced when a better one exists.**
  The table marks which cores are fit for records, and the notes say which of two cores will sync (older history, 2.8).

## What works poorly

- **Save states carry no promise.**
  Earlier states stopped loading in at least ten releases, eight times through a change to single cores,
  with no migration ([older history][prev]).
  The cause is that the core's part is opaque to the host and carries no documented version (inference).
- **The largest group of desyncs is incomplete or corrupted states.**
  The notes for 2.6.1 name an editor bug that corrupted save states as causing "desync issues on most cores",
  other lines name variables missing from a core's state (2.5.2), and rewind and the editor, which both load states,
  are where it shows (older history; [newer history][rel]).
  Many cores from many authors sit behind one host, and several have no maintainer ([README][readme]).
  The editor carried a sync fault in 2.3.3, and its state history one in 2.6 and in 2.11
  (both history pages), and rewind's options are documented on no page read ([speed page][spd]).
- **The contract is uneven and leaks.**
  Callbacks, register editing, tracing, and lag detection vary by core, callback timing is not normalised,
  and one core's bus view can change memory while paused
  ([FAQ][faq]; [scripting reference][lua]; [PSX page][psx]; [MAME page][mamep]).
- **Determinism costs speed.**
  Ported cores run slower than their originals because they are forced onto one thread (FAQ),
  and reads into sandboxed memory carry an overhead (older history, 2.9).
- **No current test results were found on the pages read.**
  The two tables that name a build tested 1.1.0 of 2012 and 2.3 of 2018, and the third, of 2014, names none;
  the NES page points to a newer shared spreadsheet that was not opened.
  The core regression suites are run by hand, and the bold mark has no stated criteria
  ([contributing guide][contrib]; the three tables).
  Console verification is concentrated in two families, so the mark for the PlayStation, Saturn, DS,
  and PC Engine cores rests on sync and plausibility (inference).
- **The licence position is unresolved by the project's own account.**
  The [licence file][licence] calls the repository an illegal combination,
  four bundled cores come from projects that the register holds closed,
  and the README marks its list of bundled libraries and licences as still to do (observed).
  The cause is bundling cores of mixed licences in one distribution (inference).
- **The host is tied to one desktop.**
  Linux runs under Mono, macOS fails on graphics libraries, and Android and iOS have nothing (README).
  The cause is the legacy .NET targets that the contributing guide names, with those libraries (inference).

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Write the core contract down before the second core.**
  Recommended for [R2-10][roadmap]: state capture, memory domains, input-poll reporting, video, audio,
  and settings as required services, with one table, kept with the code, of which core supplies each optional one.
  BizHawk's prose shows the cost of an unwritten contract: tools that work "with few exceptions" nobody lists.
- **Split settings by type into those that affect emulation and those that do not.**
  Recommended for [R2-08][roadmap]: a recording carries the first kind, the core's identity and version,
  the game's hash, and the identity of any firmware used.
  BizHawk decided the split core by core, and a wrongly classed setting is one of its named causes of desync.
- **Let the host enforce determinism, and make input polling visible to it.**
  Fixed start-up state and an emulated clock by default,
  which the [requirements page][req] calls standard practice "by default or as an option",
  and lag frames as a host feature derived from the poll.
  Whether a recording can hold input finer than a frame is recommended as a decision for the first format,
  in [R2-13][roadmap]: BizHawk added it later as variants of single cores.
- **Treat state completeness as the determinism test.**
  Recommended for [R2-08][roadmap] and [R2-15][roadmap]: for every core, in CI, save, load,
  and compare against an uninterrupted run.
  Version both the container and the core's payload, and state a compatibility policy.
  One state path for slots, rewind, editing history, and run-ahead, sized in bytes and tested on the largest state.
  The open studies of [mGBA][mgba] and [bsnes][bsnes] describe the mechanisms that BizHawk's prose leaves out.
- **Make replay from power-on a merge gate, and publish results by machine.**
  Recommended for [R2-15][roadmap] and [R5-05][roadmap]: input logs replayed in CI,
  test-program results generated for each release, and an accuracy claim stated as a named test or behaviour.
  Console-verified logs are a second oracle, as the [Gambatte study][gambatte] recommends;
  a frame-based log has to be converted to what the hardware polls, and such a test runs only on a user's own dump,
  since Rustalgia stores no games.
- **Write Rustalgia's own cores under one licence, and do not bundle foreign ones.**
  The choice is between own cores behind one contract and a host for other projects' cores.
  The first is recommended: it makes state capture and determinism properties of every core by construction,
  so no sandbox is needed (inference; no page read states the sandbox's purpose),
  and it keeps [ADR 0002][adr2]'s single licence.
  The second buys breadth and costs licence cleanliness, upstream tracking, and orphaned code.
  If an outside core is ever hosted, a licence inventory shipped with each build is the control that the README shows
  as not yet done; [R1-63][r1-63] studies an open hosting contract.
- **Three smaller points.**
  Memory views free of side effects are recommended for [R2-14][roadmap];
  the [MAME study][mame] reaches the same point from MAME's debugger.
  A host toolkit should reach every target before tools are built on it,
  and battery saves should reach disk without an act by the user.
  Nothing is sent to BizHawk by a session: its policy forbids generated text in issues and pull requests,
  so any report to the project is written by the owner.
- **No reader session is recommended now.**
  The gatherers named three things only code would show: the core contract, the sandbox,
  and the rewind buffer with the editor's state history.
  Against a session: the open studies named above cover state capture, rewind, and replay,
  and R1-63 covers a hosting contract; the sandbox serves a model this note advises against; the lawful scope is narrow,
  since the two documents disagree on what is MIT, and no prose says where the databases sit;
  a C# host carries weakly to Rust (inference); and reading cannot be undone.
  It is worth revisiting only if R1-63, R2-08, and R2-10 leave a named question.
  The session would then be asked how the host captures a native core's whole memory, what the contract requires,
  and how the state history is thinned.
  Its brief would name the host-contract and movie files under `/src`,
  and the sandbox host's folder only after its licence statement has been evaluated, with path closures added first.
  Closed inside it would stay the four closed cores and their wrappers, the 3DO core among them,
  every replacement firmware in a bundled core, the game and firmware databases, cheat data,
  and binaries of unstated origin.

## Open questions

- What does the core contract require, how does the sandbox capture a core's state,
  and what is the decay rule of the state history?
  Only a reading of the code would answer; [R1-63][r1-63], R2-08,
  and R2-10 on the [roadmap][roadmap] show whether Rustalgia needs the answers.
- What licence does the sandbox host carry?
  Its folder's README may say; the guard blocks it until the owner allows an evaluation.
- What does forced single threading cost in speed, and how many verified movies still sync on the current release?
  Only a run can answer; nothing is run before phase 5, and [R5-06][roadmap] is the nearest item.

## Sources

Every source below was read on 2026-12-01 by the evidence gatherers.
The writer fetched no source and worked from their reports alone;
the fix pass fetched the disputed pages again the same day (research log).

Repository notes and files:

- Family surveys: [R1-15][survey-nes], [R1-22][survey-sega], [R1-26][survey-other], [R1-10][survey-gb],
  [R1-11][survey-gba], [R1-12][survey-ds], [R1-13][survey-3ds], [R1-16][survey-n64], [R1-23][survey-saturn],
  and [R1-27][survey-computers].
- Studies: [R1-31, Gambatte][gambatte]; [R1-32, mGBA][mgba]; [R1-50, bsnes][bsnes]; [R1-54, MAME][mame].
- [Research guide][guide]; [research roadmap][roadmap]; [ADR 0006][adr6]; [ADR 0002][adr2]; [source register][register].
- Cited by later corrections: [R2-08](../../topics/techniques/R2-08-save-states.md)
  and [R2-15](../../topics/techniques/R2-15-verifying-accuracy.md).

BizHawk's repository, at commit `9add62f7793cc15cc1c45595445d15da09d5e23e`:

- [README][readme]; [LICENSE][licence]; [contributing.md][contrib].
- [Repository][repo] metadata; the [releases list][releases] (91 entries, bodies); the [commit list][commits]
  (counts, and the titles, authors, and dates of the latest 100);
  the [contributors list][contributors] (first 100 accounts).

TASVideos, BizHawk pages, each fixed by its last edit:

- ["Bizhawk"][hub], 2026-05-03; ["FAQ"][faq], 2025-08-27; ["ReleaseHistory"][rel], 2026-05-31;
  ["PreviousReleaseHistory"][prev], 2026-05-26, read again on 2026-12-04 for the lag and sub-frame entries.
- ["Rerecording"][rr], 2012-08-13; ["BK2Format"][bk2], 2023-10-19; ["BKMFormat"][bkm], 2025-02-18;
  ["SavestateFormat"][ssf], 2024-03-18.
- ["SpeedConfig"][spd], ["DisplayConfig"][dsp], ["SoundConfig"][snd], and ["CommandLine"][cmd], all 2026-04-05.
- ["LuaFunctions"][lua], generated, 2026-12-01, descriptions only; ["Libretro"][lr], 2026-06-06; ["BasicBot"][bot],
  2026-05-16.
- Core pages: ["N64"][n64], 2023-09-22; ["PSX"][psx], 2026-07-19; ["MAME"][mamep], 2026-05-12; ["DOSBox"][dos],
  2026-10-08.
- Not linked: `tasvideos.org/Bizhawk/CodeDataLogger`, 2020-12-04, prose facts only, because it embeds tables as code;
  `tasvideos.org/Bizhawk/3DS`, 2025-03-03, first sentence only, because it names key files.

TASVideos, site pages, each fixed by its last edit:

- ["Movie Rules"][rules], 2026-10-23; ["Emulator Resources"][emures], 2026-11-13;
  ["Emulator Resources / Requirements"][req], 2026-07-15; ["Platforms"][plat], 2026-10-23.
- Accuracy tables: [NES][t-nes], 2026-09-15; [Game Boy][t-gb], 2023-07-11; [SNES][t-snes], 2014-10-27.
- ["Console Verification"][cv], its ["Guide"][cvg], and its ["Legacy / Movies"][cvm] page, all 2026-06-27,
  with the six lists of verified publications that the last links, as counts only.
- ["Site History"][sitehist], 2026-06-22; ["Glossary"][gloss], 2026-08-23.

Other sources:

- [Mednafen General Documentation][mednafen], valid as of 1.32.1, updated 2024-03-19.

[survey-nes]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md
[survey-nes-opt]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#emulator-studies-as-the-roadmap-lists-them
[survey-sega]: ../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md
[survey-other]: ../../topics/systems/other/R1-26-other-consoles-family.md
[survey-gb]: ../../topics/systems/nintendo/R1-10-game-boy-family.md
[survey-gba]: ../../topics/systems/nintendo/R1-11-game-boy-advance-family.md
[survey-ds]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md
[survey-3ds]: ../../topics/systems/nintendo/R1-13-nintendo-3ds-family.md
[survey-n64]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md
[survey-saturn]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md
[survey-computers]: ../../topics/systems/other/R1-27-home-computers-family.md
[gambatte]: ../nintendo/R1-31-gambatte.md
[mgba]: ../nintendo/R1-32-mgba.md
[bsnes]: ../nintendo/R1-50-bsnes.md#save-states-rewind-run-ahead-and-movies
[mame]: R1-54-mame.md
[r1-63]: R1-63-retroarch-and-libretro.md
[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[register]: ../../../../.claude/hooks/source-register.txt
[repo]: https://github.com/TASEmulators/BizHawk
[releases]: https://github.com/TASEmulators/BizHawk/releases
[commits]: https://github.com/TASEmulators/BizHawk/commits/master
[contributors]: https://github.com/TASEmulators/BizHawk/graphs/contributors
[readme]: https://github.com/TASEmulators/BizHawk/blob/9add62f7793cc15cc1c45595445d15da09d5e23e/README.md
[licence]: https://github.com/TASEmulators/BizHawk/blob/9add62f7793cc15cc1c45595445d15da09d5e23e/LICENSE
[contrib]: https://github.com/TASEmulators/BizHawk/blob/9add62f7793cc15cc1c45595445d15da09d5e23e/contributing.md
[hub]: https://tasvideos.org/Bizhawk
[faq]: https://tasvideos.org/Bizhawk/FAQ
[rel]: https://tasvideos.org/Bizhawk/ReleaseHistory
[prev]: https://tasvideos.org/Bizhawk/PreviousReleaseHistory
[rr]: https://tasvideos.org/Bizhawk/Rerecording
[bk2]: https://tasvideos.org/Bizhawk/BK2Format
[bkm]: https://tasvideos.org/Bizhawk/BKMFormat
[ssf]: https://tasvideos.org/Bizhawk/SavestateFormat
[spd]: https://tasvideos.org/Bizhawk/SpeedConfig
[dsp]: https://tasvideos.org/Bizhawk/DisplayConfig
[snd]: https://tasvideos.org/Bizhawk/SoundConfig
[cmd]: https://tasvideos.org/Bizhawk/CommandLine
[lua]: https://tasvideos.org/Bizhawk/LuaFunctions
[lr]: https://tasvideos.org/Bizhawk/Libretro
[bot]: https://tasvideos.org/Bizhawk/BasicBot
[n64]: https://tasvideos.org/Bizhawk/N64
[psx]: https://tasvideos.org/Bizhawk/PSX
[mamep]: https://tasvideos.org/Bizhawk/MAME
[dos]: https://tasvideos.org/Bizhawk/DOSBox
[rules]: https://tasvideos.org/MovieRules
[emures]: https://tasvideos.org/EmulatorResources
[req]: https://tasvideos.org/EmulatorResources/Requirements
[plat]: https://tasvideos.org/Platforms
[t-nes]: https://tasvideos.org/EmulatorResources/NESAccuracyTests
[t-gb]: https://tasvideos.org/EmulatorResources/GBAccuracyTests
[t-snes]: https://tasvideos.org/EmulatorResources/SNESAccuracyTests
[cv]: https://tasvideos.org/ConsoleVerification
[cvg]: https://tasvideos.org/ConsoleVerification/Guide
[cvm]: https://tasvideos.org/ConsoleVerification/Legacy/Movies
[sitehist]: https://tasvideos.org/SiteHistory
[gloss]: https://tasvideos.org/Glossary
[mednafen]: https://mednafen.github.io/documentation/mednafen.html
