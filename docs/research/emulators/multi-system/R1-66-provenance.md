---
title: Provenance
subject: Provenance
roadmap_item: R1-66
status: approved
date: 2026-12-01
---

# Provenance

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts and shared packages](#parts-and-shared-packages)
  - [How a core is hosted](#how-a-core-is-hosted)
  - [Systems, cores, and how current they are](#systems-cores-and-how-current-they-are)
  - [JIT and the store build](#jit-and-the-store-build)
  - [What iOS and tvOS impose](#what-ios-and-tvos-impose)
  - [Video, audio, and pacing](#video-audio-and-pacing)
  - [Saves, states, and sync](#saves-states-and-sync)
  - [Skins, controllers, and play with others](#skins-controllers-and-play-with-others)
  - [Tests and published results](#tests-and-published-results)
  - [History and maintenance](#history-and-maintenance)
  - [Licence position](#licence-position)
  - [Corrections to approved notes](#corrections-to-approved-notes)
  - [Not learnable from prose](#not-learnable-from-prose)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

Provenance is a free emulator app for iPhone, iPad, Apple TV, Mac, and Apple Vision Pro.
It writes no emulator of its own: it wraps other projects' cores behind one library, one interface,
and one sync service.
This note asks what its published prose teaches Rustalgia about a multi-system app on iOS and tvOS: its structure,
what the App Store and tvOS impose, its features, and its licence position.
No code of Provenance or of any bundled core was read.

The prose shows the product and its constraints well, and the architecture hardly at all.
It shows three ways of hosting a core, a metadata file for each core that feeds the licence list and the core picker,
and fifteen shared packages; it never states how a frame, a sound buffer, or an input crosses from core to app.
The documentation describes the development branch, whose unreleased changelog section is about 740 lines,
so a reader cannot tell which documented feature is in the store's version 3.3.0.

Four lessons matter most to Rustalgia.
Bundling buys breadth at the price of control: 148 third-party entries, a download of about 2.5 GB,
save-state formats the app cannot migrate, and core versions that trail their upstreams by years in places.
The store build is shaped by Apple's rule on JIT: one system ships there and cannot run, others are hidden,
and every heavy core needs an interpreter path. tvOS may purge an app's storage,
so the library has to be rebuildable and sync is given away there.
A component inventory generated from data is the right mechanism,
and Provenance shows what it is worth when its one judgement column is left empty.

The licence position is unresolved by the project's own record.
The app is sold on the store with in-app purchases,
its inventory holds cores that its documentation calls non-commercial,
and nothing read says they are left out of the store build.
The generated inventory answers "TBD" on store safety for every row, and one credited core is missing from it:
DuckStation, which an unreleased change takes from a fork whose licence file forbids commercial use and modified copies.
The note recommends against a reader session on Provenance; the owner decides.

## Scope

- **Version and date.**
  The App Store's current version is 3.3.0, dated 2026-01-29
  ([lookup record][lookup]); the newest numbered stable release in the [releases list][releases] is 3.3.0 of 2026-03-14.
  Repository files are pinned to commit `4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4`,
  the head of the default branch `develop` when the gatherers read it (research log).
  The [documentation site][w-index] shows no revision; its [FAQ][w-faq] ends "Last updated: March 2026".
  Every source was read on 2026-12-01.
- **Kinds of source.**
  The repository's [README][readme], [licence file][licence], [LICENSES.md][licenses], and [CHANGELOG.md][changelog];
  the releases list with the notes of seven entries; the lists of commits, tags, and contributors, of which only titles,
  dates, and counts were read; repository metadata; the index and 25 pages of the documentation site,
  a GitBook site that is not the repository's wiki, with three more pages that were opened and are not used
  (the controls overview, the iPad page, and one named below);
  three pages of the [project's web site][site-home]; the [App Store listing][store] with Apple's lookup record;
  and the licence file and metadata of the project's DuckStation fork.
  No issue, pull request, discussion, single commit, comparison, or download was opened.
- **Licence, tier, and code.**
  The [register][register] holds `provenance-emu/provenance` as walled,
  for a licence with BSD wording and a fourth clause on branding; [R1-15][r115-reg] records the clause,
  and [R0-03][r003-stores] the store listing.
  A walled source is read as prose only unless the owner starts a reader session ([ADR 0006][adr6]).
  None was started, so no source, build, script, or data file of Provenance was read.
  Every page went through a filter that drops code blocks, and nothing is taken from a code example.
  Statements on law and store policy are findings and not legal advice.
- **Limited to the app.**
  The bundled cores are named from the README and LICENSES.md and are not studied.
  Of BIOS files, only whether a system needs a file from the user is recorded.
  Nothing was built or run; every figure is a published one.
- **Deliberately not examined.**
  Every non-prose path of `provenance-emu/provenance`, among them the folders of the bundled cores,
  eight of whose origins the register closes
  (the seven named under ["Systems, cores"](#systems-cores-and-how-current-they-are) and FBNeo);
  the repository's other documentation files, its wiki, issues, discussions, roadmap, and release assets.
  Of `provenance-emu/duckstation`, a fork of a closed project, only the licence file and the metadata were read.
  On `wiki.provenance-emu.com`, which is open in the register, these pages were not opened and are not links:
  `getting-started/bios-requirements`, `using-provenance/importing-roms`, everything under `roms/`,
  `advanced/restoring-files`, `using-provenance/cheats`, `advanced/building-from-source`,
  `platforms-and-performance/system-reference`, which is generated from the source code,
  and the site's machine-readable endpoints other than its index.
  Also unopened: `provenance-emu.com/apps.json` and the skins catalogue beside it; `emuskins.com`; `eduo.info/pvl`,
  a table parsed from the walled code; `openvgdb/openvgdb`, a catalogue of game hashes; the funding pages;
  and the unevaluated repositories `emuplace/emuthreeds`, `provenance-emu/emulator-content-server`,
  `provenance-emu/skinkit`, `provenance-emu/pvlookup`, `provenance-emu/icube`, `provenance-emu/ppsspp`,
  and `provenance-emu/wiki`.
- **Sections skipped and material met.**
  No open-tier code file was opened, so no section was skipped under the hazard rule inside one.
  In CHANGELOG.md, lines 36, 38, and 716 concern firmware files;
  only the fact that files the user places are synced was taken.
  In the [GameCube and Wii guide][w-gcw], the sections on the system folder, system storage,
  and memory cards were not read.
  Two pages held material that the rules ban, and each gatherer stopped and deleted its copy
  (research log):
  `wiki.provenance-emu.com/advanced/launch-roms-via-url` prints a game-image hash in an example address,
  and `wiki.provenance-emu.com/platforms-and-performance/system-guides/3ds` says
  where a user would place decryption keys, without holding one.
  Neither is a link for that reason; from the second, only its statements on maturity and device classes are used,
  as the gatherer reported them: no later pass opened the page again.
  The changelog names internal identifiers inline in many entries; none is recorded here.
- **How the claims were checked.**
  The process is reported by those who ran it and no source shows it (research log).
  Four evidence gatherers fetched the pages one at a time and confirmed every quotation against the fetched text.
  This note was written from their reports alone, by a writer who fetched no source.
  Three independent verifiers who saw only the note then re-checked it,
  and a fix pass fetched each disputed source again and read the passage: three passes in all.
  A claim with no marker rests on the original text; markers follow the [research guide][guide].
  A title in a list says what a change was called, not what it does, so such claims are marked observed.

## Architecture

### What the prose can and cannot show

**The documentation runs ahead of the release.**
The [changelog][changelog] has no section for 3.0.0 or for any release from 3.1.0 to 3.3.0:
its headings jump from 3.0.6 of 2025-03-16 to "[Unreleased] — 3.4.0
(in development)", a section of about 740 of the file's 1,774 lines (observed).
The [documentation site][w-index] describes in the present tense features that the changelog files as unreleased,
among them the version check on save states and widgets.
So each feature below carries the version or section that names it,
and a statement from the documentation site describes the development line (inference).

**No page describes the architecture.**
The [contributing page][w-contrib] covers how to contribute
(the fork and pull-request workflow, documentation, and bug reports)
and nothing on architecture, the [shared-frameworks page][w-shared] covers packages outside the main repository,
and the repository has no root CONTRIBUTING file
(searched: those two pages, the [README][readme], and the 54 titles of the site's index).
The one developer page that might say more is the build guide, which this study does not open.

**The changelog is the main record of structure, and a weak one.**
It names modules and capabilities in passing, in entries written for users.
A comment at its head tells coding agents to add an entry "for every meaningful feature or fix"
(lines 8 to 10; treated as data), which may explain the section's size (inference).

What only the code could show is gathered under ["Not learnable from prose"](#not-learnable-from-prose).

### Parts and shared packages

The [README][readme] describes one app for iOS 16, tvOS 16, and macOS 13 or later, written in Swift
(badge block); the [App Store page of the documentation][w-store] adds Apple Vision Pro and Macs with Apple silicon.
GitHub reports C++ as the repository's main language
(repository metadata; observed), which fits a Swift app that carries many cores in its tree (inference).

```mermaid
flowchart TB
    subgraph app["The app"]
        ui["Interface: SwiftUI, with older UIKit screens"]
        lib["Library: importer, database, metadata lookup"]
        feat["Skins, controllers, saves and states, sync"]
        meta["Metadata for each core: licence, JIT need, capabilities"]
    end
    subgraph hosts["Three ways to host a core"]
        nat["Native wrapper"]
        ra["Embedded RetroArch"]
        thin["Thin libretro host (unreleased)"]
    end
    cores["Bundled cores: 148 entries in the licence inventory"]
    out["Metal presentation, filters, audio"]
    pk["Shared packages, used by three apps"]
    meta --> ui
    lib --> ui
    ui --> hosts
    feat --> hosts
    nat --> cores
    ra --> cores
    thin --> cores
    hosts --> out
    pk --> app
```

The diagram is drawn from the documentation and the changelog and is not a map of the code.

**Shared packages.**
Provenance and two sibling apps, one for the Dreamcast and one for the GameCube and Wii,
are "three apps built on the same parts" ([shared-frameworks page][w-shared]).
Whatever two of them need is a Swift package in its own repository, and the page lists fifteen.
They cover system identifiers and metadata, game and artwork lookup over several public databases,
one model of a game that may be local or remote, patching, skins, controller mapping, widgets, in-app help,
CloudKit sync, a web and WebDAV server, and prebuilt third-party libraries.
"None of these packages knows which app it is in": the host app passes in its group names, cloud containers,
URL schemes, and colours.
The lookup package ships no database; an app pins a dated database release by checksum (same page).

**Capabilities.**
Each core carries a metadata file with its licence, copyright holder, and JIT requirement;
the About screen shows the first two, LICENSES.md is generated from the file,
and the core picker derives its capability labels from it
(README, "License Attribution"; changelog, Unreleased, "Added", "Changed", and "JIT Improvements").
The changelog also names a module of optional capabilities that a core may adopt, among them light gun, mouse, MIDI,
and palettes, with netplay in a package of its own,
and says on-screen keyboard and mouse buttons appear only where the active core reports support
(Unreleased, "Added" and "Fixed"; observed).
That the interface is built from what each core declares, and not from a fixed common set, is an inference.

**Library.**
Box art and descriptions come from OpenVGDB (README, "Features").
The importer was rewritten at 3.0.0 and again at 3.2.0 ([releases list][releases], notes of both).
The database was Realm through the 2.x and 3.x lines, 3.3.0 moved database access off the main thread to stop hangs,
and the unreleased section adds models for a move to SwiftData
(changelog, 2.0.2 to 3.0.5 and Unreleased; notes of 3.3.0).

**Interface.**
The changelog dates a conversion to Swift to 2.0.0 and the first SwiftUI path to 2.1.0;
the release note of 3.0.0 claims a complete rewrite of the interface.
Both generations still ship: unreleased entries speak of a default SwiftUI skin beside a legacy UIKit overlay.

### How a core is hosted

The README speaks of "native and RetroArch cores" ("What's New").
Three hosting paths can be told apart, and only their existence is stated.

- **Native.**
  Some cores are compiled into the app with a wrapper of their own.
  The [wiki's licences page][w-lic] lists them as built in "(not via RetroArch)",
  and the [GameCube and Wii guide][w-gcw] calls Dolphin a native core.
  The changelog's entry for 2.0.0 of 2021 lists "Dynamic Core Loading".
- **Embedded RetroArch.**
  The commit titles that the changelog reprints for 2.2.0 of 2022 record a libretro framework target
  and the cores' move into frameworks (observed).
  Version 3.0.5 added a menu of core options for these cores,
  and RetroArch's on-screen messages are forwarded to the app's own overlay (changelog, 3.0.5 and Unreleased).
  The core libraries are downloaded prebuilt from the libretro build server at build time;
  an unreleased change pins them to one dated nightly snapshot, to stop "silent upstream regressions",
  and the build fails if fewer than 80% arrive (Unreleased, "CI / Infrastructure" and "Fixed").
- **Thin host, unreleased.**
  A second host uses only the public libretro interface, loads cores as dynamic libraries at run time,
  and needs none of RetroArch's internals; a scanner lists extra core libraries found in the app bundle
  (Unreleased, "Added" for the host and "Fixed" for the scanner).
  Cores that render with the host's graphics hardware draw into a shared surface that a Metal step presents,
  and a bridge from Vulkan to Metal exists for this host (Unreleased, "Fixed" and "Added").

Having two families costs parity.
Achievements and online play are documented for RetroArch-based cores only
([achievements page][w-ra]; [multiplayer page][w-multi]),
those cores keep RetroArch's own settings and shader menus while Dolphin and the 3DS core keep theirs
([in-game menu page][w-menu]),
and one unreleased entry records a scaling setting that did nothing on Dolphin, PPSSPP, and RetroArch cores,
because they draw into their own view (changelog, line 275).
That three option systems sit side by side is an inference from those pages.

### Systems, cores, and how current they are

**The counts disagree.**
The README's banner claims "50+ classic consoles", the [site's home page][site-home] "50+ systems",
and the README's tables hold 45 systems and 39 core names (counted);
its licence paragraph counts "60+ open-source emulator cores and libraries".
The documentation site says "38+", and its [supported-systems page][w-systems] has 48 rows and 6 more in development.
LICENSES.md has 148 rows, the [site's licences page][site-lic] prints 148 projects as 21 native and 127 RetroArch cores,
and the wiki's licences page says 114 RetroArch cores.
The supported-systems page calls itself "a hand-written overview" that "may lag behind" a generated one;
hand-written pages beside generated ones are the likely cause of the drift (inference).

**Origins.**
Seven of the README's 39 core names come from projects the [register][register] closes: Snes9x, Gambatte,
Genesis Plus GX, PicoDrive, DuckStation, Opera, and fMSX (counted against the register).
The open ones include bsnes, Dolphin, mGBA, melonDS, PPSSPP, and Play!;
the rest are split about evenly between open and walled lines
(counted against the register), and prose does not say which repository each bundled core was taken from.
LICENSES.md adds an eighth closed origin, FBNeo, in four rows.

**Status is a free-text flag for each system.**
Of the 48 rows, 43 carry a plain tick, 2 a tick with a note that a system file from the user is needed,
and 3 a warning (counted).
No page gives a status for single games: the GameCube and Wii guide sends users to Dolphin's wiki,
and the 3DS guide to lists kept by the community (the second as the gatherer reported it; the page was not re-read).
Accuracy appears only as a trade-off between cores that the user picks,
such as one Game Boy Advance core called "most accurate" and another "slightly faster", with no figure or test
([performance page][w-perf]).

**Versions.**
The site's licences page prints a version for each entry,
from generated metadata that could not be checked against code.
Upstream figures are those of the studies on main.

| Core as bundled | Version printed | Upstream, per the study |
|---|---|---|
| Snes9x, native | 1.60 | 1.63 ([R1-51][s-snes9x]) |
| melonDS, libretro | 0.9.4 | 1.1 of 2025-11-18 ([R1-34][s-melonds]) |
| Flycast, libretro | 2.0 | v2.7 of 2026-08-14 ([R1-52][s-flycast]) |
| Play!, libretro | 0.66 | tags to 0.77 ([R1-43][s-play]) |
| MAME (current), libretro | v0.258 | 0.289 ([R1-54][s-mame]) |
| PPSSPP, native | v1.16.6 | v1.20.4 ([R1-44][s-ppsspp]) |
| mGBA, native | a 0.11 development build | 0.10.5 released ([R1-32][s-mgba]) |

A commit title of 2026-12-02 UTC says the native PPSSPP was brought to v1.20.4
([commit list][commits]; observed), so the development branch caught up within hours of the reading.
Some labels read "nightly" or "git".
The changelog suggests why native cores lag: at least one is a port with local changes (inference).
One N64 core's changes for iOS and tvOS were written up,
and the document "Serves as a porting guide for future upstream updates"
(Unreleased, "Changed", entry #3517),
and Dolphin and PPSSPP come from repositories of the project's own organisation (LICENSES.md, link targets).
Two unreleased entries note, for a core update, that existing save states still load (entries #3881 and #3883).

### JIT and the store build

Law and Apple's rules are recorded by [R0-03][r003-apple]; this section adds what Provenance states.

- **One system ships and cannot run.**
  The PlayStation 2 core "ships in the App Store build, but only playable with JIT":
  on jailbroken devices or older OS versions, while sideloaded builds get JIT another way (README, Sony table).
  The supported-systems page lists it as in development.
- **Systems are hidden.**
  Apple II, through MAME, is "hidden from the App Store build; available via sideloading/AltStore only" (README);
  the supported-systems page adds that Wii and CD-i are not in the store build.
  Cores flagged as disabled for the store became hidden there whatever the user's setting, after a fix to inverted logic
  (changelog, Unreleased, entry #2962).
  No other statement of which cores carry the flag was found
  (searched: the changelog for "App Store" beside "hidden" or "disabled", the README, and that page).
- **The entitlement is gone from store builds.**
  An unreleased change removes the JIT entitlement from the store variants and keeps it in a separate variant
  for sideloaded and jailbroken installs (entry #3521).
- **JIT is a declared capability.**
  Each core declares JIT as required, optional, or not needed;
  the app detects where JIT comes from and shows it in play;
  and a switch for each game exists for the systems that can use it (Unreleased, "Added" and "JIT Improvements").
  The two 3DS cores were changed to "auto-detect JIT and fall back to interpreter mode so launch is always safe",
  and Dolphin and one Flycast entry are labelled as running without JIT (supported-systems page; LICENSES.md).
  Only Play!
  is stated to need JIT outright, and no page gives the speed cost of the fallback (inference).
- **Nothing names App Review.**
  The changelog was searched for "app review", "reviewer", "guideline", and "rejected", with no hit.
  That these changes answer the store's rules is an inference; what Apple asked for is not stated.

### What iOS and tvOS impose

**Three install routes.**
The App Store, an AltStore source, and IPA files on the releases page (README, banner).
A build named "alpha" is rebuilt from the development branch on every push, unsigned,
under its own app identity so that it installs beside the stable app ([releases list][releases], notes of the alpha).

**Sideloading is fragile.**
A free signing account expires after 7 days and signs at most 3 apps;
re-signing tools can strip entitlements the app needs, and the OS then closes it at launch
([sideloading page][w-side], "Troubleshooting").
The alpha comes in a second form without app extensions,
because a free account may register only ten app identifiers in seven days and the full build uses about nine
(notes of the alpha).
The store and sideloaded installs "use different data directories", by the [App Store page][w-store];
the [FAQ][w-faq] says the opposite, that the library appears in both.

**tvOS storage can be purged.** "tvOS can clear app storage at any time to reclaim space,
so CloudKit sync is enabled by default to prevent data loss" ([Plus page of the documentation][w-plus]).
On tvOS the folder for system files that the user supplies sits in the cache and is restored from CloudKit,
a missing game is fetched back from a paired library nearby or a content server,
and a "tvOS-Lite" build without the RetroArch framework exists (changelog, Unreleased, "Added" and "Changed").
No numeric storage limit is stated (searched: the [tvOS guide][w-tvos], the FAQ, and the changelog);
Apple's archived tvOS guide allows 500 KB of durable local storage ([`R3-12`][r312-tv]).
Whether tvOS is on the App Store is unclear: the tvOS guide says to install from it,
the notes of 3.2.0 list a tvOS store release under "Coming Soon", and the [US listing][store] names iPhone, iPad, Mac,
and Apple Vision (observed).

**Files and controllers.**
Games come in by WebDAV, AirDrop, the Files app, and Safari downloads,
and on Apple TV also by Finder file sharing over a cable (README, "Features"; tvOS guide).
Controllers are the main input on Apple TV, with the Siri Remote for simple games from tvOS 17;
the [controllers page][w-ctl2] lists MFi, PlayStation, Xbox, and other pads,
and notes that the older iCade pads send key presses and so have no analogue values.
The tvOS guide adds a Top Shelf row of recent games that launch straight into play.

**Size and devices.**
The store download is 2,535,225,344 bytes
([lookup record][lookup]), the cost of shipping every core in one app (inference).
The [performance page][w-perf] sorts systems into three classes by the device they need,
with the Dreamcast and PSP wanting an iPhone 11 or an Apple TV 4K; its table of frame rates,
"Tested on iPhone 12 with default settings", gives no app version, date, or method, and is a claim, not a result.

### Video, audio, and pacing

Prose never says what advances emulated time or how a frame is paced; each core keeps its own timing (inference).

**Video.**
Seven built-in filters are Metal shaders offered on every core: four CRT filters and an LCD, a Game Boy,
and a VHS filter, each with parameters ([shaders page][w-shaders]).
An "Auto" mode picks one from the emulated system's screen type, and a game can override it;
the page's table marks no filter as the default.
RetroArch-based cores also keep RetroArch's shader menu, and Slang presets are announced as coming.
The history is in the changelog and release notes: a first shader at 1.4.0, an optional Metal renderer at 2.1.0,
threaded rendering at 3.0.5, and one filter pipeline for native and RetroArch cores at 3.3.0.
No shader format, pass order, or scaling rule is published
(searched: the shaders and performance pages, README, and the changelog's headings).

**Audio.**
No design is documented: no engine, buffer size, or latency setting
(searched: the performance, [troubleshooting][w-trouble], tvOS, and menu pages and the README).
Crackling is explained as "the CPU can't keep up with the audio buffer",
and the cures offered are frame skipping and wired output (troubleshooting page).
Release notes mention a rewritten audio engine at 3.0.0 and ring buffers, no more.

**Speed controls.**
Fast forward has no configurable speed cap, each core has its own maximum,
and "Provenance does not currently support rewind" ([fast-forward page][w-ff]).

### Saves, states, and sync

**Two kinds of save.**
The [saves page][w-saves] sets battery saves, the game's own and portable between cores, against save states,
"Powerful but fragile across updates".
A state belongs to the core that made it, and the documentation recommends battery saves for moving between cores
([Quick Continue page][w-qc]).
States carry a screenshot, a time, a core label, and a sync status, and a picker shows each core's count of states.

**Version mismatches.**
"Every save state records the core version that created it" ([mismatch page][w-mismatch]).
On load the app compares that with the installed core's version and, if they differ, offers to cancel or to load anyway,
with outcomes that run from a clean load to a crash:
"There is no way to predict in advance whether a mismatched state will load cleanly."
There is no migration: "Save state formats are internal to each core and there is no general conversion tool",
and the page's advice is "Do not rely on save states as long-term backups."
The changelog files this mechanism under the unreleased 3.4.0
(line 683), and records a study that found libretro cores expose no version data in their states (Unreleased; observed).
So the app labels and warns, and a core update that leaves the format alone still raises the warning
if the version string changed (inference from the page's FAQ).

**Sync.**
Sync uses CloudKit and covers the game library, battery saves, states with screenshots, BIOS files that the user placed,
skins, cover art, and settings ([Plus page of the documentation][w-plus]); the FAQ says settings do not sync.
It is free on Apple TV and sold elsewhere.
The prose admits limits: a first sync that "may take hours for large libraries" (FAQ),
conflicts when a store install and a sideloaded one sync at once (troubleshooting page), a queue that pauses during play
(notes of 3.3.0), and "iCloud keeps no copy of large games" (changelog, line 247).
The paid feature therefore copies game images and firmware files between a user's devices through Apple's cloud.
No page says whether a private database for each user holds them
(searched: the Plus page, the FAQ, the troubleshooting page, and the changelog for "private" and "database").
This is recorded as a legal risk: it carries more exposure than a sync of saves alone (inference).

### Skins, controllers, and play with others

**Skins.**
A skin is an overlay of on-screen controls for one system, in a ZIP archive with a JSON description and images.
Provenance reads the archive format of Delta and of one other app, so their catalogues work unchanged
([skins guide][w-skins]; FAQ), and a validator rejects a broken skin on import.
The guide also describes themes, animated backgrounds, keyboard overlays, and per-button haptics,
several of which the changelog files under an unreleased 3.4.0
([R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins)).
Skins were a paid feature until 3.2.0 (notes of 3.2.0; the earlier state is an inference).
A second format describes a controller "as a tree of screens,
controls and artwork" that the app lays out for the screen at hand,
then bakes into the classic archive so that older apps still read it; "Format 2.0 is a work in progress"
([format page][w-skin2]).
Its specification sits in `provenance-emu/skinkit` and on `emuskins.com`, both unevaluated and unopened.

**Local play.**
Pads are assigned to player slots automatically and can be moved from the pause menu ([multiplayer page][w-multi]).

**Online play and achievements.**
Both are documented for RetroArch-based cores only, through RetroArch's own menus.
The changelog files the switch that turns RetroArch's netplay on under the unreleased section
(line 353),
against the documentation's present tense, and lists native lobbies and bridges to five cores' own link modes there.
The app owns no netplay engine; each mode is a core's or RetroArch's (inference).
Hardcore mode for achievements disables states, cheats, and fast forward
([achievements page][w-ra]),
stricter than the service's player rules, which allow fast-forward
([R2-14](../../topics/techniques/R2-14-debugging-and-tools.md#hardcore-mode-and-its-enforcement)).
RetroAchievements' [Emulator Support][ra-support] page lists Delta, not Provenance,
among the hardcore-compliant frontends for libretro cores.

**System integration.**
Spotlight search is in released versions
(notes of 3.2.0; changelog, 2.2.0);
indexing of each game, widgets, Siri and Shortcuts actions, and a Live Activity are filed as unreleased
(changelog, Unreleased).

### Tests and published results

No accuracy or compatibility result published by the project was found, and no list of games
(searched: the README's badges and text; the changelog for "test", "accura", and "compatib"; the FAQ, contributing,
supported-systems, and performance pages, the two system guides, and the release titles).
The README makes no accuracy claim of its own and credits the upstream projects for the emulation ("Upstream Projects").
That the app leaves accuracy to its cores is an inference; no sentence states it.

The tests the changelog mentions cover parts of the app: patch formats,
the scripts that fetch and package libretro cores, and one small core's options
(Unreleased, entries #3475, #2898, #3106, #3318, and #3420).
Of the README's badges, one is for a workflow, a build; none reports a test run.
CI builds the alpha on every push, checks that the generated licence list is complete
(entry #3243),
and runs a review cycle in which one agent's fixes are reviewed by another workflow (Unreleased, "CI / Infrastructure").

Quality otherwise rests on channels: the store build, the rolling alpha,
and a TestFlight beta whose page asks testers to report ([advanced FAQ][w-advfaq]).
Who gets the beta is told three ways: a Plus benefit
(the documentation's Plus page and FAQ),
"a Patreon benefit, separate from the Plus App Store subscription"
([site's Plus page][site-plus]), and both in the README.

### History and maintenance

**Origin.**
The README says the project began as "a Sega Genesis emulator on iOS in 2016".
The first commit, by James Addyman, is dated 2013-08-07, GitHub dates the repository 2013-08-27,
and the changelog lists versions 1.2.4 to 1.2.6 in November 2015 ([commit list][commits], last page; observed).
The Genesis origin is stated; the year is contradicted by the project's own lists.

**Releases.**

| Release | GitHub date | What the prose names |
|---|---|---|
| 1.4 | 2018-03-13 | nine new core entries, one of them for two systems; first shader |
| 2.0.0 | 2021-08-03 | Swift conversion; N64 and Saturn; no upgrade from 1.4 libraries |
| 2.2.0 | 2022-12-09 | libretro hosting; cores as frameworks |
| 3.0.0 | 2025-01-12 | "App Store first release."; rewrite of interface, importer, audio, video |
| 3.2.0 | 2025-11-20 | importer rewritten; skins free |
| 3.3.0 | 2026-03-14 | CloudKit sync; new tvOS interface; one filter pipeline |

The rows rest on the [releases list][releases] and the changelog's headings.
The gaps are 3 years and 4 months before 2.0.0 and 2 years and 1 month before 3.0.0 (calculated from the list).
No numbered stable release followed 3.3.0 in the eight and a half months to the day of reading,
while the latest 100 commits span under two days (commit list; counted).

**The date of 3.3.0.**
Both dates in circulation are right, for different events.
The store's version 3.3.0 is dated 2026-01-29
([lookup record][lookup]), and the GitHub release 3.3.0 was published 2026-03-14, 44 days later (calculated).
The store went first for 3.0 as well: 2025-01-06 against 2025-01-12.
Nothing read says why.

**One author.**
Joseph Mattiello has 9,048 of the 11,035 contributions of the top 30 contributors, 82% (calculated),
against 521 for the founder, and 88 of the latest 100 commits, with bots for the other 12 (counted).
Of those 100 commit titles, 26 begin with the tag "[Agent]" (counted; bodies not read).
One person directing coding agents explains the pace and deepens the dependence on that person (inference).

**Funding.**
The README names in-app Provenance Plus, GitHub Sponsors, Patreon, Buy Me a Coffee, and Open Collective
("Support Provenance"); no funding page was opened, and no revenue figure is stated.
Plus costs $3.99 a month, $39.99 a year, or $99.99 once in every source read, and buys sync on iPhone, iPad,
and Mac and priority support; "Every emulation feature is free" ([Plus page of the documentation][w-plus]).
The changelog also gates clip saving, streaming, and screen recording behind Plus (entries #3412, #2717, and #2613).
Sideloaded copies get everything free (site's Plus page).

**Contribution.**
Pull requests go against `develop` and are squashed ([contributing page][w-contrib]).
No contributor agreement, sign-off rule, or statement of the licence for contributions was found
(searched: README, the contributing page, and the licence file).

### Licence position

**The app's own licence.**
The [licence file][licence] is titled "Provenance License" and opens "Copyright © 2024, Joseph Mattiello (MattiMedia).
All rights reserved."
Three clauses follow the BSD 3-Clause wording, and a fourth is appended: "4.
Provenance the name, logo and any other associated trademarks
or branding may NOT be used in any commercial redistributions."
GitHub's detector reports no known licence (repository metadata).
The [wiki's licences page][w-lic] says "Provenance itself is licensed under the BSD 3-Clause License"
and does not mention the fourth clause, as [R1-15][r115-reg] found.
The README gives the licence no name;
it points to LICENSE.md and reprints the four conditions in its footer under a different copyright line,
"Copyright © 2016–2026 Joseph Mattiello and the Provenance contributors".

Two findings follow, both inferences.
The fourth clause limits a field of use for a mark inside a copyright licence,
so the text is on no list of compatible licences and the walled line stands.
The licence file's copyright line of 2024 with one holder sits on a history from 2013 with 106 listed contributors,
the README's footer disagrees with it on years and holders, and nothing read shows an assignment or an agreement;
the basis on which one holder licenses the whole is not shown, which is a risk for anyone relying on the file.

**The inventory of cores.**
[LICENSES.md][licenses] says it is generated and not edited by hand.
Its 148 rows give a licence label, a holder, an address, and a column headed "App Store Safe".

| Label in LICENSES.md | Rows |
|---|---|
| GPL-2.0-or-later | 92 |
| GPL-3.0-or-later | 17 |
| GPL-2.0-only | 5 |
| LGPL, MIT, MPL-2.0, Zlib, Artistic-2.0 | 13 |
| Custom labels for Snes9x (6), FBNeo (4), Genesis Plus GX (3), MAME (4), PicoDrive (1), and "NonCommercial" (3) | 21 |

The counts were tabulated from the fetched file by two gatherers.
The wiki glosses the custom labels: Snes9x, FBNeo, and fMSX "custom non-commercial",
Genesis Plus GX "non-commercial use" ("License Types").
By the project's own words at least 17 rows are non-commercial (counted).
Every one of the 148 rows has "TBD" under "App Store Safe" (counted).
These are the project's labels and not checked facts: the file calls Gambatte GPL-2.0-or-later,
where the register closes it for showing no licence.

**A credited core is missing.**
DuckStation is first for the PlayStation 1 in the README's table and is credited under "Upstream Projects",
yet neither LICENSES.md nor the site's licences page has a row for it
(searched both for "duckstation" and "swanstation"; no hit); the wiki's page lists it as "GPL-3.0-only".
An unreleased entry moves the core to a fork owned by the project,
at a commit on that fork's default branch "as of 2026-03-20" (entry #3447).
[R1-40][s-duck] records, from a secondary source,
that DuckStation left the GPL on 1 September 2024 and has been under CC BY-NC-ND 4.0 since 13 September,
which forbids commercial use and the sharing of modified versions.
The fork answers the question of which terms apply.
GitHub's metadata for `provenance-emu/duckstation` shows a fork of `stenzek/duckstation`, last pushed 2026-03-23,
and the licence file on its default branch is headed "Attribution-NonCommercial-NoDerivatives 4.0 International"
(metadata and licence file only; the address is no link because the origin is closed).
So the branch carries the terms from after the change.
That the pinned commit is itself later than the change, and that the app's builds contain it, are inferences; if so,
a modified copy is distributed in an app with purchases against those terms (legal risk).

**The paid tier beside these cores.**
The store listing is free with three in-app purchases, sold by Joseph Mattiello under Apple's standard EULA,
which [R0-03][r003-stores] also records ([App Store listing][store]).
No page reconciles the purchases with the non-commercial cores, or the GPL cores with Apple's terms
(searched LICENSES.md, both licences pages, the README, the FAQ, and the App Store page for "commercial",
"subscription", and "Plus").
Nothing read says a non-commercial core is left out of the store build: only Apple II, Wii,
and CD-i are said to be absent from it, none of them through a core the project calls non-commercial.
The project's framing elsewhere is that payment buys sync and not emulation: "You never need to pay to play games"
(Plus page of the documentation).
Whether that meets a licence that bars commercial use is the open risk, and no permission from Snes9x,
whose licence requires consent for commercial use ([R1-51][s-snes9x]),
or from any other holder was found in the prose read.
One binary also joins GPL-2.0-only rows with GPL-3.0-or-later rows, which no page discusses (inference).

### Corrections to approved notes

- [R1-22][r122] says Provenance began in 2016.
  The README says so; the first commit is of 2013-08-07 and releases are listed from 2015.
- [R1-10][r110] and [R1-12][r112] say Provenance bundles more than 60 cores.
  That matches the README's licence paragraph; the generated inventory has 148 rows, and the README tables 45 systems.
- R1-10's date for 3.3.0, 2026-01-29, stands as the store's date; the GitHub release is of 2026-03-14.
- R1-12 says the README records each core's licence "in a separate table", which it had not read.
  The README holds no licence table; the table is LICENSES.md, read for this note.
- [R0-03][r003-stores] lists the App Store alone and names GPL-2.0-or-later and GPL-3.0-or-later cores.
  The README also offers an AltStore source and IPA files,
  and the inventory also holds GPL-2.0-only rows and rows the project calls non-commercial.
- [R1-18][r118] and [R1-23][r123] need no change.

### Not learnable from prose

A reading of the code would be needed for each of these.

- **The core contract.**
  What a wrapper has to implement, and how frames, sound, input, and states cross it.
- **Hosting.**
  Whether RetroArch runs whole inside the app, how its window, input, and sound are mapped,
  and how the thin host differs in practice.
- **Threads and pacing.**
  What drives the loop, behaviour on 120 Hz displays, and what the VSync switch does.
- **Audio.**
  The engine, buffer sizes, resampling, and how sound stays in step with video.
- **Video.**
  The filter pipeline's passes and scaling order, and how a libretro core's frame reaches the app's filters.
- **State and sync.**
  The state container, how the version label is stored, the cloud record layout, conflict handling,
  and the size limit on synced games.
- **Builds.**
  Which cores each build variant compiles in, and whether any non-commercial core is left out of the store build.
- **Tests.**
  Whether the repository holds any test of emulation.

## What works well

- **Metadata for each core drives the app.**
  Licence, holder, and JIT need sit in one file beside each core;
  the About screen and the licence inventory are generated from it,
  and the core picker's capability labels are derived from it
  ([README][readme], "License Attribution"; [changelog][changelog], Unreleased).
  That the interface's feature switches follow from it is an inference.
  CI checks that the inventory is complete.
- **JIT is declared, detected, and optional.**
  A core states its need, the app shows where JIT comes from,
  and the two 3DS cores fall back to an interpreter so that launch is always safe
  (changelog, Unreleased, "JIT Improvements").
  The PlayStation 2 core is the exception, shipped in the store build without a fallback (README, Sony table).
- **States are labelled and the limit is told plainly.**
  Recording the core's identity and version needs no knowledge of any core's format, the warning comes before the load,
  and the documentation tells users to keep battery saves ([mismatch page][w-mismatch]; [saves page][w-saves]).
- **Shared packages know nothing of their host.**
  App identity is passed in, so three apps share one fix ([shared-frameworks page][w-shared]).
- **A filter can follow system data.**
  An Auto mode picks the display filter from the emulated system's screen type, with an override for each game;
  the default is no filter ([shaders page][w-shaders]).
- **An existing skin format was adopted.**
  Reading another app's archives gave a ready catalogue, and the newer format keeps that by baking to the old one
  ([skins guide][w-skins]; [format page][w-skin2]).
- **tvOS is treated as its own target.**
  Sync is free there because storage can vanish, and missing files are fetched again at launch
  ([Plus page of the documentation][w-plus]; [Quick Continue page][w-qc]).

## What works poorly

- **The licence position is unresolved.**
  Cores the project calls non-commercial are in the app's inventory, the app is sold on the store with purchases,
  and nothing read says they are left out of the store build (that they ship there is an inference).
  Every "App Store Safe" cell is "TBD", DuckStation is credited but absent from the inventory,
  and the app's own licence is misdescribed in its documentation
  ([LICENSES.md][licenses]; [wiki's licences page][w-lic]; [licence file][licence]).
  The cause is bundling: the binary's terms are the strictest of 148 entries, whatever the app's licence says
  (inference).
- **Correctness is inherited and uneven.**
  The app publishes no test of emulation, and printed core versions trail upstream by years in places
  ([site's licences page][site-lic]).
  One N64 core's local changes are documented as a porting guide for later upstream updates
  ([changelog][changelog], entry #3517);
  that every native core carries such changes, and that this is why versions lag, is an inference.
- **States cannot be migrated.**
  Formats belong to the cores, so the only answer to a core update is a warning, and there is no rewind
  ([mismatch page][w-mismatch]; [fast-forward page][w-ff]).
- **Two families of core split many features.**
  Achievements and online play exist for RetroArch-based cores only;
  shaders and options have a RetroArch path and a native path; and a scaling setting did nothing on Dolphin, PPSSPP,
  and RetroArch cores until an unreleased fix
  ([achievements page][w-ra]; [multiplayer page][w-multi]; [in-game menu page][w-menu]; changelog, line 275).
- **The store build is a moving subset.**
  One system ships and cannot run, others are hidden at run time by a flag whose logic was once inverted,
  and the download is about 2.5 GB ([README][readme]; changelog, entry #2962; [lookup record][lookup]).
- **Documents, changelog, and release disagree.**
  Counts of systems, the owner of the beta, sideloading behaviour,
  and whether settings sync are each told two or three ways,
  the changelog has no section for 3.0.0 or for any release from 3.1.0 to 3.3.0,
  and the site describes unreleased features in the present tense.
- **One person carries the project.**
  82% of the top contributions, two release gaps of more than two years, and a library format broken at 2.0.0
  ([releases list][releases]; changelog, 2.0.0).

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Keep a component inventory as data, and fill it before shipping.**
  Recommended for [R4-13][roadmap] and [R4-12][roadmap]: one record for each third-party component with its licence,
  origin, version, commit, and eligibility for each store, a CI check that fails on a missing record or an empty field,
  and every published list generated from it.
  Provenance has the mechanism and an empty column.
- **Do not bundle third-party cores in a build that is sold or sits on a store.**
  Rustalgia writes its own cores under one licence ([ADR 0002][adr2]) with a store permission
  ([ADR 0003][adr3]), which avoids the mix found here.
  If [R2-10][roadmap] considers hosting libretro cores,
  the recommendation is to offer Rustalgia's cores to such hosts and not to ship other projects' cores,
  because one non-commercial or no-derivatives core sets the terms of the binary.
- **Design for no JIT first on Apple platforms.**
  Recommended for [R3-01][roadmap] and [R4-08][roadmap]: every system has an interpreter that the store build can ship,
  and a recompiler is a declared, detected, optional capability with a visible status.
  Provenance's one JIT-only system shows what the alternative looks like to a user.
- **Decide at build time what each channel contains.**
  Recommended for [R3-03][roadmap]: a system that a channel cannot carry is left out of that build,
  with the reason recorded in the same data that generates the documentation.
  Hiding at run time failed once here, and hand-written lists drifted.
- **Version the state format itself, and keep battery saves portable.**
  Recommended for [R2-08][roadmap] and [R2-11][roadmap]: a state records the core, its version,
  and a format version of its own, so that a harmless update can be told from a breaking one and migrated;
  battery saves stay in the plain formats other emulators read.
  Owning the cores makes this possible where Provenance can only warn.
- **Treat tvOS storage as a cache.**
  Recommended for [R3-12][roadmap] and [R3-02][roadmap]: the library can be rebuilt after a purge,
  saves are safe without payment, a controller-only interface and a home-screen row are the baseline,
  and any sync carries saves and states, not games or firmware files, which is where the legal risk above lies.
- **Give every system one path for options, filters, and scaling.**
  Recommended for [R2-10][roadmap] and [R3-10][roadmap], with filter defaults taken from system metadata.
  Release notes should describe what a release contains, not what the branch contains.
- **A reader session on Provenance is not recommended.**
  It would open the Swift glue and the Metal renderer, where the unknowns on the core contract, threading,
  and the audio and video paths sit.
  Against it: Rustalgia does not host other projects' C and C++ cores;
  the libretro contract can be read in full in open-tier RetroArch under [R1-63][s-retroarch];
  Metal back ends are already described from open code in [R1-37][s-panda] and [R1-44][s-ppsspp]; eight closed origins,
  the seven named above and FBNeo, sit in the same tree and would have to be steered around file by file;
  and the product lessons above needed no code.
  If skins or controller handling on Apple platforms are wanted later,
  the cheaper step is to evaluate the skin and controller packages as sources of their own under [ADR 0006][adr6].

## Open questions

- Which cores does the store build compile in, DuckStation and the non-commercial cores among them?
  Only the build configuration or a statement by the project would answer;
  the first needs the reader session that this note does not recommend.
- Which documented features are in the store's 3.3.0, and what frame rates and audio latency does the app reach?
  Only a run can answer; nothing is run before phase 5, and [R5-01][roadmap] is the nearest item.

## Sources

Every source below was read on 2026-12-01 by the evidence gatherers.
The writer fetched no source and worked from their reports alone; the fix pass fetched the disputed sources again
(research log).

Repository notes and files:

- [R0-03, "What GPL emulators do on the stores"][r003-stores] and ["Apple's App Store"][r003-apple];
  the surveys [R1-10][r110], [R1-12][r112], [R1-15][r115-reg], [R1-18][r118], [R1-22][r122], and [R1-23][r123];
  the studies [R1-32][s-mgba], [R1-34][s-melonds], [R1-37][s-panda], [R1-40][s-duck], [R1-43][s-play],
  [R1-44][s-ppsspp], [R1-51][s-snes9x], [R1-52][s-flycast], and [R1-54][s-mame].
- [Research guide][guide]; [research roadmap][roadmap]; [ADR 0002][adr2]; [ADR 0003][adr3]; [ADR 0006][adr6];
  [source register][register].
- Cited by later corrections: [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md)
  and [R2-14](../../topics/techniques/R2-14-debugging-and-tools.md).

Provenance's repository, at commit `4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4`:

- [README][readme]; [LICENSE.md][licence]; [LICENSES.md][licenses]; [CHANGELOG.md][changelog], 1,774 lines.
- The [releases list][releases], 30 entries from 1.3.2 of 2017-02-12 to the alpha of 2026-12-02 UTC,
  with the notes of 3.0.0, 3.1.0, 3.1.1, 3.2.0, 3.3.0, the alpha, and the newest engine tag; the [commit list][commits]
  (titles, dates, and counts); the tags and contributors lists; repository metadata.
- Not linked, because its origin is closed: `provenance-emu/duckstation`, the project's fork of DuckStation,
  default branch `master`, last pushed 2026-03-23; its licence file and GitHub's metadata only.

Provenance's documentation site, no revision shown:

- [Index][w-index]; [FAQ][w-faq], "Last updated: March 2026"; ["Open Source Licenses"][w-lic];
  ["Contributing"][w-contrib]; ["Shared Frameworks"][w-shared]; ["Supported Systems"][w-systems];
  ["Apple TV / tvOS Guide"][w-tvos]; ["App Store (Recommended)"][w-store]; ["Sideloading"][w-side];
  ["Advanced Installation FAQ"][w-advfaq]; ["Save State Version Mismatches"][w-mismatch].
- The pages on [saves][w-saves], [Quick Continue][w-qc], [fast forward][w-ff], [the in-game menu][w-menu],
  [shaders and filters][w-shaders], [skins][w-skins], [skin format 2.0][w-skin2], [multiplayer][w-multi],
  [achievements][w-ra], [controllers][w-ctl2], [performance][w-perf], [Provenance Plus][w-plus],
  and [troubleshooting][w-trouble].
- The [GameCube and Wii guide][w-gcw]: introduction, basics, and performance only.
- Not linked: `wiki.provenance-emu.com/platforms-and-performance/system-guides/3ds`,
  statements on maturity and devices only, because one section says where decryption keys are placed.

Other sources:

- Provenance's web site: [home page][site-home], for its count of systems; ["Plus"][site-plus];
  [licences page][site-lic].
- RetroAchievements documentation, [Emulator Support][ra-support], read on 2026-12-04, frontend list only.
- [App Store listing, "Provenance App"][store], US storefront, version 3.3.0;
  Apple's [lookup record][lookup] for the same listing (API output).

[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[register]: ../../../../.claude/hooks/source-register.txt
[r003-stores]: ../../topics/policy/R0-03-licence-strategy.md#what-gpl-emulators-do-on-the-stores
[r003-apple]: ../../topics/policy/R0-03-licence-strategy.md#apples-app-store
[r110]: ../../topics/systems/nintendo/R1-10-game-boy-family.md#frontends-and-mobile-apps
[r112]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#ports-cores-and-frontends
[r115-reg]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#register-re-checks
[r118]: ../../topics/systems/sony/R1-18-playstation-1-family.md#frontends-and-stores
[r122]: ../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#frontends-and-phone-apps
[r123]: ../../topics/systems/sega/R1-23-saturn-and-dreamcast-family.md#frontends-and-stores
[s-mgba]: ../nintendo/R1-32-mgba.md
[s-melonds]: ../nintendo/R1-34-melonds.md
[s-panda]: ../nintendo/R1-37-panda3ds.md
[s-retroarch]: R1-63-retroarch-and-libretro.md
[s-duck]: ../sony/R1-40-duckstation.md#history-and-maintenance
[s-play]: ../sony/R1-43-play.md
[s-ppsspp]: ../sony/R1-44-ppsspp.md
[s-snes9x]: ../nintendo/R1-51-snes9x.md
[s-flycast]: ../sega/R1-52-flycast.md
[s-mame]: R1-54-mame.md
[readme]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/README.md
[licence]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/LICENSE.md
[licenses]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/LICENSES.md
[changelog]: https://github.com/Provenance-Emu/Provenance/blob/4ebdfde8ae40bb2f4f97bc2988bd977ee4d783a4/CHANGELOG.md
[releases]: https://github.com/Provenance-Emu/Provenance/releases
[commits]: https://github.com/Provenance-Emu/Provenance/commits/develop
[w-index]: https://wiki.provenance-emu.com/llms.txt
[w-faq]: https://wiki.provenance-emu.com/faqs
[w-lic]: https://wiki.provenance-emu.com/legal/open-source-licenses
[w-contrib]: https://wiki.provenance-emu.com/help-and-community/contribute
[w-shared]: https://wiki.provenance-emu.com/help-and-community/contribute/shared-frameworks
[w-systems]: https://wiki.provenance-emu.com/platforms-and-performance/supported-systems
[w-tvos]: https://wiki.provenance-emu.com/platforms-and-performance/tvos-guide
[w-perf]: https://wiki.provenance-emu.com/platforms-and-performance/performance-optimization
[w-plus]: https://wiki.provenance-emu.com/platforms-and-performance/provenance-plus
[w-gcw]: https://wiki.provenance-emu.com/platforms-and-performance/system-guides/gamecube-wii
[w-store]: https://wiki.provenance-emu.com/getting-started/installing-provenance/app-store
[w-side]: https://wiki.provenance-emu.com/getting-started/installing-provenance/advanced/sideloading
[w-advfaq]: https://wiki.provenance-emu.com/advanced/faqs-advanced
[w-saves]: https://wiki.provenance-emu.com/using-provenance/saves
[w-mismatch]: https://wiki.provenance-emu.com/using-provenance/saves/save-state-version-mismatches
[w-qc]: https://wiki.provenance-emu.com/using-provenance/quick-continue
[w-ff]: https://wiki.provenance-emu.com/using-provenance/fast-forward
[w-menu]: https://wiki.provenance-emu.com/using-provenance/in-game-menu
[w-shaders]: https://wiki.provenance-emu.com/using-provenance/shaders-and-filters
[w-skins]: https://wiki.provenance-emu.com/using-provenance/skins-guide
[w-skin2]: https://wiki.provenance-emu.com/using-provenance/skins-guide/skin-format-2
[w-multi]: https://wiki.provenance-emu.com/using-provenance/multiplayer
[w-ra]: https://wiki.provenance-emu.com/using-provenance/retroachievements
[ra-support]: https://docs.retroachievements.org/general/emulator-support-and-issues.html
[w-ctl2]: https://wiki.provenance-emu.com/using-provenance/controllers-and-controls/controllers
[w-trouble]: https://wiki.provenance-emu.com/help-and-community/troubleshooting
[site-home]: https://provenance-emu.com/
[site-plus]: https://provenance-emu.com/plus/
[site-lic]: https://provenance-emu.com/licenses/
[store]: https://apps.apple.com/us/app/id1596862805
[lookup]: https://itunes.apple.com/lookup?id=1596862805&country=us
[r312-tv]: ../../topics/hosts/R3-12-other-hosts.md#televisions-apple-tv-android-tv-and-fire-tv
