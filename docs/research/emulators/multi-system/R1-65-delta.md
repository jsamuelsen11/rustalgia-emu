---
title: Delta
subject: Delta
roadmap_item: R1-65
status: approved
date: 2026-12-01
---

# Delta

## Contents

<!-- toc -->
- [Summary](#summary)
- [Scope](#scope)
- [Architecture](#architecture)
  - [What the prose can and cannot show](#what-the-prose-can-and-cannot-show)
  - [Parts and the core boundary](#parts-and-the-core-boundary)
  - [Cores and their versions](#cores-and-their-versions)
  - [Processor execution](#processor-execution)
  - [Video](#video)
  - [Audio](#audio)
  - [Save states](#save-states)
  - [Sync](#sync)
  - [Controller skins and input](#controller-skins-and-input)
  - [Multiplayer](#multiplayer)
  - [Host integration](#host-integration)
  - [Distribution and build variants](#distribution-and-build-variants)
  - [Tests and the quality process](#tests-and-the-quality-process)
  - [Store rules as a design constraint](#store-rules-as-a-design-constraint)
  - [Licence position](#licence-position)
  - [History and maintenance](#history-and-maintenance)
  - [Corrections to the surveys](#corrections-to-the-surveys)
  - [Not learnable from prose](#not-learnable-from-prose)
- [What works well](#what-works-well)
- [What works poorly](#what-works-poorly)
- [Implications for Rustalgia](#implications-for-rustalgia)
- [Open questions](#open-questions)
- [Sources](#sources)
<!-- tocstop -->

## Summary

Delta is an iOS app that plays seven consoles' games by wrapping seven existing emulators,
and has been on Apple's App Store since 17 April 2024.
This note asks what Delta teaches Rustalgia as an iOS app and as a store product, not as an emulator core.
It studies Delta from prose alone: no code of Delta, of its wrappers, or of the emulators they wrap was read.

The prose gives the layering, the features, the store constraints, the failure history, and the licence position.
It does not give the interface between app and cores, the emulation loop, the state format, or the sync protocol.
Those live in a framework and wrappers that show no licence and are closed to every session,
so the note recommends against a reader session; the owner decides.

Four points matter most to Rustalgia.
The app keeps its product features above one wrapper interface and credits accuracy to the cores it wraps;
its release notes are mostly about the app and seldom about emulation.
A core update in 2024 made every earlier Nintendo DS save state unloadable,
and the remedy was a second store app and a manual route through an in-game save.
The store shaped the shell: the recorded store changes concern the icon, payment links, age checks, beta channels,
and build variants, and commit titles suggest that dynamic recompilation survives only in beta builds (inference).
The licence position is unresolved in prose: an AGPL-3.0 shell, wrappers with no licence,
and two cores under non-commercial licences, which appear to share one app that sells a subscription (inference).

Statements on law and store policy in this note are findings, not legal advice.

## Scope

- **Version and date.**
  The store version is 2.0.2 of 2026-11-23 ([App Store lookup][lookup]; [release notes][rn]).
  Repository files are pinned to commit `8d768919b1fb6bf99ec2899b6e8e0146a8268637` of 2026-10-24,
  the head of the default branch, which is version 2.0; the published source trails the store (observed).
  Every source was read on 2026-12-01.
- **Kinds of source.**
  The [README][readme], [CONTRIBUTING][contributing], and [COPYING][copying] of `rileytestut/delta`;
  its lists of [releases][releases], [tags][tags], [branches][branches], [contributors][contributors],
  and [commits][commits], of which only titles, names, dates, and counts were read; the project's [FAQ site][f-home];
  the [App Store listing][as] and lookup record; [AltStore's site][alt]; Apple's [review guidelines][guidelines];
  the [melonDS releases list][mds-rel]; and [Wikipedia][wp].
  No issue, pull request, discussion, single commit, comparison, wiki page, or download was opened.
- **Licence, tier, and code.**
  The surveys record Delta's licence and tier
  ([R1-12][s-ds-ports]; [R1-11][s-gba]), and the [register][register] holds it as walled; this note builds on them.
  A walled emulator is read as prose only unless the owner starts a reader session ([ADR 0006][adr6]).
  None was started, so no source, build, script, or data file of Delta was read.
  Walled and closed prose was fetched through a filter that drops code blocks, and nothing is taken from a code example.
  Nothing was built or run; every result here is a published one.
- **Closed paths, not examined.**
  `rileytestut/deltacore`, `rileytestut/harmony`, and the eight wrappers `rileytestut/nesdeltacore`,
  `rileytestut/snesdeltacore`, `rileytestut/n64deltacore`, `rileytestut/gbcdeltacore`, `rileytestut/gbadeltacore`,
  `rileytestut/melondsdeltacore`, `rileytestut/dsdeltacore`, and `rileytestut/gpgxdeltacore`: none shows a licence.
  Only their README address was asked for, and only the last has a README, of one sentence; the others returned HTTP 404
  (research log).
  `rileytestut/roxas` has no README; its MIT licence file was read.
  `altstoreio/altstore` is not in the register, so only its README was read, and it is not linked:
  the guard blocked its commit list, so no commit fixes the text (research log).
- **Deliberately not examined.**
  In `rileytestut/delta`: every non-prose path, the `Docs` folder that CONTRIBUTING links, the wiki, the issues,
  the project board, the release assets, and the submodules.
  On the FAQ site: `using-delta/nintendo-ds/nintendo-ds-bios-files`, `getting-started/importing-games`,
  `using-delta/controller-skins/additional-skins`, `using-delta/cheat-codes`, and the site's query endpoint,
  which hold or lead to firmware, game, skin, or cheat material.
  `gba4iosapp.com`, which the register closes.
  Patreon, `faq.altstore.io`, and the four skin galleries the FAQ links were not opened.
  Skins, game artwork, cheat data, and the "DLC" of 2.0 are recorded as existing and no further.
- **Sections skipped under the hazard rule.**
  No open-tier code file was opened, so no line range was skipped.
  The FAQ's [online play page][f-online] names system files and server addresses in passing,
  and commit titles and some release notes carry internal names; none is recorded.
  Of BIOS files the note records only whether a system needs one from the user.
  A community skin tutorial, `noah978.gitbook.io/delta-docs/skins`,
  was read as prose by one gatherer and is marked secondary; neither the verifiers nor the fix pass opened it,
  so its statements were not re-checked here;
  [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins) later re-read it against its
  raw text.
  It is not linked: it is not in the register, and it carries configuration examples and skin downloads.
  The filter left the outline of its examples in the gatherer's copy; nothing was taken and the copy was deleted
  (research log).
- **Limits of the reading.**
  The gatherers' filtered copies of the release notes page lacked the bodies of 1.4 to 1.6.5,
  because the filter drops any line that carries code (research log).
  One gatherer read them in the Markdown form of the page, which the site's [index][f-index] links;
  two used the [GitHub release][releases] of 1.6 and the App Store's version history in its place.
  The fix pass fetched the page plainly; it carries every entry from 1.4 to 2.0.2,
  and the claims drawn from those entries were re-read there.
  A guard block stopped a listing of the repository's root, so whether the tree holds tests is not known.
  TechCrunch returned no article text; the icon complaint rests on the release notes and [R0-02][r002-take].
- **How the claims were checked.**
  The process is reported by those who ran it and no source shows it (research log).
  Four evidence gatherers fetched the pages one at a time and confirmed each quotation against the fetched text.
  This note was written from their reports alone, by a writer who fetched no source.
  Three independent verifiers who saw only the note then re-checked it,
  and a fix pass fetched each disputed source again and applied their findings.
  A claim with no marker rests on the original text; markers follow the [research guide][guide].
  A commit title says what a change was called, not what it does, so such claims are marked observed.

## Architecture

### What the prose can and cannot show

The README has one section, "Project Overview", on how the app is built; nothing else in prose describes the design.
The framework and all but one wrapper repository have no README, and the Genesis wrapper's is one sentence,
so nearly every statement about them comes from Delta's own ([README][readme]; research log).
The README is stale: it gives AltStore as the way to install, never says that Delta is now on the App Store,
states iOS 14.0 as the minimum where 2.0 needs 17.4, and lists Genesis as "(in beta)" (observed).

The [FAQ][f-home] is a user guide.
Its [release notes][rn] and the [App Store][as]'s version history are the only changelogs after 1.6;
the notes start at 1.4, the store's history at 1.5.1, and GitHub's releases stop at 1.6.
Several FAQ pages show a "last updated" age of two or three years (observed).
Commit titles fill gaps in dates and are used as observations only.

What only the code could show is gathered under ["Not learnable from prose"](#not-learnable-from-prose).

### Parts and the core boundary

The README names four layers: the app, a framework called DeltaCore, two shared frameworks,
and one "Delta Core" for each system ([README][readme], "Project Overview").

```mermaid
flowchart TB
    app["Delta app, AGPL-3.0: storyboards, view controllers, database logic"]
    dc["DeltaCore, no licence: emulation, skins, save states, cheats"]
    subgraph cores["One wrapper for each system, no licence"]
        nes["NES: Nestopia"]
        snes["SNES: Snes9x"]
        n64["Nintendo 64: Mupen64Plus"]
        gb["Game Boy: Gambatte"]
        gba["Game Boy Advance: VBA-M"]
        ds["Nintendo DS: melonDS"]
        gen["Genesis: Genesis Plus GX"]
    end
    harmony["Harmony, no licence: database sync"]
    roxas["Roxas, MIT: utilities"]
    cloud["Google Drive or Dropbox, in the user's account"]
    app --> dc
    dc --> cores
    app --> harmony
    harmony --> cloud
    app --> roxas
```

The diagram is drawn from the README and is not a map of the code.

**The app.**
The app repository holds what is specific to the app; the README's examples are storyboards, view controllers,
and database logic, and it describes the app as an ordinary sandboxed iOS application.

**DeltaCore.**
"DeltaCore serves as the 'middle-man' between the high-level app code and the specific emulation cores."
The README gives examples of what the framework provides: emulation, controller skins, save states, and cheat codes,
among others.
It expects reuse: "Other potential emulator apps will use this framework extensively."
The README does not describe a loop, input routing, audio, video, or timing.
That DeltaCore owns input and the audio and video path is an inference from those examples.

**The wrappers.**
"Each system in Delta is implemented as its own 'Delta Core',
which serves as a standard emulation API Delta can understand regardless of the underlying core."
The app mostly reaches a core through DeltaCore and not directly.
Modularity is given as an original aim:
"each 'Delta Core' has its own GitHub repo and is added as a submodule to the main Delta project".
The app therefore holds no emulation of its own (inference).

**Shared frameworks.**
Roxas is the author's utility framework for common iOS tasks.
Harmony is his sync framework: it "listens for changes to an app's persistent store,
then syncs any changes with a remote file service (such as Google Drive or Dropbox)".
The README calls both "private frameworks", though it links them as public repositories.

**Language and build.**
The app is written in Swift ([README][readme], badge and "Minimum Project Requirements").
[CONTRIBUTING][contributing] asks for "pure Swift, no C++ or Objective-C
(unless absolutely necessary)",
which implies that other languages exist where the cores are bridged (inference); no prose names the bridge.
The build steps have the signing team set first in a separate "Systems" workspace and then in the app's own
("Compilation Instructions"); that the cores are built in the first is an inference from its name.
Commit titles of 2025 and 2026 speak of the cores as dynamic frameworks with their own deployment targets
([commit list][commits]; observed), so they appear to be frameworks linked into one app process (inference).

**Adding a system.** No prose gives a procedure.
CONTRIBUTING accepts two kinds of change, experimental features and bug fixes, and neither is a new core.
From the README it would mean a new wrapper repository added as a submodule (inference).

### Cores and their versions

The README's "Features" list names one upstream emulator for each system; the tiers are the register's.

| System | Upstream named | Upstream tier | Rustalgia's note |
|---|---|---|---|
| NES | Nestopia | walled | [R1-15][s-nes] |
| SNES | Snes9x | closed | [R1-51][e-snes9x] |
| Nintendo 64 | Mupen64Plus | walled | [R1-16][s-n64] |
| Game Boy and Game Boy Color | Gambatte | closed | [R1-31][e-gambatte] |
| Game Boy Advance | VisualBoyAdvance-M | walled | [R1-11][s-gba] |
| Nintendo DS | melonDS | open | [R1-34][e-melonds] |
| Genesis (Mega Drive) | Genesis Plus GX | closed | [R1-22][s-sega] |

**Accuracy is delegated.**
The README's first feature line reads "Accurate, full speed emulation thanks to mature underlying emulator cores."
No prose read states an accuracy level, a test result, or a compatibility figure for any system
(searched: the README for "accura", "test", and "compat"; the FAQ pages under Sources for "compatib" and "performance").
Delta's accuracy for a system is therefore at most that of the upstream version it carries (inference).

**One version is stated.**
The [release notes][rn] for 1.6 name melonDS 0.9.5, and no prose read gives a version for any other core
(searched: the README, the release notes, the lookup record, and the commit titles for each core's name).
The same entry says the DS no longer needs BIOS files from the user.
The [melonDS releases list][mds-rel] dates 0.9.5 to 2022-11-03,
616 days before GitHub's release of Delta 1.6 on 2024-07-11
(calculated; the FAQ dates 1.6 to 10 July and the store to 12 July), and dates melonDS 1.0 to 2025-07-08.
No note from 1.7 on and no commit title after May 2024 mentions a newer melonDS.
As far as prose shows, 2.0.2 still carries a core of 2022, 503 days after melonDS 1.0 (calculated);
that no silent update happened is an inference.

**The other cores.**
The 1.7 notes list an "Updated N64 Core" and give no Mupen64Plus version;
a commit title shows the item was first named for its renderer (observed),
so it may be a renderer change alone (inference).
Gambatte's upstream repository was taken private ([register][register]),
so Delta's copy has no public upstream to follow (inference).
Since 2.0 a "Core Settings" screen lets users "View information about the various underlying emulator cores"
(release notes, 2.0); what it shows is not stated.

**Two Nintendo DS cores.**
Commit titles date a melonDS-based core to April 2020,
a change of the default core from DeSmuME to melonDS to January 2021, and the removal of the older core to July 2024,
with leftover references removed that September ([commit list][commits]; observed).
The older wrapper, `rileytestut/dsdeltacore`, is closed and has no README.

**A core can ship disabled.**
Commit titles date Genesis emulation to February 2021 and hide it from public builds until October 2026;
2.0 of 2026-10-22 made it public (release notes, 2.0; observed).
That is about five years and eight months behind a build flag (calculated); no reason is stated.

### Processor execution

No Delta prose mentions dynamic recompilation or interpreters
(searched: the README, CONTRIBUTING, the release notes, the FAQ pages under Sources, the lookup record,
and Wikipedia's article, for "JIT", "recompil", and "interpret").

Commit titles are the only trace ([commit list][commits]; observed).
They record recompiler support for the melonDS core in November 2020,
support for a recompiler enabled through AltStore in November 2021, its default turned off in June 2022,
and in February 2023 the option hidden and disabled outside beta builds.
A title of January 2021 lowers the DS fast-forward limit without a recompiler to 1.5 times.

So every public build, on every store, appears to run its cores interpreted,
and the recompiler appears to be a feature of beta builds alone, which reach users through AltStore (inference).
Apple's guideline 2.5.2 forbids an app to "download, install,
or execute code which introduces or changes features or functionality of the app"
([guidelines][guidelines], version of 2026-10-16);
it does not name recompilers, and that store apps cannot use one is from memory, as in [R1-12][s-ds-hosts].
One indirect sign of the cost: 1.6 raised DS fast forward to "3x
(A15 processor or later)", a ceiling tied to the host's processor ([releases][releases], 1.6).

### Video

**The Nintendo 64 renderer.**
A new OpenGL ES 3.0 renderer came as an experimental feature for patrons in 1.6.5 and became the default in 1.7,
which lets the user "switch back to OpenGL ES 2.0 on per-game basis" ([release notes][rn], 1.7).
Eight days later 1.7.1 turned the new renderer off by default for one named game, to stop crashes.
The app therefore carries at least one per-game default, a small compatibility table on the frontend side (inference).
[R1-16][s-n64-tech] records the same fallback.
The notes give crashes as the reason for that fallback and texture faults as the reason for the new renderer;
no prose ties the fallback to processor speed.

**The upstream's configuration is exposed.**
The FAQ says "Delta uses Mupen64Plus for N64 emulation"
and tells users to edit the core's own configuration file through the Files app to change resolution,
and to add texture packs to folders the core reads ([Customize Mupen64Plus][f-n64cfg]).
It names no graphics plugin.

**Other output.**
AirPlay sends a game to a television; for the DS the two screens can sit side by side or stacked there,
or the top screen alone can go to the television while the touch screen stays on the device (release notes, 1.5).
One running core thus feeds several output views (inference).
Fixes show the cost: freezes while using AirPlay (1.6.2), a white screen after locking the device (1.7),
and full-screen mode failing on a new iOS (2.0.2).
"Custom Filters" arrived in 2.0 as an experimental feature, with presets and import of user filters;
the filter format is not described.
A commit title of October 2024 names an opt-in Metal renderer (observed); no release note mentions it.
Nothing was found on integer scaling, frame pacing, or sync to the display's refresh
(searched: the release notes, the store history, the README, the [settings page][f-settings],
and commit titles for "render", "scal", and "filter").

### Audio

Prose shows policy and not mechanism.
A "Respect Silent Mode" setting dates from 1.4, and commit titles show its default turned off in two steps,
in 2024 and 2025 (observed).
Since 2.0 the user chooses between "Mix with Other Audio" and "Pause Other Audio" ([release notes][rn], 2.0).
Faults fixed include garbled audio (a title of 2020), delayed audio after fast forward (2016),
and "SNES audio crackling" (2.0).
No latency figure, resampling method, or account of how audio stays in step with video was found
(searched: the same texts as for video).

### Save states

**Three classes.**
A state is automatic, general, or locked: automatic ones are made periodically in the background,
general ones can be overwritten, and locked ones cannot until unlocked.
One state for each game can be set as the preview that a long press in the library shows and loads
([Save States][f-states]).
Quick save and quick load are actions for a controller button
([README][readme], "Features")
and, from 1.6, for a gesture made while holding the menu button ([releases][releases], 1.6).
The project ranks states below the game's own saves:
"It's always recommended to use in-game saves as they are more reliable than save states" (Save States).

**The break of 1.6.**
"Delta 1.6 updated the melonDS core to 0.9.5, which unfortunately breaks compatibility with previous save states"
([Incompatible Save States][f-incompat]).
The store note warned users to save in the game before updating ([App Store][as], version history, 1.6).
The app does not convert old states.
The documented route is manual: export the state from a screen of incompatible states, install a separate app,
Delta Legacy, import and load the state there, save in the game, and carry that save file back.
Two gatherers counted 17 steps; a third's copy of the page ended at step 13 (research log).
The older core was later removed from the app
(commit title of July 2024; observed), so only Delta Legacy loads those states (inference).

**How a mismatch is detected.**
Commit titles show states tagged with the core that made them from April 2020,
and the core's version stored with each state from June 2024 (observed).
Detection therefore rests on recorded identity and version,
and the app hides old files without deleting them (inference).

**The format.** No prose describes it.
1.6 added export of states "to import into other emulators"
([releases][releases], 1.6),
which implies that a state file is the wrapped core's own format and not a container of Delta's (inference).
Whether Nintendo 64 states survived the core update of 1.7 is not stated.
Rewind was not found (searched: the release notes, the store history, the README, and commit titles for "rewind").

**Modes that restrict states.**
RetroAchievements' Hardcore mode "disables loading save states and using cheats"
([release notes][rn], 2.0), and online play disables pausing, as ["Multiplayer"](#multiplayer) records.

### Sync

**What it covers.**
The README lists "games, game saves, save states, cheats, controller skins, and controller mappings",
with version histories that the user can view and restore ([README][readme], "Features").
Release 2.0 adds favourites ([release notes][rn], 2.0).
The services are Google Drive and Dropbox.

**Where the data sits.**
"Delta files are not visible in Google Drive.
They are visible in Dropbox, but they are not intended to be edited as this may cause data loss" ([Delta Sync][f-sync]).
The remote copy is thus the app's private layout and not a folder of saves for the user (inference).
Sync data goes to the user's own Google Drive or Dropbox account,
so sync appears to need no server of the project's (inference); the store's privacy label is "Data Not Collected"
([App Store][as]; observed).

**Conflicts.**
Cheat and skin conflicts are resolved automatically,
and a hash of each game save is synced "to prevent redundant uploads" (App Store, version history, 1.5.1).
Conflicts on saves and states are left to the user through a version picker (inference);
how a conflict is detected is not stated.

**Recorded faults.**
The notes for 1.5 list sync fixes: a database error above 1,000 games, false mass conflicts after signing out and in,
a skipped seeding step "potentially overwriting local data with old remote data",
and "accidentally deleting Games directory during sync in rare circumstances"
(release notes, 1.5; App Store, version history, 1.5.1).
Commit titles of August 2023 add repair of corrupted links between games, saves, and states (observed).
Each is a fault of links, seeding, or identity,
as would follow from mirroring a relational database record by record onto a file store (inference).

**A legal risk, recorded as a finding.**
Sync uploads the user's game files to a third-party cloud account.
A commit title of 2019 improves the message shown when Dropbox blocks a game download over copyright (observed),
so the storage service itself appears to refuse some files (inference).

### Controller skins and input

**Skins are data.**
Default skins ship for every system and orientation, users import others,
and a skin is chosen for each system and orientation ([Controller Skins][f-skins]).
A commit title of February 2020 adds a skin for each game (observed);
1.7 moved that choice into per-game settings and added a skin for use while a game controller is connected
([release notes][rn], 1.7).

The format's only description is the community tutorial that the FAQ recommends
(secondary; `noah978.gitbook.io/delta-docs/skins`, not linked, as Scope explains).
One gatherer read it, and [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins)
re-read it against its raw text; the six statements below agree with both.
By it, a skin is an archive of images and one description file.
The file declares the system and a set of representations keyed by device, display type, and orientation.
Each representation gives its images, a mapping size, button items with touch areas and one or more inputs,
and the placement of the game's screens, each of which can be a cropped part of the core's output frame.
A DS skin places the two screens independently in that way (inference).
The tutorial warns that properties may change.

**New device shapes were met with new representations.** iPad and split-view skins, AirPlay skins,
skins shown while a controller is connected, animated buttons,
and skins for each pose of a folding phone arrived between 2022 and 2026
([releases][releases], 1.6; release notes, 1.7 and 2.0; commit titles, observed).
Skins can declare fallback traits: 1.6.1 "Supports using iPhone skins on iPad",
and 1.6.2 "Fixed crash when loading certain skins with fallback traits"
([release notes][rn], read again on 2026-12-04; [App Store][as], version history);
that the traits are what let an iPhone skin run on an iPad is an inference.
One gallery the FAQ links describes itself as serving Delta and two other iOS emulators
(observed in the link text),
so the format works as an interchange format on iOS (inference); Provenance reads Delta's skin archives,
so Delta skins work unchanged there ([R1-66](R1-66-provenance.md#skins-controllers-and-play-with-others)).

**Other input.**
The app supports PS4, PS5, Xbox, and MFi controllers and keyboards, with mappings for each system and controller
([README][readme], "Features").
Hold Buttons keeps chosen buttons pressed ([Hold Buttons][f-hold]).
Fast forward "will vary by system" ([Fast Forward][f-ff]); 2.0 made its speed selectable for each system and game.
Host hardware maps to console hardware: the microphone for the DS, the gyroscope for one Game Boy Advance game, and,
since 2.0, folding a phone puts a DS game to sleep.

### Multiplayer

Local play for NES, SNES, and Nintendo 64 takes up to four players and came from an outside contributor
([release notes][rn], 1.5).
No link-cable play for the Game Boy systems and no local wireless for the DS was found
(searched: the same texts and commit titles for "link", "multiplayer", and "wireless").
The [branch list][branches] holds one branch named for DS wireless work in progress (observed);
nothing shows that it shipped.

Online play is for the DS alone: "Delta uses community-hosted Nintendo WFC servers to connect you with other players"
([Online Multiplayer][f-online]).
It was an experimental feature for patrons in 1.6.5 and general in 1.7.
The user picks one of three default servers or a custom DNS address (release notes, 1.7).
The FAQ page places the choice under the DS core's settings,
and the 2.0 notes move online play to the top level of settings.
During a session pausing "& other functionality" is disabled,
and the app stays connected for up to 30 seconds in the background (release notes, 1.7).
Two devices on one network "may not be able to connect to each other" (Online Multiplayer).

Nothing describes a netplay layer of Delta's own: the game speaks its original protocol to a replacement service
(inference).
The app ships default addresses of third-party replacements for a maker's online service
(release notes, 1.6.5 and 1.7; that the maker's own service has ended is from memory);
guideline 5.2.2 asks that an app using a third-party service be "specifically permitted to do so"
([guidelines][guidelines]), and no statement of permission was found (searched: the online page).
[R1-12][s-ds-legal] found no claim against it.
This is recorded as a legal risk.

### Host integration

Release 1.6 brought full iPad support with several windows, an optional pause when the user switches windows,
Handoff between devices, and Apple Silicon Macs ([releases][releases], 1.6).
Later notes fix controllers on visionOS and macOS, and 2.0 opens a game in a new window on iPad.
A fix in 1.7 for quitting every game when several scenes are open suggests
that more than one game can be live in one process (inference).
Emulation pauses and resumes when the user switches between foreground apps with Stage Manager
([release notes][rn], 1.7, dated by [`R3-02`][r302-fix]).
No release note says that emulation continues in the background beyond the 30 seconds of online play,
but commit titles of October 2024 and March 2025 speak of games running in the background during multiplayer sessions
(observed; searched: the notes and the commit titles for "background").
Each iOS release has needed work: the notes for 1.4.2, 1.6.3, 1.7.3, and 2.0 each adapt to a new one (observed).

### Distribution and build variants

**Two routes.**
The app is free on the App Store and, inside the European Union, on AltStore PAL
([Get Delta][f-get]; the price is from the [lookup][lookup]);
the FAQ still says "Outside EU", but by 2026-12-04 the listing was on EU storefronts too ([`R3-03`][r303-fix]).
[AltStore's site][alt] now says PAL is "Available only in the European Union, Japan, & Brazil",
so the FAQ page is the older statement (inference); [R0-03][r003-alt] records the same.
A sideloaded build through AltStore Classic needs a refresh "at least once every 7 days"
([README][readme], "Installation").

**Variants.**
Commit titles and notes name four build kinds: App Store, PAL, beta, and Delta Legacy
([commit list][commits]; [release notes][rn], 1.6.4 and 1.7.1; observed).
They differ in the shell: the store build gets no beta, "Because beta apps are not allowed on the App Store"
([Access Patreon Benefits][f-patreon]);
a purchase-link entitlement exists in the store build alone (1.7);
and the Patreon link flow is for the United States store alone (1.6.5, 1.7.2).
No evidence shows a difference in emulation between public builds.

**The source trails the binary.**
The newest commit is the version change to 2.0 of 2026-10-24, GitHub's releases stop at 1.6, no tag exists for 2.0,
and the store has carried 2.0.2 since 2026-11-23
([commit list][commits]; [releases][releases]; [tags][tags]; [lookup][lookup]).
On the day of reading the published source was about five weeks and at least one release behind (inference).

### Tests and the quality process

**No published test or result.**
No test suite, continuous integration, or accuracy result is mentioned in any prose read
(searched: the README's three badges, CONTRIBUTING, the releases, the release notes, the FAQ pages under Sources,
and 1,267 commit titles for "unit test", "tests", and "CI").
The FAQ has no compatibility list, and its [troubleshooting page][f-trouble] attributes a failing game to the file.

**Testing is manual.**
"Make sure your changes work as expected on different devices and iOS versions"
([CONTRIBUTING][contributing], "Extensively test your changes").

**A staged channel takes the place of a harness.**
"All features added by third-party contributors will be considered experimental at first,
and are disabled by default unless specifically enabled by the user" (CONTRIBUTING, "How to Contribute").
Such features live in the beta until the team graduates them.
The beta is reached through AltStore after linking a Patreon account ([Access Patreon Benefits][f-patreon]).
DS online play, the Nintendo 64 renderer, screenshots, and RetroAchievements each took that path,
with three to twenty-one months as an experimental feature (calculated from commit titles and the [release notes][rn]).
Commit titles make two of them, the renderer and online play, the default in beta builds first (observed).
A commit title of October 2026 adds a remote flag to turn one interface feature off,
and one of December 2024 lets external purchases be disabled remotely (observed);
a store build cannot be replaced quickly, so the project ships a switch (inference).

### Store rules as a design constraint

**What Apple allows.**
Guideline 4.7 says "retro game console and PC emulator apps can offer to download games",
and makes the developer "responsible for all such software offered in your app"
([guidelines][guidelines], version of 2026-10-16).
Guidelines 4.7.4 and 4.7.5 add an index and an age mechanism for software an app offers.
Wikipedia attributes the change of 2024 to pressure from the European Union's Digital Markets Act
([Wikipedia][wp]; secondary).

**What Delta offers.**
Delta offers no games: "Unfortunately we are not able to distribute games from Delta directly"
([troubleshooting page][f-trouble]).
It does offer other content: the "DLC" of 2.0, a button that downloads more skins (2.0.2), a cheat database,
and an artwork database ([release notes][rn]; [README][readme]; existence only).
That is content "offered in your app" in the guideline's sense (inference),
and [R1-11][s-gba-legal] already records the "DLC" as a risk beyond emulation.

**What changed for review.**
The recorded changes concern the shell.
The icon changed twice in 2024: "Updated app icon to avoid legal trouble with Adobe" (1.5.4),
then a "Brand new legally-compliant app icon" (1.6); [R0-02][r002-take] has the press account.
The first enforcement against the store build was thus a trade-mark complaint from outside the games industry,
a month after launch (inference).
Commit titles show Patreon links hidden for store builds in July 2024, one "to appease App Review",
and later an external purchase link, in-app subscription tiers, a warning screen,
a disclosure sheet in the European Union, and an age check before the Patreon button (observed).
A title of June 2023 says private interface use was obfuscated to pass TestFlight review (observed);
nothing read says whether that remains, and it is recorded as a risk of removal.
No note mentions a rejection or a removal (searched: releases and notes for "review", "reject", and "Apple").

**Nintendo.**
No Delta source read states any contact from Nintendo
(searched: the README, CONTRIBUTING, the notes, and the FAQ pages for "cease", "takedown", and "DMCA").
The store text says Delta "is in no way affiliated with Nintendo" ([lookup][lookup]),
while the FAQ's home page calls it "your favorite Nintendo emulator" ([FAQ][f-home]).

### Licence position

**What is stated.**
"The Delta codebase is distributed under the AGPLv3 license" ([README][readme], "Licensing"; emphasis dropped).
[COPYING][copying] is the unmodified licence text with no added permission and no mention of a store or a core
(searched for "delta", "altstore", "app store", "apple", and "non-commercial").
A commit title of April 2024 speaks of clarifying the licensing for App Store use,
one of March 2025 of clarifying GPLv3 conditions outside the App Store,
and one of April 2025 adds the COPYING file (observed); where the clarifying text lives was not found.
The README gives no licence for any core and no account of how their licences combine.
[CONTRIBUTING][contributing] is silent on the terms of contributions
(searched for "licen", "CLA", "agreement", and "copyright").

The findings below are inferences from those statements.

- **The open label covers the shell alone.**
  The framework and the wrappers are published without a licence, so by default only their author may copy them.
  A third party cannot lawfully rebuild and redistribute the whole app, though the README gives build steps.
- **Non-commercial cores sit in an app that sells.**
  Snes9x and Genesis Plus GX are closed in the [register][register] for their non-commercial licences.
  Delta links them into one binary with an AGPL shell and GPL cores,
  and since 1.6.5 that binary carries patron features and a subscription.
  No source read states permission from either upstream ([R1-51][e-snes9x] studies Snes9x's terms).
- **The store terms say nothing of the licence.**
  The listing's only stated terms are a link to [AltStore's terms page][alt-terms], which covers purchases alone.
  GPL and AGPL code thus reaches users under Apple's terms with no stated exception,
  the conflict that [R0-03][r003-apple] describes; [R0-03][r003-stores] found no complaint.
- **Contributions enter with no agreement.**
  The more outside code the shell holds, the less freely its owner can grant a store permission.
  The AltStore README, by contrast, says its dependencies force AGPL-3.0 and grants free use of the author's own code
  (`altstoreio/altstore`, README; not linked, as Scope explains).

### History and maintenance

Delta calls itself "the spiritual successor to GBA4iOS" ([README][readme]).
The repository dates from March 2015 (observed).
The README says the app was developed "under the impression Apple would allow it into the App Store",
that "Apple later changed their minds", and that this led the author to create AltStore.
Release 1.0 is dated 2019-09-28 ([releases][releases]) and the store launch 2024-04-17 ([lookup][lookup]).
The listing has 28,434 ratings averaging 4.76 (lookup; observed).

The [team page][f-team] lists a developer and an operations lead.
Of 12 accounts in the [contributors list][contributors], one holds 1,171 of 1,257 commits, 93 per cent (calculated);
the wrappers and the framework have the same single maintainer (inference).
[AltStore's site][alt] names AltStore LLC as the owner of Delta, while the store seller is an individual (observed).
Funding is a Patreon campaign whose benefits are experimental features, icons, and the beta
([Access Patreon Benefits][f-patreon]); no price or revenue figure was read.

### Corrections to the surveys

The scout listed four survey statements to check against today's evidence.

- [R1-12][s-ds-ports] says the README reports that Apple "had earlier refused" Delta.
  The README says Apple "later changed their minds"; it states no refusal and never says Delta reached the App Store.
- [R1-15][s-nes-front] cites Wikipedia for Nestopia and Snes9x; the [README][readme] itself names both.
  [Wikipedia][wp]'s table now also lists the GameCube, which no Delta source supports.
- [R1-22][s-sega-front] reads 2.0 as plain Genesis support.
  That stands: the notes and a commit title of 2026-10-13 confirm it, and the README's "(in beta)" is stale.
- [R0-03][r003-stores]'s table gives "Delta's own terms of use" as the listing's licence term.
  That page holds purchase terms alone ([terms page][alt-terms]), so the listing states no licence term.

### Not learnable from prose

A reading of the code would be needed for each of these, and for most of them the code is closed to every session.

- **The core interface.**
  What a wrapper has to implement, and in what terms frames, samples, input, and state cross the boundary.
- **The loop.**
  Its owner, threading, frame pacing, how fast forward is driven, and how audio and video stay in step.
- **Isolation.**
  Whether upstream globals limit the app to one instance of a core, which Delta Legacy only suggests,
  and how far each wrapper's copy differs from its upstream.
- **Execution.**
  Which processor core each upstream runs under Delta, and whether any public build enables a recompiler.
- **State and sync.**
  The state container, the interval and retention of automatic states, the remote record layout,
  and how versions and conflicts are detected.
- **Video and audio.**
  The API each core draws with beyond the Nintendo 64's, how filters are applied, buffer sizes, and resampling.
- **Skins.**
  The format's authoritative definition; only a community tutorial describes it.
- **Versions, tests, and licence.**
  The version of six of seven cores, whether the tree holds tests, the text of the App Store licence clarification,
  and whether either non-commercial upstream gave permission.

## What works well

- **Product features sit above one wrapper interface.**
  Skins, save states, and cheats reach each system through DeltaCore
  ([README][readme], "Project Overview"),
  and Genesis went public with skins, cheats, and achievements ([release notes][rn], 2.0).
  The sharing is not complete: commit titles of March 2026 add cheats and achievements for Genesis as separate work,
  and achievements came to three systems first (release notes, 1.7; observed).
  That sync and fast forward are shared in the same way,
  and that the layering is why a team of two or three keeps seven systems, are inferences.
- **A touch layout is a data file with device traits and fallbacks.**
  New device shapes needed new representations and not a new interface, outsiders ship skins,
  and other iOS emulators read the format
  ([Controller Skins][f-skins]; the community tutorial, secondary,
  re-read in [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins);
  the last point is an inference).
- **States have classes with different overwrite rules.**
  Automatic states are a class apart from the user's own, and a locked state cannot be overwritten
  ([Save States][f-states]); that an automatic state never replaces a deliberate one is an inference.
- **A core upgrade hid old states and did not delete them.**
  States carry the core's identity and version, by commit titles (observed),
  and a legacy app gave a route out through the in-game save ([Incompatible Save States][f-incompat]).
- **Risky changes pass through a staged channel.**
  A feature is experimental and off by default, then general ([CONTRIBUTING][contributing]).
  Two features were made the default in the beta first, the Nintendo 64 renderer kept a per-game fallback,
  and a remote flag exists for one unrelated interface feature (commit titles, observed; release notes, 1.7 and 1.7.1).
  The project says beta apps are not allowed on the App Store
  ([Access Patreon Benefits][f-patreon]),
  so AltStore became the beta channel, with experimental features alone in the store build (inference).
- **Sync uses storage the user owns.**
  Sync appears to need no server of the project's (inference),
  the store's privacy label declares that no data is collected, and the user can restore earlier versions
  ([README][readme], "Features"; [App Store][as], privacy label).

## What works poorly

- **A core update stranded users' save states.**
  The 1.6 move to melonDS 0.9.5 made every earlier DS state unloadable,
  and the remedy is a second store app and a manual route of many steps ([Incompatible Save States][f-incompat]).
  The cause is a state in the upstream's format with no loader across versions (inference).
- **Core versions are unpublished, and the one stated is old.**
  The one stated version is melonDS 0.9.5 of 2022, named for 1.6 of 2024; no later note names a newer one,
  so 2.0.2 of 2026 appears to carry it still ([release notes][rn]; [melonDS releases][mds-rel]; inference).
  The causes are the cost of the break above and one maintainer for every wrapper (inference).
- **No test, result, or compatibility list is mentioned in any prose read.**
  Whether the tree holds tests is not known.
  Accuracy is treated as the upstream's work
  ([README][readme], "Features"), so a fault in a wrapper would be found by patrons and not by a harness (inference).
- **Sync has a record of faults that could lose data.**
  The 1.5 notes list fixes for faults that could delete the games folder "in rare circumstances"
  and "potentially" overwrite local data with old remote data (release notes, 1.5).
  The design that produced them remains: record-level mirroring of a database onto two commercial file services,
  one of which has blocked a game download over copyright (inference; commit title of 2019, observed).
- **The licence layering is unresolved.**
  An AGPL shell, wrappers with no licence, two non-commercial cores, and paid features share one binary (inference),
  and no prose reconciles them ([README][readme]; [COPYING][copying]; [register][register]).
- **The app depends on one platform's policy and one developer.**
  Release 1.0 shipped outside the store in 2019 and the store listing came in 2024
  ([releases][releases]; [lookup][lookup]); the README says Apple "later changed their minds".
  Betas and payment links differ by storefront
  ([Access Patreon Benefits][f-patreon]; release notes, 1.6.5 and 1.7.2),
  and 93 per cent of commits are one person's ([contributors list][contributors]; calculated).
- **Documentation and source trail the product.**
  The README is stale on installation, on the minimum iOS, and on Genesis; GitHub's releases stop at 1.6;
  and the source was a release behind the store on the day of reading (observed).

## Implications for Rustalgia

Each recommendation is tied to the findings above.
The owner decides.

- **Own and version the save-state format, and plan the first break before the first release.**
  Recommended for [R2-08][roadmap]: every state records the core, its version, and a format version;
  a mismatch hides a state and never deletes it; and a loader for the previous format ships with each change.
  Delta's classes of state, with the in-game save as the durable record, are worth keeping.
  Delta's break appears to have come from an upstream format it did not control (inference),
  which Rustalgia's own cores avoid.
- **Give every layer a licence statement.**
  Rustalgia's code has one licence and a store permission
  ([ADR 0002][adr2]; [ADR 0003][adr3]), and contributions come in on that licence ([ADR 0004][adr4]).
  Delta shows what the lack costs: a shell that nobody else can lawfully rebuild and redistribute
  as the whole app (inference), and a binary whose terms no prose reconciles.
  Recommended: no crate, wrapper, or bundled component without a licence file, checked in CI.
- **Plan for interpreters at full speed on iOS, and treat a recompiler as optional for each channel.**
  Delta's commit titles show the recompiler option hidden and disabled outside beta builds (observed),
  so it appears to be a beta feature alone (inference).
  [R3-01][roadmap] and [R5-07][roadmap] settle what is possible; this study cannot.
- **Keep the store shell clean from the first day, and build variants from one tree.**
  Recommended for [R3-03][roadmap]: an original name and icon, as [R0-02][r002-name] already advises;
  no private interfaces; no games offered; payment and link flows kept apart for each storefront; and a store build,
  a marketplace build, and a beta as flags of one codebase.
  Each content service added, such as skins, cheats, achievements, or online servers,
  brings a store duty and a rights question.
- **Describe touch layouts as data.**
  The choice is between Rustalgia's own format and reading Delta's.
  Recommended for [R2-13][roadmap] and [R3-02][roadmap]: a declarative format of Rustalgia's own,
  with device traits and fallbacks, and import of Delta skins considered later from public documentation alone.
  Delta's format is defined by a closed framework and described only by a tutorial that says it may change
  (secondary; re-read in [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md#touch-layouts-and-skins)).
- **Publish what Delta does not.**
  Recommended for [R2-15][roadmap] and [R5-05][roadmap]:
  each release names the version of every component and carries its test results.
  A staged channel with experimental flags and a per-game override that is visible data is cheap and worth having,
  and it is no substitute for a harness.
- **If sync is built, sync versioned files and never a library.**
  Delta's fault list argues for content-addressed files with visible history,
  for tests of first sync and of signing out and in before anything else,
  and for a rule that sync never deletes a library folder.
  Recommended: games and firmware are never uploaded.
  Delta disables pausing during online play and loading states and cheats in Hardcore mode.
  Recommended for [R2-09][roadmap]: one session switch for whatever a mode has to disable, serving both.
- **A reader session is not recommended.**
  All four gatherers judged it of low value (research log).
  A reader could open only the AGPL shell: interface code, database glue, and settings.
  The core interface, the loop, state handling,
  and sync sit in repositories that show no licence and are closed to every session.
  The prose already gives the layering, the features, the store constraints, and the failure history.
  If the owner later chooses a Swift shell for iOS ([R4-02][roadmap]),
  a request to the author to license DeltaCore would yield more than reading the shell (inference).

## Open questions

- Does any public build of Delta use a recompiler, and what speed do interpreted cores reach on a phone?
  Only a run can answer; nothing is run before phase 5, and [R5-07][roadmap] is the nearest item.
- Which core versions does 2.0.2 carry?
  The "Core Settings" screen shows information about the cores
  (release notes, 2.0) and may show versions, so a run in phase 5 could answer it.
- How does the project reconcile the AGPL shell, the unlicensed wrappers, and the non-commercial cores?
  No published text says; a statement by the project would answer it, and [R3-03][roadmap] can record one if it appears.

## Sources

Every source below was read on 2026-12-01 by the evidence gatherers.
The writer fetched no source and worked from their reports alone;
the fix pass fetched the disputed sources again the same day (research log).

Repository notes and files:

- [R0-02][r002]; [R0-03][r003]; [R1-11][s-gba]; [R1-12][s-ds]; [R1-15][s-nes]; [R1-16][s-n64]; [R1-22][s-sega];
  [R1-31][e-gambatte]; [R1-34][e-melonds]; [R1-51][e-snes9x]; [research guide][guide]; [research roadmap][roadmap];
  [ADR 0002][adr2]; [ADR 0003][adr3]; [ADR 0004][adr4]; [ADR 0006][adr6]; [source register][register].
- Cited by later corrections: [R1-66](R1-66-provenance.md)
  and [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md).

Delta's repository, at commit `8d768919b1fb6bf99ec2899b6e8e0146a8268637`:

- [README][readme]; [COPYING][copying]; [CONTRIBUTING][contributing].
- The [commit list][commits] (1,267 titles, 2015 to 2026-10-24); the [releases list][releases]
  (11 entries, 1.0 of 2019-09-28 to 1.6 of 2024-07-11);
  the [tags][tags], [branches][branches], and [contributors][contributors] lists, as they stood on the day of reading.
- Not linked, because closed or unregistered: the one-sentence README of `rileytestut/gpgxdeltacore`;
  the MIT licence file of `rileytestut/roxas`; the README of `altstoreio/altstore`, default branch, no commit fixed.

Delta FAQ, pages with no revision shown:

- [Home][f-home]; [index][f-index]; [Release Notes][rn], latest entry 2.0.2 of 2026-11-23,
  read again on 2026-12-04 for 1.6.1 and 1.6.2; [Get Delta][f-get]; [Settings][f-settings];
  [Access Patreon Benefits][f-patreon]; [Troubleshooting][f-trouble]; [Team][f-team].
- [Save States][f-states]; [Incompatible Save States][f-incompat]; [Delta Sync][f-sync]; [Controller Skins][f-skins];
  [Hold Buttons][f-hold]; [Fast Forward][f-ff]; [Online Multiplayer][f-online]; [Customize Mupen64Plus][f-n64cfg].

Other sources:

- [App Store, Delta][as], description and version history, 2.0.2; the [lookup record][lookup] for the same app.
- [AltStore][alt], home page, undated; [AltStore terms][alt-terms], "Last updated Dec 3, 2024".
- Apple, [App Review Guidelines][guidelines], "Last Updated: October 16, 2026": 2.5.2, 4.7, 4.7.4, 4.7.5, and 5.2.2.
- [melonDS releases list][mds-rel], dates of 0.9.5 and 1.0.
- Wikipedia, ["Delta (emulator)"][wp], revision 1388601047 of 2026-11-29; one gatherer read revision 1381633316.
- Not linked: the community skin tutorial `noah978.gitbook.io/delta-docs/skins`, undated
  (secondary; read by one gatherer, and re-read against its raw text for
  [R2-13](../../topics/techniques/R2-13-input-and-peripherals.md)).

[r002]: ../../topics/policy/R0-02-legal-baseline.md
[r002-take]: ../../topics/policy/R0-02-legal-baseline.md#takedown-and-enforcement-history
[r002-name]: ../../topics/policy/R0-02-legal-baseline.md#14-name-the-project-without-a-makers-mark-and-describe-systems-in-plain-words
[r003]: ../../topics/policy/R0-03-licence-strategy.md
[r003-apple]: ../../topics/policy/R0-03-licence-strategy.md#apples-app-store
[r003-alt]: ../../topics/policy/R0-03-licence-strategy.md#apple-outside-the-app-store
[r003-stores]: ../../topics/policy/R0-03-licence-strategy.md#what-gpl-emulators-do-on-the-stores
[s-gba]: ../../topics/systems/nintendo/R1-11-game-boy-advance-family.md
[s-gba-legal]: ../../topics/systems/nintendo/R1-11-game-boy-advance-family.md#legal-exposure
[s-ds]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md
[s-ds-ports]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#ports-cores-and-frontends
[s-ds-hosts]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#host-platforms
[s-ds-legal]: ../../topics/systems/nintendo/R1-12-nintendo-ds-family.md#legal-exposure
[s-nes]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md
[s-nes-front]: ../../topics/systems/nintendo/R1-15-nes-and-snes-family.md#frontends-mobile-and-web
[s-n64]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md
[s-n64-tech]: ../../topics/systems/nintendo/R1-16-nintendo-64-family.md#techniques-across-the-family
[s-sega]: ../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md
[s-sega-front]: ../../topics/systems/sega/R1-22-sega-8-and-16-bit-family.md#frontends-and-phone-apps
[e-gambatte]: ../nintendo/R1-31-gambatte.md
[e-melonds]: ../nintendo/R1-34-melonds.md
[e-snes9x]: ../nintendo/R1-51-snes9x.md
[guide]: ../../README.md#claim-status
[roadmap]: ../../../roadmap/research.md
[adr2]: ../../../adr/0002-license-under-gpl-3-0-or-later.md
[adr3]: ../../../adr/0003-permit-conveying-through-app-stores.md
[adr4]: ../../../adr/0004-take-contributions-on-the-outbound-licence.md
[adr6]: ../../../adr/0006-read-sources-by-tier-under-a-compatibility-test.md
[register]: ../../../../.claude/hooks/source-register.txt
[readme]: https://github.com/rileytestut/Delta/blob/8d768919b1fb6bf99ec2899b6e8e0146a8268637/README.md
[copying]: https://github.com/rileytestut/Delta/blob/8d768919b1fb6bf99ec2899b6e8e0146a8268637/COPYING
[contributing]: https://github.com/rileytestut/Delta/blob/8d768919b1fb6bf99ec2899b6e8e0146a8268637/CONTRIBUTING.md
[commits]: https://github.com/rileytestut/Delta/commits/8d768919b1fb6bf99ec2899b6e8e0146a8268637
[releases]: https://github.com/rileytestut/Delta/releases
[tags]: https://github.com/rileytestut/Delta/tags
[branches]: https://github.com/rileytestut/Delta/branches
[contributors]: https://github.com/rileytestut/Delta/graphs/contributors
[f-home]: https://faq.deltaemulator.com/
[f-index]: https://faq.deltaemulator.com/llms.txt
[rn]: https://faq.deltaemulator.com/release-notes
[f-get]: https://faq.deltaemulator.com/getting-started/get-delta
[f-settings]: https://faq.deltaemulator.com/getting-started/settings
[f-patreon]: https://faq.deltaemulator.com/getting-started/access-patreon-benefits
[f-trouble]: https://faq.deltaemulator.com/getting-started/troubleshooting
[f-team]: https://faq.deltaemulator.com/about/team
[f-states]: https://faq.deltaemulator.com/using-delta/save-states
[f-incompat]: https://faq.deltaemulator.com/using-delta/nintendo-ds/incompatible-save-states
[f-sync]: https://faq.deltaemulator.com/using-delta/delta-sync
[f-skins]: https://faq.deltaemulator.com/using-delta/controller-skins
[f-hold]: https://faq.deltaemulator.com/using-delta/hold-buttons
[f-ff]: https://faq.deltaemulator.com/using-delta/fast-forward
[f-online]: https://faq.deltaemulator.com/using-delta/online-multiplayer
[f-n64cfg]: https://faq.deltaemulator.com/using-delta/n64/customize-mupen64plus
[as]: https://apps.apple.com/us/app/id1048524688
[lookup]: https://itunes.apple.com/lookup?id=1048524688&country=us
[alt]: https://altstore.io/
[alt-terms]: https://altstore.io/terms
[guidelines]: https://developer.apple.com/app-store/review/guidelines/
[mds-rel]: https://github.com/melonDS-emu/melonDS/releases
[wp]: https://en.wikipedia.org/w/index.php?title=Delta_(emulator)&oldid=1388601047
[r303-fix]: ../../topics/hosts/R3-03-ios-distribution.md#corrections-to-approved-notes
[r302-fix]: ../../topics/hosts/R3-02-ios-platform.md#corrections-to-approved-notes
