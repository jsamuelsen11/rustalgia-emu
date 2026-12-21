---
title: MAME
subject: MAME
roadmap_item: R1-54
status: approved
date: 2026-11-30
---

# MAME

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts and the device model](#parts-and-the-device-model)
  - [How time advances](#how-time-advances)
  - [How processors are executed](#how-processors-are-executed)
  - [Memory](#memory)
  - [How video is produced](#how-video-is-produced)
  - [How audio is produced](#how-audio-is-produced)
  - [How state is saved, rewound, and replayed](#how-state-is-saved-rewound-and-replayed)
  - [Debugger, scripting, and tools](#debugger-scripting-and-tools)
  - [Stated policy on accuracy and preservation](#stated-policy-on-accuracy-and-preservation)
  - [Status, review, and releases](#status-review-and-releases)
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

MAME is a framework that emulates arcade boards, consoles, computers,
and other machines from one tree of reusable devices, first released in February 1997.
It is known for breadth, for putting accuracy before speed, and for treating its source as documentation of hardware.
This note asks what its core framework and its published policies teach Rustalgia.
It studies them from prose alone: no code of MAME was read, and its drivers are not surveyed.

The current documentation is deep on the memory system, on wiring between devices, on sound streams,
on the recompiler's intermediate language, and on the debugger.
It has no page on the scheduler, on save states, on the life of a device, or on what its validation run checks.
The only prose that describes the scheduler and state registration as a whole is two wiki articles of 2008,
so whether they describe today's framework is not known.

Four lessons matter most to Rustalgia.
A machine is described as data, a tree of devices with checked connections and declarative bus maps, and,
by the wiki of 2012, that description is built and checked without creating a running machine.
Time is kept in one fine unit but, by a wiki article of 2008, processors run in slices in a fixed order;
exact bus timing exists for three processor families,
and the documentation says it cannot be combined with recompilation.
Save states are opt-in for each system and, in the documentation's words, unsupported for "a large number of drivers";
input replay "does not work reliably for all systems".
No results of an automated regression test of emulation were found published: volunteers check tagged releases,
under written rules on evidence.

The licence texts disagree on "or later" in twelve passages of eight documents, which keeps MAME walled.
The note recommends a narrow reader session for the scheduler, state saving, and the device lifecycle,
opened by a census of the licence headers in the two core directories; the owner decides both.
The owner chose the census alone, held on 2026-12-12: no core file says GPL-2.0 only,
`src/emu` states BSD-3-Clause or CC0 in every file but one, and three folders are now open
(["Licence and provenance"](#licence-and-provenance)).

## Scope

- **Version and date.**
  The documentation read is that of release 0.289:
  every page of [docs.mamedev.org][d-index] carries that version in its title (observed).
  Release 0.289 is dated 30 July 2026 in the repository's [releases list][releases]
  and 31 July on the [home page][s-home], and no later release or tag existed on the day of reading.
  Repository files are pinned to commit `ef242a948d949ffd3c762f13b6b58471f544f15a` of 2026-11-27,
  the head of the default branch when the gatherers read it (research log).
  The sources were read on 2026-11-28, and the passages the verifiers disputed were read again on 2026-11-30.
- **Kinds of source.**
  The documentation site, the project's web site and news posts, the developer wiki,
  the FAQ and rules of the MAME Testers tracker, the repository's [README][readme], [COPYING][copying],
  and [CONTRIBUTING][contributing], repository metadata, and the lists of commits, tags, releases, and contributors,
  of which only titles, dates, and counts were read.
  Four release texts were searched by keyword for core entries.
  One static-analysis summary and the GNU licence list were read.
  No issue, pull request, discussion, single commit, comparison, or download was opened.
- **Licence, tier, and code.**
  The [family survey][survey-mame] records MAME's licence, tier, closed parts, and hazards,
  and the [register][register] holds it as walled; this note builds on both and does not repeat them.
  A walled emulator is read as prose only unless the owner starts a reader session ([ADR 0006][adr6]).
  None was started, so no source, build, script, layout, plugin, or data file of MAME was read.
  The survey [recommended][survey-rec] a reader session for this study; this batch does not hold one.
  A later reader session, on 2026-12-12, read only the leading licence comments in `src/emu` and `src/lib`
  (["Licence and provenance"](#licence-and-provenance)).
  Every page was fetched through a filter that drops code blocks, and nothing is taken from a code example.
- **Limited to the core framework and published policies.**
  Drivers, systems, and supported machines are not surveyed, and nothing about sets, keys, or protection is recorded.
  Nothing was built or run; every result here is a published one.
- **Deliberately not examined.**
  Every non-prose path of `mamedev/mame`, among them the `hash` directory of software lists,
  which is banned here whatever its licence, and `docs/legal`.
  `mamedev.org/rom` and `www.mamedev.org/rom`, which the register closes as download pages.
  `git.redump.net/mame/tree/`, a second copy of the walled code that the home page links, so it is not a link here.
  `firewave/mame_regtest`, a closed mass-test tool that the survey names.
  On `mametesters.org`, everything but the FAQ and rules, which are all that the register's evidence covers.
  The wiki pages `FAQ:ROMs`, `FAQ:Games`, `FAQ:General_Games`, "Dumping roms", "Non-Working Drivers",
  "Previous MAME Versions", and every driver or game page.
  The README's status badge images: the source guard blocked the address (research log).
- **Sections skipped under the hazard rule.**
  No section that reimplements system software and no key data was met in any page read.
  The skips below kept machine lists, set material, and code out of the evidence.
  - `docs.mamedev.org/techspecs/m6502.html`: everything after the introduction.
    It prints repository code outside code-block markup, so the filter did not drop it;
    the gatherer stopped and deleted its copy (research log), and the page is not a link for that reason.
    The fix pass printed lines of the introduction only and kept no copy.
  - The wiki's [recompiler guide][w-drc]: the walk through one recompiler's set-up; only three facts are used.
  - Release texts [0.274][wn-274], [0.278][wn-278], [0.279][wn-279], and [0.289][wn-289]: never read as pages.
    Lines matching core terms were printed; every machine, clone, and software-list section was skipped.
    In 0.289 those are lines 31 to 443 and the lists inside lines 708 to 4601;
    lines 5 to 30 and 444 to 707 were counted and not read.
  - The [0.278 announcement][p-278]: only lines 55 to 78 of the filtered text;
    the pull-request titles below were skipped, as were the paragraphs on single machines in the news pages.
  - The [disassembly interface page][d-dasm], sections 2.4 and 2.8, on transformed program bytes: nothing recorded.
  - Four media-tool pages of the documentation, on [chdman][t-chd], [Imgtool][t-img], [Castool][t-cas],
    and [Floptool][t-flop]: openings only; their format lists were not read.
  - The [FAQ][d-faq], filtered lines 105 to 216: the entries on acquiring ROMs.
    The [command-line reference][d-cli]: the ROM-verification entries.
  - The [history page][s-hist]: rows on decryption, protection, set counts, and single machines;
    its larger table and charts were not opened.
  - The [tracker rules][mt-rules] and the commit titles name some games in examples; none is recorded.
  - The [legal page][s-legal]'s "License" section is a preformatted block that the filter dropped, so it is unread.
- **How the claims were checked.**
  The process is reported by those who ran it and no source shows it (research log).
  Four evidence gatherers fetched the pages one at a time and confirmed every quotation against the filtered text.
  This note was written from their reports alone, by a writer who fetched no source.
  Four independent verifiers who saw only the note then re-checked it,
  and a fix pass read each disputed passage again and applied their findings: three passes in all.
  A claim with no marker rests on the original text; markers follow the [research guide][guide].
  A title in a list says what a change was called, not what it does, so such claims are marked observed.

## Architecture

### What the prose can and cannot show

The [documentation site][d-index] is current, and its technical section has 20 pages ([index][d-ts]).
It has no page on the scheduler or timers, on save states, on the device base and its lifecycle,
on machine configuration, on validation, or on the core render path (searched: the index's 20 titles).
The [processor page][d-cpu] says to consult the interface documents "when they exist",
and its section on recompilers is the single word "TODO" (sections 1 and 2).

The [developer wiki][w-how] fills some of those gaps with articles last edited between 2008 and 2012;
the other wiki pages cited are newer.
Its contents page, edited 2026-11-11, labels one device article "(out of date)".
A wiki claim is therefore given below as what the wiki stated in a named year, never as present behaviour.

What only the code could show is gathered under ["Not learnable from prose"](#not-learnable-from-prose).

### Parts and the device model

Everything in an emulated machine is a device.
The wiki of 2012 defines a device as a unit of behaviour that need not match one chip,
holds its own configuration and state, can exist many times in one machine, and is found by a string tag
([Device Basics][w-devbasics]).
A device gains abilities by mixing in interfaces:
"Each interface is a sort of contract between the device that inherits from it and related other parts of the system"
([Device Interfaces][w-devif], 2010).
The current [processor page][d-cpu] calls a processor a combination of four: execution, memory,
state shown to the debugger, and disassembly (section 1).

Devices form a tree, and the [Lua device reference][l-dev] exposes each device's tag and its owner.

```mermaid
flowchart TB
    desc["Machine description: a tree of devices, validated before a run"]
    subgraph core["Core framework"]
        sched["Scheduler and timers"]
        exec["Executing devices: interpreters and recompilers"]
        mem["Memory: address spaces and maps"]
        snd["Sound streams"]
        vid["Screens and layouts"]
        st["State: save, load, rewind"]
        dbg["Debugger"]
        lua["Lua scripts and plugins"]
    end
    host["Host layer: video back ends, sound modules, debugger front ends"]
    desc --> core
    sched --> exec
    exec --> mem
    exec --> snd
    exec --> vid
    dbg --> exec
    dbg --> mem
    lua --> dbg
    lua --> mem
    lua --> st
    vid --> host
    snd --> host
```

The diagram is drawn from the documentation and is not a map of the code.

**Wiring is declared and checked.**
Connections between devices are declared through finders, which look a target up by tag relative to a base device,
give fast access afterwards, and let validation confirm that the target exists ([Object Finders][d-of], "Introduction").
A required finder that fails stops the device from starting or fails validation; an optional one only logs a message.
A typed finder whose width does not match its target counts as not found ("Address space finders").
A reusable device declares its finders with a tag that can never resolve, and its owner sets the real target,
so a forgotten connection is an error ("Connections between devices").
With the optional form, a missing part and a mistyped tag cannot be told apart ("Optional system components").

**Lifecycle, as the wiki of 2012 states it.**
A machine configuration is built first, with no running machine: for validity checks, for listings, and before a run.
At run time every device is allocated, then every one is started, then every one is reset;
"An important thing to note is the explicit separation between allocation and startup."
A device whose dependency has not started yet says so and goes to the back of the start order
([Device Basics][w-devbasics], "Configuration" and "Runtime").

**Drivers.**
A system driver is a small record that names, among other things, the function that builds the machine,
the input definitions, the state class, and status flags ([Game Drivers][w-drivers]).
That function "creates the devices in the system and makes connections between them",
and the state class holds address maps, glue logic, and whatever no reusable device provides.

### How time advances

**The time unit.**
Time is a count of whole seconds with a fraction in attoseconds ([Lua core reference][l-core], "Attotime").
Timers call back after an exact span of emulated time, once or periodically
([Timers and timing][w-timers], edited 2025).

**Slices in a fixed order, as the wiki of 2008 states it.**
"Multi-CPU games in MAME are scheduled in a round-robin fashion.
The order of the round robin execution is strictly defined by the order of the CPUs in the machine driver"
([CPU Scheduling][w-sched], revision 1824).
The scheduler asks when the next timer fires, runs each processor in turn for the cycles needed to reach that time,
and then lets the timers run: "timers are never fired while a CPU is executing".
A core reports the cycles it ran, and overshoot is folded into a local time for that processor.
Global time is in general the minimum of the local times, and no processor is guaranteed to be ahead of another.
Any device that mixes in the execution interface is scheduled this way ([Device Interfaces][w-devif], 2010).

**What current pages confirm.**
The slice still exists: a processor that has to wait for an outside event marks its access to be redone
and "eats all the remaining cycles of the timeslice" ([processor page][d-cpu], section 3.4).
The [memory page][d-mem] names a scheduling "quantum" (section 3.5).
Release texts carry entries that set, reduce, or remove a quantum for single systems
([0.274][wn-274]; [0.289][wn-289]; observed, matched lines only),
so the slice length is tuned by hand for each system (inference).
A temporary finer interleave on request is not confirmed by any page read
(from memory), and no current page says whether the order is still the declared one.

**Suspending inside an instruction.**
Some processor cores are "interruptible": an instruction can be suspended at any point, including before a bus access,
and resumed later with the same access reissued (processor page, 3.1; memory page, 3.5).
A bus map can then attach a wait or contention to an address range: a delay before or after the access,
given by a callback, or a callback that receives the processor's cycle count and returns the earliest cycle at
which the access may happen (memory page, 3.5 and 4.5).
If the slice cannot reach that time, the cycles are consumed, the access is abandoned, other devices run,
and the callback is asked again.

The documentation names three processor families built this way (processor page, 3.3).
To keep speed, their cores come from a generator that emits each instruction twice,
once for a normal start and once for a resume;
the page says a different method without an unacceptable cost in speed "has not yet been found".
The page on the newer 6502 family gives its aim as accuracy below the instruction, every bus cycle at the right time,
checked against a gate-level simulation
(`docs.mamedev.org/techspecs/m6502.html`, introduction only; not a link, as Scope explains).
That introduction still calls suspension from inside a memory handler "not done yet",
so the two current pages disagree on whether contention works for all three.

**The cost, as the project states it.**
Where several processors share memory, each runs nearly one instruction at a time to stay in step,
and the framework is tuned for boards of the late 1980s with two or more processors,
"at the expense of simpler hardware" ([wiki FAQ on performance][w-perf], 2017).
No page read gives a measured figure (searched: the pages under Sources).

### How processors are executed

**Interpreters and recompilers.**
One option turns recompiling cores on or off; they are on by default,
and the option "does not affect CPUs that only support one core type" ([command-line reference][d-cli]).
The wiki of 2008 gives the rule of thumb: interpreters for classic processors of roughly 1 to 20 MHz,
recompilers for fast RISC processors and DSPs where decoding dominates ([Core Concepts][w-core]).

**One intermediate language.**
A recompiler has a front end that analyses the emulated instructions,
a recompiler proper that emits an intermediate language, and a back end that makes that language executable;
"the back-end is independent of the emulated device but may be specific to the host system"
([UML Architecture][d-uml], "Introduction").
The wiki of 2008 gives the reason: one recompiler for each emulated processor and one back end for each host,
in place of one for every pair, and a "canonical" back end in a high-level language to compare the others against,
so that switching back ends assigns a fault to the recompiler or to the back end ([Core Concepts][w-core]).

**The code cache.**
Generated code lives in one cache of fixed size, with a small area for hot data, currently 128 KiB,
an area for code that never changes, and an area for translated code that is flushed whole
(UML Architecture, "The recompiler cache").
When it fills during translation the recompiler typically clears that area and builds the block again ("Code blocks").
Generated code returns for one of three reasons: cycles used up, no translation,
or a change that invalidates every translation ([recompiler guide][w-drc], 2008).

**Back ends.**
Release 0.274 added a 64-bit ARM back end beside the x86, x86-64, and portable ones
([0.274 text][wn-274]; observed),
and the project announced on 7 April 2026 that the 32-bit x86 back end is being removed ([requirements post][p-req]).

**The conflict.**
"At this point, interruptibility and DRC are entirely incompatible" (processor page, 3.5).
So a recompiled processor cannot be interruptible, and the reverse (inference).

### Memory

**Address spaces and maps.**
An address space is one bus: a data width of 8 to 64 bits, an address width of up to 32 bits, an endianness,
and a shift for buses whose smallest unit is not a byte ([memory page][d-mem], section 2.1).
Any device with a bus can own one, not only a processor ([memory interface page][d-dmi], section 1).
An address map is "a static description of the decode expected when using a bus",
set up by the machine configuration and installed, usually at startup (memory page, 1 and 2.2).
Overlap is settled by order: "The map follows a 'last one wins' principle,
where the handler specified last is selected when multiple handlers match a given address" (4.1).

**What a range can be.**
A function of any device, plain RAM or ROM, a bank, an input port, a range ignored silently, a range ignored and logged,
or a sub-map supplied by a sub-device (4.2 and 4.3).
Qualifiers express partial decoding as data: a mirror, a mask, a select that passes the mirrored bits to the handler,
the data lanes a narrow device sits on, and the width at which chip select triggers (4.4).

**Named memory.**
A share is allocated memory that can appear in several places and is "automatically saved in save states";
a bank is an indirection switched among preset targets; a region is read-only data and is not saved
(2.3 and 3.1 to 3.3).
A view multiplexes several sub-maps over one range "with fast switching", can be disabled to expose what lay beneath,
and nests (2.4, 3.4, 4.6).

**Remapping at run time is allowed, with three stated costs.**
The page lists them: "changing the mappings repeatedly can be slow";
"the address space state is not saved in the saved states, so it has to be rebuilt after state load";
and such calls can hide anywhere in the code (5.1).

### How video is produced

**Layouts and views.**
What is shown is decided by layout files: emulated screens, images, text, and shapes arranged in views,
with items bound to emulated outputs and inputs ([Layout Files][d-layout], "Introduction" and "Interactivity").

**Back ends.**
One option chooses among a BGFX renderer, OpenGL, Direct3D 9, SDL acceleration, a software renderer, and none,
which "displays no windows and does no drawing" and is meant for benchmarks ([command-line reference][d-cli]).
Three shader systems are documented side by side, for Direct3D, OpenGL, and BGFX
(the [BGFX][d-bgfx], [HLSL][d-hlsl], and [GLSL][d-glsl] pages); no page says which are still maintained.

**Three-dimensional hardware is drawn in software.**
The [3D page][d-poly] sets the choice between host 3D hardware and drawing in software,
which can match the original's behaviour at a cost in speed, and says MAME has for now taken the second.
"In MAME, since all emulation happens on one thread, this is particularly painful" ("Background").
A helper splits each primitive into scanline spans and hands them to worker threads.
The caller has to wait for the workers before display, before the emulated machine reads the frame buffer back,
and before changing state such as texture memory ("Synchronization").
The [wiki FAQ on performance][w-perf] also lists helper threads for analogue circuits
and output beside the one emulation thread ([R2-03][r203-det]).

### How audio is produced

**Streams.**
"The sound system is built on the concept of streams which connect devices together with resampling
and mixing applied transparently as needed" ([sound interface page][d-snd], section 1).
A device creates its streams at start with channel counts and a sample rate,
routes between devices are fixed when the machine is configured,
and speakers and microphones are devices on the same interface (1, 2.1, 2.5).
Samples are floating point, nominally between -1 and 1, and devices are told not to clamp unless the hardware does
(3.1, 3.3).

**Time.**
Each stream numbers its samples from power-on and converts a sample number to emulated time,
and a device can force a stream and those it depends on to be brought up to the present (3.4, 3.6).
The page does not say when the core itself asks for updates.

**Host side.**
An effects chain runs off the main thread, between the speakers and the host; the chain is fixed,
and the page says it was not designed for extension ([Audio effects][d-fx]).
Host devices can change at any time: the host module raises a generation number,
the core checks that number about once a frame and re-reads the whole state only when it has changed,
and every call has to tolerate a stale identifier.
The page admits "There is an inherent race condition with this system" ([OSD audio][d-osd]).

**A recent replacement.**
Release 0.278 of June 2025 brought "the new sound system",
and the announcement said "it's going to be rough around the edges in some ways" ([0.278 announcement][p-278]).
The May 2025 release was skipped to finish it ([post of 15 May 2025][p-delay]).

### How state is saved, rewound, and replayed

**No current page describes save states.**
The documentation's index, its technical section, and its user pages were searched for "save state" in both spellings,
"rewind", and "autosave"; only option text, key text, and scattered remarks were found (research log).

**Support is declared system by system.**
Of the option that saves on exit: "This only works for systems
that have explicitly enabled save state support in their driver" ([command-line reference][d-cli]).
The [key reference][d-keys] warns that "the save state feature is not supported for a large number of drivers".
No statement on versions or on portability between releases was found (searched: the same pages).

**The mechanism, as the wiki of 2008 states it.**
The system is "primarily passive": at initialisation each part tells it where each piece of data lives
and in what format, under a unique name, and registration is allowed only in that window.
The core saves RAM and timers itself, many processor and sound cores save their own state,
and memory banks and driver-specific devices are left to each driver's author
([Save State Fundamentals][w-save], revision 1831).

**Hints from current pages.**
The [coding guidelines][d-cxx] tell authors to avoid types without a defined size in anything registered for saving,
and a save or load asked for from a Lua script is scheduled, not immediate ([Lua core reference][l-core]).

**Rewind.**
Rewind keeps save states in memory: one for each frame advanced while paused, and in the debugger one before every step,
with a cap on total memory (command-line reference).

**Input recording.**
One option records a session's input and another replays it, and both entries warn:
"This feature does not work reliably for all systems" (command-line reference).
The stated cause of divergence is configuration, non-volatile memory,
and memory-card files that differ from the original run.

### Debugger, scripting, and tools

**Debugger.**
The debugger is "an interactive low-level debugger that targets the emulated system" ([debugger manual][d-dbg]).
Its front ends are host modules, among them one drawn inside the emulator's window and a GDB remote stub
([command-line reference][d-cli]).
It addresses devices by the same tag paths as the rest of MAME, and memory by address space, region, or share.

Reads can be made without side effects: "reading a mailbox with side effects disabled will not clear the pending flag,
and reading a FIFO with side effects disabled will not remove an item" (debugger manual, "Memory accesses").

There are four kinds of stop: at an address, on a memory access in a range,
on an expression evaluated each time a processor executes an instruction, and on a processor exception
(the manual's pages on [breakpoints][g-bp], [watchpoints][g-wp], [registerpoints][g-rp], and [exception points][g-ep]),
and traces go to a file for each processor ([execution commands][d-dbg-exec]).
Stepping over a call depends on each disassembler flagging calls and returns,
and the [disassembly interface page][d-dasm] complains that many do so wrongly (section 2.3).

**Lua.**
Lua arrived in release 0.148, and "The Lua API is not yet declared stable and may suddenly change without prior notice"
([Lua index][d-lua]).
Scripts enumerate the device tree, read and write memory and device state, and install memory taps
(Lua index, "Features"; [Lua memory reference][l-mem]).
Plugins are Lua scripts, and the page lists "automatically test emulation" among their uses ([Plugins][d-plugins]).

**Tools.**
The project ships media tools ([tools index][d-toolidx]),
a stand-alone disassembler that shares the processors' disassemblers
([disassembly interface page][d-dasm], section 1),
and an image comparer "used in regression testing to compare PNG screenshot results",
driven by a script that runs on Windows alone ([other tools][d-tools]).

### Stated policy on accuracy and preservation

**Documentation first.**
"The fact that the software is usable serves primarily to validate the accuracy of the documentation
(how else can you prove that you have recreated the hardware faithfully?)" ([What is MAME][d-what], opening).
Being able to use the software "is considered a nice side effect, and is not MAME's primary focus"
(same page, "I. Purpose").

**Accuracy before playability.**
"Emulation accuracy trumps playability concerns in MAME", and, under a question on slow games,
in some cases it may not be possible to reproduce the hardware accurately "on any system that exists today"
([wiki FAQ on performance][w-perf], revision 5558 of 2017).
On hacks the same page argues from upkeep:
"Hack-based emulators typically have a short life because it quickly becomes impossible to debug or extend them."

**No rule on low-level emulation was found.**
No page read says that low-level emulation is required or that a high-level stand-in needs a flag
(searched: What is MAME, the [FAQ][d-faq], the contributing guide, the coding guidelines, the About page,
and the wiki's FAQ pages on performance, [goals][w-goals], and [development][w-dev]).

### Status, review, and releases

**Status is declared and shown.**
Each system declares whether it works and whether it supports save states
([Game Drivers][w-drivers]; [Lua core reference][l-core], "System driver metadata").
The selection screen colours a system "green for working, amber for imperfectly emulated features or known issues,
or red for more serious issues" ([user interface page][d-ui]).
A warning screen at start lists a system's problems
([tracker rules][mt-rules], 2019; secondary for MAME's behaviour),
and release texts are organised by status ([0.289 text][wn-289]; headings observed).
The Game Drivers article lists system flags for single features such as sound, graphics, colours, controls, and timing,
and says further ones can be set on the state class.
No page read documents such flags for each device; that they exist there is unconfirmed (from memory).

**Contribution and review.**
Changes come as pull requests, and "team members" also commit directly
([contributing guide][d-contrib]);
of the 30 newest commit titles, 12 end with a number in the form used for a merged pull request,
one is a revert that quotes such a title, and 17 carry none ([commit list][commits]; observed).
The stated bar is a build and a manual check: "Test your changes.
Ensure that a full build of MAME completes, and that the code you changed works."
Who reviews, how many approvals are needed, and who may merge are not stated
(searched: the contributing guide, the coding guidelines, README, and CONTRIBUTING).
A policy new in 0.289 requires AI assistance to be declared, with "the model and version used"
(contributing guide, "Use of AI"; [0.289 text][wn-289], observed, matched line only).
Every source file begins with a licence identifier and a line of copyright holders ([coding guidelines][d-cxx]).

**Releases.**
The [releases list][releases] shows one release a month from 0.270 of September 2024 to 0.287 of March 2026,
with May 2025 skipped, then 0.288 in May and 0.289 in July 2026.
On 7 April 2026 the team wrote: "We'll also be reducing the frequency of releases a bit,
so there will no longer be a release nearly every month" ([requirements post][p-req]).
No release followed 0.289 in the 121 days to the day of reading
(calculated from the list), while the default branch had commits the day before; no page read explains the gap.

### Tests and published results

**The validation run.**
One command "Performs internal validation on one or more drivers and devices in the system", and contributors are told:
"Run this before submitting changes to ensure that you haven't violated any of the core system rules"
([command-line reference][d-cli], `-validate`).
What the rules are is stated nowhere read, and the [contributing guide][d-contrib] does not mention the run
(searched for "valid").
That it checks machine descriptions without executing emulated code is unconfirmed (from memory).

**Continuous integration.**
The [README][readme] shows status badges for builds on Linux, Windows, and macOS, for translations,
for the documentation, and for Coverity Scan.
The badge images were blocked (research log), so today's state is not recorded.
That CI is a build check is an inference from the names; no prose read says it runs the validation or any emulation.

**MAME Testers.**
The tracker was created in 1999 "as a means to assist the MAME team in keeping track of any broken drivers in each new
release" ([tracker FAQ][mt-faq], 2014).
Reports are taken only against tagged releases built from unmodified source ([tracker rules][mt-rules]).
A report has to say what is wrong and how it should appear, and start from fresh configuration and memory files;
where skill is needed the rules suggest attaching a save state or an input recording.
For sound balance, and for one family's minor graphics glitches, they require a reference from the original hardware;
the survey [quotes][survey-tests] the rule against comparing with console ports.
Behaviour that may be original is filed as "possible" and "needs a verification against the real PCB" (tracker FAQ).
The flags gate reports: none for a system marked not working, and none on sound or video marked imperfect,
"except heavy regression" (tracker rules).

**Published results.**
No regression-test results published by the project were found
(searched: README, the contributing guide, the documentation index, the home page, the three wiki FAQ pages,
and the tracker's FAQ and rules), and no unit-test suite or test-program policy appears in any prose read.
[Coverity Scan][coverity] publishes a static-analysis summary dated 6 May 2026: 8,878,037 lines analysed,
and 14,058 defects outstanding of 38,618 found since 2015 (observed); the details need an account and were not read.

### History and maintenance

MAME 0.1 was released on 5 February 1997 ([history page][s-hist]).
Its table, revised in 2016 and carried on to January 2018, dates the first recompiled processor core to 2003,
a reorganised memory system to 2004, sound built on streams to 2005,
the first generic device interface and the shared recompiler engine to 2008,
devices as classes with mix-in interfaces to 2010, the merger with MESS to May 2015,
and the first release under the new licence, 0.172, to March 2016.
With the sound system replaced again in 2025, the framework has replaced each of its main parts
while shipping (inference).

The default branch holds 102,204 commits, 5,641 of them in the year to 2026-11-28
(calculated from the [commit list][commits]'s pagination).
The contributors list links 318 accounts, and the top eight have between 3,236 and 9,072 commits each (observed),
so the work is concentrated in a small group (inference).
The history table names one coordinator at a time until April 2012 and no handover after;
who leads today and how a disputed change is decided is stated on no page read
(searched: the home, About, legal, and contact pages, the contributing guide, and README).

The project names its own debt.
A full build with debug symbols exceeds the largest executable Windows allows,
32-bit compilers run out of address space on the address-space classes and the Lua bindings,
and the documented escape is a build of a subset of systems ([build guide][d-build]).

### Licence and provenance

The survey and the register record the tier.
This study adds how far the texts disagree on the version of the GPL that covers the whole.

Six passages say "or later": the prose of the [README][readme]'s "License" section,
the prose and the notice of the [documentation's licence page][d-lic], [What is MAME][d-what]
("II. Cost"),
the [legal page][s-legal]'s "Disclaimer", which dates it from release 0.172,
and the [announcement of 4 March 2016][p-2016].
Six do not.
The opening of [COPYING][copying] names "the GNU General Public License" with no version.
COPYING's notice, and the notice printed under the README's prose, say "version 2, as provided in docs/legal/GPL-2.0".
The legal page's "Common Questions" says "GPL-2.0 license", the [home page][s-home] "GNU General Public License, 2
(GPL-2.0)", and the [About page][s-about] "version 2 (GPL-2.0)".

The README and the legal page each contradict themselves.
COPYING and the notice the README reprints both omit "or later".
It appears in the README's prose, in the documentation,
whose licence page prints a full "any later version" notice and
which the [contributing guide][d-contrib] says ships with releases as a PDF, and on the web site (observed).
COPYING is the licence file, and the research guide ranks a licence over a summary of it,
so the register's walled line stands (inference).

**Per file.**
The texts agree that a file's header sets its licence.
The README, the documentation's licence page, and the announcement add that most files are BSD-3-Clause:
"over 90% including core files" (announcement of 2016; licence page).
None gives a count, a list, or a date for the figure (searched: the twelve passages).
Contributors choose among "the BSD-3-Clause license, the LGPL-2.1, or the GPL-2.0" (README, "Coding standard").

**How the relicensing was done.**
"We have spent the last 10 months trying to contact all people that contributed to MAME as developers
and external contributors and get information about desired license" (announcement of 2016).
The same post asks contributors who were not contacted to come forward,
so the project did not claim that everyone had answered (inference).
No page read publishes who agreed to what.
This is a legal risk for anyone who relies on a file's header, and it is recorded as a finding.

**The project's own rule for readers.**
"The proper way to use the MAME source code is to examine it, using it to understand how the games worked,
and then write your own emulation code", and "There is no central copyright authority you can license the code from"
([legal page][s-legal], "Copyright").
The first matches Rustalgia's rule in spirit and does not change the tier;
the second means no single party can settle the "or later" question (inference).

**Header census, 2026-12-12.**
The owner chose a census of `src/emu` and `src/lib` alone ([issue 119][i119]), held in a reader session.
The session saved the file listing at `ef242a94` and, before opening any file,
closed three paths in the [register][register] by their names:
the AES cipher files and the cipher helper in `src/lib/util`, and the ProDOS file-system module in `src/lib/formats`,
closed because it holds a ProDOS boot block (from memory, not seen).
It then read only the leading comment of each of the 1,122 remaining files,
which a script cut off at the first line of code;
MAME states a file's licence in a tag such as `license:BSD-3-Clause` on its first line.

| Folder | Files | Licence stated in the leading comment |
|---|---|---|
| `src/emu` | 275 | BSD-3-Clause in all 246 code files; CC0-1.0 in 27 layouts; a README; one layout with none |
| `src/lib/formats` | 461 | BSD-3-Clause 449; GPL-2.0 or later 6; LGPL-2.1 or later 6 |
| `src/lib/util` | 121 | BSD-3-Clause 105; MIT 12; public domain 2; none 2 |
| `src/lib/netlist` | 265 | BSD-3-Clause 185; CC0-1.0 43; none 37: documentation, examples, generated, build |

- **No file says GPL-2.0 only.**
  Every licence stated in the two folders can be combined with GPL-3.0 code under [ADR 0006][adr6].
- **The register now opens three folders.**
  `src/emu`, `src/lib/formats`, and `src/lib/util` are open.
  The two files in `src/lib/util` with no statement, `disasmintf.cpp` and `nanosvg.cpp`, stay walled by their own lines.
  The layout with no statement, `s97801.lay`, is closed:
  its opening comment says its key bindings come from analysis of the terminal's firmware.
  `src/lib/netlist` stays walled, because 37 of its files state nothing.
- **This is wider than the owner's condition.**
  The condition was every file BSD-3-Clause or LGPL-2.1; the open folders also hold CC0, MIT, public domain,
  and GPL-2.0 or later files, all of which pass the compatibility test.
- **The risks the census cannot settle remain.**
  A header is the project's own statement;
  the 2016 relicensing and the chance of a BSD-labelled file adapted from GPL code are unchanged by it
  ("How the relicensing was done").
  Other files in the open folders may hold system software that no name shows; a reader stops at such a section,
  as in any open source.

### Not learnable from prose

A reading of the code would be needed for each of these.

- **Devices.**
  The present start order and dependency mechanism, the present configuration interface,
  and how slots and cards on a bus are configured.
- **Scheduler and timers.**
  Whether execution order is still the declared order, how the quantum is chosen and changed,
  whether a temporary finer interleave exists, how timers that fire at the same instant are ordered,
  and how timers are saved.
- **Processors.**
  Which have recompilers today and which have both kinds of core, how self-modifying code is detected,
  and how interrupts and cycle counts are checked inside generated code.
- **Memory.**
  The dispatch structure and its caching, the cost of an access, and how views are built.
- **Video and sound.**
  How screen bitmaps become what the back ends draw, when the core asks streams for samples,
  and how sound stays in step with video when speed changes.
  The documentation contradicts itself on whether the vector display renderer is on by default
  ([vector renderer page][d-vcrt]; [BGFX][d-bgfx]).
- **State, replay, and the debugger.**
  How a device registers state today, the file format, whether it carries a version, how restore works,
  whether anything verifies that a system marked as supporting saves restores exactly, the recording format,
  and how reads without side effects are enforced.
- **Tests and review.**
  What the validation run checks, whether the repository holds unit tests, what CI runs beyond building,
  and who may merge.
- **Licence.**
  What each file's header says, and whether every file of the core is BSD-3-Clause.

## What works well

- **A machine is a checked description.**
  Devices carry their own state and are composed into a tree, connections are declared through typed finders, and,
  by the wiki of 2012, the description is built and validated without a run
  ([Object Finders][d-of]; [Device Basics][w-devbasics]; [command-line reference][d-cli]).
  Through a required finder, a missing connection or a width mismatch becomes an error at start or in validation,
  not a fault in play.
- **Buses are data.**
  Mirrors, lane selection, overlap by order,
  and switchable views express partial decoding and bank switching in the map,
  and shared memory declared there is saved without further work ([memory page][d-mem]).
  With an interruptible core, a wait or contention is attached to an address range in the same way
  ([processor page][d-cpu], 3.1; memory page, 3.5).
- **One time unit and a simple invariant.**
  Time is kept in one unit, accurate to one attosecond, and, by the wiki of 2008,
  timers never fire inside a processor's slice
  ([Timers and timing][w-timers], edited 2025; [Lua core reference][l-core]; [CPU Scheduling][w-sched]).
- **Recompilers share one intermediate language.**
  The work is one recompiler for each processor plus one back end for each host, and, by the wiki of 2008,
  a back end written in a high-level language was meant as the reference against
  which a fault is assigned to the recompiler or the back end ([UML Architecture][d-uml]; [Core Concepts][w-core]).
- **Tools stand on the device model.**
  The debugger and Lua reach any device by tag and any bus by address space, reads can leave device state untouched,
  and rewind, including rewinding debugger steps, is built on save states
  ([debugger manual][d-dbg]; [Lua index][d-lua]; command-line reference).
- **Status is declared and reports follow written evidence rules.**
  Each system states what works, the interface, the release texts, and the tracker all use that statement,
  and a bug report has to reproduce from fresh configuration and memory files, may not rest on a console port,
  and for sound balance needs a reference from the original hardware
  ([user interface page][d-ui]; [tracker rules][mt-rules]).

## What works poorly

- **Processors are in step only at slice ends.**
  By the wiki of 2008 they run whole slices in a fixed order
  ([CPU Scheduling][w-sched]),
  and release texts show the slice being set by hand for single systems (observed),
  so it is tuned system by system (inference).
  The remedy, suspending inside an instruction, exists for three families,
  is built there from generated double implementations to keep speed, and excludes recompilation
  ([processor page][d-cpu], 3.3 and 3.5).
- **Save states are opt-in and incomplete.**
  The documentation says they are unsupported for "a large number of drivers" ([key reference][d-keys]).
  The cause, by the wiki of 2008, is registration by hand in each device and driver
  ([Save State Fundamentals][w-save]); that the link is causal is an inference.
  Memory maps changed at run time are not saved at all ([memory page][d-mem], 5.1).
- **Replay is not dependable.**
  Input playback "does not work reliably for all systems", and a recording depends on files outside it
  ([command-line reference][d-cli]).
  Determinism between runs is therefore not something the framework guarantees (inference).
- **No published automated test of emulation.**
  The bar for a change is that it builds and works for its author, CI is a build check as far as its badge names show
  (inference; [README][readme]),
  and regressions are found chiefly by volunteers who test each tagged release,
  though major ones may be reported on GitHub before a release ([contributing guide][d-contrib]; [tracker FAQ][mt-faq]).
- **The core's documentation trails the core.**
  The scheduler and the state mechanism have no current documentation page,
  and their only dedicated descriptions are wiki articles of 2008; the recompiler section is "TODO",
  and no page searched states review rules or leadership ([technical index][d-ts]; processor page).
- **Speed is spent on purpose, and size is a burden.**
  All emulation runs on one thread, 3D is drawn in software,
  the wiki said in 2017 that some hardware may not be reproduced accurately on any existing host,
  and a full build with debug symbols exceeds the largest executable Windows allows
  ([3D page][d-poly]; [wiki FAQ on performance][w-perf]; [build guide][d-build]).
- **The licence statements disagree.**
  Twelve passages in eight of the project's documents give the whole's licence in different words,
  consent in 2016 was sought person by person and no page read publishes the answers,
  and with no central copyright holder no single party can relicense (inference)
  ([COPYING][copying]; [README][readme]; [legal page][s-legal]; [announcement of 2016][p-2016]).
  That alone keeps a reference of 29 years walled for Rustalgia.

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Describe a machine apart from running it, and validate the description in CI.**
  Recommended for [R2-10][roadmap]: devices with their own state, connections that are declared and checked,
  and a validation pass that needs no media and runs on every change.
  In Rust, typed handles in place of string tags would remove the case MAME cannot detect,
  a mistyped tag on an optional connection (inference).
- **Describe buses declaratively and prefer declared views to remapping.**
  Recommended for [R2-02][roadmap]: mirrors, lanes, and overlays as data,
  plain RAM and ROM as a fast path that registers itself for saving, and bank switching through declared views.
  MAME records that repeated remapping can be slow, that it is not saved,
  and that such calls can hide anywhere in the code.
- **Decide early whether a core can suspend inside an instruction.**
  The choice is between slices with a tuned quantum and cores that can yield at any bus access.
  The second is recommended wherever a system needs exact bus timing and is interpreted,
  because MAME has it for three families only, each built with generated code.
  [R2-03][roadmap] and [R2-01][roadmap] should treat exact bus timing together with recompilation as unsolved,
  since MAME's documentation says the two do not combine.
  One fine time unit shared by every clock is recommended either way.
- **Make state capture and determinism part of every component's contract.**
  Recommended for [R2-08][roadmap]: state saved by construction, with a failing check when a field is left out;
  one state path for saves, rewind, debugger stepping, and run-ahead;
  and a state or recording that names what it depends on, including options, persistent memory, and version.
  MAME's opt-in flag and its warnings on saves and playback show the cost of the opposite.
- **Automate what MAME leaves to volunteers, and keep its evidence rules.**
  Recommended for [R2-15][roadmap] and [R5-05][roadmap]: regression runs in CI on freely licensed test programs,
  with fixed-length headless runs and a back end that draws nothing.
  From MAME's practice, take a declared status for every system and feature, and extend its rule for sound balance,
  a reference from the original hardware, to every behaviour report.
  MAME's output is a comparison and not an oracle, as the survey [recommends][survey-rec].
- **Give tools a side-effect-free read, and write policy once.**
  Recommended for [R2-14][roadmap]: every device read has a form that changes nothing,
  and a scripting interface carries a version.
  Rustalgia's ranking of accuracy against speed, its review rule, and its single licence statement
  ([ADR 0002][adr2]) should each live in one current document.
- **A narrow reader session is recommended.**
  It is worth holding for three parts, in this order: the scheduler and timers;
  state registration with the save and restore path; and the device base, its lifecycle, and machine configuration.
  These are what a framework for many systems most needs, and they are the parts with no current prose (inference).
  It is not recommended for the memory system, which is documented, for the debugger, whose manual suffices,
  or for any driver.
  The brief would name the two directories that the [coding guidelines][d-cxx] call the core, `src/emu` and `src/lib`
  (paths named in prose, not opened),
  and forbid everything else, by name key data, decryption and protection code, software lists and set lists,
  and anything that reimplements system software.
  Against it: a reader writes functional descriptions only; the device model rests on classes with mix-in interfaces,
  which may not carry to Rust (inference);
  and open-tier emulators with their own schedulers and state code can be read in full, code included.
- **The BSD-3-Clause files could be read alone in principle, and not yet in practice.**
  [ADR 0006][adr6]'s open test applies to "every part being read",
  and the [GNU list][gnu-list] calls the modified BSD licence compatible with the GPL,
  so a file whose header says BSD-3-Clause passes taken alone (inference).
  A writer cannot use that today: the licence statement is inside the code file,
  no prose index of per-file licences was found, and "over 90% including core files" is not every core file.
  Two risks stay that no header settles: text from a contributor who was never reached in 2016,
  and a BSD-labelled file adapted from a GPL-labelled one.
  Recommended: keep `mamedev/mame` walled as one source now,
  and make the first act of the reader session a census of the licence identifiers in the two core directories,
  recording nothing else.
  If every file there is BSD-3-Clause or LGPL-2.1, those paths could be registered as open with the census as evidence,
  and the hazards would stay closed inside them.
  The gain is later: an open path may be read by a session that also writes Rustalgia's code,
  which ADR 0006 forbids for a walled source.
  Done on 2026-12-12: `src/emu`, `src/lib/formats`, and `src/lib/util` are registered open,
  with the files that state nothing kept walled ("Licence and provenance").
  The scheduler, state, and device reading waits until a design needs it ([issue 119][i119]).

## Open questions

- Does MAME still schedule processors in declared order by slices, how is the quantum chosen,
  what is the save-state format, and what does the validation run check?
  The reader session recommended above would answer each; no current prose does.
- How deterministic is the core in practice, and what does the accuracy-first model cost in speed?
  Only a run can answer either; nothing is run before phase 5, and [R5-06][roadmap] is the nearest item.

## Sources

Every source below was read on 2026-11-28 by the evidence gatherers;
the fix pass read the disputed passages again on 2026-11-30.
The writer fetched no source and worked from the gatherers' reports alone (research log).

Repository notes and files:

- [R1-25, "Arcade hardware: family survey"][survey]; [research guide][guide]; [research roadmap][roadmap];
  [ADR 0006][adr6]; [ADR 0002][adr2]; [source register][register].

MAME's repository, at commit `ef242a948d949ffd3c762f13b6b58471f544f15a`:

- [README][readme] (blob `5aaa707b`); [COPYING][copying]; [CONTRIBUTING][contributing] (blob `af008f8c`).
- Header census, in a reader session on 2026-12-12
  ([issue 119][i119]):
  the file listing at that commit, and the leading comments of the 1,122 files in `src/emu` and `src/lib` left
  after three closures.
- [Repository][repo] metadata; the [commit list][commits] (30 newest titles, and counts); the [releases list][releases]
  (tags and dates of 0.270 to 0.289); the tags and contributors lists (counts only).

MAME Documentation, version 0.289:

- [Index][d-index]; ["What is MAME"][d-what]; [licence page][d-lic]; ["Contributing to MAME"][d-contrib];
  ["C++ Coding Guidelines"][d-cxx]; ["Universal Command-line Options"][d-cli], selected entries;
  ["MAME's User Interface"][d-ui]; ["Default Keyboard Controls"][d-keys]; ["Common Issues and Questions (FAQ)"][d-faq],
  selected entries; ["Compiling MAME"][d-build].
- Technical specifications: [index][d-ts]; ["Emulated system memory and address spaces management"][d-mem];
  ["The device_memory_interface"][d-dmi]; ["CPU devices"][d-cpu]; ["Object Finders"][d-of]; ["UML Architecture"][d-uml];
  ["MAME Layout Files"][d-layout]; ["Software 3D Rendering in MAME"][d-poly]; ["BGFX vector CRT renderer"][d-vcrt];
  ["The device_sound_interface"][d-snd]; ["Audio effects"][d-fx]; ["OSD audio support"][d-osd];
  ["The device_disasm_interface and the disassemblers"][d-dasm].
- Not linked: `docs.mamedev.org/techspecs/m6502.html`, "The new 6502 family implementation", introduction only,
  because the page prints repository code outside code-block markup.
- ["BGFX Effects for (nearly) Everyone"][d-bgfx],
  and the openings of the [HLSL][d-hlsl] and [GLSL][d-glsl] effects pages beside it.
- Debugger: ["MAME Debugger"][d-dbg]; [general commands][d-dbg-gen]; [execution commands][d-dbg-exec];
  and the manual's pages on [breakpoints][g-bp], [watchpoints][g-wp], [registerpoints][g-rp],
  and [exception points][g-ep].
- Lua: ["Lua Scripting Interface"][d-lua]; the [core][l-core], [device][l-dev], [memory][l-mem],
  and [render][l-render] references, as class introductions and selected entries.
- Plugins and tools: ["Plugins"][d-plugins]; ["Other tools included with MAME"][d-tools];
  ["MAME External Tools"][d-toolidx]; and the openings of the pages on [chdman][t-chd], [Imgtool][t-img],
  [Castool][t-cas], and [Floptool][t-flop].

MAME's web site, fixed by post dates:

- [Home page and news][s-home], pages 1 to 3; [About][s-about]; [Legal][s-legal]; [Contact][s-contact];
  [History][s-hist], revised in 2016, with rows to January 2018.
- ["MAME is now Free and Open Source Software"][p-2016], 4 March 2016; ["Updated requirements for MAME"][p-req],
  7 April 2026; ["MAME 0.278"][p-278], 30 June 2025, overview only;
  ["Next MAME release delayed while we finish new features"][p-delay], 15 May 2025.
- Release texts, matched lines only: [0.274][wn-274]; [0.278][wn-278]; [0.289][wn-289]; and [0.279][wn-279],
  searched and not used.

MAMEDEV Wiki, each fixed by its last edit:

- ["How MAME Works"][w-how], 2026-11-11; ["CPU Scheduling in MAME"][w-sched], revision 1824, 2008-06-28;
  ["Timers and timing"][w-timers], 2025-09-28; ["MAME Device Basics"][w-devbasics], 2012-09-12;
  ["Device Interfaces"][w-devif], 2010-06-10; ["Core Concepts"][w-core], 2008-05-12;
  ["Dynamic Recompiler Author's Guide"][w-drc], 2008-07-08, opening and three facts; ["Game Drivers"][w-drivers],
  2026-06-05; ["Save State Fundamentals"][w-save], revision 1831, 2008-06-28; ["FAQ:Performance"][w-perf],
  revision 5558, 2017-09-22.
- Searched, with nothing taken: ["FAQ:Goals"][w-goals], revision 5557; ["FAQ:Development"][w-dev], revision 4510.

Other sources:

- MAME Testers: ["FAQ"][mt-faq], 18 September 2014; ["Rules"][mt-rules], 29 May 2019.
- [Coverity Scan, "mamedev/mame"][coverity], analysis dated 6 May 2026; summary page only.
- GNU, ["Various Licenses and Comments about Them"][gnu-list]: the entries for GPL version 2, LGPL version 2.1,
  and the modified BSD licence.

[survey]: ../../topics/systems/other/R1-25-arcade-family.md
[survey-mame]: ../../topics/systems/other/R1-25-arcade-family.md#mame
[survey-tests]: ../../topics/systems/other/R1-25-arcade-family.md#tests-and-published-results
[survey-rec]: ../../topics/systems/other/R1-25-arcade-family.md#recommendation
[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[register]: ../../../../.claude/hooks/source-register.txt
[repo]: https://github.com/mamedev/mame
[commits]: https://github.com/mamedev/mame/commits/master
[releases]: https://github.com/mamedev/mame/releases
[readme]: https://github.com/mamedev/mame/blob/ef242a948d949ffd3c762f13b6b58471f544f15a/README.md
[copying]: https://github.com/mamedev/mame/blob/ef242a948d949ffd3c762f13b6b58471f544f15a/COPYING
[contributing]: https://github.com/mamedev/mame/blob/ef242a948d949ffd3c762f13b6b58471f544f15a/CONTRIBUTING.md
[d-index]: https://docs.mamedev.org/index.html
[d-what]: https://docs.mamedev.org/whatis.html
[d-lic]: https://docs.mamedev.org/license.html
[d-contrib]: https://docs.mamedev.org/contributing/index.html
[d-cxx]: https://docs.mamedev.org/contributing/cxx.html
[d-cli]: https://docs.mamedev.org/commandline/commandline-all.html
[d-ui]: https://docs.mamedev.org/usingmame/ui.html
[d-keys]: https://docs.mamedev.org/usingmame/defaultkeys.html
[d-faq]: https://docs.mamedev.org/usingmame/commonissues.html
[d-build]: https://docs.mamedev.org/initialsetup/compilingmame.html
[d-ts]: https://docs.mamedev.org/techspecs/index.html
[d-mem]: https://docs.mamedev.org/techspecs/memory.html
[d-dmi]: https://docs.mamedev.org/techspecs/device_memory_interface.html
[d-cpu]: https://docs.mamedev.org/techspecs/cpu_device.html
[d-of]: https://docs.mamedev.org/techspecs/object_finders.html
[d-uml]: https://docs.mamedev.org/techspecs/uml_architecture.html
[d-layout]: https://docs.mamedev.org/techspecs/layout_files.html
[d-poly]: https://docs.mamedev.org/techspecs/poly_manager.html
[d-vcrt]: https://docs.mamedev.org/techspecs/bgfx_vector_crt.html
[d-snd]: https://docs.mamedev.org/techspecs/device_sound_interface.html
[d-fx]: https://docs.mamedev.org/techspecs/audio_effects.html
[d-osd]: https://docs.mamedev.org/techspecs/osd_audio.html
[d-dasm]: https://docs.mamedev.org/techspecs/device_disasm_interface.html
[d-bgfx]: https://docs.mamedev.org/advanced/bgfx.html
[d-hlsl]: https://docs.mamedev.org/advanced/hlsl.html
[d-glsl]: https://docs.mamedev.org/advanced/glsl.html
[g-bp]: https://docs.mamedev.org/debugger/breakpoint.html
[g-wp]: https://docs.mamedev.org/debugger/watchpoint.html
[g-rp]: https://docs.mamedev.org/debugger/registerpoints.html
[g-ep]: https://docs.mamedev.org/debugger/exceptionpoint.html
[t-chd]: https://docs.mamedev.org/tools/chdman.html
[t-img]: https://docs.mamedev.org/tools/imgtool.html
[t-cas]: https://docs.mamedev.org/tools/castool.html
[t-flop]: https://docs.mamedev.org/tools/floptool.html
[wn-279]: https://www.mamedev.org/releases/whatsnew_0279.txt
[w-goals]: https://wiki.mamedev.org/index.php?title=FAQ:Goals
[w-dev]: https://wiki.mamedev.org/index.php?title=FAQ:Development
[d-dbg]: https://docs.mamedev.org/debugger/index.html
[d-dbg-gen]: https://docs.mamedev.org/debugger/general.html
[d-dbg-exec]: https://docs.mamedev.org/debugger/execution.html
[d-lua]: https://docs.mamedev.org/luascript/index.html
[l-core]: https://docs.mamedev.org/luascript/ref-core.html
[l-dev]: https://docs.mamedev.org/luascript/ref-devices.html
[l-mem]: https://docs.mamedev.org/luascript/ref-mem.html
[l-render]: https://docs.mamedev.org/luascript/ref-render.html
[d-plugins]: https://docs.mamedev.org/plugins/index.html
[d-tools]: https://docs.mamedev.org/tools/othertools.html
[d-toolidx]: https://docs.mamedev.org/tools/index.html
[s-home]: https://www.mamedev.org/
[s-about]: https://www.mamedev.org/about.html
[s-legal]: https://www.mamedev.org/legal.html
[s-hist]: https://www.mamedev.org/history.html
[s-contact]: https://www.mamedev.org/contact.html
[p-2016]: https://www.mamedev.org/?p=422
[p-req]: https://www.mamedev.org/?p=563
[p-278]: https://www.mamedev.org/?p=552
[p-delay]: https://www.mamedev.org/?p=551
[wn-274]: https://www.mamedev.org/releases/whatsnew_0274.txt
[wn-278]: https://www.mamedev.org/releases/whatsnew_0278.txt
[wn-289]: https://www.mamedev.org/releases/whatsnew_0289.txt
[w-how]: https://wiki.mamedev.org/index.php?title=How_MAME_Works
[w-sched]: https://wiki.mamedev.org/index.php?title=CPU_Scheduling_in_MAME
[w-timers]: https://wiki.mamedev.org/index.php?title=Timers_and_timing
[w-devbasics]: https://wiki.mamedev.org/index.php?title=MAME_Device_Basics
[w-devif]: https://wiki.mamedev.org/index.php?title=Device_Interfaces
[w-core]: https://wiki.mamedev.org/index.php?title=Core_Concepts
[w-drc]: https://wiki.mamedev.org/index.php?title=Dynamic_Recompiler_Author%27s_Guide
[w-drivers]: https://wiki.mamedev.org/index.php?title=Game_Drivers
[w-save]: https://wiki.mamedev.org/index.php/Save_State_Fundamentals
[w-perf]: https://wiki.mamedev.org/index.php?title=FAQ:Performance
[mt-faq]: https://mametesters.org/faq.html
[mt-rules]: https://mametesters.org/rules.html
[coverity]: https://scan.coverity.com/projects/mame-emulator
[gnu-list]: https://www.gnu.org/licenses/license-list.html
[r203-det]: ../../topics/techniques/R2-03-timing-and-scheduling.md#determinism-threads-and-host-time
[i119]: https://github.com/jsamuelsen11/rustalgia-emu/issues/119
